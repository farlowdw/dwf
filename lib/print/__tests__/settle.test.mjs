/**
 * settle.test.mjs: the settle's course (../measure/settle.js) with a made-up measure in place of
 * the browser's: it never throws, a failed measure gives the estimate and a count marked not
 * exact, a settle that does not come to rest says so, the sheet numbers go into the contents'
 * slots through the ledger, and settling twice gives what settling once gave. One layout serves
 * several measures: at the ledger's word it is ended or, where it can, put to rest (its columns
 * go and come again), and the last one is left for the preview when that is asked for. The fake
 * page has no layout, so the few layout calls the settle's reads make are answered here with
 * nothing drawn; the lab's proofs drive the real measure.
 * Run with `node --test shared/lib/print/__tests__/settle.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new step of the settle gets a case that runs it with fakeMeasure(); a new rule about the
 *   layout that stands gets one with fakeStanding() (ended at every change) or fakeResting()
 *   (put to rest), whose logs say in order what was asked of it. What a step sees on a real page
 *   belongs in the lab's proofs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKS } from '../measure/breaks.js';
import { estimate, measurer, SETTLE_PASSES, settle } from '../measure/settle.js';
import { MADE } from '../page.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** A view whose fake page answers the settle's layout calls with nothing drawn, and the contents' slots for its two h2. */
function layoutView() {
	const view = fakeView();
	const { doc, win, text } = view;
	Object.getPrototypeOf(doc.body).getClientRects = () => [];
	doc.body.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 });
	doc.createRange = () => ({ setStart() {}, setEnd() {}, selectNodeContents() {}, getClientRects: () => [] });
	// (a walk for ink, of elements and text, finds nothing drawn: breaks.js asks it of what follows a heading)
	const texts = doc.createTreeWalker.bind(doc);
	doc.createTreeWalker = (root, show, filter) => (show === 4 ? texts(root, show, filter) : { nextNode: () => null });
	win.getComputedStyle = () => ({ display: 'block', borderLeftStyle: 'none', borderLeftWidth: '0px', getPropertyValue: () => '' });
	const slot = (id) => h(doc, 'a', { href: `#${id}` }, h(doc, 'span', { class: 'pe-toc-page', 'data-pe-page': id }));
	text.insertBefore(h(doc, 'nav', { class: 'pe-toc', [MADE]: '' }, slot('first'), slot('second')), text.firstChild);
	for (const id of ['first', 'second']) doc.getElementById(id).getClientRects = () => [{ top: 0, left: 0, width: 10, height: 10 }];
	return view;
}

/** A measure that lays nothing out: `sheetOf(id, call)` says where a heading is; `fail` makes it throw. */
function fakeMeasure({ sheetOf = () => 2, fail = false } = {}) {
	const calls = [];
	const measure = (ctx, { read } = {}) => {
		calls.push(read ? 'read' : 'plain');
		if (fail) throw new Error('no layout');
		const api = { W: 663, H: 879, pitch: 759, originX: 0, sheets: 3, colOfX: () => 0, sheetOf: () => 1, lastSheetOf: () => 1, textSheetOf: (el) => sheetOf(el.id, calls.length) };
		const answer = read ? read(api) : undefined;
		return { exact: true, paper: ctx.options.paper, textArea: { w: 663, h: 879 }, sheets: 3, blocks: [], perSheet: [], headings: new Map(), shrink: 1, ms: 1, answer };
	};
	return { measure, calls };
}

test('the sheet numbers go into the contents\' slots and mark their entries; the settle ends when a round changes nothing', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure({ sheetOf: (id) => (id === 'first' ? 1 : 3) });
	const result = settle(ctx, { measure });
	const slots = view.doc.querySelectorAll('.pe-toc [data-pe-page]');
	assert.deepEqual(slots.map((s) => s.textContent), ['1', '3']);
	assert.ok(slots.every((s) => s.closest('a').getAttribute('data-pe-paged') === ''));
	assert.equal(result.converged, true);
	assert.equal(result.rounds, 2, 'one round writes the numbers, the next finds nothing to change');
	assert.equal(result.numbered, 2);
	assert.equal(result.exact, true);
	assert.equal(result.sheets, 3);
	assert.deepEqual(result.holes, { before: 0, closed: [], left: [] });
	const steps = view.log.read().steps.map((s) => s.name);
	assert.ok(steps.includes('measure#1') && steps.includes('round#1') && steps.includes('round#2'), steps.join(' '));
	assert.equal(view.log.read().issues.length, 0);
});

test('settling twice gives what settling once gave: the second settle starts from where the first did', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure();
	settle(ctx, { measure });
	const once = pageText(view.doc);
	const size = ctx.ledger.size;
	const again = settle(ctx, { measure });
	assertSame(pageText(view.doc), once);
	assert.equal(ctx.ledger.size, size, 'the first settle\'s changes were taken back before the second made them again');
	assert.equal(again.converged, true);
	ctx.ledger.restore();
	assert.deepEqual(view.doc.querySelectorAll('.pe-toc [data-pe-page]').map((s) => s.textContent), ['', '']);
});

test('a page changed since the last settle is settled on top of the change, which stays', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure();
	settle(ctx, { measure });
	const p = view.doc.querySelector('.theme-doc-markdown p');
	ctx.ledger.attr(p, 'data-other', '');
	settle(ctx, { measure });
	assert.equal(p.getAttribute('data-other'), '');
	assert.match(view.log.read().notes.settle, /settled on top/);
});

