/**
 * lastsheet-guess.test.mjs: the one settle of the last-sheet step that no look vouches for and no time is asked
 * about, half way from the first settle's factor to 1 (../measure/lastsheet.js: A HOLE AT THE FIRST FACTOR), and
 * where in its way it is made.
 *
 * WHAT IS HELD HERE
 *   The first settle of a way saves the sheet for a better page and leaves a hole that the page had not: one
 *   settle is then made half way from its factor to 1 (floor((f + 1) * 100) / 200).
 *   On a page without a hole it is the NEXT settle, before the tighter one that a look vouches for; and so it
 *   is in the asking that comes after the tries against holes (`late`), which nothing follows.
 *   On a page that has holes left, asked before the tries against them, it is the LAST settle of its way, and
 *   is made only where no settle that a look vouches for gave a page that would do: the tries settle such a
 *   page at the tight factors whatever is found here.
 *
 * HOW IT WORKS
 *   Pages drawn by lot (lastPages.mjs > drawnPage, listedPage), the same at every run, on the paper of
 *   t3-paper.mjs, in a whole settle. storyOf() tells the factors a page was settled afresh at, in order: it reads
 *   the factor of the root's spaces at every measure, and a run of measures at one factor is a settle where one
 *   of them was asked for anything but 'last' (a look asks for 'last' alone; a look and the settle that follows
 *   it at the same factor are one run). The tries against holes settle the page too: their factors stand in the
 *   story where they were made, and their step names them (`spaces.tried`; one that the asking had settled
 *   already is `known` and is not in the story twice).
 *
 * HOW TO CHANGE IT
 *   A page that draws its blocks otherwise (lastPages.mjs > drawnPage) gives these seeds other pages. They were
 *   found by a search of 60,000 such pages (the four kinds below, seeds 1 to 15,000) for a settle at half way
 *   to 1 from an earlier settle's factor: about one page in 700 has one. A new seed is right where the page
 *   that stands (without()) and the story say what the test's first line says.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SPACES } from '../measure/lastsheet.js';
import { AFRESH, HOLE, LEAST, drawnPage, listedPage, settled, without } from './lastPages.mjs';
import { endsOf } from './t3-paper.mjs';

/** The factor the spaces of a page stand at now, as it is written on its root: 1 where nothing is. */
function factorOf(p) {
	const found = /\* ([0-9.]+)\)\s*$/.exec(String(p.html.style.getPropertyValue(SPACES[0]) || ''));
	return found ? Number(found[1]) : 1;
}

/** The ends of a page as it lies: [sheet, share of it that is filled, to three places]. */
const ends = (p) => endsOf(p).map(({ sheet, share }) => [sheet, Math.round(share * 1000) / 1000]);

/** Half way from a factor to 1, in half percents, as the step reckons it. */
const halfWay = (factor) => Math.floor((factor + 1) * 100) / 200;

/**
 * A page as it stood without the step (`stood`: its sheets, its holes, its ends), the factors it was settled
 * afresh at, in order (`settles`), and what settled() says of the whole settle (`now`), with the page as it
 * lies then (`lies`: sheets, holes, ends).
 */
function storyOf(make) {
	const plain = make();
	const before = without(plain);
	const p = make();
	const at = [];
	const now = settled(p, {
		measure: (ctx, own) => {
			at.push(factorOf(p));
			return p.measure(ctx, own);
		},
	});
	const runs = [];
	now.whys.forEach((why, i) => {
		const last = runs[runs.length - 1];
		if (last && last.factor === at[i]) last.settle = last.settle || why !== 'last';
		else runs.push({ factor: at[i], settle: why !== 'last' });
	});
	return {
		stood: [before.result.sheets, before.result.holes.left.length, ends(plain)],
		settles: runs.filter((run) => run.settle && run.factor !== 1).map((run) => run.factor),
		now,
		lies: [now.result.sheets, now.result.holes.left.length, ends(p)],
	};
}

test('a first settle that leaves a hole, on a page without one: the next settle is half way to 1, and its page is the answer', () => {
	const { stood, settles, now, lies } = storyOf(() => drawnPage(2088));
	assert.deepEqual(stood, [6, 0, [[6, 0.125]]], 'six sheets, no hole, an eighth of a last sheet');
	assert.deepEqual(settles, [0.87, halfWay(0.87)], 'settled at the factor the looks named, then half way from it to 1, and no more');
	assert.equal(halfWay(0.87), 0.935);
	const { saved, afresh, factor, to } = now.step;
	assert.deepEqual({ saved, afresh, factor, to }, { saved: true, afresh: true, factor: 0.935, to: 5 }, 'saved by a settle that no look had vouched for');
	assert.deepEqual(lies, [5, 0, [[5, 0.997]]], 'five sheets, no hole, a last sheet full to its foot');
	assert.deepEqual([now.spaces, now.late, now.issues], [null, null, []]);
});

