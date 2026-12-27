/**
 * maths.test.mjs: the fitting rule for formulas (../fit/maths.js) on a fake page whose boxes the
 * test sets by hand: a display formula that fits is left alone, a wide one is measured in em of
 * its own type, one too wide for one line is broken at its pieces, a piece too wide for the floor
 * goes below it, an equation tag counts on both sides, formulas in table cells are the table's,
 * an overhang becomes a margin, an opening mark is held to the formula it touches, the log, and the page given
 * back to the letter. Then what the stylesheet says of a formula in a line (css/print/_maths.scss): the ink of the
 * words beside it, and the room of its own signs alone.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   display() builds a display formula as KaTeX writes it, with the boxes of its pieces (and of
 *   its tag) on the screen in px at 16px type. A new mark gets a case with the boxes that call
 *   for it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import maths from '../fit/maths.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** A browser's styles for the fake page: every formula is set at 16px, nothing is shown unless a case says so. */
function layOut(view) {
	view.win.getComputedStyle = () => ({ fontSize: '16px', getPropertyValue: () => '' });
	const prototype = Object.getPrototypeOf(view.doc.body);
	prototype.getClientRects = () => [];
	prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
	Object.defineProperty(prototype, 'childElementCount', { configurable: true, get() { return this.children.length; } });
}

/** A box on the screen from `left` to `right`. */
function at(element, left, right) {
	element.getBoundingClientRect = () => ({ left, top: 0, right, bottom: 10, width: right - left, height: 10 });
	return element;
}

/** A display formula whose pieces span [left, right] each; `tag` is the width of its equation tag. */
function display(doc, pieces, tag = 0) {
	const bases = pieces.map(([left, right]) => at(h(doc, 'span', { class: 'base' }, 'x'), left, right));
	const tagged = tag ? [at(h(doc, 'span', { class: 'tag' }, '(1)'), 0, tag)] : [];
	return h(doc, 'span', { class: 'katex-display' },
		h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, ...bases, ...tagged)));
}

/** The rule's log entry for this enter. */
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:maths').data;

test('a display formula that could be too wide is measured in em, broken at its pieces or let below the floor', () => {
	const view = fakeView();
	layOut(view);
	const add = (formula) => view.text.appendChild(formula);
	const narrow = add(display(view.doc, [[0, 100], [100, 200]]));
	const wide = add(display(view.doc, [[0, 200], [200, 500]]));
	const broken = add(display(view.doc, [[0, 500], [500, 1100]]));
	const single = add(display(view.doc, [[0, 1200]]));
	const tagged = add(display(view.doc, [[0, 300]], 40));
	const brokenTight = add(display(view.doc, [[0, 1200], [1200, 1300]]));
	const inCell = display(view.doc, [[0, 1200]]);
	view.text.appendChild(h(view.doc, 'table', {}, h(view.doc, 'tbody', {}, h(view.doc, 'tr', {}, h(view.doc, 'td', {}, inCell)))));
	let named = 0;
	const { el } = view.log;
	view.log.el = (element) => {
		named += 1;
		return el(element);
	};
	maths.apply(view.contextFor({}));
	assert.equal(named, 0, 'a name counts a section\'s elements: none is made for a log nobody reads');

	const marks = (element) => ['data-pe-wide', 'data-pe-wrap', 'data-pe-tight'].filter((name) => element.hasAttribute(name)).join(' ');
	const value = (element, name) => element.style.getPropertyValue(name);
	assert.equal(marks(narrow), '', '12.5 em always fits');
	assert.equal(marks(wide), 'data-pe-wide');
	assert.equal(value(wide, '--pe-math-em'), '31.55');
	assert.equal(marks(broken), 'data-pe-wide data-pe-wrap', '68.75 em in two pieces');
	assert.equal(value(broken, '--pe-math-piece-em'), '37.80', 'its widest piece');
	assert.equal(marks(single), 'data-pe-wide data-pe-tight', 'one piece of 75 em');
	assert.equal(value(single, '--pe-math-piece-em'), '75.30');
	assert.equal(value(tagged, '--pe-math-em'), '26.05', 'the tag and an em of room counted on both sides');
	assert.equal(marks(brokenTight), 'data-pe-wide data-pe-wrap data-pe-tight', 'broken, and a piece still too wide');
	assert.equal(marks(inCell), '', 'a formula in a table cell is the table\'s');
	assert.deepEqual(logged(view).displays.map((entry) => entry.em), [12.5, 31.25, 68.75, 75, 25.75, 81.25]);
	assert.deepEqual(logged(view).displays.map((entry) => ({ ...entry }).el), [narrow, wide, broken, single, tagged, brokenTight].map((formula) => el(formula)), 'and each is there when it is read');
});

