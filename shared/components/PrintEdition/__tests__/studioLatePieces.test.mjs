/**
 * studioLatePieces.test.mjs: what the options step does when it is opened in the first instant of a visit, before
 * what the engine prepares beside the page is there (../Studio/Studio.jsx: whenPrepared, facesOf, lateFacesOf,
 * countNow, countAgain, heard), run over the real lifecycle (lib/print/registry.js: PUT ON EARLY).
 *
 * WHAT IS PROVEN
 *   - the step waits for it BEFORE it puts the edition on, the early limit at the most: where it comes in time, the
 *     page is dressed once and the one count the reader sees is the page's with it;
 *   - where nothing is on its way, as at every other opening, the edition goes on in the same go; so it does with an
 *     engine that has no such wait; a close during the wait calls the rest of the opening off;
 *   - slower than the limit, the sheets are shown without it and counted afresh once it is there (`pieces` in the
 *     patient wait's answer; the count runs the pieces again), and the preview is told that there is something new;
 *   - what never comes, or fails, costs no count;
 *   - a choice made meanwhile is counted as ever, and what comes after it is shown with a count of those choices;
 *   - the panel is given the edition's facts as they are when the preview has its sheets: the engine puts the
 *     edition on again by itself for what a choice asks for by name, with facts of its own.
 *
 * HOW IT IS RUN
 *   As studioLateFaces.test.mjs: the step's functions are taken out of the source as they stand there
 *   (studioSource.mjs) and given stand-ins for the step's refs and setters. The page is lateFaces.mjs's, with a piece
 *   whose ready() ends when the test says so.
 *
 * HOW TO CHANGE IT
 *   The engine's side is lib/print/__tests__/early.test.mjs. A function of the step's that these come to call goes
 *   into FUNCTIONS, a ref or a setter into stepOver().
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EARLY_LIMIT_MS } from '../../../lib/print/registry.js';
import { SHEETS, pageWith, quiet } from '../../../lib/print/__tests__/lateFaces.mjs';
import { functionOf, stepRefs } from './studioSource.mjs';

/** The functions of the step this file runs. */
const FUNCTIONS = ['facesOf', 'lateFacesOf', 'countNow', 'sheetsUp', 'waitOn', 'watchOn', 'countAgain', 'heard', 'whenPrepared'];

/** The step's functions over an edition: `shown` the sheets of every count it showed, `turns` how often the preview was told. */
function stepOver(edition) {
	const shown = [];
	const said = [];
	const step = {
		held: { current: null }, due: { current: null }, waiting: { current: null }, working: { current: null }, opening: { current: null }, pagerNow: { current: null },
		shown, said, turns: 0, view: null, entered: 0,
	};
	const given = {
		...stepRefs(),
		held: step.held, due: step.due, waiting: step.waiting, working: step.working, opening: step.opening, pagerNow: step.pagerNow,
		setCount: (count) => { if (typeof count !== 'function') shown.push(count.sheets); },
		setPending: (value) => said.push(`pending: ${value}`),
		setBusy: (value) => said.push(`busy: ${value}`),
		setChangeKey: (next) => { step.turns = next(step.turns); },
		setPager() {},
		setView: (next) => { step.view = typeof next === 'function' ? next(step.view) : next; },
		originalOf: (facts) => (facts && facts.original) || null,
	};
	const make = new Function(...Object.keys(given), `${FUNCTIONS.map(functionOf).join('\n')}\nreturn { ${FUNCTIONS.join(', ')} };`);
	return Object.assign(step, make(...Object.values(given)), {
		/** A count of the choices in force is due, and the step goes to make it. */
		count() {
			step.due.current = edition.options;
			step.countNow();
		},
		/** The opening's second beat: the edition on once what is prepared is there, then the first count. */
		open() {
			step.whenPrepared(edition, () => {
				edition.enter({}, { studio: true });
				step.entered += 1;
				step.held.current = edition;
				step.count();
			});
		},
	});
}

/** Runs the timers that were set for `ms` and are still due, and no others. */
function runTimersOf(win, ms) {
	for (const timer of win.timers) {
		if (timer.ms !== ms || !timer.run) continue;
		const run = timer.run;
		timer.run = null;
		run();
	}
}

/** A page with a piece whose ready() ends when the test says so, and the step over its edition, not opened yet. */
function pageAndStep() {
	const state = { made: false, end: null, fail: null };
	const brand = {
		id: 'brand',
		order: 2,
		ready: () => new Promise((resolve, reject) => {
			state.end = () => { state.made = true; resolve(); };
			state.fail = () => reject(new Error('no such file'));
		}),
		apply(ctx) {
			ctx.ledger.attr(ctx.text, 'data-brand', state.made ? 'mark' : 'plain');
		},
	};
	const page = pageWith({ furniture: [brand] });
	const step = stepOver(page.edition);
	return { ...page, step, state, brand: () => page.text.getAttribute('data-brand') };
}

/** The same, opened in the first instant: nothing of the piece is there. */
function openedEarly() {
	const made = pageAndStep();
	made.step.open();
	return made;
}

