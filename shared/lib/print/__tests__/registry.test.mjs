/**
 * registry.test.mjs: the list of pieces that dress a page for paper and the two runs over it
 * (../registry.js), with made-up pieces on a fake page: the real lists are well formed, the
 * order of the run, the boxes that wait (put in before everything, taken out if left empty), a
 * piece switched off by a site, a piece that throws (contained, logged, its changes taken back,
 * the rest goes on), and ready(): once per element, with a time limit, counted, never rejecting,
 * `not-ready` logged for what was applied unprepared, what is made for some choices alone
 * (asked(), runAsked()), what an element says only a moment after the page is there (settled()),
 * and what comes after its own time all the same (runLate()).
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new piece needs no case here: the first test holds whatever is in the three lists to the
 *   shape a piece must have. A new rule of a run is a case with made-up pieces, so that no test
 *   here depends on what a real paper form does.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EARLY_LIMIT_MS, FIT, FORMS, FURNITURE, READY_LIMIT_MS, piecesFor, readyNow, runApply, runAsked, runEarly, runLate, runReady } from '../registry.js';
import { FACES_LIMIT_MS } from '../faces.js';
import { assertSame, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { timed, watched } from './lateFaces.mjs';

/** The lists of a run with these made-up pieces. */
const listsOf = ({ forms = [], fit = [], furniture = [] } = {}) => ({ forms, fit, furniture });

/** The issues logged so far, each as [code, severity, data]. */
const issuesOf = (log) => log.read().issues.map(({ code, severity, data }) => [code, severity, data]);

/** A promise with its resolve and reject on the outside. */
function deferred() {
	const out = {};
	out.promise = new Promise((resolve, reject) => Object.assign(out, { resolve, reject }));
	return out;
}

/** Lets promise callbacks that are already due run. */
const tick = () => new Promise((resolve) => setImmediate(resolve));

/** Runs the timers of a made-up window that were set for `ms` and are still due, and no others. */
function runTimersOf(win, ms) {
	for (const timer of win.timers) {
		if (timer.ms !== ms || !timer.run) continue;
		const run = timer.run;
		timer.run = null;
		run();
	}
}

/** The timers of a made-up window that are still due, by their time. */
const dueTimers = (win) => win.timers.filter((timer) => timer.run).map((timer) => timer.ms);

/** Whether a promise has been kept by now. */
async function keptBy(promise) {
	let kept = false;
	promise.then(() => { kept = true; });
	await tick();
	return kept;
}

test('the three lists hold well-formed pieces, each id once', () => {
	assert.deepEqual(FORMS.map((piece) => piece.id), ['closed', 'details', 'tabs', 'admonitions', 'together', 'pagemarks', 'asides', 'referencelist', 'fixed', 'pseudocode', 'mermaid', 'animation', 'video', 'audio', 'frame', 'grid', 'document', 'editor']);
	assert.deepEqual(FIT.map((piece) => piece.id), ['directives', 'code', 'tableheads', 'tables', 'maths', 'equations', 'pictures', 'lists', 'lineends', 'colours']);
	assert.deepEqual(FURNITURE.map((piece) => piece.id), ['title', 'contents', 'numbering', 'linknumbers', 'columns', 'rows', 'printed', 'boxes', 'neighbours', 'references', 'links', 'colophon', 'running', 'linefits', 'mark']);
	const all = [...FORMS, ...FIT, ...FURNITURE];
	assert.equal(new Set(all.map((piece) => piece.id)).size, all.length, 'an id is also the key a site switches a piece off with');
	for (const list of [FORMS, FIT, FURNITURE]) {
		assert.equal(Object.isFrozen(list), true);
		assert.equal(new Set(list.map((piece) => piece.order)).size, list.length, 'no two pieces of a kind share a place');
	}
	for (const piece of all) {
		assert.match(piece.id, /^[a-z]+$/);
		assert.ok(Number.isFinite(piece.order), `${piece.id}: order`);
		assert.equal(typeof piece.apply, 'function', `${piece.id}: apply`);
		for (const optional of ['ready', 'readyKey', 'asked', 'settled', 'facts', 'boxes']) {
			assert.ok(piece[optional] === undefined || typeof piece[optional] === 'function', `${piece.id}: ${optional}`);
		}
		assert.ok(!piece.asked || (FORMS.includes(piece) && piece.ready), `${piece.id}: asked() is a paper form's, beside its ready()`);
	}
	assert.deepEqual(all.filter((piece) => piece.asked).map((piece) => piece.id), ['document'], 'the forms that make something for some choices alone');
	assert.deepEqual([...FIT, ...FURNITURE].filter((piece) => piece.settled), [], 'settled() is a paper form\'s: nobody asks a piece of another kind');
	assert.deepEqual(FORMS.filter((piece) => piece.settled).map((piece) => piece.id), ['document'], 'the forms that read off an element what it says a moment later');
	assert.deepEqual(all.filter((piece) => piece.boxes).map((piece) => piece.id), ['title', 'contents'], 'the pieces that put a block in above the text\'s: a furniture\'s own, no other kind is asked for boxes');
	for (const form of FORMS) assert.equal(typeof form.find, 'function', `${form.id}: find`);
});

test('piecesFor gives each kind in ascending order and leaves out what a site switched off', () => {
	const piece = (id, order) => ({ id, order, apply() {} });
	const lists = listsOf({ forms: [piece('c', 30), piece('a', 10), piece('b', 20)], fit: [piece('y', 2), piece('x', 1)], furniture: [piece('z', 5)] });
	const ids = (pieces) => ({ forms: pieces.forms.map((p) => p.id), fit: pieces.fit.map((p) => p.id), furniture: pieces.furniture.map((p) => p.id) });
	assert.deepEqual(ids(piecesFor({ forms: {} }, lists)), { forms: ['a', 'b', 'c'], fit: ['x', 'y'], furniture: ['z'] });
	assert.deepEqual(ids(piecesFor({ forms: { b: false, x: false, z: false, a: true, nothing: false } }, lists)), { forms: ['a', 'c'], fit: ['y'], furniture: [] });
	assert.deepEqual(ids(piecesFor({ forms: { a: 0, c: null, b: undefined } }, lists)).forms, ['a', 'b', 'c'], 'only false switches a piece off');
	for (const config of [null, undefined, {}]) assert.equal(piecesFor(config, lists).forms.length, 3);
	assert.deepEqual(lists.forms.map((p) => p.id), ['c', 'a', 'b'], 'the list itself is left as it was');
	assert.equal(piecesFor({ forms: { video: false, title: false } }).forms.some((p) => p.id === 'video'), false);
	assert.equal(piecesFor({ forms: { video: false, title: false } }).furniture.some((p) => p.id === 'title'), false);
	assert.equal(piecesFor({}).forms.length + piecesFor({}).fit.length + piecesFor({}).furniture.length, 43);
	assert.deepEqual(ids(piecesFor({ forms: { b: false } }, lists, ['b', 'c', 'x', 'nothing'])), { forms: ['c'], fit: ['x'], furniture: [] }, 'only narrows the run, and a switched-off piece stays off');
	assert.deepEqual(ids(piecesFor({}, lists, [])), { forms: [], fit: [], furniture: [] }, 'an empty list runs no piece');
	assert.equal(piecesFor({}, lists, null).forms.length, 3);
});

