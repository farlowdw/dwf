/**
 * v2-edge.test.mjs: the edge before a page's last sheet (../measure/holes.js > edgeHolds). The two repairs of a
 * thin last sheet (breaks.js > tightenEnd, lastsheet.js > lastSheet) ask it before they try anything: where the
 * last sheet stands behind a break the page asks for, or beside a landscape sheet, nothing can come back over the
 * edge and the two layouts of a try are spared. Asked here: does it say so of every such edge, does it say so of
 * no other, and is the last edge all that a try can move?
 * Run with `node --test shared/lib/print/__tests__/v2-edge.test.mjs`.
 *
 * HOW IT WORKS
 *   spacedPage() is a page of t5-sheets.mjs whose spaces are the stylesheet's own tokens, so a settle that makes them
 *   smaller (lastsheet.js) moves what stands under them. settled(page) settles it and says how many sheets it takes,
 *   what the step 'last-sheet' said and why each measure was asked. What such a page takes with its spaces at 85%
 *   from the start says what a try would have found: atLeast(make).
 *   edge(build) lays a page of two sheets by hand (t6-sheets.mjs) and asks edgeHolds() of its second.
 *
 * HOW TO CHANGE IT
 *   Another way a site can open a sheet: a row of OPENED (the edge holds) or of FREE (it does not); each row was
 *   read off a printed page first, never off the rule. A new limit of
 *   lastsheet.js moves the pages of the first part: print settled(page) and set the number of its texts anew.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeHolds } from '../measure/holes.js';
import { BODY, UNIT } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { MADE } from '../page.js';
import { h } from './fakeDom.mjs';
import { amount, tokensOf } from './t3-paper.mjs';
import { sheets } from './t5-sheets.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

// ---------------------------------------------------------------- what a try can move

/** A page of sheets `high` px tall whose spaces are the stylesheet's tokens, times what is written on <html>. */
function spacedPage({ high = 1000 } = {}) {
	const page = sheets({ high });
	const root = page.doc.documentElement;
	const tokens = tokensOf();
	page.looks.set(root, { vars: Object.fromEntries(tokens) });
	const token = (name) => amount(root.style.getPropertyValue(name) || tokens.get(name));
	const spaced = (look, above, below) => Object.defineProperties({ ...look }, {
		above: { enumerable: true, get: () => (above ? token(above) : 0) },
		below: { enumerable: true, get: () => (below ? token(below) : 0) },
	});
	// (The settle reads the page's tokens and a few styles outside a measure too, as a browser lets it.)
	let within = false;
	const styleOf = page.win.getComputedStyle;
	page.win.getComputedStyle = (el) => (within ? styleOf(el) : page.read(() => styleOf(el)));
	const measure = (ctx, { read } = {}) => page.read((api) => {
		within = true;
		try {
			const perSheet = Array.from({ length: api.sheets }, (_, k) => ({ n: k + 1, used: 0, free: 0, landscape: false }));
			return { exact: true, paper: 'letter', textArea: { w: api.W, h: api.H }, sheets: api.sheets, blocks: [], perSheet, headings: new Map(), shrink: 1, ms: 0, answer: read ? read(api) : undefined };
		} finally {
			within = false;
		}
	});
	return {
		page,
		root,
		measure,
		/** A text of two lines, kept whole as the edition keeps them (measure/keeps.js). */
		words: (lines = 2) => page.box('p', lines < 4 ? { [MARKS.solid]: '' } : {}, spaced({ lines }, null, '--pe-gap'), 'Words.'),
		/** A main section's heading; `before: 'page'` as the option "each section on a new sheet" has it (css/print/_headings.scss). */
		heading: (id, look = {}) => page.box('h2', { id }, spaced({ lines: 1, after: 'avoid', ...look }, null, '--pe-h2-below'), 'A part'),
		colophon: () => page.box('div', { class: 'pe-colophon', [MADE]: '' }, { lines: 1, before: 'avoid', above: 20 * (4 / 3) }, 'Printed.'),
	};
}

/** Settles a page: { sheets, step (what 'last-sheet' said, or null), whys }. */
function settled(p) {
	const result = settle(p.page.ctx, { measure: p.measure });
	const { steps, issues } = p.page.ctx.log.read();
	assert.deepEqual(issues, []);
	const step = steps.filter((one) => one.name === 'last-sheet').at(-1);
	return { sheets: result.sheets, step: step ? step.data : null, whys: steps.filter((one) => one.name.startsWith('measure#')).map((one) => one.data.why) };
}

