/**
 * lb2-quotation.test.mjs: a second look at a quotation whose last words announce the listing under it (../measure/keeps.js >
 * readLeadIns: it is held to the listing by data-pe-next), together with the hole repairs (../measure/holes.js). A quotation of up
 * to half a column's width is held whole by the boxes' rules, and now two boxes held whole are one piece with the heading and
 * the sentence above them. keeps.test.mjs has the tie, holes-lead.test.mjs the letting go.
 * Run with `node --test shared/lib/print/__tests__/lb2-quotation.test.mjs`.
 *
 * WHAT WAS SEEN
 *   First on a real deck of cards in the large size, printed: before the tie, the quotation stood on its sheet with its last
 *   lines over the listing; with it a sheet more and two holes, the sentence over the quotation let go and a fifth of the sheet
 *   empty under it. A piece held to what prints after it is no cause of a hole by itself, so the quotation was asked nothing. Now
 *   a box held whole that is held to the hole's block is let break like any box held whole (holes.js > hole.held, releaseHeld),
 *   its hold as it is: the browser cuts it two lines before its end, and those lines open the next sheet over the listing.
 *
 * HOW TO CHANGE IT
 *   The page lays itself out (t5-sheets.mjs), 1000 px a sheet. `over` is how many px the quotation misses its sheet by.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKS } from '../measure/marks.js';
import { sheets } from './t5-sheets.mjs';

const { next: NEXT } = MARKS;

/**
 * Text with spaces between its paragraphs, a heading, a sentence, a quotation held whole, a listing held whole, more text. `tied`:
 * the quotation has the mark. `lines`: the quotation is so many lines of words in a box with 5 px of padding (0: one piece of ink
 * `300 + over` px high, with nothing in it to cut); `sentence`: how many lines the sentence over it has; `before`: how many
 * paragraphs of three lines stand over the heading; `head`: how tall the heading is.
 */
function page({ over = 10, tied, lines = 0, sentence: said1 = 1, before = 7, head: tall = 80 }) {
	const p = sheets();
	const said = (el) => {
		el.setAttribute(NEXT, '');
		Object.defineProperty(p.looks.get(el), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(NEXT) ? 'avoid' : undefined) });
		return el;
	};
	const text = Array.from({ length: before }, () => p.words(3, { above: 20, below: 20 }));
	const head = p.box('h2', {}, { height: tall, above: 20, below: 20, after: 'avoid' }, 'A heading');
	const sentence = said(p.words(said1, { above: 20, below: 20 }));
	// (seven paragraphs and the spaces between them 540, the heading 100, the sentence 40, a space 20: the quotation starts at 700)
	const look = lines ? { lines, padTop: 5, padBottom: 5 } : { height: 300 + over };
	const quotation = p.box('blockquote', { [MARKS.whole]: '' }, { ...look, above: 20, below: 20 }, 'Words, and then the code:');
	const listing = p.listing(8, { above: 20, below: 20 });
	if (tied) said(quotation);
	p.write(...text, head, sentence, quotation, listing, p.words(20, { above: 20 }));
	const still = p.still();
	return { p, quotation, listing, sentence, still, report: p.run() };
}

const how = ({ closed, left }) => ({ closed: closed.map(({ sheet, squeeze, scale, released, parted }) => [sheet, squeeze ? 'spaces' : scale ? 'picture' : released ? 'released' : parted ? 'parted' : '?']), left: left.map(({ sheet, empty, why }) => [sheet, empty, why]) });

test('(a quotation that misses its sheet by a few px comes back where it announces nothing: the spaces give them)', () => {
	const { p, quotation, report } = page({ tied: false });
	assert.deepEqual(how(report), { closed: [[1, 'spaces']], left: [] });
	assert.equal(p.where(quotation).first, 1);
});

test('a quotation of words whose last words announce the listing under it is cut two lines before its end: the hole is closed and the hold stands', () => {
	// 15 lines and its padding, 310 px, in 300 px of room: 13 lines stay, two go over with the listing they announce
	const { p, quotation, listing, report } = page({ tied: true, lines: 15 });
	assert.deepEqual(how(report), { closed: [[1, 'released']], left: [] });
	assert.equal(report.closed[0].held, true, 'told as the box held to the block, not the block');
	assert.deepEqual([p.where(quotation).first, p.where(quotation).last, p.where(listing).first], [1, 2, 2]);
	assert.equal(quotation.hasAttribute(NEXT), true);
	assert.equal(quotation.hasAttribute(MARKS.whole), false);
	assert.deepEqual(p.step().tried.map(({ how: what, stays }) => [what, stays]), [['release-held', true]], 'one try, and it is the first thing tried');
	assert.ok(p.feet()[0] <= 0.05, `the sheet is full: ${p.feet()[0]}`);
});

test('the quotation is cut before the sentence over it lets go of it', () => {
	// (Three lines under a heading may end a sheet, and here they did: the sentence let go of the quotation, and 12% of the sheet
	// stayed empty under it, the quotation and its listing overleaf. Cut, the quotation fills the sheet to 2%.)
	const { p, quotation, sentence, report } = page({ tied: true, lines: 15, sentence: 3, before: 9 });
	assert.deepEqual(how(report), { closed: [[1, 'released']], left: [] });
	assert.equal(sentence.hasAttribute(NEXT), true, 'the sentence still announces its quotation');
	assert.equal(sentence.hasAttribute(MARKS.parted), false);
	assert.equal(p.where(quotation).first, 1);
	assert.ok(p.feet()[0] <= 0.05, `the sheet is full: ${p.feet()[0]}`);
});

test('a quotation with nothing in it to cut is whole again, and the page as it was', () => {
	// (one piece of ink: let break, its box would open on the hole's sheet with nothing in it. The sentence over it is one line
	// under a heading and may not end the sheet either: the hole is left, and told.)
	const { p, quotation, still, report } = page({ tied: true });
	assert.deepEqual(how(report), { closed: [], left: [[1, 0.46, 'cannot-shrink']] });
	assert.deepEqual(p.step().tried.map(({ how: what, stays }) => [what, stays]), [['release-held', false]]);
	assert.equal(quotation.hasAttribute(MARKS.whole), true);
	assert.equal(p.still(), still);
});

test('where the room takes no first piece of the quotation worth having, it is not asked, and the sentence over it lets go as before', () => {
	// (nine paragraphs, 300 px of room; a heading of 100 px and a sentence of three lines: the quotation would start 80 px above
	// the foot, room for three of its lines. The sentence ends the sheet, and the quotation opens the next one whole, over its listing.)
	const { p, quotation, sentence, report } = page({ tied: true, lines: 15, sentence: 3, before: 9, head: 100 });
	assert.deepEqual(how(report), { closed: [[1, 'parted']], left: [] });
	assert.deepEqual(p.step().tried.map(({ how: what, stays }) => [what, stays]), [['release-lead', true]]);
	assert.equal(quotation.hasAttribute(MARKS.whole), true);
	assert.equal(sentence.hasAttribute(MARKS.parted), true);
	assert.deepEqual([p.where(quotation).first, p.where(quotation).last], [2, 2]);
});
