/**
 * b1c-place.test.mjs: what the preview's pager keeps when the options change (../preview/pager.js), beside the words and
 * the code that a line's end may not take apart (../fit/line-ends.js, ../fit/line-words.js). The pager keeps the reader's
 * place as a character of the page's own text; the text that follows a held word, or a place in a long piece of code, is
 * in a text node the rule makes afresh at every change of options. So the pager keeps, with the node, the page's own
 * element round the character and the number of the page's letters before it there, and finds the character again by
 * these (pager.js > lastingOf, letterAt, placeUsable). Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   paged() lays a paragraph out by its letters: PER_LINE on a line, PER_SHEET lines on a sheet, whatever nodes they
 *   stand in. All the texts are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import lineEnds from '../fit/line-ends.js';
import { PAGER_MARK, createPager } from '../preview/pager.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const LAYOUT = Object.freeze({ W: 663, H: 200, pitch: 759, shrink: 1 });
const LINE = 20;
const PER_SHEET = LAYOUT.H / LINE;

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });

/** The text nodes in an element, in order. */
const nodesIn = (element) => Array.from(element.childNodes).flatMap((node) => (node.nodeType === 3 ? [node] : node.nodeType === 1 ? nodesIn(node) : []));

/** Where the letter at `offset` of a text node stands in its paragraph's text. */
function letterOf(paragraph, node, offset) {
	let from = 0;
	for (const one of nodesIn(paragraph)) {
		if (one === node) return from + offset;
		from += one.nodeValue.length;
	}
	return null;
}

/** One paragraph, laid out by its letters over sheets of PER_SHEET lines; `at.perLine` letters stand on a line. */
function paged(build, rules = (ctx) => lineEnds.apply(ctx)) {
	const view = fakeView();
	const { win, doc, text } = view;
	const paragraph = build(doc);
	for (const child of Array.from(text.childNodes)) text.removeChild(child);
	text.appendChild(paragraph);
	const at = { perLine: 50, up: false };
	const host = h(doc, 'div', { class: 'pe-preview-pane' });
	doc.body.appendChild(h(doc, 'dialog', {}, host));
	const move = () => {
		const style = doc.head.childNodes.find((node) => node.nodeType === 1 && node.hasAttribute(PAGER_MARK));
		const found = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(style ? style.textContent : '');
		return found ? { x: Number(found[1]), y: Number(found[2]), s: Number(found[3]) } : { x: 0, y: 0, s: 1 };
	};
	const boxOf = (letter, width = 8) => {
		const line = Math.floor(letter / at.perLine);
		const { x, y, s } = move();
		return rect(x + s * (Math.floor(line / PER_SHEET) * LAYOUT.pitch + (letter % at.perLine) * 8), y + s * ((line % PER_SHEET) * LINE + 2), s * width, s * (LINE - 4));
	};
	const sheets = () => Math.ceil(Math.ceil(paragraph.textContent.length / at.perLine) / PER_SHEET);
	const columns = () => (at.up ? Array.from({ length: sheets() }, (unused, col) => boxOf(col * PER_SHEET * at.perLine, 400)) : []);
	for (const element of [paragraph, text, view.article]) if (element) element.getClientRects = columns;
	doc.body.getBoundingClientRect = () => {
		const { x, y, s } = move();
		return at.up ? rect(x, y, s * LAYOUT.W, s * LAYOUT.H) : rect(0, 0, 1200, 9000);
	};
	host.getBoundingClientRect = () => rect(100, 40, 900, 760);
	doc.createRange = () => ({
		setStart(node, offset) { Object.assign(this, { node, offset }); },
		setEnd() {},
		getClientRects() {
			const letter = at.up ? letterOf(paragraph, this.node, this.offset) : null;
			return letter === null ? [] : [boxOf(letter)];
		},
	});
	doc.createTreeWalker = (root) => {
		const all = [];
		const walk = (node) => { for (const child of node.childNodes) { all.push(child); if (child.nodeType === 1) walk(child); } };
		walk(root);
		let i = -1;
		return {
			get currentNode() { return i < 0 ? root : all[i]; },
			set currentNode(node) { i = all.indexOf(node); },
			nextNode() { for (i += 1; i < all.length; i += 1) if (all[i].nodeType === 3) return all[i]; return null; },
		};
	};
	win.getComputedStyle = () => ({ getPropertyValue: () => '', display: 'inline', paddingRight: '0px', borderRightWidth: '0px' });
	const edition = { entered: true, measured: null, ctx: null };
	const pager = createPager(edition, {
		measure: () => { at.up = true; return { ...LAYOUT, sheets: sheets() }; },
		unshow: () => { at.up = false; },
		describe: () => null,
		stack: () => false,
	});
	/** Enters the edition as far as this rule goes, and shows its sheets. */
	const enter = () => {
		edition.ctx = view.contextFor({});
		rules(edition.ctx);
		return pager.keep(edition.ctx, host);
	};
	/** The options change: the sheets come down, the page's changes are taken back, and the rules run again. */
	const change = (perLine) => {
		pager.down();
		edition.ctx.ledger.restore();
		at.perLine = perLine;
		return enter();
	};
	return { doc, paragraph, pager, at, enter, change };
}

