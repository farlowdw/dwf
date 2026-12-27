/**
 * lb2-keeps.test.mjs: a second look at two kinds of marks of running text (../measure/keeps.js): the pictures of a
 * paragraph that are made blocks of their own (readPictures, pictureLines, isBeside; the stylesheet's rules for
 * data-pe-opens), and the words of an item that have no paragraph of their own (readLooseWords, readThreeLines,
 * readRooms).
 * Asked here: what do they take for a picture on a line of its own, and what for words, that is none?
 * keeps.test.mjs has the cases they were made for.
 * Run with `node --test shared/lib/print/__tests__/lb2-keeps.test.mjs`.
 *
 * WHAT A TEST HOLDS
 *   A page that came out worse than it was, or a shape next to one. What a reader saw was looked at first on a
 *   printed sheet, the made-up page in the pinned Chrome, and is said above the test.
 *
 * HOW TO CHANGE IT
 *   The page is laid out by hand, as in keeps.test.mjs: a line is 20 px high, a sheet 780. A new shape is built from
 *   text() and lay(): say where each thing stands.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSolid, ROOM, TEXT_MARKS, writeSolid } from '../measure/keeps.js';
import { MARKS } from '../measure/marks.js';
import { ROW_MARK } from '../measure/rows.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** Px: a line of the made-up page's text; its column; a sheet's text height as a share of the column. */
const LINE = 20;
const COLUMN = 600;
const SHEET = 1.3;

/** The stylesheet's rules for the pictures of a paragraph, and for what draws nothing between two blocks. */
const PICTURES = readFileSync(new URL('../../../css/print/_pictures.scss', import.meta.url), 'utf8');
const TYPE = readFileSync(new URL('../../../css/print/_type.scss', import.meta.url), 'utf8');
/** And those for how many lines an item keeps together, and for the room it asks for. */
const LISTS = readFileSync(new URL('../../../css/print/_lists.scss', import.meta.url), 'utf8');

/** Gives an element a place and a size, as a browser that laid the page out would. Height 0 and `hidden`: not on the page. */
function lay(el, height, { top = 0, left = 0, width = COLUMN, display = 'block', hidden = false, ...look } = {}) {
	const box = { top, left, width, height, right: left + width, bottom: top + height };
	el.offsetHeight = height;
	el.getBoundingClientRect = () => box;
	el.getClientRects = () => (hidden ? [] : [box]);
	el.laid = { display: hidden ? 'none' : display, lineHeight: `${LINE}px`, backgroundColor: 'rgba(0, 0, 0, 0)', ...look };
	return el;
}

/** An empty page and what builds its blocks. */
function page() {
	const view = fakeView();
	const { doc, text, win } = view;
	text.textContent = '';
	win.getComputedStyle = (el, part) => (part ? { content: el.puts || 'none' } : el.laid || { display: 'inline', lineHeight: `${LINE}px` });
	doc.createRange = () => ({
		selectNodeContents(node) { this.node = node; },
		getClientRects() { return this.node.boxes || []; },
	});
	const ctx = view.contextFor();
	return {
		doc,
		text,
		ctx,
		/** So many lines of loose words from `top` on; `left`: where the first of them starts. */
		words(lines, top = 0, { left = 0, says = 'Some words of a text.' } = {}) {
			const node = doc.createTextNode(says);
			node.boxes = Array.from({ length: lines }, (_, at) => ({ left: at ? 0 : left, right: COLUMN, width: COLUMN - (at ? 0 : left), top: top + at * LINE, bottom: top + (at + 1) * LINE, height: LINE }));
			return node;
		},
		picture: (height, top = 0, width = COLUMN, look = {}) => lay(h(doc, 'img', { src: 'a.png' }), height, { top, width, display: 'inline', ...look }),
		/** A line break: its box has no width, and stands on the line it ends. */
		br: (top = 0) => lay(h(doc, 'br'), LINE, { top, width: 0, display: 'inline' }),
		h: (tag, ...children) => h(doc, tag, {}, ...children),
		add: (...blocks) => { blocks.forEach((block) => text.appendChild(block)); return blocks; },
		/** Reads and writes the marks; gives the page's text before, and a way to take them off again. */
		mark() {
			const before = pageText(doc);
			writeSolid(ctx, readSolid(ctx, COLUMN, SHEET));
			return { before, after: () => { ctx.ledger.restore(); return pageText(doc); } };
		},
	};
}

const isWhole = (el) => el.hasAttribute(MARKS.solid);
const isHeld = (el) => el.hasAttribute(TEXT_MARKS.held);
const opens = (el) => el.getAttribute(TEXT_MARKS.opens);

// ---------------------------------------------------------------- the pictures of a paragraph

