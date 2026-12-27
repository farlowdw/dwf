/**
 * line-words.test.mjs: the words that a line's end may not take apart (../fit/line-words.js). First the rule by itself,
 * over a line's text: a dash stays with the word before it, a compound is divided at its hyphen only between two words,
 * a sign keeps its hyphen. Then on a fake page: what is held stands in a span of its own, across the ends of the
 * author's own elements too; no letter is added or lost; what reads a heading's words or a link's still reads them all;
 * and the page comes back to the letter. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   held() shows a text with what is held in ⟨ ⟩ and a stroke where that may be divided after all: a line of the tables
 *   for each case. shown() does the same for an element of the fake page. All the texts are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { HELD, WRAPS, holdWords, linesIn, wordHolds } from '../fit/line-words.js';
import { ownLists } from '../furniture/ownlist.js';
import { headingCopy, headingText } from '../furniture/title.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { furnitureView } from './furniturePage.mjs';

/** A line's text with its holds marked. */
function held(text) {
	let out = '';
	let at = 0;
	for (const { from, to, places } of wordHolds(text)) {
		out += text.slice(at, from);
		out += `⟨${[from, ...places].map((place, i) => text.slice(place, places[i] ?? to)).join('|')}⟩`;
		at = to;
	}
	return out + text.slice(at);
}

/**
 * An element's text with its held spans marked. A formula or a piece of code is marked itself. What wraps again in
 * something held stands in { }.
 */
function shown(element) {
	const inside = Array.from(element.childNodes, (node) => (node.nodeType === 3 ? node.nodeValue : shown(node))).join('');
	if (!element.hasAttribute(HELD)) return inside;
	return element.getAttribute(HELD) === WRAPS ? `{${inside}}` : `⟨${inside}⟩`;
}

/** Holds the words of the fake page's text. */
function hold(view) {
	const ctx = view.contextFor({});
	return { ctx, count: holdWords(ctx, linesIn(ctx, view.text)) };
}

const formula = (doc, signs) => h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, h(doc, 'span', { class: 'base' }, signs)));

test('a dash stays with the word before it, and the line may end after it', () => {
	const cases = {
		'one two — three four': 'one ⟨two —⟩ three four',
		'one two – three': 'one ⟨two –⟩ three',
		'one two -- three --- four': 'one ⟨two --⟩ ⟨three ---⟩ four',
		'one two - three − four': 'one ⟨two -⟩ ⟨three −⟩ four',
		'one two  \n  — three': 'one ⟨two  \n  —⟩ three',
		'one two—three': 'one ⟨two—⟩three',
		'one two--three': 'one ⟨two--⟩three',
		'one two-- three': 'one ⟨two--⟩ three',
		'one “two.” — three': 'one ⟨“two.” —⟩ three',
		'one two - - three': 'one ⟨two - -⟩ three',
		'— one two': '— one two',
		'- one two': '- one two',
		'one two\u00a0— three': 'one two\u00a0— three',
		'one two\u00a0-- three': 'one ⟨two\u00a0--⟩ three',
		'one, two and three': 'one, two and three',
		'one two —': 'one ⟨two —⟩',
		'cafe\u0301 — bar': '⟨cafe\u0301 —⟩ bar',
		'a\u200bb — c': 'a\u200b⟨b —⟩ c',
		'see made-up.example.com/one/two/cafe\u0301 — bar': 'see made-up.example.com/one/two/caf⟨e\u0301 —⟩ bar',
	};
	for (const [text, wanted] of Object.entries(cases)) assert.equal(held(text), wanted, JSON.stringify(text));
});

test('a compound is divided at its hyphen only between two words of three letters or more', () => {
	const cases = {
		'a well-known word': 'a well-known word',
		'the so-called word': 'the ⟨so-called⟩ word',
		'it stands in-place, twice': 'it stands ⟨in-place,⟩ twice',
		'a not-so-well-known word': 'a ⟨not-so-well-|known⟩ word',
		'a state-of-the-art word': 'a ⟨state-of-the-|art⟩ word',
		'the (x-axis) and 3-4 of COVID-19': 'the ⟨(x-axis)⟩ and ⟨3-4⟩ of ⟨COVID-19⟩',
		'a 2nd-order one, 10-fold': 'a ⟨2nd-order⟩ one, ⟨10-fold⟩',
		'on 2031-08-31 at last': 'on ⟨2031-08-31⟩ at last',
		'pages 12–15 of Smith–Jones': 'pages ⟨12–15⟩ of Smith–Jones',
		'pre- and post-war': 'pre- and post-war',
		'a \ufffc-form, \ufffc-\ufffc': 'a ⟨\ufffc-form,⟩ ⟨\ufffc-\ufffc⟩',
		'a don\u2019t-care value': 'a don\u2019t-care value',
		'see made-up.example.com/a-b-c-d/one': 'see made-up.example.com/a-b-c-d/one',
	};
	for (const [text, wanted] of Object.entries(cases)) assert.equal(held(text), wanted, JSON.stringify(text));
});

