/**
 * b3c-films.test.mjs: a second reading of the box that holds a film's card (../forms/frame.js, standInCard, and the
 * stylesheet's rules for [data-pe-cards]): in a list, in a list within a list, in a cell, in the text itself. The box
 * that is marked is the one the card stands in, once however many films it holds; what kind of box it was, it stays;
 * and nothing of it is left when the edition is taken off. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of box the stylesheet treats for itself (as it does an item and a cell) is one more line in KINDS.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import video from '../forms/video.js';
import { runApply } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, listsOf } from './formsPage.mjs';
import { rulesOf, said, weight } from './printCss.mjs';

const film = (doc, n) => h(doc, 'iframe', { src: `https://www.youtube.com/embed/madeup0000${n}`, title: `Made-up film ${n}` });

/** What a box that holds a card is displayed as on paper; any other is a block. */
const KINDS = { li: 'list-item', td: 'table-cell', th: 'table-cell' };

/** What the stylesheet makes of a marked box of this tag: the heaviest of the rules that name it, or name none. */
function displayOf(tag) {
	const rules = rulesOf('_paper-forms.scss').filter((rule) => said(rule, 'display') && new RegExp(`\\s(?:${tag})?\\[data-pe-cards\\]$`).test(rule.selector));
	return said(rules.sort((a, b) => weight(a.selector) - weight(b.selector)).at(-1), 'display').value;
}

test('the box a card stands in is marked once, stays what it was, and is given back', () => {
	const boxes = {};
	const view = formsView({
		build: (doc) => {
			boxes.two = h(doc, 'li', {}, 'Made-up words.', film(doc, 1), film(doc, 2));
			boxes.alone = h(doc, 'li', {}, film(doc, 3));
			boxes.paragraph = h(doc, 'p', {}, 'Made-up words ', film(doc, 4), ' around it.');
			boxes.inner = h(doc, 'li', {}, 'Inner words.', film(doc, 5));
			boxes.outer = h(doc, 'li', {}, 'Outer words.', h(doc, 'ul', {}, boxes.inner));
			boxes.cell = h(doc, 'td', {}, film(doc, 6));
			boxes.row = h(doc, 'tr', {}, h(doc, 'td', {}, 'Made-up words.'), boxes.cell);
			return [h(doc, 'ol', {}, boxes.two, boxes.alone, h(doc, 'li', {}, boxes.paragraph), boxes.outer), h(doc, 'table', {}, h(doc, 'tbody', {}, boxes.row)), film(doc, 7)];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor({ video: 'poster' });
	runApply(ctx, listsOf(video));
	assert.equal(view.text.querySelectorAll('.pe-video').length, 7);
	const marked = view.text.querySelectorAll('[data-pe-cards]');
	assert.deepEqual(marked.map((box) => Object.keys(boxes).find((name) => boxes[name] === box) || box.localName), ['two', 'alone', 'paragraph', 'inner', 'cell'], 'neither the text itself, nor what is around the box');
	assert.equal(boxes.alone.querySelectorAll('.pe-video').length, 1, 'an item that is only a film stays in its list');
	for (const box of marked) assert.equal(displayOf(box.localName), KINDS[box.localName] || 'block', box.localName);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