/** The line breaks of a page that are not printed: those the engine marks. No rule may take one by its place alone. */
function breaksGone(text) {
	assert.match(TYPE, /br\[data-pe-empty\]:not\(#pe-a\) \{ display: none !important; \}/, 'the rule this is about');
	// (One such rule stays, for pictures that were side by side and stand one under the other: `img[data-pe-alone] + br`.
	// fit/pictures.js marks those only where no word stands between the picture and the next line break (amongWords), so
	// that rule has no words to reach past.)
	assert.doesNotMatch(PICTURES.replace(/img\[data-pe-alone\] \+ br\b/g, ''), /\+ br\b/, 'a selector knows elements only: "the break after a picture" reaches past words');
	return text.querySelectorAll(`br[${TEXT_MARKS.empty}]`);
}

/** True where words stand between a line break and the picture before it. */
const isAfterWords = (br) => {
	for (let node = br.previousSibling; node && node.nodeType !== 1; node = node.previousSibling) if (/\S/.test(node.nodeValue)) return true;
	return false;
};

test('the line break right after a picture that is a block goes: it would be an empty line', () => {
	const at = page();
	const para = lay(at.h('p', at.picture(200), at.br(), at.words(5, 206)), 306);
	at.add(para);
	const { before, after } = at.mark();
	assert.equal(opens(para.children[0]), '');
	assert.deepEqual(breaksGone(at.text).map(isAfterWords), [false]);
	assert.equal(after(), before);
});

// On paper: "Step one: some words." and "Step two: some words." stand on two lines under the picture, and once stood on
// one, the second right behind the first. (A picture as wide as the column, or one with only a space after it on a
// line it fills, needs no line break after it; the first one in the paragraph is then the author's own.)
test('a line break further on, between two lines of words, is the author\'s and stays', () => {
	const cases = [
		['steps under a wide picture', (at) => [at.picture(200), at.words(1, 206), at.br(), at.words(1, 226), at.br(), at.words(1, 246), at.br(), at.words(1, 266), at.br(), at.words(1, 286)], 306],
		['two pictures, two lines under each', (at) => [at.picture(150), at.words(1, 156), at.br(), at.words(1, 176), at.br(), at.picture(150, 202), at.words(1, 358), at.br(), at.words(1, 378)], 398],
		['a line over the picture, more under it', (at) => [at.words(1), at.br(), at.picture(200, 20), at.words(1, 226), at.br(), at.words(4, 246)], 326],
	];
	for (const [name, make, height] of cases) {
		const at = page();
		at.add(lay(at.h('p', ...make(at)), height));
		at.mark();
		assert.ok(at.text.querySelectorAll(`[${TEXT_MARKS.opens}]`).length > 0, `${name}: its pictures are blocks`);
		assert.deepEqual(breaksGone(at.text).map(isAfterWords).filter(Boolean), [], name);
	}
});

test('the line break that ends a picture\'s line is told whatever draws nothing between the two, and it is one', () => {
	const cases = [
		['an anchor\'s name between them', (at, picture) => [picture, lay(at.h('a'), 0, { display: 'inline', top: 200, width: 0 }), at.br(), at.words(5, 206)], [true]],
		['a word that is not displayed between them', (at, picture) => [picture, lay(at.h('span', 'for the ear'), 0, { hidden: true }), at.br(), at.words(5, 206)], [true]],
		['two of them: the second is an empty line the author set', (at, picture) => [picture, at.br(), at.br(), at.words(5, 226)], [true, false]],
		['a picture in a link', (at, picture) => [lay(at.h('a', picture), 18, { display: 'inline', top: 190 }), at.br(), at.words(5, 206)], [true]],
		['the last thing of its paragraph', (at, picture) => [at.words(5, -100), at.br(), picture, at.br()], [false, true]],
		['a word before it, set in bold', (at, picture) => [picture, lay(at.h('b', at.words(1, 206)), LINE, { display: 'inline', top: 206, width: 90 }), at.br(), at.words(5, 226)], [false]],
	];
	for (const [name, make, gone] of cases) {
		const at = page();
		at.add(lay(at.h('p', ...make(at, at.picture(200))), 330));
		const { before, after } = at.mark();
		const breaks = at.text.querySelectorAll('br');
		const marked = breaksGone(at.text);
		assert.deepEqual(breaks.map((br) => marked.includes(br)), gone, name);
		assert.equal(after(), before, `${name}: the page is given back`);
	}
	// (a picture that stays a line of its paragraph, two lines of words first in it: its line break ends that line)
	const at = page();
	const para = lay(at.h('p', at.words(2), at.br(), at.picture(200, 40), at.br(), at.words(6, 246)), 366);
	at.add(para);
	at.mark();
	assert.equal(para.getAttribute(TEXT_MARKS.lines), '3');
	assert.equal(breaksGone(at.text).length, 0);
});

// On paper: the three lines of an address, loose words right under a heading, stood on one. A heading is kept with what
// is under it, and the line breaks between it and that are taken away: up to the first word, not past it.
test('loose words under a heading keep the line breaks their author gave them', () => {
	const at = page();
	const [first, second, over] = [at.br(), at.br(), at.br()];
	at.add(lay(at.h('div', lay(at.h('h3', 'A name'), 30), at.words(1, 30), first, at.words(1, 50), second, at.words(1, 70)), 90));
	at.add(lay(at.h('div', lay(at.h('h3', 'A name'), 30), over, lay(at.h('p', at.words(4)), 80)), 130));
	at.mark();
	assert.deepEqual([first, second, over].map((br) => breaksGone(at.text).includes(br)), [false, false, true]);
});

// On paper: a picture set in the line as a box of its own (style="display: inline-block") had the first line of the words
// under it pulled up beside its foot: the line break was gone, and the picture was no block all the same.
test('where the line break goes the picture is a block, whatever its own style says', () => {
	assert.match(PICTURES, /\[data-pe-opens\] \{ display: block !important;/);
});

// On paper: two pictures and their caption stand in the middle of the sheet; once the pictures stood at its left edge
// and the caption where it was, as a text's alignment moves no block.
test('a picture in the middle of a centred paragraph stays there, one at the far side of its line too', () => {
	/** What the two pictures of such a paragraph say of their place; `text`: how it is set, `own`: a style of the pictures' own. */
	const place = (text, own = {}) => {
		const at = page();
		const pictures = [at.picture(150, 0, 300, own), at.picture(150, 156, 300, own)];
		at.add(lay(at.h('p', pictures[0], at.br(), pictures[1], at.br(), at.words(1, 312)), 332, text));
		const { before, after } = at.mark();
		const [first, second] = pictures.map((el) => el.getAttribute(TEXT_MARKS.stands));
		assert.deepEqual(pictures.map(opens), ['', '']);
		assert.equal(first, second);
		assert.equal(after(), before);
		return first;
	};
	const rtl = { direction: 'rtl' };
	assert.equal(place({ textAlign: 'center' }), 'middle');
	assert.equal(place({ textAlign: '-webkit-center' }), 'middle', 'align="center" on it or around it');
	assert.equal(place({ textAlign: 'right' }), 'right');
	assert.equal(place({ textAlign: 'end' }), 'right');
	assert.equal(place({ textAlign: 'start' }), null, 'a block stands there by itself');
	assert.equal(place({ textAlign: 'justify' }), null);
	assert.equal(place({ textAlign: 'center', ...rtl }), 'middle');
	assert.equal(place({ textAlign: 'start', ...rtl }), null, 'in a text written from the right a block stands at the right by itself');
	assert.equal(place({ textAlign: 'right', ...rtl }), null);
	assert.equal(place({ textAlign: 'left', ...rtl }), 'left');
	assert.equal(place({ textAlign: 'end', ...rtl }), 'left');
	assert.equal(place({ textAlign: 'center' }, { display: 'block' }), null, 'a block of its author\'s stands where he put it');
	// (what each says is done by its rule, against a margin of the picture\'s own style too)
	assert.match(PICTURES, /\[data-pe-stands~='middle'\] \{ margin-left: auto !important; margin-right: auto !important; \}/);
	assert.match(PICTURES, /\[data-pe-stands~='right'\] \{ margin-left: auto !important; \}/);
	assert.match(PICTURES, /\[data-pe-stands~='left'\] \{ margin-right: auto !important; \}/);
});

test('a picture\'s link runs across the column and keeps the text\'s alignment; its frame stays as wide as the picture, and is moved', () => {
	const place = (tag, display, textAlign) => {
		const at = page();
		const one = (top) => lay(at.h(tag, at.picture(150, top, 300)), display === 'inline' ? 18 : 150, { top, width: 300, display });
		const around = [one(0), one(156)];
		at.add(lay(at.h('p', around[0], at.br(), around[1], at.br(), at.words(1, 312)), 332, { textAlign }));
		at.mark();
		assert.deepEqual(around.map(opens), ['', ''], 'the link or the frame is what is made a block');
		return around[0].getAttribute(TEXT_MARKS.stands);
	};
	assert.equal(place('a', 'inline', 'center'), null);
	assert.equal(place('span', 'inline-block', 'center'), 'middle narrow');
	assert.equal(place('span', 'inline-block', 'start'), 'narrow', 'its border does not run on to the end of the column');
	assert.match(PICTURES, /:where\(html\[data-pe\] \.theme-doc-markdown \[data-pe-stands~='narrow'\]\) \{ width: fit-content; \}/, 'and a width its author gave it wins');
});

// On paper: a picture of 50 px that stands in a line of words was lifted out of it, onto a line of its own.
test('a picture with words beside it stands beside them, whatever draws nothing between the two', () => {
	for (const tag of ['a', 'wbr', 'span']) {
		const at = page();
		const nothing = (left) => lay(at.h(tag), 0, { display: 'inline', top: 130, left, width: 0 });
		const picture = at.picture(50, 80, 120, { left: 200 });
		// (four lines; the line the picture stands in, words on both sides of it; four more)
		const para = lay(at.h('p', at.words(4), at.h('b', at.words(1, 110)), nothing(200), picture, nothing(320), at.words(5, 110, { left: 330 })), 210);
		lay(para.children[0], LINE, { display: 'inline', top: 110, width: 190 });
		at.add(para);
		at.mark();
		assert.equal(opens(picture), null, `<${tag}>`);
	}
});

test('two pictures side by side with nothing drawn between them stay side by side', () => {
	const at = page();
	const [left, right] = [at.picture(200, 0, 280), at.picture(200, 0, 280, { left: 300 })];
	const para = lay(at.h('p', left, lay(at.h('a'), 0, { display: 'inline', top: 200, width: 0 }), right, at.br(), at.words(5, 206)), 306);
	at.add(para);
	at.mark();
	assert.deepEqual([left, right].map(opens), [null, null]);
});

test('beside a picture is what is drawn on its line: not what lies over it or floats, and nothing past a line break', () => {
	const unseen = (at, look = {}) => lay(at.h('span', 'for the ear'), 1, { display: 'block', position: 'absolute', top: 120, width: 1, ...look });
	const name = (at, top = 200) => lay(at.h('a'), 18, { display: 'inline', top, width: 0 });
	const linked = (at, picture) => lay(at.h('a', picture), 18, { display: 'inline', top: 186, width: 280 });
	/** A paragraph: its parts, its height, and what its pictures say (on a line of their own: '', with words over them: 'held'). */
	const cases = [
		['a word set by position beside it', (at) => [unseen(at), at.picture(200), unseen(at), at.br(), at.words(5, 206)], 306, ['']],
		['a word that floats beside it', (at) => [unseen(at, { position: 'static', float: 'right', width: 90 }), at.picture(200, 0, 400), at.br(), at.words(5, 206)], 306, ['']],
		['names on both sides of it, and nothing else on its line', (at) => [at.words(4), at.br(), name(at, 270), at.picture(200, 80), name(at, 270), at.br(), at.words(5, 286)], 386, ['held']],
		['names between two pictures, each as wide as the column', (at) => [at.picture(200), name(at), name(at), at.picture(200, 206), at.br(), at.words(1, 412)], 432, ['', '']],
		['names between two pictures in links, side by side', (at) => [linked(at, at.picture(200, 0, 280)), name(at), linked(at, at.picture(200, 0, 280)), at.br(), at.words(5, 206)], 306, [null, null]],
		['a word that is not displayed, then words', (at) => [at.picture(50, 0, 120), lay(at.h('span', 'for the ear'), 0, { hidden: true }), at.words(5, 30, { left: 130 })], 130, [null]],
		['a line break for a narrow window only, then words', (at) => [at.picture(50, 0, 120), lay(at.br(), 0, { hidden: true }), at.words(5, 30, { left: 130 })], 130, [null]],
		['words past the line break after it', (at) => [at.picture(200), name(at), at.br(), at.words(5, 190)], 290, ['']],
	];
	for (const [what, make, height, said] of cases) {
		const at = page();
		const para = lay(at.h('p', ...make(at)), height);
		at.add(para);
		const { before, after } = at.mark();
		const inLine = (el) => (el.parentElement === para ? el : el.parentElement);
		assert.deepEqual(para.querySelectorAll('img').map((el) => opens(inLine(el))), said, what);
		assert.equal(after(), before, `${what}: the page is given back`);
	}
});

test('a picture that floats, a line break after it: the words start beside its head, not a line further down', () => {
	const at = page();
	const [picture, end] = [at.picture(150, 0, 200, { float: 'right', display: 'block' }), at.br()];
	at.add(lay(at.h('p', picture, end, at.words(14, 20)), 300, { textAlign: 'center' }));
	at.mark();
	assert.equal(opens(picture), '');
	assert.equal(picture.getAttribute(TEXT_MARKS.stands), null, 'where it floats is its own matter');
	assert.deepEqual(breaksGone(at.text), [end]);
});

// On paper: a sheet 46% empty where 21% was all a picture took from it: a margin of the picture's own stood over it, and
// the picture, held to a line of words that was not there, took its whole paragraph along with the listing before it.
test('the space over a picture that opens its paragraph is no line of words', () => {
	const cases = [
		['a margin of the picture\'s own', (at) => lay(at.h('p', at.picture(300, 16), at.br(), at.words(5, 340)), 440)],
		['room inside a paragraph with a frame', (at) => lay(at.h('p', at.picture(300, 14), at.br(), at.words(5, 320)), 434, { paddingTop: '14px' })],
	];
	for (const [name, make] of cases) {
		const at = page();
		// (four lines that say their own say: held to a picture under them, and to nothing else)
		const lead = lay(at.h('p', at.words(4)), 4 * LINE);
		const para = make(at);
		at.add(lead, para);
		at.mark();
		assert.equal(opens(para.children[0]), '', `${name}: no words stand over the picture`);
		assert.ok(lead.hasAttribute(TEXT_MARKS.next), `${name}: the text before it leads to the picture`);
	}
});

test('the lines over a picture and under it are counted, whatever room stands between them and it', () => {
	/** A paragraph: its parts, from the top down, and its height. What its pictures say, how many lines it keeps at a foot, whether it is one piece. */
	const cases = [
		['two pictures one under the other, a margin at each', (at) => [at.picture(300, 16), at.br(), at.picture(300, 348), at.br(), at.words(1, 664)], 684, ['', ''], null, false],
		['a line of words, then a picture with a margin: one line, and it goes with the picture', (at) => [at.words(1), at.br(), at.picture(300, 36), at.br(), at.words(5, 352)], 452, ['held'], null, false],
		['two lines, then such a picture: two lines and the picture\'s, not three', (at) => [at.words(2), at.br(), at.picture(300, 56), at.br(), at.words(5, 372)], 472, [null], '3', false],
		['a line with a tall formula in it is one line', (at) => [at.words(1, 24, { says: 'We set' }), lay(at.h('span', 'x = 1'), 64, { display: 'inline', left: 200, width: 90 }), at.br(), at.picture(300, 70), at.br(), at.words(5, 376)], 476, ['held'], null, false],
		['a word raised over its line stands on that line', (at) => [at.words(1), lay(at.h('sup', '1'), 14, { display: 'inline', top: -4, left: 200, width: 6 }), at.br(), at.picture(300, 26), at.br(), at.words(5, 332)], 432, ['held'], null, false],
		['an empty line an author left over it is no words', (at) => [at.br(), at.br(), at.picture(300, 40), at.br(), at.words(5, 346)], 446, [''], null, false],
		['three lines under it and a margin: a few, and the paragraph is one piece', (at) => [at.picture(300), at.br(302), at.words(3, 330)], 390, [null], null, true],
	];
	for (const [name, make, height, pictures, lines, whole] of cases) {
		const at = page();
		const para = lay(at.h('p', ...make(at)), height);
		at.add(para);
		const { before, after } = at.mark();
		assert.deepEqual(para.querySelectorAll('img').map(opens), pictures, name);
		assert.equal(para.getAttribute(TEXT_MARKS.lines), lines, name);
		assert.equal(isWhole(para), whole, name);
		assert.equal(after(), before, `${name}: the page is given back`);
	}
});

// ---------------------------------------------------------------- words with no paragraph of their own

/** A list of such items, and its marks written. */
function listOf(...makes) {
	const at = page();
	const items = makes.map((make) => make(at));
	at.add(lay(at.h('ul', ...items), items.reduce((sum, item) => sum + item.offsetHeight, 0)));
	const { before, after } = at.mark();
	return { at, items, before, after };
}

/** A box with a picture in it, `height` px high, from `top` on. */
const drawing = (at, height, top = 0) => lay(at.h('div', at.picture(height, top)), height, { top, marginTop: '0px', marginBottom: '0px' });

test('a block with words over it is held to them; the first thing in its item is held to nothing', () => {
	const { items, before, after } = listOf(
		(at) => lay(at.h('li', at.words(1), drawing(at, 250, LINE)), 270),
		(at) => lay(at.h('li', drawing(at, 250)), 250),
	);
	assert.deepEqual(items.map((item) => isHeld(item.children[0])), [true, false]);
	assert.equal(after(), before);
});

// On paper: a heading alone on its sheet, 81% of it empty: every item of the list hung on the one before it, and the
// whole list on the heading. (A block held to what stands before it, where nothing does in its item, holds the item.)
test('what is not on the page stands over no block', () => {
	const { items } = listOf(
		(at) => lay(at.h('li', lay(at.h('span', 'a word for the ear'), 0, { hidden: true }), drawing(at, 250)), 250),
		(at) => lay(at.h('li', lay(at.h('button', 'Done'), 0, { hidden: true }), drawing(at, 250)), 250),
	);
	assert.deepEqual(items.map((item) => isHeld(item.children[1])), [false, false]);
});

// On paper: the same sheet with nothing but its heading, 81% empty, for a list of numbered steps set as rows, for one with
// a box to tick at the start of each line, and for one with a sign there.
test('in an item laid out as a row a block has nothing over it: its number, box or sign stands beside it', () => {
	const row = (display, sign) => (at) => {
		const number = lay(at.h(sign, ...(sign === 'input' ? [] : ['1'])), LINE, { width: 30, display: 'block' });
		return lay(at.h('li', number, drawing(at, 250)), 250, { display, flexDirection: 'row' });
	};
	const { items } = listOf(row('flex', 'span'), row('grid', 'b'), row('flex', 'input'), row('flex', 'svg'));
	assert.deepEqual(items.map((item) => isHeld(item.children[1])), [false, false, false, false]);
});

test('nor has it where its number is set by position or floats, and a block that floats itself hangs on no words', () => {
	const number = (look) => (at) => lay(at.h('li', lay(at.h('b', '1'), LINE, { width: 30, display: 'block', ...look }), drawing(at, 250, 30)), 280);
	const { items } = listOf(
		number({ position: 'absolute' }),
		number({ float: 'left' }),
		(at) => lay(at.h('li', at.words(1), lay(at.h('div', at.picture(100, LINE, 200)), 100, { top: LINE, width: 200, float: 'right' })), 120),
		// (set in a column, one under the other, the words are over the block as they are in any box)
		(at) => lay(at.h('li', at.words(1), drawing(at, 250, LINE)), 270, { display: 'flex', flexDirection: 'column' }),
	);
	assert.deepEqual(items.map((item) => isHeld(item.children[item.children.length - 1])), [false, false, false, true]);
});

test('the lines of words over a block are counted, not the room they take', () => {
	const listing = (at, top, height = 200) => lay(at.h('pre', 'a listing'), height, { top });
	const formula = (at, top, height) => lay(at.h('span', 'x = 1'), height, { display: 'inline', top, left: 200, width: 90 });
	// (one line of words holds the block; two or three that open a long item are left free, as they would be torn)
	const { items } = listOf(
		(at) => lay(at.h('li', at.words(1, 14), listing(at, 34)), 248, { paddingTop: '14px' }),
		(at) => lay(at.h('li', at.words(1, 30, { says: 'We set' }), formula(at, 0, 64), listing(at, 64)), 264),
		(at) => lay(at.h('li', at.words(1), at.br(), listing(at, 20)), 220),
		(at) => lay(at.h('li', at.words(2, 0, { says: 'Do this:' }), listing(at, 40)), 240),
		(at) => lay(at.h('li', lay(at.h('span', 'Words set as a block of five lines:'), 100, { display: 'block' }), listing(at, 100)), 300),
		(at) => lay(at.h('li', lay(at.h('div', 'new'), 60, { float: 'right', width: 60 }), at.words(2, 0, { says: 'Do this:' }), listing(at, 60)), 260),
		(at) => lay(at.h('li', at.picture(150), at.br(), at.words(1, 156, { says: 'and so:' }), listing(at, 176)), 376),
		(at) => lay(at.h('li', lay(at.h('a', at.picture(150)), LINE, { display: 'inline', top: 136 }), at.br(), at.words(1, 156, { says: 'and so:' }), listing(at, 176)), 376),
	);
	const block = (item) => item.children[item.children.length - 1];
	const held = ['room inside the item', 'a tall formula in its one line', 'a line break after its one line', 'five lines set as a block', 'a picture that opens the item, a line under it', 'the same in a link'];
	const free = ['two lines', 'two lines, a floating sign before them'];
	assert.deepEqual(items.map((item) => isHeld(block(item))), [true, true, true, false, true, false, true, true], `held: ${held.join('; ')}. Free: ${free.join('; ')}`);
	assert.deepEqual(items.map(isWhole), items.map(() => false));
});

// On paper: eight such items (two lines, a picture of 70 px, twelve lines of text) take 4 sheets, the first three full to
// 95% and more. Whole, they took 5, and four of these were 18% to 29% empty. A paragraph with the same in it
// (readPictures) is whole only with a few lines under its picture, and parts after that.
test('an item with a small picture and a long text of its own under it may part in that text', () => {
	const { items: [item] } = listOf((at) => {
		const tail = lay(at.h('p', at.words(12, 110)), 240, { top: 110 });
		return lay(at.h('li', at.words(2), drawing(at, 70, 40), tail), 350);
	});
	assert.ok(!isWhole(item), 'twelve lines have a place to part');
});

test('such an item with little under its picture is one piece, whatever room it has inside', () => {
	const under = (at, lines) => lay(at.h('p', at.words(lines, 210)), lines * LINE, { top: 210 });
	const item = (at, height, ...rest) => lay(at.h('li', at.words(2), drawing(at, 170, 40), ...rest), height);
	const cases = [
		['three lines under it', (at) => item(at, 270, under(at, 3)), true],
		['four', (at) => item(at, 290, under(at, 4)), false],
		['twelve loose lines', (at) => item(at, 450, at.words(12, 210)), false],
		['nothing, in a frame with room', (at) => lay(item(at, 300), 300, { paddingBottom: '90px' }), true],
		['a long text that is not displayed', (at) => item(at, 210, lay(at.h('p', 'for the ear'), 0, { hidden: true })), true],
		['a second picture', (at) => item(at, 390, drawing(at, 170, 220)), false],
		['a list of five points', (at) => item(at, 310, lay(at.h('ul'), 100, { top: 210 })), false],
		['one line, the picture itself over half a sheet', (at) => lay(at.h('li', at.words(2), drawing(at, 400, 40), lay(at.h('p', at.words(1, 440)), LINE, { top: 440 })), 460), false],
	];
	const { items, before, after } = listOf(...cases.map(([, make]) => make));
	cases.forEach(([name, , whole], k) => assert.equal(isWhole(items[k]), whole, name));
	assert.deepEqual(items.map((el) => isHeld(el.children[0])), items.map(() => false), 'and no picture is held to two lines that would be torn for it');
	assert.equal(after(), before);
});

test('words between two blocks, and a block in a paragraph, are asked of the piece itself: a cell, a figure\'s caption and a table are not entered', () => {
	const at = page();
	const inCell = drawing(at, 100, LINE);
	const table = lay(at.h('table', at.h('tbody', at.h('tr', at.h('td', at.words(1), inCell)))), 120);
	const inDetails = drawing(at, 100, LINE);
	const details = lay(at.h('details', at.h('summary', 'More'), at.words(1), inDetails), 140);
	at.add(table, details);
	const { before, after } = at.mark();
	assert.deepEqual([inCell, inDetails].map(isHeld), [false, false]);
	assert.equal(after(), before);
});

// ---------------------------------------------------------------- how many lines of its own words an item keeps together

const keeps = (el) => el.getAttribute(TEXT_MARKS.lines);

/** What such an item holds besides its words, from `top` on: a table, which nothing announces, and a list of so many points. */
const cells = (at, top) => lay(at.h('table'), 160, { top });
const points = (at, top, count = 8) => lay(at.h('ul', ...Array.from({ length: count }, (_, k) => lay(at.h('li', at.words(1, top + k * LINE)), LINE, { top: top + k * LINE }))), count * LINE, { top });

// On paper: the last of three lines alone at the head of a sheet, the other two at the foot of the one before, 72 times on 700
// made-up pages of lists. (The browser keeps two lines at a sheet's foot and leaves what is over: 2 + 1.)
test('three lines of an item\'s own words stay together, over its blocks, between them and under them', () => {
	const cases = [
		['over a long list', (at) => lay(at.h('li', at.words(3), points(at, 60)), 220), '3'],
		['over a table', (at) => lay(at.h('li', at.words(3), cells(at, 60)), 220), '3'],
		['between two tables', (at) => lay(at.h('li', cells(at, 0), at.words(3, 160), cells(at, 220)), 380), '3'],
		['under a table', (at) => lay(at.h('li', cells(at, 0), at.words(3, 160)), 220), '3'],
		['two lines', (at) => lay(at.h('li', at.words(2), cells(at, 40)), 200), null],
		['five lines', (at) => lay(at.h('li', at.words(5), cells(at, 100)), 260), null],
		['three lines and nothing else: the item is whole', (at) => lay(at.h('li', at.words(3)), 60), null],
		['three lines over a short list: the item is whole', (at) => lay(at.h('li', at.words(3), points(at, 60, 3)), 120), null],
	];
	const { items, before, after } = listOf(...cases.map(([, make]) => make));
	cases.forEach(([name, , lines], k) => assert.equal(keeps(items[k]), lines, name));
	assert.equal(after(), before);
});

// On paper: with three lines kept in every such item, four lines were torn 3 + 1 where two and two had been, and so were four
// that open an item over a list held to them: the list takes the last lines along, and past three there is one.
test('the number of lines an item keeps is right for all its words, or it keeps the two that every text keeps', () => {
	const cases = [
		['three lines and four', (at) => lay(at.h('li', at.words(3), cells(at, 60), at.words(4, 220)), 300), '4'],
		['three lines, four and five', (at) => lay(at.h('li', at.words(3), cells(at, 60), at.words(4, 220), cells(at, 300), at.words(5, 460)), 560), null],
		['four lines over a table, then three', (at) => lay(at.h('li', at.words(4), cells(at, 80), at.words(3, 240)), 300), '4'],
		['four lines over a list held to them, then three', (at) => lay(at.h('li', at.words(4), points(at, 80), at.words(3, 240)), 300), null],
		['four lines that announce a listing, then three', (at) => lay(at.h('li', at.words(4, 0, { says: 'Do this:' }), lay(at.h('pre', 'a listing'), 160, { top: 80 }), at.words(3, 240)), 300), null],
		['five lines over a list held to them, then three', (at) => lay(at.h('li', at.words(5), points(at, 100), at.words(3, 260)), 320), '3'],
		['three lines, then four over a list held to them', (at) => lay(at.h('li', at.words(3), cells(at, 60), at.words(4, 220), points(at, 300)), 460), '4'],
		['four lines over a list held to them', (at) => lay(at.h('li', at.words(4), points(at, 80)), 240), null],
	];
	const { items, before, after } = listOf(...cases.map(([, make]) => make));
	cases.forEach(([name, , lines], k) => assert.equal(keeps(items[k]), lines, name));
	assert.equal(after(), before);
});

test('the stylesheet has a rule for each number, and what stands in such an item keeps its two lines', () => {
	for (const lines of [3, 4]) assert.ok(LISTS.includes(`li[data-pe-lines='${lines}'] { orphans: ${lines}; }`), `${lines} lines`);
	assert.match(LISTS, /li\[data-pe-lines\] > div \{ orphans: 2; \}/, 'text right in a box');
	assert.match(TYPE, /\.theme-doc-markdown p,\s*html\[data-pe\] \.theme-doc-markdown li \{[^}]*orphans: 2;/, 'a paragraph and a nested item');
});

// ---------------------------------------------------------------- the room an item asks for at its start

/** What an item asks for, in px; null where it asks for nothing. */
const roomOf = (el) => (el.hasAttribute(TEXT_MARKS.room) ? el.style.getPropertyValue(ROOM) : null);

/** Words that announce what stands under them, so many lines of them; a text of so many lines from `top` on; a listing. */
const leading = (at, lines) => at.words(lines, 0, { says: 'Do this:' });
const tail = (at, lines, top) => lay(at.h('p', at.words(lines, top)), lines * LINE, { top });
const listing = (at, height, top) => lay(at.h('pre', 'a listing'), height, { top });

/** A table with a heading row and rows of a line, from `top` on; `tied`: how many of them stay with the row under them. */
const rowsOf = (at, count, top, tied = 0) => lay(at.h('table',
	at.h('thead', lay(at.h('tr'), LINE, { top })),
	at.h('tbody', ...Array.from({ length: count }, (_, k) => {
		const row = lay(at.h('tr'), LINE, { top: top + (k + 1) * LINE });
		if (k < tied) row.setAttribute(ROW_MARK, 'next');
		return row;
	}))), (count + 1) * LINE, { top });

// On paper: two or three lines at the foot of a sheet and what they announce on the next, in 5 to 22 of 85 places a sheet's edge
// can fall on, over sixteen shapes of item; held to its words the block took the last of them along and left the others.
test('two or three lines that open a long item ask for room for themselves and the head of what they lead to', () => {
	const cases = [
		['a small picture: whole', (at) => lay(at.h('li', at.words(2), drawing(at, 70, 40), tail(at, 12, 110)), 350), '110px'],
		['a list: its first point', (at) => lay(at.h('li', leading(at, 3), points(at, 60)), 220), '80px'],
		['a list of two: both, as its last point is not to stand alone on the next sheet', (at) => {
			const nested = lay(at.h('ul', ...[[1, 40], [2, 60]].map(([lines, top]) => lay(at.h('li', at.words(lines, top)), lines * LINE, { top }))), 60, { top: 40 });
			return lay(at.h('li', leading(at, 2), nested, tail(at, 8, 100)), 260);
		}, '100px'],
		['a list whose first item is a text: two lines of it', (at) => {
			const nested = lay(at.h('ul', lay(at.h('li', at.words(5, 40)), 100, { top: 40 }), lay(at.h('li', at.words(6, 140)), 120, { top: 140 })), 220, { top: 40 });
			return lay(at.h('li', leading(at, 2), nested), 260);
		}, '80px'],
		['a list whose first point has its own under one line: that line, and the two points tied there', (at) => {
			const inner = lay(at.h('li', at.words(1, 40), points(at, 60)), 180, { top: 40 });
			return lay(at.h('li', leading(at, 2), lay(at.h('ul', inner, lay(at.h('li', at.words(1, 220)), LINE, { top: 220 })), 200, { top: 40 })), 240);
		}, '100px'],
		['a text: two lines of it', (at) => lay(at.h('li', leading(at, 2), tail(at, 9, 40)), 220), '80px'],
		['a text of three lines: all of it', (at) => lay(at.h('li', leading(at, 2), tail(at, 3, 40), at.words(9, 100)), 280), '100px'],
		['a listing: whole', (at) => lay(at.h('li', leading(at, 3), listing(at, 80, 60), at.words(9, 140)), 320), '140px'],
		['a short table: whole', (at) => lay(at.h('li', leading(at, 2), rowsOf(at, 4, 40), at.words(9, 140)), 320), '140px'],
		['a long table: its head and the rows tied to the first', (at) => lay(at.h('li', leading(at, 2), rowsOf(at, 14, 40, 1)), 340), '100px'],
	];
	const { items, before, after } = listOf(...cases.map(([, make]) => make));
	cases.forEach(([name, , room], k) => assert.equal(roomOf(items[k]), room, name));
	assert.deepEqual(items.map((el) => isHeld(el.children[0])), items.map(() => false), 'and nothing is held to words that would be torn for it');
	assert.equal(after(), before, 'the inline property goes too');
});

test('an item asks for none where its words need none, where it would cost too much, and where a box at its start would show', () => {
	const cases = [
		['one line: the listing is held to it', (at) => lay(at.h('li', leading(at, 1), listing(at, 80, 20), at.words(9, 100)), 280)],
		['four lines: two of them may stay', (at) => lay(at.h('li', leading(at, 4), listing(at, 80, 80), at.words(9, 160)), 340)],
		['a short item: it is whole', (at) => lay(at.h('li', leading(at, 2), listing(at, 40, 40)), 80)],
		['words that announce nothing, over a list', (at) => lay(at.h('li', at.words(3), points(at, 60)), 220)],
		['words that announce nothing, over a listing', (at) => lay(at.h('li', at.words(3), listing(at, 80, 60), at.words(9, 140)), 320)],
		['words and picture over a fifth of a sheet', (at) => lay(at.h('li', at.words(2), drawing(at, 120, 40), tail(at, 12, 160)), 400)],
		['words under a table', (at) => lay(at.h('li', cells(at, 0), at.words(2, 160, { says: 'Do this:' }), listing(at, 80, 200), at.words(9, 280)), 460)],
		['its point stands in its text', (at) => lay(at.h('li', leading(at, 3), points(at, 60)), 220, { listStylePosition: 'inside', listStyleType: 'disc' })],
		['its author puts a sign before its text', (at) => Object.assign(lay(at.h('li', leading(at, 3), points(at, 60)), 220), { puts: '"x"' })],
		['it sets its parts side by side', (at) => lay(at.h('li', leading(at, 3), points(at, 60)), 220, { display: 'flex', flexDirection: 'row' })],
	];
	const { items, before, after } = listOf(...cases.map(([, make]) => make));
	cases.forEach(([name], k) => assert.equal(roomOf(items[k]), null, name));
	assert.equal(after(), before);
});

test('an item inside another asks for its own room, and that is a part of what the outer one asks for', () => {
	const { items: [outer], after, before } = listOf((at) => {
		const inner = lay(at.h('li', at.words(2, 40, { says: 'And this:' }), points(at, 80)), 200, { top: 40 });
		const more = lay(at.h('li', at.words(1, 240)), LINE, { top: 240 });
		return lay(at.h('li', leading(at, 2), lay(at.h('ul', inner, more), 220, { top: 40 })), 260);
	});
	// (the inner item is long, and so free of the one after it: its two lines and its first point are all that must be there)
	assert.deepEqual([outer, outer.children[0].children[0]].map(roomOf), ['100px', '60px']);
	assert.equal(after(), before);
});

// On paper, a page of today: the words of an item announce its points at the foot of sheet 7, the points stand on sheet 8. All three
// of them had to be asked for, as a list's first two are tied and its last two, and that was more than may be. And another page
// took seven sheets for six, as an item went over whose words and first point had room and whose second had none.
test('of the list under it an item asks for one point, and that one is free of the next', () => {
	const freeOf = (item) => Array.from(item.children.find((child) => child.localName === 'ul').children, (point) => point.getAttribute(TEXT_MARKS.free));
	const listAt = (at, lines) => {
		let top = 40;
		const made = lines.map((n) => { const point = lay(at.h('li', at.words(n, top)), n * LINE, { top }); top += n * LINE; return point; });
		return lay(at.h('ul', ...made), top - 40, { top: 40 });
	};
	const cases = [
		['three points of three lines', [3, 3, 3], '100px', ['first', null, null]],
		['two points: the pair stays together', [2, 2], '120px', ['first', null]],
		['two points, the last one long: it may open a sheet, and the first stands under the words', [1, 6], '60px', ['last first', null]],
		['one point', [6], '80px', [null]],
		['a long first point: it was free before', [5, 1, 1], '80px', ['first', null, null]],
	];
	const { items, before, after } = listOf(...cases.map(([, lines]) => (at) => lay(at.h('li', leading(at, 2), listAt(at, lines), tail(at, 8, 40 + 9 * LINE)), 400)));
	cases.forEach(([name, , room, free], k) => assert.deepEqual([roomOf(items[k]), freeOf(items[k])], [room, free], name));
	assert.equal(after(), before);
});

test('a list under words that ask for no room keeps its first two points together', () => {
	const isTied = (item) => item.children.find((child) => child.localName === 'ul').children[0].getAttribute(TEXT_MARKS.free) === null;
	const { items } = listOf(
		(at) => lay(at.h('li', at.words(3), points(at, 60)), 220), // (they announce nothing)
		(at) => lay(at.h('li', leading(at, 3), points(at, 60)), 220, { listStylePosition: 'inside', listStyleType: 'disc' }), // (no box can stand before them)
		(at) => { // (a picture of 140 px in the first point: more than may be asked for)
			const high = lay(at.h('li', drawing(at, 140, 40)), 140, { top: 40, lineHeight: '60px' });
			return lay(at.h('li', leading(at, 2), lay(at.h('ul', high, lay(at.h('li', at.words(1, 180)), LINE, { top: 180 }), lay(at.h('li', at.words(1, 200)), LINE, { top: 200 })), 180, { top: 40 }), tail(at, 8, 220)), 380);
		},
	);
	assert.deepEqual(items.map(roomOf), [null, null, null]);
	assert.deepEqual(items.map(isTied), [true, true, true]);
});

test('the stylesheet puts the room before the words as a box in one piece that moves nothing; in a browser this was not tried in no item asks', () => {
	const rule = /li\[data-pe-room\]::before \{([^}]*)\}/.exec(LISTS);
	assert.ok(rule, 'the rule');
	for (const part of ["content: ''", 'display: block', `height: var(${ROOM})`, `margin-bottom: calc(-1 * var(${ROOM}))`, 'break-inside: avoid']) assert.ok(rule[1].includes(part), part);
	const at = page();
	const item = lay(at.h('li', leading(at, 3), points(at, 60)), 220);
	at.add(lay(at.h('ul', item), 220));
	at.ctx.caps = { ...at.ctx.caps, exactCount: false };
	at.mark();
	assert.equal(roomOf(item), null);
});
