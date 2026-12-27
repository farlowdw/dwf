/**
 * v1-size.test.mjs: the size a hole's repair gives a picture (../measure/holes.js > fitPicture), once other repairs of the
 * same settle have moved what stands around it, and the size it has again then (growBack). holes.test.mjs and
 * holes-rules.test.mjs have how small a picture may get.
 *
 * HOW IT WORKS
 *   Pages of t5-sheets.mjs (1000 px a sheet), asked twice as a settle asks. The holes are closed first, in the page's order,
 *   and the short feet after them; a short foot closed on sheet 1 moves up everything a hole's repair was reckoned with.
 *
 * HOW TO CHANGE IT
 *   FITTED is holes.js's mark on a picture drawn smaller: its share of its own size, in percent.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sheets } from './t5-sheets.mjs';

const FITTED = 'data-pe-fitted';

/** A block of text exactly `height` px tall. */
const ink = (page, height) => page.box('div', {}, { height }, 'Words.');

/** The share of its own size a picture is drawn at. */
const share = (picture) => Number(picture.getAttribute(FITTED) || 100) / 100;

/** The two askings of a settle: what each closed, as [sheet, share or how]. */
function settled(page) {
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	return [page.run(gaveUp, spent), page.run(gaveUp, spent)].map((report) => report.closed.map((one) => [one.sheet, one.scale || 'otherwise']));
}

test('a picture that a hole made smaller stays so where it needs it: the second asking changes nothing', () => {
	const page = sheets();
	const picture = page.picture(600);
	page.write(ink(page, 480), page.box('figure', {}, {}, picture), page.words(20));
	assert.deepEqual(settled(page), [[[1, 0.85]], []]);
	assert.equal(share(picture), 0.85);
});

test('a picture that a hole made smaller has its own size again where a repair before it has made room for that', () => {
	// Sheet 1 ends 17% empty: a picture of 180 px misses it by 10 px. Sheet 2 holds that picture, 300 px of text and, for the
	// hole of 52% under them, the second picture at 85%. Then the short foot has its turn: the first picture comes back to sheet
	// 1 at 90%, and on sheet 2 stand 300 px of text and the second picture, which needs 600 px and finds 700.
	const page = sheets();
	const picture = page.picture(600);
	page.write(ink(page, 830), page.box('figure', {}, {}, page.picture(180)), ink(page, 300), page.box('figure', {}, {}, picture), page.words(20));
	const closed = settled(page);
	assert.deepEqual([closed, page.where(picture).first, page.where(picture).top], [[[[2, 0.85], [1, 0.9]], []], 2, 300]);
	assert.equal(share(picture), 1);
});

test('a smaller picture is not drawn smaller than a larger one in the same place', () => {
	const drawn = [700, 750].map((height) => {
		const page = sheets();
		const picture = page.picture(height);
		page.write(ink(page, 830), page.box('figure', {}, {}, page.picture(180)), ink(page, 300), page.box('figure', {}, {}, picture), page.words(20));
		settled(page);
		const { first, top, bottom } = page.where(picture);
		assert.deepEqual([first, top], [2, 300]);
		return bottom - top;
	});
	assert.ok(drawn[0] >= 685 && drawn[1] >= 685, JSON.stringify(drawn));
});