test('a sign keeps the hyphen it begins with, and a dash and a compound that meet are one', () => {
	const cases = {
		'take -x or -1': 'take ⟨-x⟩ or ⟨-1⟩',
		'from a -> b to c': 'from a ⟨->⟩ b to c',
		'with --all and --keep-going': 'with ⟨--all⟩ and ⟨--keep-|going⟩',
		'the x-axis — and more': 'the ⟨x-axis —⟩ and more',
		'the x-axis—and more': 'the ⟨x-axis—⟩and more',
		'one-two-- three': '⟨one-|two--⟩ three',
		'a well-known — word': 'a ⟨well-|known —⟩ word',
	};
	for (const [text, wanted] of Object.entries(cases)) assert.equal(held(text), wanted, JSON.stringify(text));
	assert.deepEqual(wordHolds(''), []);
});

test('on the page what is held stands in a span, and no letter is added or lost', () => {
	const view = fakeView();
	const { doc, text } = view;
	const lines = [
		[h(doc, 'p', {}, 'One two — three, the x-axis and ', h(doc, 'em', {}, 'a not-so-well-known word'), '.'), 'One ⟨two —⟩ three, the ⟨x-axis⟩ and a ⟨not-so-well-⟩known word.'],
		[h(doc, 'p', {}, 'The ', h(doc, 'em', {}, 'two words'), ' — three'), 'The two ⟨words⟩⟨ —⟩ three'],
		[h(doc, 'p', {}, 'The ', h(doc, 'strong', {}, 'word.'), ' - three'), 'The ⟨word.⟩⟨ -⟩ three'],
		[h(doc, 'p', {}, 'The ', formula(doc, 'x'), ' — three'), 'The ⟨⟨x⟩ —⟩ three'],
		[h(doc, 'p', {}, 'The ', h(doc, 'code', {}, 'value'), ' — three'), 'The ⟨value⟩⟨ —⟩ three'],
		[h(doc, 'p', {}, 'A ', formula(doc, 'k'), '-form and ', h(doc, 'code', {}, 'heap'), '-based'), 'A ⟨⟨k⟩-form⟩ and heap-based'],
		[h(doc, 'li', {}, 'One', h(doc, 'br'), '— two'), 'One— two'],
		[h(doc, 'div', {}, h(doc, 'p', {}, 'One'), '— two'), 'One— two'],
	];
	for (const [line] of lines) text.appendChild(line);
	const written = text.textContent;
	const before = pageText(doc);
	const { ctx, count } = hold(view);
	for (const [line, wanted] of lines) assert.equal(shown(line), wanted);
	assert.equal(text.textContent, written);
	assert.equal(count, 8);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a formula or a word in italics after a hyphen goes into the span with it, unless more follows in it', () => {
	const view = fakeView();
	const { doc, text } = view;
	const after = h(doc, 'p', {}, 'A non-', formula(doc, 'e'), ' and n-', h(doc, 'em', {}, 'linear'), ', then n-', h(doc, 'em', {}, 'linear maps of all kinds'), '.');
	const between = h(doc, 'p', {}, 'A ', formula(doc, 'a'), '-', formula(doc, 'b'), ' line');
	const dash = h(doc, 'p', {}, 'The ', h(doc, 'strong', {}, 'word'), ' ', h(doc, 'em', {}, '—'), ' three, the ', h(doc, 'strong', {}, 'word'), ' ', h(doc, 'em', {}, '— three'), '.');
	text.appendChild(after);
	text.appendChild(between);
	text.appendChild(dash);
	const before = pageText(doc);
	const { ctx } = hold(view);
	assert.equal(shown(after), 'A ⟨non-e⟩ and ⟨n-linear⟩, then n-linear maps of all kinds.');
	assert.equal(shown(between), 'A ⟨⟨a⟩-b⟩ line');
	assert.equal(shown(dash), 'The ⟨word⟩⟨ —⟩ three, the word — three.', 'so does a dash after a space that stands alone');
	assert.equal(after.querySelector('.katex').parentElement.hasAttribute('data-pe-gen'), false, 'the formula is still the page\'s own to the pieces after this one');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a formula stands in one span with the word that is joined to it, and with what touches it before', () => {
	// (Chrome and WebKit end a line after a box whatever is held beside it, and a power, a prime or a fraction ends in one)
	const view = fakeView();
	const { doc, text } = view;
	const x = () => formula(doc, 'x');
	const em = (...inside) => h(doc, 'em', {}, ...inside);
	const lines = [
		[['An ', x(), '-form, or an (', x(), '-form).'], 'An ⟨⟨x⟩-form,⟩ or an ⟨⟨(x⟩-form).⟩'],
		[['A non-', x(), '-form and a ', x(), '-', x(), '-', x(), '-form.'], 'A ⟨⟨non-x⟩-form⟩ and a ⟨⟨⟨⟨x⟩-x⟩-x⟩-form.⟩'],
		[['One ', x(), '—and ', x(), ' — and (', x(), ') — and more.'], 'One ⟨⟨x⟩—⟩and ⟨⟨x⟩ —⟩ and ⟨⟨(x⟩) —⟩ and more.'],
		[['An ', em(x()), '-form of ', x(), em('-form'), ' and more.'], 'An ⟨⟨x⟩-form⟩ of ⟨⟨x⟩⟨-form⟩⟩ and more.'],
		[['An ', x(), em('-form of a kind'), ' and more.'], 'An ⟨⟨x⟩⟨⟨-form⟩{ of a kind}⟩⟩ and more.'],
		[['An ', x(), em(h(doc, 'strong', {}, '-form of', ' a'), ' kind'), ' and more.'], 'An ⟨⟨x⟩⟨⟨⟨-form⟩{ of a}⟩{ kind}⟩⟩ and more.'],
		[['It is ', em('some kind of ', x()), '-form and more.'], 'It is ⟨⟨{some kind of }⟨x⟩⟩-form⟩ and more.'],
		[['An ', x(), h(doc, 'br'), '-form.'], 'An x⟨-form.⟩'],
	].map(([inside, wanted]) => [h(doc, 'p', {}, ...inside), wanted]);
	for (const [line] of lines) text.appendChild(line);
	const written = text.textContent;
	const before = pageText(doc);
	const { ctx } = hold(view);
	for (const [line, wanted] of lines) assert.equal(shown(line), wanted);
	assert.equal(text.textContent, written);
	assert.equal(Array.from(text.querySelectorAll('.katex, em, strong')).some((one) => one.closest('[data-pe-gen]')), false, 'the formulas and the words stay the page\'s own');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a dash stands in one span with the word that it touches, and the elements a word stands deep in are held for one after a space', () => {
	// (Chrome ends a line before a held dash after two elements that wrap, WebKit after a formula that ends in a box)
	const view = fakeView();
	const { doc, text } = view;
	const em = (...inside) => h(doc, 'em', {}, ...inside);
	const strong = (...inside) => h(doc, 'strong', {}, ...inside);
	const code = (words) => h(doc, 'code', {}, words);
	const lines = [
		[['One ', em('word'), '—and ', code('two'), '—or ', em('some more words'), '—and more.'], 'One ⟨⟨word⟩—⟩and ⟨⟨two⟩—⟩or ⟨⟨{some more }⟨words⟩⟩—⟩and more.'],
		[['One ', strong(em('word')), ' — and ', strong('of ', em('some words')), ' — and more.'], 'One ⟨⟨word⟩⟩⟨ —⟩ and of ⟨{some }⟨words⟩⟩⟨ —⟩ and more.'],
		[['One ', strong('of ', em('a kind of ', h(doc, 'a', { href: '#x' }, code('one'), ' or ', code('two')))), ' — and more.'], 'One of ⟨{a kind of }⟨{one or }⟨two⟩⟩⟩⟨ —⟩ and more.'],
		[['One ', strong(code('two')), ' — and ', strong(em('of ', formula(doc, 'x'))), ' — and more.'], 'One ⟨two⟩⟨ —⟩ and ⟨{of }⟨x⟩⟩⟨ —⟩ and more.'],
		[['One ', strong(formula(doc, 'x')), ' — and ', strong('of ', formula(doc, 'x')), ' — and more.'], 'One ⟨⟨x⟩ —⟩ and of ⟨x⟩⟨ —⟩ and more.'],
	].map(([inside, wanted]) => [h(doc, 'p', {}, ...inside), wanted]);
	for (const [line] of lines) text.appendChild(line);
	const written = text.textContent;
	const page = pageText(doc);
	const { ctx } = hold(view);
	for (const [line, wanted] of lines) assert.equal(shown(line), wanted);
	assert.equal(text.textContent, written);
	assert.equal(Array.from(text.querySelectorAll('.katex, em, strong, a, code')).some((one) => one.closest('[data-pe-gen]')), false, 'the words stay the page\'s own');
	ctx.ledger.restore();
	assert.equal(pageText(doc), page);
});

