/**
 * forms-reference-list.test.mjs: the paper form of the site's list of references (../forms/reference-list.js),
 * on a fake page: the address of each work in the place of the link that said only that one can go
 * there, an entry without a link, an address of the site's own, no second number for it where the
 * links are printed as notes, and the page given back to the letter. How the list looks is for a real
 * page; that the stylesheet keeps an entry whole beside its number is read from its text here. Run
 * with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   The list is written here as the shared BibRef component draws it with listAll: a heading with the
 *   number, then a span with the work and, last in it, its link.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply } from '../registry.js';
import referenceList from '../forms/reference-list.js';
import { linkNumbers } from '../furniture/links.js';
import { h } from './fakeDom.mjs';
import { formsView, itemsOf, listsOf } from './formsPage.mjs';
import { furnitureView } from './furniturePage.mjs';

const STYLES = readFileSync(new URL('../../../css/print/_components.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');

/** The words of a link that is good for nothing on paper. */
const DEAD = 'Go there';

/** An entry of the list: its number and its work. */
const entry = (doc, number, title, href) => [
	h(doc, 'h4', { id: String(number), class: 'bibHeader' }, `[${number}]`),
	h(doc, 'span', {}, 'A. Writer. ', h(doc, 'em', {}, `${title}. `), '2020. ', href ? h(doc, 'a', { href, target: '_blank' }, `${DEAD} `, h(doc, 'svg', { 'aria-hidden': 'true' })) : null),
];

const pageText = (doc) => doc.documentElement.outerHTML;

/** What of an element is on the sheet: its text without what is left out. */
const printedText = (node) => (node.nodeType === 3 ? node.nodeValue : node.hasAttribute('data-pe-skip') ? '' : Array.from(node.childNodes, printedText).join(''));

test('an entry of the list of references ends in the address of its work, not in words that lead nowhere on paper', () => {
	const works = [['One', 'https://books.test/dp/12-34/'], ['Two', 'http://a.test/x/y?z=1'], ['Three', null], ['Four', '/files/four.pdf']];
	const view = formsView({ build: (doc) => [h(doc, 'div', {}, ...works.flatMap(([title, href], at) => entry(doc, at + 1, title, href)))] });
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(referenceList));
	const entries = Array.from(view.text.querySelectorAll('.bibHeader'), (number) => number.nextElementSibling);
	const texts = entries.map(printedText);
	assert.deepEqual(texts.slice(0, 3), ['A. Writer. One. 2020. books.test/dp/12-34', 'A. Writer. Two. 2020. a.test/x/y?z=1', 'A. Writer. Three. 2020. ']);
	assert.match(texts[3], /2020\. [\w.]+\/files\/four\.pdf$/, 'an address of the site\'s own is a whole one');
	assert.ok(!texts.some((text) => text.includes(DEAD)));
	const address = entries[0].querySelector('.pe-url a');
	assert.equal(address.getAttribute('href'), 'https://books.test/dp/12-34/', 'a reader of the PDF can go there');
	assert.equal(address.querySelectorAll('.pe-addr > wbr').length, 2, 'it breaks after its slashes');
	assert.equal(address.querySelector('.pe-nobr').textContent, '-3', 'and never after its hyphen');
	assert.deepEqual(itemsOf(view.log, 'referencelist').map(({ what }) => what), ['its address printed', 'its address printed', 'no address', 'its address printed']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('an address printed in its entry gets no number where the links are printed as notes', () => {
	const view = furnitureView({ build: (doc) => [h(doc, 'div', {}, ...entry(doc, 1, 'One', 'https://books.test/1'), ...entry(doc, 2, 'Two', 'https://books.test/2'))] });
	const before = pageText(view.doc);
	const ctx = view.contextFor({ links: 'notes' });
	for (const number of referenceList.find(ctx)) referenceList.apply(number, ctx);
	linkNumbers.apply(ctx);
	assert.deepEqual(Array.from(view.text.querySelectorAll('[data-pe-ref]'), (link) => link.getAttribute('href')), ['https://elsewhere.test/x'], 'the page\'s other link has one');
	assert.equal(view.text.querySelectorAll('[data-pe-work] .pe-url').length, 2);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the stylesheet sets the number beside its entry and keeps the two on one sheet', () => {
	const rule = (selector) => {
		const at = STYLES.indexOf(`${selector} {`);
		assert.ok(at >= 0, selector);
		return STYLES.slice(at, STYLES.indexOf('}', at));
	};
	assert.match(rule("[data-pe-work='entry']"), /break-inside: avoid/);
	const number = rule("h4[data-pe-work='number']");
	// (what a heading asks for below it is taken back in the same place, or its entry would stand that much lower)
	assert.match(number, /margin: 3pt 0 calc\(-1em \* var\(--pe-leading\) - var\(--pe-need, 0pt\)\) !important/);
	assert.match(number, /padding: 0\.25em 0 var\(--pe-need, 0pt\)/);
	assert.match(number, /line-height: var\(--pe-leading\) !important/);
});
