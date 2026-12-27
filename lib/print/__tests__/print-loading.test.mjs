/**
 * print-loading.test.mjs: a print pressed before the page has loaded (../lifecycle.js: A PRINT BEFORE THE PAGE HAS
 * LOADED). A browser only notes window.print() before a page's load event, and makes the print after it: so print() waits
 * for that event itself, where whoever called it can show that it waits, and counts then.
 *
 * WHAT IS PROVEN
 *   - while the document says 'loading' or 'interactive' nothing is counted and nothing handed to the browser, however long
 *     that is, and no timer runs; at the window's load event the page is counted, with what is there by then, and printed;
 *   - a document that says 'complete', and one that says nothing or cannot be asked, waits for nothing;
 *   - the print after the wait is a print like any other (it waits for a face, it listens, it prints once), and the promise
 *     the first press gave is kept when that one is over;
 *   - two presses are one wait and one print; a choice made meanwhile is what is printed; an edition taken off meanwhile, or
 *     taken off and put on again, has called the print off, and a press for the new one prints once;
 *   - a print the browser begins by itself waits for nothing: it cannot.
 *
 * HOW IT IS MADE UP
 *   lateFaces.mjs's page and clock, and a document that says how far it is (readyState), as fakeDom.mjs's does not by
 *   itself. loads() is what a browser does as the last file is in: 'complete' first, then the window's event.
 *
 * HOW TO CHANGE IT
 *   Another state in which a print has to wait goes into WAITS, with what ends the wait into loads().
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { LISTENED, SHEETS, pageWith, quiet, timed, watched } from './lateFaces.mjs';

/** What a document says of itself before its load event. */
const WAITS = Object.freeze(['loading', 'interactive']);

/** A page that says it is `state`, with the options step's edition on, and its clock. */
function pageAt(state, options = {}) {
	const page = pageWith(options);
	page.doc.readyState = state;
	const pass = timed(page.win);
	page.edition.enter({}, { studio: true });
	return {
		...page,
		pass,
		/** The page's last file is in. */
		async loads() {
			page.doc.readyState = 'complete';
			page.win.dispatchEvent(new page.win.Event('load'));
			await quiet();
		},
	};
}

test('a print pressed while the page is loading is counted and handed to the browser at the load event, not before, and once', async () => {
	// ("So print() waits for that event itself, where whoever called it can show that it waits, and counts then, with every
	//  file of the page there")
	for (const state of WAITS) {
		const { win, edition, pass, loads, picture, runs, settles, printed } = pageAt(state, { pictures: ['chart'] });
		const print = edition.print();
		assert.equal(typeof print.then, 'function', `${state}: whoever pressed is told that it waits`);
		const over = watched(print);
		assert.deepEqual([settles, printed, win.listening('load')], [[], [], 1], state);
		await pass(600_000);
		assert.deepEqual([await over(), settles, printed, pass.ticking()], [false, [], [], []], `${state}: however long that takes, and by no clock`);
		picture('chart').comes();
		await quiet();
		assert.deepEqual([settles, printed], [[], []], `${state}: a file that comes is not the end of it`);
		await loads();
		assert.deepEqual([await over(), runs, settles, printed], [true, ['chart', ''], [''], [String(SHEETS)]], `${state}: counted then, with what is there`);
		assert.equal(win.listening('load'), 0, 'nobody listens any more');
		assert.equal(edition.print(), undefined, 'the next one waits for nothing');
		assert.equal(printed.length, 2);
	}
});

test('from \'loading\' to \'interactive\' is no end of the wait: the event alone is', async () => {
	const { doc, edition, loads, printed } = pageAt('loading');
	const over = watched(edition.print());
	doc.readyState = 'interactive';
	await quiet();
	assert.deepEqual([await over(), printed], [false, []]);
	await loads();
	assert.deepEqual([await over(), printed], [true, [String(SHEETS)]]);
});

test('a page that has loaded is printed in the same go, and so is one whose document says nothing of it or cannot be asked', () => {
	for (const state of ['complete', undefined, null, '']) {
		const { win, edition, printed } = pageAt(state);
		assert.equal(edition.print(), undefined, String(state));
		assert.deepEqual([printed, win.listening('load')], [[String(SHEETS)], 0], String(state));
	}
	const deaf = pageAt('complete');
	Object.defineProperty(deaf.doc, 'readyState', { get() { throw new Error('not to be asked'); } });
	assert.equal(deaf.edition.print(), undefined);
	assert.deepEqual(deaf.printed, [String(SHEETS)]);
});

test('the print that follows the wait is a print like any other: a face on its way by then has its limit and is listened for; the first press is answered when that print is over', async () => {
	const { edition, pass, loads, settles, printed } = pageAt('interactive', { settle: ['Mono 600'], pieces: ['Sans 700'] });
	const over = watched(edition.print());
	await pass(5000);
	await loads();
	assert.deepEqual([await over(), settles, pass.ticking()], [false, [], [FACES_LIMIT_MS]], 'the limit of that wait begins at the load event');
	assert.equal(edition.print() instanceof Promise, true, 'pressed again now: the print that is on its way');
	await pass(FACES_LIMIT_MS + LISTENED - 1);
	assert.deepEqual([await over(), settles.length, printed], [false, 1, []]);
	await pass(1);
	assert.deepEqual([await over(), settles.length, printed], [true, 1, [String(SHEETS + 2)]]);
});