test('an earlier part\'s end is asked about in the same way', () => {
	const { stood, settles, now, lies } = storyOf(() => drawnPage(496, { parts: true }));
	assert.deepEqual(stood, [10, 0, [[2, 0.529], [6, 0.962], [8, 0.046], [10, 0.581]]], 'ten sheets, a part that ends a twentieth into sheet 8');
	assert.deepEqual(settles, [0.895, halfWay(0.895)]);
	const { saved, afresh, factor, part, to } = now.step;
	assert.deepEqual({ saved, afresh, factor, part, to }, { saved: true, afresh: true, factor: 0.945, part: 8, to: 9 });
	assert.deepEqual(lies, [9, 0, [[2, 0.529], [6, 0.954], [9, 0.575]]]);
});

test('where the settle half way to 1 saves nothing, the tighter one that a look vouches for follows it', () => {
	const { stood, settles, now, lies } = storyOf(() => drawnPage(810, { parts: true }));
	assert.deepEqual(stood, [8, 0, [[2, 0.496], [6, 0.241], [8, 0.121]]]);
	assert.deepEqual(settles, [0.91, halfWay(0.91), 0.85], 'the guess second, the least factor third');
	const { saved, why, factor } = now.step;
	assert.deepEqual({ saved, why, factor }, { saved: false, why: HOLE, factor: 0.85 }, 'what is told is the last settle');
	assert.deepEqual(lies, stood, 'the page as it stood');
	assert.equal(now.result.spaces, undefined);
});

test('on a page that has a hole left the tighter settle a look vouches for is made first: where it gives the page, the settle half way to 1 is not made', () => {
	for (const [seed, first, sheets, last] of [[1646, 0.875, 7, 0.478], [3381, 0.88, 6, 0.661]]) {
		const { stood, settles, now, lies } = storyOf(() => drawnPage(seed));
		assert.deepEqual(stood.slice(0, 2), [sheets, 1], `seed ${seed}: one hole left`);
		assert.deepEqual(settles, [first, 0.85], `seed ${seed}: two settles, none at ${halfWay(first)}`);
		const { saved, afresh, factor, to } = now.step;
		assert.deepEqual({ saved, afresh, factor, to }, { saved: true, afresh: undefined, factor: 0.85, to: sheets - 1 }, `seed ${seed}: saved by a settle a look had vouched for`);
		assert.deepEqual(lies, [sheets - 1, 0, [[sheets - 1, last]]], `seed ${seed}: a sheet fewer and no hole`);
		// (the tries against holes have nothing to do on a page without a hole, at the least factor)
		assert.equal(now.spaces, null);
	}
});

test('where it gives none, the settle half way to 1 is the last of the way, and the tries against holes come after it', () => {
	const { stood, settles, now, lies } = storyOf(() => drawnPage(4104));
	assert.deepEqual(stood, [8, 2, [[8, 0.121]]], 'eight sheets, two holes');
	assert.deepEqual(settles, [0.875, 0.85, halfWay(0.875), 0.92], 'the factor of the looks, the least one, the guess; then the tries, at the one factor the asking had not settled');
	const { saved, why, factor } = now.step;
	assert.deepEqual({ saved, why, factor }, { saved: false, why: AFRESH, factor: 0.935 }, 'what is told is the last settle of the asking, the guess');
	assert.deepEqual(now.spaces.tried, [{ factor: 0.92, sheets: 8, holes: 2 }, { factor: 0.85, sheets: 7, holes: 2, known: true }]);
	assert.equal(now.spaces.kept, false);
	assert.deepEqual(lies, stood, 'the page as it stood');
});

test('asked after the tries against holes, nothing follows: the settle half way to 1 is the next one again, and its page is the answer', () => {
	const { stood, settles, now, lies } = storyOf(() => listedPage(1389));
	assert.deepEqual(stood, [6, 1, [[6, 0.166]]], 'six sheets, one hole');
	// (the first asking settles nothing: the spaces alone save no sheet at the least factor, and the spaces with the list in columns wait)
	assert.deepEqual({ saved: now.step.saved, why: now.step.why, waits: now.step.waits }, { saved: false, why: LEAST, waits: true });
	assert.deepEqual(now.spaces.tried, [{ factor: 0.92, sheets: 6, holes: 2 }, { factor: 0.85, sheets: 6, holes: 2 }]);
	assert.deepEqual(settles, [0.92, 0.85, 0.915, halfWay(0.915)], 'the two tries, then the late asking: the factor of its looks, and half way from it to 1 at once');
	const { saved, afresh, factor, list, to, late } = now.late;
	assert.deepEqual({ saved, afresh, factor, list, to, late }, { saved: true, afresh: true, factor: 0.955, list: 2, to: 5, late: true });
	assert.deepEqual(lies, [5, 1, [[5, 0.982]]], 'five sheets, the hole it had');
});