test('a settle on top of a changed page says so as a step of the log, beside the note, once for each such settle and before anything it measures; one that starts from the page as enter left it says nothing', () => {
	// ("a step as well: the diagnostic report tells steps, not notes, and whoever reads it has to see why this count did not
	//  start from the page as enter left it")
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure();
	const told = () => view.log.read().steps.filter((step) => step.name === 'on-top').map(({ ms, data }) => [ms, data]);
	const said = [0, { why: 'the page changed since the last count' }];
	settle(ctx, { measure });
	settle(ctx, { measure });
	assert.deepEqual([told(), view.log.read().notes.settle], [[], undefined]);
	const p = view.doc.querySelector('.theme-doc-markdown p');
	ctx.ledger.attr(p, 'data-other', '');
	const before = view.log.read().steps.length;
	settle(ctx, { measure });
	assert.deepEqual(told(), [said]);
	assert.equal(view.log.read().steps[before].name, 'on-top', 'the first thing that settle says');
	// (it notes where it ended itself: the next one starts from there)
	settle(ctx, { measure });
	assert.deepEqual(told(), [said]);
	ctx.ledger.attr(p, 'data-more', '');
	settle(ctx, { measure });
	assert.deepEqual(told(), [said, said]);
});

test('a settle that never comes to rest stops at its limit, says so, and does not throw', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure({ sheetOf: (id, call) => call });
	const result = settle(ctx, { measure });
	assert.equal(result.converged, false);
	assert.equal(result.rounds, SETTLE_PASSES);
	const issue = view.log.read().issues.find((i) => i.code === 'settle-not-converged');
	assert.ok(issue, 'the issue is logged');
	assert.equal(issue.data.rounds, SETTLE_PASSES);
});

test('a measure that fails ends the measuring: the count is the estimate, not exact, and the failure is logged once', () => {
	const view = layoutView();
	const { win, article } = view;
	const height = 1800;
	win.getComputedStyle = (el) => ({ display: el === article ? 'block' : 'none', position: 'static', float: 'none', paddingTop: '0px', paddingBottom: '0px', breakBefore: 'auto', breakAfter: 'auto', breakInside: 'auto', columnCount: 'auto', borderLeftStyle: 'none', borderLeftWidth: '0px', getPropertyValue: () => '' });
	article.getBoundingClientRect = () => ({ top: 0, bottom: height, left: 0, right: 663, width: 663, height });
	const { measure, calls } = fakeMeasure({ fail: true });
	let result;
	assert.doesNotThrow(() => {
		result = settle(view.contextFor({ paper: 'letter', holes: 'fit' }), { measure });
	});
	assert.equal(calls.length, 1, 'no measure after the first that failed');
	assert.equal(result.exact, false);
	assert.equal(result.converged, false);
	assert.equal(result.sheets, 3, '1800 px of text on Letter\'s 879 px sheets');
	const issues = view.log.read().issues;
	assert.deepEqual(issues.map((i) => i.code), ['failed:measure']);
	assert.equal(issues[0].data.message, 'no layout');
	assert.equal(settle(view.contextFor({ paper: 'a4', pin: 'off', holes: 'off' }), { measure }).sheets, 2, 'on A4\'s 946 px sheets, 2');
});

test('whatever else throws inside the settle is logged, the page goes back to where the settle started, and the count is the estimate', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure();
	settle(ctx, { measure });
	const once = pageText(view.doc);
	const slot = view.doc.querySelector('.pe-toc [data-pe-page]');
	Object.defineProperty(slot, 'textContent', { get() { throw new Error('a broken slot'); } });
	let result;
	assert.doesNotThrow(() => {
		result = settle(ctx, { measure });
	});
	assert.equal(result.exact, false);
	assert.equal(result.converged, false);
	assert.ok(view.log.read().issues.some((i) => i.code === 'failed:settle' && i.data.message === 'a broken slot'));
	assert.notEqual(pageText(view.doc), once, 'the first settle\'s numbers were taken back with the rest');
	assert.equal(ctx.ledger.size, 0);
});

test('the estimate lays the text on sheets of the paper in force', () => {
	const view = fakeView();
	const { win, article } = view;
	win.getComputedStyle = (el) => ({ display: el === article ? 'block' : 'none', position: 'static', float: 'none', paddingTop: '0px', paddingBottom: '0px', getPropertyValue: () => '' });
	article.getBoundingClientRect = () => ({ top: 0, bottom: 1800, width: 663, height: 1800 });
	assert.equal(estimate(view.contextFor({ paper: 'letter' })), 3);
	assert.equal(estimate(view.contextFor({ paper: 'a4', pin: 'on' })), 2);
});

test('a layout the preview keeps up is taken away before the settle takes anything back or measures', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure, calls } = fakeMeasure();
	settle(ctx, { measure });
	const size = ctx.ledger.size;
	// The preview's layout, as measure/paginate.js keeps it: its undo, under the measure's own key.
	const seen = [];
	ctx.cache.set('measure:shown', { undo: () => seen.push({ ledger: ctx.ledger.size, measures: calls.length }) });
	const before = calls.length;
	settle(ctx, { measure });
	assert.deepEqual(seen, [{ ledger: size, measures: before }], 'once, with the first settle\'s changes still in place and before the first measure');
	assert.equal(ctx.cache.has('measure:shown'), false);
	assert.equal(ctx.ledger.size, size, 'and the settle then started from its mark, as without a preview');
});

/**
 * A layout that lays nothing out, in place of paginate.js's standing(): `log` says when each layout went up,
 * was read and was taken away, with what `look()` saw of the page at that moment. A layout is never read after
 * it was taken away, and never taken away twice.
 */