test('a formula whose ink starts left of its box gets the overhang as a margin on its left', () => {
	const view = fakeView();
	layOut(view);
	const formula = (inkLeft) => {
		const leaf = h(view.doc, 'span', {}, 'Σ');
		leaf.getClientRects = () => [{ left: inkLeft, width: 5 }];
		const element = at(h(view.doc, 'span', { class: 'katex' }, h(view.doc, 'span', { class: 'katex-html' }, h(view.doc, 'span', {}, leaf))), 100, 140);
		element.getClientRects = () => [{}];
		return view.text.appendChild(h(view.doc, 'p', {}, element)).firstElementChild;
	};
	const overhang = formula(90);
	const sideRoom = formula(98);
	maths.apply(view.contextFor({}));
	assert.equal(overhang.hasAttribute('data-pe-hang'), true);
	assert.equal(overhang.style.getPropertyValue('--pe-math-hang'), '0.675', '10px of 16px, and a slack');
	assert.equal(sideRoom.hasAttribute('data-pe-hang'), false, 'under a quarter em is a glyph\'s own side room');
	assert.deepEqual(logged(view).hangs.map((entry) => entry.hang), [0.675]);
});

/** A formula in running text, drawn as one box. */
const inline = (doc) => h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, h(doc, 'span', { class: 'base' }, 'x')));

/** What is held to a formula: the texts of the page's spans that do not break. */
const heldIn = (block) => block.querySelectorAll('.pe-nobr').map((span) => span.textContent);

test('an opening bracket or quotation mark that touches a formula is held to it, and nothing else is', () => {
	const view = fakeView();
	layOut(view);
	const { doc } = view;
	const p = (...parts) => view.text.appendChild(h(doc, 'p', {}, ...parts));
	const bracket = p('see one (', inline(doc), ')');
	const both = p('see two ("', inline(doc), '")');
	const curly = p('see three \u201c', inline(doc), '\u201d');
	const alone = p(inline(doc), '(', inline(doc), ')');
	const spaced = p('see four ( ', inline(doc), ' )');
	const word = p('the sub', inline(doc));
	const closing = p('(one)', inline(doc));
	const first = p(inline(doc), ' opens the line');
	const nested = p('see (', h(doc, 'em', {}, 'five'), inline(doc));
	const heading = view.text.appendChild(h(doc, 'h2', { id: 'made-up' }, 'Of (', inline(doc), ')'));
	const table = view.text.appendChild(h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, '[', inline(doc), ']')))));
	const written = [bracket, both, curly, alone, spaced, word, closing, first, nested, heading, table].map((block) => block.textContent);
	maths.apply(view.contextFor({}));

	assert.deepEqual(heldIn(bracket), ['('], 'the bracket alone, not the word before it');
	assert.equal(bracket.childNodes[0].nodeValue, 'see one ');
	assert.equal(bracket.querySelector('.pe-nobr').nextSibling.className, 'katex', 'right before the formula');
	assert.deepEqual(heldIn(both), ['("'], 'every mark that touches it');
	assert.deepEqual(heldIn(curly), ['\u201c']);
	assert.deepEqual(heldIn(alone), ['('], 'between two formulas');
	assert.deepEqual([spaced, word, closing, first, nested].map((block) => heldIn(block).length), [0, 0, 0, 0, 0], 'a space, a word, a closing mark, nothing, or an element between');
	assert.deepEqual(heldIn(heading), [], 'a heading is read without the engine\'s nodes');
	assert.deepEqual(heldIn(table), [], 'a table was fitted before');
	assert.deepEqual([bracket, both, curly, alone, spaced, word, closing, first, nested, heading, table].map((block) => block.textContent), written, 'no character is added or lost');
	assert.equal(logged(view).held, 4);
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	layOut(view);
	view.text.appendChild(display(view.doc, [[0, 1200], [1200, 1300]]));
	view.text.appendChild(h(view.doc, 'p', {}, 'see one (', inline(view.doc), ')', inline(view.doc)));
	view.text.appendChild(h(view.doc, 'p', {}, '"', inline(view.doc), '"'));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	maths.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

/** The rules of the stylesheet for formulas: [selector, what it says]. */
function rules() {
	const css = readFileSync(new URL('../../../css/print/_maths.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selector, said]) => [selector.trim(), said.trim()]);
}

test('a formula has the ink of the words it stands among, whatever that is', () => {
	const inks = rules().filter(([selector]) => /\.katex$/.test(selector)).flatMap(([, said]) => Array.from(said.matchAll(/(?<![\w-])color:\s*([^;]+);/g), ([, ink]) => ink));
	assert.deepEqual(inks, ['inherit'], 'in a quotation, set in the second ink, a formula of the first stood out in black');
});

test('a formula in a close line asks for the room of its own signs: its boxes have no line height, and what KaTeX places by one keeps it', () => {
	const inLine = 'html[data-pe] .theme-doc-markdown :is(table, blockquote) .katex:not(.katex-display *)';
	const said = new Map(rules());
	assert.match(said.get(inLine) || '', /line-height: 0;/, 'KaTeX\'s own, 1.34em of the text, is more than a cell has from line to line');
	assert.match(said.get(`${inLine} .vbox`) || '', /line-height: 1\.2; margin-block: -0\.3em;/, 'the stroke of a \\neq hangs from the top of its line');
	assert.match(said.get(`${inLine} > .katex-html > .base`) || '', /^display: inline;$/, 'a box with no line height is printed a part of a px off the line, each by another');
	const displayed = rules().filter(([selector]) => /\.katex-display/.test(selector.replaceAll(':not(.katex-display *)', '')));
	assert.ok(displayed.length > 0 && displayed.every(([, text]) => !/line-height/.test(text)), 'a displayed formula stands on lines of its own');
});
