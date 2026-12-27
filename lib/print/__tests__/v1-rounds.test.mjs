/**
 * v1-rounds.test.mjs: the rounds of the hole repairs (../measure/holes.js > closeHoles): how many layouts a page with
 * many holes costs, which block has another turn and which has none, and what a hole that is left is told as.
 * And what the repair of a short foot may cost further down. holes.test.mjs has how often the page is looked at,
 * holes-rules.test.mjs the tries one hole may cost.
 *
 * HOW IT WORKS
 *   Pages of t5-sheets.mjs: 1000 px a sheet. moved() is one part of such a page, on a new sheet: text of 600 px and a
 *   block that does not fit under it, which leaves a hole of 40%. page.calls is every layout asked for, by its reason
 *   ('holes': a look at the whole page, 'fit': a try).
 *
 * HOW TO CHANGE IT
 *   40 is holes.js's HOLE_ROUNDS; 28 the tries of a light page (triesFor) and 14 those of its short feet (feetFor): written
 *   here as numbers, since a
 *   change of either changes what these pages show.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { sheets } from './t5-sheets.mjs';

const { next: NEXT, solid: SOLID, lead: LABEL } = MARKS;

/** A block of text exactly `height` px tall. */
const ink = (page, height, look = {}) => page.box('div', {}, { height, ...look }, 'Words.');

/** Text that stays whole, so many px tall: a block that can neither be drawn smaller nor let break. */
const solid = (page, height, look = {}) => page.box('div', { [SOLID]: '' }, { height, ...look }, 'Text kept whole.');

/** A part on a new sheet: 600 px of text and a block that does not fit under it. */
const moved = (page, block) => [ink(page, 600, { before: 'page' }), block];

/** `count` texts of 100 px, 20 px under each: spaces a squeeze can take from. */
const texts = (page, count, look = {}) => Array.from({ length: count }, (_, k) => ink(page, 100, { below: 20, ...(k ? {} : look) }));

/** Puts parts at the end of a page's text: blocks, lists of blocks, lists of parts. */
const write = (page, ...parts) => page.write(...parts.flat(3));

/** One asking of a settle: its report, the tries in its log, and the layouts it asked for. */
function asking(page, gaveUp = new Map(), spent = { tries: 0 }) {
	const report = page.run(gaveUp, spent);
	const looks = page.calls.filter((why) => why === 'holes').length;
	return { report, tried: page.step().tried, looks, fits: page.calls.length - looks };
}

/** What a report left, in short: [sheet, why]; without the feet no block is the reason for (the sheets of `moved` that end a part). */
const left = (report) => report.left.filter((one) => one.why !== 'no-block').map((one) => [one.sheet, one.why]);

/* ------------------------------------------------------------------------------------- what the rounds cost */

test('a hole that closes at the first try costs a layout and a look; ones nothing can be done about cost nothing', () => {
	for (const [closable, hopeless] of [[1, 0], [6, 0], [20, 0], [0, 12], [6, 12]]) {
		const page = sheets();
		write(page, Array.from({ length: hopeless }, () => moved(page, solid(page, 700))), Array.from({ length: closable }, () => moved(page, page.box('figure', {}, {}, page.picture(420)))), page.words(5, { before: 'page' }));
		const { report, looks, fits } = asking(page);
		assert.deepEqual([report.closed.length, left(report).length, fits, looks], [closable, hopeless, closable, closable + 1], `${closable} and ${hopeless}`);
	}
});

test('the second asking costs one look and no try where nothing has changed, whatever was left', () => {
	const page = sheets();
	write(page, Array.from({ length: 5 }, () => moved(page, solid(page, 700))), moved(page, page.box('figure', {}, {}, page.picture(420))), page.words(5, { before: 'page' }));
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	asking(page, gaveUp, spent);
	const { report, looks, fits } = asking(page, gaveUp, spent);
	assert.deepEqual([report.closed, left(report).length, looks, fits], [[], 5, 1, 0]);
});

