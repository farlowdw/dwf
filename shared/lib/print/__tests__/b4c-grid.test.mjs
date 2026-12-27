/**
 * b4c-grid.test.mjs: attacks on the note under a data grid's table (../forms/grid.js), beside the cases of
 * forms-cards.test.mjs: a grid in a list, a quotation or an admonition, a grid that does not know how many rows it has,
 * and the page given back. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   gridOf() builds a grid as the browser holds one: `total` is what it says of its rows (aria-rowcount, the heading row
 *   counted; undefined: it says nothing).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { runApply } from '../registry.js';
import grid from '../forms/grid.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, listsOf } from './formsPage.mjs';

const gridOf = (doc, rows, total) => h(doc, 'div', { role: 'grid', ...(total === undefined ? {} : { 'aria-rowcount': String(total) }) },
	h(doc, 'div', { role: 'row' }, ['Name', 'Kind'].map((name) => h(doc, 'div', { role: 'columnheader' }, name))),
	rows.map((cells) => h(doc, 'div', { role: 'row' }, cells.map((cell) => h(doc, 'div', { role: 'gridcell' }, cell)))));

test('wherever a grid stands, its note comes right after the table, in one box with the card, and is no paragraph, nor is anything else in the figure', () => {
	const places = [
		(doc, one) => one,
		(doc, one) => h(doc, 'ul', {}, h(doc, 'li', {}, h(doc, 'p', {}, 'an item'), one)),
		(doc, one) => h(doc, 'blockquote', {}, one),
		(doc, one) => h(doc, 'div', { class: 'theme-admonition' }, h(doc, 'div', { class: 'admonitionContent_x1y2' }, h(doc, 'p', {}, 'a tip'), one)),
	];
	const view = formsView({ build: (doc) => places.map((put) => put(doc, gridOf(doc, [['a', 'b'], ['c', 'd']], 10))) });
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(grid));
	const figures = view.text.querySelectorAll('figure.pe-grid');
	assert.equal(figures.length, 4);
	for (const figure of figures) {
		const [table, foot, ...others] = figure.children;
		assert.deepEqual([table.localName, foot.localName, foot.className, others.length], ['table', 'div', 'pe-grid-foot', 0]);
		const [note, card, ...more] = foot.children;
		assert.deepEqual([note.localName, note.className, note.textContent, card.className, more.length], ['div', 'pe-grid-more', 'rows 1-2 of 9', 'pe-online', 0]);
		assert.equal(figure.querySelectorAll('p').length, 0, 'the rules for the text\'s own paragraphs reach nothing in it');
	}
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a grid that does not say how many rows it has, or says it does not know, has no note', () => {
	const counts = [undefined, -1, 0, 1, 3];
	const view = formsView({ build: (doc) => counts.map((total) => gridOf(doc, [['a', 'b'], ['c', 'd']], total)) });
	runApply(view.contextFor(), listsOf(grid));
	assert.equal(view.text.querySelectorAll('figure.pe-grid').length, counts.length);
	assert.equal(view.text.querySelectorAll('.pe-grid-more').length, 0);
	const feet = view.text.querySelectorAll('figure.pe-grid').map((figure) => Array.from(figure.children).at(-1));
	assert.deepEqual(feet.map((foot) => [foot.className, ...Array.from(foot.children).map((child) => child.className)]), counts.map(() => ['pe-grid-foot', 'pe-online']), 'the card stands in the same box: it goes nowhere without a row of its table');
});
