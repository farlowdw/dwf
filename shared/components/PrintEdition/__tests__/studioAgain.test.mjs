/**
 * studioAgain.test.mjs: how often the options step counts the sheets again by itself, and which presses of Print it
 * takes (../Studio/Studio.jsx: countAgain, waitOn, watchOn, heard and Print), over the real lifecycle and over editions
 * made up here.
 *
 * WHAT IS PROVEN
 *   - files that keep coming have the sheets counted once more as they come, AGAIN_MOST times at the most between two counts
 *     of the reader's choices; what comes after that is waited for still, and counted only once nothing more has come for
 *     AGAIN_QUIET_MS, once: a page that never rests is not counted without end, and one that does rest shows its own number;
 *     the next choice begins the number anew, and a print counts and goes out as ever;
 *   - a press of Print made before the last print was over is dropped, whole: nothing is counted, asked or said for it. One
 *     made in that moment or later is a print, and so is a call without an event;
 *   - a page that changes under the edition has its sheets counted once more, afresh: the step asks each time the preview says
 *     that its sheets are up, after a count and after a print, and never before; what it is told of other choices, of another
 *     edition or of one that is off is dropped;
 *   - a print pressed before the page has loaded waits for that, and says so on the dialog as any print that waits does.
 *
 * HOW IT IS RUN
 *   As studioLateFaces.test.mjs: the step's functions as they stand in its source (studioSource.mjs, stepOver), over
 *   lateFaces.mjs's page and its edition, whose clock and timers are the step's too. An edition made up here (bare()) answers
 *   at once what a real one answers in its time: it is for what only the number of calls shows.
 *
 * HOW TO CHANGE IT
 *   How the functions stand in the step is read in studioDom.test.mjs; which of the step's waits counts, and what ends them,
 *   is studioWaits.test.mjs; how the engine tells of a page that changed, and how long a print listens, is
 *   lib/print/__tests__'s to say (lifecycle.js: changed(), print()).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../../../lib/print/faces.js';
import { CHANGED_LIMIT_MS, CHANGED_MOST, CHANGED_REST_MS, CHANGED_STILL_MS } from '../../../lib/print/lifecycle.js';
import { SHEETS, pageWith, quiet, resizing, tallOf, timed } from '../../../lib/print/__tests__/lateFaces.mjs';
import { numberOf, stepOver } from './studioSource.mjs';

const AGAIN_MOST = numberOf('AGAIN_MOST');
const AGAIN_QUIET_MS = numberOf('AGAIN_QUIET_MS');

/** A page whose edition is on under an open step, with the count of its choices due. `pass(ms)` lets time go by. */
function opened(options) {
	const page = pageWith(options);
	const pass = timed(page.win);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition, page.win).shows();
	step.choose();
	return { ...page, step, pass };
}

/** How often an edition made up here answers at the most: a step whose number had no end would run on in one go, for good, and the test with it. */
const ANSWERS_MOST = 10 * AGAIN_MOST;

/** What the preview hands the step once its sheets are up: itself. */
const UP = Object.freeze({ open: true, down() {} });

/**
 * An edition made up: `asked` holds what it was asked, in order ("count", "count afresh", "faces", "patient", "changed");
 * `late()` and `moved()` answer its patient wait and its changed(), ANSWERS_MOST times each.
 */
function bare({ late = () => null, moved = () => null } = {}) {
	const asked = [];
	const of = (what) => asked.filter((one) => one === what).length;
	return {
		asked,
		of,
		entered: true,
		options: { size: 'm' },
		facts: {},
		count(how) {
			asked.push(how && how.fresh ? 'count afresh' : 'count');
			return { sheets: asked.length };
		},
		faces({ patient = false } = {}) {
			asked.push(patient ? 'patient' : 'faces');
			return patient && of('patient') <= ANSWERS_MOST ? late() : null;
		},
		changed() {
			asked.push('changed');
			return of('changed') <= ANSWERS_MOST ? moved() : null;
		},
	};
}

