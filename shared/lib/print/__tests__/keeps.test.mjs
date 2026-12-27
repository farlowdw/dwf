/**
 * keeps.test.mjs: the marks of running text (../measure/keeps.js): which paragraph is a run-in title, which
 * pieces are never split, what a paragraph is kept with and what it is free of, what is looked through to find
 * it (a wrapper, an element that draws nothing), the one line under a heading, a title set as a list, the
 * pictures on lines of their own in a paragraph, lists and rows; that reading writes nothing, that every mark goes through the ledger, and that
 * every mark has its rule in the stylesheet.
 * The page is laid out by hand: a paragraph is as high as its lines (20 px each). What the marks do to a sheet
 * needs a real browser: the lab's audits and proofs show that.
 * Run with `node --test shared/lib/print/__tests__/keeps.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new kind of mark gets its cases here: what stands on the page, what is marked, what is not.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARKS } from '../measure/marks.js';
import { GONE, keepWith, readSolid, TEXT_MARKS, writeSolid } from '../measure/keeps.js';
import { MADE } from '../page.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { letGo, notsOf, rulesOf, said, weight } from './printCss.mjs';

/** Px: a line of the made-up page's text; its column; a sheet's text height as a share of the column. */
const LINE = 20;
const COLUMN = 600;
const SHEET = 1.3;

/** Gives an element a place and a size, as a browser that laid the page out would. */
function lay(el, height, { top = 0, left = 0, width = COLUMN, display = 'block', ...look } = {}) {
	const box = { top, left, width, height, right: left + width, bottom: top + height };
	el.offsetHeight = height;
	el.getBoundingClientRect = () => box;
	el.getClientRects = () => [box];
	el.laid = { display, lineHeight: `${LINE}px`, backgroundColor: 'rgba(0, 0, 0, 0)', ...look };
	return el;
}

/** The boxes of so many full lines of text, the first of them `top` px down. */
const linesOf = (count, top = 0) => Array.from({ length: count }, (_, at) => ({ left: 0, right: COLUMN, width: COLUMN, top: top + at * LINE, bottom: top + (at + 1) * LINE, height: LINE }));

/** An empty page, with what builds its blocks: each block stands in the page's text in the order it is made. */
function page() {
	const view = fakeView();
	const { doc, text, win } = view;
	text.textContent = '';
	win.getComputedStyle = (el) => el.laid || { display: 'inline', lineHeight: `${LINE}px` };
	doc.createRange = () => ({
		selectNodeContents(node) { this.node = node; },
		getClientRects() { return this.node.boxes || linesOf(1); },
	});
	const made = (tag, attributes, children, height, how) => lay(h(doc, tag, attributes, ...children), height, how);
	/** A paragraph of so many lines, its first words on every one of them. */
	const para = (lines, ...children) => {
		const el = made('p', {}, children.length ? children : ['Some words of a text.'], lines * LINE);
		if (el.firstChild.nodeType === 3 && !el.firstChild.boxes) el.firstChild.boxes = linesOf(Math.round(lines));
		return el;
	};
	const put = (el) => { text.appendChild(el); return el; };
	const build = {
		p: para,
		box: (height, tag = 'div') => made(tag, {}, ['in a box'], height),
		head: (level) => made(`h${level}`, {}, ['A heading'], 30),
		formula: (height = 40) => made('span', { class: 'katex-display' }, [], height),
		inline: () => made('span', { class: 'katex' }, ['x = 1'], LINE, { display: 'inline' }),
		picture: (height = 200, top = 0) => made('img', { src: 'a.png' }, [], height, { top, display: 'inline' }),
		figure: () => made('p', { [MARKS.figure]: '' }, [made('img', { src: 'b.png' }, [], 200)], 200),
		lead: () => made('p', { [MARKS.lead]: '' }, [h(doc, 'strong', {}, 'A label')], LINE),
		empty: (tag = 'a', attributes = { id: 'name' }) => made(tag, attributes, [], 0, { display: 'inline' }),
		br: () => made('br', {}, [], LINE, { width: 0, display: 'inline' }),
		/** Words that stand on so many full lines, the first of them `top` px down. */
		words: (lines, top = 0, says = 'Some words of a text.') => Object.assign(doc.createTextNode(says), { boxes: linesOf(lines, top) }),
		h: (tag, ...children) => h(doc, tag, {}, ...children),
		quote: (...children) => made('blockquote', {}, children, 100),
		list: (tag, items, how) => made(tag, {}, items, items.length * LINE, how),
	};
	const ctx = view.contextFor();
	return {
		...build,
		text,
		ctx,
		/** Puts blocks into the page's text. */
		add: (...blocks) => { blocks.forEach((block) => put(typeof block === 'string' ? doc.createTextNode(block) : block)); return blocks; },
		/** Reads, then writes, and gives back what the page says of an element: its marks by their short names. */
		mark() {
			const before = pageText(doc);
			const found = readSolid(ctx, COLUMN, SHEET);
			assert.equal(ctx.ledger.size, 0, 'reading writes nothing');
			assert.equal(pageText(doc), before, 'reading leaves the page as it is');
			writeSolid(ctx, found);
			return { before, after: () => { ctx.ledger.restore(); return pageText(doc); } };
		},
		doc,
	};
}

const isKept = (el) => el.hasAttribute(TEXT_MARKS.next);
const isWhole = (el) => el.hasAttribute(MARKS.solid);
const isEmpty = (el) => el.hasAttribute(TEXT_MARKS.empty);

