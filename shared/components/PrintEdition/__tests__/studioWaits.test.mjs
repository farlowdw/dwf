/**
 * studioWaits.test.mjs: what the options step waits for between two counts, the files that are on their way and the page
 * itself (../Studio/Studio.jsx: waitOn, watchOn, countAgain, heard, leave): what begins a wait, which of them counts and
 * what ends them, over the real lifecycle and over editions made up here.
 *
 * WHAT IS PROVEN
 *   - one wait for files stands at a time: every count of the step's begins one under a number of its own, and what an older
 *     one hears after that is dropped, whatever it is, with nothing waited for from there;
 *   - so a thing that came is counted once, whoever hears of it: files that come one after the other, each moving the text,
 *     cost one count each and use up nothing of what the page's own watch may tell;
 *   - the page's watch is asked for only where the preview says that its sheets are up, with the edition on, no count due and
 *     no choice on its way; one promise of it is listened to once, however often the preview says so; what it tells is
 *     counted for the wait that stands then, and begins no wait for files beside that one;
 *   - the watch that stands goes on through a count that gives the standing number back;
 *   - past AGAIN_MOST one timer at a time waits for the files to rest: a newer count, a choice on its way and the end of the
 *     step leave nothing of it;
 *   - leaving the step ends every wait: nothing is counted for an edition that was taken off, nor for the same one put on
 *     again in its place.
 *
 * HOW IT IS RUN
 *   As studioAgain.test.mjs, which says how often the step counts by itself: the step's functions as they stand in its
 *   source (studioSource.mjs, stepOver). The page is lateFaces.mjs's, with its ResizeObserver and a text whose height a test
 *   changes; an edition made up here says at once what a real one says in its time, and notes what it is asked.
 *
 * HOW TO CHANGE IT
 *   How the functions stand in the step is read in studioDom.test.mjs. When the engine tells of a page that changed is
 *   lib/print/__tests__'s to say (lifecycle.js > THE PAGE CHANGED UNDER THE EDITION). A new way to end a wait goes into the
 *   last tests here.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGED_LIMIT_MS, CHANGED_MOST, CHANGED_STILL_MS } from '../../../lib/print/lifecycle.js';
import { SHEETS, pageWith, quiet, resizing, tallOf, timed } from '../../../lib/print/__tests__/lateFaces.mjs';
import { numberOf, stepOver } from './studioSource.mjs';

const AGAIN_MOST = numberOf('AGAIN_MOST');
const AGAIN_QUIET_MS = numberOf('AGAIN_QUIET_MS');

/** What the preview hands the step once its sheets are up: itself. */
const UP = Object.freeze({ open: true, down() {} });

/** What a wait for files says of one that came, and of one that failed with nothing else there. */
const CAME = Object.freeze({ came: ['Mono 600 normal'] });
const NOTHING = Object.freeze({ came: [] });

/**
 * An edition made up, the step over it, and the clock and timers of the step (`pass`). `files` and `watches` hold the
 * promises it gave for its files and for its page, in order, each with tell(); `asked` what it was asked ("count", "count
 * afresh", "patient", "changed", "exit"). `same`: every watch is the one that stands (as long as the test has not told it).
 */
function made({ same = false } = {}) {
	const win = { clock: 0 };
	const pass = timed(win);
	const files = [];
	const watches = [];
	const asked = [];
	const promise = (list) => {
		const one = { over: false };
		one.promise = new Promise((resolve) => {
			one.tell = async (what) => {
				one.over = true;
				resolve(what);
				await quiet();
			};
		});
		list.push(one);
		return one.promise;
	};
	const edition = {
		entered: true,
		options: { size: 'm' },
		facts: {},
		count(how) {
			asked.push(how && how.fresh ? 'count afresh' : 'count');
			return { sheets: asked.length };
		},
		faces({ patient = false } = {}) {
			if (!patient) return null;
			asked.push('patient');
			return promise(files);
		},
		changed() {
			asked.push('changed');
			return same && watches.length > 0 && !watches.at(-1).over ? watches.at(-1).promise : promise(watches);
		},
		exit() {
			asked.push('exit');
			edition.entered = false;
		},
	};
	const step = stepOver(edition, win);
	return { edition, step, win, pass, files, watches, asked, of: (what) => asked.filter((one) => one === what).length };
}

