/**
 * b1c-dash.test.mjs: a dash after a word that stands deep in other elements (../fit/line-words.js), and the places where
 * a long piece may be divided (../fit/line-ends.js), as the browsers read them. Both rest on what a browser does at the
 * end of an element that is not wrapped, and a fake page has no lines: so these tests read what is put on the page
 * against what was measured in the three browsers, on made-up paragraphs set at some hundred widths each (what was asked
 * is whether the dash stands on the line of the last letter before it). Run with `npm run test:shared`.
 *
 *   A dash's own span opens with the space before the dash. Chrome ends a line at that space, though the span is not
 *   wrapped, where two elements that wrap end right before it (`**and *some words*** — more`, `**[a link](…)** — more`):
 *   the dash opened a line at 42 of 96 widths, where the browser alone had it at 13. With one element of the author's
 *   (`*some words* — more`) it was held at every width. (The same with a piece of code or a formula in a link in bold, or
 *   in italics in bold: 65 and 52 of 116 widths, 13 and 14 without the rule.) All of these but the outermost do not wrap
 *   now: held at every width of 720. A space that the span keeps (white-space: pre) changes nothing, but that the dash
 *   then stands one space in on its line. In a span with the dash one element that wraps is enough.
 *   Chrome ends a line after a box that stands in it, and a formula that ends in a power, an index, a prime, a fraction, a
 *   root or an accent ends in one. Held in a span of its own beside the formula, the word joined to it by a hyphen went to
 *   the next line by itself, which then opened with the hyphen, as if with a minus sign: at 6 to 18 of 120 widths, where it
 *   was 2 to 4 without the rule (the word had a place after its hyphen then). One span holds both now: at none.
 *   A <wbr> in text that is not wrapped is a place for Chrome alone. Firefox and WebKit end no line there: a long piece
 *   went to the next line whole. What stands before its last part wraps now, and in it each part is held for itself.
 *   A sign joined to a held piece (a comma, a closing bracket, a hyphen) goes to the next line by itself where the line
 *   has room for the piece and not for the sign: nothing may be divided any more, so the browser cuts anywhere.
 *
 * HOW TO CHANGE IT
 *   opensALine() is what was measured of Chrome, put as a rule: a new shape is measured in the browser first. Once a fault
 *   is mended the test for it says what the page has instead. All the texts are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import lineEnds, { HELD, lineFits } from '../fit/line-ends.js';
import { WRAPS } from '../fit/line-words.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** What stands last in a list of nodes, or null: a text node that was emptied is none. */
const lastOf = (nodes) => nodes.filter((one) => one.nodeType !== 3 || one.nodeValue !== '').pop() || null;

/** What stands right before a node in its parent. */
const before = (node) => lastOf(Array.from(node.parentNode.childNodes).slice(0, Array.from(node.parentNode.childNodes).indexOf(node)));

/** True for an element whose text wraps, by the marks on it and round it. */
function wraps(element) {
	const marked = element.closest(`[${HELD}]`);
	return !marked || marked.getAttribute(HELD) === WRAPS;
}

/** True for a dash in a held span that a line of Chrome's may begin with, for what ends right before it. */
function opensALine(dash) {
	let at = dash;
	while (!before(at)) at = at.parentNode;
	let ends = 0;
	for (let one = before(at); one && one.nodeType === 1; one = lastOf(Array.from(one.childNodes))) if (wraps(one)) ends += 1;
	return ends > (wraps(at.parentNode) ? 1 : 0);
}

/** A paragraph's one dash, with what the rule put round it. */
function dashOf(build) {
	const { contextFor, doc, text } = fakeView();
	const para = h(doc, 'p', {}, build(doc));
	text.appendChild(para);
	const written = para.textContent;
	lineEnds.apply(contextFor({}));
	assert.equal(para.textContent, written);
	const dashes = [];
	const read = (node) => (node.nodeType === 3 ? /\u2014/.test(node.nodeValue) && dashes.push(node) : node.childNodes.forEach(read));
	read(para);
	assert.equal(dashes.length, 1);
	assert.equal(wraps(dashes[0].parentNode), false, 'the dash is held');
	return dashes[0];
}

test('a dash after a word in italics, in a link or in bold is held to it', () => {
	for (const name of ['em', 'a', 'strong']) assert.equal(opensALine(dashOf((doc) => [h(doc, name, {}, 'some words'), ' — and more'])), false, name);
});

test('so is one after a word in italics in bold, or in a link in bold', () => {
	for (const [outer, inner] of [['strong', 'em'], ['em', 'strong'], ['strong', 'a'], ['a', 'strong']]) {
		assert.equal(opensALine(dashOf((doc) => [h(doc, outer, {}, 'and ', h(doc, inner, {}, 'some words')), ' — and more'])), false, `${outer} > ${inner}`);
		assert.equal(opensALine(dashOf((doc) => [h(doc, outer, {}, h(doc, inner, {}, 'words')), ' — and more'])), false, `${outer} > ${inner}, one word`);
	}
	assert.equal(opensALine(dashOf((doc) => [h(doc, 'strong', {}, 'and ', h(doc, 'em', {}, 'of ', h(doc, 'a', { href: '#x' }, 'some words'))), ' — and more'])), false, 'three deep');
	assert.equal(opensALine(dashOf((doc) => [h(doc, 'em', {}, 'some words', h(doc, 'sup', {}, '2')), ' — and more'])), false, 'a raised number');
});