/** The step over an edition made up, with a clock and timers of their own: `pass(ms)` lets time go by, `pass.ticking()` tells what is set. */
function made(answers) {
	const win = { clock: 0 };
	const pass = timed(win);
	const edition = bare(answers);
	return { edition, win, pass, step: stepOver(edition, win) };
}

/** A promise that the test keeps when it says so. */
function told() {
	const one = {};
	one.promise = new Promise((resolve) => { one.tell = resolve; });
	return one;
}

// ---------------------------------------------------------------- files without end

/** How long one file takes after the other, where they come without end (ms). */
const EVERY_MS = 500;

test('files that come without end have the sheets counted once more as they come, AGAIN_MOST times and no more; after that they are waited for still, and counted once nothing has come for AGAIN_QUIET_MS, once', async () => {
	// ("a page whose own script asks for a failing file again from its error handler has a file "come" without end, each one a
	//  whole count, and the thread was never free"; "Past AGAIN_MOST, what has come is counted only once nothing more has come
	//  for this long (ms)". Stopped for good at AGAIN_MOST, as it was before, the step kept a number that was no longer the page's)
	assert.ok(AGAIN_MOST >= 12 && AGAIN_MOST <= 50, `more than a page of 32 animations needs, and an end: ${AGAIN_MOST}`);
	assert.ok(AGAIN_QUIET_MS >= 2 * EVERY_MS && AGAIN_QUIET_MS <= 10000, `longer than from one file to the next, and no longer than a reader waits: ${AGAIN_QUIET_MS}`);
	// (undefined: a wait that is over and does not say of what, which is counted as one that brought something)
	for (const answer of [{ came: ['Mono 600 normal'] }, { came: [], pictures: { awaited: 1, came: 1 } }, { came: [], pieces: 1 }, undefined]) {
		let on = true;
		const { edition, step, win, pass } = made({ late: () => (on ? new Promise((tell) => { win.setTimeout(() => tell(answer), EVERY_MS); }) : null) });
		const name = JSON.stringify(answer);
		step.choose();
		step.countNow();
		for (let file = 1; file <= AGAIN_MOST; file += 1) {
			await pass(EVERY_MS);
			assert.deepEqual([edition.of('count'), edition.of('count afresh'), step.shown.length, step.turns], [1, file, 1 + file, 1 + file], `${name}: file ${file} is counted as it comes, and shown`);
		}
		assert.equal(edition.of('patient'), 1 + AGAIN_MOST, `${name}: asked after each count`);
		// (and on they come: nothing is counted for them, and all of them are waited for)
		for (let file = 1; file <= 3 * AGAIN_MOST; file += 1) {
			await pass(EVERY_MS);
			assert.deepEqual([edition.of('count afresh'), edition.of('patient')], [AGAIN_MOST, 1 + AGAIN_MOST + file], `${name}: ${file} files past that`);
			assert.deepEqual(pass.ticking().sort((a, b) => a - b), [EVERY_MS, AGAIN_QUIET_MS], `${name}: one count waits for the files to rest, and its time begins anew with each`);
		}
		// (the last of them)
		on = false;
		await pass(EVERY_MS);
		assert.deepEqual(pass.ticking(), [AGAIN_QUIET_MS], name);
		await pass(AGAIN_QUIET_MS - 1);
		assert.equal(edition.of('count afresh'), AGAIN_MOST, `${name}: it may go on`);
		await pass(1);
		assert.deepEqual([edition.of('count afresh'), step.shown.length, step.turns, edition.asked.slice(-2)], [AGAIN_MOST + 1, AGAIN_MOST + 2, AGAIN_MOST + 2, ['count afresh', 'patient']], `${name}: at rest, counted once for all of them, shown, and waited on from there`);
		const before = edition.asked.length;
		await pass(20 * AGAIN_QUIET_MS);
		assert.deepEqual([edition.asked.length, pass.ticking()], [before, []], `${name}: and there it stays`);
		assert.deepEqual(step.said, ['pending: false', 'busy: false'], `${name}: the step never says that it is busy for them`);
	}
});

