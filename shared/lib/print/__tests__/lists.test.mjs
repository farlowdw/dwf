/**
 * lists.test.mjs: the fitting rule for lists (../fit/lists.js) on a fake page: a long list of
 * short items is set in as many columns as its longest item allows, a short list or one with long
 * items keeps one column, a list that holds more than plain items or sits in another list is left
 * alone, every long list is logged, a list with an item of several blocks in it is marked with the
 * lists it stands in, and the page comes back to the letter.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   items() makes a list of `count` items of `length` characters. The rule reads no layout, so
 *   nothing here stands in for one. A new kind of list to leave alone gets a case.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import lists from '../fit/lists.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** A list of `count` items, each `length` characters long; `extra` is put into the first item. */
function items(doc, count, length, { tag = 'ul', attributes = {}, extra = null } = {}) {
	const item = (at) => h(doc, 'li', {}, `${at}`.padEnd(length, 'x'), at === 0 ? extra : null);
	return h(doc, tag, attributes, Array.from({ length: count }, (_, at) => item(at)));
}

/** The rule's log entry for this enter. */
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:lists').data;

test('a long list of short items is set in as many columns as its longest item allows', () => {
	const view = fakeView();
	const add = (list) => view.text.appendChild(list);
	const four = add(items(view.doc, 12, 14));
	const three = add(items(view.doc, 12, 22, { tag: 'ol' }));
	const two = add(items(view.doc, 20, 36));
	const one = add(items(view.doc, 20, 37));
	const short = add(items(view.doc, 11, 5));
	lists.apply(view.contextFor({}));
	assert.deepEqual([four, three, two, one, short].map((list) => list.getAttribute('data-pe-cols')), ['4', '3', '2', null, null]);
	assert.deepEqual(logged(view).lists.map(({ items: count, columns }) => [count, columns]), [[12, 4], [12, 3], [20, 2], [20, 1]]);
});

test('a list that holds more than plain items, sits in another list, or has a role of its own is left alone', () => {
	const view = fakeView();
	const add = (list) => view.text.appendChild(list);
	const withParagraph = add(items(view.doc, 12, 5, { extra: h(view.doc, 'p', {}, 'more') }));
	const withFormula = add(items(view.doc, 12, 5, { extra: h(view.doc, 'span', { class: 'katex-display' }, 'x') }));
	const inner = items(view.doc, 12, 5);
	add(h(view.doc, 'ul', {}, h(view.doc, 'li', {}, 'outer', inner)));
	const tabs = add(items(view.doc, 12, 5, { attributes: { role: 'tablist' } }));
	lists.apply(view.contextFor({}));
	for (const list of [withParagraph, withFormula, inner, tabs]) assert.equal(list.hasAttribute('data-pe-cols'), false);
	assert.deepEqual(logged(view).lists.map((entry) => entry.plain), [false, false]);
});

test('a list with an item of several blocks is marked, and every list it stands in; one of short items is not', () => {
	const view = fakeView();
	const { doc } = view;
	const p = () => h(doc, 'p', {}, 'words');
	const li = (...inside) => h(doc, 'li', {}, ...inside);
	const ul = (...inside) => h(doc, 'ul', {}, ...inside);
	const listing = () => h(doc, 'div', { class: 'theme-code-block' }, 'one()');
	const short = () => ul(li('words'), li('words'));
	const add = (list) => view.text.appendChild(list);
	const marked = (list) => [list, ...list.querySelectorAll('ul, ol')].map((one) => one.hasAttribute('data-pe-apart'));
	const cases = [
		// an item's line, its paragraph, the points under it: a list as any other
		[[false], ul(li(p()), li(p()))],
		[[false, false], ul(li('words', short()), li('words'))],
		[[false, false], ul(li(p(), short()), li(p()))],
		// a block after the paragraph, or before it
		[[true], ul(li(p()), li(p(), p()))],
		[[true], ul(li(p(), listing()))],
		[[true, false], ul(li(p(), short(), p()))],
		// (bare words and a listing: what the item holds stands as it stands under any words)
		[[false], ul(li('words', listing()))],
		// at whatever depth: the lists above it, not the ones beside it
		[[true, true, true, false], ul(li('words', ul(li('words', h(doc, 'ol', {}, li(p(), p()))))), li('words', short()))],
	];
	for (const [, list] of cases) add(list);
	const ctx = view.contextFor({});
	lists.apply(ctx);
	cases.forEach(([expected, list], at) => assert.deepEqual(marked(list), expected, `case ${at + 1}`));
	assert.equal(logged(view).apart, 6);
	ctx.ledger.restore();
	assert.equal(view.text.querySelectorAll('[data-pe-apart]').length, 0);
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	view.text.appendChild(items(view.doc, 12, 14));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	lists.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
