/**
 * selectors.test.mjs: the one file of the print engine that knows other people's names
 * (../selectors.js): every selector is text, grouped by owner and frozen; every row of what a
 * page must hold names selectors that exist; and checkSelectors() tells a page that holds what
 * is expected from one where a selector has stopped matching. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new selector or a new expected row needs no case: the loops hold them to the rules. That
 *   the strings still match what Docusaurus and the libraries build is not for this file: a
 *   real page says so (the engine logs `selector-drift`, and the proof command reads it).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPECTED, HOOKS, SELECTORS, checkSelectors, sel, selectorAt } from '../selectors.js';
import { blogPage, docsPage, fakeWindow, h, mdxPage } from './fakeDom.mjs';

/** Whose names the file holds: the groups of SELECTORS and of HOOKS. */
const OWNERS = ['docusaurus', 'infima', 'katex', 'mermaid', 'prism', 'pdfViewer', 'mui', 'shared', 'site', 'embeds', 'undrawn', 'ownList', 'html'];
const HOOK_OWNERS = ['docusaurus', 'infima', 'pdfjs', 'pdfViewer', 'mui', 'shared', 'wiring', 'embeds', 'undrawn', 'browser'];

test('every selector is text under an owner, and the whole list is frozen', () => {
	assert.deepEqual(Object.keys(SELECTORS), OWNERS);
	assert.deepEqual(Object.keys(HOOKS), HOOK_OWNERS);
	let count = 0;
	for (const [owner, group] of Object.entries(SELECTORS)) {
		assert.equal(Object.isFrozen(group), true, owner);
		for (const [name, selector] of Object.entries(group)) {
			count += 1;
			assert.match(name, /^[a-z][A-Za-z0-9]*$/, `${owner}.${name}`);
			assert.ok(typeof selector === 'string' && selector.trim() === selector && selector !== '', `${owner}.${name} is a selector`);
			assert.doesNotMatch(selector, /\bpe-|data-pe/, `${owner}.${name}: the engine's own names do not belong here`);
		}
	}
	assert.ok(count > 100, `${count} selectors`);
	assert.equal(Object.isFrozen(SELECTORS), true);
	assert.equal(Object.isFrozen(HOOKS), true);
	for (const group of Object.values(HOOKS)) assert.equal(Object.isFrozen(group), true);
});

test('ctx.sel is the selectors by owner with the hooks beside them', () => {
	assert.equal(sel.docusaurus, SELECTORS.docusaurus);
	assert.equal(sel.hooks, HOOKS);
	assert.equal(Object.isFrozen(sel), true);
	assert.equal('hooks' in SELECTORS, false, 'no owner may be called hooks');
});

test('selectorAt reads a selector by its path', () => {
	assert.equal(selectorAt('docusaurus.article'), SELECTORS.docusaurus.article);
	assert.equal(selectorAt('katex.html'), SELECTORS.katex.html);
	assert.equal(selectorAt('docusaurus.nothing'), undefined);
	assert.equal(selectorAt('nobody.article'), undefined);
});

test('every row of what a page must hold names selectors that exist', () => {
	assert.ok(EXPECTED.length > 0);
	for (const { name, needs } of EXPECTED) {
		assert.equal(typeof selectorAt(name), 'string', name);
		assert.ok(needs === null || typeof selectorAt(needs) === 'string', `${name} needs ${needs}`);
		assert.notEqual(name, needs);
	}
	assert.equal(new Set(EXPECTED.map((row) => row.name)).size, EXPECTED.length, 'no row twice');
});

test('a page built as Docusaurus builds it shows no drift', () => {
	for (const make of [docsPage, blogPage, mdxPage]) {
		const { doc } = make(fakeWindow());
		assert.deepEqual(checkSelectors(doc), [], make.name);
	}
});

test('a selector that stopped matching is reported, with what made it expected', () => {
	const { doc, text } = docsPage(fakeWindow());
	for (const line of text.querySelectorAll(SELECTORS.prism.line)) line.setAttribute('class', 'renamed-line');
	text.querySelector('details').setAttribute('data-collapsed', 'false'); // as the theme's Details writes it
	text.querySelector('details > div').setAttribute('class', 'renamedBody');
	assert.deepEqual(checkSelectors(doc), [
		{ name: 'prism.line', selector: SELECTORS.prism.line, needs: 'docusaurus.codeBlock' },
		{ name: 'docusaurus.detailsBody', selector: SELECTORS.docusaurus.detailsBody, needs: 'docusaurus.detailsTheme' },
	]);
});

test('a plain details a site\'s own component draws (no data-collapsed, no animated body) is no drift', () => {
	const { doc, text } = docsPage(fakeWindow());
	for (const block of text.querySelectorAll(SELECTORS.docusaurus.details)) block.parentNode.removeChild(block);
	const widget = h(doc, 'div', { class: 'exercise_x1' }, h(doc, 'details', { class: 'expected_x2' }, h(doc, 'summary', {}, 'Made up'), h(doc, 'pre', {}, 'made up')));
	text.appendChild(widget);
	assert.deepEqual(checkSelectors(doc), [], 'the body Docusaurus animates is asked only of its own Details');
	widget.appendChild(h(doc, 'details', { 'data-collapsed': 'true' }, h(doc, 'summary', {}, 'Theirs'), h(doc, 'div', { class: 'renamedBody' })));
	assert.deepEqual(checkSelectors(doc).map((row) => row.name), ['docusaurus.detailsBody'], 'the theme\'s own Details without it is drift');
});

test('a row is asked only where the page holds what makes it expected', () => {
	const { doc, text } = docsPage(fakeWindow());
	for (const block of text.querySelectorAll(SELECTORS.docusaurus.codeBlock)) block.parentNode.removeChild(block);
	for (const block of text.querySelectorAll(SELECTORS.docusaurus.details)) block.parentNode.removeChild(block);
	assert.deepEqual(checkSelectors(doc), [], 'no code and no dropdown: nothing of theirs is missed');

	const bare = fakeWindow();
	const missing = checkSelectors(bare.document).map((row) => row.name);
	assert.deepEqual(missing, EXPECTED.filter((row) => row.needs === null).map((row) => row.name), 'an empty document lacks what every page has, and nothing else');
});

test('a document that cannot read a selector counts it as not matching, and nothing is thrown', () => {
	const { doc } = docsPage(fakeWindow());
	const picky = { querySelector: (selector) => { if (selector.includes('[')) throw new SyntaxError('cannot read'); return doc.querySelector(selector); } };
	let drifted;
	assert.doesNotThrow(() => { drifted = checkSelectors(picky); });
	assert.ok(drifted.some((row) => row.name === 'docusaurus.canonical'));
	assert.ok(drifted.every((row) => typeof row.selector === 'string'));
});