function fakeStanding({ sheetOf = () => 2, look = () => '', failAt = 0 } = {}) {
	const log = [];
	let made = 0;
	let reads = 0;
	const standing = (ctx) => {
		made += 1;
		const n = made;
		let up = true;
		log.push(`up ${n}`);
		const api = { W: 663, H: 879, pitch: 759, originX: 0, sheets: 3, colOfX: () => 0, sheetOf: () => 1, lastSheetOf: () => 1, textSheetOf: (el) => sheetOf(el.id, n) };
		return {
			measure({ read } = {}) {
				assert.ok(up, 'a layout that was taken away is never read');
				reads += 1;
				log.push(`${read ? 'read' : 'plain'} ${n}`);
				if (reads === failAt) throw new Error('no layout');
				const answer = read ? read(api) : undefined;
				return { exact: true, paper: ctx.options.paper, textArea: { w: 663, h: 879 }, sheets: 3, blocks: [], perSheet: [], headings: new Map(), shrink: 1, ms: 1, answer };
			},
			end() {
				assert.ok(up, 'a layout is taken away once');
				up = false;
				log.push(`end ${n}${look()}`);
			},
		};
	};
	return { standing, log };
}

test('one layout serves every measure between two changes of the page, and is taken away before the change is made', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const slots = () => view.doc.querySelectorAll('.pe-toc [data-pe-page]').map((s) => s.textContent || '-').join('');
	const { standing, log } = fakeStanding({ sheetOf: (id) => (id === 'first' ? 1 : 3), look: () => ` slots ${slots()}` });
	const result = settle(ctx, { standing });
	// Round 1 reads layout 1 and writes the numbers: layout 1 goes before the first of them is written. Round 2
	// finds nothing to change, so the description (the plain measure) reads the same layout 2, which goes last.
	assert.deepEqual(log, ['up 1', 'read 1', 'end 1 slots --', 'up 2', 'read 2', 'plain 2', 'end 2 slots 13']);
	assert.equal(result.measures, 3);
	assert.equal(result.layouts, 2);
	assert.equal(result.converged, true);
	assert.equal(result.sheets, 3);
	assert.equal(view.log.read().issues.length, 0);
	// The ledger tells nobody any more: a change after the settle ends no layout.
	ctx.ledger.attr(view.doc.querySelector('.theme-doc-markdown p'), 'data-later', '');
	assert.equal(log.length, 7);
});

test('a second settle starts with no layout standing, and gives what the first gave', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { standing, log } = fakeStanding();
	settle(ctx, { standing });
	const once = pageText(view.doc);
	const first = log.length;
	settle(ctx, { standing });
	assertSame(pageText(view.doc), once);
	assert.deepEqual(log.slice(first).map((line) => line.replace(/ \d+$/, '')), log.slice(0, first).map((line) => line.replace(/ \d+$/, '')), 'the same course again');
	assert.equal(log.filter((line) => line.startsWith('up')).length, log.filter((line) => line.startsWith('end')).length, 'every layout was taken away');
});

test('a layout whose reader throws is taken away at once; the count is then the estimate and the failure is logged once', () => {
	const view = layoutView();
	const { win, article } = view;
	win.getComputedStyle = (el) => ({ display: el === article ? 'block' : 'none', position: 'static', float: 'none', paddingTop: '0px', paddingBottom: '0px', breakBefore: 'auto', breakAfter: 'auto', breakInside: 'auto', getPropertyValue: () => '' });
	article.getBoundingClientRect = () => ({ top: 0, bottom: 1800, left: 0, right: 663, width: 663, height: 1800 });
	const { standing, log } = fakeStanding({ failAt: 1 });
	let result;
	assert.doesNotThrow(() => {
		result = settle(view.contextFor({ paper: 'letter', holes: 'off' }), { standing });
	});
	assert.deepEqual(log, ['up 1', 'read 1', 'end 1']);
	assert.equal(result.exact, false);
	assert.equal(result.sheets, 3, 'the estimate for 1800px on Letter');
	assert.equal(view.log.read().issues.filter((i) => i.code === 'failed:measure').length, 1);
});

test('the measurer: a reader that changes the page keeps its layout until it has read, and the next measure gets a new one', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const p = view.doc.querySelector('.theme-doc-markdown p');
	const { standing, log } = fakeStanding();
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, { standing }, state);
	measureOnce('first', () => 1);
	measureOnce('second', () => 2);
	assert.deepEqual(log, ['up 1', 'read 1', 'read 1'], 'two readers, one layout');
	const m = measureOnce('writes', () => {
		ctx.ledger.attr(p, 'data-in-read', '');
		log.push('still reading');
		return 3;
	});
	assert.equal(m.answer, 3);
	assert.deepEqual(log.slice(3), ['read 1', 'still reading', 'end 1'], 'the layout went when the reader had read, not under it');
	measureOnce('after', () => 4);
	assert.deepEqual(log.slice(6), ['up 2', 'read 2']);
	const mark = ctx.ledger.mark();
	ctx.ledger.rollback(mark);
	assert.equal(log.length, 8, 'a roll-back with nothing to undo leaves the layout standing');
	ctx.ledger.attr(p, 'data-between', '');
	assert.deepEqual(log.slice(8), ['end 2'], 'a change between two measures takes the layout away first');
	ctx.ledger.attr(p, 'data-between', null);
	assert.equal(log.length, 9, 'with no layout standing a change ends nothing');
	measureOnce('last', () => 5);
	measureOnce.done();
	measureOnce.done();
	assert.deepEqual(log.slice(9), ['up 3', 'read 3', 'end 3'], 'done takes the last layout away, once');
	ctx.ledger.attr(p, 'data-after-done', '');
	assert.equal(log.length, 12, 'and the ledger tells the measurer no more');
	assert.deepEqual([state.measures, state.layouts, state.failed], [5, 3, null]);
});

