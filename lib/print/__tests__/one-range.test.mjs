/**
 * one-range.test.mjs: the pieces that read words by a Range (../measure/paginate.js, breaks.js, keeps.js) share one
 * for the length of an enter (paginate.js > rangeOf). A document's Ranges are live until the browser collects
 * them, and each makes every node put in or taken out dearer: a count that made one for every question left some
 * 5000 behind on a page of 524 cards, and what came after it (the page given back, the next enter) took half as
 * long again. Held here: how many Ranges a measure, the settle's reads and the marks of running text ask the
 * document for, that a second enter has its own, and that one Range for all answers each question rightly.
 * Run with `node --test shared/lib/print/__tests__/one-range.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new reader of words in one of these pieces takes rangeOf(ctx) and gets a case here, on a page with several
 *   of what it reads. (The tables' columns, ../fit/columns.js, have theirs in columns.test.mjs, whose page sets type.)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { planBreaks, readBreaks, roomBefore } from '../measure/breaks.js';
import { readSolid } from '../measure/keeps.js';
import { measure, relayBroken } from '../measure/paginate.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { walkStage } from './t4-walkStage.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

/** Counts the Ranges a document is asked for from now on: gives the way to read the number. */
function ranges(doc) {
	const { createRange } = doc;
	let made = 0;
	doc.createRange = () => {
		made += 1;
		return createRange.call(doc);
	};
	return () => made;
}

/** Puts a block of one text into a page's text, both where `rects` say. */
function put(view, tag, words, ...rects) {
	const el = place(h(view.doc, tag, {}, words), ...rects);
	place(el.firstChild, ...rects);
	view.text.appendChild(el);
	return el;
}

/** An empty page laid out by hand, on which the count of Ranges has begun. */
function emptyPage() {
	const view = laidView();
	view.text.textContent = '';
	const ctx = view.contextFor({ breaks: 'flow' });
	return { view, ctx, made: ranges(view.doc), api: sheetsApi({ sheets: 3 }) };
}

test('the sheets of forty headings, asked in three measures, take one Range', () => {
	const stage = walkStage();
	const { doc, text, ctx } = stage;
	const at = (sheet) => [{ left: (sheet - 1) * 759, right: (sheet - 1) * 759 + 300, top: 0, bottom: 20, width: 300, height: 20 }];
	const heads = Array.from({ length: 40 }, (_, k) => {
		const head = text.appendChild(h(doc, 'h2', {}, `Part ${k + 1}`));
		head.getClientRects = () => at(1 + (k % 3));
		return head;
	});
	doc.createRange = () => {
		let node = null;
		return { setStart: (one) => { node = one; }, setEnd() {}, selectNodeContents: (one) => { node = one; }, getClientRects: () => node.parentElement.getClientRects() };
	};
	const made = ranges(doc);
	for (let round = 0; round < 3; round += 1) {
		const { answer } = measure(ctx, { read: (api) => heads.map((head) => api.textSheetOf(head)) });
		assert.deepEqual(answer, heads.map((_, k) => 1 + (k % 3)));
	}
	assert.equal(made(), 1);
});

test('the look back over the texts before a picture that changed takes one Range (paginate.js > relayBroken)', () => {
	const { view, ctx, made, api } = emptyPage();
	const { doc, text } = view;
	// Thirty texts of a paragraph, the first of which runs over the edge between sheets 1 and 2; then the picture.
	const para = place(h(doc, 'p', {}, ...Array.from({ length: 30 }, (_, k) => `word ${k} `)), on(0, 700, SHEET), on(1, 0, 300));
	para.childNodes.forEach((node, k) => place(node, ...(k ? [on(1, 0, 20)] : [on(0, 700, 720), on(1, 0, 20)])));
	const picture = place(h(doc, 'img', { src: 'a.png' }), on(1, 40, 300));
	text.appendChild(para);
	para.appendChild(picture);
	const none = new Set();
	assert.equal(relayBroken(ctx, api, { boxes: new Set([picture]), texts: none, after: none, alone: none }), 1);
	assert.equal(para.hasAttribute('style'), false, 'the paragraph was marked for layout and left as it was');
	assert.equal(made(), 1);
});