test('two presses while the page loads are one wait and one print', async () => {
	const { doc, edition, loads, settles, printed } = pageAt('loading');
	const first = edition.print();
	const second = edition.print();
	assert.equal(second, first, 'the same wait');
	const overs = [watched(first), watched(second)];
	await loads();
	assert.deepEqual([await overs[0](), await overs[1](), settles.length, printed.length], [true, true, 1, 1]);
	// (and the wait is over with it: the page says 'loading' once more, as a document that is written afresh does)
	doc.readyState = 'loading';
	const later = edition.print();
	assert.notEqual(later, first, 'a wait of its own');
	await loads();
	assert.equal(printed.length, 2);
});

test('an edition taken off meanwhile has called the print off: nothing is counted, nothing printed, and whoever pressed is not kept waiting past the event', async () => {
	// ("An edition taken off meanwhile calls the print off, which the browser's own note of it never was.")
	const leaves = {
		'the step is closed': ({ edition }) => { edition.exit(); },
		'closed and opened again': ({ edition }) => { edition.exit(); edition.enter({}, { studio: true }); },
		'another page is shown': ({ engine }) => { engine.setPage({ kind: 'doc', permalink: '/docs/other', title: 'Other', pluginId: 'default', unlisted: false }); },
	};
	for (const [what, happens] of Object.entries(leaves)) for (const state of WAITS) {
		const page = pageAt(state);
		const over = watched(page.edition.print());
		happens(page);
		await page.loads();
		await page.pass(60_000);
		assert.deepEqual([await over(), page.settles, page.printed], [true, [], []], `${what}, ${state}`);
	}
});

test('closed and opened again while the page loads: the old press prints nothing, a new one prints once, and it is another wait', async () => {
	// ("Pressed for another stay, the step closed and opened meanwhile: that stay's print, and the one before it is called off.")
	const { edition, loads, settles, printed } = pageAt('interactive');
	const old = edition.print();
	edition.exit();
	edition.enter({}, { studio: true });
	const own = edition.print();
	assert.notEqual(own, old);
	assert.equal(edition.print(), own, 'and pressed twice for this one it is one wait as well');
	const overs = [watched(old), watched(own)];
	assert.deepEqual([await overs[0](), await overs[1]()], [false, false]);
	await loads();
	assert.deepEqual([await overs[0](), await overs[1](), settles.length, printed.length], [true, true, 1, 1]);
	// (three openings, a press in the first and in the third: the one in the third)
	const again = pageAt('loading');
	again.edition.print();
	for (let times = 0; times < 2; times += 1) {
		again.edition.exit();
		again.edition.enter({}, { studio: true });
	}
	again.edition.print();
	await again.loads();
	assert.deepEqual([again.settles.length, again.printed.length], [1, 1]);
	// (and a press in the first alone, the step left and opened twice since: nothing)
	const none = pageAt('loading');
	none.edition.print();
	for (let times = 0; times < 2; times += 1) {
		none.edition.exit();
		none.edition.enter({}, { studio: true });
	}
	await none.loads();
	assert.deepEqual([none.settles.length, none.printed.length], [0, 0]);
});

test('a choice made while it waits does not call it off: it is what is printed', async () => {
	const { edition, loads, settles, printed } = pageAt('loading');
	const over = watched(edition.print());
	edition.apply({ size: 'l' });
	await loads();
	assert.deepEqual([await over(), edition.options.size, settles.length, printed.length], [true, 'l', 1, 1]);
});

test('with the edition off a print of a page that is loading waits all the same, and prints the page as it is; one the edition came over meanwhile is called off', async () => {
	const { edition, loads, settles, printed } = pageAt('loading');
	edition.exit();
	const over = watched(edition.print());
	assert.deepEqual([await over(), printed], [false, []]);
	await loads();
	assert.deepEqual([await over(), settles, printed], [true, [], [null]], 'nothing of the edition on it');
	const came = pageAt('loading');
	came.edition.exit();
	came.edition.print();
	came.edition.enter({}, { studio: true });
	await came.loads();
	assert.deepEqual([came.settles, came.printed], [[], []]);
	// (pressed without the step, then in it, and the step closed: the press in the step came in place of the first, and is called off)
	const both = pageAt('loading');
	both.edition.exit();
	both.edition.print();
	both.edition.enter({}, { studio: true });
	both.edition.print();
	both.edition.exit();
	await both.loads();
	assert.deepEqual([both.settles, both.printed], [[], []]);
});

test('a print the browser begins by itself while the page loads waits for nothing: the page is counted in that very go', () => {
	// ("A print the browser starts by itself cannot wait")
	for (const state of WAITS) {
		const { win, engine, edition, settles } = pageAt(state);
		engine.installPrintListeners();
		win.dispatchEvent(new win.Event('beforeprint'));
		assert.equal(settles.length, 1, state);
		win.dispatchEvent(new win.Event('afterprint'));
		assert.equal(edition.entered, true);
	}
});