test('the turns are not used up by holes nothing can be done about: one behind forty of them is closed', () => {
	// (closeHoles: `turns` and the loop count a hole that is only looked at. The second asking starts with a new Map, meets the
	// same forty again, and comes no further. The sites checked have at most eight such holes on a page.)
	const page = sheets();
	const picture = page.picture(420);
	write(page, Array.from({ length: 41 }, () => moved(page, solid(page, 700))), moved(page, page.box('figure', {}, {}, picture)), page.words(5, { before: 'page' }));
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	const [first, second] = [asking(page, gaveUp, spent), asking(page, gaveUp, spent)];
	assert.deepEqual([first.fits + second.fits, picture.hasAttribute('data-pe-fitted')], [1, true]);
});

/* ------------------------------------------------------------------------------------- who has another turn */

test('a block that was refused has no second try where only the number of its sheet has changed', () => {
	// (Its layouts and its share of the page's tries are spent twice. On the lab's public page /docs/backtracking/, on A4, a squeeze
	// of 0.78 is tried and refused on sheet 31 and again on sheet 30, and a listing let break on sheet 33 and again on 32.)
	const page = sheets();
	// a part whose text and box miss one sheet by 10 px, over a foot 18% empty: closed by a squeeze, last of all since it is a short foot
	const near = [texts(page, 7), solid(page, 170)];
	// a part with a hole of 30%, whose block misses by 10 px too; its text grows by 30 px in every try, so nothing brings it back
	const grows = texts(page, 6, { before: 'page' });
	const block = solid(page, 290);
	write(page, near, grows, block, page.words(5, { before: 'page' }));
	page.before = (why) => { page.looks.get(grows[0]).height = why === 'fit' ? 130 : 100; };
	assert.equal(page.where(block).first, 4);
	const { report, tried } = asking(page);
	assert.deepEqual([page.where(block).first, report.closed.map((one) => one.near)], [3, [true]], 'the short foot is closed, and the page has a sheet less');
	assert.deepEqual(tried.filter((one) => !one.stays).map((one) => [one.sheet, one.share, one.short]), [[3, 0.87, 10], [3, 0.75, 10]], 'its two shares, once each');
});

test('a block that is held to another hole than the one its repair closed has its turn there', () => {
	// (closeHoles, its comment: "The short foot a block's own repair left is not its turn again. Another hole it is now the reason
	// for is". A label stands alone on sheet 2, the picture under it on sheet 3: at 98% it stands under the label, and at 69% both
	// stand on sheet 1, which is 73% empty. That was left to the second asking of a settle, the hole told as 'not-tried'; three
	// steps in a row were one too many, and in the pinned Chrome a drawn page kept a sheet 43% empty.)
	// A picture may be drawn at 69% for so large a hole where its own detail lets it (holes.js > leastOf, legibleAt): one of 700 px
	// of its own across does, the fake's usual one of 1200 does not and is told so.
	for (const [natural, leaves] of [[700, []], [1200, [[1, 'too-small']]]]) {
		const page = sheets();
		const label = page.box('p', { [LABEL]: '' }, { height: 60, after: 'avoid' }, 'Example.');
		const picture = page.picture(950, {}, { natural });
		write(page, ink(page, 270), label, page.box('figure', {}, {}, picture), page.words(20));
		const [gaveUp, spent] = [new Map(), { tries: 0 }];
		const first = asking(page, gaveUp, spent);
		const second = asking(page, gaveUp, spent);
		assert.deepEqual([left(first.report), second.report.closed.length], [leaves, 0], `${natural}: the first asking leaves nothing that the second closes`);
		assert.deepEqual([page.where(label).first, picture.getAttribute('data-pe-fitted')], leaves.length ? [2, '98'] : [1, '69'], String(natural));
	}
});

test('a hole is told as not-tried only where the rounds ended before its turn', () => {
	const page = sheets();
	write(page, ink(page, 270), page.box('p', { [LABEL]: '' }, { height: 60, after: 'avoid' }, 'Example.'), page.box('figure', {}, {}, page.picture(950)), page.words(20));
	const { report, looks } = asking(page);
	assert.ok(looks < 40);
	assert.ok(!left(report).some(([, why]) => why === 'not-tried'), JSON.stringify(left(report)));
});