test('the number begins anew with a count of the reader\'s choices, and with nothing else', async () => {
	// ("How many times the sheets were counted once more since the last count of the choices")
	const due = [];
	const { edition, step, pass } = made({ late: () => { due.push(told()); return due.at(-1).promise; } });
	const comes = async (times) => {
		for (let time = 0; time < times; time += 1) {
			due.at(-1).tell({ came: ['Mono 600 normal'] });
			await quiet();
		}
	};
	step.choose();
	step.countNow();
	await comes(AGAIN_MOST - 1);
	assert.equal(edition.of('count afresh'), AGAIN_MOST - 1);
	// (a wait that brought nothing counts nothing, and is no count of the number)
	due.at(-1).tell({ came: [] });
	await quiet();
	assert.deepEqual([edition.of('count afresh'), due.length], [AGAIN_MOST - 1, 1 + AGAIN_MOST], 'and the wait is made again');
	// (nor is a count asked for with none due: nothing is counted then)
	step.countNow();
	await comes(3);
	assert.equal(edition.of('count afresh'), AGAIN_MOST, 'one more, and that is all for as long as they come');
	// (nor the count that was made once they had rested: what comes after it is counted at its next rest, and no sooner)
	await pass(AGAIN_QUIET_MS);
	assert.equal(edition.of('count afresh'), AGAIN_MOST + 1);
	await comes(1);
	await pass(AGAIN_QUIET_MS - 1);
	assert.equal(edition.of('count afresh'), AGAIN_MOST + 1);
	await pass(1);
	assert.equal(edition.of('count afresh'), AGAIN_MOST + 2);
	// (a choice, counted: as many again)
	edition.options = { size: 'l' };
	step.choose();
	step.countNow();
	await comes(AGAIN_MOST + 3);
	assert.deepEqual([edition.of('count'), edition.of('count afresh')], [2, 2 * AGAIN_MOST + 2]);
});

/** A page with one picture, whose file fails: its own handler asks for it once more, without end, until the test says `stops()`. */
function failing() {
	const page = opened({ pictures: ['chart'] });
	const { win, pass } = page;
	const chart = page.picture('chart');
	let on = true;
	/** The page's own handler: the file is asked for once more, and fails once more a moment later. */
	const asksAgain = () => {
		chart.complete = false;
		win.setTimeout(() => { if (on) chart.fails(); }, 5);
	};
	chart.addEventListener('error', asksAgain);
	return {
		...page, chart,
		fails: () => win.setTimeout(() => chart.fails(), 5),
		stops: () => {
			on = false;
			chart.removeEventListener('error', asksAgain);
		},
		async goesOn(ms) {
			for (let gone = 0; gone < ms; gone += 50) {
				await pass(50);
				await quiet();
			}
		},
	};
}

test('a picture whose file fails and is asked for again by the page itself, without end: the step counts no more for it, the next choice and Print count as ever', async () => {
	// (over the real lifecycle: "a file that failed is an arrival", pictures.js. 295 counts in 35 s on a short page)
	const { step, edition, chart, settles, printed, fails, stops, goesOn } = failing();
	step.countNow();
	fails();
	await goesOn(1000);
	const most = 1 + AGAIN_MOST;
	assert.deepEqual([settles.length, step.shown.length], [most, most], 'the sheets are shown, and counted for it so many times');
	await goesOn(3 * AGAIN_QUIET_MS);
	assert.equal(settles.length, most, 'and then no more, however often it fails');
	// (Print goes out, once: the engine has an end of its own for what fails under it, lifecycle.js > PRINT_ROUNDS)
	step.print();
	await goesOn(1000);
	assert.deepEqual([printed.length, step.said.at(-1)], [1, 'waits: false']);
	assert.ok(settles.length <= most + 3, `counted for the print: ${settles.length - most} times`);
	assert.equal(step.shown.at(-1), step.count.sheets);
	const forPrint = settles.length - most;
	// (a choice: its count, and as many after it again)
	edition.apply({ size: 'l' });
	step.choose();
	step.countNow();
	await goesOn(3000);
	assert.equal(settles.length, most + forPrint + most);
	// (the file comes after all: the next choice is counted with it, once, and the count that waited for a rest is not made as well)
	stops();
	chart.comes();
	await goesOn(100);
	edition.apply({ size: 'm' });
	step.choose();
	step.countNow();
	await goesOn(FACES_LIMIT_MS + 2 * AGAIN_QUIET_MS);
	assert.deepEqual([settles.length, step.shown.at(-1), settles.at(-1)], [most + forPrint + most + 1, SHEETS, '']);
});

