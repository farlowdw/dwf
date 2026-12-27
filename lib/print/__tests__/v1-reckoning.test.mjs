/**
 * v1-reckoning.test.mjs: what the hole repairs reckon with before they try anything (../measure/holes.js > findHoles):
 * which block is the reason for a hole, how far down its sheet that may stand, and by how many px it missed the sheet.
 *
 * HOW IT WORKS
 *   A page of t5-sheets.mjs (1000 px a sheet, 20 px a line) whose text answers for its boxes as Chrome's does: a line of
 *   20 px holds type of 16, so the ink of a text ends 2 px above the foot of its last line (leaded()). missed() makes a
 *   page on which a text of four lines runs on into a block that misses the sheet by a few px: the text is held to it, so
 *   two of its lines go over with it and the sheet is left almost half empty.
 *
 * HOW TO CHANGE IT
 *   Px, sheet and line are the made-up page's. What a real page does with the same shapes is in the lab.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { LINE, sheets } from './t5-sheets.mjs';

const { next: NEXT, opens: OPENS, solid: SOLID, whole: WHOLE_BOX } = MARKS;

/** Gives a page's texts the boxes of their type: 2 px less than their line on each side. */
function leaded(page) {
	const make = page.doc.createRange;
	page.doc.createRange = () => {
		const range = make();
		return { selectNodeContents: range.selectNodeContents, getClientRects: () => range.getClientRects().map((r) => (r.height === LINE ? { ...r, top: r.top + 2, bottom: r.bottom - 2, height: r.height - 4 } : r)) };
	};
	return page;
}

/** Ten texts with 10 px between them, one of `lines` lines held to a block, the block, text; the block misses sheet 1 by `by` px. */
function missed(by, { lines = 4, block: make = (page, height) => page.box('div', { [WHOLE_BOX]: '' }, { height, above: 10 }, 'A box kept whole.') } = {}) {
	const page = leaded(sheets());
	const lead = page.words(lines, {}, { [NEXT]: '' });
	Object.defineProperty(page.looks.get(lead), 'after', { configurable: true, enumerable: true, get: () => (lead.hasAttribute(NEXT) ? 'avoid' : undefined) });
	const block = make(page, 1000 - 500 - lines * LINE - 10 + by);
	page.write(...Array.from({ length: 10 }, () => page.words(2, { below: 10 })), lead, block, page.words(20));
	return { page, lead, block };
}

/** What was closed, in short: [sheet, how]. */
const closed = (report) => report.closed.map(({ sheet, scale, squeeze, released, parted }) => [sheet, scale ? 'smaller' : squeeze ? 'squeezed' : released ? 'released' : parted ? 'parted' : null]);

test('a block that fits stands under its text; one that misses the sheet by three px or more is found and comes back', () => {
	const fits = missed(0);
	assert.deepEqual([fits.page.where(fits.lead).last, fits.page.where(fits.block).first], [1, 1]);
	for (const by of [3, 4, 8, 20]) {
		const { page, lead, block } = missed(by);
		assert.deepEqual([page.where(lead), page.where(block).first], [{ first: 1, top: 500, last: 2, bottom: 40 }, 2], `${by} px: two lines go over with the block`);
		assert.deepEqual([closed(page.run()), page.where(lead).last, page.where(block).first], [[[1, 'squeezed']], 1, 1], `${by} px`);
	}
});

test('one that misses it by one px, or two, is found too', () => {
	// (findHoles: `empty` is told from the text's own boxes, and floorBefore() has nothing to say, since no box ends on that
	// sheet: the text goes on. In the pinned Chrome, three of 400 drawn pages: sheets left 31%, 59% and 98% empty, the last
	// with ONE line on it, over a formula, a listing and a picture that missed them by 1 px.)
	for (const by of [1, 2]) {
		const { page, lead, block } = missed(by);
		const report = page.run();
		assert.deepEqual([closed(report), report.left], [[[1, 'squeezed']], []], `${by} px`);
		assert.deepEqual([page.where(lead).last, page.where(block).first], [1, 1]);
	}
});

test('a picture that misses it by one px is drawn by so much smaller', () => {
	const { page, block } = missed(1, { block: (one, height) => one.box('figure', {}, { above: 10 }, one.picture(height)) });
	assert.deepEqual([closed(page.run()), page.where(block).first], [[[1, 'smaller']], 1]);
});

/* --------------------------------------------------------------------------------------- what hangs under a block */

/**
 * 600 px of text and a paragraph that opens with a picture of 500 px, ten lines of words under the picture (after a line
 * break). `begins`: the element the words begin with, null for plain words.
 */
function pictured(begins) {
	const page = sheets();
	const picture = page.picture(500);
	picture.setAttribute(OPENS, '');
	const words = begins ? [page.box(begins, {}, { lines: 10 }, 'The words under it.')] : ['The words under it.'];
	page.write(page.box('div', {}, { height: 600 }, 'Words.'), page.box('p', {}, begins ? {} : { tail: 10 }, picture, ...words), page.words(20));
	return { page, picture };
}

test('the words under a picture in its own paragraph do not hang under it: it comes back at the size its sheet has room for', () => {
	const { page, picture } = pictured(null);
	assert.deepEqual([closed(page.run()), page.where(picture).first], [[[1, 'smaller']], 1]);
	assert.ok(Number(picture.getAttribute('data-pe-fitted')) >= 74, picture.getAttribute('data-pe-fitted'));
});