test('the measurer: with a whole measure given in place of a layout (deps.measure), every measure is asked of it, as before', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure, calls } = fakeMeasure();
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, { measure }, state);
	measureOnce('one', () => 1);
	measureOnce('two');
	measureOnce.done();
	assert.deepEqual(calls, ['read', 'plain']);
	assert.deepEqual([state.measures, state.layouts], [2, 0]);
});

test('the measurer: a layout that cannot be made is a failed measure, logged once; nothing is measured after it', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	let asked = 0;
	const standing = () => {
		asked += 1;
		throw new Error('no columns here');
	};
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, { standing }, state);
	assert.equal(measureOnce('first', () => 1), null);
	assert.equal(measureOnce('second', () => 2), null);
	measureOnce.done();
	assert.equal(asked, 1, 'not asked again');
	assert.deepEqual([state.measures, state.layouts, state.failed], [0, 0, 'no columns here']);
	assert.equal(view.log.read().issues.filter((i) => i.code === 'failed:measure').length, 1);
});

test('the measurer: a try that is rolled back takes the layout away before the roll-back, as before a change', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const p = view.doc.querySelector('.theme-doc-markdown p');
	const { standing, log } = fakeStanding({ look: () => ` try ${p.getAttribute('data-try') || '--'}` });
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, { standing }, state);
	measureOnce('look', () => 1);
	// (As holes.js and the last sheet's tightening do: change, measure, take it back when it did not help.)
	const mark = ctx.ledger.mark();
	ctx.ledger.attr(p, 'data-try', '1');
	measureOnce('fit', () => 2);
	ctx.ledger.rollback(mark);
	measureOnce('look again', () => 3);
	measureOnce.done();
	assert.deepEqual(log, ['up 1', 'read 1', 'end 1 try --', 'up 2', 'read 2', 'end 2 try 1', 'up 3', 'read 3', 'end 3 try --']);
	assert.deepEqual([state.measures, state.layouts, state.failed], [3, 3, null]);
});

test('the measurer: a layout that cannot be taken away whole fails the measuring; the change that was coming is made', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const p = view.doc.querySelector('.theme-doc-markdown p');
	const standing = () => ({
		measure: ({ read }) => ({ exact: true, sheets: 3, shrink: 1, ms: 1, answer: read ? read({}) : undefined }),
		end() {
			throw new Error('a part would not go');
		},
	});
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, { standing }, state);
	assert.equal(measureOnce('first', () => 1).answer, 1);
	assert.doesNotThrow(() => ctx.ledger.attr(p, 'data-next', ''));
	assert.equal(p.hasAttribute('data-next'), true);
	assert.equal(state.failed, 'a part would not go');
	assert.equal(measureOnce('second', () => 2), null);
	assert.doesNotThrow(() => measureOnce.done());
	assert.equal(view.log.read().issues.filter((i) => i.code === 'failed:measure').length, 1);
});

test('a settle that fails outright still says how many measures and layouts it made: none', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { measure } = fakeMeasure();
	settle(ctx, { measure });
	const slot = view.doc.querySelector('.pe-toc [data-pe-page]');
	Object.defineProperty(slot, 'textContent', { get() { throw new Error('a broken slot'); } });
	const result = settle(ctx, { measure });
	assert.deepEqual([result.measures, result.layouts, result.exact], [0, 0, false]);
});

test('a settle that throws with a layout standing takes it away, and the ledger then tells the measurer no more', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { standing, log } = fakeStanding();
	settle(ctx, { standing });
	const first = log.length;
	const slot = view.doc.querySelector('.pe-toc [data-pe-page]');
	Object.defineProperty(slot, 'textContent', { get() { throw new Error('a broken slot'); } });
	let result;
	assert.doesNotThrow(() => {
		result = settle(ctx, { standing });
	});
	assert.equal(result.exact, false);
	const course = log.slice(first);
	assert.ok(course.some((line) => line.startsWith('up')), 'a layout went up before the throw');
	assert.equal(course.filter((line) => line.startsWith('up')).length, course.filter((line) => line.startsWith('end')).length, 'and every layout was taken away');
	const length = log.length;
	ctx.ledger.attr(view.doc.querySelector('.theme-doc-markdown p'), 'data-later', '');
	assert.equal(log.length, length, 'a change after the settle ends nothing');
});

/**
 * A layout whose columns can rest, in place of paginate.js's standing(). `log` says in order what was asked of
 * it: made (up), its columns made again (again), read (read, plain), at rest (rest), kept (keep, then scroll),
 * taken away (end); rest, keep and end with what `look()` saw of the page at that moment, before anything else.
 * It checks nothing itself (the measurer would catch what it throws): the tests hold the whole log, where a
 * layout read while it rests, or taken away twice, shows.
 *   onMade(ctx)   runs while the columns are made, the first time and every time again: the changes a layout
 *                 makes of the page itself (measure/bringin.js)
 *   fails         which of these throw, once they are in the log
 *   keep          what its keep(boxes, write) does, and gives back
 */