test('and once that file has come after all, or is asked for no more, the step shows the page as it stands by then, with nobody choosing or printing: one count, a moment after the last word of it', async () => {
	// ("a page whose many files do come in the end (more than AGAIN_MOST arrivals, a slow line) shows its own number once they have")
	for (const [name, ends, last] of [['it comes', ({ chart }) => chart.comes(), [SHEETS, '']], ['the page gives it up', ({ chart }) => chart.fails(), [SHEETS + 1, 'chart failed']]]) {
		const page = failing();
		const { step, settles, printed, fails, stops, goesOn, pass } = page;
		step.countNow();
		fails();
		await goesOn(2000);
		const most = 1 + AGAIN_MOST;
		assert.equal(settles.length, most, name);
		stops();
		await goesOn(50);
		ends(page);
		await quiet();
		await pass(AGAIN_QUIET_MS - 1);
		assert.equal(settles.length, most, `${name}: not before nothing has come for that long`);
		await pass(1);
		assert.deepEqual([settles.length, step.shown.at(-1), settles.at(-1)], [most + 1, ...last], name);
		await goesOn(3 * AGAIN_QUIET_MS);
		assert.deepEqual([settles.length, pass.ticking()], [most + 1, []], `${name}: once`);
		step.print();
		await goesOn(1000);
		assert.deepEqual([printed, settles.length], [[String(last[0])], most + 1], `${name}: and that is what prints, with no count more`);
	}
});

// ---------------------------------------------------------------- a press that comes late

test('a press of Print that the browser kept back while its own dialog was up is dropped, whole; the next one is a print', () => {
	// ("A press made before the last print was over: it waited in the browser's queue while that print's count or the browser's
	//  dialog held the thread, and would open a second dialog as the first closes")
	const { step, win, printed, settles } = opened();
	const { print } = win;
	/** The browser's dialog holds the thread for nine seconds. */
	win.print = () => {
		print();
		win.clock += 9000;
	};
	const pressedAt = win.clock;
	step.print({ timeStamp: pressedAt });
	assert.equal(printed.length, 1, 'the first press of all is a print');
	const [done, said, shown] = [step.done.length, step.said.length, step.shown.length];
	for (const kept of [pressedAt, pressedAt + 200, win.clock - 0.1]) step.print({ timeStamp: kept });
	assert.equal(printed.length, 1, 'no second dialog');
	assert.deepEqual([step.done.length, step.said.length, step.shown.length, settles.length], [done, said, shown, 1], 'nothing is worked in, said, shown or counted for it');
	// (from the moment that print was over)
	step.print({ timeStamp: win.clock });
	assert.equal(printed.length, 2, 'a press made in that moment is a print');
	win.clock += 1;
	step.print({ timeStamp: win.clock });
	assert.equal(printed.length, 3, 'and so is every later one');
	// (whoever calls without an event, or with one that has no time, asks for a print now)
	for (const call of [undefined, null, {}, { timeStamp: undefined }]) step.print(call);
	assert.equal(printed.length, 7);
	assert.equal(settles.length, 1, 'of the page as it was counted');
});

test('a print that waited: a press made while it did is that same print, one that is handed over after it is dropped, and the time that counts is the end of its wait', async () => {
	const { step, win, picture, printed, pass } = opened({ pictures: ['chart'] });
	step.countNow(true);
	step.print({ timeStamp: win.clock });
	await pass(400);
	const whileItWaits = { timeStamp: win.clock };
	step.print(whileItWaits);
	assert.deepEqual([printed.length, step.said.at(-1)], [0, 'waits: true']);
	const alsoThen = { timeStamp: win.clock };
	await pass(100);
	picture('chart').comes();
	await quiet();
	assert.deepEqual([printed.length, step.said.at(-1)], [1, 'waits: false'], 'one print for the two');
	step.print(alsoThen);
	assert.equal(printed.length, 1, 'a third press of that time, handed over once the thread was free');
	await pass(1);
	step.print({ timeStamp: win.clock });
	assert.equal(printed.length, 2);
});