/** The sheets of the page make() gives with every space at 85% from the start, and the type as it is: what a try finds at the least. */
function atLeast(make) {
	const p = make();
	for (const name of ['--pe-gap', '--pe-h2-below']) p.root.style.setProperty(name, `calc(${tokensOf().get(name)} * 0.85)`);
	return p.page.count();
}

/** Two sections, each on a sheet of its own: the first of `count` texts of two lines, the last one short. */
function sections(count) {
	const p = spacedPage();
	p.page.write(p.heading('one', { before: 'page' }), ...Array.from({ length: count }, () => p.words()), p.heading('two', { before: 'page' }), p.words(), p.colophon());
	return p;
}

test('(the ground) nineteen texts of two lines run over the first section\'s sheet by one of them, and with the spaces at 85% they stand on it', () => {
	assert.deepEqual([18, 19, 20].map((count) => sections(count).page.count()), [2, 3, 3]);
	assert.deepEqual([18, 19, 20].map((count) => atLeast(() => sections(count))), [2, 2, 3]);
});

test('each section on a new sheet: a section that runs two lines over its sheet is brought back by the page\'s spaces, however the last one opens', () => {
	// (lastsheet.js: "A page that ends a few lines into a new sheet prints a sheet of paper for those lines." The try
	// weighs the whole page's count, so it saved the sheet of any section's end, whatever opened the last sheet.)
	const { sheets: count, step } = settled(sections(19));
	assert.equal(count, 2, JSON.stringify(step));
});

test('the same with one break of the author\'s own before the last part', () => {
	const p = spacedPage();
	const last = p.words();
	p.page.looks.get(last).before = 'page';
	p.page.write(p.heading('one'), ...Array.from({ length: 19 }, () => p.words()), last, p.colophon());
	assert.equal(p.page.count(), 3);
	assert.equal(settled(p).sheets, 2);
});

test('behind a break the page asks for one look says that nothing comes back, and no layout is spent on a try', () => {
	const { sheets: count, step, whys } = settled(sections(6));
	assert.equal(count, 2);
	assert.deepEqual([step.saved, step.why], [false, 'a break the page asks for opens it']);
	assert.deepEqual([whys.filter((why) => why === 'tighten').length, whys.filter((why) => why === 'last').length], [2, 1], whys.join(' '));
});

// ---------------------------------------------------------------- which edges hold

/**
 * A page of two sheets by hand (`sheets` where it takes more): `build({ doc, css, block })` gives the blocks after
 * the first text, each placed. Answers what edgeHolds() says of the last sheet.
 */
function edge(build, sheets = 2) {
	const view = laidView();
	const { doc, text, css } = view;
	text.textContent = '';
	const block = (tag, rects, values = null, ...inside) => {
		const el = place(h(doc, tag, {}, ...inside), ...rects);
		return values ? css(el, values) : el;
	};
	const first = block('p', [on(0, 0, 300)]);
	for (const el of [first, ...build({ doc, css, block })]) text.appendChild(el);
	return edgeHolds(view.contextFor({}), sheetsApi({ sheets }), sheets - 1);
}

/** The second sheet stands behind a break that is asked for, as Chrome takes it: what is said today is true. */
const OPENED = {
	'a break before the block that opens it': ({ block }) => [block('p', [on(1, 0, 40)], { breakBefore: 'page' })],
	'a break after the block before it': ({ block }) => [block('p', [on(0, 312, 352)], { breakAfter: 'page' }), block('p', [on(1, 0, 40)])],
	'every other word for it': ({ block }) => [block('p', [on(1, 0, 40)], { breakBefore: 'recto' })],
	'a break before the first thing in the box that opens it, two boxes deep': ({ block }) => [block('section', [on(1, 0, 60)], null, block('div', [on(1, 0, 60)], null, block('h2', [on(1, 0, 30)], { breakBefore: 'page' }), block('p', [on(1, 40, 60)])))],
	'a break inside a box that runs over the edge': ({ block }) => [block('div', [on(0, 312, SHEET), on(1, 0, 60)], null, block('p', [on(0, 312, 352)]), block('p', [on(1, 0, 60)], { breakBefore: 'page' }))],
	'a break after the block before it, with a block that is not printed between them': ({ block }) => [block('p', [on(0, 312, 352)], { breakAfter: 'page' }), block('aside', []), block('p', [on(1, 0, 40)])],
	'a landscape sheet before it': ({ doc, block }) => {
		const unit = place(h(doc, 'div', { class: UNIT, [MADE]: '' }, place(h(doc, 'div', { class: BODY, [MADE]: '' }), on(0, 0, 639))), on(0, 0, 639));
		return [unit, block('p', [on(1, 0, 40)])];
	},
	'a landscape sheet that is the last': ({ doc }) => [place(h(doc, 'div', { class: UNIT, [MADE]: '' }, place(h(doc, 'div', { class: BODY, [MADE]: '' }), on(1, 0, 639))), on(1, 0, 639))],
};

