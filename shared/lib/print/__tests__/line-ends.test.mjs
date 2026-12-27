/**
 * line-ends.test.mjs: what the end of a line may not take apart (../fit/line-ends.js), on a fake page whose boxes the
 * test sets by hand: a short piece of code is held whole and a long one gets the places where it may be divided, never
 * inside a word, a number, a date or an arrow; so is a short formula, and a long one is divided after a relation or an
 * operator outside its brackets; so are the words that line-words.test.mjs has the rules of; what stands in a table
 * waits until its columns are set, and a long piece there until it is divided; what is wider than its line gives way a
 * step at a time, and so does what makes a table wider than its room; a divided piece is marked for whole chips; the
 * contents list's copies are held as their headings are; no letter is added or lost, and the page comes back to the
 * letter. Then what the stylesheet does with the marks (css/print/_inline.scss).
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   parts() shows where a text may be divided, and shown() where an element may: one line of the tables below for each
 *   case; heldIn() what of it is held. formula() draws one as KaTeX does. The fake page lays nothing out: wideAs() gives
 *   each element the boxes a browser would, from a line's width and a letter's (LETTER).
 *   All the texts are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import lineEnds, { CHIPS, HELD, PARTS, codePlaces, lineFits } from '../fit/line-ends.js';
import { WRAPS } from '../fit/line-words.js';
import { headingCopy } from '../furniture/title.js';
import { FIT, FURNITURE, piecesFor } from '../registry.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { furnitureView } from './furniturePage.mjs';

/** A letter of code on the fake page, in px. */
const LETTER = 7;

/** A text cut at places in it. */
const cut = (text, places) => [0, ...places].map((from, i) => text.slice(from, places[i]));

/** The parts a line's end may leave of a long piece of code. */
const parts = (text) => cut(text, codePlaces(text));

/** True for the space between two parts of a long piece. */
const isPlace = (node) => /^\s+$/.test(node.nodeValue) && node.parentNode.getAttribute(HELD) === WRAPS;

/** An element's text with a stroke at each place in it where a line may end: a <wbr>, a space between two parts. */
const shown = (element) => element.childNodes.map((node) => (node.localName === 'wbr' ? '|' : node.nodeType === 3 ? node.nodeValue + (isPlace(node) ? '|' : '') : shown(node))).join('');

/** The last part of a piece, where it holds that itself: what stands in it after the span that wraps. */
const lastPart = (piece) => (piece.querySelector('.katex-html') || piece).childNodes.slice(1).map((node) => node.textContent).join('');

/** What is held in an element, itself among it: the text of each. */
function heldIn(element) {
	const inside = element.children.flatMap(heldIn);
	const mark = element.getAttribute(HELD);
	if (mark === null || mark === WRAPS) return inside;
	return mark === PARTS ? [...inside, lastPart(element)] : [element.textContent, ...inside];
}

const code = (doc, text) => h(doc, 'code', {}, text);

/** What KaTeX calls the signs of a formula. Every other sign is a plain one, a bar too. */
const KINDS = [['mrel', /[=<≤∈⊂]/], ['mbin', /[+−∪]/], ['mopen', /[([{]/], ['mclose', /[)\]}!]/], ['mord mathnormal', /\p{L}/u]];

/**
 * A formula as KaTeX draws it, from its signs: in boxes, each up to a relation or an operator, with a strut for its
 * height in front and a space after that sign. Signs of one kind that follow each other are one part (`))`). `^` puts the
 * next sign up, as the power of the one before.
 */
function formula(doc, written) {
	const span = (name, ...inside) => h(doc, 'span', { class: name }, ...inside);
	const boxes = [[]];
	for (const [, sign, power] of written.matchAll(/([^\s^])(?:\^(\S))?/g)) {
		const [kind] = KINDS.find(([, signs]) => signs.test(sign)) || ['mord'];
		const box = boxes[boxes.length - 1];
		const last = box[box.length - 1];
		if (last && last.kind === kind && !last.power && !power) last.signs += sign;
		else box.push({ kind, signs: sign, power });
		if (kind === 'mrel' || kind === 'mbin') boxes.push([]);
	}
	const part = ({ kind, signs, power }) => (power ? span(kind, span(kind, signs), span('msupsub', power)) : span(kind, signs));
	return span('katex', span('katex-html', ...boxes.map((box, i) => span('base', span('strut'), ...box.map(part), ...(i < boxes.length - 1 ? [span('mspace')] : [])))));
}
const tableOf = (doc, ...cells) => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, cells.map((cell) => h(doc, 'td', {}, cell)))));