test('runApply runs the paper forms, then the fitting rules, then the furniture, each kind in its order', () => {
	const { contextFor, log, win } = fakeView();
	const ctx = contextFor();
	const trace = [];
	const form = (id, order) => ({ id, order, find: () => [ctx.text], apply: () => { trace.push(id); win.clock += 2; } });
	const piece = (id, order) => ({ id, order, apply: () => { trace.push(id); win.clock += 1; } });
	runApply(ctx, listsOf({ forms: [form('f2', 20), form('f1', 10)], fit: [piece('r2', 2), piece('r1', 1)], furniture: [piece('u2', 9), piece('u1', 3)] }));
	assert.deepEqual(trace, ['f1', 'f2', 'r1', 'r2', 'u1', 'u2']);
	const steps = log.read().steps;
	assert.deepEqual(steps.map((step) => step.name), ['forms', 'fit', 'furniture']);
	assert.deepEqual(steps.map((step) => step.ms), [4, 2, 2]);
	assert.deepEqual(steps[0].data, { pieces: { f1: 2, f2: 2 } });
	assert.deepEqual(Object.keys(ctx.facts.forms), ['f1', 'f2']);
	assert.deepEqual(ctx.facts.steps, { r1: { applied: true }, r2: { applied: true }, u1: { applied: true }, u2: { applied: true } });
});

/** A piece of furniture with one box at the head of the text; `fill` is what its apply() does with it. */
function boxed(id, order, trace, fill) {
	let box = null;
	return {
		id,
		order,
		boxes(ctx) {
			trace.push(`${id}: box`);
			box = ctx.ledger.insert(ctx.doc.createElement('div'), ctx.text, ctx.text.childNodes[0]);
			return [box];
		},
		apply(ctx) {
			trace.push(id);
			fill(ctx, box);
		},
		facts: () => ({ stands: Boolean(box.parentNode) }),
	};
}

test('the boxes that wait: in before every other piece, filled by their own, and taken out where they are left empty', () => {
	const { contextFor, doc, text, log } = fakeView();
	const before = pageText(doc);
	const ctx = contextFor();
	const trace = [];
	const seen = [];
	const form = { id: 'form', order: 1, find: () => [text], apply: () => { trace.push('form'); seen.push(text.querySelectorAll('div[data-pe-gen]').length); } };
	const said = boxed('said', 2, trace, (context, box) => context.ledger.insert(context.doc.createTextNode('filled'), box));
	const silent = boxed('silent', 1, trace, () => {});
	runApply(ctx, listsOf({ forms: [form], fit: [{ id: 'rule', order: 1, apply: () => trace.push('rule') }], furniture: [said, silent] }));
	assert.deepEqual(trace, ['silent: box', 'said: box', 'form', 'rule', 'silent', 'said']);
	assert.deepEqual(seen, [2], 'both stand there while the forms run');
	assert.deepEqual(text.querySelectorAll('div[data-pe-gen]').map((box) => box.textContent), ['filled'], 'the empty one is gone');
	assert.deepEqual(ctx.facts.steps.silent, { applied: true, stands: false }, 'gone before its piece says what it did');
	assert.deepEqual(ctx.facts.steps.said, { applied: true, stands: true });
	assert.deepEqual(issuesOf(log), []);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'and all of it goes with the edition');
});

test('the boxes that wait: a piece that fails or cannot put its box in, and one a site switched off, leave none behind', () => {
	const { contextFor, doc, text, log } = fakeView();
	const before = pageText(doc);
	const ctx = contextFor();
	const trace = [];
	const failing = boxed('failing', 1, trace, (context, box) => {
		context.ledger.insert(context.doc.createTextNode('half'), box);
		throw new Error('it broke on the way');
	});
	const unplaced = { id: 'unplaced', order: 2, boxes(context) { context.ledger.attr(context.text, 'data-half', ''); throw new Error('no place for it'); }, apply: () => trace.push('unplaced') };
	const off = boxed('off', 3, trace, () => {});
	ctx.config = { ...ctx.config, forms: { off: false } };
	assert.doesNotThrow(() => runApply(ctx, listsOf({ furniture: [failing, unplaced, off] })));
	assert.deepEqual(trace, ['failing: box', 'failing', 'unplaced'], 'a piece without its box is applied all the same');
	assert.equal(text.querySelectorAll('[data-pe-gen]').length, 0);
	assert.equal(text.hasAttribute('data-half'), false);
	assert.deepEqual(issuesOf(log), [
		['failed:unplaced', 'error', { message: 'no place for it' }],
		['failed:failing', 'error', { message: 'it broke on the way' }],
	]);
	assert.equal(pageText(doc), before);
});

test('a paper form is applied to each element it finds and says what it did', () => {
	const { contextFor, log, tables } = fakeView();
	const ctx = contextFor();
	const form = {
		id: 'tables',
		order: 1,
		find: (context) => context.text.querySelectorAll('table'),
		apply: (element, context) => context.ledger.attr(element, 'data-pe-fit', 'done'),
		facts: (element) => ({ what: 'fitted', w: 600, h: element === tables[0] ? 40 : 80 }),
	};
	const furniture = { id: 'title', order: 1, apply: (context) => context.ledger.attr(context.root, 'data-pe-titled', ''), facts: () => ({ title: 'Sample' }) };
	runApply(ctx, listsOf({ forms: [form], furniture: [furniture] }));
	assert.deepEqual(tables.map((table) => table.getAttribute('data-pe-fit')), ['done', 'done']);
	assert.deepEqual(ctx.facts.forms.tables, { found: 2, applied: 2, failed: 0, notReady: 0 });
	assert.deepEqual(ctx.facts.steps.title, { applied: true, title: 'Sample' });
	const [entry] = log.read().forms;
	assert.equal(entry.id, 'tables');
	assert.equal(entry.n, 2);
	assert.deepEqual(entry.items, [{ el: '#first/table[1]', what: 'fitted', w: 600, h: 40 }, { el: '#first/table[2]', what: 'fitted', w: 600, h: 80 }]);
	assert.deepEqual(issuesOf(log), []);
	ctx.ledger.restore();
	assert.equal(tables[0].hasAttribute('data-pe-fit'), false);
});

