/**
 * lb2-one-range.test.mjs: a second look at the one Range that all readers of words share for the length of an enter
 * (../measure/paginate.js > rangeOf). What could go wrong with it is a reader that sets it to its words, asks another reader
 * something, and then reads: it would get the boxes of the other one's words. So the Range here is one that tells: every
 * question must be read before the next one is asked, once. one-range.test.mjs counts how many a page makes.
 * Run with `node --test shared/lib/print/__tests__/lb2-one-range.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new reader of words gets a place on fullPage(), where all of them have something to read, and a line in ask().
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { planBreaks, readBreaks, roomBefore } from '../measure/breaks.js';
import { readSolid } from '../measure/keeps.js';
import { relayBroken } from '../measure/paginate.js';
import { h } from './fakeDom.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

/** A page of three sheets with something for every reader: headings, one alone at a foot, a cut quotation, rules, bare words, pictures in words. */
function fullPage() {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	Object.defineProperty(Object.getPrototypeOf(doc.body), 'lastChild', { configurable: true, get() { return this.childNodes[this.childNodes.length - 1] || null; } });
	const words = (says, ...rects) => place(doc.createTextNode(says), ...rects);
	const el = (tag, rects, ...kids) => {
		const made = place(h(doc, tag, {}, ...kids), ...rects);
		made.offsetHeight = rects.reduce((sum, r) => sum + r.bottom - r.top, 0);
		return made;
	};
	const one = (tag, says, ...rects) => el(tag, rects, words(says, ...rects));
	const quote = el('blockquote', [on(0, 700, SHEET), on(1, 0, 60)], one('p', 'Said here.', on(0, 700, 740)), one('p', 'And there.', on(1, 0, 60)));
	view.css(quote, { borderLeftStyle: 'solid', borderLeftWidth: '2px' });
	const picture = el('img', [on(1, 300, 500)]);
	const above = words('Words over a picture:', on(1, 250, 270));
	const para = el('p', [on(1, 250, 560)], above, el('br', [on(1, 250, 270, { left: 160, width: 0 })]), picture, words('And under it.', on(1, 520, 540)));
	const broken = el('p', [on(1, 860, SHEET), on(2, 0, 40)], words('A last text that runs on.', on(1, 860, SHEET), on(2, 0, 40)));
	const drawing = el('img', [on(2, 40, 240)]);
	const all = [
		one('h2', 'Part one', on(0, 40, 80)), one('p', 'A line under it.', on(0, 90, 110)), quote,
		words('Bare words.', on(1, 80, 100)), el('hr', [on(1, 110, 111)]), para,
		one('h3', 'Alone', on(1, 800, 830)), broken, drawing, words('Bare words at the end.', on(2, 260, 280)),
	];
	for (const node of all) text.appendChild(node);
	const ctx = view.contextFor({ breaks: 'flow' });
	return { view, ctx, api: sheetsApi({ sheets: 3 }), picture, drawing, end: text.childNodes[text.childNodes.length - 1] };
}

/** Everything the measuring pieces ask of words on that page, in one enter. */
function ask({ ctx, api, picture, drawing, end }) {
	const says = [];
	const name = (el) => (el ? `${el.localName || 'text'}` : 'none');
	for (let round = 0; round < 2; round += 1) {
		const seen = readBreaks(ctx, planBreaks(ctx), api, false);
		says.push(seen.alone.map((x) => [name(x.h), Math.round(x.room)]), seen.cuts.map((x) => name(x.box)), Array.from(seen.edges, ([el, at]) => [name(el), at]));
		const found = readSolid(ctx, 600, 1.3);
		says.push(Array.from(found.next, ([el, why]) => [name(el), why]), Array.from(found.opens, ([el, how]) => [name(el), how]), found.solid.size, found.held.size);
		says.push(relayBroken(ctx, api, { boxes: new Set([drawing, picture]), texts: new Set(), after: new Set(), alone: new Set([picture.parentElement]) }));
		says.push(roomBefore(ctx, api, end, 0));
	}
	return says;
}

test('every question put to the shared Range is read before the next one is put', () => {
	const at = fullPage();
	const { doc } = at.view;
	const { createRange } = doc;
	const wrong = [];
	const asked = { made: 0, questions: 0 };
	doc.createRange = () => {
		const range = createRange.call(doc);
		asked.made += 1;
		let open = null; // what it is set to and nobody has read yet
		const say = (node) => (node.nodeType === 3 ? node.nodeValue : node.localName);
		const put = (node) => {
			if (open) wrong.push(`"${say(open)}" was not read before "${say(node)}" was asked`);
			open = node;
			asked.questions += 1;
		};
		return {
			selectNodeContents(node) { put(node); range.selectNodeContents(node); },
			setStart(node, i) { put(node); range.setStart(node, i); },
			setEnd(node, i) { range.setEnd(node, i); },
			getClientRects() {
				if (!open) wrong.push('read twice, or read before it was set');
				open = null;
				return range.getClientRects();
			},
		};
	};
	ask(at);
	assert.deepEqual(wrong, []);
	assert.equal(asked.made, 1);
	assert.ok(asked.questions > 20, `the page asks enough to tell (${asked.questions})`);
});
