/**
 * empty-sheets.test.mjs: no sheet of a print holds nothing. The one that did was made by a book's page mark whose
 * words stand beside the next line (../forms/page-marks.js): "Left as a box of no height between two blocks, it stood
 * on a sheet of its own wherever the block before it ended at the very foot of a sheet and the block after it opened
 * a new one". Held here: the stylesheet gives such a mark no box (css/print/_dropdowns-tabs.scss), and what the
 * detector says of a sheet that holds nothing whatever made it (../diagnostics/detectors.js > emptySheets). The
 * detector's first cases are in detectors.test.mjs.
 *
 * HOW TO CHANGE IT
 *   The limit is a number written out here on purpose: a test that reads LIMIT.emptyPx holds whatever it says. A new
 *   thing that can stand on a sheet and draw nothing: a case in the test of what is told of such a sheet. That the
 *   browser opens no sheet for a mark without a box is for a real page.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { afterCount, emptySheets } from '../diagnostics/detectors.js';
import pageMarks from '../forms/page-marks.js';
import { MADE } from '../page.js';
import { runApply } from '../registry.js';
import { assertSame, h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { formsView, listsOf } from './formsPage.mjs';
import { PARTIALS, rulesOf, said, weight } from './printCss.mjs';

// ---------------------------------------------------------------- what is told of a sheet that holds nothing

/** The page's text area in px, as on Letter. */
const AREA = Object.freeze({ w: 663, h: 879 });

/**
 * A measure of a fake page: `sheets` lists for each sheet the blocks that stand on it, each an id with `why` it opens
 * a sheet ('#two forced'), or nothing for a sheet no block stands on; `used` gives the px that sheets hold, by number,
 * where they are not full. Returns { view, ctx, measured, el(id), named }: `named` lists the elements nameOf was asked to name.
 */
function page(sheets, used = {}) {
	const view = fakeView();
	const { doc, text } = view;
	for (const child of Array.from(text.childNodes)) text.removeChild(child);
	const blocks = [];
	const perSheet = sheets.map((ids, k) => {
		const from = blocks.length;
		for (const said of ids) {
			const [id, why = 'flow'] = said.slice(1).split(' ');
			const el = text.appendChild(h(doc, 'p', { id }, id));
			blocks.push({ el, i: blocks.length, tag: 'p', sheet: k + 1, x: 0, y: 0, w: 600, h: 40, spans: 1, why });
		}
		const px = used[k + 1] !== undefined ? used[k + 1] : ids.length ? AREA.h : 0;
		return { n: k + 1, used: px, free: AREA.h - px, first: ids.length ? from : null, last: ids.length ? blocks.length - 1 : null, landscape: false };
	});
	const named = [];
	const nameOf = (el) => {
		named.push(el);
		return `#${el.getAttribute('id')}`;
	};
	const measured = { exact: true, paper: 'letter', textArea: AREA, sheets: sheets.length, blocks, headings: new Map(), perSheet, rounds: 2, converged: true, holes: { before: 0, closed: [], left: [] }, ms: 5 };
	return { view, ctx: view.contextFor(), measured, nameOf, named, el: (id) => doc.getElementById(id) };
}

/** What is told of each empty sheet: its number, the block before, the block after and why that one opens a sheet. */
const told = (measured, nameOf) => emptySheets(measured, nameOf).map(({ data }) => [data.sheet, data.after, data.el, data.why]);

test('a sheet that holds no more than half a px is told, one that holds more is not', () => {
	// ("A sheet that holds no more than this many px holds nothing.")
	for (const [px, empty] of [[0, true], [0.4, true], [0.5, true], [0.6, false], [2, false], [20, false], [49, false], [879, false]]) {
		const { measured, nameOf } = page([['#one'], ['#two'], ['#three']], { 2: px });
		assert.equal(emptySheets(measured, nameOf).length === 1, empty, `${px} px`);
	}
});

test('the first sheet is told like any other, with nothing before it; the last never is, nor the only one', () => {
	const opening = page([[], ['#one forced'], ['#two']]);
	assert.deepEqual(told(opening.measured, opening.nameOf), [[1, null, '#one', 'forced']]);
	const closing = page([['#one'], ['#two'], []]);
	assert.deepEqual(told(closing.measured, closing.nameOf), [], 'the last');
	const alone = page([[]]);
	assert.deepEqual(told(alone.measured, alone.nameOf), [], 'the only one');
});

test('a sheet that holds only a page mark which gave its words away is told: what ends the sheet before it, what opens the next, and why that one opens it', () => {
	const { measured, nameOf, named, el } = page([['#text'], ['#mark'], ['#section forced', '#more']], { 2: 0 });
	assert.deepEqual(told(measured, nameOf), [[2, '#text', '#section', 'forced']], 'the mark itself is nothing to look for');
	assert.equal(named.length, 2, 'nobody else is asked for a name');
	assertSame(named[0], el('text'));
	assertSame(named[1], el('section'));
});