/** The sheet on which the letter at this place of the paragraph stands. */
const sheetOf = (letter, perLine) => Math.floor(Math.floor(letter / perLine) / PER_SHEET) + 1;

const FILL = 'some made up words follow here and on they go to the end of it ';

/** Turns to sheet 6 of a paragraph, changes the options, and says where the first letter of that sheet went. */
function turnAndChange(build) {
	const page = paged(build);
	page.enter();
	assert.equal(page.pager.show(6).sheet, 6);
	const first = 5 * PER_SHEET * page.at.perLine;
	const after = page.change(30);
	return { shown: after.sheet, wanted: sheetOf(first, 30), sheets: after.sheets };
}

test('a paragraph with nothing held in it: the text the reader had before them is shown again when the options change', () => {
	const { shown, wanted } = turnAndChange((doc) => h(doc, 'p', {}, FILL.repeat(80)));
	assert.equal(wanted, 9);
	assert.equal(shown, wanted);
});

test('the same with a dash held in the paragraph before that place', () => {
	const { shown, wanted } = turnAndChange((doc) => h(doc, 'p', {}, `The first — and then ${FILL.repeat(80)}`));
	assert.equal(shown, wanted);
});

test('the same with a compound held before it', () => {
	const { shown, wanted } = turnAndChange((doc) => h(doc, 'p', {}, `The x-axis and then ${FILL.repeat(80)}`));
	assert.equal(shown, wanted);
});

test('and where the first word the reader reads is a held one itself: its letters are the page\'s, and the place is kept in them', () => {
	// (2498 letters before the compound: its "a" is letter 2500, the first of sheet 6. The span round it is made afresh.)
	const before = `${FILL.repeat(40).slice(0, 2497)} `;
	const { shown, wanted } = turnAndChange((doc) => h(doc, 'p', {}, `${before}x-axis and then ${FILL.repeat(40)}`));
	assert.equal(before.length, 2498);
	assert.equal(wanted, 9);
	assert.equal(shown, wanted);
});

test('and where it stands in a part of a long piece of code: the span round a part is not marked as the engine\'s own, and the place is kept all the same', () => {
	// (A long piece is divided, and each part stands in a span the page's letters are moved into: fit/line-ends.js > letPart.
	// Such a span is made afresh with every enter, as the one round a word is, but carries no mark of the engine's: what
	// reads the words of a heading or a link must find them. Letter 2500, the first of sheet 6, is the "u" of the code.)
	const before = `${FILL.repeat(40).slice(0, 2497)} `;
	const { shown, wanted } = turnAndChange((doc) => h(doc, 'p', {}, before, h(doc, 'code', {}, 'houses.rob(first_house).then(second_house)'), ` and then ${FILL.repeat(40)}`));
	assert.equal(wanted, 9);
	assert.equal(shown, wanted);
});

