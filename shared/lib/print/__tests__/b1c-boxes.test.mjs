/**
 * b1c-boxes.test.mjs: how the rule that gives way (../fit/line-ends.js > letFit) finds the room there is, where the box
 * it asks is no measure of it. The box a table stands in may be one that draws no box at all (display: contents, as some
 * wrappers of a site's own are): its width reads as nothing. And a box may be as wide as what stands in it (an item of a
 * grid or of a flex row, an inline-block, a table in a narrow frame): it grows with what is held, so nothing in it ever
 * sticks out of it, and the box itself runs out of its place. A paragraph in columns has a piece in each, and its one
 * edge is the last column's. In text that runs from right to left a line grows to the left, where nobody looks. And a
 * chip that is said again on every line is wider than the piece that was looked at.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   laid() and grown() give each element the box a browser would: `line` px of room, a letter LETTER px wide. All the
 *   texts are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import lineEnds, { CHIPS, HELD, lineFits } from '../fit/line-ends.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const LETTER = 7;

/** Lays a table out in `line` px, its wrapper displayed as `display` says. Returns the pieces of code in it. */
function laid(display, line) {
	const view = fakeView();
	const { doc, win, text } = view;
	const pieces = ['aa <= bb', 'first <= second'].map((words) => h(doc, 'code', {}, words));
	const table = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, pieces.map((piece) => h(doc, 'td', {}, piece)))));
	const wrapper = h(doc, 'div', {}, table);
	text.appendChild(h(doc, 'div', {}, wrapper));
	const box = (width) => ({ left: 0, right: width, width, top: 0, bottom: 10, height: 10 });
	win.getComputedStyle = (element) => ({ display: element === wrapper ? display : element.localName === 'code' ? 'inline' : 'block', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px' });
	const prototype = Object.getPrototypeOf(doc.body);
	const isBare = (element) => element === wrapper && display === 'contents';
	Object.defineProperty(prototype, 'clientWidth', { configurable: true, get() { return isBare(this) ? 0 : line; } });
	const widthOf = (element) => (element.localName === 'code' ? element.textContent.length * LETTER : element === table ? pieces.reduce((sum, piece) => sum + widthOf(piece), 0) : isBare(element) ? 0 : line);
	prototype.getBoundingClientRect = function read() { return box(widthOf(this)); };
	prototype.getClientRects = function read() { return isBare(this) ? [] : [box(widthOf(this))]; };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	return pieces;
}

test('a table with room for it keeps what is held in it', () => {
	assert.deepEqual(laid('block', 600).map((piece) => piece.hasAttribute(HELD)), [true, true]);
});

test('so does one in a wrapper that draws no box (display: contents)', { todo: 'isTooWide() asks the wrapper for its width, which is 0: every such table is too wide, and all that is held in it is let go' }, () => {
	assert.deepEqual(laid('contents', 600).map((piece) => piece.hasAttribute(HELD)), [true, true]);
});

/** Lays two pieces of code side by side in a row of `line` px whose items are as wide as what cannot be divided in them. */
function grown(line) {
	const view = fakeView();
	const { doc, win, text } = view;
	const pieces = ['one two three four five', 'six seven eight nine te'].map((words) => h(doc, 'code', {}, words));
	const items = pieces.map((piece) => h(doc, 'div', {}, h(doc, 'p', {}, piece)));
	const row = h(doc, 'div', {}, items);
	text.appendChild(row);
	win.getComputedStyle = (element) => ({ display: element === row ? 'grid' : element.localName === 'code' ? 'inline' : 'block', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px' });
	const share = line / items.length;
	// (a track of a grid is never narrower than the longest thing in it that cannot be divided)
	const widthOf = (item) => { const piece = item.querySelector('code'); return Math.max(share, piece.hasAttribute(HELD) && !piece.querySelector('wbr') ? piece.textContent.length * LETTER : 0); };
	const leftOf = (item) => items.slice(0, items.indexOf(item)).reduce((sum, one) => sum + widthOf(one), 0);
	const itemOf = (element) => items.find((item) => item.contains(element));
	const boxOf = (element) => {
		const item = itemOf(element);
		if (!item) return { left: 0, right: line, width: line };
		const left = leftOf(item);
		const width = element.localName === 'code' ? Math.min(element.textContent.length * LETTER, widthOf(item)) : widthOf(item);
		return { left, right: left + width, width };
	};
	const prototype = Object.getPrototypeOf(doc.body);
	Object.defineProperty(prototype, 'clientWidth', { configurable: true, get() { return boxOf(this).width; } });
	prototype.getBoundingClientRect = function read() { return { top: 0, bottom: 10, height: 10, ...boxOf(this) }; };
	prototype.getClientRects = function read() { return [this.getBoundingClientRect()]; };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	return { row, items, pieces, right: Math.max(...items.map((item) => boxOf(item).right)) };
}

test('two pieces of code side by side stay in their row where there is room for both', () => {
	assert.equal(grown(400).right, 400);
});

test('and where there is not they give way: a row whose items grow with what is held runs out of its column', { todo: 'edgeOf() asks the item, which is as wide as the held piece in it: the piece never sticks out of it, and the row goes 22px past its place' }, () => {
	assert.equal(grown(300).right, 300);
});

/** Two lines of code in a paragraph `column` px wide, set once in each of two columns GAP px apart: the piece in the first has `over` px too many. */
function inColumns(column, over) {
	const GAP = 10;
	const view = fakeView();
	const { doc, win, text } = view;
	const code = h(doc, 'code', {}, 'one two three');
	const para = h(doc, 'p', {}, 'Words and ', code, ' and words that go on in the next column.');
	text.appendChild(h(doc, 'div', {}, para));
	win.getComputedStyle = (element) => ({ display: element.localName === 'code' ? 'inline' : 'block', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px' });
	const right = column + over;
	const box = (from, to) => ({ left: from, right: to, width: to - from, top: 0, bottom: 10, height: 10 });
	const prototype = Object.getPrototypeOf(doc.body);
	// (what a browser says of a paragraph in two columns: a box in each, and one round both)
	prototype.getClientRects = function read() { return this === para ? [box(0, column), box(column + GAP, 2 * column + GAP)] : this === code ? [box(20, code.hasAttribute(HELD) ? right : column)] : [box(0, 2 * column + GAP)]; };
	prototype.getBoundingClientRect = function read() { const all = this.getClientRects(); return box(all[0].left, all[all.length - 1].right); };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	return code;
}

test('in a paragraph in two columns a piece that fits its column stays held', () => {
	assert.equal(inColumns(120, 0).hasAttribute(HELD), true);
});

test('and one that is wider than its column gives way, before it is printed over the next column', { todo: 'edgeOf() asks for the one box round both parts of the paragraph: the right edge of the first column is not seen (made up: no page of the five sites has author\'s columns)' }, () => {
	assert.equal(inColumns(120, 30).hasAttribute(HELD) && !inColumns(120, 30).querySelector('wbr'), false);
});

/** A paragraph `line` px wide whose text runs from `direction`, with a piece of code that has `over` px too many: they stand past the end of its line. */
function towards(direction, line, over) {
	const view = fakeView();
	const { doc, win, text } = view;
	const code = h(doc, 'code', {}, 'one two three');
	text.appendChild(h(doc, 'div', { dir: direction }, h(doc, 'p', {}, code)));
	win.getComputedStyle = (element) => ({ display: element.localName === 'code' ? 'inline' : 'block', direction, paddingLeft: '0px', paddingRight: '0px', borderLeftWidth: '0px', borderRightWidth: '0px' });
	const box = (from, to) => ({ left: from, right: to, width: to - from, top: 0, bottom: 10, height: 10 });
	const wide = () => (code.hasAttribute(HELD) && !code.querySelector('wbr') ? line + over : line);
	const prototype = Object.getPrototypeOf(doc.body);
	prototype.getClientRects = function read() { return [this !== code ? box(0, line) : direction === 'rtl' ? box(line - wide(), line) : box(0, wide())]; };
	prototype.getBoundingClientRect = function read() { return this.getClientRects()[0]; };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	const [{ left, right }] = code.getClientRects();
	return Math.max(-left, right - line);
}

test('a piece wider than its line gives way in text that runs to the right', () => {
	assert.equal(towards('ltr', 120, 45), 0);
});

test('and in text that runs to the left, where it goes past the left edge', { todo: 'sticksOut() asks for the right edge alone: in a narrow box a piece of code goes 45px, a formula 100px past the left edge of the column, and off the sheet (made up: no page of the five sites has such a piece in text that runs to the left)' }, () => {
	assert.equal(towards('rtl', 120, 45), 0);
});

test('a chip said again on every line still fits its line', { todo: 'markChips() comes after letFit(): the padding it adds to a part that ends with its line goes past the column, by up to 4px at 4 widths of 64' }, () => {
	const LINE = 200;
	const view = fakeView();
	const { doc, win, text } = view;
	const code = h(doc, 'code', {}, 'aaaaaaaa_bbbbbbbb_cccccc, dddddddd_eeeeeeee_ffff');
	const para = h(doc, 'p', {}, code);
	text.appendChild(para);
	win.getComputedStyle = (element) => ({ display: element.localName === 'code' ? 'inline' : 'block', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px' });
	const box = (right) => ({ left: 0, right, width: right, top: 0, bottom: 10, height: 10 });
	// (two lines: the first ends 1px before the edge, and 3.5px further once its padding is said on it too)
	const rightOf = () => LINE - 1 + (code.hasAttribute(CHIPS) ? 3.5 : 0);
	const prototype = Object.getPrototypeOf(doc.body);
	prototype.getClientRects = function read() { return this === code ? [box(rightOf()), box(90)] : [box(LINE)]; };
	prototype.getBoundingClientRect = function read() { return this === code ? box(rightOf()) : box(LINE); };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.ok(rightOf() <= LINE, `${rightOf() - LINE}px past the line`);
});
