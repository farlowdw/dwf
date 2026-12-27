/**
 * b7c-apart-mark.test.mjs: which lists the engine sets apart (../fit/lists.js, markApart), asked with what else can stand in
 * an item: things that print nothing, and blocks under bare words. The mark goes by the elements beside a paragraph of
 * the item, whatever they are.
 *
 * None of the 541 pages of the five sites has an item with an anchor of its own today (counted in the built pages).
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { markApart } from '../fit/lists.js';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/** How many lists are marked on a page that holds one list with the given items; and which, outermost first. */
function marks(...items) {
	const { doc, text } = docsPage(fakeWindow());
	text.textContent = '';
	const make = (piece) => (typeof piece === 'string' ? piece : h(doc, piece[0], piece[1] || {}, ...(piece.slice(2).map(make))));
	const list = make(['ul', {}, ...items.map((inside) => ['li', {}, ...inside])]);
	text.appendChild(list);
	const undo = [];
	const count = markApart({ text, ledger: { attr: (el, name, value) => { el.setAttribute(name, value); undo.push(el); } } });
	assert.equal(count, undo.length);
	return [list, ...list.querySelectorAll('ul, ol')].map((one) => one.hasAttribute('data-pe-apart'));
}

const P = ['p', {}, 'Some words.'];

test('a list is marked once, however many of its items hold several blocks, and whatever stands around it', () => {
	assert.deepEqual(marks([P, P], [P, P, P], [P]), [true]);
	assert.deepEqual(marks([P, ['ul', {}, ['li', {}, P, P], ['li', {}, P, P]], P], [P]), [true, true]);
	assert.deepEqual(marks([P, ['blockquote', {}, P, P]], [P]), [true], 'the quotation is the second block');
	// (paragraphs of a box in the item are the box's own)
	assert.deepEqual(marks([['blockquote', {}, P, P]], [P]), [false]);
});

test('an item with one paragraph and something beside it that prints nothing is an item of one block', () => {
	for (const nothing of [['a', { id: 'x' }], ['span', { id: 'x' }], ['style', {}, 'p { color: red }'], ['div', { hidden: '' }, 'x']]) {
		assert.deepEqual(marks([P, nothing], [P], [P]), [false], nothing[0]);
	}
});
