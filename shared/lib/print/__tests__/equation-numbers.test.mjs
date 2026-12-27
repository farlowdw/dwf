/**
 * equation-numbers.test.mjs: the numbers of numbered formulas (../fit/equation-numbers.js) on a fake page: each
 * number that prints gets its place in the page's order, one that does not print gets none and takes none, the
 * engine's own formulas are passed over, the stylesheet writes the place it is given, and the page comes back to
 * the letter. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   numbered() makes a displayed formula as KaTeX draws one, with a number for each line that has one. The rule
 *   reads no layout: `shown` stands in for what the browser says of a formula in a tab that is not chosen.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import numbers from '../fit/equation-numbers.js';
import { FIT } from '../registry.js';
import { SELECTORS } from '../selectors.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** A displayed formula of `lines` lines; `numbered` says of each line whether it has a number. */
function numbered(doc, lines, { shown = true } = {}) {
	const tags = lines.map((has) => h(doc, 'span', { class: 'tag' }, has ? h(doc, 'span', { class: 'eqn-num' }) : h(doc, 'span', { class: 'mord text' }, '(A)')));
	const formula = h(doc, 'span', { class: 'katex-display' }, h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, 'x'), h(doc, 'span', { class: 'katex-html' }, tags)));
	for (const num of formula.querySelectorAll('.eqn-num')) num.checkVisibility = () => shown;
	return formula;
}

const placesOf = (root) => Array.from(root.querySelectorAll('.eqn-num')).map((num) => num.getAttribute('data-pe-eqn'));
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:equations').data;

test('each number that prints gets its place in the order of the page', () => {
	const view = fakeView();
	const add = (el) => view.text.appendChild(el);
	add(numbered(view.doc, [true]));
	add(h(view.doc, 'p', {}, 'words'));
	// (two lines of one formula; a line with a tag of its own has no number and takes none)
	add(numbered(view.doc, [true, false, true]));
	add(h(view.doc, 'table', {}, h(view.doc, 'tr', {}, h(view.doc, 'td', {}, numbered(view.doc, [true])))));
	numbers.apply(view.contextFor({}));
	assert.deepEqual(placesOf(view.text), ['1', '2', '3', '4']);
	assert.deepEqual(logged(view), { numbers: 4 });
});

test('a number that does not print gets none, and the next one is not counted past it', () => {
	const view = fakeView();
	const add = (el) => view.text.appendChild(el);
	add(numbered(view.doc, [true]));
	add(numbered(view.doc, [true, true], { shown: false }));
	add(numbered(view.doc, [true]));
	numbers.apply(view.contextFor({}));
	assert.deepEqual(placesOf(view.text), ['1', null, null, '2']);
});

test('a page with no numbered formula is left as it is, and a formula the engine made is passed over', () => {
	const view = fakeView();
	view.text.appendChild(h(view.doc, 'p', {}, 'words'));
	const own = view.text.appendChild(h(view.doc, 'div', { 'data-pe-gen': '' }, numbered(view.doc, [true])));
	const before = pageText(view.doc);
	numbers.apply(view.contextFor({}));
	assert.equal(pageText(view.doc), before);
	assert.deepEqual(placesOf(own), [null]);
	assert.deepEqual(logged(view), { numbers: 0 });
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	view.text.appendChild(numbered(view.doc, [true, true]));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	numbers.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the rule is one of the fitting rules, after the formulas are fitted; the stylesheet writes the place and counts no more', () => {
	assert.ok(FIT.includes(numbers));
	assert.equal(numbers.id, 'equations');
	assert.equal(SELECTORS.katex.number, '.eqn-num');
	const css = readFileSync(fileURLToPath(new URL('../../../css/print/_maths.scss', import.meta.url)), 'utf8');
	const rule = /html\[data-pe\] \.katex \.eqn-num\[data-pe-eqn\]::before \{([^}]*)\}/.exec(css);
	assert.ok(rule, 'the rule for a number the engine counted');
	assert.match(rule[1], /counter-increment:\s*none/);
	assert.match(rule[1], /content:\s*'\(' attr\(data-pe-eqn\) '\)'/);
});