test('and in a word that is joined to a formula by a hyphen: one span holds both, unmarked too', () => {
	const before = `${FILL.repeat(40).slice(0, 2497)} `;
	const formula = (doc) => h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, h(doc, 'span', { class: 'base' }, 'x')));
	const { shown, wanted } = turnAndChange((doc) => h(doc, 'p', {}, before, formula(doc), `-axis and then ${FILL.repeat(40)}`));
	assert.equal(wanted, 9);
	assert.equal(shown, wanted);
});

test('a word that is held under one choice of options and free under the next: its letters count either way', () => {
	// (No rule runs here: the span is made by hand, as the rules make it, and taken away by hand for the next choice. The
	// place is letter 2500 of the paragraph: with lines of 25 letters the first of sheet 11. Were the 41 letters of the held
	// word not counted while they are held, the place would be looked for 41 letters early, on sheet 10.)
	const held = 'x-axis-of-the-first-kind-of-made-up-words';
	let span = null;
	const page = paged((doc) => {
		span = h(doc, 'span', { 'data-pe-nobr': '', 'data-pe-gen': '' }, held);
		return h(doc, 'p', {}, 'Some words and then ', span, ` ${FILL.repeat(80)}`);
	}, () => {});
	page.enter();
	assert.equal(page.pager.show(6).sheet, 6);
	page.pager.down();
	span.parentNode.insertBefore(page.doc.createTextNode(held), span);
	span.parentNode.removeChild(span);
	page.at.perLine = 25;
	assert.equal(sheetOf(2500 - held.length, 25), 10);
	assert.equal(page.enter().sheet, sheetOf(2500, 25));
});

test('a text node that stands, and holds other letters now, is not taken at its word', () => {
	// (As above, by hand; but the held letters were taken from the head of the very node the place is kept in, as a rule
	// takes a closing bracket from the text after a formula, and are given back to it for the next choice. The node is the
	// same and long enough: the same offset in it is another letter, 41 letters early.)
	const held = 'x-axis-of-the-first-kind-of-made-up-words';
	let span = null;
	const page = paged((doc) => {
		span = h(doc, 'span', { 'data-pe-nobr': '', 'data-pe-gen': '' }, held);
		return h(doc, 'p', {}, 'Some words and then ', span, ` ${FILL.repeat(80)}`);
	}, () => {});
	page.enter();
	assert.equal(page.pager.show(6).sheet, 6);
	page.pager.down();
	const after = span.nextSibling;
	after.nodeValue = `${held}${after.nodeValue}`;
	span.parentNode.removeChild(span);
	page.at.perLine = 25;
	assert.equal(page.enter().sheet, sheetOf(2500, 25));
});

test('what the engine writes itself is still no place to keep, whatever holds a word inside it', () => {
	// (39 fills are 2457 letters. A card of the engine's follows, 250 letters; a word in it is held as a word of the page's
	// would be, and stands on letters 2497 to 2505: sheet 6 opens in it. The place is the first letter of the page's own after
	// the card, letter 2707: on sheet 10 of the narrower lines, where a place kept in the card's word would be on sheet 9.)
	const card = (doc) => h(doc, 'span', { class: 'pe-card', 'data-pe-gen': '' }, 'The card of the engine has words too: a '.padEnd(40, 'x'), h(doc, 'span', { 'data-pe-nobr': '', 'data-pe-gen': '' }, 'a made-up'), ' word. '.padEnd(201, 'x'));
	const { shown } = turnAndChange((doc) => h(doc, 'p', {}, FILL.repeat(39), card(doc), FILL.repeat(40)));
	assert.equal(FILL.repeat(39).length, 2457);
	assert.equal(sheetOf(2500, 30), 9);
	assert.equal(shown, sheetOf(2457 + 250, 30));
	assert.equal(shown, 10);
});