test('nor do they where they begin with a bold word, a word of code, a link or a formula', () => {
	// (hangsUnder: "text that goes on after the block in its paragraph may break from it" is asked of a text only. An element that
	// stands in the line is no text to it and no block to neighbour(), so the paragraph is taken for a box the picture ends. In
	// the pinned Chrome the same: with plain words the picture stands on its sheet at 86%, with a bold first word the sheet stays
	// 56% empty. A page of a real site that has nine such paragraphs takes 23 sheets for 21.)
	for (const begins of ['strong', 'code', 'a', 'span']) {
		const { page, picture } = pictured(begins);
		assert.deepEqual([closed(page.run()), page.where(picture).first], [[[1, 'smaller']], 1], begins);
		assert.ok(Number(picture.getAttribute('data-pe-fitted')) >= 74, begins);
	}
});

/** Ten texts with 10 px between them and a list of two items: a box kept whole with 15 px under it, and one line held to it. The two miss the sheet by `by` px. */
function lastItems(by) {
	const page = sheets();
	const block = page.box('div', { [WHOLE_BOX]: '' }, { height: 1000 - 500 - 15 - LINE + by, below: 15 }, 'A box kept whole.');
	const last = page.box('li', {}, { height: LINE }, 'The last item.');
	page.write(...Array.from({ length: 10 }, () => page.words(2, { below: 10 })), page.box('ul', {}, {}, page.box('li', {}, { after: 'avoid' }, block), last), page.words(20));
	return { page, block, last };
}

test('the last item of a list hangs under the block that ends the item before it: the two stand on a sheet, or come back to it', () => {
	const fits = lastItems(0);
	assert.deepEqual([fits.page.where(fits.block).first, fits.page.where(fits.last).first], [1, 1]);
	const { page, block, last } = lastItems(16);
	assert.deepEqual([page.where(block).first, closed(page.run()), page.where(last).first], [2, [[1, 'squeezed']], 1]);
});

test('also where the two miss it by less than the space between them', () => {
	// (hangsUnder: the larger of the next one's margin-top and this one's margin-bottom, where spaceBelow() would have what runs out
	// of the item. In the pinned Chrome: a list whose last item but one ends in a formula, 15 px under it. For 12 px of the
	// room above the list the sheet is left 33% empty and the page has a sheet more; for a px less room it is squeezed.)
	for (const by of [1, 5, 10, 14]) {
		const { page, block, last } = lastItems(by);
		assert.deepEqual([page.where(block).first, closed(page.run()), page.where(last).first], [2, [[1, 'squeezed']], 1], `${by} px`);
	}
});

/* ----------------------------------------------------------------------- how far down its sheet the cause may stand */

/** `above` px of text, a text of `height` px that stays whole and is held to a picture, the picture, text. */
function heldBy(above, height, tall) {
	const page = sheets();
	const lead = page.box('ul', { [NEXT]: '', [SOLID]: '' }, { height }, 'Three points, tied to one another.');
	Object.defineProperty(page.looks.get(lead), 'after', { configurable: true, enumerable: true, get: () => (lead.hasAttribute(NEXT) ? 'avoid' : undefined) });
	const picture = page.picture(tall);
	page.write(page.box('div', {}, { height: above }, 'Words.'), lead, page.box('figure', {}, {}, picture), page.words(5));
	return { page, lead, picture };
}

test('a text held to a picture lets go of it, up to half a sheet of it', () => {
	const { page, lead, picture } = heldBy(470, 499, 450);
	assert.deepEqual([page.where(lead).first, page.where(picture).first], [2, 2], 'the hole: 53% of sheet 1');
	assert.deepEqual([closed(page.run()), page.where(lead).first, page.where(picture).first], [[[1, 'parted']], 1, 2]);
});

test('and over half a sheet of it', () => {
	// (findHoles: `if (lead > api.H * LEAD_MOST) break;`, as holes-rules.test.mjs has it in "a block that starts below the middle of a
	// sheet is no cause ...". What stands above the block is no reason against it where all of it came over with the block. In the
	// pinned Chrome: a list of three points with a small picture each, held to the picture under it: sheet 1 stays 59% empty.)
	for (const [above, height, tall] of [[470, 501, 450], [330, 640, 300]]) {
		const { page, lead, picture } = heldBy(above, height, tall);
		const report = page.run();
		assert.deepEqual([closed(report), page.where(lead).first, page.where(picture).first, report.left], [[[1, 'parted']], 1, 2, []], `${height} px`);
	}
});

test('a card that never breaks comes back where it misses its sheet by a few px, wherever in it the text stands that misses', () => {
	// (A real page of the cards, on A4: an answer in a box the browser never breaks (display: flex) misses its heading's sheet by 7 px; the
	// sheet stays 88% empty and is told as no-block. With the limit at .95 the sheet's spaces at 89% bring it back: 3 sheets for 4.)
	const page = sheets();
	const texts = Array.from({ length: 12 }, (_, k) => page.box('p', { [SOLID]: '' }, { height: 60, above: k ? 10 : 0 }, 'Text kept whole.'));
	const card = page.box('div', {}, { whole: true }, ...texts);
	page.write(page.box('div', {}, { height: 180 }, 'A question.'), card, page.words(20));
	assert.equal(page.where(card).first, 2);
	const report = page.run();
	assert.deepEqual([closed(report), page.where(card).first, report.left], [[[1, 'squeezed']], 1, []]);
});