test('a piece that throws is contained: its changes are taken back, the issue is logged, the rest goes on', () => {
	const { contextFor, log, tables, text, article } = fakeView();
	const ctx = contextFor();
	const trace = [];
	const bad = {
		id: 'bad',
		order: 1,
		find: (context) => context.text.querySelectorAll('table'),
		apply(element, context) {
			context.ledger.attr(element, 'data-half', '1');
			if (element === tables[1]) throw new Error('the second table broke it');
		},
	};
	const lost = { id: 'lost', order: 2, find: () => { throw new Error('cannot look'); }, apply: () => trace.push('lost') };
	const mute = { id: 'mute', order: 3, find: () => [text], apply: () => trace.push('mute'), facts: () => { throw new Error('cannot say'); } };
	const none = { id: 'none', order: 4, find: () => null, apply: () => trace.push('none') };
	const good = { id: 'good', order: 5, find: () => [text], apply: () => trace.push('good') };
	const rule = { id: 'rule', order: 1, apply(context) { context.ledger.attr(article, 'data-rule', '1'); throw new Error('the rule broke'); }, facts: () => ({ never: 'asked' }) };
	const last = { id: 'last', order: 1, apply: () => trace.push('last') };
	assert.doesNotThrow(() => runApply(ctx, listsOf({ forms: [bad, lost, mute, none, good], fit: [rule], furniture: [last] })));

	assert.equal(tables[0].getAttribute('data-half'), '1', 'the element that went well keeps its change');
	assert.equal(tables[1].hasAttribute('data-half'), false, 'the one that failed is as it was');
	assert.equal(article.hasAttribute('data-rule'), false);
	assert.deepEqual(trace, ['mute', 'good', 'last']);
	assert.deepEqual(ctx.facts.forms, {
		bad: { found: 2, applied: 1, failed: 1, notReady: 0 },
		lost: { found: 0, applied: 0, failed: 0, notReady: 0 },
		mute: { found: 1, applied: 1, failed: 0, notReady: 0 },
		none: { found: 0, applied: 0, failed: 0, notReady: 0 },
		good: { found: 1, applied: 1, failed: 0, notReady: 0 },
	});
	assert.deepEqual(ctx.facts.steps, { rule: { applied: false }, last: { applied: true } });
	assert.deepEqual(issuesOf(log), [
		['failed:bad', 'error', { message: 'the second table broke it' }],
		['failed:lost', 'error', { message: 'cannot look' }],
		['failed:mute', 'error', { message: 'cannot say' }],
		['failed:rule', 'error', { message: 'the rule broke' }],
	]);
});

test('a piece a site switched off is neither prepared nor applied', async () => {
	const { contextFor, text } = fakeView({ config: { forms: { off: false, quiet: false } } });
	const trace = [];
	const form = (id) => ({ id, order: 1, find: () => [text], ready: () => { trace.push(`${id} ready`); }, apply: () => trace.push(`${id} apply`) });
	const piece = (id) => ({ id, order: 1, ready: () => { trace.push(`${id} ready`); }, apply: () => trace.push(`${id} apply`) });
	const lists = listsOf({ forms: [form('off'), form('on')], furniture: [piece('quiet'), piece('loud')] });
	assert.deepEqual(await runReady(contextFor({}, { idle: true }), lists), { started: 2, ready: 2, failed: 0, late: 0 });
	const ctx = contextFor();
	runApply(ctx, lists);
	assert.deepEqual(trace, ['on ready', 'loud ready', 'on apply', 'loud apply']);
	assert.deepEqual(Object.keys(ctx.facts.forms), ['on']);
	assert.deepEqual(Object.keys(ctx.facts.steps), ['loud']);
});

test('a form whose ready() has not run is applied all the same, and not-ready is logged', async () => {
	const { contextFor, log, tables } = fakeView();
	const applied = [];
	const form = { id: 'pictures', order: 1, find: (context) => context.text.querySelectorAll('table'), ready: () => Promise.resolve(), apply: (element) => applied.push(element) };
	const rule = { id: 'fonts', order: 1, ready: () => Promise.resolve(), apply: () => applied.push('fonts') };
	const plain = { id: 'plain', order: 2, apply: () => applied.push('plain') };
	const lists = listsOf({ forms: [form], fit: [rule, plain] });

	const early = contextFor();
	runApply(early, lists);
	assertSame(applied, [tables[0], tables[1], 'fonts', 'plain']);
	assert.deepEqual(early.facts.forms.pictures, { found: 2, applied: 2, failed: 0, notReady: 2 });
	assert.deepEqual(issuesOf(log), [
		['not-ready', 'info', { piece: 'pictures', el: '#first/table[1]', state: 'never' }],
		['not-ready', 'info', { piece: 'pictures', el: '#first/table[2]', state: 'never' }],
		['not-ready', 'info', { piece: 'fonts', state: 'never' }],
	]);

	assert.deepEqual(await runReady(contextFor({}, { idle: true }), lists), { started: 3, ready: 3, failed: 0, late: 0 });
	log.newRun();
	const later = contextFor();
	runApply(later, lists);
	assert.deepEqual(later.facts.forms.pictures, { found: 2, applied: 2, failed: 0, notReady: 0 });
	assert.deepEqual(issuesOf(log).filter(([code]) => code === 'not-ready').length, 3, 'nothing new: the three are the page view\'s own, from before the first enter');
});

test('runReady starts each ready() once, waits for what is on its way, and counts', async () => {
	const { contextFor, tables } = fakeView();
	const gates = new Map(tables.map((table) => [table, deferred()]));
	const page = deferred();
	const calls = [];
	const form = { id: 'pictures', order: 1, find: (context) => context.text.querySelectorAll('table'), ready: (element) => { calls.push(element); return gates.get(element).promise; }, apply() {} };
	const rule = { id: 'fonts', order: 1, ready: (context) => { calls.push(context.text); return page.promise; }, apply() {} };
	const lists = listsOf({ forms: [form], fit: [rule] });
	const idle = contextFor({}, { idle: true });

	let firstDone = false;
	const first = runReady(idle, lists).then((result) => { firstDone = true; return result; });
	const second = runReady(idle, lists);
	assert.equal(calls.length, 3, 'each started once, at once');
	gates.get(tables[0]).resolve();
	page.resolve();
	await tick();
	assert.equal(firstDone, false, 'one is still on its way');
	gates.get(tables[1]).resolve();
	assert.deepEqual(await first, { started: 3, ready: 3, failed: 0, late: 0 });
	assert.deepEqual(await second, { started: 0, ready: 3, failed: 0, late: 0 }, 'the second call started nothing and waited all the same');
	assert.deepEqual(await runReady(contextFor({}, { idle: true }), lists), { started: 0, ready: 3, failed: 0, late: 0 }, 'another context of the same page view finds it all made');
	assert.equal(calls.length, 3);
});