function fakeResting({ sheetOf = () => 2, look = () => '', onMade = () => {}, fails = [], keep = () => ({ W: 663, H: 879 }) } = {}) {
	const log = [];
	let made = 0;
	const standing = (ctx) => {
		made += 1;
		const n = made;
		const note = (what, saw = '') => {
			log.push(`${what} ${n}${saw}`);
			if (fails.includes(what)) throw new Error(`${what} went wrong`);
		};
		const api = { W: 663, H: 879, pitch: 759, originX: 0, sheets: 3, colOfX: () => 0, sheetOf: () => 1, lastSheetOf: () => 1, textSheetOf: (el) => sheetOf(el.id) };
		note('up');
		onMade(ctx);
		return {
			measure({ read } = {}) {
				note(read ? 'read' : 'plain');
				const answer = read ? read(api) : undefined;
				return { exact: true, paper: ctx.options.paper, textArea: { w: 663, h: 879 }, sheets: 3, blocks: [], perSheet: [], headings: new Map(), shrink: 1, ms: 1, answer };
			},
			rest: () => note('rest', look()),
			up() {
				note('again');
				onMade(ctx);
			},
			keep(boxes, write) {
				note('keep', look());
				return keep(boxes, write);
			},
			settleScroll: () => note('scroll'),
			end: () => note('end', look()),
		};
	};
	return { standing, log };
}

/**
 * A measurer over a layout that can rest, on a page whose first paragraph the test changes: change(n) writes n
 * on it through the ledger, and the layout's log says which n it saw (page -: none yet). issues() are the
 * failures logged, each with how often it was said.
 */
function restingMeasurer(options = {}) {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const p = view.doc.querySelector('.theme-doc-markdown p');
	const { standing, log } = fakeResting({ look: () => ` page ${p.getAttribute('data-n') || '-'}`, ...options });
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, { standing }, state);
	const change = (n) => ctx.ledger.attr(p, 'data-n', String(n));
	const issues = () => view.log.read().issues.map(({ code, severity, data, count }) => [code, severity, data.why, data.message, count]);
	return { ctx, p, log, state, measureOnce, change, issues };
}

test('the measurer: at the ledger\'s word the layout rests, before the change is made; the next measure makes its columns again and reads the same layout', () => {
	const { p, log, state, measureOnce, change, issues } = restingMeasurer();
	assert.equal(measureOnce('first', () => 1).answer, 1);
	assert.equal(measureOnce('second', () => 2).answer, 2);
	assert.equal(state.layouts, 1, 'two readers, the columns made once');
	change(1);
	assert.deepEqual(log, ['up 1', 'read 1', 'read 1', 'rest 1 page -'], 'the columns go while the page is still as it was read; the layout is not ended');
	assert.equal(p.getAttribute('data-n'), '1', 'and then the change is made');
	assert.equal(measureOnce('third', () => 3).answer, 3);
	assert.equal(measureOnce('fourth').sheets, 3);
	assert.deepEqual(log.slice(4), ['again 1', 'read 1', 'plain 1'], 'the same layout, its columns made again once for the two that follow');
	assert.deepEqual([state.measures, state.layouts, state.failed], [4, 2, null], 'each making of the columns is counted');
	assert.deepEqual(issues(), []);
});

test('the measurer: a change while the layout rests asks nothing of it, a roll-back neither: one rest for all the changes between two measures', () => {
	const { ctx, p, log, state, measureOnce, change } = restingMeasurer();
	measureOnce('first', () => 1);
	change(1);
	const mark = ctx.ledger.mark();
	change(2);
	ctx.ledger.style(p, 'color', 'red');
	ctx.ledger.rollback(mark);
	assert.deepEqual(log, ['up 1', 'read 1', 'rest 1 page -']);
	measureOnce('second', () => 2);
	change(3);
	assert.deepEqual(log.slice(3), ['again 1', 'read 1', 'rest 1 page 1'], 'and after the next measure it rests again');
	assert.deepEqual([state.measures, state.layouts, state.failed], [2, 2, null]);
});

test('the measurer: done() ends the layout once, standing or at rest, without making its columns again; the ledger then tells the measurer no more', () => {
	for (const resting of [false, true]) {
		const { log, state, measureOnce, change } = restingMeasurer();
		measureOnce('first', () => 1);
		if (resting) change(1);
		const before = log.length;
		measureOnce.done();
		measureOnce.done();
		assert.deepEqual(log.slice(before), [`end 1 page ${resting ? 1 : '-'}`], resting ? 'at rest' : 'standing');
		change(2);
		assert.equal(log.length, before + 1, 'a change after it asks nothing');
		assert.deepEqual([state.layouts, state.failed], [1, null]);
	}
});

test('the measurer: what a layout changes of the page itself while its columns are made rests nothing, the first time and again', () => {
	let made = 0;
	const { p, log, state, measureOnce, change, issues } = restingMeasurer({
		// (As bringin.js does when something sticks out past the sheet: through the ledger, which tells of it.)
		onMade: (ctx) => {
			made += 1;
			ctx.ledger.attr(ctx.text.querySelector('p'), 'data-brought-in', String(made));
		},
	});
	measureOnce('first', () => 1);
	assert.equal(p.getAttribute('data-brought-in'), '1');
	change(1);
	measureOnce('second', () => 2);
	assert.equal(p.getAttribute('data-brought-in'), '2');
	measureOnce('third', () => 3);
	assert.deepEqual(log, ['up 1', 'read 1', 'rest 1 page -', 'again 1', 'read 1', 'read 1'], 'the one rest is the change\'s between two measures');
	assert.deepEqual([state.measures, state.layouts, state.failed], [3, 2, null]);
	assert.deepEqual(issues(), []);
});