test('a run-in title leads the block under it: bold, then italics or a formula and italics, with a few plain characters', () => {
	const view = fakeView();
	const { doc, text } = view;
	const strong = () => h(doc, 'strong', {}, 'Exercise 1.2.');
	const em = (words = 'A name') => h(doc, 'em', {}, words);
	const formula = () => h(doc, 'span', { class: 'katex' }, 'x');
	const titles = {
		'bold and italics': h(doc, 'p', {}, strong(), ' ', em()),
		'bold, a formula and italics': h(doc, 'p', {}, strong(), ' ', formula(), ' ', em()),
		'with a source in brackets': h(doc, 'p', {}, strong(), ' ', em(), ' (some book, page 12)'),
	};
	const others = {
		'bold and a formula, no italics': h(doc, 'p', {}, strong(), formula()),
		'a sentence that starts in bold': h(doc, 'p', {}, strong(), ' is a word, and ', em(), ' another.'),
		'more than a few plain characters': h(doc, 'p', {}, strong(), em(), ` ${'x'.repeat(41)}`),
		'something else in it': h(doc, 'p', {}, strong(), em(), h(doc, 'code', {}, 'x')),
		'italics first': h(doc, 'p', {}, em(), strong()),
	};
	for (const para of [...Object.values(titles), ...Object.values(others)]) text.appendChild(para);
	const last = h(doc, 'p', {}, strong(), em());
	const item = h(doc, 'li', {}, last);
	text.appendChild(h(doc, 'ul', {}, item));
	const before = pageText(doc);
	const ctx = view.contextFor();
	for (const para of keepWith.find(ctx)) keepWith.apply(para, ctx);
	for (const [name, para] of Object.entries(titles)) {
		assert.ok(para.hasAttribute(MARKS.lead), name);
		assert.deepEqual(keepWith.facts(para), { mark: MARKS.lead, why: 'a run-in title before a block' });
	}
	for (const [name, para] of Object.entries(others)) assert.ok(!para.hasAttribute(MARKS.lead), name);
	assert.ok(!last.hasAttribute(MARKS.lead), 'nothing stands under it in its box');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a piece of text of two or three lines is never split; one line, four lines, a figure, a table\'s cell and the edition\'s own are left alone', () => {
	const at = page();
	const [one, two, three, tall, four] = at.add(at.p(1), at.p(2), at.p(3), at.p(3.5), at.p(4));
	const figure = at.figure();
	const cell = at.p(2);
	const ours = at.p(2);
	const caption = at.box(2 * LINE, 'figcaption');
	const term = at.box(3 * LINE, 'dd');
	at.add(figure, lay(h(at.doc, 'table', {}, h(at.doc, 'td', {}, cell)), 100), lay(h(at.doc, 'div', { [MADE]: '' }, ours), 100), lay(h(at.doc, 'div', { class: 'pe-end' }, at.p(2)), 100));
	at.add(lay(h(at.doc, 'figure', {}, caption), 100), lay(h(at.doc, 'dl', {}, term), 100));
	at.mark();
	assert.deepEqual([one, two, three, tall, four].map(isWhole), [false, true, true, true, false], 'a line with a tall formula in it makes three lines a little higher');
	assert.deepEqual([figure, cell, ours, caption, term].map(isWhole), [false, false, false, true, true]);
	assert.equal(at.text.querySelectorAll(`[${MARKS.solid}]`).length, 5);
});

test('two lines kept with what follows need no mark where a break is free before them; at the start of a box they stay whole', () => {
	const at = page();
	const [first, , , two, , three, , , under] = at.add(at.p(2), at.formula(), at.p(4), at.p(2), at.formula(), at.p(3), at.formula(), at.head(2), at.p(2), at.formula());
	const opener = at.p(2);
	const afterLine = at.p(2);
	at.add(at.quote(opener, at.formula()), at.quote(at.p(1), at.formula(), at.p(1), at.empty(), afterLine, at.formula()));
	const chained = at.p(2);
	at.add(at.quote(at.head(4), at.p(1), chained, at.formula()));
	at.mark();
	assert.ok([first, two, three, under, opener, afterLine, chained].every(isKept));
	assert.ok(!isWhole(two) && !isWhole(under), 'a break is free before them: they move over whole by themselves');
	assert.ok(isWhole(three), 'three lines are parted 2 + 1');
	assert.ok(isWhole(first) && isWhole(opener), 'nothing before them: the browser would tear their last line off');
	assert.ok(isWhole(chained), 'all that stands before them is kept with them, from the start of the box on');
	assert.ok(!isWhole(afterLine), 'a line of text before them that is not kept with them');
});

test('two lines right under the names of a set\'s tabs stay whole as at the start of a box: the names are held to them', () => {
	const at = page();
	const over = (name) => lay(h(at.doc, 'div', { class: name, [MADE]: '' }, 'One Two'), LINE, { display: 'flex' });
	const [under, after] = [at.p(2), at.p(2)];
	at.add(at.quote(over('pe-tabs-strip'), under, at.formula()), at.quote(over('pe-note'), after, at.formula()));
	at.mark();
	assert.ok(isKept(under) && isKept(after));
	assert.ok(isWhole(under), 'no break is free before them: the browser would tear their last line off');
	assert.ok(!isWhole(after), 'after anything else of the edition\'s there is one');
});

test('a paragraph is kept with the block after it when it ends like a lead-in, is one line, or the block is no more than a line; else it is free', () => {
	const cases = [
		['four lines that announce nothing, before a list', (at) => [at.p(4), at.box(200, 'ul')], false],
		['two lines that announce nothing, before a box', (at) => [at.p(2), at.box(200)], false],
		['four lines and a colon', (at) => [at.p(4, 'These are the steps:'), at.box(200, 'ol')], true],
		['a colon set in bold', (at) => [at.p(4, 'These are ', at.h('strong', 'the steps:'), ' '), at.box(200, 'pre')], true],
		['a dash', (at) => [at.p(4, 'And so \u2014'), at.box(200)], true],
		['a colon in the middle', (at) => [at.p(4, 'Two things: this and that.'), at.box(200)], false],
		['a formula after the colon', (at) => [at.p(4, 'We have: ', at.inline()), at.box(200)], false],
		['one line', (at) => [at.p(1), at.box(200)], true],
		['a block of one line', (at) => [at.p(6), at.box(40)], true],
		['one line, before a box with a title of its own', (at) => [at.p(1), lay(h(at.doc, 'div', { class: 'theme-admonition' }, 'a note'), 200)], false],
		['one line and a colon, before such a box', (at) => [at.p(1, 'A note on it:'), lay(h(at.doc, 'div', { class: 'theme-admonition' }, 'a note'), 200)], true],
		['one line, before an open dropdown', (at) => [at.p(1), at.box(200, 'details')], false],
		['one line, before a closed one', (at) => [at.p(1), at.box(LINE, 'details')], true],
		['a displayed formula', (at) => [at.p(6), at.formula()], true],
		['a box that holds only a displayed formula', (at) => [at.p(6), lay(h(at.doc, 'div', {}, at.formula()), 60)], true],
		['a picture', (at) => [at.p(6), at.figure()], true],
		['more text', (at) => [at.p(1), at.p(6)], false],
		['more text after a colon', (at) => [at.p(2, 'He said:'), at.p(6)], true],
		['a heading', (at) => [at.p(1), at.head(2)], false],
		['a heading after a colon', (at) => [at.p(2, 'Three kinds:'), at.head(3)], true],
		['a rule', (at) => [at.p(1), at.box(1, 'hr')], false],
		['the edition\'s end matter', (at) => [at.p(1), lay(h(at.doc, 'section', { class: 'pe-end' }, 'x'), 100)], false],
		['nothing', (at) => [at.p(1, 'The end:')], false],
		['loose words in the same box', (at) => [at.p(1), 'some words'], false],
	];
	for (const [name, blocks, kept] of cases) {
		const at = page();
		const [para] = at.add(...blocks(at));
		const { before, after } = at.mark();
		assert.equal(isKept(para), kept, name);
		assert.equal(after(), before, `${name}: the page is given back`);
	}
});

test('what prints after a paragraph is looked for past the end of a box with no look of its own, and inside the next one', () => {
	const wrap = (at, look, ...children) => lay(h(at.doc, 'div', {}, ...children), 100, look);
	const cases = [
		['the last line of a wrapper, a box after it', {}, true],
		['of a box with an edge', { borderTopWidth: '1px' }, false],
		['of a box with a ground', { backgroundColor: 'rgb(240, 240, 240)' }, false],
		['of a box with room inside', { paddingBottom: '8px' }, false],
	];
	for (const [name, look, kept] of cases) {
		const at = page();
		const line = at.p(1);
		at.add(wrap(at, look, at.p(3), wrap(at, {}, line)), at.box(200));
		at.mark();
		assert.equal(isKept(line), kept, name);
	}
	const at = page();
	const item = at.p(1);
	at.add(lay(h(at.doc, 'ul', {}, lay(h(at.doc, 'li', {}, item), LINE)), LINE), at.box(200));
	const [before, , announced] = at.add(at.p(1), wrap(at, {}, at.p(5)), at.p(4), wrap(at, {}, at.formula()));
	const inside = at.p(1);
	const [head] = at.add(at.head(2), wrap(at, {}, inside, at.p(5)));
	at.mark();
	assert.ok(!isKept(item), 'an item is no wrapper');
	assert.ok(!isKept(before), 'the wrapper after it opens with text');
	assert.ok(isKept(announced), 'and this one with a formula');
	assert.ok(!isKept(head) && isKept(inside), 'the one line under a heading, in a wrapper');
});

test('a thing that stands beside another in a row is not kept with it', () => {
	const at = page();
	const [inRow, inGrid, inColumn] = [at.p(1), at.p(1), at.p(1)];
	at.add(lay(h(at.doc, 'div', {}, inRow, at.box(60)), 60, { display: 'flex', flexDirection: 'row' }));
	at.add(lay(h(at.doc, 'div', {}, inGrid, at.box(60)), 60, { display: 'grid' }));
	at.add(lay(h(at.doc, 'div', {}, inColumn, at.box(60)), 80, { display: 'flex', flexDirection: 'column' }));
	at.mark();
	assert.deepEqual([inRow, inGrid, inColumn].map(isKept), [false, false, true]);
});

test('an element that draws nothing between two blocks goes with the block after it, and a keep reaches across it', () => {
	const at = page();
	const label = h(at.doc, 'span', { class: 'page-mark__label' }, '12');
	const mark = lay(h(at.doc, 'span', { class: 'page-mark' }, label), 0, { display: 'inline' });
	const [free, anchor, list, second, place, text, one, other, block] = at.add(at.p(4), at.empty(), at.box(200, 'ul'), at.p(4), mark, at.p(4), at.p(1), at.empty('span', {}), at.box(200));
	at.mark();
	assert.ok(!isKept(free), 'the anchor is not the thing announced');
	assert.ok(isEmpty(anchor) && isEmpty(place) && isEmpty(other));
	assert.ok(isKept(one), 'one line before a block, the anchor between them passed over');
	assert.ok(![list, second, text, block].some((el) => isKept(el) || isEmpty(el)));
	const line = page();
	const inText = line.empty();
	const inItem = line.empty();
	const alone = line.empty();
	line.add(line.p(2, 'Some ', inText, 'words'), lay(h(line.doc, 'ul', {}, lay(h(line.doc, 'li', {}, inItem, 'words'), LINE)), LINE), line.p(2), alone);
	line.mark();
	assert.ok(![inText, inItem, alone].some(isEmpty), 'one in a line of text, before the words of an item, or at the end of a box stays as it is');
	const heads = page();
	const [between, under] = [heads.empty(), heads.empty()];
	heads.add(heads.head(3), between, heads.head(3), under, heads.head(4), heads.p(4));
	heads.mark();
	assert.deepEqual([between, under].map(isEmpty), [false, true], 'a list of headings keeps its breaks; a heading and the one under it stay together');
});

test('what draws nothing right before a block that opens a new sheet by a rule has no box: it could stand on a sheet of its own', () => {
	const at = page();
	const isGone = (el) => el.getAttribute(TEXT_MARKS.empty) === GONE;
	// (a main heading with each section on a new sheet: the stylesheet's rule, as the browser gives it back)
	const opener = () => lay(at.head(2), 30, { breakBefore: 'page' });
	const [, one, , , first, second, third, , , stays, , , old] = at.add(
		at.p(4), at.empty(), opener(),
		at.p(4), at.empty('div', {}), at.empty('p', {}), at.empty('span', {}), opener(),
		at.p(4), at.empty(), at.head(2),
		at.p(4), at.empty(), lay(at.head(2), 30, { breakBefore: 'auto', pageBreakBefore: 'always' }),
	);
	const said = [];
	at.ctx.log.step = (name, ms, data) => { said.push([name, data]); };
	at.mark();
	assert.deepEqual([one, first, second, third, old].map(isGone), [true, true, true, true, true], 'one, and each of three in a row; a break written the old way counts');
	assert.ok(isEmpty(stays) && !isGone(stays), 'before a heading that opens no sheet it is the block of no size it was');
	assert.equal(said[0][1].gone, 5, 'the log says how many');
	// (inside a box with no look of its own, at its end: what prints after the box is what counts)
	const boxed = page();
	const inBox = boxed.empty();
	const wrapper = lay(h(boxed.doc, 'div', {}, boxed.p(4), inBox), 4 * LINE);
	boxed.add(wrapper, lay(boxed.head(2), 30, { breakBefore: 'page' }));
	boxed.mark();
	assert.ok(isGone(inBox), 'at the end of a wrapper, before the heading after the wrapper');
	// (while a layout stands a sheet is a column, and the break is written so; a box whose first thing asks for the
	// break asks for it; a keep is no break; one in a line of text is left alone whatever follows)
	const other = page();
	const inText = other.empty();
	const section = lay(h(other.doc, 'section', {}, lay(other.head(2), 30, { breakBefore: 'page' }), other.p(4)), 30 + 4 * LINE, { borderTopWidth: '1px' });
	const [, column, , , inFront, , , kept] = other.add(
		other.p(4), other.empty(), lay(other.head(2), 30, { breakBefore: 'column' }),
		other.p(4), other.empty(), section,
		other.p(4), other.empty(), lay(other.head(2), 30, { breakBefore: 'avoid' }),
		other.p(2, 'Some ', inText, 'words'), lay(other.head(2), 30, { breakBefore: 'page' }),
	);
	other.mark();
	assert.deepEqual([column, inFront, kept].map(isGone), [true, true, false]);
	assert.ok(isEmpty(kept) && !isEmpty(inText));
	// (a box of no height that holds something of no size is no element that draws nothing for the walk, and one
	// that is the first thing in its box has nothing before it: before a heading that opens a sheet both go; one
	// that holds something with a size, or words, or that the edition made, stays; and so does all of it before a
	// heading that opens none)
	const held = page();
	const anchorIn = () => lay(h(held.doc, 'p', {}, held.empty()), 0);
	const [, holds, , , firstInBox, , , withSize, , , ours, , , loose, , , plain] = held.add(
		held.p(4), anchorIn(), lay(held.head(2), 30, { breakBefore: 'page' }),
		held.p(4), lay(h(held.doc, 'div', {}, held.empty(), lay(held.head(2), 30, { breakBefore: 'page' })), 30, { borderTopWidth: '1px' }), held.p(4),
		held.p(4), lay(h(held.doc, 'div', {}, lay(h(held.doc, 'span', {}), 12, { width: 12, display: 'inline' })), 0), lay(held.head(2), 30, { breakBefore: 'page' }),
		held.p(4), lay(h(held.doc, 'div', { class: 'pe-probe' }), 0), lay(held.head(2), 30, { breakBefore: 'page' }),
		held.p(4), anchorIn(), lay(held.head(3), 30),
		held.p(4), anchorIn(), held.head(2),
	);
	held.mark();
	assert.ok(isGone(holds), 'a paragraph with nothing but an anchor in it');
	assert.ok(isGone(firstInBox.firstChild), 'the first thing in a box, before the heading the box opens with');
	assert.deepEqual([withSize, ours, loose, plain].map((el) => el.hasAttribute(TEXT_MARKS.empty)), [false, false, false, false]);
	const words = page();
	const [, behind] = words.add(words.p(4), lay(h(words.doc, 'p', {}, words.empty()), 0), 'loose words', lay(words.head(2), 30, { breakBefore: 'page' }));
	words.mark();
	assert.ok(!behind.hasAttribute(TEXT_MARKS.empty), 'behind loose words it is not the thing before the heading');
	// (the mark goes as every mark does)
	const back = page();
	const [, gone] = back.add(back.p(4), back.empty(), lay(back.head(2), 30, { breakBefore: 'page' }));
	const { before: was, after } = back.mark();
	assert.ok(isGone(gone));
	assert.equal(after(), was, 'the ledger takes the mark off again');
});

test('a line break between a kept paragraph and its block goes; one after a paragraph that is free stays', () => {
	const at = page();
	const [one, after, , four, stays] = at.add(at.p(1), at.br(), at.box(200, 'table'), at.p(4), at.br(), at.box(200, 'table'));
	const [head, under] = at.add(at.head(2), at.br(), at.p(4));
	at.mark();
	assert.ok(isKept(one) && isEmpty(after));
	assert.ok(!isKept(four) && !isEmpty(stays), 'an author\'s blank line');
	assert.ok(!isKept(head) && isEmpty(under), 'a heading is kept by the stylesheet');
});

test('one line alone under a heading, a label or a run-in title stays with what follows it, unless that closes the section', () => {
	const cases = [
		['one line, then text', (at) => [at.head(2), at.p(1), at.p(6)], true],
		['two lines, then text', (at) => [at.head(2), at.p(2), at.p(6)], false],
		['one line, then a heading under it', (at) => [at.head(2), at.p(1), at.head(3)], true],
		['one line, then a heading of its level', (at) => [at.head(3), at.p(1), at.head(3)], false],
		['one line, then a higher heading', (at) => [at.head(3), at.p(1), at.head(2)], false],
		['one line, then a rule', (at) => [at.head(3), at.p(1), at.box(1, 'hr')], false],
		['a label, one line, text', (at) => [at.lead(), at.p(1), at.p(6)], true],
		['a label, one line, any heading', (at) => [at.lead(), at.p(1), at.head(6)], false],
		['a label, one line, the next label', (at) => [at.lead(), at.p(1), at.lead()], false],
		['a heading, one line, a label under it', (at) => [at.head(4), at.p(1), at.lead()], true],
		['a formula, then text', (at) => [at.head(2), at.formula(40), at.p(6)], true],
		['a formula of many lines', (at) => [at.head(2), at.formula(300), at.p(6)], false],
		['a quotation of one line, then text', (at) => [at.head(2), at.quote(at.p(1)), at.p(6)], true],
		['a closed dropdown, then text', (at) => [at.head(2), at.box(LINE, 'details'), at.p(6)], true],
		['a box of two lines, then text', (at) => [at.head(2), at.box(2 * LINE), at.p(6)], false],
		['a heading, then its text', (at) => [at.head(2), lay(at.head(3), LINE), at.p(6)], false],
	];
	for (const [name, blocks, kept] of cases) {
		const at = page();
		const [, under] = at.add(...blocks(at));
		at.mark();
		assert.equal(isKept(under), kept, name);
	}
	const at = page();
	const [anchor, line] = [at.empty(), at.p(1)];
	at.add(at.head(2), anchor, line, at.p(6));
	const opener = at.p(1);
	const quote = at.quote(opener, at.p(6));
	at.add(at.head(3), quote);
	at.mark();
	assert.ok(isKept(line) && isEmpty(anchor), 'an anchor between the heading and its line is passed over');
	assert.ok(isKept(opener) && !isKept(quote), 'the line that opens a quotation stays with the rest of it');
});

test('a title set as a list, one item that is all bold label or run-in title, leads the text under it as a heading does', () => {
	const bold = (at) => at.h('strong', 'A title');
	const cases = [
		['a label', (at) => [at.h('li', bold(at))], true],
		['a label in a paragraph', (at) => [at.h('li', at.h('p', bold(at)))], true],
		['a run-in title', (at) => [at.h('li', bold(at), ' ', at.h('em', 'and more of it'))], true],
		['a point that starts in bold', (at) => [at.h('li', bold(at), ': words of a text')], false],
		['two items', (at) => [at.h('li', bold(at)), at.h('li', bold(at))], false],
		['words', (at) => [at.h('li', 'One point.')], false],
		['nothing', () => [], false],
	];
	for (const [name, items, kept] of cases) {
		const at = page();
		const [list, line] = at.add(at.list('ol', items(at)), at.p(1), at.p(6));
		const { before, after } = at.mark();
		assert.deepEqual([isKept(list), isKept(line)], [kept, kept], `${name}, with one line under it and text after that`);
		assert.equal(after(), before);
	}
	const at = page();
	const title = () => at.list('ol', [at.h('li', bold(at))]);
	const [first, line, second, , bare, , last] = at.add(title(), at.p(1), title(), at.p(6), title(), at.head(3), title());
	at.mark();
	assert.deepEqual([first, second, bare, last].map(isKept), [true, true, false, false], 'one before a heading, and the last one, have nothing under them');
	assert.ok(!isKept(line), 'one line between two titles is all there is under the first');
});

test('a line made high by a formula is still one line; words on two lines are not', () => {
	const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
	const formulaOf = (at, place) => {
		const base = h(at.doc, 'span', { class: 'base' });
		base.getBoundingClientRect = () => place;
		return lay(h(at.doc, 'span', { class: 'katex' }, base), place.height, { display: 'inline' });
	};
	const tall = page();
	const words = tall.doc.createTextNode('We set');
	words.boxes = [box(0, 15, 60, 20)];
	const [, line] = tall.add(tall.head(2), tall.p(2.5, words, formulaOf(tall, box(64, 0, 90, 50))), tall.p(6));
	tall.mark();
	assert.ok(isKept(line));
	const two = page();
	const long = two.doc.createTextNode('We set a thing that needs two lines');
	long.boxes = [box(0, 0, 590, 20), box(0, 20, 80, 20)];
	const [, lines] = two.add(two.head(2), two.p(2.5, long, formulaOf(two, box(84, 14, 90, 30))), two.p(6));
	two.mark();
	assert.ok(!isKept(lines));
});

test('a picture that opens its paragraph is a block of its own where much text follows it; a short text stays with it', () => {
	const at = page();
	const withPicture = (above, under) => lay(h(at.doc, 'p', {}, at.picture(above), at.br(), at.words(under, above)), above + under * LINE);
	const [short, long, high] = at.add(withPicture(200, 2), withPicture(200, 6), withPicture(450, 2));
	const sign = lay(h(at.doc, 'p', {}, lay(h(at.doc, 'img', { src: 's.png' }), 16), at.br(), 'words'), 6 * LINE);
	at.add(sign);
	at.mark();
	const opens = (para) => para.firstElementChild.hasAttribute(TEXT_MARKS.opens);
	assert.deepEqual([short, long, high, sign].map(opens), [false, true, true, false], 'six lines under it; a whole over half a sheet; a sign in the line is no picture');
	assert.deepEqual([short, long, high, sign].map(isWhole), [true, false, false, false]);
});

/**
 * A paragraph of words and pictures, laid out: a number is so many lines of words, 'p200' a picture 200 px high on
 * a line of its own (6 px of the line hang under it), 'p200+' one with words beside it on its line, 'a200' one in
 * a link. With `breaks` a line break stands after each part but the last, as an author writes it; without, a
 * picture is as wide as the column.
 */
function mixed(at, breaks, ...parts) {
	const children = [];
	let y = 0;
	parts.forEach((part, k) => {
		if (typeof part === 'number') {
			children.push(at.words(part, y));
			y += part * LINE;
		} else {
			const height = Number.parseInt(part.slice(1), 10);
			const picture = at.picture(height, y);
			children.push(part.startsWith('a') ? h(at.doc, 'a', { href: '#' }, picture) : picture);
			y += height;
			if (part.endsWith('+')) {
				const words = at.doc.createTextNode('beside it');
				words.boxes = [{ left: 300, right: 400, width: 100, top: y - LINE + 4, bottom: y + 4, height: LINE }];
				children.push(words);
			}
			y += 6;
		}
		if (breaks && k + 1 < parts.length) children.push(at.br());
	});
	return lay(h(at.doc, 'p', {}, ...children), y);
}

test('words before a picture in one paragraph announce it, a few lines after it hang on it: whole up to half a sheet', () => {
	const at = page();
	const paras = at.add(mixed(at, true, 2, 'p200'), mixed(at, true, 1, 'p300', 1), mixed(at, false, 3, 'p200', 3), mixed(at, true, 1, 'p200+', 1));
	at.mark();
	assert.deepEqual(paras.map(isWhole), [true, true, true, true]);
	assert.equal(at.text.querySelectorAll(`[${TEXT_MARKS.opens}], [${TEXT_MARKS.lines}]`).length, 0);
});

test('a paragraph with more than that parts at its pictures: each stays with the words over it and lets go of those under it', () => {
	// (the parts; what the pictures say, null where one stays a line; how many lines the paragraph keeps at a foot)
	const cases = [
		[[1, 'p450', 1], ['held'], null, 'more than half a sheet'],
		[[6, 'p200', 1], ['held'], null, 'more than a few lines over the picture'],
		[[1, 'p200', 6], ['held'], null, 'more than a few lines under it'],
		[['p150', 1, 'p150'], ['', 'held'], null, 'a picture, a line, a picture: the line goes with the second'],
		[[1, 'p100', 1, 'p100', 1], ['held', 'held'], null, 'two pictures among words'],
		[['p150', 'p150', 1], ['', ''], null, 'two pictures one under the other: free of one another'],
		[[2, 'p200', 6], [null], '3', 'two lines first in a paragraph would be torn, held to a block: the picture stays a line, the lines are counted'],
		[[3, 'p200', 6], [null], '4', 'three lines'],
		[[4, 'p200', 6], ['held'], null, 'four lines part 2 + 2'],
		[[2, 'p150', 2, 'p150'], [null, 'held'], '3', 'only the first picture has them before it'],
		[[1, 'a200', 6], ['held'], null, 'a picture in a link: the link is the block'],
	];
	for (const breaks of [true, false]) {
		const at = page();
		const paras = cases.map(([parts]) => mixed(at, breaks, ...parts));
		at.add(...paras);
		const { before, after } = at.mark();
		cases.forEach(([parts, says, lines, why], k) => {
			const pictures = paras[k].children.filter((child) => /^(img|a)$/.test(child.localName));
			assert.deepEqual(pictures.map((el) => el.getAttribute(TEXT_MARKS.opens)), says, `${parts}: ${why}`);
			assert.equal(paras[k].getAttribute(TEXT_MARKS.lines), lines, `${parts}: ${why}`);
			assert.ok(!isWhole(paras[k]), `${parts}: ${why}`);
		});
		assert.equal(after(), before, 'and the page is given back as it was');
	}
	// (a picture with words beside it is no line of its own: over half a sheet the browser parts such a paragraph as it can)
	const at = page();
	const [beside] = at.add(mixed(at, true, 1, 'p450+', 2));
	at.mark();
	assert.equal(at.text.querySelectorAll(`[${TEXT_MARKS.opens}], [${TEXT_MARKS.lines}], [${MARKS.solid}]`).length, 0);
	assert.ok(beside);
});

test('words that end in a colon before the picture that ends their paragraph announce that one, not what stands under it', () => {
	const at = page();
	const lead = (...last) => lay(h(at.doc, 'p', {}, 'which looks so:', at.br(), ...last), 220);
	const sign = lay(h(at.doc, 'img', { src: 's.png' }), 16, { display: 'inline' });
	const [picture, , linked, , icon] = at.add(lead(at.picture(200, 20)), at.box(200, 'ul'), lead(h(at.doc, 'a', { href: '#' }, at.picture(200, 20))), at.box(200, 'ul'), lead(sign), at.box(200, 'ul'));
	at.mark();
	assert.deepEqual([picture, linked, icon].map(isKept), [false, false, true], 'a sign in the line is no picture');
});

test('a label under a picture that names the next picture goes with that one: the paragraph parts after its first picture', () => {
	const at = page();
	const under = (words) => lay(h(at.doc, 'p', {}, at.picture(100), at.br(), words), 120);
	const pair = under(lay(h(at.doc, 'strong', {}, 'After'), LINE, { top: 100, display: 'inline' }));
	const next = under(at.words(1, 100, 'A line on it.'));
	const colon = under(at.words(1, 100, 'which gives us:'));
	at.add(pair, next, colon, at.box(200, 'ul'));
	at.mark();
	assert.ok(isKept(pair) && !isWhole(pair) && pair.firstElementChild.hasAttribute(TEXT_MARKS.opens));
	assert.ok(!isKept(next) && isWhole(next), 'a line on the picture above it is no label');
	assert.ok(isKept(colon) && !isWhole(colon));
});

test('a long item is not tied to the item beside it: the first where it can end a sheet, the one before a last that can open one', () => {
	const at = page();
	const list = (...lines) => at.list('ul', lines.map((count) => at.box(count * LINE, 'li')));
	// (each list by its items' lines; then what its items say, in their order)
	const cases = [
		[[1, 1, 1], [null, null, null], 'short items keep both ties'],
		[[3, 3, 3], [null, null, null], 'three lines are a short item still'],
		[[8, 1, 1], ['first', null, null], 'a long first item may end a sheet by itself'],
		[[1, 1, 8], [null, 'last', null], 'a long last item may open one: the item before it is free of it'],
		[[8, 2, 9], ['first', 'last', null], 'both'],
		[[8, 9], ['first last', null], 'two long items: the first is free of the second on both counts'],
		[[8, 1], ['first', null], 'two items, the last one short: it does not open a sheet alone (the tie of the last two stays)'],
		[[1, 8], ['last', null], 'two items, the first one short: it does not end a sheet alone (the tie of the first two stays)'],
		[[8], [null], 'one item has nothing beside it'],
	];
	const lists = cases.map(([lines]) => list(...lines));
	at.add(...lists);
	const said = [];
	at.ctx.log.step = (name, ms, data) => { said.push(data[TEXT_MARKS.free]); };
	const { before, after } = at.mark();
	cases.forEach(([, marks, why], k) => assert.deepEqual(Array.from(lists[k].children).map((item) => item.getAttribute(TEXT_MARKS.free)), marks, why));
	assert.deepEqual(said, [7], 'the log has how many');
	assert.equal(after(), before, 'and the page is given back as it was');
	// (a list laid out as a row has no ties to drop: its mark says so)
	const row = page();
	const tags = row.list('ul', [row.box(8 * LINE, 'li'), row.box(8 * LINE, 'li')], { display: 'flex' });
	tags.children.forEach((item, k) => { item.getBoundingClientRect = () => ({ top: 0, bottom: 160, left: k * 300, right: (k + 1) * 300, width: 300, height: 160 }); });
	row.add(tags);
	row.mark();
	assert.ok(tags.hasAttribute(TEXT_MARKS.row) && tags.querySelectorAll(`[${TEXT_MARKS.free}]`).length === 0);
});

test('the stylesheet reads the mark of a long item where it ties a list\'s first two items and its last two', () => {
	// _lists.scss: "A list that must break keeps its first two items together, and its last two. An item that holds a list of its own is not tied to the next one ... Nor is a first item tied that is long enough to
	// end a sheet by itself, nor the item before a last one that is long enough to open one (data-pe-free ...)"; and a first item that is the last one as well has nobody to be tied to
	const ties = rulesOf('_lists.scss').filter((rule) => (said(rule, 'break-after') || {}).value === 'avoid').flatMap(({ selector }) => notsOf(selector).map((one) => [one.before.split(' > ').at(-1), letGo(one)]));
	const untied = (item) => ties.filter(([which]) => which === item).map(([, gone]) => [...gone].sort());
	assert.deepEqual(untied('li:first-child'), [[':has(> ul, > ol)', ':last-child', "[data-pe-free~='first']"]], 'the first two');
	assert.deepEqual(untied('li:nth-last-child(2)'), [[':has(> ul, > ol)', "[data-pe-free~='last']"]], 'the last two');
});

test('pictures set one under the other in a box that holds nothing else may part: the box is marked', () => {
	const at = page();
	const pic = (top, height = 200, left = 0) => lay(h(at.doc, 'img', { src: 'a.png' }), height, { top, left, width: 300, display: 'inline' });
	const box = (tag, attributes, ...children) => lay(h(at.doc, tag, attributes, ...children), 400);
	const link = (picture) => h(at.doc, 'a', { href: '#' }, picture);
	// (two in a box; a paragraph of two, a figure by keepWith, with a line break between; three; each in a link)
	const piles = [box('div', {}, pic(0), pic(200)), box('p', { [MARKS.figure]: '' }, pic(0), at.br(), pic(200)), box('div', {}, pic(0), pic(200), pic(400)), box('div', {}, link(pic(0)), ' ', link(pic(200)))];
	// (side by side; side by side and not as tall; with a line of words; one alone; an author's figure; one of the two not drawn; a box in the line)
	const others = [
		box('div', {}, pic(0), pic(0, 180, 300)),
		box('div', {}, pic(0), pic(20, 100, 300)),
		box('div', {}, pic(0), 'A line on it.', pic(220)),
		box('div', {}, pic(0)),
		box('figure', {}, pic(0), pic(200)),
		box('div', {}, pic(0), pic(0, 0)),
		lay(h(at.doc, 'span', {}, pic(0), pic(200)), 400, { display: 'inline-block' }),
	];
	at.add(...piles, ...others);
	const { before, after } = at.mark();
	const marked = (el) => el.hasAttribute(TEXT_MARKS.pile);
	assert.deepEqual(piles.map(marked), [true, true, true, true]);
	assert.deepEqual(others.map(marked), [false, false, false, false, false, false, false]);
	assert.ok(piles[1].hasAttribute(MARKS.figure), 'a paragraph of pictures is a figure all the same');
	assert.equal(after(), before, 'and the page is given back as it was');
});

test('a paragraph or a list right before a picture stays with it; two pictures in a row are free', () => {
	const at = page();
	const items = at.list('ul', [at.box(LINE, 'li'), at.box(LINE, 'li')]);
	const [para, first, second, list, , opened] = at.add(at.p(4), at.figure(), at.figure(), items, lay(h(at.doc, 'p', {}, at.picture(100), at.br(), 'Words.'), 120), at.p(3));
	at.mark();
	assert.deepEqual([para, first, second, list, opened].map(isKept), [true, false, false, true, false]);
});

test('a list or a quotation whose last words announce what stands under it stays with that, a heading apart', () => {
	const at = page();
	const item = (...children) => lay(h(at.doc, 'li', {}, ...children), LINE);
	const listOf = (...last) => at.list('ul', [item('a point'), item(...last)]);
	const says = {
		'loose words': [listOf('so that we have:'), at.formula(), true],
		'words in a paragraph': [listOf(at.p(1, 'so that we have:')), at.formula(), true],
		'the last item of a list nested in the last item': [listOf('a point', at.list('ul', [item('so that:')])), at.formula(), true],
		'bold at the end': [listOf('and ', h(at.doc, 'strong', {}, 'so:')), at.box(200, 'table'), true],
		'a listing under it': [listOf('so that we have:'), at.box(200, 'pre'), true],
		'a quotation, and a listing under it': [at.quote(at.p(1), at.p(1, 'so that we have:')), at.box(200, 'pre'), true],
		'a quotation that announces the picture under it': [at.quote(at.p(1, 'as drawn here:')), at.figure(), true],
		'a quotation, and a picture under it': [at.quote(at.p(2)), at.figure(), false],
		'a list, and a picture under it': [listOf('a point'), at.figure(), true],
		'a quotation that says its own say': [at.quote(at.p(2)), at.box(200, 'pre'), false],
		'words that say their own say': [listOf('so that we have it.'), at.formula(), false],
		'a listing at the end, its last line a colon': [listOf('a point', at.box(40, 'pre')), at.formula(), false],
		'a heading under it': [listOf('Name:'), at.head(3), false],
	};
	says['a listing at the end, its last line a colon'][0].children[1].children[0].textContent = 'def it():';
	for (const [list, block] of Object.values(says)) at.add(list, block, at.p(5));
	const { before, after } = at.mark();
	for (const [name, [list, , kept]] of Object.entries(says)) assert.equal(isKept(list), kept, name);
	assert.equal(after(), before, 'and the page is given back as it was');
});

test('words of an item that have no paragraph of their own lead to the block under them: the block is held to them', () => {
	const at = page();
	/** An item of so many lines of loose words (`words`: what they are), then a block so many px high. */
	const item = (lines, words, block, tag = 'li') => {
		const height = block.offsetHeight;
		lay(block, height, { top: lines * LINE + 10, marginTop: '10px' });
		const said = words.map((word) => (typeof word === 'string' ? at.words(lines, 0, word) : word));
		return lay(h(at.doc, tag, {}, ...said, block), lines * LINE + 10 + height);
	};
	const drawing = (height = 200) => { const box = at.box(height); box.textContent = ''; box.appendChild(at.picture(height)); return box; };
	const label = () => lay(h(at.doc, 'strong', {}, 'Example:'), LINE, { width: 80, display: 'inline' });
	const cases = [
		['a picture under a label', item(1, [label()], drawing()), 'held'],
		['a picture under words that announce nothing', item(1, ['A point.'], drawing()), 'held'],
		['a displayed formula', item(1, ['A point'], at.formula(100)), 'held'],
		['a listing under words that announce it', item(4, ['Some words:'], at.box(200, 'pre')), 'held'],
		['a listing under one line', item(1, ['Some words.'], at.box(200, 'pre')), 'held'],
		['a listing under four lines that say their own say', item(4, ['Some words.'], at.box(200, 'pre')), 'free'],
		['a closed dropdown under four lines', item(4, ['Some words.'], at.box(LINE, 'details')), 'held'],
		['an open one under one line', item(1, ['Some words.'], at.box(200, 'details')), 'free'],
		['two lines over a picture, less than half a sheet in all', item(2, ['Some words'], drawing()), 'whole'],
		['two lines over a picture, more than half a sheet', item(2, ['Some words'], drawing(400)), 'free'],
		['three lines over a listing, no short item', item(3, ['Some words:'], at.box(200, 'pre')), 'free'],
		['a paragraph set in a paragraph', item(1, ['Some words:'], at.p(5), 'p'), 'held'],
		['one under words that announce nothing', item(1, ['Some words.'], at.p(5), 'p'), 'free'],
		['words in a paragraph, which carries its own mark', item(0, [at.p(1, 'Some words:')], drawing()), 'free'],
		['no words over it', item(0, [], drawing()), 'free'],
		['words under the block, none over it', lay(h(at.doc, 'li', {}, drawing(), 'Some words:'), 240), 'free'],
		['a list nested in the item', item(1, ['Some words:'], at.list('ul', Array.from({ length: 8 }, () => at.box(LINE, 'li')))), 'free'],
	];
	at.add(at.list('ul', cases.map(([, one]) => one).filter((one) => one.localName === 'li')), ...cases.map(([, one]) => one).filter((one) => one.localName === 'p'));
	const { before, after } = at.mark();
	for (const [name, one, how] of cases) {
		const block = one.children[one.children.length - 1];
		assert.equal(block.hasAttribute(TEXT_MARKS.held), how === 'held', `${name}: held`);
		assert.equal(isWhole(one), how === 'whole', `${name}: whole`);
	}
	assert.equal(after(), before, 'and the page is given back as it was');
});

test('words between two blocks of an item lead to the second as the first words do to the first, and two lines of them too', () => {
	const at = page();
	/** Sets what stands in an item one under the other: a block, or a string with the number of its lines. */
	const item = (...parts) => {
		let top = 0;
		const children = parts.map((part) => {
			if (Array.isArray(part)) {
				const words = at.words(part[1], top, part[0]);
				top += part[1] * LINE;
				return words;
			}
			lay(part, part.offsetHeight, { top, marginTop: '0px', marginBottom: '0px' });
			top += part.offsetHeight;
			return part;
		});
		return lay(h(at.doc, 'li', {}, ...children), top);
	};
	const listing = () => at.box(200, 'pre');
	const [first, second, third, own, last] = [listing(), listing(), listing(), listing(), at.formula()];
	const nested = at.list('ul', [at.box(LINE, 'li')]);
	const two = item(['Do this:', 1], first, ['then, some lines on, this:', 2], second, ['and last this:', 5], third);
	const others = item(['Do this:', 1], nested, ['Some words of their own.', 3], own, ['so that', 2], last);
	at.add(at.list('ul', [two, others]));
	const { before, after } = at.mark();
	for (const [name, block, held] of [['the first', first, true], ['under two lines', second, true], ['under five', third, true], ['a nested list', nested, false], ['under words of their own', own, false], ['a formula under two lines', last, true]]) {
		assert.equal(block.hasAttribute(TEXT_MARKS.held), held, name);
	}
	assert.ok(!isWhole(two) && !isWhole(others), 'neither is short');
	assert.equal(after(), before, 'and the page is given back as it was');
});

test('a list laid out as a row is told from a list; an item of two or three lines over a nested list is whole, or its nested list free', () => {
	const at = page();
	const item = (words, points, top = 0) => {
		const nested = lay(h(at.doc, 'ul', {}, ...Array.from({ length: points }, () => at.box(LINE, 'li'))), points * LINE, { top: top + words * LINE + 3 });
		return lay(h(at.doc, 'li', {}, 'words of its own', nested), (words + points) * LINE + 3, { top });
	};
	const [one, short, long, four] = [item(1, 8), item(2, 4), item(3, 8), item(4, 8)];
	const opened = lay(h(at.doc, 'li', {}, at.p(2), lay(h(at.doc, 'ol', {}, at.box(LINE, 'li')), LINE, { top: 2 * LINE })), 3 * LINE);
	const row = at.list('ul', [at.box(LINE, 'li')], { display: 'flex', flexDirection: 'row' });
	const [list] = at.add(at.list('ul', [one, short, long, four, opened]), row);
	at.mark();
	assert.ok(row.hasAttribute(TEXT_MARKS.row) && !list.hasAttribute(TEXT_MARKS.row));
	const nestedOf = (li) => li.children[li.children.length - 1];
	assert.deepEqual([one, short, long, four].map(isWhole), [false, true, false, false]);
	assert.deepEqual([one, short, long, four, opened].map((li) => nestedOf(li).hasAttribute(TEXT_MARKS.loose)), [false, false, true, false, false], 'one line cannot be torn, four part 2 + 2, a paragraph is marked itself');
});

test('the marks are logged by how many and why, and a page with none says nothing', () => {
	const at = page();
	at.add(at.p(2), at.empty(), at.formula(), at.head(2), at.p(1), at.p(4, 'So:'), at.box(200));
	const said = [];
	at.ctx.log.step = (name, ms, data) => { said.push([name, data]); };
	at.mark();
	assert.deepEqual(said, [['break-marks', { piece: 'text', [MARKS.solid]: 1, [TEXT_MARKS.next]: 3, [TEXT_MARKS.empty]: 1, why: { formula: 1, announces: 1, 'one line under a heading': 1 } }]]);
	const bare = page();
	bare.add(bare.p(4), bare.p(4));
	bare.ctx.log.step = () => { throw new Error('nothing to say'); };
	bare.mark();
	assert.equal(bare.ctx.ledger.size, 0);
});

test('every mark of running text has its rule in the stylesheet', () => {
	const css = ['_type.scss', '_lists.scss', '_pictures.scss'].map((file) => readFileSync(new URL(`../../../css/print/${file}`, import.meta.url), 'utf8')).join('\n');
	for (const name of [...Object.values(TEXT_MARKS), MARKS.solid, MARKS.lead, MARKS.figure]) assert.ok(css.includes(`[${name}]`) || css.includes(`[${name}~=`) || css.includes(`[${name}='`), `${name} is read by no rule`);
	assert.match(css, /\[data-pe-opens='held'\] \{ break-before: avoid; \}/, 'the words over a picture stay with it');
	for (const lines of [3, 4]) assert.ok(css.includes(`p[data-pe-lines='${lines}'] { orphans: ${lines}; }`), `two or three lines and the picture under them: ${lines}`);
	assert.ok(!/p:has\(\+/.test(css), 'what a paragraph is kept with is the engine\'s mark, not a rule for every paragraph');
});

test('what has no box before a new sheet outweighs the block of no size it would be, wherever the two rules stand', () => {
	const css = readFileSync(new URL('../../../css/print/_type.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const rules = Array.from(css.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, head, body]) => [head.trim(), body.trim()]);
	const none = rules.filter(([head]) => head.includes(`[${TEXT_MARKS.empty}='${GONE}']`));
	assert.deepEqual(none.map(([, body]) => body), ['display: none !important;']);
	const block = rules.filter(([head, body]) => head.includes(`[${TEXT_MARKS.empty}]`) && /display: block/.test(body));
	assert.equal(block.length, 1);
	const ids = (selector) => Math.floor(weight(selector) / 10000);
	assert.ok(ids(none[0][0]) > ids(block[0][0]), `by weight, not by place: ${weight(none[0][0])} against ${weight(block[0][0])}`);
});

test('the keep of an element that draws nothing weighs nothing: a page break a class of the site asks for after one is a page break', () => {
	const css = readFileSync(new URL('../../../css/print/_type.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const rules = Array.from(css.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, head, body]) => [head.trim(), body.trim()]);
	const keeps = rules.filter(([head, body]) => head.includes(`[${TEXT_MARKS.empty}]`) && /break-/.test(body));
	assert.deepEqual(keeps, [[`:where(html[data-pe] .theme-doc-markdown [${TEXT_MARKS.empty}])`, 'break-after: avoid;']]);
});
