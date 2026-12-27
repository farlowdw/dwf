/**
 * b5c-contents.test.mjs: attacks on the contents list (../furniture/contents.js): the author's numbers in every shape a
 * heading of one's own numbering takes, lists that mix numbered entries and plain ones, what the engine reckons two
 * columns take against a count of every way to part them, the marks taken off. Run with `node --test` on this file.
 *
 * The words are made up.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import contents, { inTwoColumns } from '../furniture/contents.js';
import numbering from '../furniture/numbering.js';
import title from '../furniture/title.js';
import { blogPage, docsPage, h, pageText } from './fakeDom.mjs';
import { furnitureView } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** A page whose headings are these: [tag, words] or [tag, (doc) => nodes]. */
function pageOf(headings, make = docsPage) {
	return furnitureView({
		make: (win) => {
			const parts = make(win);
			for (const block of parts.text.children.slice()) if (block !== parts.header) parts.text.removeChild(block);
			return parts;
		},
		build: (doc) => headings.map(([tag, words], at) => h(doc, tag, { id: `s${at + 1}` }, ...[typeof words === 'function' ? words(doc) : words].flat())),
	});
}

/** The page's list, and the context it was made in. */
function listed(view, options = {}) {
	const ctx = view.contextFor(options);
	for (const piece of [numbering, title, contents]) piece.apply(ctx);
	return { ctx, list: view.doc.querySelector('.pe-toc') };
}

/** Of each entry: the author's number as parted, or null, and the words. */
const partsOf = (list) => list.querySelectorAll('li').map((entry) => [entry.querySelector('.pe-toc-own') ? entry.querySelector('.pe-toc-own').textContent : null, entry.querySelector('.pe-toc-text').textContent]);

test('no letter of a heading is lost or moved, whatever number it opens with', () => {
	const shapes = ['1 One', '1. One', '1) One', '(1) One', '1: One', '1 - One', '1 \u2013 One', '1\u2014One', '1\u00a0One', '1.2.3 One', '1.2.3. One', '1-2 One', '1\u20132 One', '10 000 ways', '2024 - a year', '3 ways', '1', '1.', '(1)', '1st One', '1.One', '1/2 One', '1,5 One', '1 + 1', '1 (one)', '0 One', '1 ... One', '1 - - One', ' 1 One', '1\n\tOne', '\u0661 One', '1\u200b One'];
	for (const shape of shapes) {
		const { list, ctx } = listed(pageOf([['h2', shape], ['h2', '2 Two'], ['h2', '3 Three'], ['h2', '4 Four']]));
		const [[own, words]] = partsOf(list);
		assert.equal(`${own || ''}${words}`, shape, JSON.stringify(shape));
		assert.ok(words.length > 0, 'an entry always has words');
		if (own) assert.match(own, /\s$/, 'a number is parted at a space');
		ctx.ledger.restore();
	}
});

test('a list that mixes numbered entries and plain ones, on a page and on a post: the plain ones keep their words whole and hang', () => {
	for (const make of [docsPage, blogPage]) {
		const view = pageOf([['h2', '1 One'], ['h3', 'Part'], ['h2', 'Plain'], ['h3', '2.1 Part'], ['h2', '3 Three']], make);
		const before = pageText(view.doc);
		const { ctx, list } = listed(view, { tocDepth: '2' });
		assert.deepEqual(partsOf(list), [['1 ', 'One'], [null, 'Part'], [null, 'Plain'], ['2.1 ', 'Part'], ['3 ', 'Three']]);
		for (const entry of list.querySelectorAll('li')) {
			const kids = entry.querySelector('a').children.map((kid) => kid.getAttribute('class'));
			assert.deepEqual(kids.filter((name) => name !== 'pe-toc-page'), entry.querySelector('.pe-toc-own') ? ['pe-toc-num', 'pe-toc-own', 'pe-toc-text'] : ['pe-toc-num', 'pe-toc-text'], 'the rule for an entry without a number asks for the empty number right before the words');
		}
		assert.ok(rulesFor('.pe-toc[data-pe-own-numbers] .pe-toc-num + .pe-toc-text'));
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
});

test('what two columns take is what the best way to part the list takes, with its holds, for every list of up to nine entries', () => {
	// (every way to part a list in two at a place the stylesheet leaves open; Chrome takes the lowest)
	for (let seed = 1; seed < 700; seed += 1) {
		const many = 2 + (seed % 8);
		const heights = Array.from({ length: many }, (_, at) => 14 + ((seed * (at + 3) * 7) % 5) * 12);
		const held = Array.from({ length: many }, (_, at) => at + 1 < many && ((seed * (at + 5)) % 3) === 0);
		const sum = (from, to) => heights.slice(from, to).reduce((total, height) => total + height, 0);
		const ways = Array.from({ length: many + 1 }, (_, at) => at).filter((at) => at === 0 || at === many || !held[at - 1]);
		const best = Math.min(...ways.map((at) => Math.max(sum(0, at), sum(at, many))));
		assert.equal(inTwoColumns(heights, held), best, JSON.stringify({ heights, held }));
	}
	assert.equal(inTwoColumns([], []), 0);
	assert.equal(inTwoColumns([20], [false]), 20);
});

test('the list says it is numbered by its author only where it is, and never keeps the mark for the next stay', () => {
	const view = pageOf([['h2', '1 One'], ['h2', '2 Two'], ['h2', '3 Three']]);
	const { ctx, list } = listed(view);
	assert.equal(list.hasAttribute('data-pe-own-numbers'), true);
	ctx.ledger.restore();
	assert.equal(view.doc.querySelector('[data-pe-own-numbers]') === null, true);
	assert.equal(listed(pageOf([['h2', 'One'], ['h2', 'Two'], ['h2', 'Three'], ['h2', '4 Four']])).list.hasAttribute('data-pe-own-numbers'), false);
});