/** The same with the first count made and its sheets up. */
function counted(how) {
	const it = made(how);
	it.step.choose();
	it.step.countNow();
	it.step.heard(UP);
	return it;
}

/** A page under an open step, its text `tall` for a test to change, the first count made and its sheets up. */
async function opened(options) {
	const page = pageWith(options);
	const pass = timed(page.win);
	const { watching } = resizing(page.win);
	const tall = tallOf(page.text, 4000);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition, page.win).shows();
	step.choose();
	step.countNow(true);
	await quiet();
	return { ...page, pass, step, tall, watching };
}

// ---------------------------------------------------------------- one wait at a time

test('every count begins a wait of its own, and what an older one hears after that is dropped, whatever it is: nothing is counted for it and nothing is waited for from there', async () => {
	// ("What an older wait hears is dropped (`turn`): the count made since was of the page with it, and that count's own wait
	//  has whatever is on its way still")
	for (const heard of [CAME, NOTHING, null, { came: [], pictures: { awaited: 1, came: 1 } }, { came: [], pieces: 1 }]) {
		const { step, files, watches, asked, of } = counted();
		assert.deepEqual([files.length, step.refs.turn.current], [1, 1]);
		// (the page tells first: counted, which begins the next wait)
		await watches[0].tell(true);
		assert.deepEqual([of('count afresh'), files.length, step.refs.turn.current], [1, 2, 2]);
		const before = asked.length;
		await files[0].tell(heard);
		assert.equal(asked.length, before, `${JSON.stringify(heard)}, heard by the wait before`);
		assert.equal(step.shown.length, 2);
		// (the one that stands is heard)
		await files[1].tell(CAME);
		assert.deepEqual([of('count afresh'), files.length, step.refs.turn.current], [2, 3, 3]);
	}
});

test('a wait that ended with nothing come goes on under its own number: a count made meanwhile has the place, and one that was not leaves it there', async () => {
	const { step, files, watches, of } = counted();
	await files[0].tell(NOTHING);
	assert.deepEqual([of('count afresh'), files.length, step.refs.turn.current], [0, 2, 1], 'waited on, and nothing counted');
	await files[1].tell(NOTHING);
	assert.deepEqual([of('count afresh'), files.length], [0, 3]);
	await files[2].tell(CAME);
	assert.deepEqual([of('count afresh'), files.length, step.refs.turn.current], [1, 4, 2], 'what comes at last is counted');
	await files[3].tell(NOTHING);
	await watches[0].tell(true);
	assert.deepEqual([of('count afresh'), step.refs.turn.current, files.length], [2, 3, 6]);
	await files[4].tell(CAME);
	assert.equal(of('count afresh'), 2, 'the wait that went on is an older one\'s too');
	await files[5].tell(CAME);
	assert.equal(of('count afresh'), 3);
});

test('a choice counted while files are on their way takes the wait\'s place as well: the file that comes then is counted once, for those choices', async () => {
	const { step, edition, files, of } = counted();
	edition.options = { size: 'l' };
	step.choose();
	step.countNow();
	assert.deepEqual([of('count'), files.length], [2, 2]);
	await files[0].tell(CAME);
	await files[1].tell(CAME);
	assert.equal(of('count afresh'), 1);
	// (the same choices counted again, as a reader who goes back to them has them: the older wait is as old)
	const back = counted();
	back.step.choose();
	back.step.countNow();
	await back.files[0].tell(CAME);
	assert.equal(back.of('count afresh'), 0, 'the edition and the choices are the same, and still it is not the wait that stands');
	await back.files[1].tell(CAME);
	assert.equal(back.of('count afresh'), 1);
});