test('opened in the first instant, what was on its way comes in time: the step waits before the edition goes on, then one dressing and one count', async () => {
	const { step, edition, settles, runs, state, brand } = openedEarly();
	await quiet();
	assert.equal(step.entered, 0, 'the edition is not put on while the step waits');
	assert.equal(edition.entered, false);
	assert.equal(typeof step.opening.current, 'function', 'and a close can call the rest of the opening off');
	assert.deepEqual(step.shown, []);
	state.end();
	await quiet();
	assert.equal(step.entered, 1);
	assert.equal(step.opening.current, null);
	assert.deepEqual(step.shown, [SHEETS]);
	assert.equal(brand(), 'mark');
	assert.equal(runs.length, 1, 'one dressing');
	assert.equal(settles.length, 1, 'one count');
	assert.equal(step.turns, 1);
	assert.deepEqual(step.said.slice(-2), ['pending: false', 'busy: false']);
});

test('nothing on its way, or an engine with no such wait: the edition goes on in the same go; a close during the wait calls the opening off', async () => {
	// everything was prepared at idle
	const ready = pageAndStep();
	const prepared = ready.edition.ready();
	await quiet();
	ready.state.end();
	await prepared;
	ready.step.open();
	assert.equal(ready.step.entered, 1, 'in the same go');
	assert.equal(ready.brand(), 'mark');
	await quiet();
	assert.deepEqual(ready.step.shown, [SHEETS]);

	// an engine that knows no prepared()
	const order = [];
	const older = stepOver({ options: {} });
	older.whenPrepared({}, () => order.push('on'));
	older.whenPrepared({ prepared: () => null }, () => order.push('on'));
	assert.deepEqual(order, ['on', 'on']);

	// closed while it waits: the edition never goes on, whatever comes later
	const closed = openedEarly();
	closed.step.opening.current();
	closed.state.end();
	await quiet();
	assert.equal(closed.step.entered, 0);
	assert.equal(closed.edition.entered, false);

	// a wait that breaks is no reason to show nothing
	let on = 0;
	older.whenPrepared({ prepared: () => Promise.reject(new Error('broken')) }, () => { on += 1; });
	await quiet();
	assert.equal(on, 1);
});

test('slower than the early limit: the sheets are shown without it, and counted afresh once it is there', async () => {
	const { step, win, settles, runs, state, brand } = openedEarly();
	runTimersOf(win, EARLY_LIMIT_MS);
	await quiet();
	assert.equal(step.entered, 1, 'the limit over, the edition goes on');
	assert.deepEqual(step.shown, [SHEETS], 'the reader has the sheets');
	assert.equal(brand(), 'plain');
	assert.equal(settles.length, 1);
	win.clock += 10 * EARLY_LIMIT_MS;
	await quiet();
	assert.equal(settles.length, 1, 'nothing is counted while it is on its way');
	assert.equal(runs.length, 1);
	state.end();
	await quiet();
	assert.equal(brand(), 'mark');
	assert.equal(runs.length, 2, 'the pieces ran once more, inside the count');
	assert.deepEqual(step.shown, [SHEETS, SHEETS], 'and the sheets were counted afresh');
	assert.equal(settles.length, 2);
	assert.equal(step.turns, 2, 'the preview is told');
	assert.ok(!step.said.slice(2).includes('busy: true'), 'the step never says it is busy for it');
	await quiet();
	assert.equal(settles.length, 2, 'and no further');
});

test('what never comes in the end costs no count', async () => {
	const { step, win, settles, runs, state, brand } = openedEarly();
	runTimersOf(win, EARLY_LIMIT_MS);
	await quiet();
	state.fail();
	await quiet();
	assert.deepEqual(step.shown, [SHEETS]);
	assert.equal(settles.length, 1);
	assert.equal(runs.length, 1);
	assert.equal(brand(), 'plain');
});

test('a choice made meanwhile is counted as ever, and what comes after it is shown with a count of those choices', async () => {
	const { step, edition, win, settles, state, brand } = openedEarly();
	runTimersOf(win, EARLY_LIMIT_MS);
	await quiet();
	edition.apply({ paper: 'letter' });
	step.count();
	await quiet();
	assert.deepEqual(step.shown, [SHEETS, SHEETS], 'the choice has its count at once: nothing is waited for a second time');
	assert.equal(settles.length, 2);
	state.end();
	await quiet();
	assert.equal(brand(), 'mark');
	assert.equal(edition.options.paper, 'letter');
	assert.deepEqual(step.shown, [SHEETS, SHEETS, SHEETS], 'one count more, of the choices in force');
	assert.equal(settles.length, 3, 'and only one: the wait of the choices before it counts nothing');
});

test('heard(): the panel is given the facts of the edition as it stands, and keeps its own where they are the same', () => {
	const first = { entered: true, count: { sheets: 3 }, original: '/a.pdf' };
	const second = { entered: true, count: { sheets: 4 }, original: '/b.pdf' };
	const edition = { entered: true, facts: first, options: {} };
	const step = stepOver(edition);
	step.held.current = edition;
	step.view = { facts: first, sections: ['s'], original: '/a.pdf' };
	const before = step.view;
	step.heard({ open: true });
	assert.equal(step.view, before, 'the same facts: nothing is drawn again for it');
	edition.facts = second;
	step.heard({ open: true });
	assert.equal(step.view.facts, second, 'the engine put the edition on again: the panel reads the facts that are written to now');
	assert.equal(step.view.original, '/b.pdf');
	assert.deepEqual(step.view.sections, ['s'], 'the rest of what it shows stays');
	// (before the edition is on there is nothing to hand over, and nothing breaks)
	const none = stepOver({ entered: false, facts: { entered: false }, options: {} });
	none.heard(null);
	assert.equal(none.view, null);
});