test('a print that came to nothing counts as over too: a press made before that is dropped, one after it closes the step or prints as ever', async () => {
	// (a wait that breaks, a print that the reader left: "waits.then(gone, gone)")
	const { step, win, edition, printed, pass } = opened({ pictures: ['chart'] });
	step.countNow(true);
	step.print({ timeStamp: win.clock });
	await pass(100);
	const before = { timeStamp: win.clock };
	await pass(100);
	edition.exit();
	await pass(FACES_LIMIT_MS);
	assert.deepEqual([printed.length, step.said.at(-1)], [0, 'waits: false']);
	const done = step.done.length;
	step.print(before);
	assert.equal(step.done.length, done);
	step.print({ timeStamp: win.clock });
	assert.deepEqual([step.done.at(-1), printed.length], ['closed', 0], 'the edition is off: the step closes');
});

// ---------------------------------------------------------------- the page changed under the edition

test('the step asks whether the page changed under the edition each time the preview has its sheets up, and never before: told so it counts once more, afresh, and told not it counts nothing', async () => {
	// ("Asked each time the preview has put the sheets up (heard), and only then: the watch goes by the height the text has
	//  under them, so it begins when they stand, whoever counted")
	const watched = [];
	const late = [];
	const { edition, step } = made({
		moved: () => { watched.push(told()); return watched.at(-1).promise; },
		late: () => { late.push(told()); return late.at(-1).promise; },
	});
	step.choose();
	step.countNow();
	await quiet();
	assert.deepEqual([edition.asked, step.shown.length], [['faces', 'count', 'patient'], 1], 'counted, and the sheets are not up yet');
	step.heard(UP);
	assert.deepEqual(edition.asked.slice(3), ['changed'], 'they are');
	watched[0].tell(true);
	await quiet();
	assert.deepEqual(edition.asked.slice(4), ['count afresh', 'patient'], 'the page is another one: no count that stands is given for it, and what is on its way is waited for');
	assert.deepEqual([step.shown.length, step.turns], [2, 2], 'shown, and the preview is told');
	step.heard(UP);
	assert.deepEqual(edition.asked.slice(6), ['changed'], 'and once it has put them up the page is watched on');
	// (a count for a file that came is watched as well)
	late.at(-1).tell({ came: ['Mono 600 normal'] });
	await quiet();
	step.heard(UP);
	assert.deepEqual([edition.of('count afresh'), edition.of('changed'), watched.length], [2, 3, 3]);
	// (the engine ends a watch with a count, or with the stay: nothing changed that a count was made without)
	for (const nothing of [false, undefined]) {
		const before = edition.asked.length;
		watched[nothing === false ? 1 : 2].tell(nothing);
		await quiet();
		assert.equal(edition.asked.length, before, `told ${nothing}: nothing is counted, and nothing asked anew`);
	}
	assert.deepEqual(step.said, ['pending: false', 'busy: false'], 'the sheets stay up through all of it');
	// (these counts are of the same number as those for files that come)
	const restless = made({ moved: () => Promise.resolve(true) });
	restless.step.shows();
	restless.step.choose();
	restless.step.countNow();
	for (let turn = 0; turn < 4 * AGAIN_MOST; turn += 1) await quiet();
	assert.equal(restless.edition.of('count afresh'), AGAIN_MOST, 'a page that never rests is not counted without end');
	await restless.pass(AGAIN_QUIET_MS);
	assert.equal(restless.edition.of('count afresh'), AGAIN_MOST + 1, 'and what it was told of last is counted once it has rested');
});