test('the edge holds behind a break that is asked for, however it is written, and beside a landscape sheet', () => {
	assert.deepEqual(Object.entries(OPENED).filter(([, build]) => !edge(build)).map(([name]) => name), []);
});

/** The second sheet is opened by the text's own flow: a try may bring it back. */
const FREE = {
	'a text that went over': ({ block }) => [block('p', [on(0, 312, 860)]), block('p', [on(1, 0, 40)])],
	'a text cut by the edge': ({ block }) => [block('p', [on(0, 312, SHEET), on(1, 0, 40)])],
	'a block held to the one before it': ({ block }) => [block('p', [on(0, 312, 860)], { breakAfter: 'avoid' }), block('p', [on(1, 0, 40)], { breakBefore: 'avoid' })],
	'a break that is asked for further back on the sheet before': ({ block }) => [block('p', [on(0, 312, 400)], { breakBefore: 'page' }), block('p', [on(0, 412, 860)]), block('p', [on(1, 0, 40)])],
	'a break asked by what is not printed': ({ block }) => [block('p', [on(0, 312, 860)]), block('div', [], { breakBefore: 'page', breakAfter: 'page', display: 'none' }), block('p', [on(1, 0, 40)])],
	'a break asked by a box set by position, which the flow does not see': ({ block }) => [block('p', [on(0, 312, 860)]), block('div', [on(0, 860, 880)], { breakAfter: 'page', position: 'absolute' }), block('p', [on(1, 0, 40)])],
};

test('it does not hold where the text ran over by itself, whatever is asked elsewhere', () => {
	assert.deepEqual(Object.entries(FREE).filter(([, build]) => edge(build)).map(([name]) => name), []);
});

test('it does not hold behind a break inside a box that is never broken: the break does nothing there, and the box went over by itself', () => {
	// (By print: a heading that asks for a new sheet, in a box set as inline-block, stands on the sheet its box
	// stands on. Such a box is never broken, so it can only move whole.)
	const inside = (display) => edge(({ block }) => [block('p', [on(0, 312, 860)]), block('div', [on(1, 0, 60)], { display }, block('h2', [on(1, 0, 30)], { breakBefore: 'page' }))]);
	assert.deepEqual(['inline-block', 'inline-flex', 'inline-grid'].map(inside), [false, false, false]);
});

test('it does not hold behind a break asked further back, with a linked picture between that filled the sheet', () => {
	const link = ({ block }) => block('a', [on(1, 0, 790)], { display: 'block' }, block('img', [on(1, 0, 790)]));
	assert.equal(edge((page) => [page.block('p', [on(0, 312, 352)], { breakAfter: 'page' }), link(page), page.block('p', [on(2, 0, 20)])], 3), false);
	// (the same where the sheet before the picture is a landscape one: the unit asks for a break after it)
	assert.equal(edge((page) => {
		const unit = page.css(place(h(page.doc, 'div', { class: UNIT, [MADE]: '' }, place(h(page.doc, 'div', { class: BODY, [MADE]: '' }), on(0, 0, 639))), on(0, 0, 639)), { breakBefore: 'page', breakAfter: 'page' });
		return [unit, link(page), page.block('p', [on(2, 0, 20)])];
	}, 3), false);
});

test('the edge holds behind a break asked after the last block in the box before it', () => {
	assert.equal(edge(({ block }) => [block('div', [on(0, 312, 400)], null, block('p', [on(0, 312, 340)]), block('p', [on(0, 352, 400)], { breakAfter: 'page' })), block('p', [on(1, 0, 40)])]), true);
});

test('the edge holds behind an empty element that asks for the break, the way a page break is written in a text', () => {
	const asks = [{ breakAfter: 'page' }, { breakBefore: 'page' }].map((values) => edge(({ block }) => {
		const cut = block('div', [values.breakBefore ? on(1, 0, 0) : on(0, 312, 312)], values);
		cut.setAttribute(MARKS.empty, '');
		return [cut, block('p', [on(1, 0, 40)])];
	}));
	assert.deepEqual(asks, [true, true]);
});