test('two such sheets in a row are told one by one, with a block only where there is one beside them', () => {
	const { measured, nameOf } = page([['#one'], [], [], ['#two']]);
	assert.deepEqual(told(measured, nameOf), [[2, '#one', null, null], [3, null, '#two', 'flow']]);
	delete measured.blocks[1].why;
	assert.deepEqual(told(measured, nameOf)[1], [3, null, '#two', 'flow'], 'a block that does not say why it opens a sheet does so in the flow');
});

test('what the engine made itself is not named as what ends the sheet before: the block of the page above it is', () => {
	const { measured, nameOf, el } = page([['#one', '#spacer'], [], ['#two']]);
	el('spacer').setAttribute(MADE, '');
	assert.deepEqual(told(measured, nameOf), [[2, '#one', '#two', 'flow']]);
});

test('of a page without such a sheet nothing is told and nobody is asked for a name; nor of a measure that could not be made', () => {
	const { measured, nameOf, named } = page([['#one'], ['#two', '#three'], ['#four']], { 3: 12 });
	assert.deepEqual([emptySheets(measured, nameOf), named], [[], []]);
	for (const nothing of [null, undefined, {}, { blocks: [] }, { perSheet: [{ n: 1, used: 0 }, { n: 2, used: 0 }] }, { blocks: [], perSheet: [] }]) assert.deepEqual(emptySheets(nothing, nameOf), []);
	assert.deepEqual(emptySheets(page([['#one'], [], ['#two']]).measured, null).map(({ data }) => [data.sheet, data.after, data.el]), [[2, null, null]], 'and with nobody to name them the sheet is told all the same');
});

test('after a count the log has it as a warning, once for each count', () => {
	const { view, ctx, measured } = page([['#one'], [], ['#two forced']]);
	const issues = () => view.log.read().issues.filter(({ code }) => code === 'empty-sheet').map(({ severity, data, count }) => [severity, data.sheet, data.after, data.el, data.why, count]);
	afterCount(ctx, measured);
	assert.deepEqual(issues(), [['warn', 2, '#one', '#two', 'forced', 1]]);
	afterCount(ctx, measured);
	assert.deepEqual(issues(), [['warn', 2, '#one', '#two', 'forced', 2]]);
	const whole = page([['#one'], ['#two forced']]);
	afterCount(whole.ctx, whole.measured);
	assert.deepEqual(whole.view.log.read().issues.filter(({ code }) => code === 'empty-sheet'), []);
});

// ---------------------------------------------------------------- the mark that made one

/** The rules of the print stylesheet that speak of page marks, of all its partials, but those of what is drawn before or after one. */
const MARK_RULES = PARTIALS.flatMap((name) => rulesOf(name)).filter((rule) => /\.page-mark/.test(rule.selector) && !/::/.test(rule.selector));

/** What those rules make of an element's display: the value of the rule that wins, both where two weigh the same, null where none speaks. */
function displayOf(element) {
	let best = null;
	for (const rule of MARK_RULES) {
		const display = said(rule, 'display');
		if (!display || !element.matches(rule.selector)) continue;
		const rank = (display.insists ? 1e6 : 0) + weight(rule.selector);
		if (!best || rank > best.rank) best = { value: display.value, rank };
		else if (rank === best.rank && best.value !== display.value) best.value = `${best.value} or ${display.value}`;
	}
	return best && best.value;
}

test('on paper a mark that gave its words to the next line has no box; one that keeps them has, and on screen none of these rules speaks', () => {
	// ("Out of the flow (position: absolute) or as a float of no size it opened that sheet just the same; only no box does not.")
	const markOf = (doc, n) => h(doc, 'span', { class: 'page-mark', id: `p-${n}` }, h(doc, 'span', { class: 'page-mark__box' }, h(doc, 'span', { class: 'page-mark__label' }, `p. ${n}`)));
	const view = formsView({
		build: (doc) => [
			h(doc, 'p', {}, 'Before.'), markOf(doc, 1), h(doc, 'p', { id: 'line' }, 'The line it marks.'),
			h(doc, 'p', {}, 'Words, ', markOf(doc, 2), 'and more words.'),
			markOf(doc, 3), h(doc, 'pre', {}, 'a listing has no line for it'),
		],
	});
	const { doc } = view;
	const mark = (n) => doc.getElementById(`p-${n}`);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(pageMarks));
	assert.equal(doc.getElementById('line').getAttribute('data-pe-margin'), 'p. 1');
	doc.documentElement.setAttribute('data-pe', 'on');
	assert.deepEqual([1, 2, 3].map((n) => displayOf(mark(n))), ['none', 'inline', 'inline']);
	doc.documentElement.removeAttribute('data-pe');
	assert.deepEqual([1, 2, 3].map((n) => displayOf(mark(n))), [null, null, null]);
	doc.documentElement.setAttribute('data-pe', 'on');
	ctx.ledger.restore();
	assert.equal(displayOf(mark(1)), 'inline', 'and with the form taken back it is a mark like the others');
});