/** The step a piece logged last. */
const logged = (view, name) => view.log.read().steps.filter((step) => step.name === name).pop().data;

/**
 * Lays the fake page out as far as the rule asks: every box is `line` px wide (or what `widths` says of it), and what
 * stands in a line on one as wide as its letters where it is held or has the room; else one in parts on a line for each
 * of them, and what was let go on lines of the box's own width. A table is as wide as its widest cell's pieces together,
 * or as its room.
 */
function wideAs(view, line, widths = new Map()) {
	const { win, doc } = view;
	const isBox = (element) => !/^(code|kbd|a|em|strong|span|wbr)$/.test(element.localName);
	const roomOf = (element) => {
		for (let at = element; at; at = at.parentElement) if (widths.has(at)) return widths.get(at);
		return line;
	};
	const wide = (text) => text.length * LETTER;
	/** The widths of the lines an element takes that stands in one. */
	const linesOf = (element) => {
		const room = roomOf(element.parentElement);
		const whole = wide(element.textContent);
		const mark = element.getAttribute(HELD);
		if (whole <= room || mark === '') return [whole];
		const parts = (mark === PARTS ? element.querySelector(`[${HELD}='${WRAPS}']`) : element).children.filter((part) => part.localName !== 'wbr');
		if (mark === null || parts.length === 0) return Array.from({ length: Math.ceil(whole / room) }, () => room);
		return [...parts.flatMap(linesOf), ...(mark === PARTS ? [wide(lastPart(element))] : [])];
	};
	const narrowest = (element) => {
		if (isBox(element)) return Math.max(0, ...element.children.map(narrowest));
		return element.hasAttribute(HELD) ? Math.max(LETTER, ...heldIn(element).map(wide)) : LETTER;
	};
	win.getComputedStyle = (element) => ({ display: isBox(element) ? 'block' : 'inline', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px' });
	const prototype = Object.getPrototypeOf(doc.body);
	const box = (width) => ({ left: 0, right: width, width, top: 0, bottom: 10, height: 10 });
	Object.defineProperty(prototype, 'clientWidth', { configurable: true, get() { return roomOf(this); } });
	prototype.getClientRects = function getClientRects() { return isBox(this) ? [box(roomOf(this))] : linesOf(this).map(box); };
	prototype.getBoundingClientRect = function getBoundingClientRect() {
		if (this.localName !== 'table') return box(roomOf(this));
		return box(Math.max(Math.min(roomOf(this), line), this.querySelectorAll('td').reduce((sum, cell) => sum + narrowest(cell), 0)));
	};
}

test('a long piece of code is divided at a space, after a comma or a closing bracket, and nowhere else', () => {
	const cases = {
		'1 <= left and right <= 1000': ['1 <= ', 'left ', 'and ', 'right <= ', '1000'],
		'state -> next_state -> last_state': ['state -> ', 'next_state -> ', 'last_state'],
		"'2031-08-31 01:00:00' to '2031-09-02 00:00:00'": ["'2031-08-31 01:00:00' ", 'to ', "'2031-09-02 00:00:00'"],
		'one_long_name.with_parts.and-hyphens-in-it': ['one_long_name.with_parts.and-hyphens-in-it'],
		'call(alpha,beta,1,000,000,"gamma")': ['call(alpha,', 'beta,', '1,000,000,', '"gamma")'],
		'first(alpha)then(beta).last(gamma)[delta]': ['first(alpha)', 'then(beta)', '.last(gamma)[delta]'],
		'total = price * count + fee': ['total = ', 'price * ', 'count + fee'],
		'from 2031-08-31 01:00:00 to 2031-09-02': ['from ', '2031-08-31 01:00:00 ', 'to ', '2031-09-02'],
		'make --all --keep-going -j 8 target': ['make ', '--all ', '--keep-going ', '-j ', '8 ', 'target'],
		'10 20 30 40 50 60 70 80 90': ['10 20 ', '30 ', '40 ', '50 ', '60 ', '70 ', '80 90'],
		'{ name: "made up", size: 12 }': ['{ name: ', '"made ', 'up", ', 'size: ', '12 }'],
		'a b c d e f g h i j k l m n o': ['a b ', 'c ', 'd ', 'e ', 'f ', 'g ', 'h ', 'i ', 'j ', 'k ', 'l ', 'm n o'],
	};
	for (const [text, wanted] of Object.entries(cases)) assert.deepEqual(parts(text), wanted, text);
	assert.deepEqual(codePlaces(''), []);
	assert.deepEqual(codePlaces('short'), []);
});

test('a short piece of code is held whole, a long one gets its places, and no letter is added or lost', () => {
	const view = fakeView();
	wideAs(view, 600);
	const { doc, text } = view;
	const short = code(doc, 'n * n');
	const stamp = code(doc, "'2031-08-31 01:00:00'");
	const word = code(doc, 'made_up.name');
	const long = code(doc, 'SELECT one, two FROM some_table');
	const linked = code(doc, 'x == y');
	const parted = h(doc, 'code', {}, 'call(alpha, ', h(doc, 'em', {}, 'beta, gamma'), ', delta)');
	const keys = h(doc, 'kbd', {}, 'Page Up');
	const listing = code(doc, 'let a = 1;');
	const own = code(doc, 'x y z');
	text.appendChild(h(doc, 'p', {}, 'Made up: ', short, stamp, word, long, h(doc, 'a', {}, linked), parted, keys));
	text.appendChild(h(doc, 'pre', {}, listing));
	text.appendChild(h(doc, 'div', { 'data-pe-gen': '' }, own));
	const written = text.textContent;
	lineEnds.apply(view.contextFor({}));

	for (const piece of [short, stamp, linked, keys]) assert.equal(piece.getAttribute(HELD), '', piece.textContent);
	for (const piece of [word, listing, own]) assert.equal(piece.hasAttribute(HELD), false, piece.textContent);
	assert.equal(shown(short), 'n * n', '`n *` closed a line and `n` opened the next');
	assert.equal(shown(stamp), "'2031-08-31 01:00:00'");
	assert.equal(shown(long), 'SELECT |one, |two |FROM |some_table');
	assert.equal(shown(parted), 'call(alpha, |beta, |gamma, |delta)', 'also where its parts have elements of their own');
	assert.deepEqual([long, parted].map((piece) => piece.getAttribute(HELD)), [WRAPS, WRAPS], 'Firefox and WebKit end no line at a <wbr> in text that does not wrap');
	assert.deepEqual([long, parted].map(heldIn), [['SELECT ', 'one, ', 'two ', 'FROM ', 'some_table'], ['call(alpha, ', 'beta, gamma, ', 'delta)']], 'each part is held');
	assert.equal(text.textContent, written);
	assert.deepEqual(logged(view, 'fit:lineends'), { held: 6, words: 0 });
});

test('the last part of a long piece of code stands right in the piece where a dash follows it: what ends before a dash must not wrap', () => {
	const view = fakeView();
	const { doc, text } = view;
	const call = 'some_call(alpha, beta, gamma)';
	const after = { ' — and': true, '— and': true, ' - and': true, ' -- and': true, '-- and': true, ' and': false, ', and': false, '-like': false, ' -x': false };
	const pieces = Object.keys(after).map(() => code(doc, call));
	const lines = Object.keys(after).map((words, i) => h(doc, 'p', {}, 'Take ', h(doc, 'em', {}, pieces[i]), words));
	for (const line of lines) text.appendChild(line);
	const list = code(doc, '[one_long_name,two_long_name,three]');
	text.appendChild(h(doc, 'p', {}, list, ' — and'));
	const written = pageText(doc);
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.deepEqual(pieces.map((piece) => piece.getAttribute(HELD)), Object.values(after).map((isDash) => (isDash ? PARTS : WRAPS)));
	for (const piece of pieces) {
		const isDash = piece.getAttribute(HELD) === PARTS;
		assert.equal(shown(piece), 'some_call(alpha, |beta, |gamma)');
		assert.deepEqual(heldIn(piece), ['some_call(alpha, ', isDash ? 'beta,' : 'beta, ', 'gamma)']);
		assert.equal(piece.childNodes.length, isDash ? 2 : 5);
		assert.equal(piece.querySelectorAll('wbr').length, isDash ? 1 : 2, 'the space takes the place of the last one: Firefox lets the text after a <wbr> run past the line\'s end');
	}
	assert.deepEqual([shown(list), list.getAttribute(HELD)], ['[one_long_name,|two_long_name,|three]', WRAPS], 'there is no space');
	ctx.ledger.restore();
	assert.equal(pageText(doc), written);
});

test('a long formula is divided after a relation or an operator outside its brackets, and nowhere else', () => {
	const cases = {
		'f(n) = g(n − 1) + h(n − 2) + c(n)': 'f(n)=|g(n−1)+|h(n−2)+|c(n)',
		'(a + b + c)(d + e + f)(g + h + k)': '(a+b+c)(d+e+f)(g+h+k)',
		'{(x, y) ∈ A ∣ x + y ≤ 1} ⊂ B ∪ C(r)': '{(x,y)∈A∣x+y≤1}⊂|B∪|C(r)',
		'∣x − y∣ ≤ ∣x − z∣ + ∣z − y∣ + d(r)': '∣x−y∣≤|∣x−z∣+|∣z−y∣+|d(r)',
		'(a + b)^2 = (a − b)^2 + 4abcdefg': '(a+b)2=|(a−b)2+|4abcdefg',
		'O(n! + m!) + O(k! + m!) + rest(n)': 'O(n!+m!)+|O(k!+m!)+|rest(n)',
		'[a, b) ∪ (c, d] ∪ (e, f) ⊂ M(r) ∪ {s': '[a,b)∪|(c,d]∪|(e,f)⊂|M(r)∪{s',
		'x = a(b + c + d + e + f + g + h + k + m)': 'x=a(b+c+d+e+f+g+h+k+m)',
		'O(2n + m(2) + k(n)) = O(n + m + k)': 'O(2n+m(2)+k(n))=|O(n+m+k)',
		'(n! + m!)! + n!! + ((a − b)!)! = c(d)': '(n!+m!)!+|n!!+|((a−b)!)!=|c(d)',
		'∣∣x + y∣∣ + ∣2 − x∣∣y − 2∣ ≤ ∣4∣ + 7z': '∣∣x+y∣∣+|∣2−x∣∣y−2∣≤|∣4∣+7z',
	};
	const view = fakeView();
	const { doc, text } = view;
	const formulas = Object.keys(cases).map((written) => formula(doc, written));
	for (const one of formulas) text.appendChild(h(doc, 'p', {}, 'Where ', one, ' holds.'));
	const written = text.textContent;
	const before = pageText(doc);
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.deepEqual(formulas.map(shown), Object.values(cases));
	assert.deepEqual(formulas.map((one) => one.getAttribute(HELD)), Object.values(cases).map((wanted) => (wanted.includes('|') ? PARTS : '')));
	assert.deepEqual(heldIn(formulas[0]), ['g(n−1)+', 'h(n−2)+', 'c(n)'], 'a part of one box holds by itself');
	for (const one of formulas) assert.equal(one.querySelector('.katex-html').childNodes.at(-1).className, 'base', 'the stylesheet asks for the last box there, for a comma after it');
	assert.equal(text.textContent, written);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a short formula is held whole; one in a single box, a displayed one and one with line ends of its own need no hold', () => {
	const view = fakeView();
	const { doc, text } = view;
	const short = formula(doc, 'O((n + 1)!)');
	const twenty = formula(doc, 'f(n) = g(n − 1) + h(n) + 3');
	const single = formula(doc, 'f(x, y)');
	const displayed = formula(doc, 'f(n) = g(n − 1) + h(n − 2) + c(n)');
	const lines = formula(doc, 'a = b + c');
	const drawn = lines.querySelector('.katex-html');
	drawn.insertBefore(h(doc, 'span', { class: 'mspace newline' }), drawn.children[1]);
	// (the second copy, for a screen reader, is not drawn: it does not count)
	short.insertBefore(h(doc, 'span', { class: 'katex-mathml' }, 'O((n + 1)!) as a long source'), short.firstElementChild);
	text.appendChild(h(doc, 'p', {}, short, twenty, single, lines));
	text.appendChild(h(doc, 'span', { class: 'katex-display' }, displayed));
	lineEnds.apply(view.contextFor({}));
	assert.deepEqual([short, twenty, single, displayed, lines].map((one) => one.hasAttribute(HELD)), [true, true, false, false, false]);
	assert.equal(text.querySelector('wbr'), null, '`O((n +` closed a line and `1)!)` opened the next');
	assert.deepEqual(logged(view, 'fit:lineends'), { held: 2, words: 0 });
});

test('what is wider than its line gives way: first at its own places, then as the browser divides it', () => {
	const view = fakeView();
	const { doc, text } = view;
	const fits = code(doc, 'n * n');
	const given = code(doc, 'first <= second');
	const name = code(doc, 'one-long-made-up-name');
	const long = code(doc, 'a_name_far_too_long_for_it, and_more');
	const cells = [fits, given, name, long].map((piece) => h(doc, 'p', {}, piece));
	for (const cell of cells) text.appendChild(cell);
	wideAs(view, 600, new Map(cells.map((cell) => [cell, 80])));
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.deepEqual([fits, given, name, long].map(shown), ['n * n', 'first <= second', 'one-long-made-up-name', 'a_name_far_too_long_for_it, |and_more']);
	lineFits.apply(ctx);

	assert.equal(fits.hasAttribute(HELD), true, '35px on a line of 80');
	assert.deepEqual([shown(given), heldIn(given)], ['first <= |second', ['first <= ', 'second']], '105px: divided where a long one is');
	assert.equal(name.hasAttribute(HELD), false, 'no place of its own: the browser divides it');
	assert.deepEqual(heldIn(long), ['and_more'], 'a part of it is wider than the line: the browser divides that');
	assert.deepEqual([fits, given, name, long].map((piece) => piece.hasAttribute(CHIPS)), [false, true, false, false], 'each part a whole chip, but not of a word cut anywhere');
	const { held, gave, divided } = logged(view, 'fit:linefits');
	assert.deepEqual({ held, gave, divided }, { held: 5, gave: 3, divided: 1 });
});

test('a formula wider than its line gives way too: after its relation, then as KaTeX lets it be divided', () => {
	const view = fakeView();
	const { doc, text } = view;
	const pieces = ['a = b', 'f(a) = g(b)', 'h(a + b + c)'].map((written) => formula(doc, written));
	const cells = pieces.map((piece) => h(doc, 'p', {}, piece));
	for (const cell of cells) text.appendChild(cell);
	wideAs(view, 600, new Map(cells.map((cell) => [cell, 50])));
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.deepEqual(pieces.map(shown), ['a=b', 'f(a)=|g(b)', 'h(a+b+c)']);
	assert.deepEqual(pieces.map((piece) => piece.getAttribute(HELD)), ['', PARTS, null]);
	assert.equal(pieces.some((piece) => piece.hasAttribute(CHIPS)), false, 'a formula is no chip');
});

test('what is held inside another gives way first: a dash stays with the last part of what is divided', () => {
	const view = fakeView();
	const { doc, text } = view;
	const [short, long, name] = ['first <= second', 'some_call(alpha, beta, gamma)', 'one-long-made-up-name'].map((words) => code(doc, words));
	const lines = [short, long, name].map((piece) => h(doc, 'p', {}, piece, '— and more'));
	for (const line of lines) text.appendChild(line);
	wideAs(view, 600, new Map([[lines[0], 100], [lines[2], 100]]));
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.deepEqual(lines.map((line) => line.children[0].textContent), ['first <= second—', 'some_call(alpha, beta, gamma)—', 'one-long-made-up-name—']);
	assert.deepEqual([short, long, name].map((piece) => piece.getAttribute(HELD)), ['', PARTS, ''], 'a dash after a long piece takes nothing from its parts');
	// (the fake page's span is as wide as all that stands in it: a browser's is as wide as each of its lines)
	const { getClientRects } = lines[0].children[0];
	lines[0].children[0].getClientRects = function rects() { return short.getAttribute(HELD) === PARTS ? short.getClientRects() : getClientRects.call(this); };
	lineFits.apply(ctx);
	assert.deepEqual([short, long, name].map((piece) => piece.getAttribute(HELD)), [PARTS, PARTS, null]);
	assert.deepEqual(lines.map((line) => line.children[0].getAttribute(HELD)), ['', '', WRAPS]);
});

test('what stands in a table is held once its columns are set, and not before: they are chosen with every space in it', () => {
	const view = fakeView();
	wideAs(view, 600);
	const { doc, text } = view;
	const [short, beside] = ['n * n', 'x == y'].map((words) => code(doc, words));
	const drawn = formula(doc, 'n = 2');
	text.appendChild(tableOf(doc, short, drawn));
	text.appendChild(h(doc, 'p', {}, beside));
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.deepEqual([short, drawn, beside].map((piece) => piece.hasAttribute(HELD)), [false, false, true]);
	lineFits.apply(ctx);
	assert.deepEqual([short, drawn].map((piece) => piece.hasAttribute(HELD)), [true, true]);
	assert.equal(logged(view, 'fit:linefits').held, 3);
});

test('a long piece in a table is held only where it is divided: a reference has hundreds that stand on one line', () => {
	const view = fakeView();
	const { doc, text } = view;
	const call = 'some_call(alpha, beta, gamma)';
	const [whole, cut, after, dashed] = [1, 2, 3, 4].map(() => code(doc, call));
	const [drawn, wide] = [1, 2].map(() => formula(doc, 'f(n) = g(n − 1) + h(n − 2) + c(n)'));
	const name = h(doc, 'code', {}, 'a_long_name_in_a_narrow_', h(doc, 'wbr', { class: 'pe-joint' }), 'column');
	const cells = [whole, cut, after, drawn, wide, name].map((piece) => h(doc, 'p', {}, piece));
	const last = h(doc, 'p', {}, dashed, ' — made up');
	text.appendChild(tableOf(doc, ...cells, last));
	wideAs(view, 900, new Map([[cells[1], 150], [cells[4], 120], [cells[5], 150]]));
	// (this one is divided once the lines of the piece before it have moved)
	const { getClientRects } = after;
	after.getClientRects = function rects() { return [...getClientRects.call(this), ...(cut.hasAttribute(HELD) ? [{ right: 0 }] : [])]; };
	const written = pageText(doc);
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.deepEqual([whole, drawn].map((piece) => [shown(piece), piece.hasAttribute(HELD)]), [[call, false], ['f(n)=g(n−1)+h(n−2)+c(n)', false]], 'on one line: nothing to hold');
	assert.deepEqual([cut, wide].map((piece) => [shown(piece), piece.hasAttribute(HELD)]), [['some_call(alpha, |beta, |gamma)', true], ['f(n)=|g(n−1)+|h(n−2)+|c(n)', true]]);
	assert.deepEqual([shown(after), after.hasAttribute(HELD)], ['some_call(alpha, |beta, |gamma)', true], 'the others are read again when something was changed');
	assert.deepEqual([shown(dashed), heldIn(last)], ['some_call(alpha, |beta, |gamma)', ['some_call(alpha, ', 'beta,', 'gamma)', ' —']], 'a dash after one holds it already');
	assert.deepEqual([whole, cut, after, dashed].map((piece) => piece.hasAttribute(CHIPS)), [false, true, true, false]);
	assert.deepEqual([name.getClientRects().length > 1, name.hasAttribute(HELD), name.hasAttribute(CHIPS)], [true, false, false], 'a name parted where fit/columns.js let it stays as it is');
	assert.equal(logged(view, 'fit:linefits').gave, 0);
	ctx.ledger.restore();
	assert.equal(pageText(doc), written);
});

test('code that no line\'s end can divide needs no mark: a sign, a name, one with a backslash before it or brackets after it', () => {
	const view = fakeView();
	wideAs(view, 600);
	const { doc, text } = view;
	const cases = { '/': false, 'made_up.name': false, '\\gamma': false, '\\bar{y}': false, 'call()': false, 'f(x)': false, 'x.(T)': true, '\\{a}': true, '->': true, 'x-y': true, 'x\\y': true, 'f(x, y)': true, '\\frac{a}{b}': true };
	const pieces = Object.keys(cases).map((words) => code(doc, words));
	for (const piece of pieces) text.appendChild(h(doc, 'p', {}, piece));
	lineEnds.apply(view.contextFor({}));
	assert.deepEqual(Object.fromEntries(pieces.map((piece) => [piece.textContent, piece.hasAttribute(HELD)])), cases);
});

test('a word is held as a piece of code is: at once in the text, with the columns in a table, and let go where its line is too narrow', () => {
	const view = fakeView();
	const { doc, text } = view;
	const words = 'The x-axis — one not-so-well-known word';
	const [line, narrow] = [h(doc, 'p', {}, words), h(doc, 'p', {}, words)];
	const table = tableOf(doc, words);
	for (const block of [line, narrow, h(doc, 'div', {}, table)]) text.appendChild(block);
	wideAs(view, 600, new Map([[narrow, 80]]));
	const written = pageText(doc);
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.deepEqual([line, narrow, table].map(heldIn), [['x-axis —', 'not-so-well-'], ['x-axis —', 'not-so-well-'], []]);
	assert.deepEqual(logged(view, 'fit:lineends'), { held: 0, words: 4 });
	lineFits.apply(ctx);
	assert.deepEqual([line, narrow, table].map(heldIn), [['x-axis —', 'not-so-well-'], ['x-axis —'], ['x-axis —', 'not-so-well-']], '`not-so-well-` is 84px of 80');
	assert.equal(logged(view, 'fit:linefits').gave, 1);
	assert.equal(narrow.querySelectorAll(`span[${HELD}]`).length, 2, 'the span of the one that gave way is still told by its mark: the pieces that read a line know what is the engine\'s in it by that');
	assert.equal(doc.querySelectorAll(`[${CHIPS}]`).length, 0, 'a word is no chip');
	ctx.ledger.restore();
	assert.equal(pageText(doc), written);
});

test('a table grows no wider than its room for it: what is held in it gives way, the long pieces first', () => {
	const view = fakeView();
	const { doc, text } = view;
	const roomy = [code(doc, 'n * n'), code(doc, 'first <= second')];
	const tight = [code(doc, 'n * n'), code(doc, 'first <= second'), code(doc, 'third <= fourth')];
	const tightest = [code(doc, 'some-long-made-up-name'), code(doc, 'a <= b'), code(doc, 'c <= d')];
	for (const cells of [roomy, tight, tightest]) text.appendChild(h(doc, 'div', {}, tableOf(doc, ...cells)));
	wideAs(view, 180);
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.deepEqual(roomy.map(shown), ['n * n', 'first <= second'], '140px of 180');
	assert.deepEqual(tight.map(shown), ['n * n', 'first <= |second', 'third <= |fourth'], 'the short piece stays whole');
	assert.deepEqual(tightest.map((piece) => piece.hasAttribute(HELD)), [false, true, true], 'the one that holds the column open is let go, and that is enough');
	assert.equal(logged(view, 'fit:linefits').gave, 3);
});

test('a long piece that is divided only when others in its table give way is held then', () => {
	const view = fakeView();
	const { doc, text } = view;
	const short = Array.from({ length: 5 }, () => code(doc, 'aa <= bb'));
	const long = code(doc, 'some_call(alpha, beta, gamma)');
	text.appendChild(tableOf(doc, ...short, long));
	wideAs(view, 180, new Map([[long.parentElement, 900]]));
	// (it has less room once the short ones are let go, in the second round)
	const { getClientRects } = long;
	long.getClientRects = function rects() { return [...getClientRects.call(this), ...(short[0].hasAttribute(HELD) ? [] : [{ right: 0 }])]; };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.deepEqual(short.map((piece) => piece.hasAttribute(HELD)), short.map(() => false));
	assert.deepEqual([shown(long), long.hasAttribute(HELD), long.hasAttribute(CHIPS)], ['some_call(alpha, |beta, |gamma)', true, true]);
});

test('a formula without a sign gives way in a table too wide as the others do: the looking ends', () => {
	const view = fakeView();
	const { doc, text } = view;
	const box = () => h(doc, 'span', { class: 'base' }, h(doc, 'span', { class: 'strut' }), h(doc, 'span', { class: 'mrel' }));
	const rules = h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, box(), box()));
	text.appendChild(tableOf(doc, code(doc, 'x - y'), code(doc, 'x + y'), rules));
	wideAs(view, 10);
	const prototype = Object.getPrototypeOf(doc.body);
	const { getBoundingClientRect } = prototype;
	let reads = 0;
	prototype.getBoundingClientRect = function read() { reads += 1; assert.ok(reads < 500, 'the table stays too wide, whatever gives way'); return getBoundingClientRect.call(this); };
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.equal(rules.hasAttribute(HELD), false);
});