test('a ready() that throws or fails is counted and logged; runReady never rejects', async () => {
	const { contextFor, log, text } = fakeView();
	const throws = { id: 'throws', order: 1, find: () => [text], ready: () => { throw new Error('threw at once'); }, apply() {} };
	const rejects = { id: 'rejects', order: 2, find: () => [text], ready: () => Promise.reject(new Error('failed later')), apply() {} };
	const blind = { id: 'blind', order: 3, find: () => { throw new Error('cannot look'); }, ready: () => Promise.resolve(), apply() {} };
	const fine = { id: 'fine', order: 1, ready: () => 'no promise at all', apply() {} };
	const lists = listsOf({ forms: [throws, rejects, blind], furniture: [fine] });
	assert.deepEqual(await runReady(contextFor({}, { idle: true }), lists), { started: 3, ready: 1, failed: 2, late: 0 });
	assert.deepEqual(issuesOf(log), [
		['failed:throws', 'error', { message: 'threw at once' }],
		['failed:blind', 'error', { message: 'cannot look' }],
		['failed:rejects', 'error', { message: 'failed later' }],
	]);
	const ctx = contextFor();
	runApply(ctx, lists);
	assert.deepEqual(ctx.facts.forms.throws, { found: 1, applied: 1, failed: 0, notReady: 1 });
	assert.deepEqual(issuesOf(log).filter(([code]) => code === 'not-ready').map(([, , data]) => [data.piece, data.state]), [['throws', 'failed'], ['rejects', 'failed']]);
});

test('a ready() slower than the limit is given up on, logged, and still counts when it arrives', async () => {
	const { contextFor, log, win, text } = fakeView();
	const gate = deferred();
	const slow = { id: 'slow', order: 1, find: () => [text], ready: () => gate.promise, apply() {} };
	const lists = listsOf({ forms: [slow] });
	const waiting = runReady(contextFor({}, { idle: true }), lists);
	assert.deepEqual(win.timers.map((timer) => timer.ms), [READY_LIMIT_MS]);
	win.runTimers();
	assert.deepEqual(await waiting, { started: 1, ready: 0, failed: 0, late: 1 });
	assert.deepEqual(issuesOf(log), [['not-ready', 'warn', { piece: 'slow', state: 'late', limit: READY_LIMIT_MS }]]);
	const ctx = contextFor();
	runApply(ctx, lists);
	assert.equal(ctx.facts.forms.slow.notReady, 1);

	gate.resolve();
	await tick();
	assert.deepEqual(await runReady(contextFor({}, { idle: true }), lists), { started: 0, ready: 1, failed: 0, late: 0 });
});

test('a ready() that finishes in time leaves no timer behind', async () => {
	const { contextFor, win, text } = fakeView();
	const quick = { id: 'quick', order: 1, find: () => [text], ready: () => Promise.resolve(), apply() {} };
	await runReady(contextFor({}, { idle: true }), listsOf({ forms: [quick] }));
	assert.deepEqual(win.timers.map((timer) => timer.run), [null], 'the limit\'s timer was cleared');
});

test('readyKey: a piece that prepares one thing per choice is asked again when the choice changes, and not otherwise', async () => {
	const { contextFor, log, text } = fakeView();
	const made = [];
	const tinted = { id: 'tinted', order: 1, find: () => [text], readyKey: (context) => context.options.tone, ready: (element, context) => { made.push(context.options.tone); }, apply() {} };
	const lists = listsOf({ forms: [tinted] });
	const idle = (tone) => contextFor({ tone }, { idle: true });
	assert.equal((await runReady(idle('light'), lists)).started, 1);
	assert.equal((await runReady(idle('light'), lists)).started, 0);
	const dark = contextFor({ tone: 'dark' });
	runApply(dark, lists);
	assert.equal(dark.facts.forms.tinted.notReady, 1, 'made for the light sheet only');
	assert.equal((await runReady(idle('dark'), lists)).started, 1);
	assert.equal((await runReady(idle('light'), lists)).started, 0, 'what was made for the first choice is still there');
	assert.deepEqual(made, ['light', 'dark']);
	const again = contextFor({ tone: 'dark' });
	runApply(again, lists);
	assert.equal(again.facts.forms.tinted.notReady, 0);

	const broken = { id: 'broken', order: 2, find: () => [text], readyKey: () => { throw new Error('no key'); }, ready: () => {}, apply() {} };
	assert.equal((await runReady(idle('light'), listsOf({ forms: [broken] }))).started, 1, 'a key that cannot be read counts as none');
	assert.ok(issuesOf(log).some(([code]) => code === 'failed:broken'));
});

test('asked: what a form makes for some choices alone is not made, or missed, for the others', async () => {
	const { contextFor, log, text } = fakeView();
	const made = [];
	const heavy = { id: 'heavy', order: 1, find: () => [text], asked: (ctx) => ctx.options.docs !== 'card', readyKey: (ctx) => ctx.options.docs, ready: (element, ctx) => { made.push(ctx.options.docs); }, apply() {} };
	const lists = listsOf({ forms: [heavy] });
	assert.deepEqual(await runReady(contextFor({ docs: 'card' }, { idle: true }), lists), { started: 0, ready: 0, failed: 0, late: 0 });
	const card = contextFor({ docs: 'card' });
	runApply(card, lists);
	assert.deepEqual(card.facts.forms.heavy, { found: 1, applied: 1, failed: 0, notReady: 0 });
	assert.deepEqual(issuesOf(log), [], 'nothing is missing');
	assert.deepEqual(made, []);
	assert.deepEqual(await runReady(contextFor({ docs: 'first' }, { idle: true }), lists), { started: 1, ready: 1, failed: 0, late: 0 });
	assert.deepEqual(made, ['first']);
	const pages = contextFor({ docs: 'pages' });
	runApply(pages, lists);
	assert.equal(pages.facts.forms.heavy.notReady, 1);
	assert.deepEqual(issuesOf(log).map(([code, severity, data]) => [code, severity, data.state]), [['not-ready', 'info', 'never']]);

	const unsure = { ...heavy, id: 'unsure', asked: () => { throw new Error('no answer'); } };
	assert.equal((await runReady(contextFor({ docs: 'first' }, { idle: true }), listsOf({ forms: [unsure] }))).started, 0, 'a form that cannot say asks for nothing');
	assert.ok(issuesOf(log).some(([code]) => code === 'failed:unsure'));
});

test('runAsked: starts what a choice asks for, gives a promise while it is on its way, and null once it is there, late or failed', async () => {
	const { contextFor, win, tables } = fakeView();
	const gates = new Map();
	const started = [];
	const heavy = {
		id: 'heavy',
		order: 1,
		find: (ctx) => ctx.text.querySelectorAll('table'),
		asked: (ctx) => ctx.options.docs !== 'card',
		readyKey: (ctx) => ctx.options.docs,
		ready(element, ctx) {
			started.push(`${ctx.options.docs} ${tables.indexOf(element)}`);
			const gate = deferred();
			gates.set(`${ctx.options.docs} ${tables.indexOf(element)}`, gate);
			return gate.promise;
		},
		apply() {},
	};
	const usual = { id: 'usual', order: 2, find: () => [tables[0]], ready: () => { started.push('usual'); return new Promise(() => {}); }, apply() {} };
	const lists = listsOf({ forms: [heavy, usual] });
	const idle = (docs) => contextFor({ docs }, { idle: true });
	assert.equal(runAsked(idle('card'), lists), null);
	const wait = runAsked(idle('first'), lists);
	assert.deepEqual(started, ['first 0', 'first 1'], 'a form that says nothing of choices is not waited for, nor started here');
	let kept = false;
	wait.then(() => { kept = true; });
	gates.get('first 0').resolve();
	await tick();
	assert.equal(kept, false, 'one element is still on its way');
	assert.equal(typeof runAsked(idle('first'), lists).then, 'function', 'asked again: the same work is waited for');
	assert.equal(started.length, 2);
	gates.get('first 1').reject(new Error('no such page'));
	assert.equal(await wait, undefined, 'a ready() that fails ends the wait like any other');
	assert.equal(runAsked(idle('first'), lists, idle('first')), null);

	const slow = runAsked(idle('pages'), lists);
	win.runTimers();
	await slow;
	assert.equal(runAsked(idle('pages'), lists), null, 'late: nobody waits for it a second time');
	const busy = listsOf({ forms: [{ ...heavy, id: 'busy' }] });
	const off = idle('pages');
	off.config = { ...off.config, forms: { busy: false } };
	assert.equal(runAsked(off, busy), null, 'a form the site switched off is not asked');
	const narrowed = idle('pages');
	narrowed.only = ['usual'];
	assert.equal(runAsked(narrowed, busy), null, 'nor one a run leaves out');
	assert.equal(typeof runAsked(idle('pages'), busy).then, 'function');
});

