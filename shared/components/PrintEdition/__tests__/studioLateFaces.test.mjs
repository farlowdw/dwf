/**
 * studioLateFaces.test.mjs: what the options step does while a file of the page is on its way, a face of its type (a font
 * file) or a picture (../Studio/Studio.jsx: facesOf, lateFacesOf, countNow, countAgain and Print), run over the real
 * lifecycle.
 *
 * WHAT IS PROVEN
 *   - a count waits for the faces the edition calls for, up to that wait's limit, and is then made with what is there; a
 *     file that ran that limit out holds neither the next choice nor Print up;
 *   - a face slower than that has the sheets counted again when it is there, however long it took: whatever the browser
 *     prints from then on, by the step or by its own print command, is the page in its own type;
 *   - only a face that has COME does: a file that fails, and one that never answers, leave the one count there is, and
 *     what is on its way still is waited for in turn;
 *   - the same of a picture, one that fails among those that have come: something else stands in its place then; and
 *     neither a face nor a picture that never answers keeps the other's sheets from the reader;
 *   - a face that only a count's own layout called for is waited for in the same way, and one that such a second count
 *     calls for again; where nothing is on its way any more the step counts no further;
 *   - the sheets stay up meanwhile: a count made again never says that the step is busy;
 *   - Print, whatever the step is at: one print, of a page counted with what is there when it is made, and no count more
 *     than that takes; the step says that a print waits for as long as it does, and that it is busy only for a count; where
 *     that count ends with a file on its way the print goes out a fifth of a second after it, no sooner and no later;
 *   - nothing is counted again once the step was closed, a choice was made, or one is waiting or being worked in;
 *   - an edition that cannot say what is on its way is counted all the same.
 *
 * HOW IT IS RUN
 *   The step as a whole needs a browser. These functions touch nothing but the edition, a few of the step's refs and
 *   five of its setters: they are taken out of the source as they stand there and given stand-ins for those
 *   (studioSource.mjs, stepOver), and so is what the Print button runs. The page and its edition are lateFaces.mjs's: a
 *   file that is missing makes the page a sheet longer, and the clock is the fake window's.
 *
 * HOW TO CHANGE IT
 *   A function of the step's that one of these comes to call, a ref or a setter goes into studioSource.mjs. How they stand
 *   in the step (who calls them, and when) is read in studioDom.test.mjs. How often the step counts again,
 *   and which presses of Print it takes, is studioAgain.test.mjs; which of its waits counts is studioWaits.test.mjs. The
 *   test marked todo holds what the code leaves undone today, and says so itself; its mark has the price.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../../../lib/print/faces.js';
import { HEAR_ASKS, HEAR_EVERY_MS } from '../../../lib/print/lifecycle.js';
import { SHEETS, askingForm, faceOf, pageWith, quiet, timed } from '../../../lib/print/__tests__/lateFaces.mjs';
import { stepOver } from './studioSource.mjs';

/** A page whose edition is on under an open step, with the count of its choices due. */
function opened(options) {
	const page = pageWith(options);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition, page.win);
	step.choose();
	/** The wait that has a limit comes to it: the clock goes there, its timer runs, and what waited goes on. */
	const limit = async () => {
		page.win.clock += FACES_LIMIT_MS;
		page.win.runTimers();
		await quiet();
	};
	return { ...page, step, limit };
}

/** The timers of a window that have yet to run, as their lengths. */
const ticking = (win) => win.timers.filter((timer) => timer.run).map((timer) => timer.ms);

/** How long a print listens after a count that ended with a file on its way, before it goes out (lifecycle.js, heardSince). */
const LISTENED_MS = (HEAR_ASKS - 1) * HEAR_EVERY_MS;

test('with every face there the sheets are counted once, at once, and nothing is waited for', async () => {
	const { step, settles, win, limit } = opened();
	const before = ticking(win);
	step.countNow();
	assert.deepEqual([step.shown, step.said, step.turns], [[SHEETS], ['pending: false', 'busy: false'], 1]);
	assert.equal(step.due.current, null);
	assert.deepEqual(ticking(win), before, 'no timer of its own');
	await limit();
	assert.deepEqual([step.shown, settles], [[SHEETS], ['']]);
});

