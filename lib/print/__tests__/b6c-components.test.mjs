/**
 * b6c-components.test.mjs: attacks on the site's list of references (../forms/reference-list.js) and on
 * what the stylesheet says of the components (shared/css/print/_components.scss): an entry with a link
 * of its own in its words, an address nobody can read, a list of a hundred works and more, and a title
 * of the UI library's text component on a dark ground. The list of a hundred and the titles were made up
 * on lab pages first, printed and looked at. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A test marked `todo` shows a fault that stands: it fails today and says in its mark what is wrong.
 *   Once the fault is cured the mark goes and the test stays.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply } from '../registry.js';
import referenceList from '../forms/reference-list.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, listsOf } from './formsPage.mjs';

/** A partial's rules: [{ selectors, body }], comments left out. */
const rulesOf = (name) => Array.from(
	readFileSync(new URL(`../../../css/print/${name}.scss`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g),
	([, selector, body]) => ({ selectors: selector.split(',').map((one) => one.trim()), body }),
);

/** What the rules whose selector ends in `end` come to, the later winning. */
function lookOf(rules, end) {
	const look = {};
	for (const { selectors, body } of rules) {
		if (!selectors.some((one) => one.endsWith(end))) continue;
		for (const [, name, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) look[name] = value.replace('!important', '').trim();
	}
	return look;
}

/** An entry of the list: its number and its work. */
const entry = (doc, number, ...work) => [h(doc, 'h4', { id: String(number), class: 'bibHeader' }, `[${number}]`), h(doc, 'span', {}, ...work)];
const visit = (doc, href) => h(doc, 'a', { href, target: '_blank' }, 'Go there ', h(doc, 'svg', { 'aria-hidden': 'true' }));

test('the attacks that found nothing: a link in the words of an entry stays, and an address nobody can read leaves the other entries alone', () => {
	const view = formsView({
		build: (doc) => [h(doc, 'div', {},
			...entry(doc, 1, 'The keeper wrote ', h(doc, 'a', { href: 'https://books.test/keeper' }, 'a letter'), ' about it. ', visit(doc, 'https://books.test/1')),
			...entry(doc, 2, 'A. Writer. ', visit(doc, 'http://[')),
			...entry(doc, 3, 'B. Writer. ', visit(doc, 'https://books.test/3')))],
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(referenceList));
	const [first, second, third] = Array.from(view.text.querySelectorAll('.bibHeader'), (number) => number.nextElementSibling);
	const isLeftOff = (entryOf) => Array.from(entryOf.querySelectorAll('a[href]'), (link) => link.hasAttribute('data-pe-skip'));
	assert.deepEqual(isLeftOff(first), [false, true, false], 'the letter, the dead word, the address');
	assert.deepEqual([first, third].map((one) => one.querySelector('.pe-url').textContent), ['books.test/1', 'books.test/3']);
	assert.deepEqual(isLeftOff(second), [false], 'with no address to print the word stays');
	assert.deepEqual({ ...ctx.facts.forms.referencelist }, { found: 3, applied: 2, failed: 1, notReady: 0 });
	assert.ok(issuesOf(view.log).length > 0, 'and the report tells of it');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the number of a work stands on one line in a list of a hundred works and more', () => {
	// (it stood as a fault: the column of the numbers is 2em wide and a number may break in it: "[100]" prints as "[10" over "0]", and its entry begins a line lower (the edition's own list of works cited has the same column, but its number is an item of a flex row and is never narrower than its words))
	const look = lookOf(rulesOf('_components'), "h4[data-pe-work='number']");
	const isWide = !look.width || look.width === 'max-content' || Number.parseFloat(look.width) >= 2.6;
	assert.ok(isWide || look['white-space'] === 'nowrap', `width: ${look.width}`);
});

test('a small title of the UI library\'s text component keeps the ink of what it stands on', () => {
	// (it stood as a fault: the variants h5 and h6 are given the inks of a white sheet by name: in a box with a dark fill, whose words are white, they are dark on dark (1.5 and 3.2 to 1 on #223))
	const rules = rulesOf('_components');
	for (const variant of ['h5', 'h6']) assert.match(lookOf(rules, `.MuiTypography-${variant}`).color || 'inherit', /^inherit$/, variant);
});