test('a text that lets go, or is refused, is not asked twice: however many holes the page has', () => {
	const page = sheets();
	const parts = Array.from({ length: 8 }, () => {
		const lead = page.box('p', { [NEXT]: '' }, { height: 60 }, 'The drawing shows it:');
		Object.defineProperty(page.looks.get(lead), 'after', { configurable: true, enumerable: true, get: () => (lead.hasAttribute(NEXT) ? 'avoid' : undefined) });
		return [ink(page, 740, { before: 'page' }), lead, solid(page, 850), page.words(4)];
	});
	write(page, parts, page.words(5, { before: 'page' }));
	const { report, tried } = asking(page);
	assert.deepEqual([report.closed.length, report.closed.every((one) => one.parted), tried.length, left(report)], [8, true, 8, []]);
});

/* ------------------------------------------------------------------------------ what a short foot's repair costs */

/** Sheet 1 ends 18% empty before a text that misses it by 10 px, sheet 2 19% empty before `block`; then text. One asking, and the page. */
function twoFeet(make) {
	const page = sheets();
	const block = make(page);
	write(page, texts(page, 7), solid(page, 170), ink(page, 640), block, page.words(5));
	const before = page.where(block).first;
	return { page, block, before, ...asking(page) };
}

test('a short foot is not closed for a hole on the next sheet that nothing closes', () => {
	// (closeHoles: tryAt() asks staysWith() and nothing else. What moves up takes the empty space along to the next block that does
	// not break. Taking every such repair back is no cure: tried in a copy it cost the public site three sheets and a hole.)
	const { report, before } = twoFeet((page) => solid(page, 500));
	assert.deepEqual([before, report.before], [3, 0], 'no hole before the repairs');
	assert.deepEqual(report.left.map((one) => [one.sheet, one.empty, one.why]), [], 'and none after them');
});

test('where the hole it opens can be closed, it is, and the page has a sheet less', () => {
	const { page, block, report, before } = twoFeet((made) => made.box('figure', {}, {}, made.picture(420)));
	assert.deepEqual([before, page.where(block).first, report.before], [3, 2, 0]);
	assert.deepEqual([report.closed.map((one) => [one.sheet, one.near ? 'short foot' : 'hole', one.squeeze ? 'spaces' : 'picture']), report.left], [[[1, 'short foot', 'spaces'], [2, 'hole', 'picture']], []]);
});

/**
 * Sheet 1 ends 18% empty before a text that misses it by 10 px, sheet 2 a quarter empty before a block. Once that text is
 * back on sheet 1 the block misses sheet 2 by 10 px too: a hole of 42% that a squeeze closes. A settle with `most` tries: two askings.
 */
function lastTry(most) {
	const page = sheets();
	const block = solid(page, 410);
	write(page, texts(page, 7), solid(page, 170), texts(page, 5), block);
	assert.equal(page.where(block).first, 3);
	const [gaveUp, spent] = [new Map(), { tries: 0, most }];
	const told = [asking(page, gaveUp, spent), asking(page, gaveUp, spent)].map(({ report }) => ({ before: report.before, closed: report.closed.length, left: report.left.map((one) => [one.sheet, one.empty, one.why]) }));
	return { told, sheets: page.count() };
}

test('with a try left for it, the hole a short foot\'s repair opens is closed, and the page has a sheet less', () => {
	assert.deepEqual(lastTry(2), { told: [{ before: 0, closed: 2, left: [] }, { before: 0, closed: 0, left: [] }], sheets: 2 });
});

test('the hole that a short foot\'s repair opens with the last try of a settle does not stay: no try is left for it, and the foot is as it was', () => {
	// (Found with one number for holes and feet, and a foot's repair kept whatever it opened: the hole of 42% stayed, told as
	// 'no-tries' by the first asking and as 'cannot-shrink' by the second. Now a foot's repair stands on trial while the hole it
	// opened has its turns (closeHoles > settleTrial), and with no try left for that hole it is taken back: the page keeps its two
	// feet and has no hole to tell. What a hole says that no try was left for, at both askings: holes-run.test.mjs.)
	const { told, sheets: count } = lastTry(1);
	assert.deepEqual([told.map((one) => [one.closed, one.left]), count], [[[0, []], [0, []]], 3]);
});