test('a face that comes in time: the count waits for it, is made once, in the face, and nothing follows', async () => {
	const { step, edition, settles, face, limit } = opened({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	step.countNow();
	await quiet();
	assert.deepEqual([step.shown, step.said, step.turns], [[], [], 0], 'the step stays busy until there is something to show');
	assert.equal(step.due.current, edition.options, 'and the count stays due');
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([step.shown, step.said, settles], [[SHEETS], ['pending: false', 'busy: false'], ['']]);
	await limit();
	assert.deepEqual([step.shown, step.turns], [[SHEETS], 1]);
});

test('a face slower than the wait: the sheets are shown as they are at its limit, and counted once more when the face is there, however long that takes', async () => {
	const { step, edition, runs, settles, face, win, limit } = opened({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	step.countNow();
	await limit();
	assert.deepEqual([step.shown, step.said], [[SHEETS + 1], ['pending: false', 'busy: false']], 'counted with what is there: the step is not held up longer');
	// (from here on only the face counts: an hour of clock, and every timer there is, bring no count)
	for (let hour = 0; hour < 5; hour += 1) {
		win.clock += 3_600_000;
		win.runTimers();
		await quiet();
	}
	assert.deepEqual(ticking(win), [], 'nothing ticks meanwhile');
	assert.deepEqual(step.shown, [SHEETS + 1], 'and no count is made for a file that has not come');
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual(step.shown, [SHEETS + 1, SHEETS], 'the face is there: counted once more, and shown at once, nothing else being on its way');
	assert.equal(step.turns, 2, 'the preview is told each time');
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['Mono 600', '']], 'with the pieces once more: they had measured the stand-in');
	assert.equal(edition.facts.count.sheets, SHEETS);
	assert.deepEqual(step.said, ['pending: false', 'busy: false'], 'the sheets stay up: a count made again is not a step that is busy');
	await limit();
	assert.equal(step.shown.length, 2, 'and there it ends');
});

test('what the browser prints once the slow face is there is the page in its own type: by the step\'s Print, and by its own print command; and no count more is made for it', async () => {
	for (const print of ['the step\'s', 'the browser\'s own']) {
		const { step, engine, settles, printed, win, face, limit, tables } = opened({ settle: ['Mono 600'] });
		engine.installPrintListeners();
		const printing = () => {
			if (print === 'the step\'s') {
				step.print();
				return;
			}
			win.dispatchEvent(new win.Event('beforeprint'));
			win.print();
			win.dispatchEvent(new win.Event('afterprint'));
		};
		step.countNow();
		await limit();
		assert.equal(tables[0].getAttribute('data-entry'), String(SHEETS + 1), print);
		face('Mono 600').arrive();
		await quiet();
		printing();
		assert.deepEqual(printed, [String(SHEETS)], print);
		await quiet();
		assert.equal(tables[0].getAttribute('data-entry'), String(SHEETS), print);
		assert.deepEqual([step.shown, settles], [[SHEETS + 1, SHEETS], ['Mono 600', '']], `${print}: and the step shows that number`);
	}
});

test('a face whose file fails, and one whose file never answers, leave the one count there is: nothing came that it was made without', async () => {
	// ("A wait that ends with nothing arrived (a file failed, the faces let go) counts nothing: the sheets shown are
	//  right as they are." "A file that never answers leaves the sheets as they were counted.")
	const failing = opened({ settle: ['Mono 600'] });
	failing.step.countNow();
	await failing.limit();
	failing.face('Mono 600').fail();
	await quiet();
	for (let more = 0; more < 3; more += 1) await failing.limit();
	assert.deepEqual([failing.step.shown, failing.step.turns, failing.settles], [[SHEETS + 1], 1, ['Mono 600']]);
	// (failed while the first count waited for it: that count is made at once, and is the one)
	const early = opened({ settle: ['Mono 600'], pieces: ['Mono 600'] });
	early.step.countNow();
	early.face('Mono 600').fail();
	await quiet();
	for (let more = 0; more < 3; more += 1) await early.limit();
	assert.deepEqual([early.step.shown, early.runs, early.settles], [[SHEETS + 1], ['Mono 600'], ['Mono 600']]);

	const silent = opened({ settle: ['Mono 600'] });
	silent.step.countNow();
	for (let more = 0; more < 6; more += 1) await silent.limit();
	assert.deepEqual([silent.step.shown, silent.step.turns, ticking(silent.win)], [[SHEETS + 1], 1, []], 'one count for a face that never comes');
});

test('two faces on their way, one come and one not: the step counts with the one that came a moment after it, and waits for the other in turn', async () => {
	// ("the step waits for the first file to come, a moment longer for the others (edition.faces({ patient: true })),
	//  counts, and waits for the rest in turn")
	const { step, settles, win, face, limit } = opened({ settle: ['Mono 600', 'Serif 400'] });
	step.countNow();
	await limit();
	assert.deepEqual(step.shown, [SHEETS + 2]);
	face('Serif 400').arrive();
	await quiet();
	assert.equal(step.shown.length, 1, 'the other one may be there in a moment');
	assert.deepEqual(ticking(win), [FACES_LIMIT_MS]);
	await limit();
	assert.deepEqual(step.shown, [SHEETS + 2, SHEETS + 1], 'it is not: what has come is shown');
	for (let more = 0; more < 3; more += 1) await limit();
	assert.equal(step.shown.length, 2, 'and one file that never answers keeps no other\'s sheets from the reader, nor has them counted over and over');
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual(step.shown, [SHEETS + 2, SHEETS + 1, SHEETS]);
	assert.deepEqual(settles, ['Mono 600, Serif 400', 'Mono 600', '']);
	assert.equal(step.turns, 3);
	// (both there within the moment: one count for the two)
	const both = opened({ settle: ['Mono 600', 'Serif 400'] });
	both.step.countNow();
	await both.limit();
	both.face('Serif 400').arrive();
	await quiet();
	both.face('Mono 600').arrive();
	await quiet();
	await both.limit();
	assert.deepEqual([both.step.shown, both.settles], [[SHEETS + 2, SHEETS], ['Mono 600, Serif 400', '']]);
});

test('of two faces one fails: that counts nothing, and the other is waited for still, and counted when it is there', async () => {
	const { step, settles, face, limit } = opened({ settle: ['Mono 600', 'Serif 400'] });
	step.countNow();
	await limit();
	face('Serif 400').fail();
	await quiet();
	await limit();
	assert.deepEqual([step.shown, step.turns], [[SHEETS + 2], 1], 'the wait ended with nothing arrived');
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([step.shown, settles], [[SHEETS + 2, SHEETS + 1], ['Mono 600, Serif 400', 'Serif 400']], 'the next wait brought one');
	await limit();
	assert.equal(step.shown.length, 2);
});

test('what the browser prints while one of two faces is there is counted anew with the one that came, and the step ends at the page with both', async () => {
	const { step, engine, win, face, limit, tables } = opened({ settle: ['Mono 600', 'Serif 400'] });
	engine.installPrintListeners();
	step.countNow();
	await limit();
	face('Serif 400').arrive();
	await quiet();
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(tables[0].getAttribute('data-entry'), String(SHEETS + 1), 'the print command waits for nobody, and goes by what is there');
	win.dispatchEvent(new win.Event('afterprint'));
	await limit();
	assert.equal(step.shown.at(-1), SHEETS + 1);
	face('Mono 600').arrive();
	await quiet();
	assert.equal(step.shown.at(-1), SHEETS);
});

test('a face that came, and that a print has counted since, is not counted a second time for the step', {
	todo: 'known and left (Studio.jsx > countAgain, "The price"): it asks for a fresh count wherever its wait brought a face, whoever has counted since. With a second file on its way, a print (the browser\'s command, or window.__pe.count()) that comes between the arrival and the end of the wait, up to 1.5 s, has made that very count, and it is made once more: one to three seconds on a long page, for the same sheets. One wait at a time (waitOn) does not change that: a print\'s count is not the step\'s, and begins no wait of its own',
}, async () => {
	// ("The sheets counted once more for the same choices, after a wait for faces that the count before it did not have")
	const { step, engine, win, settles, face, limit } = opened({ settle: ['Mono 600', 'Serif 400'] });
	engine.installPrintListeners();
	step.countNow();
	await limit();
	face('Serif 400').arrive();
	await quiet();
	win.dispatchEvent(new win.Event('beforeprint'));
	win.dispatchEvent(new win.Event('afterprint'));
	const counted = ['Mono 600, Serif 400', 'Mono 600'];
	assert.deepEqual(settles, counted, 'the print\'s count has the face that came');
	await limit();
	assert.deepEqual(settles, counted, 'and nothing has come since');
	assert.equal(step.shown.at(-1), SHEETS + 1, 'which is the count the step shows');
});

test('a face that only the count\'s own layout calls for: counted at once in its stand-in, and once more when it is there, in time or late', async () => {
	for (const waits of [0, 1]) {
		const { step, settles, face, limit } = opened({ settle: ['Mono 600'] });
		step.countNow();
		assert.deepEqual(step.shown, [SHEETS + 1], 'nothing was on its way as the step asked');
		for (let past = 0; past < waits; past += 1) await limit();
		face('Mono 600').arrive();
		await quiet();
		assert.deepEqual(step.shown, [SHEETS + 1, SHEETS]);
		await limit();
		assert.deepEqual(settles, ['Mono 600', '']);
	}
});

test('several faces, each called for by the layout the one before it gave: every one is waited for in turn, and the last count is in all of them', async () => {
	// (the settle asks for the second face only once it has the first, and for the third once it has the second: after
	//  that count's own notes were taken, so only the step's wait knows of them, and asks for a count afresh)
	const { step, edition, doc, face, settles, limit } = opened({ settle: ['Mono 600'] });
	const faces = [face('Mono 600'), faceOf('Serif 400'), faceOf('Hand 500')];
	doc.fonts = { forEach: (visit) => faces.forEach(visit) };
	const { count } = edition;
	edition.count = (how) => {
		const counted = count(how);
		// (what is laid out in the first face calls for the second, and so on)
		const at = faces.findIndex((one) => one.status !== 'loaded');
		if (at > 0) faces[at].need();
		return counted;
	};
	step.countNow();
	for (const one of faces) {
		await limit();
		await limit();
		assert.equal(one.status, 'loading', `${one.family} is on its way`);
		const before = step.shown.length;
		one.arrive();
		await quiet();
		assert.deepEqual([step.shown.length, settles.length], [before + 1, before + 1], `counted once more when ${one.family} is there, and not told the count that stood`);
	}
	await limit();
	assert.deepEqual([step.shown.length, step.shown.at(-1)], [1 + faces.length, SHEETS], 'once in the first stand-in, then once for each face');
});

test('nothing is counted again once the step was closed, or while a count is due, a choice waits or one is being worked in', async () => {
	const after = {
		'the step was closed': ({ step, edition }) => {
			step.held.current = null;
			edition.exit();
		},
		'closed and opened again: another opening has a count of its own': ({ step, edition }) => {
			edition.exit();
			edition.enter({}, { studio: true });
			step.held.current = edition;
		},
		'the edition is off, though the step holds it still': ({ edition }) => edition.exit(),
		'the step holds another edition': ({ step }) => {
			step.held.current = pageWith().edition;
		},
		'a count is due': ({ step, edition }) => {
			step.due.current = edition.options;
		},
		'a choice waits': ({ step }) => {
			step.waiting.current = { size: 'l' };
		},
		'a choice is being worked in': ({ step }) => {
			step.working.current = () => {};
		},
		'other choices are in force': ({ edition }) => edition.apply({ size: 'l' }),
	};
	for (const waits of [0, 1, 2]) {
		for (const [name, happens] of Object.entries(after)) {
			const page = opened({ settle: ['Mono 600'] });
			const { step, settles, face, limit } = page;
			step.countNow();
			for (let past = 0; past < waits; past += 1) await limit();
			const before = [step.shown.length, step.turns, settles.length];
			happens(page);
			face('Mono 600').arrive();
			await quiet();
			await limit();
			assert.deepEqual([step.shown.length, step.turns, settles.length], before, `${name}, after ${waits} waits`);
		}
	}
	// (and without any of them it is, so that the cases above say something)
	const plain = opened({ settle: ['Mono 600'] });
	plain.step.countNow();
	const before = plain.step.shown.length;
	plain.face('Mono 600').arrive();
	await quiet();
	assert.equal(plain.step.shown.length, before + 1);
});

test('a choice made while a slow face is waited for: the face brings the new choices one count, and the older wait adds none', async () => {
	const { step, edition, settles, face, limit } = opened({ settle: ['Mono 600'] });
	step.countNow();
	await limit();
	assert.equal(settles.length, 1);
	edition.apply({ size: 'l' });
	step.choose();
	step.countNow();
	await limit();
	assert.equal(settles.length, 2, 'the new choices are counted at the end of their own wait');
	face('Mono 600').arrive();
	await quiet();
	await limit();
	assert.deepEqual(settles, ['Mono 600', 'Mono 600', '']);
	assert.equal(step.shown.at(-1), SHEETS);
});

test('a choice that asks for something of its own: the count waits for it first, then for the faces of the page dressed with it, and once more for a slow one', async () => {
	const { form, make } = askingForm();
	const { step, edition, settles, face, limit } = opened({ settle: ['Mono 600'], pieces: ['Mono 600'], forms: [form] });
	edition.apply({ docs: 'first' });
	step.choose();
	step.countNow();
	await quiet();
	assert.deepEqual([step.shown, settles], [[], []]);
	make();
	await quiet();
	assert.deepEqual(step.shown, [], 'dressed with it: the faces of that page are waited for now');
	await limit();
	assert.deepEqual(step.shown, [SHEETS + 1]);
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([step.shown.at(-1), settles], [SHEETS, ['Mono 600', '']]);
});

// ---------------------------------------------------------------- Print, whatever the step is at

test('Print with a count due and nothing on its way: the page is counted once, printed in the same go, and the step shows that count', async () => {
	const { step, settles, printed } = opened();
	step.print();
	assert.deepEqual([printed, settles, step.shown], [[String(SHEETS)], [''], [SHEETS]]);
	assert.deepEqual(step.done, ['worked in', 'called off', 'focus'], 'the choices that waited are worked in first, and the wait before the count is called off');
	assert.deepEqual([step.said, step.due.current], [['pending: false', 'busy: false'], null]);
	step.print();
	await quiet();
	assert.deepEqual([printed.length, settles.length], [2, 1], 'a second print of the same page counts nothing');
});

test('Print while the first count waits for a face: one print and one count, both of the page in its face; the step is busy until then, and says that a print waits', async () => {
	// ("the print waits for it, and the count with it. The bar runs until the print has gone out")
	const { step, runs, settles, printed, face, limit } = opened({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	step.countNow();
	await quiet();
	step.print();
	await quiet();
	assert.deepEqual([printed, step.shown, step.said], [[], [], ['waits: true']], 'nothing is printed or shown before the face is there');
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([printed, step.shown, step.said], [[String(SHEETS)], [SHEETS], ['waits: true', 'pending: false', 'busy: false', 'waits: false']]);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['']], 'one count for the two that asked');
	await limit();
	assert.deepEqual([printed.length, settles.length, step.shown.length], [1, 1, 1]);
});

test('Print while the first count waits for a face that does not come in time: one count at the limit, shown, and printed a fifth of a second later; and the face, once it is there, has the sheets counted once more and nothing printed', async () => {
	// ("So where the settle ended with something on its way, print() lets the thread go and asks whether any of it has come,
	//  HEAR_ASKS times, HEAR_EVERY_MS apart (a fifth of a second […])", lifecycle.js)
	const { step, win, settles, printed, face } = opened({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	const pass = timed(win);
	step.countNow();
	step.print();
	await pass(FACES_LIMIT_MS);
	assert.deepEqual([printed, step.shown, settles], [[], [SHEETS + 1], ['Mono 600']], 'counted, and shown');
	assert.ok(LISTENED_MS > 150 && LISTENED_MS < 250, `a fifth of a second: ${LISTENED_MS} ms`);
	await pass(LISTENED_MS - 1);
	assert.deepEqual([printed, step.said.at(-1)], [[], 'busy: false'], 'the bar still runs: the print has not gone out');
	await pass(1);
	assert.deepEqual([printed, step.shown, settles], [[String(SHEETS + 1)], [SHEETS + 1], ['Mono 600']], 'the reader is not kept from the paper by a slow file');
	assert.deepEqual(step.said, ['waits: true', 'pending: false', 'busy: false', 'waits: false']);
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([printed.length, step.shown, settles], [1, [SHEETS + 1, SHEETS], ['Mono 600', '']]);
	assert.deepEqual(pass.ticking(), [], 'and nothing ticks on');
	// (come while the print listens: the step has the sheets counted with it, and that very count is what is printed)
	const heard = opened({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	const on = timed(heard.win);
	heard.step.countNow();
	heard.step.print();
	await on(FACES_LIMIT_MS + LISTENED_MS / 2);
	heard.face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([heard.printed, heard.step.shown, heard.settles], [[], [SHEETS + 1, SHEETS], ['Mono 600', '']]);
	await on(LISTENED_MS / 2);
	assert.deepEqual([heard.printed, heard.step.shown, heard.settles.length], [[String(SHEETS)], [SHEETS + 1, SHEETS], 2], 'and no count more is made for the print');
	assert.equal(heard.step.said.at(-1), 'waits: false');
});

test('Print after a count in a stand-in, a face that only that count called for on its way: the print waits for it, and the page in its face is counted once for the step and the print', async () => {
	const { step, settles, printed, face } = opened({ settle: ['Mono 600'] });
	step.countNow();
	assert.deepEqual(step.shown, [SHEETS + 1], 'nothing was on its way as the step asked: no wait has run out for it');
	step.print();
	await quiet();
	assert.deepEqual([printed, step.said], [[], ['pending: false', 'busy: false', 'waits: true']], 'the sheets stay up meanwhile: no count is due, and the step is not busy');
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([printed, step.shown, settles], [[String(SHEETS)], [SHEETS + 1, SHEETS], ['Mono 600', '']]);
	assert.equal(step.said.at(-1), 'waits: false');
});

test('a file that never answers holds the step up once: at the next choice nobody waits for it any more, and at Print only as long as the browser is listened to after a count; once it comes after all the sheets are counted with it', async () => {
	// ("A file that never answers ran every wait to its limit: each choice in the options step, and each Print, stood still
	//  for FACES_LIMIT_MS […]. So what a wait with a limit gave up on is remembered for the page view […]. A patient wait
	//  still does: when the file comes after all, the count is made anew", lifecycle.js)
	assert.ok(LISTENED_MS < FACES_LIMIT_MS / 5, 'the one is no wait beside the other');
	for (const [name, options, missing] of [['a face', { pieces: ['Mono 600'], settle: ['Mono 600'] }, 'Mono 600'], ['a picture', { pictures: ['chart'] }, 'chart']]) {
		const { step, edition, win, settles, printed, face, picture } = opened(options);
		const pass = timed(win);
		step.countNow();
		await quiet();
		assert.deepEqual([step.shown, pass.ticking()], [[], [FACES_LIMIT_MS]], `${name}: the first count waits for it`);
		await pass(FACES_LIMIT_MS);
		assert.deepEqual([step.shown, pass.ticking()], [[SHEETS + 1], []], name);
		// (a choice, and its count in the same go)
		edition.apply({ size: 'l' });
		step.choose();
		step.countNow();
		assert.deepEqual([step.shown, step.said.slice(-2), pass.ticking()], [[SHEETS + 1, SHEETS + 1], ['pending: false', 'busy: false'], []], `${name}: counted at once`);
		// (and Print: the listening after its count, and not the limit)
		step.print();
		await pass(LISTENED_MS - 1);
		assert.deepEqual([printed, step.said.at(-1)], [[], 'waits: true'], name);
		await pass(1);
		assert.deepEqual([printed, settles, pass.ticking()], [[String(SHEETS + 1)], [missing, missing], []], `${name}: printed as counted, and nothing more is waited for`);
		assert.equal(step.said.at(-1), 'waits: false');
		if (options.pictures) picture('chart').comes();
		else face('Mono 600').arrive();
		await quiet();
		assert.deepEqual([step.shown.at(-1), settles, printed.length], [SHEETS, [missing, missing, ''], 1], `${name}: heard all the same`);
	}
});

// ---------------------------------------------------------------- pictures

test('a picture that is slower than the wait: the sheets are shown without it at the limit, and counted once more when it is there, with the pieces once more, however long that takes', async () => {
	// ("(a picture that has come or failed is an arrival as a face is: lifecycle.js > A COUNT WITHOUT A PICTURE)")
	const { step, edition, runs, settles, win, picture, limit } = opened({ pictures: ['chart'] });
	step.countNow();
	await quiet();
	assert.deepEqual([step.shown, step.said], [[], []], 'the count waits for it, and the step is busy until then');
	await limit();
	assert.deepEqual([step.shown, step.said], [[SHEETS + 1], ['pending: false', 'busy: false']]);
	win.clock += 3_600_000;
	win.runTimers();
	await quiet();
	assert.equal(step.shown.length, 1, 'nothing but the picture brings a count');
	picture('chart').comes();
	await quiet();
	assert.deepEqual([step.shown, runs, settles], [[SHEETS + 1, SHEETS], ['chart', ''], ['chart', '']], 'the pieces had fitted a picture they had not seen');
	assert.deepEqual([step.turns, edition.facts.count.sheets, step.said.length], [2, SHEETS, 2], 'the preview is told, and the step is not busy for it');
	await limit();
	assert.deepEqual([step.shown.length, picture('chart').listening()], [2, 0], 'and there it ends');
	// (there in time: one count, with it)
	const early = opened({ pictures: ['chart'] });
	early.step.countNow();
	early.picture('chart').comes();
	await quiet();
	assert.deepEqual([early.step.shown, early.settles, early.runs], [[SHEETS], [''], ['chart', '']]);
});

test('a picture whose file fails has the sheets counted once more as well, for something else stands in its place then; one that never answers does not', async () => {
	// ("their file has failed", pictures.js > picturesCame; "a file that failed gets something quiet in its place")
	const { step, settles, picture, limit } = opened({ pictures: ['chart'] });
	step.countNow();
	await limit();
	picture('chart').fails();
	await quiet();
	assert.deepEqual([step.shown.length, settles], [2, ['chart', 'chart failed']]);
	for (let more = 0; more < 3; more += 1) await limit();
	assert.equal(step.shown.length, 2);
	const silent = opened({ pictures: ['chart'] });
	silent.step.countNow();
	for (let more = 0; more < 6; more += 1) await silent.limit();
	assert.deepEqual([silent.step.shown, silent.settles, ticking(silent.win)], [[SHEETS + 1], ['chart'], []]);
});

test('a face that never answers keeps no picture\'s sheets from the reader, nor a picture a face\'s; and a wait that ended with neither come counts nothing, and is made again', async () => {
	// ("A patient wait ends with whichever of the two has something first", lifecycle.js; "Whatever is on its way still is
	//  waited for in turn")
	const { step, settles, face, picture, limit } = opened({ pieces: ['Mono 600'], pictures: ['chart', 'plan'] });
	step.countNow();
	await limit();
	assert.deepEqual(step.shown, [SHEETS + 3]);
	picture('chart').comes();
	await quiet();
	await limit();
	assert.deepEqual([step.shown, settles.at(-1)], [[SHEETS + 3, SHEETS + 2], 'plan'], 'the face and the other picture are on their way still');
	face('Mono 600').fail();
	await quiet();
	await limit();
	assert.equal(step.shown.length, 2, 'a face that failed is no arrival: nothing came that the count was made without');
	picture('plan').comes();
	await quiet();
	assert.deepEqual([step.shown.length, settles.length, settles.at(-1)], [3, 3, ''], 'and the next wait brought the other picture');
	// (the other way round: the picture never answers)
	const other = opened({ pieces: ['Mono 600'], pictures: ['chart'] });
	other.step.countNow();
	await other.limit();
	other.face('Mono 600').arrive();
	await quiet();
	assert.deepEqual(other.step.shown, [SHEETS + 2, SHEETS + 1]);
	other.picture('chart').comes();
	await quiet();
	assert.deepEqual(other.step.shown, [SHEETS + 2, SHEETS + 1, SHEETS]);
});

test('a font file that fails keeps no picture that came from the sheets, whatever else never answers', async () => {
	// ("An answer with nothing come is completed with what has come since the stay's notes were taken", lifecycle.js: the wait
	//  for the faces, ended by the file that failed, had nothing to tell while the wait for the pictures had had one, and the
	//  picture was told by no later wait: 32 sheets shown for good on a public page, 40 printed. Found by the walks of
	//  studioWalk.test.mjs, three times in five thousand)
	const { step, settles, face, picture, limit } = opened({ pieces: ['Mono 600'], pictures: ['chart', 'plan'] });
	step.countNow();
	await limit();
	picture('chart').comes();
	face('Mono 600').fail();
	await quiet();
	for (let more = 0; more < 3; more += 1) await limit();
	assert.deepEqual([step.shown, settles.at(-1)], [[SHEETS + 3, SHEETS + 2], 'plan']);
});

test('a wait that a failed file ended is made again at once, whatever the other of the two waits for: a face that comes after it is counted, though a picture never answers', async () => {
	// ("what has come is shown soon, and the caller asks again for the rest", pictures.js. A file that failed ends the wait for
	//  the faces a limit later, with the other face on its way still: were the wait for the pictures waited out before
	//  anybody asks again, and this one never ends, nobody would hear of that face)
	const { step, settles, face, limit } = opened({ pieces: ['Mono 600', 'Sans 700'], pictures: ['chart'] });
	step.countNow();
	await limit();
	assert.deepEqual(step.shown, [SHEETS + 3]);
	face('Mono 600').fail();
	await quiet();
	await limit();
	assert.equal(step.shown.length, 1, 'nothing has come yet');
	face('Sans 700').arrive();
	await quiet();
	assert.deepEqual([step.shown, settles], [[SHEETS + 3, SHEETS + 2], ['chart', 'chart']], 'the failed face and the picture are what it is without now');
});

test('Print while a picture is on its way waits for it: one print, of the page with the picture in it; and the sheets stay up meanwhile', async () => {
	// ("72 sheets were shown and stayed; Print counted and printed 78, the pictures unfitted; the page has 73", lifecycle.js)
	const { step, settles, printed, picture } = opened({ pictures: ['chart'] });
	step.countNow(true);
	assert.deepEqual([step.shown, step.said], [[SHEETS + 1], ['pending: false', 'busy: false']]);
	step.print();
	await quiet();
	assert.deepEqual([printed, step.said.slice(2)], [[], ['waits: true']], 'the bar alone: the step is not busy, and no count is due');
	picture('chart').comes();
	await quiet();
	assert.deepEqual([printed, settles, step.said.slice(2)], [[String(SHEETS)], ['chart', ''], ['waits: true', 'waits: false']]);
	assert.equal(step.shown.at(-1), SHEETS);
});

test('the step says that a print waits until the print has gone out, or was called off, or broke: never after that', async () => {
	// ("waits.then(gone, gone)": kept or broken)
	const broken = opened({ pictures: ['chart'] });
	broken.win.print = () => { throw new Error('no dialog'); };
	broken.step.print();
	await quiet();
	assert.deepEqual(broken.step.said, ['waits: true']);
	broken.picture('chart').comes();
	await quiet();
	assert.equal(broken.step.said.at(-1), 'waits: false', 'a window that cannot print');
	// (left meanwhile: that print is called off, and ends with its wait)
	const left = opened({ pictures: ['chart'] });
	left.step.print();
	left.edition.exit();
	await left.limit();
	assert.deepEqual([left.printed, left.step.said], [[], ['waits: true', 'waits: false']]);
	// (nothing on its way: nothing is said to wait)
	const plain = opened();
	plain.step.print();
	await quiet();
	assert.deepEqual([plain.printed.length, plain.step.said], [1, ['pending: false', 'busy: false']]);
	// (an edition whose print() answers something that is no promise: counted with what is there, and no word of a wait)
	const bare = stepOver({ entered: true, options: {}, count: () => ({ sheets: 1 }), print: () => true });
	bare.choose();
	bare.print();
	assert.deepEqual(bare.said, ['pending: false', 'busy: false']);
});

test('Print pressed twice while it waits prints once; pressed where the edition is off it closes the step, and prints nothing', async () => {
	const { step, printed, settles, face } = opened({ settle: ['Mono 600'], pieces: ['Mono 600'] });
	step.countNow();
	step.print();
	step.print();
	face('Mono 600').arrive();
	await quiet();
	assert.deepEqual([printed.length, settles.length], [1, 1]);
	const off = opened();
	off.edition.exit();
	off.step.print();
	off.step.held.current = null;
	off.step.print();
	assert.deepEqual([off.step.done, off.printed, off.settles], [['closed', 'closed'], [], []]);
});

test('an edition that cannot say what is on its way (no faces()) is counted, and counted again, all the same', () => {
	const asked = [];
	const options = {};
	const edition = {
		entered: true,
		options,
		count(how) {
			asked.push(how);
			return { sheets: asked.length };
		},
	};
	const step = stepOver(edition);
	/** What the wait that stands has heard. */
	const hears = (...waited) => step.countAgain(edition, options, waited[0], step.refs.turn.current);
	assert.deepEqual([step.facesOf(edition), step.lateFacesOf(edition)], [null, null]);
	step.choose();
	step.countNow();
	hears();
	assert.deepEqual([step.shown, asked], [[1, 2], [undefined, { fresh: true }]], 'the second one afresh: the first would be given back otherwise');
	// (nor is a wait that cannot say what came taken for one that brought nothing)
	for (const waited of [null, {}, { came: 1 }, { late: true, faces: ['Mono 600 normal'] }]) hears(waited);
	assert.equal(step.shown.length, 6);
	hears({ late: true, came: [] });
	assert.equal(step.shown.length, 6, 'and one that says that nothing did is');
	hears({ late: true, came: ['Mono 600 normal'] });
	assert.equal(step.shown.length, 7);
	// ("only where one of them has come (`waited.came`, `waited.pictures.came`)")
	hears({ late: true, came: [], pictures: { awaited: 2, came: 0 } });
	assert.equal(step.shown.length, 7, 'pictures were waited for, and none came');
	hears({ late: true, came: [], pictures: { awaited: 2, came: 1 } });
	assert.equal(step.shown.length, 8, 'one came');
	hears({ late: true, came: [], pieces: 0 });
	assert.equal(step.shown.length, 8, 'the engine had something on its way, and it came to nothing');
	hears({ late: true, came: [], pieces: 1 });
	assert.equal(step.shown.length, 9, 'more of what it prepares is there');
	// (no count is due any more: asked again without a choice, nothing is counted)
	step.countNow();
	step.countNow(true);
	step.held.current = null;
	step.choose();
	step.countNow();
	assert.equal(step.shown.length, 9);
});
