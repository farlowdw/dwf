/**
 * b5c-title.test.mjs: attacks on the title the furniture prints (../furniture/title.js: shownTitle(), TITLE_STEPS): titles
 * with a formula, with code, with parts that do not print, of just the length where a step begins; the page given back.
 * Run with `node --test` on this file.
 *
 * The words are made up. The cases that showed a fault when they were written hold since the engine was cured of it.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { describe } from '../furniture/running.js';
import title, { pageInfo } from '../furniture/title.js';
import { MADE } from '../page.js';
import { blogPage, docsPage, h, pageText } from './fakeDom.mjs';
import { applyAll, furnitureView, retitle } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** A formula as KaTeX draws it: its MathML with the source, and the drawing. */
const formula = (doc, source, drawn) => h(doc, 'span', { class: 'katex' },
	h(doc, 'span', { class: 'katex-mathml' }, h(doc, 'math', {}, h(doc, 'annotation', { encoding: 'application/x-tex' }, source))),
	h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' }, drawn));

test('a title keeps its code and its emphasis as words, and loses what is not its own', () => {
	const view = furnitureView({ page: { title: 'Of the front matter' } });
	const { doc } = view;
	retitle(view, 'Made ', h(doc, 'code', {}, 'up()'), ' and ', h(doc, 'em', {}, 'told'), h(doc, 'span', { [MADE]: '' }, 'BUTTON'), h(doc, 'a', { class: 'hash-link', href: '#x' }, '#'));
	assert.equal(pageInfo(view.contextFor({})).title, 'Made up() and told');
});

test('how long a title is, is asked of what is drawn', () => {
	const view = furnitureView();
	const { doc } = view;
	retitle(view, 'Made-up spaces over the field ', formula(doc, '\\left(\\mathbb{R}^{n}, \\lVert \\cdot \\rVert_{\\infty}\\right)', '(Rn)'));
	title.apply(view.contextFor({}));
	assert.equal(view.header.getAttribute('data-pe-title-step'), null);
});

test('a title of any length has its step for one stay only: the header is given back, on a page and on a post', () => {
	for (const make of [docsPage, blogPage]) for (const many of [1, 58, 59, 110, 111, 400]) {
		const view = retitle(furnitureView({ make }), 'x'.repeat(many));
		const before = pageText(view.doc);
		const ctx = view.contextFor({ paper: 'letter' });
		applyAll(ctx);
		assert.equal(view.header.getAttribute('data-pe-title-step'), many > 110 ? '2' : many > 58 ? '1' : null, `${many} characters`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
		assert.equal(view.header.hasAttribute('data-pe-title-step'), false);
	}
});

test('a header without a word names the page by the shell, and the head, the closing lines and the file agree in it', () => {
	const view = furnitureView({ page: { title: 'Of the front matter' } });
	retitle(view, ' \u00a0\n ');
	const ctx = view.contextFor({});
	applyAll(ctx);
	assert.equal(describe(ctx).topRight, 'Of the front matter');
	assert.equal(view.doc.title, 'Of the front matter - Site');
	assert.equal(ctx.root.querySelector('.pe-colophon b').textContent, 'Of the front matter');
});

test('without the code beside it a title is not set smaller for a line it does not need to share', () => {
	const view = retitle(furnitureView(), `${'word '.repeat(13)}end`);
	title.apply(view.contextFor({ qr: 'off' }));
	assert.match(rulesFor("html[data-pe][data-pe-qr='off'] .theme-doc-markdown > header"), /padding-right: 0;/, 'the whole width');
	assert.equal(view.header.getAttribute('data-pe-title-step'), null, '68 characters');
});