test('the contents list has a copy of a heading that is held as the heading is', () => {
	const long = 'some_call(alpha, beta, gamma)';
	const sum = 'f(n) = g(n − 1) + h(n − 2) + c(n)';
	const view = furnitureView({ build: (doc) => [h(doc, 'h2', { id: 'made-up' }, 'About ', code(doc, long), ' and ', formula(doc, sum))] });
	const heading = view.doc.getElementById('made-up');
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	assert.equal(shown(heading), 'About some_call(alpha, |beta, |gamma) and f(n)=|g(n−1)+|h(n−2)+|c(n)');
	const copy = h(view.doc, 'span', {}, ...headingCopy(ctx, heading));
	assert.deepEqual([shown(copy), heldIn(copy)], [shown(heading), heldIn(heading)]);
	assert.deepEqual(heldIn(copy), ['some_call(alpha, ', 'beta, ', 'gamma)', 'g(n−1)+', 'h(n−2)+', 'c(n)']);
});

test('code in a heading is no chip: a heading keeps its even lines', () => {
	const view = fakeView();
	const { doc, text } = view;
	const inHeading = code(doc, 'some_call(alpha, beta, gamma)');
	const inText = code(doc, 'some_call(alpha, beta, gamma)');
	const blocks = [h(doc, 'h3', { id: 'made-up' }, inHeading), h(doc, 'p', {}, inText)];
	for (const block of blocks) text.appendChild(block);
	wideAs(view, 600, new Map(blocks.map((block) => [block, 120])));
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.deepEqual([inHeading, inText].map((piece) => [piece.hasAttribute(HELD), piece.hasAttribute(CHIPS)]), [[true, false], [true, true]]);
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	const { doc, text } = view;
	const cell = h(doc, 'p', {}, code(doc, 'first <= second'), code(doc, 'one-long-made-up-name'));
	text.appendChild(cell);
	text.appendChild(h(doc, 'p', {}, code(doc, 'SELECT one, two FROM some_table')));
	text.appendChild(h(doc, 'div', {}, tableOf(doc, code(doc, 'first <= second'), code(doc, 'some-long-made-up-name'))));
	wideAs(view, 180, new Map([[cell, 80]]));
	const before = pageText(doc);
	const ctx = view.contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	assert.notEqual(pageText(doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('it holds the text before the formulas are read, the tables once their columns are set, and all before a height is read', () => {
	const orderOf = (list, id) => list.find((piece) => piece.id === id).order;
	assertSame(FIT.find((piece) => piece.id === 'lineends'), lineEnds);
	assertSame(FURNITURE.find((piece) => piece.id === 'linefits'), lineFits);
	assert.ok(lineEnds.order < orderOf(FIT, 'maths'));
	for (const id of ['contents', 'columns']) assert.ok(orderOf(FURNITURE, id) < lineFits.order, id);
	for (const id of ['rows', 'printed', 'boxes']) assert.ok(orderOf(FURNITURE, id) > lineFits.order, id);
	const { fit, furniture } = piecesFor({ forms: { lineends: false, linefits: false } });
	assert.equal([...fit, ...furniture].some((piece) => piece === lineEnds || piece === lineFits), false, 'a site can switch both off');
});

test('the stylesheet does not wrap what is held, and says a chip again only where it is divided', () => {
	const read = (name) => readFileSync(fileURLToPath(new URL(`../../../css/${name}`, import.meta.url)), 'utf8');
	const rules = read('print/_inline.scss').replace(/\/\*[\s\S]*?\*\//g, '');
	assert.match(rules, /html\[data-pe\] \[data-pe-nobr\] \{ white-space: nowrap; \}/);
	assert.match(rules, /html\[data-pe\] \[data-pe-break\] \[data-pe-nobr\] \{ white-space: normal; \}/, 'a cell that may be cut anywhere holds nothing');
	assert.match(rules, /html\[data-pe\] \[data-pe-nobr='wraps'\] \{ white-space: normal; \}/, 'what gave way wraps again');
	assert.match(rules, /html\[data-pe\] :is\(h1, h2, h3, h4, h5, h6\) \[data-pe-nobr='wraps'\] \{ white-space: pre-wrap; \}/);
	assert.match(rules, /html\[data-pe\] :is\(h1, h2, h3, h4, h5, h6\) \[data-pe-nobr\] \{ white-space: pre; \}/, 'a heading keeps the space at a line\'s end');
	assert.match(rules, /html\[data-pe\] \[data-pe-chips\]:not\(\[data-pe-break\] \*\) \{[^}]*[^-]box-decoration-break: clone; \}/);
	assert.doesNotMatch(read('print/_code.scss').split('listings (code blocks)')[0], /box-decoration-break/, 'on every piece of code it would switch text-wrap: pretty off for every paragraph');
	assert.match(read('print-edition.scss'), /@use 'print\/inline';/);
	assert.match(read('_print.scss'), /print\/_inline\.scss/);
});