test('pictures that come one after the other, each moving the text: one whole count for each, whether the browser tells of the file first or of the text; and the page\'s watch has all it may tell left for a part of the page itself', async () => {
	// ("With a wait begun by each of the two, every arrival was counted by both, and each of those counts began two more: a
	//  page whose pictures came one by one was counted 25 times in 24 s"; "A file that came is not the page's doing")
	const names = Array.from({ length: CHANGED_MOST + 2 }, (none, at) => `picture ${at}`);
	for (const first of ['the file', 'the text']) {
		const { step, settles, pass, picture, tall } = await opened({ pictures: names });
		assert.equal(settles.length, 1);
		const costs = [];
		for (const name of names) {
			const before = settles.length;
			if (first === 'the text') tall.to(tall.px + 300);
			picture(name).comes();
			if (first === 'the file') tall.to(tall.px + 300);
			await pass(CHANGED_STILL_MS + 50);
			await pass(2 * CHANGED_LIMIT_MS + 1000);
			costs.push(settles.length - before);
		}
		assert.deepEqual(costs, names.map(() => 1), `${first} first`);
		assert.deepEqual([step.shown.at(-1), settles.at(-1)], [SHEETS, '']);
		// (and a part of the page after them, as often as the page may tell)
		for (let part = 1; part <= CHANGED_MOST; part += 1) {
			const before = settles.length;
			tall.to(tall.px + 2400);
			await pass(CHANGED_STILL_MS);
			await quiet();
			assert.equal(settles.length - before, 1, `${first} first: part ${part} of the page`);
		}
	}
});

test('two pictures that come in the same moment, the one heard by the wait and both seen in the text: one count for the two', async () => {
	const { step, settles, pass, picture, tall } = await opened({ pictures: ['chart', 'plan', 'map'] });
	picture('chart').comes();
	tall.to(4300);
	picture('plan').comes();
	tall.to(4600);
	await pass(2 * CHANGED_LIMIT_MS + 1000);
	assert.deepEqual([settles, step.shown], [['chart, plan, map', 'map'], [SHEETS + 3, SHEETS + 1]]);
	picture('map').comes();
	await quiet();
	assert.deepEqual([settles.length, step.shown.at(-1)], [3, SHEETS], 'and the last one is waited for from there');
	await pass(10000);
	assert.equal(settles.length, 3);
});

// ---------------------------------------------------------------- the page's watch

test('the page is watched only where the sheets of the choices in force are up: not with the preview gone, the edition off, a count due or a choice on its way', () => {
	// ("(The sheets are up, after a count or after a print: from now on a page that changes under them is told.)")
	const not = {
		'the preview has closed': ({ step }) => step.heard(null),
		'the step holds no edition': ({ step }) => { step.held.current = null; step.heard(UP); },
		'the edition is off': ({ step, edition }) => { edition.entered = false; step.heard(UP); },
		'the edition has no facts': ({ step, edition }) => { edition.facts = null; step.heard(UP); },
		'a count is due': ({ step }) => { step.choose(); step.heard(UP); },
		'a choice waits': ({ step }) => { step.waiting.current = { size: 'l' }; step.heard(UP); },
		'a choice is being worked in': ({ step }) => { step.working.current = () => {}; step.heard(UP); },
	};
	for (const [name, says] of Object.entries({ ...not, 'none of it': ({ step }) => step.heard(UP) })) {
		const it = made();
		it.step.choose();
		it.step.countNow();
		assert.equal(it.of('changed'), 0, 'a count by itself asks nothing of the page');
		says(it);
		assert.equal(it.of('changed'), name === 'none of it' ? 1 : 0, name);
	}
});

test('one promise of the watch is listened to once, however often the preview says that its sheets are up; the next one is listened to as well, and only once', async () => {
	// ("The edition gives one promise while its watch stands, whoever asks: it is listened to once (`watched`)")
	const { step, watches, of } = counted({ same: true });
	for (let time = 0; time < 5; time += 1) step.heard(UP);
	assert.deepEqual([of('changed'), watches.length], [6, 1], 'the same one each time');
	await watches[0].tell(true);
	assert.deepEqual([of('count afresh'), step.shown.length], [1, 2], 'counted once');
	assert.equal(step.refs.watched.current, null, 'and it is over with');
	for (let time = 0; time < 3; time += 1) step.heard(UP);
	await watches[1].tell(true);
	assert.deepEqual([watches.length, of('count afresh')], [2, 2]);
	// (a watch that ended is told a moment later: the next one may be listened to by then, and stays the one that is)
	const late = counted();
	const [older] = late.watches;
	late.step.heard(UP);
	const [, newer] = late.watches;
	assert.equal(late.step.refs.watched.current, newer.promise);
	await older.tell(false);
	assert.equal(late.step.refs.watched.current, newer.promise);
	late.edition.changed = () => newer.promise;
	late.step.heard(UP);
	await newer.tell(true);
	assert.equal(late.of('count afresh'), 1);
	// (an edition that has nothing to tell by when it is asked again: the promise that was given is listened to still)
	const none = counted();
	none.edition.changed = () => null;
	none.step.heard(UP);
	assert.equal(none.step.refs.watched.current, none.watches[0].promise);
	await none.watches[0].tell(true);
	assert.equal(none.of('count afresh'), 1);
});