test('code, listings, the engine\'s own nodes and a list set as a title are left as they are', () => {
	const view = fakeView();
	const { doc, text } = view;
	const left = [
		h(doc, 'pre', {}, h(doc, 'code', {}, 'a - b')),
		h(doc, 'p', {}, h(doc, 'code', {}, 'x - y')),
		h(doc, 'p', { 'data-pe-gen': '' }, 'one — two'),
		h(doc, 'div', { class: 'pe-made-up' }, 'one — two'),
		h(doc, 'ol', {}, h(doc, 'li', {}, h(doc, 'strong', {}, 'Exercise 2'), h(doc, 'em', {}, 'One name'), ' - 3')),
	];
	for (const one of left) text.appendChild(one);
	const before = pageText(doc);
	assert.equal(hold(view).count, 0);
	assert.equal(pageText(doc), before);
});

test('in a heading the words stay the heading\'s: the contents list and the bookmark read them all', () => {
	const view = furnitureView({ build: (doc) => [h(doc, 'h2', { id: 'made-up' }, 'The x-axis and a not-so-well-known word')] });
	const heading = view.doc.getElementById('made-up');
	const { ctx } = hold(view);
	assert.equal(shown(heading), 'The ⟨x-axis⟩ and a ⟨not-so-well-⟩known word');
	assert.equal(headingText(ctx, heading), 'The x-axis and a not-so-well-known word');
	assert.equal(headingCopy(ctx, heading).map((node) => (node.nodeType === 3 ? node.nodeValue : shown(node))).join(''), shown(heading), 'the copy is held where the heading is');
});

