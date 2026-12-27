/**
 * forms-page-marks.test.mjs: the paper form of a book's page mark (../forms/page-marks.js) on a fake
 * page: a mark between two blocks gives its words to the first line of the next one and draws nothing
 * itself, a mark in a line of text or with no line after it stays as it is, and the page is given back to
 * the letter. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of block a mark can stand before is a pair in the first test, with the element that gets the
 *   words, or null where the mark keeps them. Where the words stand on the sheet is for a real page.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import pageMarks from '../forms/page-marks.js';
import { runApply } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, itemsOf, listsOf } from './formsPage.mjs';

/** A page mark as the site builds it. */
const markOf = (doc, n) => h(doc, 'span', { class: 'page-mark', id: `p-${n}` }, h(doc, 'span', { class: 'page-mark__box' }, h(doc, 'span', { class: 'page-mark__label' }, `p. ${n}`)));

/** What each case puts after a mark, and which element in it is to get the mark's words (null: none). */
const CASES = [
	['a paragraph', (doc) => h(doc, 'p', {}, 'A line.'), 'p'],
	['a paragraph that begins with a formula', (doc) => h(doc, 'p', {}, h(doc, 'span', { class: 'katex' }, 'x'), ' is a number.'), 'p'],
	['a heading', (doc) => h(doc, 'h3', { id: 'next' }, 'Next'), 'h3'],
	['a displayed formula', (doc) => h(doc, 'span', { class: 'katex-display' }, h(doc, 'span', { class: 'katex' }, 'y')), '.katex-display'],
	['a list', (doc) => h(doc, 'ul', {}, h(doc, 'li', {}, 'First'), h(doc, 'li', {}, 'Second')), 'li'],
	['a list of paragraphs', (doc) => h(doc, 'ol', {}, h(doc, 'li', {}, h(doc, 'p', {}, 'First'))), 'p'],
	['a quotation', (doc) => h(doc, 'blockquote', {}, h(doc, 'p', {}, 'Said.'), h(doc, 'p', {}, 'And said.')), 'p'],
	['something hidden, then a paragraph', (doc) => h(doc, 'div', {}, h(doc, 'p', { hidden: '' }, 'Not shown.'), h(doc, 'p', { class: 'shown' }, 'Shown.')), '.shown'],
	['a table', (doc) => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'Cell')))), null],
	['a listing', (doc) => h(doc, 'div', { class: 'theme-code-block' }, h(doc, 'pre', {}, 'code')), null],
	['a dropdown', (doc) => h(doc, 'details', {}, h(doc, 'summary', {}, 'More')), null],
	['a picture', (doc) => h(doc, 'div', {}, h(doc, 'img', { src: '/a.png' })), null],
];

test('a mark between two blocks gives its words to the first line after it and draws nothing; without such a line it stays', () => {
	const made = [];
	const view = formsView({
		build: (doc) => CASES.map(([name, block, where], at) => {
			const mark = markOf(doc, at + 1);
			const next = block(doc);
			const box = h(doc, 'div', {}, h(doc, 'p', {}, 'Before.'), mark, next);
			made.push({ name, mark, next, box, line: () => (where === null ? null : next.matches(where) ? next : next.querySelector(where)) });
			return box;
		}),
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(pageMarks));
	made.forEach(({ name, mark, box, line }, at) => {
		const wanted = line();
		assert.deepEqual(box.querySelectorAll('[data-pe-margin]').map((el) => el === wanted), wanted ? [true] : [], name);
		if (wanted) assert.equal(wanted.getAttribute('data-pe-margin'), `p. ${at + 1}`, name);
		assert.equal(mark.hasAttribute('data-pe-moved'), wanted !== null, `${name}: the mark ${wanted ? 'draws nothing' : 'stays'}`);
		assert.equal(mark.getAttribute('id'), `p-${at + 1}`, 'a link to it still finds it');
	});
	assert.equal(itemsOf(view.log, 'pagemarks').length, CASES.filter(([, , where]) => where === null).length, 'the log names the marks that stayed');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a mark in a line of text, at the end of a box or before another mark stays; the last of a row has the line', () => {
	const made = {};
	const view = formsView({
		build: (doc) => {
			made.inText = markOf(doc, 1);
			made.inBox = markOf(doc, 2);
			made.last = markOf(doc, 3);
			made.first = markOf(doc, 4);
			made.second = markOf(doc, 5);
			made.empty = h(doc, 'span', { class: 'page-mark', id: 'p-6' });
			made.line = h(doc, 'p', {}, 'The line of two marks.');
			return [
				h(doc, 'p', {}, 'Words, ', made.inText, 'and more words.'),
				h(doc, 'div', { class: 'ddic-paragraph' }, 'Words of its own, ', made.inBox, h(doc, 'div', {}, h(doc, 'p', {}, 'a box in them.'))),
				h(doc, 'blockquote', {}, h(doc, 'p', {}, 'Said.'), made.last),
				made.first, made.second, made.line,
				made.empty, h(doc, 'p', {}, 'After a mark without words.'),
			];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(pageMarks));
	assert.deepEqual(view.doc.querySelectorAll('[data-pe-moved]').map((mark) => mark.getAttribute('id')), ['p-5']);
	assert.deepEqual(view.doc.querySelectorAll('[data-pe-margin]').map((line) => [line === made.line, line.getAttribute('data-pe-margin')]), [[true, 'p. 5']]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