test('and after a piece of code in a link in bold', () => {
	for (const words of ['two words', 'words']) assert.equal(opensALine(dashOf((doc) => [h(doc, 'strong', {}, h(doc, 'a', { href: '#x' }, h(doc, 'code', {}, words))), ' — and more'])), false, words);
});

test('and one that touches the word, from outside its element', () => {
	for (const build of [(doc) => h(doc, 'em', {}, 'some words'), (doc) => h(doc, 'code', {}, 'two words'), (doc) => h(doc, 'strong', {}, 'and ', h(doc, 'em', {}, 'some words'))]) {
		const dash = dashOf((doc) => [build(doc), '—and more']);
		assert.equal(opensALine(dash), false);
		assert.match(dash.parentNode.textContent, /words\u2014$/, 'a line may end before a dash: one span holds both');
	}
});

/** The parts a line's end may leave of a piece of code, by what every browser does: it ends one at a space or a <wbr> in text that wraps. */
function partsOf(words) {
	const { contextFor, doc, text } = fakeView();
	const code = h(doc, 'code', {}, words);
	text.appendChild(h(doc, 'p', {}, 'Take ', code, ' and more.'));
	lineEnds.apply(contextFor({}));
	assert.equal(code.textContent, words);
	let parts = '';
	const read = (node) => {
		if (node.localName === 'wbr') parts += wraps(node) ? '|' : '';
		else if (node.nodeType === 3) parts += wraps(node.parentNode) ? node.nodeValue.replace(/\s+/g, '$&|') : node.nodeValue;
		else node.childNodes.forEach(read);
	};
	read(code);
	return parts.split('|');
}

test('a place where a long piece may be divided is one in every browser', () => {
	assert.deepEqual(partsOf('SELECT one, two FROM some_table WHERE three = 4'), ['SELECT ', 'one, ', 'two ', 'FROM ', 'some_table ', 'WHERE ', 'three = 4']);
	assert.deepEqual(partsOf('[one_long_name,two_long_name,three]'), ['[one_long_name,', 'two_long_name,', 'three]']);
});

/** A line LINE px wide with a piece of code of `width` px and the sign after it: held, both are one line's; the sign goes to the next line where it has no room. */
function joined(width, sign) {
	const LINE = 100;
	const { contextFor, doc, text, win } = fakeView();
	const code = h(doc, 'code', {}, 'one two three');
	const after = `${sign} and more`;
	const para = h(doc, 'p', {}, code, after);
	text.appendChild(para);
	const box = (left, right, top = 0) => ({ left, right, width: right - left, top, bottom: top + 10, height: 10 });
	win.getComputedStyle = (element) => ({ display: element === code ? 'inline' : 'block', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px' });
	const isHeld = () => code.hasAttribute(HELD) && !code.querySelector('wbr');
	const prototype = Object.getPrototypeOf(doc.body);
	prototype.getClientRects = function read() { return this === code ? (isHeld() || width + 4 <= LINE ? [box(0, width)] : [box(0, 60), box(0, width - 60, 20)]) : [box(0, LINE)]; };
	prototype.getBoundingClientRect = function read() { return this.getClientRects()[0]; };
	doc.createRange = () => ({ setStart() {}, setEnd() {}, selectNodeContents() {}, getClientRects: () => [isHeld() && width + 4 > LINE ? box(0, 4, 20) : box(width, width + 4)], getBoundingClientRect() { return this.getClientRects()[0]; } });
	const ctx = contextFor({});
	lineEnds.apply(ctx);
	lineFits.apply(ctx);
	return isHeld();
}

test('a piece and the sign joined to it stay on one line where there is room for both', () => {
	assert.equal(joined(90, ','), true);
});

test('where there is room for the piece alone it gives way: no line begins with a comma, a closing bracket or a hyphen', { todo: 'letFit() looks at the piece and not at what is joined to it: at 5 to 58 of 130 widths a line begins with the sign, at none without the rule (made-up paragraphs of 60 to 190px; no page of the five sites at its default options)' }, () => {
	for (const sign of [',', ')', '\u201d,', '-like']) assert.equal(joined(98, sign), false, sign);
});

/** A formula whose last thing is a box: a letter with a power. */
const power = (doc) => h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, h(doc, 'span', { class: 'base' }, h(doc, 'span', { class: 'mord' }, 'x', h(doc, 'span', { class: 'msupsub' }, h(doc, 'span', { class: 'vlist-t' }, '2'))))));

test('a formula that ends in a power and the word joined to it by a hyphen stand in one span', () => {
	const { contextFor, doc, text } = fakeView();
	const formula = power(doc);
	const para = h(doc, 'p', {}, 'Some words, an ', formula, '-word and more');
	text.appendChild(para);
	lineEnds.apply(contextFor({}));
	assert.equal(para.textContent, 'Some words, an x2-word and more');
	const around = Array.from(para.querySelectorAll(`[${HELD}]`)).filter((held) => held.contains(formula) && held.textContent.includes('-word'));
	assert.equal(around.length, 1);
});