test('what the watch tells is counted for the wait that stands then, not for the one it was asked under: asked from inside a count, or standing through one that gave the number back', async () => {
	// ("what it tells is counted for the wait that stands THEN, not the one it was asked under (the watch can outlive a count
	//  that gave the standing number back)")
	const inside = made();
	inside.step.shows();
	inside.step.choose();
	inside.step.countNow();
	assert.deepEqual([inside.asked, inside.step.refs.turn.current], [['count', 'changed', 'patient'], 1], 'the preview has the sheets up before the count is over');
	await inside.watches[0].tell(true);
	assert.deepEqual([inside.of('count afresh'), inside.step.refs.turn.current], [1, 2]);
	const through = counted({ same: true });
	through.step.choose();
	through.step.countNow();
	through.step.heard(UP);
	assert.deepEqual([through.of('count'), through.watches.length, through.step.refs.turn.current], [2, 1, 2]);
	await through.watches[0].tell(true);
	assert.equal(through.of('count afresh'), 1);
	assert.equal(through.step.refs.turn.current, 3);
});

test('over the real lifecycle: the watch goes on through a count that gives the standing number back, and a part of the page that comes then is counted once', async () => {
	const { step, settles, runs, pass, tall, watching } = await opened();
	assert.deepEqual([settles.length, watching()], [1, 1]);
	step.choose();
	step.countNow();
	await quiet();
	assert.deepEqual([settles.length, watching()], [1, 1], 'the number that stands is given back, and the page is watched as before');
	tall.to(4600);
	await pass(CHANGED_STILL_MS);
	await quiet();
	assert.deepEqual([settles.length, runs.length, step.turns], [2, 2, 3]);
	await pass(10000);
	assert.deepEqual([settles.length, watching()], [2, 1]);
});

test('a page that tells has no wait for files begun beside the one that stands, also where it is only noted: past AGAIN_MOST the file that comes is heard once', async () => {
	// ("Where the page's watch told, nothing goes on: […] a second wait for the files beside the one that stands was every
	//  arrival counted twice")
	const { step, files, watches, pass, of } = counted();
	for (let time = 0; time < AGAIN_MOST; time += 1) await files.at(-1).tell(CAME);
	assert.deepEqual([of('count afresh'), files.length], [AGAIN_MOST, 1 + AGAIN_MOST]);
	step.heard(UP);
	await watches.at(-1).tell(true);
	assert.deepEqual([of('count afresh'), files.length, pass.ticking()], [AGAIN_MOST, 1 + AGAIN_MOST, [AGAIN_QUIET_MS]], 'counted once it rests, and no file is asked after anew');
	await pass(1000);
	await files.at(-1).tell(CAME);
	assert.deepEqual([files.length, pass.ticking()], [2 + AGAIN_MOST, [AGAIN_QUIET_MS]], 'the wait for the files that stood has heard, goes on, and has the rest begun anew');
	await pass(AGAIN_QUIET_MS);
	assert.equal(of('count afresh'), AGAIN_MOST + 1, 'one count for the two');
});

// ---------------------------------------------------------------- the count that waits for a rest

/** The step past AGAIN_MOST, one more file come: the count of it waits for the files to rest. */
async function resting() {
	const it = counted();
	for (let time = 0; time <= AGAIN_MOST; time += 1) await it.files.at(-1).tell(CAME);
	assert.deepEqual([it.of('count afresh'), it.pass.ticking()], [AGAIN_MOST, [AGAIN_QUIET_MS]]);
	return it;
}

test('a wait that brought nothing does not begin the rest anew, nor count sooner: only what came is counted, a rest after it came', async () => {
	const { step, files, pass, of } = await resting();
	await pass(2000);
	await files.at(-1).tell(NOTHING);
	assert.deepEqual([pass.ticking(), files.length], [[AGAIN_QUIET_MS - 2000], 3 + AGAIN_MOST]);
	await pass(AGAIN_QUIET_MS - 2000);
	assert.equal(of('count afresh'), AGAIN_MOST + 1);
	assert.equal(step.refs.resting.current, null);
	assert.deepEqual(pass.ticking(), []);
});