test('the measurer: a reader that changes the page rests the layout only when it has read, once, however much it changed', () => {
	const { log, state, measureOnce, change } = restingMeasurer();
	const m = measureOnce('writes', () => {
		change(1);
		change(2);
		log.push('still reading');
		return 3;
	});
	assert.equal(m.answer, 3);
	assert.deepEqual(log, ['up 1', 'read 1', 'still reading', 'rest 1 page 2']);
	measureOnce('reads', () => 4);
	measureOnce('reads', () => 5);
	assert.deepEqual(log.slice(4), ['again 1', 'read 1', 'read 1'], 'a reader that only reads leaves the columns standing');
	assert.deepEqual([state.measures, state.layouts, state.failed], [3, 2, null]);
});

test('the measurer: columns that cannot be taken down fail the measuring, said once: the layout is ended, the change is made, nothing is measured after it', () => {
	// (Also where the layout cannot be ended either: still one failure, the first.)
	for (const fails of [['rest'], ['rest', 'end']]) {
		const { p, log, state, measureOnce, change, issues } = restingMeasurer({ fails });
		assert.equal(measureOnce('first', () => 1).answer, 1);
		assert.doesNotThrow(() => change(1));
		assert.equal(p.getAttribute('data-n'), '1', 'the change that was coming is made');
		assert.deepEqual(log, ['up 1', 'read 1', 'rest 1 page -', 'end 1 page -'], 'both before it');
		assert.equal(state.failed, 'rest went wrong');
		assert.equal(measureOnce('second', () => 2), null);
		change(2);
		assert.doesNotThrow(() => measureOnce.done());
		assert.equal(log.length, 4, 'nothing is asked of the layout, or of another, after it');
		assert.deepEqual([state.measures, state.layouts], [1, 1]);
		assert.deepEqual(issues(), [['failed:measure', 'error', 'rest', 'rest went wrong', 1]]);
	}
});

test('the measurer: columns that cannot be made again are a failed measure, said once: the layout is ended and nothing is measured after it', () => {
	const { log, state, measureOnce, change, issues } = restingMeasurer({ fails: ['again'] });
	measureOnce('first', () => 1);
	change(1);
	assert.equal(measureOnce('second', () => 2), null);
	assert.deepEqual(log.slice(3), ['again 1', 'end 1 page 1']);
	assert.equal(measureOnce('third', () => 3), null);
	change(2);
	measureOnce.done();
	assert.equal(log.length, 5);
	assert.deepEqual([state.measures, state.layouts, state.failed], [1, 1, 'again went wrong']);
	assert.deepEqual(issues(), [['failed:measure', 'error', 'second', 'again went wrong', 1]]);
});

test('the measurer: keep() leaves the layout that stands to its caller: kept, its scroll put back, never ended, and the ledger tells the measurer no more', () => {
	const more = { W: 663, H: 879 };
	const given = [];
	const { p, log, state, measureOnce, change, issues } = restingMeasurer({
		keep: (boxes, write) => {
			given.push(boxes, write);
			write();
			return more;
		},
	});
	measureOnce('final');
	const boxes = [p];
	const write = () => {
		change(1);
		log.push('written');
	};
	assert.ok(measureOnce.keep(boxes, write) === more, 'what the layout\'s keep() gave');
	assert.ok(given.length === 2 && given[0] === boxes && given[1] === write, 'which was given the boxes and the write, once');
	assert.deepEqual(log, ['up 1', 'plain 1', 'keep 1 page -', 'written', 'scroll 1'], 'the change is made under the layout, on purpose: nothing rests for it');
	change(2);
	measureOnce.done();
	measureOnce.done();
	assert.equal(log.length, 5, 'a later change rests nothing, and done() has no layout to end');
	assert.deepEqual([state.measures, state.layouts, state.failed], [1, 1, null]);
	assert.deepEqual(issues(), []);
});

test('the measurer: keep() gives null and touches nothing where there is nothing to keep: no layout yet, columns at rest, a measure that failed, a layout without keep()', () => {
	let writes = 0;
	const write = () => (writes += 1);

	const early = restingMeasurer();
	assert.equal(early.measureOnce.keep([early.p], write), null, 'nothing measured yet');
	assert.deepEqual(early.log, []);
	early.measureOnce('first', () => 1);
	early.change(1);
	assert.equal(early.log.at(-1), 'rest 1 page -', 'the ledger still tells the measurer');

	assert.equal(early.measureOnce.keep([early.p], write), null, 'the columns are at rest');
	assert.equal(early.log.length, 3);
	early.measureOnce('second', () => 2);
	assert.deepEqual(early.log.slice(3), ['again 1', 'read 1'], 'and the layout is still the measurer\'s, to be read again');
	early.measureOnce.done();
	assert.equal(early.log.at(-1), 'end 1 page 1', 'and to be ended');

	const failed = restingMeasurer();
	failed.measureOnce('first', () => {
		throw new Error('no answer');
	});
	assert.deepEqual(failed.log, ['up 1', 'read 1', 'end 1 page -']);
	assert.equal(failed.measureOnce.keep([failed.p], write), null, 'a measure failed');
	assert.equal(failed.log.length, 3);
	assert.deepEqual(failed.issues(), [['failed:measure', 'error', 'first', 'no answer', 1]], 'nothing more is said');

	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const { standing, log } = fakeStanding();
	const measureOnce = measurer(ctx, { standing }, { measures: 0, layouts: 0, failed: null, rounds: 0 });
	measureOnce('first', () => 1);
	assert.equal(measureOnce.keep([], write), null, 'a layout that has no keep()');
	assert.deepEqual(log, ['up 1', 'read 1']);
	measureOnce.done();
	assert.deepEqual(log.slice(2), ['end 1'], 'is ended as always');
	assert.equal(view.log.read().issues.length, 0);

	assert.equal(writes, 0, 'the write is never made here: it stays the caller\'s');
});

