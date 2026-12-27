/**
 * holes-part-ends.test.mjs: a try against holes that closes one, and what it leaves at the end of an earlier
 * part (../measure/lastsheet.js > fewerHoles, NO NEW BARE END).
 *
 * WHAT IS HELD HERE
 *   A page whose sections each open a sheet ends more than once. Smaller spaces that close a hole move every
 *   end, and can leave a section's last sheet with a line or two on it. On the page's own last sheet such an end
 *   is let pass: that sheet is asked about next, and a picture or the list may bring the lines back
 *   (lastsheet-settle.test.mjs has that page). An earlier part's end is asked about by nobody after the tries:
 *   the spaces alone bring it back, and they have given. So a hole closed for a new bare end of an earlier part
 *   is no better page, and the page stands as it was.
 *
 * THE PAGES
 *   drawnPage(seed, { parts: true }) of lastPages.mjs: pages drawn by lot, the same at every run. The two seeds
 *   were found by a search of 4,411 such pages for a section that came to end on a line or two (21 did).
 *
 * HOW TO CHANGE IT
 *   A page that draws its blocks otherwise (lastPages.mjs > drawnPage) gives these seeds other pages: the search
 *   is settle() of ../measure/settle.js over the seeds, for a page whose `spaces` step kept a factor and whose
 *   ends (endsOf, t3-paper.mjs) then hold 5% of a sheet or less where they had held more than 8%.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { drawnPage, settled, without } from './lastPages.mjs';
import { endsOf } from './t3-paper.mjs';

/** The ends of a page as it lies: [sheet, share of it that is filled, to three places]. */
const ends = (p) => endsOf(p).map(({ sheet, share }) => [sheet, Math.round(share * 1000) / 1000]);

/** The page of a seed as it lies without the tries, and as the whole settle leaves it. */
function both(seed) {
	const plain = drawnPage(seed, { parts: true });
	const stood = without(plain);
	const p = drawnPage(seed, { parts: true });
	const now = settled(p);
	return { plain, stood, p, now };
}

test('a hole closed at 85% that leaves an earlier section ending on a line is no better page: the page stands as it was, and the try tells its bare end', () => {
	const { plain, stood, p, now } = both(1881);
	assert.deepEqual([stood.result.sheets, stood.result.holes.left.length, ends(plain)], [5, 1, [[3, 0.448]]], 'the page: five sheets, one hole, its second part ends 45% into sheet 3');
	assert.deepEqual(now.spaces.tried, [{ factor: 0.92, sheets: 5, holes: 1 }, { factor: 0.85, sheets: 5, holes: 0, bare: 1 }], 'at 85% the hole is closed, and one end is bare that was not');
	assert.equal(now.spaces.kept, false);
	assert.deepEqual([now.result.sheets, now.result.holes.left.length, ends(p)], [5, 1, [[3, 0.448]]], 'the page as it stood: the hole, and no line alone on a sheet');
	assert.deepEqual(now.issues, []);
});

test('nor where both factors close the hole so: neither is kept', () => {
	const { plain, stood, p, now } = both(743);
	assert.deepEqual([stood.result.sheets, stood.result.holes.left.length, ends(plain)], [6, 1, [[3, 0.561], [6, 0.34]]]);
	assert.deepEqual(now.spaces.tried, [{ factor: 0.92, sheets: 6, holes: 0, bare: 1 }, { factor: 0.85, sheets: 6, holes: 0, bare: 1 }]);
	assert.equal(now.spaces.kept, false);
	assert.deepEqual([now.result.sheets, now.result.holes.left.length, ends(p)], [6, 1, [[3, 0.561], [6, 0.34]]]);
});

test('a hole closed with every part\'s end as full as it was, or fuller, is kept as it always was', () => {
	// (the first seeds of the lot whose page is kept for a hole fewer: none of them may be turned down for a part's end)
	let kept = 0;
	for (let seed = 1; seed <= 400 && kept < 6; seed += 1) {
		const plain = drawnPage(seed, { parts: true });
		const stood = without(plain);
		if (!stood.result.holes.left.length) continue;
		const p = drawnPage(seed, { parts: true });
		const now = settled(p);
		if (!now.spaces || !now.spaces.kept) continue;
		kept += 1;
		const bare = (page) => endsOf(page).slice(0, -1).filter(({ share }) => share <= 0.05).length;
		const near = (page) => endsOf(page).slice(0, -1).filter(({ share }) => share <= 0.08).length;
		assert.ok(now.result.holes.left.length < stood.result.holes.left.length || now.result.sheets < stood.result.sheets, `seed ${seed}: kept for a hole or a sheet fewer`);
		assert.ok(bare(p) <= near(plain), `seed ${seed}: no earlier part ends on a line or two that had not as good as done so`);
	}
	assert.ok(kept >= 3, `pages kept for their holes among the first 400 seeds: ${kept}`);
});
