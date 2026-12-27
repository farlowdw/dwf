/**
 * pager.test.mjs: the preview's engine side (../preview/pager.js) on a fake page whose layout is
 * made up here: the pure helpers (keys, swipes, sheet numbers, the paper and its margins, the fit
 * into the pane, the head and foot), then a pager over a fake measure: what open() shows, that a
 * turn only moves the transform, the ends, the head and foot with their numbers, the reader's place
 * kept over a change of options, the edition's ledger and the browser's print taking it down (one
 * ledger entry for each stay, however often the sheets are shown), down() and keep() for the
 * options step, a count that takes the layout away while the sheets are shown (the pager hears of
 * it through the measure's kept layout, has its own rules off before that goes, and shows the
 * sheets again by itself), a count that hands over its own layout (stand, wants and take: the page
 * is not laid out again), a print from the moment it begins until it is over (before(): what stood
 * and what is asked for meanwhile is owed, and shown once afterwards), where() and elementAt(),
 * the long column of a browser that cannot count, failures, and close() leaving the page exactly
 * as it was; the stack (every sheet one under the other, where the browser wraps columns into rows):
 * its rules, its fit, the sheet at the top of the pane with its text in the text area, the reader's
 * place where the pane shows no text of the page (the last sheets of a long one: the scroll, or the
 * sheet's number, and never an older place), and the paged mode whenever the stack does not match
 * the measure; the turn buttons; the wheel of the paged mode; the scale the page is drawn at, said beside every
 * transform for what is measured as it is drawn. Run with `npm run test:shared`, or on its own with
 * `node --test shared/lib/print/__tests__/pager.test.mjs` in a site.
 *
 * HOW TO CHANGE IT
 *   The fake layout is setUp()'s: each block sits in one column (`columns`), a text node in its
 *   block's column unless it has segments of its own (a segment with a `y` is a line of its own at
 *   that height of its column, 12 px tall), and the screen rect of anything follows the
 *   transform the pager wrote (moveOf reads it back). With `rows`, the fake lays the columns out
 *   as rows while the pager's mark says stack (the row gap read back from its rules), as Chrome
 *   does under column-wrap; `stack` says whether the browser has wrapped columns at all. keeping()
 *   adds the measure's kept layout to it, and a count that leaves its own up. A new behaviour of the
 *   pager gets a case here; what a real browser draws is proved in the lab, not here.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRINT_WAIT_MS } from '../faces.js';
import { createLedger } from '../ledger.js';
import { createLog } from '../log.js';
import { MADE } from '../page.js';
import {
	HEAD_MARK,
	MODES,
	PAGER_MARK,
	PARTS,
	SIZES,
	STACK_MARK,
	boxText,
	clampSheet,
	createPager,
	createWheelTurner,
	fitPaper,
	fitStack,
	headRuled,
	moveOfKey,
	moveOfSwipe,
	numberBySheet,
	paperOf,
	sheetBox,
	stackRules,
	turnOffered,
} from '../preview/pager.js';
import { assertSame, fakeWindow, h, pageText } from './fakeDom.mjs';

/** The measure's layout on Letter: the text area (W, H) and the step from one column to the next. */
const LAYOUT = Object.freeze({ W: 663, H: 879, pitch: 759, shrink: 1 });

/** Where the pane is on screen, and where the body's box starts before the transform. */
const HOST = Object.freeze({ left: 100, top: 40, width: 900, height: 760 });
const BODY = Object.freeze({ left: 8, top: 0 });

/** What a site's furniture would describe: the head is blank on the first sheet. */
const DESCRIBED = Object.freeze({
	topLeft: 'SITE',
	topCenter: '',
	topRight: 'A page',
	bottomLeft: 'site.test/docs/a-page',
	bottomCenter: '',
	bottomRight: '{n} / {N}',
	first: Object.freeze({ topLeft: '', topCenter: '', topRight: '' }),
});

function rect(left, top, width, height) {
	return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
}

/** The transform the pager wrote, read back from its style element: { tx, ty, s }. */
function moveOf(doc) {
	const style = doc.head.childNodes.find((node) => node.nodeType === 1 && node.hasAttribute(PAGER_MARK));
	const found = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(style ? style.textContent : '');
	return found ? { tx: Number(found[1]), ty: Number(found[2]), s: Number(found[3]) } : { tx: 0, ty: 0, s: 1 };
}

/**
 * What the pager's own rule for <body> says of its transform, read back from its style element: { transform, scale, said },
 * `scale` the one in the transform and `said` the one beside it (--pe-shown-scale); null for each that is not there.
 */
function ruleSays(doc) {
	const style = doc.head.childNodes.find((node) => node.nodeType === 1 && node.hasAttribute(PAGER_MARK));
	const [, rule = ''] = /\] body \{([^{}]*)\}/.exec(style ? style.textContent : '') || [];
	const [, transform = null, scale = null] = /[ ;]transform: ([^;]*scale\(([\d.]+)\)) !important;/.exec(rule) || [];
	const [, said = null] = / --pe-shown-scale: ([^;]*);/.exec(rule) || [];
	return { transform, scale, said };
}

/**
 * Gives the style elements made from now on a style sheet object, as a browser does: a rule in @media screen whose
 * declarations can be set. What is set is kept ({ name: [value, priority] }, the returned map), and written into the
 * element's text too, where moveOf() and ruleSays() read it (a browser leaves the text as it was).
 */
function withSheets(doc) {
	const set = new Map();
	const plain = doc.createElement.bind(doc);
	doc.createElement = (tag) => {
		const element = plain(tag);
		if (tag !== 'style') return element;
		const setProperty = (name, value, priority = '') => {
			set.set(name, [value, priority]);
			const declared = [...set].map(([one, [is, weight]]) => ` ${one}: ${is}${weight ? ` !${weight}` : ''};`).join('');
			const text = element.firstChild;
			text.nodeValue = text.nodeValue.replace(/(\] body \{ position: fixed !important; transform-origin: 0 0 !important;)[^{}]*\}/, `$1${declared} }`);
		};
		element.sheet = { cssRules: [{ cssRules: [{ style: { setProperty } }] }] };
		return element;
	};
	return set;
}

/**
 * A docs-like page with `count` blocks laid out over `sheets` columns by a fake measure, a pane to
 * draw in, a ledger, a log and the edition's handle. `layout.columns` maps a block (or a text node)
 * to its column, or a text node to segments [{ from, col }]; change it and `layout.sheets` to lay
 * the page out anew.
 */
function setUp({ sheets = 6, count = 12, exact = true, describe = () => DESCRIBED, measured = null, options = { paper: 'letter', pin: 'off' }, stack = null, rows = false, pieces = null } = {}) {
	const win = fakeWindow({ chromium: exact });
	const doc = win.document;
	const text = h(doc, 'div', { class: 'theme-doc-markdown markdown' });
	const article = h(doc, 'article', {}, text);
	doc.body.appendChild(h(doc, 'div', { id: '__docusaurus' }, h(doc, 'main', {}, article)));
	const host = h(doc, 'div', { class: 'pe-preview-pane' });
	doc.body.appendChild(h(doc, 'dialog', { class: 'pe-studio-stand-in' }, host));
	const blocks = [];
	for (let at = 0; at < count; at += 1) blocks.push(text.appendChild(h(doc, 'p', { id: `b${at}` }, `Words of block number ${at} here.`)));

	const layout = { up: false, sheets, columns: new Map(), measures: 0, unshows: 0 };
	blocks.forEach((block, at) => layout.columns.set(block, Math.floor((at * sheets) / count)));
	/** A block's place down its column: every other block is half a column down. */
	const yOf = (element) => (blocks.indexOf(element) % 2) * 420;
	/** With `rows`, the gap between two rows while the pager's mark says stack (read from its rules), else null: columns. */
	const rowGap = () => {
		if (!rows || doc.documentElement.getAttribute(PAGER_MARK) !== MODES.stack) return null;
		const style = doc.head.childNodes.find((node) => node.nodeType === 1 && node.hasAttribute(PAGER_MARK));
		const found = /row-gap: ([\d.]+)px/.exec(style ? style.textContent : '');
		return found ? Number(found[1]) : null;
	};
	const screen = (col, y, height) => {
		const m = moveOf(doc);
		const gap = rowGap();
		if (gap !== null) return rect(BODY.left + m.tx, BODY.top + m.ty + m.s * (col * (LAYOUT.H + gap) + y), m.s * 300, m.s * height);
		return rect(BODY.left + m.tx + m.s * col * LAYOUT.pitch, BODY.top + m.ty + m.s * y, m.s * 300, m.s * height);
	};
	const columnsOf = (node) => {
		const at = layout.columns.get(node);
		if (at === undefined) return [];
		return typeof at === 'number' ? [at] : at.map((segment) => segment.col);
	};
	for (const block of blocks) block.getClientRects = () => (layout.up ? columnsOf(block).map((col) => screen(col, yOf(block), 30)) : []);
	const whole = () => (layout.up ? Array.from({ length: layout.sheets }, (unused, col) => screen(col, 0, LAYOUT.H)) : []);
	text.getClientRects = whole;
	article.getClientRects = whole;
	doc.body.getBoundingClientRect = () => {
		if (!layout.up) return rect(BODY.left, BODY.top, 1200, 9000);
		const m = moveOf(doc);
		const gap = rowGap();
		const height = gap !== null ? layout.sheets * (LAYOUT.H + gap) - gap : LAYOUT.H;
		return rect(BODY.left + m.tx, BODY.top + m.ty, m.s * LAYOUT.W, m.s * height);
	};
	host.getBoundingClientRect = () => rect(HOST.left, HOST.top, HOST.width, HOST.height);
	win.getComputedStyle = () => ({ getPropertyValue: () => '' });
	doc.createRange = () => {
		const range = { node: null, offset: 0 };
		range.setStart = (node, offset) => {
			range.node = node;
			range.offset = offset;
		};
		range.setEnd = () => {};
		range.getClientRects = () => {
			if (!layout.up) return [];
			const own = layout.columns.get(range.node);
			let col = own === undefined ? layout.columns.get(range.node.parentNode) : own;
			let y = yOf(range.node.parentNode) + 2;
			if (Array.isArray(col)) {
				const segment = col.filter((one) => range.offset >= one.from).pop();
				col = segment.col;
				if (Number.isFinite(segment.y)) y = segment.y;
			}
			return col === undefined ? [] : [screen(col, y, 12)];
		};
		return range;
	};
	// A tree walker as the browser's: setting currentNode moves the walk there (the fake's own starts at the top).
	doc.createTreeWalker = (root) => {
		const order = [];
		const walk = (node) => {
			for (const child of node.childNodes) {
				order.push(child);
				if (child.nodeType === 1) walk(child);
			}
		};
		walk(root);
		let at = -1;
		return {
			get currentNode() {
				return at < 0 ? root : order[at];
			},
			set currentNode(node) {
				at = order.indexOf(node);
			},
			nextNode() {
				for (at += 1; at < order.length; at += 1) if (order[at].nodeType === 3) return order[at];
				return null;
			},
		};
	};

	const log = createLog({ nameOf: () => 'el', now: () => win.clock });
	const ctx = { win, doc, root: article, text, header: null, options, caps: { exactCount: exact }, ledger: createLedger(), log };
	const edition = { ctx, entered: true, measured };
	const how = {
		measure(given, opts) {
			assert.equal(opts.show, true, 'the pager asks for the layout to stay up');
			layout.measures += 1;
			layout.up = true;
			return { ...LAYOUT, sheets: layout.sheets };
		},
		unshow() {
			layout.unshows += 1;
			layout.up = false;
		},
		describe,
	};
	if (stack !== null) how.stack = () => stack;
	if (pieces) how.pieces = () => pieces(blocks);
	return { win, doc, article, text, host, blocks, layout, log, ctx, edition, how };
}

/**
 * What a browser's elements have and the fake's lack, for the copies of table heads: cloneNode, and a
 * box at 0,0 for an element no test placed. Returns the function that takes them away again.
 */
function withCloning(doc) {
	const element = Object.getPrototypeOf(doc.createElement('div'));
	const text = Object.getPrototypeOf(doc.createTextNode(''));
	element.cloneNode = function cloneNode(deep) {
		const copy = this.ownerDocument.createElement(this.localName);
		for (const { name, value } of this.attributes) copy.setAttribute(name, value);
		if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
		return copy;
	};
	text.cloneNode = function cloneNode() {
		return this.ownerDocument.createTextNode(this.nodeValue);
	};
	element.getBoundingClientRect = () => rect(0, 0, 0, 0);
	return () => {
		delete element.cloneNode;
		delete text.cloneNode;
		delete element.getBoundingClientRect;
	};
}