test('an edition that cannot say whether its page changed, or that says so of nothing, is asked nothing more of it', async () => {
	const older = made();
	delete older.edition.changed;
	older.step.choose();
	older.step.countNow();
	older.step.heard(UP);
	older.step.countAgain(older.edition, older.edition.options, { came: ['Mono 600 normal'] }, older.step.refs.turn.current);
	older.step.heard(UP);
	await quiet();
	assert.deepEqual([older.edition.of('count'), older.edition.of('count afresh'), older.edition.of('changed')], [1, 1, 0]);
	const none = made({ moved: () => null });
	none.step.choose();
	none.step.countNow();
	none.step.heard(UP);
	await quiet();
	assert.deepEqual([none.edition.of('count'), none.edition.of('count afresh'), none.edition.of('changed')], [1, 0, 1], 'null: nothing can be told, and nobody waits for it');
	assert.equal(none.step.refs.watched.current, null);
	// (and is asked again when the sheets are put up once more: a stay that had nothing to tell by may have by then)
	none.step.heard(UP);
	assert.equal(none.edition.of('changed'), 2);
});

test('what the step is told of other choices, of another edition, or while a choice is on its way is dropped', async () => {
	const after = {
		'the step was closed': ({ step }) => { step.held.current = null; },
		'the step holds another edition': ({ step }) => { step.held.current = bare(); },
		'the edition is off': ({ edition }) => { edition.entered = false; },
		'other choices are in force': ({ edition }) => { edition.options = { size: 'l' }; },
		'a count is due': ({ step }) => { step.choose(); },
		'a choice waits': ({ step }) => { step.waiting.current = { size: 'l' }; },
		'a choice is being worked in': ({ step }) => { step.working.current = () => {}; },
	};
	for (const [name, happens] of Object.entries({ ...after, 'nothing of it': null })) {
		const moved = told();
		// (the first watch is the one that is told; the one after the count it brings has nothing to tell)
		const { edition, step } = made({ moved: () => (edition.of('changed') === 1 ? moved.promise : null) });
		step.choose();
		step.countNow();
		step.heard(UP);
		if (happens) happens({ step, edition });
		moved.tell(true);
		await quiet();
		assert.deepEqual([edition.of('changed'), edition.of('count afresh'), step.shown.length], happens ? [1, 0, 1] : [1, 1, 2], name);
	}
});

/** A page as opened(), whose text has a height: `part.grows(to)` is a part of the page that comes late, `part.watching()` how many look at it. */
function openedGrowing(options) {
	const page = pageWith(options);
	const pass = timed(page.win);
	const { watching } = resizing(page.win);
	// (the text has its height before the edition is put on: what the pieces leave it with)
	const box = tallOf(page.text, 4000);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition, page.win).shows();
	step.choose();
	return { ...page, step, pass, part: { watching, grows: box.to } };
}