test('so is a formula in a heading with a word joined to it', () => {
	const view = furnitureView({ build: (doc) => [h(doc, 'h2', { id: 'made-up' }, 'An ', formula(doc, 'x'), '-form')] });
	const heading = view.doc.getElementById('made-up');
	const { ctx } = hold(view);
	assert.equal(shown(heading), 'An ⟨⟨x⟩-form⟩');
	assert.equal(headingText(ctx, heading, { drawn: true }), 'An x-form');
	assert.equal(headingCopy(ctx, heading).map((node) => (node.nodeType === 3 ? node.nodeValue : shown(node))).join(''), shown(heading));
});

test('the words of a link stay the link\'s: a page\'s own list of its sections is told by them, and left out', () => {
	const names = ['The x-axis', 'One - two', 'A 3-4 tree', 'Four'];
	const view = furnitureView({
		build: (doc) => [
			h(doc, 'ol', {}, ...names.map((name, at) => h(doc, 'li', {}, h(doc, 'a', { href: `#part-${at}` }, name)))),
			...names.map((name, at) => h(doc, 'h2', { id: `part-${at}` }, name)),
		],
	});
	for (const heading of view.text.querySelectorAll('h2, h3')) if (!/^part-/.test(heading.id)) heading.parentNode.removeChild(heading);
	const { ctx, count } = hold(view);
	assert.equal(count, 6, 'three in the list, three in the headings');
	assert.deepEqual(Array.from(view.text.querySelectorAll('li a'), (link) => headingText(ctx, link)), names);
	assert.deepEqual(ownLists(ctx, Array.from(view.text.children)).map(({ list }) => list.localName), ['ol']);
});