// PUT ON EARLY (the header of registry.js): "whoever can wait asks runEarly() BEFORE the edition is put on ...: it begins
// what was not begun and gives a wait for all that is on its way, EARLY_LIMIT_MS at the most."
test('runEarly: asked before the edition is put on, it waits for all that ready() began together, and no longer than the early limit', async () => {
	const { contextFor, win, text, tables } = fakeView();
	const gates = { poster: [deferred(), deferred()], mark: deferred(), fitted: deferred() };
	const started = [];
	const poster = { id: 'poster', order: 1, find: () => tables.slice(0, 2), ready: (element) => { started.push(`poster ${tables.indexOf(element)}`); return gates.poster[tables.indexOf(element)].promise; }, apply() {} };
	const still = { id: 'still', order: 2, find: () => [text], apply() {} };
	const fitted = { id: 'fitted', order: 1, ready: () => { started.push('fitted'); return gates.fitted.promise; }, apply() {} };
	const mark = { id: 'mark', order: 1, ready: () => { started.push('mark'); return gates.mark.promise; }, apply() {} };
	const lists = listsOf({ forms: [poster, still], fit: [fitted], furniture: [mark] });
	const idle = () => contextFor({}, { idle: true });

	// begun at idle and on its way when the options step opens: one wait for the four of them, with one limit of its own
	runReady(idle(), lists);
	assert.deepEqual(started, ['poster 0', 'poster 1', 'fitted', 'mark']);
	const wait = runEarly(idle(), lists);
	assert.equal(typeof wait.then, 'function');
	assert.equal(started.length, 4, 'nothing is begun a second time');
	assert.deepEqual(dueTimers(win).filter((ms) => ms === EARLY_LIMIT_MS), [EARLY_LIMIT_MS], 'one limit for all of it');
	assert.equal(EARLY_LIMIT_MS, FACES_LIMIT_MS, 'as long as a count waits for a face: a reader is not kept from the sheets longer by either');
	gates.poster[0].resolve();
	gates.fitted.resolve();
	gates.mark.resolve();
	assert.equal(await keptBy(wait), false, 'one of them is still on its way');
	gates.poster[1].reject(new Error('no such poster'));
	assert.deepEqual(await wait, { awaited: 4, left: 0 }, 'the last one there, or failed, ends the wait');
	assert.deepEqual(dueTimers(win).filter((ms) => ms === EARLY_LIMIT_MS), [], 'and the limit is put away');
	assert.equal(runEarly(idle(), lists), null, 'everything there: nothing is waited for');
	assert.deepEqual(dueTimers(win).filter((ms) => ms === EARLY_LIMIT_MS), [], 'and no limit is set for nothing');
	assert.equal(readyNow(idle()), 3, 'three of the four are there');
	assert.equal(runAsked(idle(), lists), null, 'and once the edition is on, a form that says nothing of choices is waited for by nobody');
});

test('runEarly: begins what ready() had not begun; what its limit ran out on is not waited for again; runLate tells once one has come to its end and the rest have had the limit\'s time', async () => {
	const { contextFor, win, text, tables } = fakeView();
	const gates = { slow: deferred(), slower: deferred(), mark: deferred() };
	const started = [];
	const slow = { id: 'slow', order: 1, find: () => [text], ready: () => { started.push('slow'); return gates.slow.promise; }, apply() {} };
	const slower = { id: 'slower', order: 2, find: () => [tables[0]], ready: () => { started.push('slower'); return gates.slower.promise; }, apply() {} };
	const mark = { id: 'mark', order: 1, ready: () => { started.push('mark'); return gates.mark.promise; }, apply() {} };
	const lists = listsOf({ forms: [slow, slower], furniture: [mark] });
	const idle = () => contextFor({}, { idle: true });

	// nothing was begun yet (the engine came with the press): runEarly begins it, as ready() would have
	assert.equal(runLate(idle()), null, 'nothing begun, nothing on its way');
	const wait = runEarly(idle(), lists);
	assert.deepEqual(started, ['slow', 'slower', 'mark'], 'what ready() had not begun yet is begun here');
	gates.mark.resolve();
	assert.equal(await keptBy(wait), false, 'the slow ones keep the wait');
	runTimersOf(win, EARLY_LIMIT_MS);
	assert.deepEqual(await wait, { awaited: 3, left: 2 }, 'the limit ends it, and says how many it ran out on');
	assert.ok(dueTimers(win).includes(READY_LIMIT_MS), 'they are still on their way, each under its own limit');
	assert.equal(runEarly(idle(), lists), null, 'asked again (the step opened once more): no second wait for them');
	assert.equal(runReady(idle(), lists) instanceof Promise, true);
	assert.deepEqual(started, ['slow', 'slower', 'mark'], 'and nothing is begun twice');
	const ctx = contextFor();
	runApply(ctx, lists);
	assert.equal(ctx.facts.forms.slow.notReady, 1, 'until it comes the page has its plain fallback');
	assert.equal(readyNow(idle()), 1);

	// the first of the two comes: whoever waits patiently is told once the other has had the limit's time to
	// come with it, and no later, however long the other takes
	const late = runLate(idle());
	assert.equal(typeof late.then, 'function');
	assert.equal(await keptBy(late), false);
	assert.ok(!dueTimers(win).includes(EARLY_LIMIT_MS), 'no limit runs before the first has come');
	gates.slow.resolve();
	assert.equal(await keptBy(late), false, 'the other has its chance to come with it');
	assert.ok(dueTimers(win).includes(EARLY_LIMIT_MS));
	runTimersOf(win, EARLY_LIMIT_MS);
	assert.equal(await late, undefined, 'one that has come ends the wait, the other still on its way');
	assert.equal(readyNow(idle()), 2, 'and more is there than the pieces had');
	const later = contextFor();
	runApply(later, lists);
	assert.equal(later.facts.forms.slow.notReady, 0, 'it is on the page at the next run of the pieces');
	assert.equal(later.facts.forms.slower.notReady, 1);

	// the other one fails: told as well, at once (nothing else is on its way), and nothing more is there
	const last = runLate(idle());
	assert.equal(await keptBy(last), false);
	gates.slower.reject(new Error('no answer'));
	assert.equal(await last, undefined, 'one that failed ends the wait too');
	assert.ok(!dueTimers(win).includes(EARLY_LIMIT_MS), 'and no limit is left behind');
	assert.equal(readyNow(idle()), 2, 'what failed is not there');
	assert.equal(runLate(idle()), null, 'nothing is on its way any more');
	assert.equal(runEarly(idle(), lists), null);
});