test('a part of the page that comes late, over the real lifecycle: the sheets are counted once more with the pieces once more, once the page stands still; and so many times for a stay, after which the next count has what came', async () => {
	// ("a height that changes there is the page's own doing. […] The count that follows runs the pieces again […], and is of the
	//  page as it is. A stay tells CHANGED_MOST times as the changes come. After that it tells only of a page that has come to
	//  rest […]. What the watch sees and has not told makes the next count due all the same, so a print is of the page as it is")
	const { step, edition, runs, settles, printed, pass, part, win } = openedGrowing();
	step.countNow();
	await quiet();
	assert.deepEqual([settles.length, runs.length, step.shown.length, part.watching()], [1, 1, 1, 1], 'counted, and watched');
	await pass(5000);
	assert.equal(settles.length, 1, 'a page that stands still is counted once');
	part.grows(4600);
	await pass(CHANGED_STILL_MS - 1);
	assert.equal(settles.length, 1, 'it may go on changing');
	await pass(1);
	await quiet();
	assert.deepEqual([settles.length, runs.length, step.shown.length, step.turns], [2, 2, 2, 2], 'counted once more, the pieces as well, and shown');
	assert.deepEqual(step.said, ['pending: false', 'busy: false']);
	for (let time = 0; time < CHANGED_MOST + 3; time += 1) {
		part.grows(4700 + 100 * time);
		await pass(CHANGED_STILL_MS);
		await quiet();
	}
	assert.deepEqual([settles.length, step.shown.length, part.watching()], [1 + CHANGED_MOST, 1 + CHANGED_MOST, 1], 'and then nothing is told while it moves on, though the page is watched');
	step.print({ timeStamp: win.clock });
	assert.deepEqual([printed.length, settles.length, runs.length], [1, 2 + CHANGED_MOST, 2 + CHANGED_MOST], 'which the print has: of the page as it is');
	// (and a page that comes to rest is told of after all: the sheets shown at rest are the page's)
	step.heard(UP);
	await quiet();
	part.grows(8000);
	await pass(CHANGED_REST_MS - 1);
	assert.equal(settles.length, 2 + CHANGED_MOST, 'not while it may go on');
	await pass(1);
	await quiet();
	assert.equal(settles.length, 3 + CHANGED_MOST, 'counted once it rests');
	// (a choice is a new stay, counted and watched afresh)
	edition.apply({ size: 'l' });
	step.choose();
	step.countNow();
	await quiet();
	const counted = settles.length;
	assert.equal(part.watching(), 1);
	part.grows(9000);
	await pass(CHANGED_STILL_MS);
	await quiet();
	assert.equal(settles.length, counted + 1);
	// (closed: nobody looks any more)
	step.leave();
	await quiet();
	assert.deepEqual([edition.entered, part.watching()], [false, 0]);
});

/** Gives the window a print() as a browser has it, which says that it begins and that it is over, and the engine its ears for them. */
function printsAsABrowser({ win, engine }) {
	engine.installPrintListeners();
	const { print } = win;
	win.print = () => {
		win.dispatchEvent(new win.Event('beforeprint'));
		print();
		win.dispatchEvent(new win.Event('afterprint'));
	};
}

test('a part of the page that comes after a print, the step\'s or the browser\'s own, is noticed as one that comes before it: once the preview has its sheets up again the page is watched on', async () => {
	// ("Whoever shows the count asks again once the sheets are shown again: after a print the page is watched on, and a part
	//  that comes then is counted before the next print", lifecycle.js > THE PAGE CHANGED UNDER THE EDITION)
	const prints = { 'the step\'s': ({ step, win }) => step.print({ timeStamp: win.clock }), 'the browser\'s own': ({ win }) => win.print() };
	for (const [name, print] of Object.entries(prints)) {
		const page = openedGrowing();
		const { step, win, runs, settles, printed, pass, part } = page;
		printsAsABrowser(page);
		step.countNow();
		await quiet();
		print(page);
		await quiet();
		assert.deepEqual([printed.length, settles.length, part.watching()], [1, 1, 0], `${name}: printed as it was counted, and nobody looks while the sheets are down`);
		// (the print over, the preview puts its sheets back and says so: ../Studio/Preview.jsx)
		step.heard(UP);
		await pass(1000);
		assert.deepEqual([settles.length, step.shown.length, part.watching()], [1, 1, 1], `${name}: watched on, and nothing counted for it`);
		part.grows(4600);
		await pass(CHANGED_STILL_MS);
		await quiet();
		assert.deepEqual([settles.length, runs.length, step.shown.length], [2, 2, 2], `${name}: counted once more, the pieces as well, and shown`);
		step.print({ timeStamp: win.clock });
		await quiet();
		assert.deepEqual([printed.length, settles.length], [2, 2], `${name}: which is what prints next, with no count more`);
	}
});

test('a part of the page that comes while a print is on, or in the moment after it before the sheets stand again, is counted once they do', async () => {
	// ("a watch that begins later goes by that height, not by the one it finds, so what came in between, under a print's dialog
	//  too, is told like any other change", lifecycle.js > WHAT CAME WHILE NOBODY WATCHED)
	for (const when of ['while it is on', 'before the sheets stand again']) {
		const page = openedGrowing();
		const { step, win, engine, settles, pass, part } = page;
		engine.installPrintListeners();
		step.countNow();
		await quiet();
		win.dispatchEvent(new win.Event('beforeprint'));
		if (when === 'while it is on') part.grows(4600);
		await pass(1000);
		win.dispatchEvent(new win.Event('afterprint'));
		if (when !== 'while it is on') part.grows(4600);
		step.heard(UP);
		await pass(CHANGED_LIMIT_MS);
		await quiet();
		assert.deepEqual([settles.length, step.shown.length], [2, 2], `${when}: the page is another one than was counted`);
	}
});