test('a count of the reader\'s choices takes the timer with it, and so does a print\'s of choices whose count was due: nothing is counted a second time once it would have run out', async () => {
	for (const counts of [({ step }) => step.countNow(), ({ step, edition }) => { edition.print = () => undefined; step.print(); }]) {
		const it = await resting();
		await it.pass(1000);
		it.edition.options = { size: 'l' };
		it.step.choose();
		counts(it);
		assert.deepEqual([it.of('count'), it.pass.ticking(), it.step.refs.resting.current], [2, [], null]);
		await it.pass(2 * AGAIN_QUIET_MS);
		assert.equal(it.of('count afresh'), AGAIN_MOST);
	}
});

test('a rest that is over while a choice waits, is being worked in or has its count due counts nothing: the count of the choice has what came', async () => {
	const busy = {
		'a count is due': ({ step }) => step.choose(),
		'a choice waits': ({ step }) => { step.waiting.current = { size: 'l' }; },
		'a choice is being worked in': ({ step }) => { step.working.current = () => {}; },
		'other choices are in force': ({ edition }) => { edition.options = { size: 'l' }; },
	};
	for (const [name, happens] of Object.entries(busy)) {
		const it = await resting();
		happens(it);
		const before = it.asked.length;
		await it.pass(2 * AGAIN_QUIET_MS);
		assert.deepEqual([it.asked.length, it.pass.ticking(), it.step.refs.resting.current], [before, [], null], name);
	}
});

// ---------------------------------------------------------------- leaving

test('leaving ends every wait: the timer is gone, the sheets come down before the edition goes, and whatever is heard from then on counts nothing, nor for the same edition put on again in its place', async () => {
	// ("(what a wait hears from now on is nobody's)")
	const it = await resting();
	const { step, edition, files, watches, pass, asked, of } = it;
	step.heard({ open: true, down: () => asked.push('down') });
	assert.notEqual(step.refs.watched.current, null);
	const stood = step.refs.turn.current;
	step.leave();
	assert.deepEqual(asked.slice(-2), ['down', 'exit']);
	assert.deepEqual([pass.ticking(), step.refs.resting.current, step.refs.watched.current, step.held.current, step.due.current], [[], null, null, null, null]);
	assert.notEqual(step.refs.turn.current, stood);
	const before = asked.length;
	// (the same edition with the same choices, held once more: what was waited for before belongs to the opening before)
	Object.assign(edition, { entered: true });
	step.held.current = edition;
	await files.at(-1).tell(CAME);
	await watches.at(-1).tell(false);
	await pass(2 * AGAIN_QUIET_MS);
	assert.equal(asked.length, before);
	// (and that opening has waits of its own)
	step.choose();
	step.countNow();
	await files.at(-1).tell(CAME);
	assert.deepEqual([of('count'), of('count afresh')], [2, AGAIN_MOST + 1]);
	// (left twice: once is enough)
	step.leave();
	step.leave();
	assert.equal(of('exit'), 2);
});

test('over the real lifecycle: a step that is closed with a picture on its way, its page changing, counts nothing for either; opened again in its place, each is counted once', async () => {
	const { step, edition, settles, printed, pass, picture, tall, watching } = await opened({ pictures: ['chart', 'plan'] });
	assert.deepEqual([settles.length, watching() > 0], [1, true]);
	tall.to(4600);
	await pass(CHANGED_STILL_MS - 50);
	step.leave();
	await quiet();
	assert.deepEqual([edition.entered, watching()], [false, 0], 'nobody looks at the page any more');
	picture('chart').comes();
	await pass(10000);
	assert.deepEqual([settles.length, step.shown.length], [1, 1]);
	// (opened again: the same edition of the page)
	edition.enter({}, { studio: true });
	step.held.current = edition;
	step.choose();
	step.countNow(true);
	await quiet();
	assert.equal(settles.length, 2);
	picture('plan').comes();
	tall.to(4900);
	await pass(10000);
	assert.deepEqual([settles.length, step.shown.at(-1), printed.length], [3, SHEETS, 0], 'one count for the picture that came');
});
