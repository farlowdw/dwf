/**
 * b5c-headings.test.mjs: attacks on how headings right under one another are set (css/print/_headings.scss, by the marks
 * of ../furniture/neighbours.js): what the stylesheet says in the end to a heading of a page, every rule of the partial
 * asked of it. A run of empty headings and the section with text that follows it: short runs, long ones, on each level,
 * and with each section on a new sheet. Run with `node --test` on this file.
 *
 * The words are made up. The cases that showed a fault when they were written hold since the engine was cured of it.
 *
 * HOW TO CHANGE IT
 *   said() knows simple selectors alone (tags, classes, attributes, :is, :not) and plain declarations: enough for the
 *   headings' partial. A rule for one of the reader's choices is asked where `choices` names the root's attribute.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { markNeighbours, seeNeighbours } from '../furniture/neighbours.js';
import { docsPage, h, pageText } from './fakeDom.mjs';
import { furnitureView } from './furniturePage.mjs';

/** The rules of the headings' partial, in order: [{ selectors, body }]. */
const RULES = (() => {
	const css = readFileSync(new URL('../../../css/print/_headings.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const plain = (text) => text.replace(/\s+/g, ' ').trim();
	return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selectors, body]) => ({ selectors: selectors.split(/,(?![^(]*\))/).map(plain), body: plain(body) }));
})();

/** How much a selector weighs: classes, attributes and :not()'s before tags. */
const weightOf = (selector) => (selector.match(/\[[^\]]*\]|\.[\w-]+/g) || []).length * 100 + (selector.replace(/\[[^\]]*\]|\.[\w-]+/g, ' ').match(/(^|[\s(>+~])[a-z][a-z0-9]*/g) || []).length;

/** A selector with every :is() written out: the fake page's selectors know none with attributes in it. */
function writtenOut(selector) {
	const found = /:is\(([^()]*)\)/.exec(selector);
	return found ? found[1].split(',').flatMap((one) => writtenOut(selector.replace(found[0], one.trim()))) : [selector];
}

/** What the partial says to an element of one property: the value that wins, or null. `choices`: what the root carries besides data-pe. */
function said(element, property, choices = []) {
	let best = { rank: -1, value: null };
	for (const { selectors, body } of RULES) for (const selector of selectors) {
		const [root, ...rest] = selector.split(' ');
		if (!root.startsWith('html') || !rest.length || selector.includes('::')) continue;
		const asked = (root.match(/\[[^\]]*\]/g) || []).filter((one) => one !== '[data-pe]');
		if (!asked.every((one) => choices.includes(one)) || !writtenOut(rest.join(' ')).some((one) => element.matches(one))) continue;
		for (const declaration of body.split(';')) {
			const [name, value] = declaration.split(/:(.*)/s).map((part) => (part || '').trim());
			if (name !== property) continue;
			const rank = (value.endsWith('!important') ? 1e6 : 0) + weightOf(selector);
			if (rank >= best.rank) best = { rank, value: value.replace(/\s*!important$/, '') };
		}
	}
	return best.value;
}

/** A page of these blocks alone, laid out: an element with words in it is 600 px wide and 20 high. */
function laidOut(build) {
	const view = furnitureView({
		make: (win) => {
			const parts = docsPage(win);
			for (const block of parts.text.children) if (block !== parts.header) block.remove();
			return parts;
		},
		build,
	});
	Object.defineProperties(Object.getPrototypeOf(view.text), {
		offsetWidth: { configurable: true, get: () => 600 },
		getBoundingClientRect: { configurable: true, value() { return { width: 600, height: this.textContent.trim() ? 20 : 0 }; } },
	});
	return view;
}

/** `empty` headings of a level with nothing under them, then one with text: the page marked, and that last heading. */
function runOf(empty, tag = 'h2') {
	const view = laidOut((doc) => [
		h(doc, 'p', {}, 'Before.'),
		...Array.from({ length: empty }, (_, at) => h(doc, tag, { id: `empty${at + 1}` }, `Chapter ${at + 1}`)),
		h(doc, tag, { id: 'section' }, 'A section'), h(doc, 'p', {}, 'Its text, a paragraph of it.'),
	]);
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	seeNeighbours.apply(ctx);
	markNeighbours.apply(ctx);
	return { view, ctx, before, section: view.doc.getElementById('section') };
}

test('what the stylesheet says to a heading in the end: the helper of this file, on rules that do not change', () => {
	const { view, section } = runOf(0);
	assert.equal(said(section, 'border-top'), '0.5pt solid var(--pe-hair)');
	assert.match(said(section, 'margin'), /var\(--pe-h2-above\)/);
	assert.equal(said(section, 'margin-top'), null);
	assert.equal(said(view.text.querySelector('p'), 'margin-top'), null);
});

test('two empty sections and one with text stand alike, and so do parts of a section (F039)', () => {
	const two = runOf(2);
	assert.equal(said(two.section, 'border-top'), '0');
	assert.equal(said(two.section, 'margin-top'), said(two.view.doc.getElementById('empty2'), 'margin-top'));
	for (const tag of ['h3', 'h4', 'h5', 'h6']) {
		const { section, view } = runOf(1, tag);
		assert.equal(said(section, 'margin-top'), '1pt', tag);
		assert.equal(said(view.doc.getElementById('empty1'), 'margin-top'), null, `${tag}: the first of a run keeps its room`);
	}
	two.ctx.ledger.restore();
	assert.equal(pageText(two.view.doc), two.before);
});

test('a section with text at the end of a long list of empty ones starts as a section, not as one more entry of the list', () => {
	for (const many of [3, 8, 19]) {
		const { section, view } = runOf(many);
		assert.equal(said(view.doc.getElementById(`empty${many}`), 'border-top'), '0', 'the entries of the list close up');
		assert.notEqual(said(section, 'border-top'), '0', `under ${many} empty headings: the rule over a section with text`);
	}
});