/** A table with a head of two cells and the row the measure leaves for the head on a later sheet. */
function tableWithRepeat(doc, article) {
	const cells = [h(doc, 'th', { id: 'h-name' }, 'Name'), h(doc, 'th', {}, 'Value')];
	const cell = h(doc, 'td', { colspan: '2' });
	const row = h(doc, 'tr', {}, cell);
	const table = h(doc, 'table', { class: 'wide', id: 'numbers' }, h(doc, 'thead', {}, h(doc, 'tr', {}, ...cells)), h(doc, 'tbody', {}, row));
	article.appendChild(table);
	row.getBoundingClientRect = () => rect(500, 120, 300, 30);
	cells[0].getBoundingClientRect = () => rect(10, 10, 100, 30);
	cells[1].getBoundingClientRect = () => rect(110, 10, 200, 30);
	return { table, row, cell, cells };
}

/** The text of each margin box drawn in the pane, by its name. */
function furniture(host) {
	return Object.fromEntries(host.querySelectorAll(`.${PARTS.box}`).map((box) => [box.getAttribute('data-box'), box.textContent]));
}

/** Where the left edge of column `col` is on screen now. */
function columnLeft(doc, col) {
	const m = moveOf(doc);
	return BODY.left + m.tx + m.s * col * LAYOUT.pitch;
}

/** The paper and its place in the pane for these options and the fake layout. */
function expectedFit(options) {
	const box = sheetBox(paperOf(options), { w: LAYOUT.W, h: LAYOUT.H }, { top: 0.95 });
	return { box, fit: fitPaper(box, rect(HOST.left, HOST.top, HOST.width, HOST.height)) };
}

test('moveOfKey names the move of every preview key and nothing else', () => {
	for (const key of ['ArrowLeft', 'ArrowUp', 'PageUp']) assert.equal(moveOfKey(key), 'previous', key);
	for (const key of ['ArrowRight', 'ArrowDown', 'PageDown']) assert.equal(moveOfKey(key), 'next', key);
	assert.equal(moveOfKey('Home'), 'first');
	assert.equal(moveOfKey('End'), 'last');
	for (const key of ['Enter', ' ', 'p', 'Tab', 'Escape', 'toString', '']) assert.equal(moveOfKey(key), null, key);
});

test('moveOfSwipe: a stroke of 40 px or more, more across than down, turns towards where it goes', () => {
	assert.equal(moveOfSwipe(-60, 10), 'next', 'a stroke to the left brings the next sheet');
	assert.equal(moveOfSwipe(60, -10), 'previous');
	assert.equal(moveOfSwipe(-39, 0), null, 'too short');
	assert.equal(moveOfSwipe(-60, 55), null, 'as much down as across: a scroll, not a swipe');
	assert.equal(moveOfSwipe(0, 0), null);
});

test('clampSheet brings any number into the sheets, and has no sheet without sheets', () => {
	assert.equal(clampSheet(0, 5), 1);
	assert.equal(clampSheet(9, 5), 5);
	assert.equal(clampSheet('3', 5), 3);
	assert.equal(clampSheet(2.6, 5), 3);
	assert.equal(clampSheet(Number.NaN, 5), 1);
	assert.equal(clampSheet('', 5), 1);
	assert.equal(clampSheet(3, 0), null);
	assert.equal(clampSheet(3, undefined), null);
});

test('paperOf and sheetBox give the paper and the margins the edition writes for it', () => {
	assert.deepEqual(paperOf({ paper: 'letter' }), { w: 816, h: 1056 });
	assert.deepEqual(paperOf(undefined), { w: 816, h: 1056 });
	assert.equal(paperOf({ paper: 'a4' }).w, (596 * 4) / 3, 'A4 as the print dialog takes it, in whole points');
	assert.equal(paperOf({ paper: 'a4', pin: 'on' }).w, (210 / 25.4) * 96, 'pinned: the ISO size');
	const letter = sheetBox(paperOf({ paper: 'letter' }), { w: 663, h: 879 }, { top: 0.95 });
	assert.equal(letter.top, 5837 / 64, 'rounded up to the layout unit');
	assert.equal(letter.right, 4897 / 64);
	assert.equal(letter.left, letter.right, 'without notes the side margins are alike');
	assert.equal(letter.bottom, 5493 / 64);
	assert.ok(letter.left + 663 + letter.right - 816 < 0.05, 'the text area is a hair over the room the margins leave');
	const notes = sheetBox(paperOf({ paper: 'letter' }), { w: 663 + 48, h: 879 }, { top: 0.95 }, 48);
	assert.equal(notes.right, letter.right, 'margin notes take their room from the left margin only');
	assert.equal(notes.left, letter.right - 48);
	const a4 = sheetBox(paperOf({ paper: 'a4' }), { w: 642, h: 946 }, { top: 0.95 });
	assert.equal(a4.right, 4886 / 64);
});

test('fitPaper sets the whole paper in the middle of the pane on whole px, never larger than life', () => {
	const box = sheetBox(paperOf({ paper: 'letter' }), { w: 663, h: 879 }, { top: 0.95 });
	const fit = fitPaper(box, rect(100, 40, 900, 760));
	assert.equal(fit.h, Math.round(box.h * fit.scale));
	assert.ok(fit.h <= 760 - 48, 'room around it');
	assert.equal(Number.isInteger(fit.x) && Number.isInteger(fit.w), true, 'whole px across');
	assert.equal(fit.x - 100, 900 - (fit.x - 100) - fit.w, 'in the middle');
	const big = fitPaper(box, rect(0, 0, 3000, 3000));
	assert.equal(big.scale, 1, 'never larger than life');
	const tiny = fitPaper(box, rect(0, 0, 40, 40));
	assert.ok(tiny.scale >= 0.12 - 1e-9, 'never smaller than its floor');
	const phone = fitPaper(box, rect(0, 0, 375, 500));
	assert.ok(phone.w <= 375 - 24 && phone.w > 375 - 24 - 4, 'a narrow pane keeps a narrow edge');
	const column = fitPaper(box, rect(10, 20, 700, 400), true);
	assert.equal(column.h, 400, 'a scrolled column runs the pane down');
	assert.equal(column.y, 20);
});

test('boxText fills the counters, and the first sheet has its own boxes', () => {
	assert.deepEqual(boxText(DESCRIBED, 'bottomRight', 3, 12), { text: '3 / 12', number: true });
	assert.deepEqual(boxText(DESCRIBED, 'topLeft', 3, 12), { text: 'SITE', number: false });
	assert.deepEqual(boxText(DESCRIBED, 'topLeft', 1, 12), { text: '', number: false }, 'the first sheet blanks its head');
	assert.deepEqual(boxText(DESCRIBED, 'bottomRight', 1, 12), { text: '1 / 12', number: true }, 'and keeps its foot');
	assert.deepEqual(boxText({ topRight: '{n}', first: { topRight: '{n}' } }, 'topRight', 1, 4), { text: '1', number: true });
	assert.deepEqual(boxText(null, 'topLeft', 2, 4), { text: '', number: false });
	assert.deepEqual(boxText({ bottomCenter: 'Page {n} of {N}' }, 'bottomCenter', 2, 0), { text: 'Page 2 of ', number: true });
});

test('headRuled: what describe() says, or else whenever a name or a title stands in the head', () => {
	assert.equal(headRuled(DESCRIBED, 2), true);
	assert.equal(headRuled(DESCRIBED, 1), false, 'the first sheet has no head');
	assert.equal(headRuled({ topRight: '{n}' }, 2), false, 'a number alone stands without a rule');
	assert.equal(headRuled({ topRight: '{n}', headRule: true }, 2), true);
	assert.equal(headRuled({ topLeft: 'SITE', first: { headRule: false } }, 1), false);
	assert.equal(headRuled(null, 1), false);
});