// ---------------------------------------------------------------- a print before the page has loaded

/** The same as opened(), on a page that is still loading; `loads()` is its load event. */
function loading(options) {
	const page = opened(options);
	page.doc.readyState = 'interactive';
	return Object.assign(page, {
		async loads() {
			page.doc.readyState = 'complete';
			page.win.dispatchEvent({ type: 'load' });
			await quiet();
		},
	});
}

test('Print before the page has loaded waits for that and says so on the dialog, as any print that waits does; then the page is counted with what came, and printed once', async () => {
	// ("Before a page's load event a browser only notes a call of window.print() […]. So print() waits for that event itself,
	//  where whoever called it can show that it waits, and counts then, with every file of the page there")
	const { step, win, picture, printed, settles, pass, loads } = loading({ pictures: ['chart'] });
	step.countNow(true);
	assert.deepEqual([step.shown, step.said], [[SHEETS + 1], ['pending: false', 'busy: false']]);
	step.print({ timeStamp: win.clock });
	await pass(400);
	assert.deepEqual([printed, step.said.slice(2)], [[], ['waits: true']], 'the bar alone: the sheets stay up');
	// (pressed again: that same print)
	step.print({ timeStamp: win.clock });
	await pass(10 * FACES_LIMIT_MS);
	assert.deepEqual([printed, step.said.slice(2)], [[], ['waits: true', 'waits: true']], 'for as long as the page takes: the browser would not print sooner');
	picture('chart').comes();
	await loads();
	assert.deepEqual([printed, settles.at(-1)], [[String(SHEETS)], ''], 'one print, of the page with everything there');
	assert.equal(step.said.at(-1), 'waits: false');
	assert.equal(step.shown.at(-1), SHEETS, 'which is what the step shows');
	// (a press kept back meanwhile is dropped here too, and the next one waits for nothing)
	step.print({ timeStamp: win.clock - 1 });
	assert.equal(printed.length, 1);
	step.print({ timeStamp: win.clock });
	assert.deepEqual([printed.length, step.said.at(-1)], [2, 'waits: false'], 'printed in the same go');
});

test('Print before the page has loaded, the count of the choices still due: that is made and shown at once, and only the print waits', async () => {
	const { step, printed, settles, loads } = loading();
	step.print();
	assert.deepEqual([step.shown, step.said, printed], [[SHEETS], ['pending: false', 'busy: false', 'waits: true'], []], 'the reader has the sheets meanwhile');
	await loads();
	assert.deepEqual([printed.length, settles.length, step.said.at(-1)], [1, 1, 'waits: false'], 'and nothing more is counted: the page is the one that was shown');
});

test('a step that is closed while a print waits for the page has called the print off; one opened afresh prints its own, once', async () => {
	const { step, win, edition, printed, loads } = loading();
	step.print();
	await quiet();
	edition.exit();
	edition.enter({}, { studio: true });
	const next = stepOver(edition, win);
	next.choose();
	next.countNow();
	await loads();
	assert.deepEqual([printed.length, step.said.at(-1), next.said.includes('waits: true')], [0, 'waits: false', false], 'the page loaded, and nobody is asked for a print the reader left');
	const both = loading();
	both.step.print();
	await quiet();
	both.edition.exit();
	both.edition.enter({}, { studio: true });
	const again = stepOver(both.edition, both.win);
	again.choose();
	again.print();
	await quiet();
	assert.equal(again.said.at(-1), 'waits: true');
	await both.loads();
	assert.deepEqual([both.printed.length, both.step.said.at(-1), again.said.at(-1)], [1, 'waits: false', 'waits: false']);
});