test('all that a round reads takes one Range: headings and what they hold, cut rules, rules at a sheet\'s edge and the words that stand bare beside them', () => {
	const { view, ctx, made, api } = emptyPage();
	const { doc, text } = view;
	// Six headings with a text each; the third stands alone at the foot of sheet 1.
	const heads = Array.from({ length: 6 }, (_, k) => {
		const sheet = k < 3 ? 0 : 1;
		const top = k < 3 ? 100 + k * 300 : (k - 3) * 200 + 100;
		const head = put(view, 'h3', `Part ${k + 1}`, on(sheet, top, top + 30));
		put(view, 'p', 'Words of that part.', k === 2 ? on(1, 0, 40) : on(sheet, top + 40, top + 80));
		return head;
	});
	// A quote broken with blank paper under its last line on sheet 2, a rule after words that stand bare, bare words after it.
	const quote = place(h(doc, 'blockquote', {}, h(doc, 'p', {}, 'Said here.'), h(doc, 'p', {}, 'And there.')), on(1, 700, SHEET), on(2, 0, 40));
	[on(1, 700, 740), on(2, 0, 40)].forEach((rect, k) => place(place(quote.children[k], rect).firstChild, rect));
	view.css(quote, { borderLeftStyle: 'solid', borderLeftWidth: '2px' });
	text.appendChild(quote);
	const rule = place(h(doc, 'hr'), on(1, 850, 851));
	text.appendChild(place(doc.createTextNode('Bare words before.'), on(1, 800, 820)));
	text.appendChild(rule);
	text.appendChild(place(doc.createTextNode('Bare words after.'), on(2, 60, 80)));
	const plan = planBreaks(ctx);
	for (let round = 0; round < 3; round += 1) {
		const seen = readBreaks(ctx, plan, api, false);
		assert.deepEqual(seen.alone.map((one) => [one.h, one.room]), [[heads[2], SHEET - 730]]);
		assert.deepEqual(seen.cuts.map((one) => one.box), [quote]);
		assert.deepEqual([...seen.edges], [[rule, 'foot']]);
	}
	assert.equal(made(), 1);
	// (the last sheet's question, asked of the same enter, takes no other)
	const end = put(view, 'p', 'The end.', on(2, 100, 120));
	assert.equal(roomBefore(ctx, api, end, 0), SHEET - 851, 'under the rule');
	assert.equal(made(), 1);
});

test('a rule that opens its sheet under words that stand bare on the sheet before', () => {
	const { view, ctx, api } = emptyPage();
	const { doc, text } = view;
	text.appendChild(place(doc.createTextNode('Bare words before.'), on(0, 800, 820)));
	const rule = place(h(doc, 'hr'), on(1, 0, 1));
	text.appendChild(rule);
	text.appendChild(place(doc.createTextNode('Bare words after.'), on(1, 20, 40)));
	assert.deepEqual([...readBreaks(ctx, planBreaks(ctx), api, false).edges], [[rule, 'head']]);
});

test('the marks of running text take one Range for all lines before a listing, and the next enter one of its own', () => {
	const view = fakeView();
	const { doc, text, win } = view;
	const LINE = 20;
	text.textContent = '';
	win.getComputedStyle = (el) => ({ display: el.localName === 'p' || el.localName === 'pre' ? 'block' : 'inline', lineHeight: `${LINE}px`, backgroundColor: 'rgba(0, 0, 0, 0)' });
	const block = (el, height) => {
		const box = { left: 0, right: 600, width: 600, top: 0, bottom: height, height };
		return Object.assign(text.appendChild(el), { offsetHeight: height, getClientRects: () => [box], getBoundingClientRect: () => box });
	};
	const line = (at) => ({ left: 0, right: 600, width: 600, top: at * LINE, bottom: (at + 1) * LINE, height: LINE });
	// (every second one is a single line, made as high as two by something in it)
	const paras = Array.from({ length: 12 }, (_, k) => {
		const para = block(h(doc, 'p', {}, 'Words before a listing.'), 2 * LINE);
		para.firstChild.boxes = k % 2 ? [line(0)] : [line(0), line(1)];
		block(h(doc, 'pre', {}, 'x = 1'), 200);
		return para;
	});
	doc.createRange = () => {
		let node = null;
		return { selectNodeContents: (one) => { node = one; }, getClientRects: () => node.boxes };
	};
	const made = ranges(doc);
	const led = () => paras.map((para, k) => (found.next.has(para) ? k : -1)).filter((k) => k >= 0);
	let found = readSolid(view.contextFor(), 600, 1.3);
	assert.deepEqual([led(), made()], [[1, 3, 5, 7, 9, 11], 1]);
	found = readSolid(view.contextFor(), 600, 1.3);
	assert.deepEqual([led(), made()], [[1, 3, 5, 7, 9, 11], 2]);
});