test('a pager costs nothing until open(); open() shows sheet 1 in the paper, with its head and foot', () => {
	const { doc, host, layout, log, edition, how } = setUp();
	const before = pageText(doc);
	const pager = createPager(edition, how);
	assert.equal(pageText(doc), before, 'creating it changes nothing');
	assert.equal(layout.measures, 0, 'and measures nothing');
	const state = pager.open(edition.ctx, host);
	assert.deepEqual({ ...state }, { mode: 'sheets', sheet: 1, sheets: 6, exact: true, open: true, scroll: null, ms: 0, size: null }, 'a browser with no wrapped columns: one sheet at a time (no size: that is the stack\'s)');
	assert.equal(doc.documentElement.getAttribute(PAGER_MARK), 'sheets');
	const style = doc.head.querySelector(`style[${PAGER_MARK}]`);
	assert.ok(style && style.hasAttribute(MADE), 'one style element of its own, marked as made by the engine');
	assert.match(style.textContent, /^@media screen \{/, 'its transform is for the screen only');
	assert.match(style.textContent, /body \{ position: fixed !important; transform-origin: 0 0 !important;/, 'and the body does not widen the document (a phone would widen its window to the columns)');
	assert.equal(host.querySelectorAll(`.${PARTS.frame}`).length, 1);
	assert.equal(host.querySelectorAll(`.${PARTS.strip}`).length, 4, 'four margins painted as paper');
	assert.deepEqual([...new Set(host.querySelector(`.${PARTS.frame}`).children.map((part) => part.getAttribute('class')))], [PARTS.strip, PARTS.furniture], 'the parts of a paper, which the stylesheet blanks by these names while the layout is down');
	assert.deepEqual(furniture(host), { topLeft: '', topCenter: '', topRight: '', bottomLeft: 'site.test/docs/a-page', bottomCenter: '', bottomRight: '1 / 6' });
	assert.equal(host.querySelector(`.${PARTS.head}`).hasAttribute('data-ruled'), false);
	const number = host.querySelector('[data-box="bottomRight"]');
	assert.equal(number.classList.contains(PARTS.number), true, 'the number box has the number type');
	for (const element of host.querySelectorAll('*')) assert.equal(element.getAttribute('aria-hidden'), 'true', 'the drawing is hidden from assistive technology');
	const steps = log.read().steps.filter((step) => step.name === 'preview');
	assert.equal(steps.length, 1, 'open() is a step in the log');
	assert.deepEqual(steps[0].data, { mode: 'sheets', sheets: 6, sheet: 1 });
	pager.close();
});

test('a turn moves only the transform: column n lands in the text area, the measure is not asked again', () => {
	const { doc, host, layout, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(edition.ctx, host);
	const { box, fit } = expectedFit(edition.ctx.options);
	const frame = host.querySelector(`.${PARTS.frame}`);
	assert.equal(frame.style.getPropertyValue('left'), `${fit.x - HOST.left}px`);
	assert.equal(frame.style.getPropertyValue('width'), `${fit.w}px`);
	for (const n of [1, 2, 5, 3, 6]) {
		const shown = pager.show(n);
		assert.equal(shown.sheet, n);
		assert.ok(Math.abs(columnLeft(doc, n - 1) - (fit.x + fit.scale * box.left)) < 0.01, `column ${n} at the text area's left edge`);
		assert.ok(Math.abs(BODY.top + moveOf(doc).ty - (fit.y + fit.scale * box.top)) < 0.01, 'and at its top');
		assert.ok(Math.abs(moveOf(doc).s - fit.scale) < 1e-5, 'drawn at the paper\'s scale');
	}
	assert.equal(layout.measures, 1, 'no turn measures');
	assert.deepEqual(furniture(host), { topLeft: 'SITE', topCenter: '', topRight: 'A page', bottomLeft: 'site.test/docs/a-page', bottomCenter: '', bottomRight: '6 / 6' });
	assert.equal(host.querySelector(`.${PARTS.head}`).hasAttribute('data-ruled'), true);
	pager.close();
});

test('the ends hold, first and last go there, and every change is told once', () => {
	const { host, edition, how } = setUp();
	const told = [];
	const pager = createPager(edition, { ...how, onChange: (state) => told.push(state) });
	pager.open(edition.ctx, host);
	told.length = 0;
	assert.equal(pager.previous().sheet, 1);
	assert.equal(told.length, 0, 'nothing moved, nothing told');
	assert.equal(pager.last().sheet, 6);
	assert.equal(pager.next().sheet, 6);
	assert.equal(pager.move('first').sheet, 1);
	assert.equal(pager.move('sideways').sheet, 1, 'an unknown move does nothing');
	assert.equal(pager.show(99).sheet, 6);
	assert.equal(pager.go(-3).sheet, 1, 'go() is show()');
	assert.deepEqual(told.map((state) => state.sheet), [6, 1, 6, 1]);
	assert.equal(Object.isFrozen(told[0]), true);
	assert.equal(pager.sheet, 1);
	assert.equal(pager.sheets, 6);
	assert.equal(pager.mode, MODES.sheets);
	pager.close();
});

test('one ledger entry for each stay: showing the sheets again adds nothing, so a later count still starts from its mark', () => {
	const { host, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	const before = ctx.ledger.size;
	pager.open(ctx, host);
	assert.equal(ctx.ledger.size, before + 1, 'the first open puts the undo in the ledger');
	pager.open(ctx, host);
	pager.down();
	pager.open(ctx, host);
	pager.keep(ctx, host);
	assert.equal(ctx.ledger.size, before + 1, 'and no later one adds to it');
	// A new stay in the edition (an option change): a new ledger gets its own entry, once.
	const next = { ...ctx, ledger: createLedger() };
	edition.ctx = next;
	pager.open(next, host);
	pager.open(next, host);
	assert.equal(next.ledger.size, 1);
	assert.equal(next.ledger.restore().failed.length, 0);
	assert.equal(pager.state.open, false, 'the new ledger takes the preview down');
	pager.close();
});

test('down() takes the sheets down and keeps the place; keep() shows them only when they are not shown', () => {
	const { doc, host, layout, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.show(4);
	assert.equal(pager.laid, 1);
	assert.equal(pager.keep(ctx, host).sheet, 4, 'shown already');
	assert.equal(layout.measures, 1, 'keep() measured nothing');
	assert.deepEqual(pager.paper, { left: pager.paper.left, top: pager.paper.top, width: pager.paper.width, height: pager.paper.height });
	assert.ok(pager.paper.width > 0 && pager.paper.left >= HOST.left && pager.paper.top >= HOST.top, 'the paper lies in the pane');
	const state = pager.down();
	assert.equal(state.open, false);
	assert.equal(layout.up, false, 'the measure\'s layout is gone');
	assert.equal(doc.documentElement.hasAttribute(PAGER_MARK), false);
	assert.equal(doc.head.querySelector(`style[${PAGER_MARK}]`), null);
	assert.equal(host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down'), true, 'the paper stays, blank');
	assert.equal(pager.paper, null);
	assert.equal(pager.down().open, false, 'twice is harmless');
	assert.equal(pager.keep(ctx, host).sheet, 4, 'keep() lays them out again, on the reader\'s sheet');
	assert.equal(layout.measures, 2);
	assert.equal(pager.laid, 2);
	// Another ctx (an option change), or another pane: laid out again.
	const next = { ...ctx, ledger: createLedger() };
	edition.ctx = next;
	pager.keep(next, host);
	assert.equal(layout.measures, 3);
	pager.close();
});

test('a count takes the layout away while the sheets are shown: the pager hears of it, and shows them again by itself', async () => {
	const { doc, host, layout, ctx, edition, how } = setUp();
	// The measure keeps its layout's undo in ctx.cache, as measure/paginate.js does, and takes it away through it.
	ctx.cache = new Map();
	const measure = how.measure;
	how.measure = (given, opts) => {
		const result = measure(given, opts);
		given.cache.set('measure:shown', { undo: () => how.unshow() });
		return result;
	};
	const unshowOf = (given) => {
		const kept = given.cache.get('measure:shown');
		if (!kept) return;
		given.cache.delete('measure:shown');
		kept.undo();
	};
	const told = [];
	const pager = createPager(edition, { ...how, unshow: unshowOf, onChange: (state) => told.push(state) });
	pager.open(ctx, host);
	pager.show(5);
	const ledger = ctx.ledger.size;
	// A count: the measure takes the shown layout down before it measures (as unshow() does there).
	unshowOf(ctx);
	assert.equal(layout.up, false);
	assert.equal(doc.documentElement.getAttribute(PAGER_MARK), 'sheets', 'the mark stays: the options step stays on screen during the count');
	assert.ok(doc.head.querySelector(`style[${PAGER_MARK}]`), 'and so does the transform\'s rule, which the measure switches off');
	assert.equal(host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down'), true, 'the paper is blank at once');
	assert.equal(layout.measures, 1, 'nothing is laid out inside the count');
	layout.sheets = 7;
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(layout.measures, 2, 'after the count, in a microtask, the sheets are laid out again');
	assert.equal(layout.up, true);
	assert.equal(pager.state.open, true);
	assert.equal(pager.state.sheets, 7, 'as the page is now');
	assert.equal(pager.state.sheet, 5, 'on the sheet the reader was on');
	assert.equal(pager.laid, 2);
	assert.equal(host.querySelectorAll(`.${PARTS.frame}`).length, 1);
	assert.equal(host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down'), false);
	assert.equal(ctx.ledger.size, ledger, 'and the ledger is no longer for it');
	assert.equal(told[told.length - 1].open, true);
	// keep() right after is content: the options step asking again costs nothing.
	pager.keep(ctx, host);
	assert.equal(layout.measures, 2);
	// The pager's own takedown is not a loss: nothing comes back by itself.
	pager.down();
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(layout.measures, 2);
	assert.equal(pager.state.open, false);
	pager.close();
});

test('the pager\'s own rules are off before the layout under them goes, and on again only with the next layout', async () => {
	// ("turns its own rules off BEFORE that layout goes (unrule() says why)": left on, they had the browser lay the whole
	//  page out as one fixed box of rows)
	const page = setUp();
	const { doc, host, layout, ctx, edition } = page;
	const styles = () => doc.head.querySelectorAll(`style[${PAGER_MARK}]`);
	const seen = [];
	const gone = page.how.unshow;
	page.how.unshow = () => {
		seen.push(styles().map((style) => style.disabled === true));
		gone();
	};
	const { how, unshow } = keeping(page);
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	assert.deepEqual(styles().map((style) => style.disabled === true), [false]);
	unshow(ctx);
	assert.deepEqual(seen, [[true]], 'one style element, switched off by the time the layout goes');
	assert.deepEqual(styles().map((style) => style.disabled === true), [true], 'it stays where it is, off, while the count runs');
	await afterTheCount();
	assert.equal(layout.measures, 2);
	assert.deepEqual(styles().map((style) => style.disabled === true), [false], 'the sheets shown again have rules of their own');
	pager.close();
});

test('rules that cannot be switched off, and a layout that cannot be taken away, keep nobody from hearing that the sheets are lost', async () => {
	const stuck = setUp();
	const one = keeping(stuck);
	const pager = createPager(stuck.edition, one.how);
	pager.open(stuck.ctx, stuck.host);
	const style = stuck.doc.head.querySelector(`style[${PAGER_MARK}]`);
	Object.defineProperty(style, 'disabled', { set() { throw new Error('gone already'); } });
	one.unshow(stuck.ctx);
	assert.equal(stuck.layout.up, false, 'the layout goes all the same');
	await afterTheCount();
	assert.deepEqual([stuck.layout.measures, pager.state.open], [2, true]);
	pager.close();

	const broken = setUp();
	const two = keeping(broken);
	const other = createPager(broken.edition, two.how);
	other.open(broken.ctx, broken.host);
	const { undo } = broken.ctx.cache.get('measure:shown');
	broken.how.unshow = () => { throw new Error('cannot be taken away'); };
	assert.throws(undo, /cannot be taken away/, 'whoever takes it away hears of its trouble');
	broken.how.unshow = () => { broken.layout.up = false; };
	assert.equal(broken.host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down'), true, 'and the paper is blank');
	await afterTheCount();
	assert.deepEqual([broken.layout.measures, other.state.open], [2, true], 'laid out again');
	other.close();
});

test('a layout lost while the edition is being left, or after close(), is not put back', async () => {
	const { host, layout, ctx, edition, how } = setUp();
	ctx.cache = new Map();
	const measure = how.measure;
	how.measure = (given, opts) => {
		const result = measure(given, opts);
		given.cache.set('measure:shown', { undo: () => how.unshow() });
		return result;
	};
	const unshowOf = (given) => {
		const kept = given.cache.get('measure:shown');
		if (!kept) return;
		given.cache.delete('measure:shown');
		kept.undo();
	};
	const pager = createPager(edition, { ...how, unshow: unshowOf });
	pager.open(ctx, host);
	unshowOf(ctx);
	edition.entered = false;
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(layout.measures, 1, 'the edition was left meanwhile');
	edition.entered = true;
	pager.open(ctx, host);
	unshowOf(ctx);
	pager.close();
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(layout.measures, 2, 'closed meanwhile');
	assert.equal(layout.up, false);
});

/**
 * The page of setUp() with a measure that keeps its layout as measure/paginate.js does: its undo in ctx.cache,
 * until somebody takes it away. Returns
 *   how           the page's own, for the pager: `asked.unshows` counts how often the pager asked for a layout to go
 *   unshow(ctx)   the measure's own taking away, as a count begins with it: nothing where none is kept
 *   count(sheets) what a count does with the preview there (measure/settle.js, `show`): it takes the layout shown
 *                 away, lays the page out on so many sheets, leaves that up, and gives what take() is handed
 */
function keeping({ ctx, layout, how }) {
	const asked = { unshows: 0 };
	const kept = () => ctx.cache.set('measure:shown', { undo: () => how.unshow() });
	ctx.cache = new Map();
	const unshow = (given) => {
		const standing = given.cache.get('measure:shown');
		if (!standing) return;
		given.cache.delete('measure:shown');
		standing.undo();
	};
	return {
		asked,
		unshow,
		how: {
			...how,
			measure(given, opts) {
				unshow(given);
				const result = how.measure(given, opts);
				kept();
				return result;
			},
			unshow(given) {
				asked.unshows += 1;
				unshow(given);
			},
		},
		count(sheets) {
			unshow(ctx);
			layout.up = true;
			layout.sheets = sheets;
			kept();
			return { ...LAYOUT, sheets, exact: true, rounds: 2, converged: true, blocks: [] };
		},
	};
}

/** What was queued to run after the count, before the browser draws. */
async function afterTheCount() {
	for (let turn = 0; turn < 4; turn += 1) await Promise.resolve();
}

test('stand(): the pane is the pager\'s before any sheet is laid out; nothing is measured or drawn, and the same pane again changes nothing', () => {
	const { win, doc, host, layout, ctx, edition, how } = setUp();
	const told = [];
	const before = pageText(doc);
	const pager = createPager(edition, { ...how, onChange: (state) => told.push(state) });
	assert.equal(pager.stand(null).open, false);
	assertSame(pager.host, null, 'no pane, nothing to stand in');
	assert.equal(pager.stand(host).open, false);
	assertSame(pager.host, host);
	assert.deepEqual([layout.measures, layout.up, pager.laid, told.length, win.listening('beforeprint')], [0, false, 0, 0, 0]);
	assert.equal(pageText(doc), before, 'the page, the pane included, to the letter');
	// With the sheets shown (the options step says its pane again at every choice).
	pager.open(ctx, host);
	pager.show(4);
	const shown = pageText(doc);
	told.length = 0;
	assert.equal(pager.stand(host).sheet, 4);
	assert.equal(pager.stand(null).sheet, 4);
	assertSame(pager.host, host);
	assert.deepEqual([layout.measures, layout.unshows, told.length], [1, 0, 0]);
	assert.equal(pageText(doc), shown, 'the sheets stand as they were');
	// Another pane: the sheets of the one before are taken down, and none are drawn here before a layout comes.
	const other = doc.body.appendChild(h(doc, 'div', { class: 'pe-preview-pane' }));
	other.getBoundingClientRect = host.getBoundingClientRect;
	assert.equal(pager.stand(other).open, false);
	assertSame(pager.host, other);
	assert.deepEqual([layout.measures, layout.unshows, layout.up, host.children.length, other.children.length], [1, 1, false, 0, 0]);
	assert.equal(pager.open(ctx).sheet, 4, 'opened with no pane named: in this one, where the reader was');
	assert.equal(other.querySelectorAll(`.${PARTS.frame}`).length, 1);
	pager.close();
	pager.stand(host);
	assertSame(pager.host, null, 'a closed pager stands nowhere');
});

test('wants(): a count is to leave its layout up only for a pane on the page and the edition entered with that very ctx, not during a print, nor after close()', () => {
	const { win, host, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	assert.equal(pager.wants(ctx), false, 'no pane yet');
	pager.stand(host);
	assert.equal(pager.wants(ctx), true);
	assert.equal(pager.wants({ ...ctx }), false, 'another ctx than the edition\'s');
	assert.equal(pager.wants(null), false);
	edition.entered = false;
	assert.equal(pager.wants(ctx), false, 'the edition was left');
	edition.entered = true;
	const next = { ...ctx, ledger: createLedger() };
	edition.ctx = next;
	assert.deepEqual([pager.wants(ctx), pager.wants(next)], [false, true], 'after a change of options the new one counts');
	edition.ctx = ctx;
	const dialog = host.parentNode;
	dialog.removeChild(host);
	assert.equal(pager.wants(ctx), false, 'the pane is off the page');
	dialog.appendChild(host);
	pager.open(ctx, host);
	assert.equal(pager.wants(ctx), true, 'with sheets shown too');
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(pager.state.open, false);
	assert.equal(pager.wants(ctx), false, 'the browser prints');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(pager.wants(ctx), false, 'until the sheets are back');
	win.runTimers();
	assert.equal(pager.state.open, true);
	assert.equal(pager.wants(ctx), true);
	pager.close();
	assert.equal(pager.wants(ctx), false, 'closed');
	const nobody = createPager(null, how);
	nobody.stand(host);
	assert.equal(nobody.wants(ctx), false, 'no edition');
});

test('wants() during a print says no and makes the ledger\'s entry all the same: the sheets that come back after the print add nothing behind the count', () => {
	const { win, host, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.stand(host);
	pager.open(ctx, host);
	assert.equal(ctx.ledger.size, 1);
	// A choice: the edition stands with a new ctx and a new ledger; the old one takes the sheets down.
	ctx.ledger.restore();
	const next = { ...ctx, ledger: createLedger() };
	edition.ctx = next;
	// The browser's print begins before anything was counted on the new ledger.
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(next.ledger.size, 0);
	assert.equal(pager.wants(next), false, 'nothing is shown while it prints');
	assert.equal(next.ledger.size, 1, 'the entry is made as the pager is asked, before the print\'s count');
	assert.equal(pager.wants(next), false);
	assert.equal(next.ledger.size, 1, 'once');
	// (what the options step asks for meanwhile is owed until the print is over)
	pager.open(next, host);
	assert.equal(pager.state.open, false);
	win.dispatchEvent(new win.Event('afterprint'));
	win.runTimers();
	assert.equal(pager.state.open, true, 'the sheets are back');
	assert.equal(next.ledger.size, 1, 'and the ledger is as long as the print\'s count left it');
	assert.deepEqual(next.ledger.restore().failed, []);
	assert.equal(pager.state.open, false, 'the entry takes them down at the end of the stay');
	// Another ctx than the edition's, no pane, a closed pager: no entry is made for a count that is not the pager's.
	const other = { ...ctx, ledger: createLedger() };
	assert.equal(pager.wants(other), false);
	assert.equal(other.ledger.size, 0);
	pager.close();
	const late = { ...ctx, ledger: createLedger() };
	edition.ctx = late;
	assert.equal(pager.wants(late), false);
	assert.equal(late.ledger.size, 0, 'closed');
});

test('a print event while a phase of the edition runs is a piece\'s own: the pager does not take it for a print', () => {
	const { win, host, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.stand(host);
	pager.open(ctx, host);
	const laid = pager.laid;
	// (the code editor's form, at an enter: "beforeprint", then "afterprint", while the edition is busy)
	edition.busy = true;
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(pager.state.open, true, 'the sheets stay up');
	assert.equal(pager.wants(ctx), true, 'and a count in the same go leaves its layout up for them');
	win.dispatchEvent(new win.Event('afterprint'));
	edition.busy = false;
	win.runTimers();
	assert.deepEqual([pager.state.open, pager.laid], [true, laid], 'nothing was taken down and nothing laid out again');
	// A print of the browser's, the edition at rest: heard as ever.
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(pager.state.open, false);
	assert.equal(pager.wants(ctx), false);
	// (an "afterprint" of a piece's own while that print is on does not end it)
	edition.busy = true;
	win.dispatchEvent(new win.Event('afterprint'));
	edition.busy = false;
	win.runTimers();
	assert.equal(pager.state.open, false, 'still printing');
	win.dispatchEvent(new win.Event('afterprint'));
	win.runTimers();
	assert.equal(pager.state.open, true, 'the print\'s own end brings the sheets back');
});

test('a print that begins before the sheets of the print before it are back calls that try off: nothing is laid out while it is on', () => {
	const { win, host, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.stand(host);
	pager.open(ctx, host);
	const laid = pager.laid;
	win.dispatchEvent(new win.Event('beforeprint'));
	win.dispatchEvent(new win.Event('afterprint'));
	// (the sheets would come back in a task of their own; the next print begins before that task)
	win.dispatchEvent(new win.Event('beforeprint'));
	win.runTimers();
	assert.deepEqual([pager.state.open, pager.laid], [false, laid], 'the second print is on: no sheets, nothing laid out');
	assert.equal(pager.wants(ctx), false);
	// (the edition's own word of a print, in the same place: the same)
	pager.before();
	win.runTimers();
	assert.equal(pager.state.open, false);
	win.dispatchEvent(new win.Event('afterprint'));
	win.runTimers();
	assert.deepEqual([pager.state.open, pager.laid], [true, laid + 1], 'its end brings them back, once');
});

test('take(): the first sheets shown are the count\'s own layout; the page is not laid out again for them', () => {
	const page = setUp({ sheets: 6 });
	const { doc, host, layout, log, ctx, edition } = page;
	const { how, asked, count } = keeping(page);
	const before = pageText(doc);
	const told = [];
	const pager = createPager(edition, { ...how, onChange: (state) => told.push(state) });
	pager.stand(host);
	assert.equal(pager.take(ctx, count(8)), true);
	assert.equal(layout.measures, 0, 'the pager measured nothing');
	assert.deepEqual([pager.state.open, pager.state.sheets, pager.state.sheet, pager.laid], [true, 8, 1, 1]);
	assert.deepEqual([layout.up, asked.unshows], [true, 0], 'and the layout stays up under the sheets');
	assert.equal(doc.documentElement.getAttribute(PAGER_MARK), MODES.sheets);
	assert.equal(host.querySelectorAll(`.${PARTS.frame}`).length, 1);
	assert.equal(furniture(host).bottomRight, '1 / 8');
	assert.equal(told.at(-1).open, true, 'the options step is told as after an open()');
	const steps = () => log.read().steps.filter((step) => step.name === 'preview').map((step) => [step.data.sheets, step.data.from]);
	assert.deepEqual(steps(), [[8, 'count']], 'the log says whose layout it is');
	pager.open(ctx, host);
	assert.equal(layout.measures, 1);
	assert.deepEqual(steps()[1], [8, undefined], 'one of the pager\'s own says nothing');
	assert.equal(ctx.ledger.size, 1, 'one entry in the ledger for the stay, whoever laid the sheets out first');
	assert.deepEqual(ctx.ledger.restore().failed, []);
	assert.deepEqual([layout.up, pager.state.open], [false, false], 'the end of the stay takes the layout down');
	pager.close();
	assert.equal(pageText(doc), before);
});

test('open() by a layout of the pager\'s own tells the edition first, while the page still stands without sheets: puttingUp(); a count\'s own layout is not told, nor an open() during a print', () => {
	const page = setUp({ sheets: 6 });
	const { doc, host, layout, ctx, edition } = page;
	const { how, count } = keeping(page);
	const told = [];
	// (what the page is like as the edition is told: the layout up or down, the pager's mark on or not)
	edition.puttingUp = () => told.push(`${layout.up ? 'up' : 'down'}${doc.documentElement.hasAttribute(PAGER_MARK) ? ', marked' : ''}`);
	const pager = createPager(edition, how);
	pager.stand(host);
	assert.equal(pager.take(ctx, count(8)), true);
	assert.deepEqual([told, layout.measures], [[], 0], 'the count\'s own layout: the edition counted the page itself');
	pager.down();
	pager.open(ctx, host);
	assert.deepEqual([told, layout.measures], [['down'], 1], 'told before anything of the pager\'s is on the page: no layout, and no mark (which alone gives the article another width)');
	pager.open(ctx, host);
	assert.deepEqual([told, layout.measures], [['down', 'up, marked'], 2], 'and each time the pager lays the page out itself, also over sheets that stand');
	// (while a print is on nothing is laid out: told only when the sheets come back)
	pager.before();
	pager.open(ctx, host);
	assert.deepEqual([told, layout.measures], [['down', 'up, marked'], 2], 'not during a print');
	// (an edition that cannot be told is not asked; one that throws keeps no sheets back)
	delete edition.puttingUp;
	pager.close();
	const plain = createPager(edition, how);
	assert.equal(plain.open(ctx, host).open, true);
	plain.close();
});

test('take() shows nothing where the preview does not want it, or where the layout has no columns to show: false, for the count to take it away', () => {
	const page = setUp();
	const { doc, host, layout, log, ctx, edition } = page;
	const { how, asked, count } = keeping(page);
	const before = pageText(doc);
	const pager = createPager(edition, how);
	assert.equal(pager.take(ctx, count(4)), false, 'no pane yet');
	pager.stand(host);
	assert.equal(pager.take({ ...ctx }, count(4)), false, 'not the edition\'s ctx');
	assert.deepEqual([layout.measures, layout.up, asked.unshows, pager.laid], [0, true, 0, 0], 'the layout is not touched: it is the count\'s');
	assert.equal(pageText(doc), before);
	assert.equal(log.read().issues.length, 0);
	for (const wrong of [{ sheets: 0 }, { W: 0 }, { H: 0 }, { pitch: LAYOUT.W }]) {
		const asking = asked.unshows;
		assert.equal(pager.take(ctx, { ...count(4), ...wrong }), false, JSON.stringify(wrong));
		assert.deepEqual([asked.unshows - asking, layout.up, layout.measures], [1, false, 0], 'taken away, and none of the pager\'s own in its place');
		assert.equal(pager.state.open, false);
		assert.equal(pageText(doc), before, 'nothing of it stays, the mark neither');
	}
	assert.deepEqual(log.read().issues.map(({ code, severity, data, count: times }) => [code, severity, data.message, times]), [['failed:preview', 'warn', 'no columns to show', 4]]);
	assert.equal(pager.take(ctx, count(4)), true, 'and the next good one is shown');
	pager.close();
});

test('a layout a count took away is not asked to go again, for by then the measure keeps the count\'s own; one that still stands is, once', () => {
	const page = setUp();
	const { host, layout, ctx, edition } = page;
	const { how, asked, unshow, count } = keeping(page);
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	assert.equal(pager.take(ctx, count(7)), true);
	assert.deepEqual([asked.unshows, layout.up, pager.state.sheets], [0, true, 7], 'the count\'s layout stands under its sheets');
	assert.equal(pager.take(ctx, count(5)), true);
	assert.deepEqual([asked.unshows, layout.up, pager.state.sheets], [0, true, 5], 'also after one that was a count\'s itself');
	// The same for the pager's next open() (a count that handed nothing over).
	unshow(ctx);
	pager.open(ctx, host);
	assert.deepEqual([asked.unshows, layout.up, layout.measures], [0, true, 2]);
	pager.down();
	assert.deepEqual([asked.unshows, layout.up], [1, false], 'the layout still stood: it goes with the sheets');
	pager.down();
	assert.equal(asked.unshows, 1);
	// Down for good while the paper waits for its sheets: the layout is gone already.
	pager.open(ctx, host);
	unshow(ctx);
	pager.close();
	assert.equal(asked.unshows, 1);
});

test('take() while sheets are shown puts the count\'s in their place; the putting back that waited for the count\'s end finds them there', async () => {
	const page = setUp();
	const { doc, host, layout, ctx, edition } = page;
	const { how, asked, count } = keeping(page);
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.show(5);
	const given = count(7);
	const blank = () => host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down');
	assert.equal(blank(), true, 'the count took the sheets\' layout away: the pager heard of it, and will put them back');
	assert.equal(pager.take(ctx, given), true);
	const state = pager.state;
	assert.deepEqual([state.open, state.sheets, state.sheet, pager.laid, blank()], [true, 7, 5, 2, false], 'on the sheet the reader was on');
	await afterTheCount();
	assert.deepEqual([layout.measures, layout.up, pager.laid, asked.unshows], [1, true, 2, 0], 'only the first open() measured');
	assert.equal(pager.state, state, 'nothing was told since');
	assert.equal(host.querySelectorAll(`.${PARTS.frame}`).length, 1);
	assert.equal(doc.head.querySelectorAll(`style[${PAGER_MARK}]`).length, 1);
	assert.equal(ctx.ledger.size, 1);
	pager.close();
});

test('close() leaves no trace on the page or in the pane, and lets go of the window', () => {
	const { win, doc, host, layout, edition, how } = setUp();
	const before = pageText(doc);
	const pager = createPager(edition, how);
	pager.open(edition.ctx, host);
	pager.show(4);
	assert.equal(win.listening('beforeprint'), 1);
	const state = pager.close();
	assert.equal(pageText(doc), before, 'the page, the pane included, to the letter');
	assert.equal(layout.up, false, 'the measure took its layout down');
	assert.equal(layout.unshows, 1);
	for (const type of ['beforeprint', 'afterprint', 'resize', 'scroll']) assert.equal(win.listening(type), 0, type);
	assert.equal(state.open, false);
	assert.equal(pager.open(edition.ctx, host).open, false, 'a closed pager opens no more');
	assert.equal(pageText(doc), before);
	assert.equal(pager.close().open, false, 'closing twice is harmless');
});

test('the edition\'s ledger takes the preview down; the next open stays on the reader\'s text', () => {
	const { doc, host, blocks, layout, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.show(4);
	// An option change: the edition's restore runs the ledger's undos.
	const result = ctx.ledger.restore();
	assert.deepEqual(result.failed, []);
	assert.equal(doc.documentElement.hasAttribute(PAGER_MARK), false);
	assert.equal(doc.head.querySelector(`style[${PAGER_MARK}]`), null);
	assert.equal(layout.up, false);
	assert.equal(pager.state.open, false);
	assert.equal(host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down'), true, 'until the next open the paper is blank');
	// The new options lay the page out on more sheets: block 6, which sheet 4 began with, is now on sheet 7
	// (and block 7, which also starts on sheet 4, on sheet 8: the place is the first of the two).
	layout.sheets = 12;
	blocks.forEach((block, at) => layout.columns.set(block, at));
	const next = { ...ctx, ledger: createLedger() };
	edition.ctx = next;
	assert.equal(pager.open(next, host).sheet, 7, 'the sheet that holds what the reader was reading first');
	assert.equal(host.querySelectorAll(`.${PARTS.frame}`).length, 1, 'one paper in the pane');
	// The reader's text is gone (another choice left it out): the sheet's number is kept.
	pager.show(5);
	next.ledger.restore();
	blocks[4].parentNode.removeChild(blocks[4]);
	assert.equal(pager.open({ ...next, ledger: createLedger() }, host).sheet, 5);
	pager.close();
});

test('the place inside a paragraph that runs over from the sheet before is kept to the character', () => {
	const { host, blocks, layout, ctx, edition, how } = setUp();
	const textNode = blocks[5].childNodes[0];
	layout.columns.set(textNode, [{ from: 0, col: 2 }, { from: 14, col: 3 }]);
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.show(4);
	ctx.ledger.restore();
	layout.columns.set(textNode, [{ from: 0, col: 3 }, { from: 10, col: 4 }]);
	assert.equal(pager.open({ ...ctx, ledger: createLedger() }, host).sheet, 5, 'character 14 is on the fifth sheet now');
	pager.close();
});

test('before the browser prints the preview goes down, and comes back after', () => {
	const { win, doc, host, layout, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(edition.ctx, host);
	pager.show(3);
	win.dispatchEvent({ type: 'beforeprint' });
	assert.equal(doc.documentElement.hasAttribute(PAGER_MARK), false, 'paper never sees the preview');
	assert.equal(layout.up, false);
	win.dispatchEvent({ type: 'afterprint' });
	assert.equal(layout.measures, 1, 'not inside the afterprint event: the page may still be paused for the dialog');
	win.runTimers();
	assert.equal(layout.measures, 2);
	assert.equal(pager.state.sheet, 3, 'back on the same sheet');
	edition.entered = false;
	win.dispatchEvent({ type: 'beforeprint' });
	win.dispatchEvent({ type: 'afterprint' });
	win.runTimers();
	assert.equal(pager.state.open, false, 'an edition that was left is not shown again');
	pager.close();
});

test('with no afterprint, the reader\'s next move in the window brings the sheets back: once the print\'s dialog can be up, not while the browser may still wait for a face', () => {
	const { win, doc, host, layout, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(edition.ctx, host);
	pager.show(2);
	win.dispatchEvent({ type: 'pointermove' });
	win.runTimers();
	assert.equal(layout.measures, 1, 'a move while the sheets are shown asks for nothing');
	win.dispatchEvent({ type: 'beforeprint' });
	assert.equal(doc.documentElement.hasAttribute(PAGER_MARK), false);
	// (the hand still moves from the press that began the print; the browser waits for a face, the dialog is not up)
	for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) win.dispatchEvent({ type });
	win.clock += PRINT_WAIT_MS - 1;
	win.dispatchEvent({ type: 'pointermove' });
	win.runTimers();
	assert.deepEqual([layout.measures, pager.state.open, doc.documentElement.hasAttribute(PAGER_MARK)], [1, false, false], 'no move in that time is the print\'s end: nothing is laid out under the print');
	assert.equal(pager.wants(edition.ctx), false, 'it still prints');
	win.clock += 1;
	win.dispatchEvent({ type: 'pointermove' });
	win.dispatchEvent({ type: 'pointermove' });
	win.runTimers();
	assert.equal(layout.measures, 2, 'laid out once, by the first move that counts');
	assert.equal(pager.state.open, true);
	assert.equal(pager.state.sheet, 2);
	pager.close();
});

// ---------------------------------------------------------------- a print, from the moment it begins until it is over

/** The timers of a window that still run, as how many ms each was set for. */
const running = (win) => win.timers.filter((timer) => timer.run).map((timer) => timer.ms);

/** The browser says that a print begins, or is over. */
const says = (win, type) => win.dispatchEvent(new win.Event(type));

test('before(): the edition says that a print begins: the sheets are down at once, the browser\'s own word for it changes nothing more, and they come back once when it is over', () => {
	// ("The edition tells the pager first (lifecycle.js onBeforePrint > before()), and the pager's own beforeprint listener
	//  says the same for a print the edition does not answer; both are one function, and the second call does nothing.")
	const { win, doc, host, layout, ctx, edition, how } = setUp();
	const told = [];
	const pager = createPager(edition, { ...how, onChange: (state) => told.push(state.open) });
	pager.open(ctx, host);
	pager.show(3);
	told.length = 0;
	const state = pager.before();
	assert.deepEqual([state.open, state], [false, pager.state]);
	assert.deepEqual([layout.up, layout.unshows, doc.documentElement.hasAttribute(PAGER_MARK), doc.head.querySelector(`style[${PAGER_MARK}]`)], [false, 1, false, null], 'nothing of the pager\'s is on the page');
	assert.equal(host.querySelector(`.${PARTS.frame}`).hasAttribute('data-down'), true, 'the paper stays, blank');
	assert.equal(pager.wants(ctx), false, 'and a count is asked for no layout');
	says(win, 'beforeprint');
	pager.before();
	assert.deepEqual([layout.unshows, told], [1, [false]]);
	says(win, 'afterprint');
	says(win, 'afterprint');
	win.dispatchEvent({ type: 'pointermove' });
	assert.deepEqual([layout.measures, running(win)], [1, [0]], 'one task of its own, however many say that it is over');
	win.runTimers();
	assert.deepEqual([layout.measures, pager.laid, pager.state.sheet, told], [2, 2, 3, [false, true]], 'back on the reader\'s sheet');
	assert.deepEqual([pager.wants(ctx), running(win)], [true, []]);
	says(win, 'afterprint');
	win.runTimers();
	assert.equal(layout.measures, 2, 'and that is all: nothing is owed twice');
	pager.close();
});

test('while it prints nothing is laid out, whoever asks for the sheets; what was asked for is shown, once, when it is over', () => {
	// ("open() does nothing while it prints … What was asked for meanwhile, like the sheets that stood as the print began, is
	//  `owed`: shown when the print is over.")
	const asks = {
		'open()': (pager, { ctx, host }) => pager.open(ctx, host),
		'keep()': (pager, { ctx, host }) => pager.keep(ctx, host),
		'open() with a layout given': (pager, { ctx, host }) => pager.open(ctx, host, { ...LAYOUT, sheets: 4 }),
	};
	for (const [name, ask] of Object.entries(asks)) {
		for (const shown of [true, false]) {
			const page = setUp();
			const { win, host, layout, ctx, edition, how } = page;
			const pager = createPager(edition, how);
			pager.stand(host);
			if (shown) pager.open(ctx, host);
			const before = layout.measures;
			pager.before();
			assert.equal(ask(pager, page).open, false, name);
			assert.equal(ask(pager, page).open, false, name);
			assert.deepEqual([layout.measures, layout.up, pager.laid], [before, false, before], `${name}: nothing is laid out`);
			says(win, 'afterprint');
			win.runTimers();
			assert.deepEqual([layout.measures, pager.state.open], [before + 1, true], `${name}, ${shown ? 'the sheets stood' : 'none stood'}: shown when it is over`);
			win.runTimers();
			assert.equal(layout.measures, before + 1);
			pager.close();
		}
	}
	// (a count made for the print, or meanwhile: its layout is not taken, and nothing is owed for it)
	const page = setUp();
	const { how, count } = keeping(page);
	const pager = createPager(page.edition, how);
	pager.stand(page.host);
	pager.before();
	assert.equal(pager.take(page.ctx, count(4)), false);
	assert.deepEqual([pager.laid, page.layout.measures], [0, 0]);
	page.layout.up = false;
	says(page.win, 'afterprint');
	page.win.runTimers();
	assert.equal(page.layout.measures, 0);
	assert.equal(pager.wants(page.ctx), true, 'the next one is');
	pager.close();
});

test('a print before any sheet was shown is heard of as well, and its end; where nothing was asked for, nothing is laid out: the count on its way shows the sheets', () => {
	// ("the end of the print has to be heard: the listeners are added at the first sheets shown, and a print can come
	//  before them")
	const { win, host, layout, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.stand(host);
	assert.equal(win.listening('beforeprint'), 0);
	pager.before();
	assert.deepEqual([win.listening('beforeprint'), win.listening('afterprint')], [1, 1]);
	assert.equal(pager.wants(ctx), false);
	says(win, 'afterprint');
	win.runTimers();
	assert.deepEqual([layout.measures, pager.laid, running(win)], [0, 0, []]);
	assert.equal(pager.wants(ctx), true, 'the count that is on its way may hand its layout over');
	pager.open(ctx, host);
	assert.deepEqual([pager.state.open, win.listening('beforeprint')], [true, 1], 'and the window is listened to once');
	pager.close();
	assert.equal(win.listening('beforeprint'), 0);
});

test('a print is none of the pager\'s business where it has nothing on the page and no pane to show sheets in, where the edition is off or gone, and once it is closed', () => {
	const said = (prepare) => {
		const page = setUp();
		const pager = createPager(page.edition, page.how);
		prepare(pager, page);
		assert.equal(pager.before().open, false);
		// (what a print left on would keep from a count: its layout)
		page.edition.entered = true;
		page.edition.ctx = page.ctx;
		pager.stand(page.host);
		return [page.win.listening('beforeprint'), pager.wants(page.ctx), page.layout.measures];
	};
	assert.deepEqual(said(() => {}), [0, true, 0], 'no pane yet');
	assert.deepEqual(said((pager, { host, edition }) => { pager.stand(host); edition.entered = false; }), [0, true, 0], 'the edition is off');
	assert.deepEqual(said((pager, { host, edition }) => { pager.stand(host); edition.ctx = null; }), [0, true, 0], 'entered, and no context to listen in');
	assert.deepEqual(said((pager, { host }) => { pager.stand(host); pager.close(); }), [0, false, 0], 'closed');
	const page = setUp();
	const nobody = createPager(null, page.how);
	nobody.stand(page.host);
	assert.equal(nobody.before().open, false, 'no edition at all');
	assert.equal(page.win.listening('beforeprint'), 0);
	// (a window that cannot be listened to: the print goes on with the page as it is)
	const deaf = setUp();
	const pager = createPager(deaf.edition, deaf.how);
	pager.stand(deaf.host);
	deaf.win.addEventListener = () => { throw new Error('no listeners here'); };
	assert.equal(pager.before().open, false);
	assert.equal(pager.wants(deaf.ctx), true, 'and no print is on that nobody would hear the end of');
});

test('sheets shown for no edition go down for a print like any others, and stay down: there is none to lay out again', () => {
	const { win, host, layout, ctx, how } = setUp();
	const pager = createPager(null, how);
	pager.open(ctx, host);
	assert.equal(pager.state.open, true);
	says(win, 'beforeprint');
	assert.deepEqual([layout.up, pager.state.open], [false, false]);
	says(win, 'afterprint');
	win.runTimers();
	assert.deepEqual([layout.measures, running(win)], [1, []], 'the print is over, and no task is left');
	assert.equal(pager.open(ctx, host).open, true, 'until somebody asks for them');
	pager.close();
});

test('a second print before anyone said that the first is over: the sheets are owed all the same, and come back once', () => {
	const { win, host, layout, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.show(4);
	pager.before();
	says(win, 'beforeprint');
	pager.before();
	says(win, 'beforeprint');
	win.runTimers();
	assert.equal(layout.measures, 1, 'nobody said that either is over');
	says(win, 'afterprint');
	win.runTimers();
	assert.deepEqual([layout.measures, pager.state.open, pager.state.sheet], [2, true, 4]);
	// (one print after another, each with its end: once for each)
	for (let print = 1; print <= 3; print += 1) {
		says(win, 'beforeprint');
		assert.equal(layout.up, false);
		says(win, 'afterprint');
		win.runTimers();
		assert.deepEqual([layout.measures, pager.state.sheet], [2 + print, 4]);
	}
	pager.close();
});

test('a print that begins before the one before it is over is waited for from its own beginning: no move of the reader\'s ends it any sooner', () => {
	// ("A move of the reader's while the sheets are still down for a print: the print is over. Unless it began less than
	//  PRINT_WAIT_MS ago: the browser may still be waiting for a face, its dialog not up, and the sheets put back now would
	//  be what it prints", pager.js)
	for (const told of [false, true]) {
		const { win, host, layout, edition, how } = setUp();
		const pager = createPager(edition, how);
		pager.open(edition.ctx, host);
		says(win, 'beforeprint');
		win.clock += PRINT_WAIT_MS * 3;
		if (told) says(win, 'afterprint');
		says(win, 'beforeprint');
		win.clock += 700;
		win.dispatchEvent({ type: 'pointermove' });
		win.runTimers();
		assert.deepEqual([layout.measures, layout.up], [1, false], `the second print is on, the end of the first ${told ? 'told' : 'not told'}`);
		says(win, 'afterprint');
		win.runTimers();
		assert.deepEqual([layout.measures, layout.up], [2, true]);
		pager.close();
	}
});

test('in a window that has no clock any move of the reader\'s ends a print', () => {
	// ("The window's clock, ms; 0 where it has none (every move counts then, as it did).", pager.js)
	const { win, host, layout, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(edition.ctx, host);
	says(win, 'beforeprint');
	const { performance } = win;
	win.performance = {};
	win.dispatchEvent({ type: 'pointermove' });
	win.performance = performance;
	win.runTimers();
	assert.deepEqual([layout.measures, layout.up], [2, true]);
	pager.close();
});

test('close() while the sheets are owed: nothing comes back, no task is left and nobody listens; nor after an edition that was left meanwhile', () => {
	for (const when of ['before the end is said', 'after it']) {
		const { win, doc, host, layout, ctx, edition, how } = setUp();
		const before = pageText(doc);
		const pager = createPager(edition, how);
		pager.open(ctx, host);
		pager.before();
		if (when === 'after it') says(win, 'afterprint');
		pager.close();
		assert.deepEqual(running(win), [], when);
		for (const type of ['beforeprint', 'afterprint', 'pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) assert.equal(win.listening(type), 0, `${when}: ${type}`);
		says(win, 'afterprint');
		win.runTimers();
		assert.deepEqual([layout.measures, layout.up, pager.state.open], [1, false, false], when);
		assert.equal(pageText(doc), before, 'the page, the pane included, to the letter');
	}
	const { win, host, layout, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.before();
	edition.entered = false;
	says(win, 'afterprint');
	win.runTimers();
	assert.deepEqual([layout.measures, running(win)], [1, []], 'left while it printed: nobody is shown its sheets');
	edition.entered = true;
	assert.equal(pager.wants(ctx), true, 'and the print is over for the next stay');
	pager.close();
});

test('the sheets that come back are those of the edition as it stands then, in the pane it is shown in then', () => {
	const { win, doc, host, layout, ctx, edition, how } = setUp();
	const asked = [];
	const pager = createPager(edition, { ...how, measure: (given, opts) => { asked.push(given); return how.measure(given, opts); } });
	pager.open(ctx, host);
	pager.before();
	const next = { ...ctx, ledger: createLedger() };
	edition.ctx = next;
	const other = doc.body.appendChild(h(doc, 'div', { class: 'pe-preview-pane' }));
	other.getBoundingClientRect = host.getBoundingClientRect;
	pager.stand(other);
	says(win, 'afterprint');
	win.runTimers();
	assert.equal(asked.length, 2);
	assertSame(asked[1], next);
	assertSame(pager.host, other);
	assert.equal(other.querySelectorAll(`.${PARTS.frame}`).length, 1);
	assert.equal(layout.up, true);
	pager.close();
});

test('after a print the reader is where they were: on the sheet that was shown, and where the page was laid out anew meanwhile, at the text it began with', () => {
	for (const moved of [false, true]) {
		const { win, ctx, host, edition, layout, blocks, how } = setUp();
		const pager = createPager(edition, how);
		pager.open(ctx, host);
		pager.show(4);
		pager.before();
		if (moved) {
			// (block 6, which sheet 4 began with, on sheet 7)
			layout.sheets = 12;
			blocks.forEach((block, at) => layout.columns.set(block, at));
		}
		win.dispatchEvent(new win.Event('afterprint'));
		win.runTimers();
		assert.deepEqual([pager.state.open, pager.state.sheet], [true, moved ? 7 : 4]);
		pager.close();
	}
});

test('the sheets come back only once the window is no longer paper: tried six times, 150 ms apart, and then at the reader\'s next move', () => {
	const { win, host, layout, ctx, edition, how } = setUp();
	let paper = true;
	win.matchMedia = (query) => ({ matches: query === 'print' && paper });
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.before();
	says(win, 'afterprint');
	const waits = [];
	for (let turn = 0; turn < 20 && running(win).length > 0; turn += 1) {
		waits.push(...running(win));
		win.runTimers();
	}
	assert.deepEqual(waits, [0, 150, 150, 150, 150, 150]);
	assert.deepEqual([layout.measures, pager.wants(ctx)], [1, false], 'the print is on still, for all that anyone can say');
	// (a while after the print began: a browser has its dialog up by then, or has none)
	win.clock += 60000;
	win.dispatchEvent({ type: 'keydown', isTrusted: false });
	assert.deepEqual(running(win), [], 'an event made by a script is no move of the reader\'s');
	paper = false;
	win.dispatchEvent({ type: 'keydown', isTrusted: true });
	assert.deepEqual(running(win), [0]);
	win.runTimers();
	assert.deepEqual([layout.measures, pager.state.open, running(win)], [2, true, []]);
	pager.close();
});

test('a try that fails is made again, and until one succeeds the print is taken to be on', () => {
	// ("A try that fails is made again (RESTORE)")
	const { win, host, layout, log, ctx, edition, how } = setUp();
	let fails = 0;
	const pager = createPager(edition, {
		...how,
		measure(given, opts) {
			if (fails > 0) {
				fails -= 1;
				throw new Error('the page is paused still');
			}
			return how.measure(given, opts);
		},
	});
	pager.open(ctx, host);
	pager.show(2);
	pager.before();
	fails = 2;
	says(win, 'afterprint');
	win.runTimers();
	assert.deepEqual([pager.state.open, pager.wants(ctx), running(win)], [false, false, [150]]);
	win.runTimers();
	assert.deepEqual([pager.state.open, running(win)], [false, [150]]);
	win.runTimers();
	assert.deepEqual([pager.state.open, pager.state.sheet, pager.wants(ctx), running(win), layout.measures], [true, 2, true, [], 2]);
	assert.deepEqual(log.read().issues.map(({ code, count }) => [code, count]), [['failed:preview', 2]]);
	pager.close();
});

test('sheets lost to a count as a print begins are not put back before it is over, and are then; a count while it prints takes nothing down and loses nothing', async () => {
	const page = setUp();
	const { win, host, layout, ctx, edition } = page;
	const { how, asked, unshow, count } = keeping(page);
	const pager = createPager(edition, how);
	pager.open(ctx, host);
	pager.show(5);
	// (a count took the layout away; before the microtask that puts the sheets back, the print begins)
	unshow(ctx);
	pager.before();
	await afterTheCount();
	assert.deepEqual([layout.measures, layout.up, asked.unshows], [1, false, 0], 'the layout is gone already: nobody is asked to take it away');
	// (the count for the print: the edition says down() before it, as before every count)
	assert.equal(pager.down().open, false);
	assert.equal(pager.wants(ctx), false);
	count(6);
	unshow(ctx);
	await afterTheCount();
	assert.deepEqual([layout.measures, pager.laid], [1, 1]);
	says(win, 'afterprint');
	win.runTimers();
	assert.deepEqual([layout.measures, pager.state.open, pager.state.sheet], [2, true, 5]);
	await afterTheCount();
	assert.equal(layout.measures, 2, 'once');
	pager.close();
});

test('where(): the sheet as shown, else the last count\'s, else null', () => {
	const { host, blocks, edition, how } = setUp({ measured: null });
	const pager = createPager(edition, how);
	assert.equal(pager.where(blocks[3]), null, 'nothing shown, nothing counted');
	edition.measured = { blocks: [{ el: blocks[3], sheet: 2 }] };
	assert.equal(pager.where(blocks[3]), 2, 'from the count');
	assert.equal(pager.where(blocks[3].childNodes[0]), null, 'an element only');
	pager.open(edition.ctx, host);
	assert.equal(pager.where(blocks[9]), 5, 'from what is shown');
	pager.show(5);
	assert.equal(pager.where(blocks[9]), 5, 'whichever sheet is shown');
	assert.equal(pager.where(null), null);
	pager.close();
});

test('elementAt() finds the innermost element of the article at a point of the paper', () => {
	const { host, blocks, edition, how } = setUp();
	const pager = createPager(edition, how);
	assert.equal(pager.elementAt(10, 10), null, 'nothing shown');
	pager.open(edition.ctx, host);
	pager.show(4);
	const { box, fit } = expectedFit(edition.ctx.options);
	const left = fit.x + fit.scale * box.left + 5;
	const top = fit.y + fit.scale * box.top;
	assert.equal(pager.elementAt(left, top + 3), blocks[6]);
	assert.equal(pager.elementAt(left, top + fit.scale * 425), blocks[7], 'the block half a column down');
	assert.equal(pager.elementAt(fit.x - 3, top + 3), null, 'off the paper');
	pager.close();
});

test('a browser that cannot count sheets gets one long column: no numbers, no head or foot', () => {
	const { doc, host, edition, how } = setUp({ exact: false });
	const before = pageText(doc);
	const pager = createPager(edition, how);
	const state = pager.open(edition.ctx, host);
	assert.equal(state.mode, MODES.scroll);
	assert.equal(state.sheet, null, 'no sheet number is made up');
	assert.equal(state.exact, false);
	assert.equal(doc.documentElement.getAttribute(PAGER_MARK), 'scroll');
	assert.equal(host.querySelector(`.${PARTS.furniture}`).hasAttribute('hidden'), true);
	assert.deepEqual(Object.values(furniture(host)), ['', '', '', '', '', '']);
	const down = pager.next();
	assert.ok(down.scroll.at > 0, 'next moves the column down');
	assert.equal(pager.first().scroll.at, 0);
	assert.equal(pager.last().scroll.at, pager.state.scroll.end);
	assert.equal(pager.where(doc.querySelector('#b2')), null, 'no sheet is claimed');
	pager.close();
	assert.equal(pageText(doc), before);
});

test('a measure that fails, or leaves no columns, shows nothing, leaves nothing and is logged', () => {
	const { doc, host, log, edition, how } = setUp();
	const before = pageText(doc);
	const failing = createPager(edition, { ...how, measure: () => { throw new Error('no layout'); } });
	assert.equal(failing.open(edition.ctx, host).open, false);
	assert.equal(pageText(doc), before);
	const empty = createPager(edition, { ...how, measure: () => ({ ...LAYOUT, sheets: 0 }) });
	assert.equal(empty.open(edition.ctx, host).open, false);
	assert.equal(pageText(doc), before);
	const codes = log.read().issues.map((issue) => `${issue.code} ${issue.severity}`);
	assert.deepEqual(codes, ['failed:preview error', 'failed:preview warn']);
});

test('a table head paper repeats is copied into the row the measure left for it, out of the flow, and goes with the preview', () => {
	const { win, doc, article, host, layout, ctx, edition, how } = setUp();
	const undo = withCloning(doc);
	try {
		const { table, row, cell } = tableWithRepeat(doc, article);
		win.getComputedStyle = () => ({ getPropertyValue: () => '', fontSize: '16px', lineHeight: '24px' });
		const pager = createPager(edition, { ...how, measure: (given, opts) => ({ ...how.measure(given, opts), repeats: [{ row, table }, { row: null, table }, null] }) });
		pager.open(ctx, host);
		assert.equal(cell.children.length, 1, 'one copy, in the row the measure left (the rest of the list names nothing to draw)');
		const box = cell.children[0];
		assert.equal(box.getAttribute(HEAD_MARK), '');
		assert.equal(box.getAttribute('aria-hidden'), 'true');
		assert.equal(box.hasAttribute('inert'), true);
		const copy = box.firstElementChild;
		assert.equal(copy.localName, 'table');
		assert.equal(copy.getAttribute('class'), 'wide', 'the page\'s rules take the copy as they take the table');
		assert.equal(copy.hasAttribute('id') || copy.querySelectorAll('[id]').length > 0, false, 'no id twice on the page');
		assert.equal(copy.textContent, 'NameValue');
		assert.equal(copy.querySelectorAll('tbody').length, 0, 'the head and nothing else');
		// Out of the flow, the row's size, the type of the table's parent; onto the row (the fake puts a new box at 0,0).
		const style = (name) => [box.style.getPropertyValue(name), box.style.getPropertyPriority(name)];
		assert.deepEqual(style('position'), ['absolute', 'important']);
		assert.deepEqual([style('width')[0], style('height')[0], style('font-size')[0], style('line-height')[0]], ['300px', '30px', '16px', '24px']);
		assert.deepEqual([style('margin-left')[0], style('margin-top')[0]], ['500px', '120px']);
		assert.deepEqual(
			copy.querySelectorAll('th').map((th) => th.style.getPropertyValue('width')),
			['100px', '200px'],
			'every cell as wide as the original\'s',
		);
		assert.equal(layout.measures, 1, 'the layout is not asked for again');
		// Taken down with the preview (the ledger, as for a change of options), drawn again with the next open.
		ctx.ledger.restore();
		assert.equal(cell.children.length, 0);
		pager.open({ ...ctx, ledger: createLedger() }, host);
		assert.equal(cell.children.length, 1);
		pager.close();
		assert.equal(doc.querySelectorAll(`[${HEAD_MARK}]`).length, 0);
	} finally {
		undo();
	}
});

test('a table head that cannot be copied is taken out again and logged; the sheets are still shown', () => {
	const { win, doc, article, host, log, ctx, edition, how } = setUp();
	const undo = withCloning(doc);
	try {
		const { table, row, cell } = tableWithRepeat(doc, article);
		// The copy is in the row when its type is read, and that read fails.
		win.getComputedStyle = (element) => {
			if (element.closest && element.closest(`[${HEAD_MARK}]`)) throw new Error('no style');
			return { getPropertyValue: () => '', fontSize: '16px', lineHeight: '24px' };
		};
		const pager = createPager(edition, { ...how, measure: (given, opts) => ({ ...how.measure(given, opts), repeats: [{ row, table }] }) });
		assert.equal(pager.open(ctx, host).open, true);
		assert.equal(cell.children.length, 0);
		assert.deepEqual(
			log.read().issues.map((issue) => `${issue.code} ${issue.severity}`),
			['failed:preview warn'],
		);
		pager.close();
	} finally {
		undo();
	}
});

test('without describe() the paper has no head or foot, and the preview still works', () => {
	const { host, edition, how } = setUp({ describe: () => null });
	const pager = createPager(edition, how);
	assert.equal(pager.open(edition.ctx, host).open, true);
	assert.deepEqual(Object.values(furniture(host)), ['', '', '', '', '', '']);
	assert.equal(pager.next().sheet, 2);
	pager.close();
});

test('the pane is the host the diagnostics tool listens on, and the pager lets go of it on close', () => {
	const { host, edition, how } = setUp();
	const pager = createPager(edition, how);
	assert.equal(pager.host, null);
	pager.open(edition.ctx, host);
	assertSame(pager.host, host);
	pager.close();
	assert.equal(pager.host, null);
});

test('fitStack: one scale for every shape of sheet, whole in the pane or as wide as it, never larger than life', () => {
	const portrait = sheetBox(paperOf({ paper: 'letter' }), { w: 663, h: 879 }, { top: 0.95 });
	const land = sheetBox({ w: 1056, h: 816 }, { w: 903, h: 639 }, { top: 0.95 });
	const pane = rect(100, 40, 700, 760);
	const whole = fitStack([portrait], pane);
	assert.ok(Math.abs(whole.scale - whole.w / portrait.w) < 1e-12, 'the portrait paper on whole px');
	assert.ok(portrait.h * whole.scale <= 760 - 48 + 1e-9, 'a whole sheet fits the pane, with its edge');
	assert.equal(whole.edge, 24);
	assert.equal(whole.x - 100, 700 - (whole.x - 100) - whole.w, 'in the middle');
	const both = fitStack([portrait, land], pane);
	assert.ok(both.scale <= whole.scale && land.w * both.scale <= 700 - 48 + 1e-9, 'with a landscape sheet in the stack the scale fits it too');
	const wide = fitStack([portrait], pane, SIZES.width);
	assert.ok(wide.scale > whole.scale, 'as wide as the pane: larger');
	assert.ok(wide.w <= 700 - 48 && wide.w >= 700 - 48 - 2, 'the paper as wide as the pane less its edge');
	assert.equal(fitStack([portrait], rect(0, 0, 3000, 3000), SIZES.width).scale, 1, 'never larger than life');
	assert.equal(fitStack([portrait], rect(0, 0, 390, 700), SIZES.width).edge, 12, 'a narrow pane keeps a narrow edge');
});

test("stackRules: the columns wrap into rows of the page's height, spaced by the gap; a unit's rows land on the page's", () => {
	const plain = stackRules({ H: 879, R: 205 });
	assert.match(plain, /html\[data-pe-pager="stack"\] body \{ column-wrap: wrap !important; column-height: 879px !important; height: auto !important; row-gap: 205px !important;/);
	assert.equal(plain.includes('pe-land'), false, 'no unit, no rules for one');
	const units = stackRules({ H: 879, R: 205, landH: 639, shift: 120 });
	assert.match(units, /\.pe-land-body \{ column-wrap: wrap !important; column-height: 639px !important; height: auto !important; row-gap: 240\.015625px !important; \}/, "the page's height less the unit's, and one layout unit more");
	assert.match(units, /\.pe-land\[data-pe-land-i\]::after \{ display: none !important; \}/, 'the keeper off');
	assert.match(units, /\.pe-land \{ position: relative !important; left: -120px !important; \}/, 'moved left: its paper stands centred');
});

test('turnOffered: a button only where a landscape sheet helps, and on every piece turned already', () => {
	const el = (marks = []) => ({ hasAttribute: (name) => marks.includes(name) });
	assert.equal(turnOffered(null), false);
	assert.equal(turnOffered({ kind: 'table', el: el(), scale: { portrait: 1, land: 1 } }), false, 'printed at its own size: nothing to gain');
	assert.equal(turnOffered({ kind: 'code', el: el(), scale: { portrait: 0.998, land: 1 } }), false, 'a hair smaller is full size');
	assert.equal(turnOffered({ kind: 'table', el: el(), scale: { portrait: 0.8, land: 1 } }), true, 'drawn smaller, larger on landscape');
	assert.equal(turnOffered({ kind: 'diagram', el: el(), scale: { portrait: 0.9, land: 0.7 } }), false, 'landscape would draw it smaller still');
	assert.equal(turnOffered({ kind: 'table', el: el(), scale: { portrait: 1, land: 1 }, turned: true }), true, 'turned: to turn it back');
	assert.equal(turnOffered({ kind: 'code', el: el(), scale: { portrait: 1, land: 1 }, unwrap: true }), true, 'set on one line on landscape');
	assert.equal(turnOffered({ kind: 'code', el: el(['data-pe-long']), scale: { portrait: 0.9, land: 0.9 } }), true, 'a listing the portrait sheet wraps');
	assert.equal(turnOffered({ kind: 'formula', el: el(['data-pe-wrap']), scale: { portrait: 1, land: 1 } }), true, 'a formula broken into lines');
	assert.equal(turnOffered({ kind: 'picture', el: el() }), true, 'no records: the engine cannot tell');
});

test('numberBySheet: each piece counted among the pieces of its kind on its own sheet, from its top', () => {
	const of = (kind, sheet) => ({ piece: { kind }, sheet });
	const found = numberBySheet([of('table', 2), of('code', 2), of('table', 2), of('table', 3), of('code', 3)]);
	assert.deepEqual(found.map((entry) => entry.n), [1, 1, 2, 1, 1]);
});

test("the paged mode's wheel turns one sheet for each gesture: a flick's momentum turns nothing more", () => {
	const feed = createWheelTurner();
	const at = (t, deltaY, deltaMode = 0) => feed({ deltaY, deltaX: 0, deltaMode, timeStamp: t });
	assert.equal(at(0, 10), null, 'less than a step');
	assert.equal(at(10, 40), 'next', 'a step');
	const momentum = [];
	for (let t = 20, d = 38; d > 1; t += 8, d *= 0.85) momentum.push(at(t, d));
	assert.deepEqual(momentum.filter(Boolean), [], 'its momentum turns nothing');
	assert.equal(at(1000, 120), 'next', 'a new gesture after a quiet time');
	assert.equal(at(1010, -120), 'previous', 'a turn the other way');
	assert.equal(at(1400, 3, 1), 'next', 'a wheel that counts in lines: three lines are a step');
	assert.equal(at(1500, 0), null);
});

test('the stack: every sheet one under the other; show(n) puts paper n at the top of the pane, its text in its text area', () => {
	const { doc, host, blocks, log, ctx, edition, how } = setUp({ stack: true, rows: true });
	const told = [];
	const pager = createPager(edition, { ...how, onChange: (state) => told.push(state) });
	const state = pager.open(ctx, host);
	assert.deepEqual({ ...state }, { mode: 'stack', sheet: 1, sheets: 6, exact: true, open: true, scroll: null, ms: 0, size: 'whole' });
	assert.equal(doc.documentElement.getAttribute(PAGER_MARK), 'stack');
	assert.equal(host.hasAttribute(STACK_MARK), true, 'the pane is a scroller');
	const style = doc.head.querySelector(`style[${PAGER_MARK}]`);
	assert.match(style.textContent, /column-wrap: wrap !important; column-height: 879px !important; height: auto !important; row-gap: 205px !important;/, "the rows spaced by the paper's margins and the desk between two papers");
	assert.equal(log.read().issues.length, 0, 'the stack matches the measure');
	const drawn = () => host.querySelectorAll(`.${PARTS.frame}`).map((frame) => Number(frame.getAttribute('data-sheet')));
	assert.deepEqual(drawn(), [1, 2, 3], 'only the sheets in the view (the top of sheet 2 shows under sheet 1) and one beyond get a paper');
	const { box } = expectedFit(ctx.options);
	told.length = 0;
	for (const n of [4, 2, 6, 1]) {
		assert.equal(pager.show(n).sheet, n);
		const paper = pager.paper;
		const scale = paper.width / box.w;
		assert.ok(Math.abs(paper.top - (HOST.top + 24)) <= 0.5, `paper ${n} at the top of the pane, below its edge`);
		const frame = host.querySelector(`.${PARTS.frame}[data-sheet="${n}"]`);
		assert.ok(frame, `paper ${n} is drawn`);
		assert.ok(Math.abs(HOST.top + Number.parseFloat(frame.style.getPropertyValue('top')) - host.scrollTop - paper.top) < 0.01, 'where the paper is told to be');
		const first = blocks[2 * (n - 1)].getClientRects()[0];
		assert.ok(Math.abs(first.top - (paper.top + scale * box.top)) < 0.01, `the first text of sheet ${n} at the top of its text area`);
		assert.ok(Math.abs(first.left - (paper.left + scale * box.left)) < 0.01, 'and at its left');
		assert.equal(host.querySelector(`.${PARTS.frame}[data-sheet="${n}"] [data-box="bottomRight"]`).textContent, `${n} / 6`, 'its own number in its foot');
		assert.equal(pager.where(blocks[2 * (n - 1) + 1]), n);
	}
	assert.deepEqual(told.map((one) => one.sheet), [4, 2, 6, 1], 'every move told once');
	assert.ok(drawn().length < 6, 'never every paper at once');
	// Down for a change of options, and back: the same text at the top of the pane.
	pager.show(3);
	const before = host.scrollTop;
	pager.down();
	assert.equal(host.querySelector(`.${PARTS.layer}`).hasAttribute('data-down'), true, 'the papers stay, blank');
	assert.equal(host.hasAttribute(STACK_MARK), true, 'and the pane keeps its scroll');
	assert.equal(pager.keep(ctx, host).mode, 'stack');
	assert.ok(Math.abs(host.scrollTop - before) <= 1, 'the same text at the top of the pane');
	assert.equal(pager.state.sheet, 3);
	pager.close();
	assert.equal(host.hasAttribute(STACK_MARK), false);
	assert.equal(host.childNodes.length, 0, 'nothing left in the pane');
	assert.equal(doc.head.querySelector(`style[${PAGER_MARK}]`), null);
});

test("the reader's place in the stack is the first line at least half in view: it stays at its height when a new break comes under the line above", () => {
	const { host, blocks, layout, ctx, edition, how } = setUp({ stack: true, rows: true });
	// (the pane hears its own scroll, as a browser's does: the fake's elements have no events of their own)
	const heard = new Map();
	host.addEventListener = (type, run) => heard.set(type, run);
	host.removeEventListener = (type) => heard.delete(type);
	const scrollBy = (px) => {
		host.scrollTop += px;
		heard.get('scroll')({ type: 'scroll' });
	};
	// Block 5 (half way down sheet 3) holds two lines: characters 0 to 13 on the first, the rest on the second, 16 px lower.
	const words = blocks[5].childNodes[0];
	const lines = (first, second) => layout.columns.set(words, [{ from: 0, ...first }, { from: 14, ...second }]);
	/** How far a character of block 5 stands under the pane's top, in px of the screen. */
	const under = (offset) => {
		const range = ctx.doc.createRange();
		range.setStart(words, offset);
		range.setEnd(words, offset + 1);
		return range.getClientRects()[0].top - HOST.top;
	};
	const { box } = expectedFit(ctx.options);
	const pager = createPager(edition, how);
	for (const { hidden, kept, what } of [
		{ hidden: 10, kept: 14, what: 'a line with 2 of its 12 px in view is not read there: the place is the line under it' },
		{ hidden: 4, kept: 0, what: 'a line with 8 of its 12 px in view is read there: it is the place' },
	]) {
		lines({ col: 2, y: 422 }, { col: 2, y: 438 });
		pager.open(ctx, host);
		pager.show(3);
		const scale = pager.paper.width / box.w;
		// The pane's top `hidden` px of the paper under the first line's top.
		scrollBy(Math.round(under(0) + hidden * scale));
		assert.ok(under(0) < 0 && under(0) + 12 * scale > 0, 'the first line is cut at the top of the pane');
		const before = under(kept);
		pager.down();
		// The new options break the sheet between the two lines: the first at the foot of sheet 3, the second at the top of sheet 4.
		lines({ col: 2, y: 860 }, { col: 3, y: 2 });
		assert.equal(pager.keep(ctx, host).mode, MODES.stack);
		assert.ok(Math.abs(under(kept) - before) <= 0.5, `${what}: it stays at its height (${before.toFixed(2)} -> ${under(kept).toFixed(2)} px)`);
		pager.down();
	}
	pager.close();
});

/**
 * The stack of setUp() whose last two of six sheets hold only what the edition wrote, as the list of addresses and the
 * closing lines at the end of a long page do, shown from a count's own layout as the options step has it. Besides:
 *   toTop(n)        the reader scrolls sheet n to the top of the pane (by the wheel or the End key: not by the preview's bar)
 *   counted(sheets) the count of an edition whose sheets are shown, a Print's too: down first, then its own layout shown
 *   chosen(sheets, columns)  a choice and its count: the sheets down, a new stay, the page laid out on so many sheets
 *   topOf(n)        the pane's scroll with sheet n at its top
 */
function endingInOurs() {
	const page = setUp({ stack: true, rows: true });
	const { host, blocks, layout, edition } = page;
	const { how, unshow, count } = keeping(page);
	for (const block of blocks.slice(-4)) block.setAttribute(MADE, '');
	const heard = new Map();
	host.addEventListener = (type, run) => heard.set(type, run);
	host.removeEventListener = (type) => heard.delete(type);
	const pager = createPager(edition, how);
	pager.stand(host);
	pager.take(page.ctx, count(layout.sheets));
	const tops = blocks.slice(0, layout.sheets).map((unused, at) => {
		pager.show(at + 1);
		return host.scrollTop;
	});
	pager.show(1);
	return {
		...page, pager, unshow, count, topOf: (n) => tops[n - 1],
		toTop(n) {
			host.scrollTop = tops[n - 1];
			heard.get('scroll')({ type: 'scroll' });
		},
		counted(sheets = layout.sheets) {
			pager.down();
			return pager.take(edition.ctx, count(sheets));
		},
		chosen(sheets = layout.sheets, columns = null) {
			pager.down();
			edition.ctx.ledger.restore();
			edition.ctx = { ...edition.ctx, ledger: createLedger() };
			if (columns) blocks.forEach((block, at) => layout.columns.set(block, columns[at]));
			return pager.take(edition.ctx, count(sheets));
		},
	};
}

test('a reader who has scrolled to a last sheet that holds none of the page\'s text stays there at the count a Print makes, whatever text was read at the last choice', () => {
	// ("where the pane shows no text of the page, there is no place: the scroll kept above […] holds". A choice, a scroll to
	//  the end and Print threw the preview from sheet 52 back to sheet 1.)
	for (const sheet of [5, 6]) for (const choices of [0, 1, 2]) {
		const { host, pager, topOf, toTop, counted, chosen } = endingInOurs();
		for (let made = 0; made < choices; made += 1) chosen();
		assert.deepEqual([host.scrollTop, pager.state.sheet], [0, 1], 'the text at the top of sheet 1 is the place of that choice');
		toTop(sheet);
		assert.equal(pager.state.sheet, sheet);
		for (let press = 0; press < 3; press += 1) {
			assert.equal(counted(), true);
			assert.deepEqual([host.scrollTop, pager.state.sheet, pager.state.sheets], [topOf(sheet), sheet, 6], `sheet ${sheet} after ${choices} choices, print ${press + 1}`);
		}
		// (up again to the page's own text: from there on that is the place)
		toTop(3);
		counted();
		assert.deepEqual([host.scrollTop, pager.state.sheet], [topOf(3), 3]);
		pager.close();
	}
});

test('and so they do where the browser prints by itself, and at a further choice: at the same height where the page has as many sheets, else on the sheet of that number', () => {
	// (the two older ways to lose the place: "the browser's own print, and a further choice, made at the last sheet lose it too")
	const print = endingInOurs();
	print.chosen();
	print.toTop(6);
	print.pager.before();
	assert.equal(print.pager.state.open, false);
	print.win.dispatchEvent(new print.win.Event('afterprint'));
	print.win.runTimers();
	assert.deepEqual([print.pager.state.open, print.host.scrollTop, print.pager.state.sheet], [true, print.topOf(6), 6], 'the browser\'s own print');
	print.pager.close();
	for (const [sheets, on] of [[6, 6], [9, 6], [7, 6], [5, 5], [3, 3]]) {
		const { host, pager, topOf, toTop, chosen } = endingInOurs();
		chosen();
		toTop(6);
		// (the page's own text on the first of the new sheets: the older place would be found there again)
		chosen(sheets, [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2]);
		assert.deepEqual([pager.state.sheets, pager.state.sheet], [sheets, on], `a choice that gives ${sheets} sheets`);
		// (the end of a stack is where the pane can scroll no further: a part of a pixel off a sheet's top)
		assert.ok(Math.abs(host.scrollTop - topOf(on)) <= 1, `a choice that gives ${sheets} sheets: its top at the top of the pane`);
		pager.close();
	}
});

test('a layout that was taken away under the sheets by a count that told nobody keeps the scroll: no place can be read any more, and the one of the last choice is none', () => {
	// ("(a count of the same choices took the layout away: the same scroll will show the same text)")
	const { ctx, host, pager, topOf, toTop, chosen, unshow, count, edition } = endingInOurs();
	chosen();
	toTop(4);
	unshow(ctx);
	assert.equal(pager.take(edition.ctx, count(6)), true);
	assert.deepEqual([host.scrollTop, pager.state.sheet], [topOf(4), 4]);
	pager.close();
});

test('the sheets one at a time: on a sheet that holds none of the page\'s text its number is kept, not the place of an older choice', () => {
	const { host, blocks, layout, ctx, edition, how } = setUp();
	const pager = createPager(edition, how);
	/** A choice: the sheets down, `change` done to the page, and the sheets of the new stay shown. */
	const chosen = (change) => {
		pager.down();
		edition.ctx.ledger.restore();
		edition.ctx = { ...edition.ctx, ledger: createLedger() };
		change();
		return pager.open(edition.ctx, host).sheet;
	};
	pager.open(ctx, host);
	pager.show(4);
	// (sheet 4 holds the seventh and the eighth of the twelve blocks. A choice leaves the seventh out, whose first letter is
	//  the reader's place by then, and has only the edition's own words in the eighth: the sheet's number holds)
	const [read, after] = [blocks[6], blocks[7]];
	const held = after.parentNode;
	assert.equal(chosen(() => {
		held.removeChild(read);
		after.setAttribute(MADE, '');
	}), 4);
	// (the next one has the seventh back, on sheet 2: it was read two choices ago, and the reader is on sheet 4)
	assert.equal(chosen(() => {
		held.insertBefore(read, after);
		layout.columns.set(read, 1);
	}), 4);
	pager.close();
});

test('a stack that does not match the measure is never shown: the difference is logged and the sheets are shown one at a time', () => {
	// A browser that says it wraps columns, and lays them out side by side all the same: the rows are wrong.
	const { doc, host, log, ctx, edition, how } = setUp({ stack: true });
	const pager = createPager(edition, how);
	const state = pager.open(ctx, host);
	assert.equal(state.mode, MODES.sheets);
	assert.equal(state.open, true);
	assert.equal(doc.documentElement.getAttribute(PAGER_MARK), 'sheets');
	assert.equal(host.hasAttribute(STACK_MARK), false);
	assert.equal(doc.head.querySelector(`style[${PAGER_MARK}]`).textContent.includes('column-wrap'), false, "the stack's rules are off again");
	const issues = log.read().issues;
	assert.deepEqual(issues.map((issue) => `${issue.code} ${issue.severity}`), ['preview:stack-mismatch warn']);
	assert.equal(issues[0].data.sheets, 6);
	assert.equal(issues[0].data.first[0].what, 'rows', 'with the numbers: the rows the body holds against the sheets counted');
	assert.equal(pager.next().sheet, 2, 'and the paged mode works');
	pager.close();
	// The rows right and one block on another row than the count's: the same.
	const second = setUp({ stack: true, rows: true });
	const wrong = { el: second.blocks[5], sheet: 1, spans: 1 };
	const other = createPager(second.edition, { ...second.how, measure: (given, opts) => ({ ...second.how.measure(given, opts), blocks: [wrong] }) });
	assert.equal(other.open(second.ctx, second.host).mode, MODES.sheets);
	const issue = second.log.read().issues[0];
	assert.equal(issue.code, 'preview:stack-mismatch');
	assert.deepEqual(issue.data.first[0], { what: 'block', i: 0, tag: 'p', want: [1, 1], got: [3, 3] });
	other.close();
});

test('the turn buttons: one in the right margin for each piece a landscape sheet helps, named by the face, pressed while turned', () => {
	const pieces = (blocks) => [
		{ name: '/p[3]', kind: 'table', el: blocks[2], scale: { portrait: 0.8, land: 1 }, turned: false },
		{ name: '/p[4]', kind: 'table', el: blocks[3], scale: { portrait: 1, land: 1 }, turned: false },
		{ name: '/p[5]', kind: 'code', el: blocks[4], scale: { portrait: 1, land: 1 }, turned: true },
	];
	const { doc, host, edition, how } = setUp({ pieces });
	const pager = createPager(edition, { ...how, turnLabel: (piece, at) => `turn ${piece.kind} ${at.n} on ${at.sheet}`, onTurn: () => {} });
	pager.open(edition.ctx, host);
	const buttons = () => host.querySelectorAll(`.${PARTS.turner}`).map((button) => `${button.getAttribute('aria-label')} ${button.getAttribute('aria-pressed')}`);
	assert.deepEqual(buttons(), [], 'none on sheet 1');
	pager.show(2);
	assert.deepEqual(buttons(), ['turn table 1 on 2 false'], 'the table drawn smaller; none for the one at its own size');
	const button = host.querySelector(`.${PARTS.turner}`);
	assert.equal(button.localName, 'button');
	assert.equal(button.getAttribute('type'), 'button');
	const { box, fit } = expectedFit(edition.ctx.options);
	assert.ok(Math.abs(Number.parseFloat(button.style.getPropertyValue('left')) - (fit.x - HOST.left + fit.w - (box.right * fit.scale) / 2)) < 0.01, 'in the middle of the right margin');
	assert.ok(Math.abs(Number.parseFloat(button.style.getPropertyValue('top')) - (fit.y - HOST.top + box.top * fit.scale)) < 0.01, 'level with the top of its piece');
	pager.show(3);
	assert.deepEqual(buttons(), ['turn code 1 on 3 true'], 'a turned piece, to turn it back: pressed');
	assert.deepEqual(pager.pieceAt('/p[3]'), { kind: 'table', sheet: 2, last: 2, n: 1, offered: true });
	assert.equal(pager.pieceAt('/p[4]').offered, false);
	assert.equal(pager.focusTurn('/p[3]'), true, 'its button takes the focus, on its sheet');
	assert.equal(pager.state.sheet, 2);
	assert.equal(doc.activeElement.getAttribute('data-piece'), '/p[3]');
	assert.equal(pager.focusTurn('/p[4]'), false, 'no button, no focus');
	pager.close();
	assert.equal(host.querySelectorAll(`.${PARTS.turner}`).length, 0);
});

test('the scale the page is drawn at stands beside every transform, in the same rule, however the browser lets the rule be written and in every mode; it goes with the transform', () => {
	// ("A place of the site's own under <body> that takes sizes as they are DRAWN reads every length times this scale
	//  meanwhile: Mermaid lays a drawing out there and sizes each label's box by getBoundingClientRect(), so a diagram first
	//  drawn while the sheets were shown had every box at 0.75 of its label […], and its labels stood cut on the sheets and,
	//  for good, on the reader's own page.")
	for (const [mode, options] of [['sheets', {}], ['stack', { stack: true, rows: true }], ['scroll', { exact: false }]]) for (const sheets of [false, true]) {
		const name = `${mode}, ${sheets ? 'the rule of a style sheet object' : 'the text of the style element'}`;
		const { win, doc, host, ctx, edition, how } = setUp(options);
		const set = sheets ? withSheets(doc) : null;
		const before = pageText(doc);
		const pager = createPager(edition, how);
		assert.equal(pager.open(ctx, host).mode, mode, name);
		const scales = new Set();
		const says = (when) => {
			const { transform, scale, said } = ruleSays(doc);
			assert.ok(transform, `${name}, ${when}: a transform`);
			assert.ok(Number(said) > 0, `${name}, ${when}: a number and nothing else, which the stylesheet divides by`);
			assert.equal(said, scale, `${name}, ${when}: the scale of that very transform`);
			if (set) assert.deepEqual([set.get('transform'), set.get('--pe-shown-scale')[0]], [[transform, 'important'], said], `${name}, ${when}`);
			scales.add(said);
		};
		says('opened');
		for (const n of [3, 6, 2]) {
			pager.show(n);
			says(`at sheet ${n}`);
		}
		// (a smaller window: another scale)
		host.getBoundingClientRect = () => rect(HOST.left, HOST.top, HOST.width / 2, HOST.height / 2);
		win.dispatchEvent({ type: 'resize' });
		says('the window made smaller');
		assert.equal(scales.size, 2, `${name}: one scale for a window, whatever sheet is shown`);
		pager.down();
		assert.deepEqual(ruleSays(doc), { transform: null, scale: null, said: null }, `${name}: down`);
		pager.keep(ctx, host);
		says('shown again');
		pager.close();
		assert.equal(pageText(doc), before, `${name}: closed`);
	}
	// (the stylesheet draws the place a drawing is made in at one over it, and at its own size where nothing is said)
	const sheet = readFileSync(new URL('../../../css/print/_pictures.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	assert.match(sheet, /transform: scale\(calc\(1 \/ var\(--pe-shown-scale, 1\)\)\) !important;/);
});
