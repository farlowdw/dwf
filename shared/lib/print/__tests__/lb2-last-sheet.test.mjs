/**
 * lb2-last-sheet.test.mjs: a second look at the closing lines' own space (../measure/breaks.js: tightenEnd, spareTight) inside a
 * whole settle, on pages that are really laid out (t3-paper.mjs). The space is taken before the holes are closed and given back
 * by a round that sees room for it (and asked for once more at the settle's end, of the page as it stands then). So: does a page
 * ever end on a sheet that the closing lines' space would have saved? Does it ever keep them close over a sheet with room?
 * tight-end.test.mjs has the rules one by one.
 * Run with `node --test shared/lib/print/__tests__/lb2-last-sheet.test.mjs`.
 *
 * THE LAST TEST
 *   COSTS_A_SHEET is a page that took a sheet more with the space given back than without it: the last-sheet piece asked a
 *   picture for the loose lines' 15 px as well. It asks with the closing lines tight now (lastsheet.js > A PICTURE FIRST).
 *
 * HOW TO CHANGE IT
 *   drawn() makes the pages by lot, the same at every run. GIVEN_BACK are those (seed, height of a last picture) on which the
 *   space is taken and given back: where a limit changes on purpose, find others with gaveBack(). The second test slides a
 *   page's end over the edge of its last sheet by the height of its last picture.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKS, readTight, writeTight } from '../measure/breaks.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';

/** A page of blocks drawn by lot, the same at every run; `last`: the height of a picture that ends it, or null. */
function drawn(seed, last, { most = 22, least = 5, contents = true } = {}) {
	let at = seed * 7919 + 13;
	const next = (limit) => {
		at = (at * 16807) % 2147483647;
		return at % limit;
	};
	const p = paper();
	const blocks = Array.from({ length: least + next(most) }, () => ({ kind: next(20), lines: 1 + next(9), height: 100 + next(520), width: 200 + next(460) }));
	const isHead = (block) => Boolean(block) && block.kind >= 12 && block.kind < 15;
	const headed = blocks.map((block, i) => isHead(block) && i < blocks.length - 1 && !isHead(blocks[i + 1]));
	const ids = headed.flatMap((yes, i) => (yes ? [`part-${i}`] : []));
	if (contents && ids.length) p.contents(...ids);
	blocks.forEach(({ kind, lines, height, width }, i) => {
		if (headed[i]) p.heading(`Part ${i}`, `part-${i}`);
		else if (kind === 10 || kind === 11) p.quote(lines);
		else if (kind > 14) p.picture(height, { width });
		else p.words(lines);
	});
	if (last) p.picture(last, { width: 300 });
	p.colophon();
	return p;
}

/** Settles a page and says how it ends: { sheets, tight, fill, saves }; `saves`: the sheets it would take less with the closing lines tight. */
function ended(p) {
	const { sheets } = settle(p.ctx, { measure: p.measure });
	const end = p.doc.querySelector('.pe-colophon');
	const tight = end.hasAttribute(MARKS.tight);
	let could = null;
	let fill = 0;
	p.measure(p.ctx, { read: (api) => {
		could = readTight(p.ctx, api);
		fill = (end.getClientRects()[0].bottom - p.doc.body.getBoundingClientRect().top) / api.H;
	} });
	let saves = 0;
	if (could) {
		const mark = p.ctx.ledger.mark();
		writeTight(p.ctx, could);
		saves = sheets - p.measure(p.ctx, {}).sheets;
		p.ctx.ledger.rollback(mark);
	}
	return { sheets, tight, fill, saves };
}

/** True where a round of the settle gave the closing lines their space back. */
const gaveBack = (p) => p.log.read().steps.some(({ name, data }) => name.startsWith('round#') && data.marks.some(({ mark }) => mark === `-${MARKS.tight}`));

/** Pages (seed, last picture) whose closing lines take a sheet back, whose holes are then closed, and whose last sheet has room after all. */
const GIVEN_BACK = [[169, null], [193, null], [301, 97], [346, null], [374, 98], [449, null], [501, null], [532, 244], [561, 117], [818, 326], [833, 281], [850, null]];

test('the space that is given back costs no sheet, stands where its sheet has room, and leaves nothing behind', () => {
	for (const [seed, last] of GIVEN_BACK) {
		const p = drawn(seed, last);
		const before = wholePage(p.doc);
		const { tight, fill, saves } = ended(p);
		const name = `page ${seed}, ${last}`;
		assert.ok(gaveBack(p), `${name}: it is a page on which the space is given back`);
		assert.deepEqual([tight, saves], [false, 0], name);
		assert.ok(fill <= 0.9, `${name}: a tenth of the last sheet is free with the space in it (${fill})`);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc), before, name);
	}
});

test('wherever a page\'s end meets the edge of its last sheet, it does not end on one that the closing lines\' space would save', () => {
	const met = { tight: 0, pages: 0 };
	for (const seed of [3, 8, 21, 34, 47, 55]) {
		for (let height = 40 + (seed % 11); height < 420; height += 13) {
			const { tight, saves, sheets } = ended(drawn(seed, height, { most: 16, least: 3, contents: false }));
			met.pages += 1;
			if (tight) met.tight += 1;
			else assert.equal(sheets > 1 ? saves : 0, 0, `page ${seed} with a last picture of ${height} px`);
		}
	}
	assert.ok(met.tight > 2, `the end of some of them met the edge (${met.tight} of ${met.pages})`);
});

/** A page by its blocks: ['words' | 'quote', lines], ['picture', height, width], ['heading']. */
function pageOf(blocks) {
	const p = paper();
	blocks.forEach(([kind, size, width], i) => {
		if (kind === 'heading') p.heading(`Part ${i}`, `part-${i}`);
		else if (kind === 'picture') p.picture(size, { width });
		else p[kind](size);
	});
	p.colophon();
	return p;
}

/** The same page on a ledger that never takes the mark off the closing lines: the settle as it was before spareTight. */
function keptTight(p) {
	const own = p.ctx.ledger;
	const attr = own.attr.bind(own);
	p.ctx.ledger = Object.create(own, { attr: { value: (el, name, value) => (name === MARKS.tight && value === null ? undefined : attr(el, name, value)) } });
	return p;
}

/**
 * Drawn by lot (1 of 16000 pages, of about a hundred whose closing lines got their space back), then cut down block by block. The
 * last sheet holds 164 px with the closing lines close; the picture before it, drawn at 0.72, brings them back. A round gives them
 * their space first (the sheet is nearly empty: there is room), 179 px are wanted, the picture would have to go under the least
 * share it may be drawn at, and the page keeps a sheet that holds a few lines and nothing else.
 */
const COSTS_A_SHEET = [
	['words', 5], ['words', 6], ['words', 5], ['words', 3], ['quote', 9], ['quote', 7], ['picture', 115, 419], ['words', 1], ['picture', 135, 506],
	['words', 3], ['words', 7], ['picture', 551, 210], ['picture', 317, 261], ['words', 7], ['heading'], ['picture', 582, 398], ['quote', 2], ['words', 2], ['words', 3],
];

test('giving the closing lines their space back does not cost the sheet that a picture drawn smaller would save', () => {
	const before = settle(...((p) => [p.ctx, { measure: p.measure }])(keptTight(pageOf(COSTS_A_SHEET)))).sheets;
	const p = pageOf(COSTS_A_SHEET);
	const { sheets } = settle(p.ctx, { measure: p.measure });
	assert.ok(gaveBack(p), 'it is a page on which the space is given back');
	assert.equal(sheets, before);
});