test('runLate: what comes to its end inside the limit after the first is one answer, what comes later another; one that fails is an arrival too; and where the rest came in time no timer is left', async () => {
	// ("once ONE ready() of the page view has come to its end (it is there, has failed, or is out of its own time) and the
	//  others have had their chance to do the same: until none of them is on its way, or EARLY_LIMIT_MS after the first")
	const { contextFor, win } = fakeView();
	const names = ['one', 'two', 'three', 'four', 'five', 'six'];
	const gates = Object.fromEntries(names.map((name) => [name, deferred()]));
	const lists = listsOf({ furniture: names.map((id, at) => ({ id, order: at, ready: () => gates[id].promise, apply() {} })) });
	const idle = () => contextFor({}, { idle: true });
	const pass = timed(win);
	/** The early limits that run now. */
	const limits = () => pass.ticking().filter((ms) => ms <= EARLY_LIMIT_MS).length;
	runReady(idle(), lists);
	let answers = 0;
	const told = runLate(idle()).then(() => { answers += 1; });
	await pass(700);
	assert.deepEqual([answers, limits()], [0, 0], 'no limit runs before the first has come to its end');
	gates.one.reject(new Error('no such file'));
	await pass(400);
	assert.deepEqual([answers, limits()], [0, 1], 'one that failed is the first: the others have their chance to come with it');
	gates.two.resolve();
	await pass(500);
	gates.three.resolve();
	await pass(EARLY_LIMIT_MS - 901);
	assert.deepEqual([answers, limits()], [0, 1], 'the limit is reckoned from the first, whatever came since');
	await pass(1);
	assert.deepEqual([answers, limits()], [1, 0]);
	assert.equal(await told, undefined);
	assert.equal(readyNow(idle()), 2, 'three arrivals, one answer: what failed is not there');
	// (the rest is another answer: kept with the last of them, long before the limit)
	const rest = runLate(idle()).then(() => { answers += 1; });
	gates.four.resolve();
	await pass(300);
	assert.deepEqual([answers, limits()], [1, 1]);
	gates.five.resolve();
	await pass(100);
	assert.deepEqual([answers, limits()], [1, 1]);
	gates.six.reject(new Error('no answer'));
	await rest;
	assert.deepEqual([answers, limits(), readyNow(idle())], [2, 0, 4], 'as soon as none is on its way, and the limit is put away');
	assert.equal(runLate(idle()), null);
	assert.deepEqual(pass.ticking(), [], 'nor is a limit of any ready() left');
});

// OUT OF ITS OWN TIME (runLate, in registry.js): "One that is OUT OF ITS OWN TIME is on its way still, and is waited for here
// until its work ends: it is there all the same then (startReady), readyNow() counts it, and the next count of the sheets has
// it on them. So somebody has to be told, or the sheets shown are not the ones a print counts."
test('runLate: one that is out of its own time ends the wait as well, though nothing came of it, once the rest had their chance; it is on its way still, and the next wait is told when its work has ended', async () => {
	const { contextFor, win } = fakeView();
	const gates = { slow: deferred(), slower: deferred() };
	const slow = { id: 'slow', order: 1, ready: () => gates.slow.promise, apply() {} };
	const slower = { id: 'slower', order: 2, ready: () => gates.slower.promise, apply() {} };
	const idle = () => contextFor({}, { idle: true });
	const pass = timed(win);
	runReady(idle(), listsOf({ furniture: [slow] }));
	await pass(5000);
	runReady(idle(), listsOf({ furniture: [slow, slower] }));
	let answers = 0;
	runLate(idle()).then(() => { answers += 1; });
	await pass(READY_LIMIT_MS - 5000);
	assert.equal(answers, 0, 'the one that began later has its chance');
	await pass(EARLY_LIMIT_MS);
	assert.deepEqual([answers, readyNow(idle())], [1, 0]);
	let more = 0;
	runLate(idle()).then(() => { more += 1; });
	await pass(500);
	assert.equal(more, 0);
	gates.slow.resolve();
	await pass(EARLY_LIMIT_MS - 1);
	assert.deepEqual([more, readyNow(idle())], [0, 1], 'it is there, and the other has its chance to come with it');
	await pass(1);
	assert.equal(more, 1, 'told of it');
	let last = 0;
	runLate(idle()).then(() => { last += 1; });
	await pass(0);
	assert.equal(last, 0);
	gates.slower.resolve();
	await pass(0);
	assert.deepEqual([last, readyNow(idle()), runLate(idle())], [1, 2, null]);
	assert.deepEqual(pass.ticking(), []);
});

test('runLate: past its own time a ready() is waited for until its work ends, however long that takes and by no timer; within its time one that a choice asks for by name is left to runAsked, which lets it go then', async () => {
	// ("What a choice asks for by name is left out while it is within its time (runAsked has that wait), and waited for here
	//  once it is past it, where runAsked has let it go.")
	for (const named of [false, true]) for (const comes of [true, false]) {
		const { contextFor, win, text } = fakeView();
		const gate = deferred();
		const heavy = { id: 'heavy', order: 1, find: () => [text], ...(named ? { asked: () => true } : {}), ready: () => gate.promise, apply() {} };
		const lists = listsOf({ forms: [heavy] });
		const idle = () => contextFor({}, { idle: true });
		const pass = timed(win);
		const name = `${named ? 'by its name' : 'unnamed'}, ${comes ? 'comes' : 'fails'}`;
		runReady(idle(), lists);
		await pass(READY_LIMIT_MS - 1);
		assert.deepEqual([runLate(idle()) !== null, runAsked(idle(), lists) !== null], [!named, named], `${name}: whose wait it is within its time`);
		await pass(1);
		assert.equal(runAsked(idle(), lists), null, name);
		const wait = runLate(idle());
		assert.equal(typeof wait.then, 'function', `${name}: out of its time`);
		const told = watched(wait);
		await pass(3_600_000);
		assert.deepEqual([await told(), pass.ticking()], [false, []], name);
		if (comes) gate.resolve();
		else gate.reject(new Error('no answer after all'));
		assert.equal(await told(), true, `${name}: told in the same go`);
		assert.deepEqual([readyNow(idle()), runLate(idle()), pass.ticking()], [comes ? 1 : 0, null, []], name);
	}
});