test('the measurer: a layout that cannot be kept after all is ended and said once, as a warning; what was measured stands', () => {
	const { log, state, measureOnce, change, issues } = restingMeasurer({ fails: ['keep'] });
	measureOnce('final');
	assert.equal(measureOnce.keep([], () => {}), null);
	assert.deepEqual(log, ['up 1', 'plain 1', 'keep 1 page -', 'end 1 page -']);
	change(1);
	measureOnce.done();
	assert.equal(log.length, 4);
	assert.deepEqual([state.measures, state.layouts, state.failed], [1, 1, null]);
	assert.deepEqual(issues(), [['failed:measure', 'warn', 'keep', 'keep went wrong', 1]]);
});

test('a settle over a layout that can rest makes one layout for all of it: at rest while the page changes, ended once, last', () => {
	const view = layoutView();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	const slots = () => view.doc.querySelectorAll('.pe-toc [data-pe-page]').map((s) => s.textContent || '-').join('');
	const { standing, log } = fakeResting({ sheetOf: (id) => (id === 'first' ? 1 : 3), look: () => ` slots ${slots()}` });
	const result = settle(ctx, { standing });
	assert.deepEqual(log, ['up 1', 'read 1', 'rest 1 slots --', 'again 1', 'read 1', 'plain 1', 'end 1 slots 13']);
	assert.deepEqual([result.measures, result.layouts, result.rounds, result.converged, result.sheets], [3, 2, 2, true, 3]);
	assert.equal(view.log.read().issues.length, 0);
	ctx.ledger.attr(view.doc.querySelector('.theme-doc-markdown p'), 'data-later', '');
	assert.equal(log.length, 7, 'the ledger tells nobody any more');
});

/**
 * A page with a quotation that runs over to the next sheet with blank paper under its last line, so that its
 * rule is cut there (breaks.js): the picture of the rule has a blank stretch, and `blank()` says where that ends,
 * in px ('-': no picture yet). grow() makes the quotation's first piece 10 px taller: called every time columns
 * are made, the second round wants the picture made afresh, which the settle writes last. `written` lists every
 * picture written, by its blank().
 */
function cutPage() {
	const view = layoutView();
	const { doc, win, text } = view;
	const quote = text.appendChild(h(doc, 'blockquote', {}, h(doc, 'p', {}, 'Quoted words.')));
	let height = 100;
	quote.getClientRects = () => [{ top: 0, left: 0, width: 600, height, bottom: height }, { top: 0, left: 759, width: 600, height: 40, bottom: 40 }];
	// (its last line on the first sheet: a piece that shows nothing at all gets no paint, and the picture one layer
	// less. The view's walker of elements finds nothing: the quotation's own answers with its paragraph.)
	quote.firstElementChild.getClientRects = () => [{ top: 0, left: 0, width: 600, height: 20, bottom: 20 }];
	const walker = doc.createTreeWalker;
	doc.createTreeWalker = (root, show, filter) => {
		if (root !== quote || show === 4) return walker(root, show, filter);
		const found = [quote.firstElementChild];
		return { nextNode: () => found.shift() || null };
	};
	const plain = win.getComputedStyle;
	win.getComputedStyle = (el) => (el === quote ? { ...plain(el), borderLeftStyle: 'solid', borderLeftWidth: '2px', borderLeftColor: 'red' } : plain(el));
	const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
	// (the picture is one solid layer for each painted stretch: the blank ends where the second layer starts)
	const blankOf = (paint) => (/,\s*linear-gradient\([^)]*\) 0 (\d+)px \//.exec(paint || '') || [])[1] || '-';
	const written = [];
	const { style } = ctx.ledger;
	ctx.ledger.style = (el, property, value, priority) => {
		if (property === MARKS.cutProperty) written.push(blankOf(value));
		style(el, property, value, priority);
	};
	const blank = () => blankOf(quote.style.getPropertyValue(MARKS.cutProperty));
	const grow = () => {
		height += 10;
	};
	return { view, ctx, quote, blank, grow, written, look: () => ` blank ${blank()}` };
}

test('settle with show: the last layout is kept, not ended, and the pictures of cut rules are written once, under it', () => {
	const { view, ctx, quote, blank, grow, written, look } = cutPage();
	const more = { W: 663, H: 879, pitch: 759 };
	const boxesGiven = [];
	const { standing, log } = fakeResting({
		look,
		onMade: grow,
		keep: (boxes, write) => {
			boxesGiven.push(boxes);
			write();
			log.push(`written${look()}`);
			return more;
		},
	});
	const result = settle(ctx, { standing, show: true });
	assert.deepEqual(log, ['up 1', 'read 1', 'rest 1 blank -', 'again 1', 'read 1', 'plain 1', 'keep 1 blank 112', 'written blank 122', 'scroll 1']);
	assert.ok(result.shown === more, 'what keep() gave is in the result');
	assertSame(boxesGiven, [[quote]], 'keep() is told which boxes the write changes');
	assert.deepEqual(written, ['112', '122'], 'the round that cut the rule, then the write under the layout, and none after it');
	assert.deepEqual([result.sheets, result.measures, result.layouts, result.converged, result.exact], [3, 3, 2, true, true], 'the count is the usual one');
	assert.equal(view.log.read().issues.length, 0);
	// What was written under the layout is one of the settle's own changes: the next settle starts from the same mark.
	const size = ctx.ledger.size;
	settle(ctx, { standing: fakeResting().standing });
	assert.equal(view.log.read().notes.settle, undefined, 'not settled on top of the last one');
	assert.equal(ctx.ledger.size, size - 1, 'the same changes again, but for the picture: the quotation grew no more, so it is written once');
	assert.equal(blank(), '122');
});