test('runLate: one whose time runs out while it is waited for has the rest\'s time to come after all: told as it comes, else at the end of that', async () => {
	for (const after of [0, 700, null]) {
		const { contextFor, win } = fakeView();
		const gate = deferred();
		const lists = listsOf({ furniture: [{ id: 'slow', order: 1, ready: () => gate.promise, apply() {} }] });
		const idle = () => contextFor({}, { idle: true });
		const pass = timed(win);
		runReady(idle(), lists);
		const told = watched(runLate(idle()));
		await pass(READY_LIMIT_MS);
		assert.equal(await told(), false, String(after));
		if (after !== null) {
			await pass(after);
			gate.resolve();
			assert.equal(await told(), true, `there after ${after} ms`);
			assert.equal(readyNow(idle()), 1);
		} else {
			await pass(EARLY_LIMIT_MS - 1);
			assert.equal(await told(), false);
			await pass(1);
			assert.deepEqual([await told(), readyNow(idle())], [true, 0]);
		}
		assert.deepEqual(pass.ticking(), []);
	}
});

test('runLate: one that never ends keeps a wait open and leaves no timer behind, and keeps the others back no longer than EARLY_LIMIT_MS', async () => {
	// ("asks again for the rest: one that never ends keeps the others back no longer than that limit")
	const { contextFor, win } = fakeView();
	const gate = deferred();
	const never = { id: 'never', order: 1, ready: () => new Promise(() => {}), apply() {} };
	const other = { id: 'other', order: 2, ready: () => gate.promise, apply() {} };
	const idle = () => contextFor({}, { idle: true });
	const pass = timed(win);
	runReady(idle(), listsOf({ furniture: [never] }));
	await pass(READY_LIMIT_MS);
	runReady(idle(), listsOf({ furniture: [never, other] }));
	const told = watched(runLate(idle()));
	await pass(400);
	gate.resolve();
	await pass(EARLY_LIMIT_MS - 1);
	assert.equal(await told(), false);
	await pass(1);
	assert.deepEqual([await told(), readyNow(idle())], [true, 1]);
	const open = watched(runLate(idle()));
	await pass(3_600_000);
	assert.deepEqual([await open(), pass.ticking()], [false, []]);
});

// WHAT AN ELEMENT SAYS A MOMENT LATER (the header of registry.js): "Such a form has settled(element, ctx): a promise kept
// with something true once the element says what it will, with nothing where it never did, and kept at once where nothing is
// on its way. Its record stands beside the one of the form's ready(), under a name of its own (`<id>:settled`), and is
// nobody's choice".
/** A form that has settled(), over some elements; `begun` says what was begun, `says` holds each element's gate. */
function settling(elements, more = {}) {
	const begun = [];
	const says = new Map();
	return {
		begun,
		says,
		form: {
			id: 'card',
			order: 1,
			find: () => elements,
			settled(element) {
				begun.push(`settled ${elements.indexOf(element)}`);
				const gate = deferred();
				says.set(element, gate);
				return gate.promise;
			},
			apply() {},
			...more,
		},
	};
}

test('settled(): begun beside ready(), once per element and page view, under a record of its own; another choice begins it no second time, and a page dressed before it has come misses nothing', async () => {
	const { contextFor, log, tables } = fakeView();
	const { begun, says, form } = settling(tables.slice(0, 2), {
		readyKey: (ctx) => ctx.options.tone,
		ready(element, ctx) { begun.push(`ready ${tables.indexOf(element)} ${ctx.options.tone}`); },
	});
	const lists = listsOf({ forms: [form] });
	const idle = (tone) => contextFor({ tone }, { idle: true });
	const first = runReady(idle('light'), lists);
	assert.deepEqual([...begun].sort(), ['ready 0 light', 'ready 1 light', 'settled 0', 'settled 1']);
	const second = runReady(idle('dark'), lists);
	assert.deepEqual(begun.slice(4), ['ready 0 dark', 'ready 1 dark'], 'what ready() depends on is nothing to it');
	assert.equal(await keptBy(first), false, 'waited for with the rest');
	const ctx = contextFor({ tone: 'dark' });
	runApply(ctx, lists);
	assert.deepEqual(ctx.facts.forms.card, { found: 2, applied: 2, failed: 0, notReady: 0 }, 'the form is applied with what the element says by then');
	assert.deepEqual(issuesOf(log), []);
	assert.equal(readyNow(idle('dark')), 4);
	for (const gate of says.values()) gate.resolve(true);
	assert.deepEqual(await first, { started: 4, ready: 4, failed: 0, late: 0 });
	assert.deepEqual(await second, { started: 2, ready: 6, failed: 0, late: 0 });
	assert.equal(readyNow(idle('light')), 6, 'more is there than the pieces had');
	assert.equal((await runReady(idle('dark'), lists)).started, 0);
	assert.equal(begun.length, 6);
});

test('settled() kept with nothing counts as failed, without a word in the log: nothing is there to dress the page again for, and it is not looked for again; one that throws or breaks is logged', async () => {
	// ("One that ends with nothing counts as failed, without a word: nothing is there that the page could show, so nothing is
	//  dressed or counted again for it, and it is not looked for again in the page view.")
	for (const nothing of [false, undefined, null, 0, '']) {
		const { contextFor, log, text } = fakeView();
		let asked = 0;
		const lists = listsOf({ forms: [settling([text], { settled() { asked += 1; return nothing; } }).form] });
		const idle = () => contextFor({}, { idle: true });
		assert.deepEqual(await runReady(idle(), lists), { started: 1, ready: 0, failed: 1, late: 0 }, String(nothing));
		assert.deepEqual([issuesOf(log), readyNow(idle())], [[], 0], String(nothing));
		assert.deepEqual([runEarly(idle(), lists), runLate(idle())], [null, null]);
		assert.deepEqual([(await runReady(idle(), lists)).started, asked], [0, 1]);
	}
	for (const something of [true, 1, 'open', {}]) {
		const { contextFor, text } = fakeView();
		const lists = listsOf({ forms: [settling([text], { settled: async () => something }).form] });
		assert.deepEqual(await runReady(contextFor({}, { idle: true }), lists), { started: 1, ready: 1, failed: 0, late: 0 }, String(something));
	}
	const { contextFor, log, text } = fakeView();
	const throws = settling([text], { id: 'throws', settled() { throw new Error('cannot look'); } }).form;
	const breaks = settling([text], { id: 'breaks', order: 2, settled: () => Promise.reject(new Error('went away')) }).form;
	assert.deepEqual(await runReady(contextFor({}, { idle: true }), listsOf({ forms: [throws, breaks] })), { started: 2, ready: 0, failed: 2, late: 0 });
	assert.deepEqual(issuesOf(log).map(([, severity, { message }]) => [severity, message]), [['error', 'cannot look'], ['error', 'went away']]);
});