test('settle with show: the write is made by keep() alone; the settle makes none of its own after a layout was kept', () => {
	const { ctx, blank, grow, written } = cutPage();
	const { standing } = fakeResting({ onMade: grow });
	assert.deepEqual(settle(ctx, { standing, show: true }).shown, { W: 663, H: 879 });
	assert.deepEqual(written, ['112'], 'this keep() did not write, and nobody did in its place');
	assert.equal(blank(), '112');
});

test('without show, or where the last layout cannot be kept, the course is the old one: the layout is ended, then the pictures are written', () => {
	const rested = ['up 1', 'read 1', 'rest 1 blank -', 'again 1', 'read 1', 'plain 1'];
	const ended = ['up 1', 'read 1', 'end 1 blank -', 'up 2', 'read 2', 'plain 2', 'end 2 blank 112'];
	const cases = [
		['a layout that can rest, no show', fakeResting, {}, {}, [...rested, 'end 1 blank 112'], []],
		['one that is ended at every change, no show', fakeStanding, {}, {}, ended, []],
		['show asked of a layout that has no keep()', fakeStanding, {}, { show: true }, ended, []],
		['show asked, and keep() fails', fakeResting, { fails: ['keep'] }, { show: true }, [...rested, 'keep 1 blank 112', 'end 1 blank 112'], ['failed:measure warn keep']],
	];
	for (const [name, fake, options, asked, course, said] of cases) {
		const { view, ctx, blank, grow, written, look } = cutPage();
		const { standing, log } = fake({ look, ...options });
		// (Every making of the columns grows the quotation, whichever stand-in makes them.)
		const growing = (given) => {
			grow();
			const layout = standing(given);
			if (!layout.up) return layout;
			const up = () => {
				grow();
				layout.up();
			};
			return { ...layout, up };
		};
		const result = settle(ctx, { standing: growing, ...asked });
		assert.deepEqual(log, course, name);
		assert.equal('shown' in result, false, `${name}: no layout is handed on`);
		assert.deepEqual(written, ['112', '122'], `${name}: written once more at the end`);
		assert.equal(blank(), '122', name);
		assert.deepEqual([result.sheets, result.converged, result.exact], [3, true, true], name);
		assert.deepEqual(view.log.read().issues.map((issue) => `${issue.code} ${issue.severity} ${issue.data.why}`), said, name);
	}
	// A whole measure in place of a layout (deps.measure) has none to keep.
	const { ctx, grow, written } = cutPage();
	const { measure } = fakeMeasure();
	const whole = settle(ctx, { show: true, measure: (given, asked) => { grow(); return measure(given, asked); } });
	assert.equal('shown' in whole, false);
	assert.deepEqual(written, ['112', '122']);
});

test('a settle that fails after its layout was kept takes the layout away before it rolls the page back', () => {
	// (The second time the layout itself cannot be taken away whole: the page is rolled back all the same.)
	for (const whole of [true, false]) {
		const view = layoutView();
		const ctx = view.contextFor({ paper: 'letter', holes: 'off' });
		const slots = () => view.doc.querySelectorAll('.pe-toc [data-pe-page]').map((s) => s.textContent || '-').join('');
		const before = pageText(view.doc);
		const seen = [];
		const { standing, log } = fakeResting({
			// The kept layout's undo under the measure's own key, as paginate.js leaves it.
			keep: () => {
				ctx.cache.set('measure:shown', {
					undo() {
						seen.push({ changes: ctx.ledger.size > 0, slots: slots() });
						if (!whole) throw new Error('a part would not go');
					},
				});
				return { W: 663, H: 879 };
			},
		});
		// The answer of the measure that describes the page cannot be read: what the settle does last, once the layout is kept.
		const broken = (given) => {
			const layout = standing(given);
			const measure = ({ read } = {}) => {
				const m = layout.measure({ read });
				return read ? m : Object.defineProperty(m, 'blocks', { enumerable: true, get() { throw new Error('a broken answer'); } });
			};
			return { ...layout, measure };
		};
		let result;
		assert.doesNotThrow(() => {
			result = settle(ctx, { standing: broken, show: true });
		});
		assert.deepEqual(log.slice(-2), ['keep 1', 'scroll 1'], 'the layout had been kept, and is not ended a second way');
		assert.deepEqual(seen, [{ changes: true, slots: '22' }], 'taken away once, with the settle\'s own changes still on the page');
		assert.equal(ctx.cache.has('measure:shown'), false);
		assert.equal(ctx.ledger.size, 0);
		assert.equal(pageText(view.doc), before, 'then the page went back to where the settle started');
		assert.deepEqual([result.exact, result.converged, 'shown' in result], [false, false, false]);
		const failures = view.log.read().issues.filter((issue) => issue.code === 'failed:settle');
		assert.deepEqual(failures.map((issue) => [issue.data.message, issue.count]), [['a broken answer', 1]]);
	}
});