test('settled() is nobody\'s choice: runEarly waits for it and runLate tells of it where the choices ask for none of the form\'s ready(), and where they do; runAsked waits for the ready() alone', async () => {
	// ("So it is waited for before the edition is put on, and told when it comes later, as a ready() without asked() is")
	for (const docs of ['card', 'pages']) {
		const { contextFor, win, text } = fakeView();
		const pages = deferred();
		const { begun, says, form } = settling([text], { asked: (ctx) => ctx.options.docs === 'pages', ready: () => { begun.push('ready'); return pages.promise; } });
		const lists = listsOf({ forms: [form] });
		const idle = () => contextFor({ docs }, { idle: true });
		const pass = timed(win);
		const early = runEarly(idle(), lists);
		assert.deepEqual([...begun].sort(), docs === 'card' ? ['settled 0'] : ['ready', 'settled 0'], docs);
		assert.equal(typeof early.then, 'function', docs);
		assert.equal(runAsked(idle(), lists) === null, docs === 'card', docs);
		await pass(EARLY_LIMIT_MS - 1);
		assert.equal(await watched(early)(), false, docs);
		await pass(1);
		assert.deepEqual(await early, { awaited: 1, left: 1 }, `${docs}: it is the one that is waited for`);
		assert.equal(runEarly(idle(), lists), null, `${docs}: and no second time`);
		const later = watched(runLate(idle()));
		assert.equal(await later(), false, docs);
		says.get(text).resolve(true);
		assert.equal(await later(), true, `${docs}: told as it comes`);
		assert.deepEqual([readyNow(idle()), runLate(idle())], [1, null], docs);
		pages.resolve();
	}
	// (kept in time: one wait, and nothing left of it)
	const { contextFor, win, text } = fakeView();
	const { says, form } = settling([text]);
	const pass = timed(win);
	const early = runEarly(contextFor({}, { idle: true }), listsOf({ forms: [form] }));
	await pass(200);
	says.get(text).resolve(true);
	assert.deepEqual(await early, { awaited: 1, left: 0 });
	assert.deepEqual(pass.ticking(), []);
});

test('a form with settled() and no ready() is asked for it; one with neither is not even looked for before it is applied; a site that switched the form off is not asked', async () => {
	const { contextFor, log, text } = fakeView();
	const looked = [];
	const only = settling([text], { id: 'only', find: () => { looked.push('only'); return [text]; }, settled: async () => true }).form;
	const neither = { id: 'neither', order: 2, find: () => { looked.push('neither'); return [text]; }, apply() {} };
	const off = { ...only, id: 'off', order: 3, find: () => { looked.push('off'); return [text]; } };
	const lists = listsOf({ forms: [only, neither, off] });
	const idle = contextFor({}, { idle: true });
	idle.config = { ...idle.config, forms: { off: false } };
	assert.deepEqual(await runReady(idle, lists), { started: 1, ready: 1, failed: 0, late: 0 });
	assert.deepEqual(looked, ['only']);
	const ctx = contextFor();
	runApply(ctx, listsOf({ forms: [only, neither] }));
	assert.deepEqual(ctx.facts.forms.only, { found: 1, applied: 1, failed: 0, notReady: 0 });
	assert.deepEqual(issuesOf(log), []);
});

test('runEarly, runLate: what a choice asks for by name is left to runAsked, and a piece the site switched off is asked nothing', async () => {
	const { contextFor, win, text } = fakeView();
	const pages = deferred();
	const mark = deferred();
	const begun = [];
	const heavy = { id: 'heavy', order: 1, find: () => [text], asked: (ctx) => ctx.options.docs === 'pages', ready: () => { begun.push('heavy'); return pages.promise; }, apply() {} };
	const brand = { id: 'brand', order: 1, ready: () => { begun.push('brand'); return mark.promise; }, apply() {} };
	const lists = listsOf({ forms: [heavy], furniture: [brand] });
	const idle = (docs, forms = {}) => { const ctx = contextFor({ docs }, { idle: true }); ctx.config = { ...ctx.config, forms }; return ctx; };

	assert.equal(runEarly(idle('pages', { heavy: false, brand: false }), lists), null, 'switched off: neither begun nor waited for');
	assert.deepEqual(begun, []);
	const wait = runEarly(idle('pages'), lists);
	assert.deepEqual(begun, ['heavy', 'brand'], 'both are begun, as ready() begins them');
	mark.resolve();
	assert.deepEqual(await wait, { awaited: 1, left: 0 }, 'the wait is for the mark alone: the pages have the long wait of their own once the edition is on');
	assert.deepEqual(dueTimers(win).filter((ms) => ms === EARLY_LIMIT_MS), []);
	assert.equal(runEarly(idle('pages'), lists), null, 'the pages on their way keep nobody from putting the edition on');
	assert.equal(runLate(idle('pages')), null, 'nor do they end a patient wait');
	const asked = runAsked(idle('pages'), lists);
	assert.equal(typeof asked.then, 'function', 'runAsked waits for them');
	assert.equal(await keptBy(asked), false);
	pages.resolve();
	assert.equal(await asked, undefined);
	assert.equal(readyNow(idle('pages')), 2);
});

test('runAsked: what failed is tried again for a choice made afresh, and not for one that stands', async () => {
	const { contextFor, log, text } = fakeView();
	const started = [];
	const lineIs = { up: false };
	const heavy = {
		id: 'heavy',
		order: 1,
		find: () => [text],
		asked: (ctx) => ctx.options.docs !== 'card',
		readyKey: (ctx) => ctx.options.docs,
		ready: async (element, ctx) => { started.push(ctx.options.docs); if (!lineIs.up) throw new Error('no line'); },
		apply() {},
	};
	const lists = listsOf({ forms: [heavy] });
	const idle = (options) => contextFor(options, { idle: true });
	const [card, first, dark, pages] = [{ docs: 'card' }, { docs: 'first' }, { docs: 'first', tone: 'dark' }, { docs: 'pages' }].map(idle);
	assert.deepEqual(await runReady(first, lists), { started: 1, ready: 0, failed: 1, late: 0 }, 'at idle');
	assert.equal((await runReady(first, lists)).started, 0, 'ready() starts what failed no second time');
	assert.equal(runAsked(first, lists, first), null, 'nor does the page dressed again with the same choices');
	assert.equal(runAsked(dark, lists, first), null, 'nor a choice of something else');
	await runAsked(first, lists);
	assert.deepEqual(started, ['first', 'first'], 'the edition put on afresh does');
	await runAsked(pages, lists, first);
	assert.equal(runAsked(card, lists, pages), null);
	lineIs.up = true;
	await runAsked(first, lists, card);
	assert.deepEqual(started, ['first', 'first', 'pages', 'first'], 'and so does the choice made again');
	assert.equal(runAsked(first, lists, card), null, 'once it is there it is there');
	const ctx = contextFor(first.options);
	runApply(ctx, lists);
	assert.equal(ctx.facts.forms.heavy.notReady, 0);
	assert.deepEqual(log.read().issues.filter(({ code }) => code === 'failed:heavy').map(({ count }) => count), [3], 'and each failure was said');
});
