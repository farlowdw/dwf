/**
 * spaces-again.test.mjs: a page that ends with holes nothing closed, settled afresh from smaller spaces (../measure/lastsheet.js > HOLES
 * THAT NOTHING CLOSED, fewerHoles; asked at the end of ../measure/settle.js > settleWith), in whole settles of pages that are really laid
 * out (t3-paper.mjs), most of them drawn by lot. Held here:
 *   - no page takes a sheet more for it or has a hole more, and a page without a hole is the same page at the same cost where no picture above a
 *     block gave for one;
 *   - with as many holes one is kept only where the page that stood ended on a few lines, and only on the better page (lastsheet.js > WITH AS MANY HOLES): fewer sheets, and cheaper;
 *     and past a page without a hole that ends on a few lines the smaller factor is tried as well;
 *   - where one did, the page is settled afresh too, without such a picture, and another page is kept only where it has no hole and a sheet less, or as
 *     many sheets and pictures that lose less;
 *   - a page that is kept is, to the letter, the page its spaces make by themselves, also where a stronger factor was tried after it and
 *     it had to be made again from its notes; and where that page ends on a sheet that holds little, it is asked about that sheet as every
 *     page is, but a picture alone gives for it: a sheet less, and no hole more;
 *   - where nothing better is found the page is the one that stood, to the letter, and so is all that is said of it; and while a hole is left no settle that no look vouches
 *     for is made for the last sheet (lastsheet.js > WHERE HOLES ARE LEFT). What waits for the tries is the spaces with the list of addresses in columns alone: no page here has
 *     such a list (spaces-holes.test.mjs has them);
 *   - the tries cost what such settles cost by themselves and one look more, the page that is kept what asking about its last sheet costs, and a page
 *     that is counted again makes none of them;
 *   - how many factors are tried is reckoned from the page's weight, and no clock has a say in it.
 * lastsheet.test.mjs has the step's rules one by one, on settles that are made up.
 * Run with `node --test shared/lib/print/__tests__/spaces-again.test.mjs`.
 *
 * WHAT WAS SEEN
 *   (Before a picture above a block gave for it, holes.js > giveRoom, and before smaller spaces were asked whether they do without it. With both, by a lot of
 *   24960 pages of 29 kinds: 9174 are asked, 1629 of them without a hole; of those 762 are kept.)
 *   50800 pages by lot (SETS and twelve ways more: longer pages, pictures in frames, author's rules, tables too wide for the page, two options
 *   at once) were settled by a script with the settle as it was before the step and as it is with it. 19567 of them ended with a hole.
 *   On none of them was one of the things above broken. 4086 pages were kept, with 5102 holes fewer on 3149 sheets fewer: 1616 at 0.92 at
 *   once, 662 at 0.92 after 0.85 had been tried, 1741 at 0.85 where 0.92 was no better (once it was not tried), 67 at 0.85 though it was.
 *   Two things never came by lot: a try that does not end firm (a page for it is made here), and one at 0.85 that takes a sheet more than the
 *   one at 0.92 (no page is known for it).
 *   What it takes: 2.8 times the measures on the pages that are tried, four tries of five in vain; and what closes a hole is mostly a picture
 *   that comes back at the least share it may be drawn at (on the pages kept 3967 of 28177 pictures are under 0.715 of their size, 895
 *   were before).
 *   That was before a page that is kept was asked about its last sheet: 206 of the 4086 ended on a sheet that the last sheet's own step would
 *   have saved. Since it is asked, a picture saves 190 of them. Of 20520 pages more by lot 1755 were kept: 93 of those have their last sheet
 *   saved by a picture, a sheet less each and no hole more, 134 end on a sheet of little that nothing gives for, 1528 on one that is full
 *   enough. No page was too heavy for a factor: the dearest settle is reckoned at 132 ms, and up to 1200 both are tried.
 *
 * HOW IT WORKS
 *   blocksOf(set, seed) are the blocks of a page drawn by lot, the same at every run; pageOf(blocks, options) makes the page. settled(p)
 *   settles it and gives all that is held against another page: the page as text, the result, what is told of its wide pieces, what the step
 *   said. A page is settled four ways:
 *     as it is           with the step
 *     without(p)         the step finds no way back in the ledger and leaves the page as it stands, as where it keeps nothing (the settle as it was before the step: it gave
 *                        what that settle gave on each of the 16300 pages it was held against)
 *     fromSpaces(p, f, givers)   the page's spaces at f from the start, and the settle's steps alone, with pictures above a block giving for it or
 *                        without: what a try has to come to
 *   and keptFrom(make, f, givers) is what a page that is kept has to come to: fromSpaces(), and where that ends on a sheet of little and a page of such
 *   spaces has that sheet saved by a picture (without(), its spaces at f from the start), the page so saved. Which factors are tried, with givers or
 *   without, and which is kept: byTheRule() (t3-paper.mjs).
 *   PAGES are pages of every ending; pages() has them settled, and some more as the lot has them (`before`: without()). HOLE_PAGE, TWO_HOLES, SHEET_MORE,
 *   LAST_FIRST, KEPT_THIN and the two NUMBERED are pages written out, their px reckoned in the comment above them; behind(count, blocks) puts
 *   sheets before one that take the settle many measures, and weighing(p, count) has it say how many elements it holds. through(p, ...) puts a
 *   slow clock or a number that never rests between the settle and the paper.
 *
 * HOW TO CHANGE IT
 *   A factor, a limit of the holes or a token changed on purpose moves the pages of PAGES to other endings: the first test says which, and
 *   settled(pageOf(blocksOf(set, seed))).step what each of them does now; take others by trying seeds. The edges of the pages written out
 *   are reckoned anew as their comments say. fewerHoles given another name: neverSpaced() (t3-paper.mjs) knows the step by it.
 *   A try is held against the page that stood as its steps leave it, and only the page that is kept is asked about its last sheet (lastsheet.js,
 *   HOLES THAT NOTHING CLOSED, says so). Should every try be asked, SHEET_MORE from 418 px on ends otherwise: a picture saves the fifth sheet.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handOf, piecesOf } from '../measure/landscape.js';
import { HOLE_FACTORS, HOLE_TIME, LEADING, SPACES, TYPE, settleCost, typeFactor } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { byTheRule, cameTo, isCheaper, neverSpaced, paper, tokensOf, wholePage, withoutGivers } from './t3-paper.mjs';

/** A sheet's foot is a hole where more than this share of the sheet is empty (paginate.js > HOLE). */
const HOLE = 0.25;

/** A last sheet that is this full or less holds little, and is asked about (lastsheet.js > LAST_FILL). */
const LITTLE = 0.25;

/**
 * How the pages by lot are drawn: `least` blocks and up to `most` - 1 more; `from`: of the kinds 0 to 19 those from this one on are pictures,
 * `low` to `high` px tall; `options`: the edition's. (`long` and `short` are the pages of drawn() in lb2-last-sheet.test.mjs.)
 */
const SETS = {
	long: {},
	short: { most: 16, least: 3, contents: false },
	tall: { low: 260, high: 800, from: 14 },
	compact: { low: 260, high: 800, from: 14, options: { density: 'compact' } },
	large: { low: 260, high: 800, from: 14, options: { size: 'l' } },
	small: { low: 260, high: 800, from: 14, options: { size: 's' } },
};

/**
 * Pages by lot on which a picture that stands above a block gives for it (holes.js > giveRoom) where their place in PAGES needs the hole: `the page: [a place among its
 * blocks, what stands there instead]`. A block of one piece as high as the picture that would give, so that nothing else changes; and on the last one a picture
 * under it that is ten px taller, and misses its sheet by more than the 0.28 of 607 px that can be given. What the pages come to as they were drawn has a test of its own.
 */
const CHANGED = {
	'short 1278': [1, ['piece', 508]],
	'compact 1751': [7, ['piece', 563]],
	'short 498': [5, ['piece', 542]],
	'short 732': [1, ['piece', 495]],
	'short 3793': [6, ['piece', 600]],
	'short 119': [3, ['piece', 597]],
	'short 1846': [3, ['piece', 476]],
	'tall 429': [8, ['piece', 475]],
	'large 1761': [9, ['picture', 430, 428]],
};

/** The blocks of a page drawn by lot, the same at every run. Three seeds of four end with a picture: a low one, a middle one, a tall one. `asDrawn`: without what CHANGED says. */
function blocksOf(set, seed, { asDrawn = false } = {}) {
	const { most = 22, least = 5, contents = true, low = 100, high = 620, from = 15 } = SETS[set];
	let at = seed * 7919 + 13;
	const next = (limit) => {
		at = (at * 16807) % 2147483647;
		return at % limit;
	};
	const drawn = Array.from({ length: least + next(most) }, () => ({ kind: next(20), lines: 1 + next(9), height: low + next(high - low), width: 200 + next(460) }));
	const isHead = (block) => Boolean(block) && block.kind >= 12 && block.kind < Math.min(15, from);
	const headed = drawn.map((block, i) => isHead(block) && i < drawn.length - 1 && !isHead(drawn[i + 1]));
	const ids = headed.flatMap((yes, i) => (yes ? [`part-${i}`] : []));
	const last = [null, 60 + ((seed * 37) % 100), 160 + ((seed * 53) % 160), 320 + ((seed * 71) % 240)][seed % 4];
	const [place, other] = (!asDrawn && CHANGED[`${set} ${seed}`]) || [];
	return [
		...(contents && ids.length ? [['contents', ids]] : []),
		...drawn.map(({ kind, lines, height, width }, i) => {
			if (headed[i]) return ['heading', `part-${i}`];
			if (kind === 10 || kind === 11) return ['quote', lines];
			return kind >= from ? ['picture', height, width] : ['words', lines];
		}),
		...(last ? [['picture', last]] : []),
	].map((block, i) => (i === place ? other : block));
}

/** A table that is fitted to the page: `em` of its own type wide, 60 px tall. */
function addTable(p, em) {
	const table = p.make('table', { 'data-pe-fit': '' }, p.make('tbody', {}, p.make('tr', {}, p.make('td', {}, 'one'))));
	table.style.setProperty('--pe-table-em', String(em));
	p.block(table, { below: '--pe-table-gap', rows: () => [{ height: 60, node: table.querySelector('td').childNodes[0] }] });
}

/** A page by its blocks: ['words' | 'quote', lines], ['picture', height, width], ['piece', height], ['heading', id], ['contents', ids], ['table', em]; `options`: the edition's. */
function pageOf(blocks, options) {
	const p = paper(options);
	for (const [kind, size, width = 300] of blocks) {
		if (kind === 'picture') p.picture(size, { width });
		else if (kind === 'heading') p.heading(size.replace('part-', 'Part '), size);
		else if (kind === 'contents') p.contents(...size);
		else if (kind === 'table') addTable(p, size);
		else p[kind](size);
	}
	p.colophon();
	return p;
}

/** Texts of so many lines, one after the other. */
const words = (...lines) => lines.map((count) => ['words', count]);

/** What a settle leaves for the preview's buttons and the options step (landscape.js > turnedOf), without the nodes. */
const toldOf = (p) => ({
	facts: p.ctx.facts.landscape, hand: handOf(p.ctx),
	pieces: piecesOf(p.ctx).map(({ name, kind, n, turned, by, scale }) => ({ name, kind, n, turned, by, scale })),
});

/** A result as text, without what counts the work and without the factor, which stands by itself (`spaces`). */
const factsOf = ({ ms, measures, layouts, rounds, again, spaces, answer, headings, ...rest }) => JSON.stringify({ ...rest, headings: Array.from(headings) });

/**
 * Settles a page: { p, result, step (what the step 'spaces' said, or null), last and ended (what the step 'last-sheet' said before it, of the page that stood, and
 * after it, of the page that is kept), whys (why each measure was asked), sheets, holes, spaces (the factor), came (cameTo(): the page as fewerHoles() compares it),
 * page (the whole page as text), facts, told }. It reads a layout that stands, as in the browser: the paper sees to it that no change is made past the ledger. Every
 * page here ends firm, without an issue; and nothing waits for the tries on a page without a list of addresses, nor is asked after tries that kept nothing.
 */
function settled(p, deps = {}) {
	const before = p.log.read().steps.length;
	const result = settle(p.ctx, { standing: p.standing, ...deps });
	const { steps, issues } = p.log.read();
	const own = steps.slice(before).filter(({ name }) => name === 'spaces' || name === 'last-sheet');
	assert.deepEqual([issues, result.converged], [[], true], 'the page ends firm');
	const at = own.findIndex(({ name }) => name === 'spaces');
	// (a page that a picture saved and that ends on a sheet of little once more is asked about once more: lastsheet.js, A SHEET SAVED IS THE ANSWER)
	const [first = null, second = null, ...more] = (at < 0 ? own : own.slice(0, at)).map(({ data }) => data);
	assert.ok(!second || (first.saved && first.picture), 'and no other page is');
	const [step = null, ended = null, ...others] = (at < 0 ? [] : own.slice(at)).map(({ data }) => data);
	assert.deepEqual([more, others], [[], []], 'each step is told once, and the last sheet once more after the tries');
	assert.ok(own.every(({ data }) => !('waits' in data) && !('late' in data)) && !(ended && !step.kept), 'after them of a page that is kept alone, and nothing had waited');
	return {
		p, result, step, last: second || first, ended, whys: steps.slice(before).filter(({ name }) => name.startsWith('measure#')).map(({ data }) => data.why),
		sheets: result.sheets, holes: result.holes.left.length, spaces: result.spaces || 1, came: cameTo(p, result), page: wholePage(p.doc), facts: factsOf(result), told: toldOf(p),
	};
}

/** The page settled without the step: as it stands where the step begins, and where it keeps nothing. */
function without(p) {
	p.ctx.ledger = neverSpaced(p.ctx.ledger);
	return settled(p);
}

/** Writes a page's spaces at `factor` before it is settled at all. */
function spaced(p, factor) {
	const style = p.win.getComputedStyle(p.html);
	const own = [...SPACES, ...TYPE, ...LEADING].map((name) => [name, style.getPropertyValue(name)]);
	for (const [name, value] of own) p.html.style.setProperty(name, `calc(${value} * ${SPACES.includes(name) ? factor : typeFactor(factor)})`);
	return p;
}

/** The page with its spaces at `factor` from the start, settled by the steps alone: neither its last sheet nor the holes left are asked about. `givers` false: and no picture above a block gives for it. */
function fromSpaces(p, factor, givers = true) {
	spaced(p, factor);
	p.ctx.ledger = Object.create(p.ctx.ledger, { redo: { value: undefined } });
	return { factor, givers, ...(givers ? settled(p) : withoutGivers(() => settled(p))) };
}

/** What a settle took. */
const costOf = ({ measures, rounds, layouts }) => ({ measures, rounds, layouts });

/**
 * What a page that is kept at `factor` has to come to (lastsheet.js, HOLES THAT NOTHING CLOSED), made without the step: the page of those spaces, fromSpaces(); and
 * where its last sheet holds little, and a page of those spaces that is asked about its last sheet as any page is has it saved by a picture, with no hole more,
 * the page so saved. `gives`: that picture's share of its size and the sheets there are then; false where nothing gives, null where the last sheet is full enough
 * to stay. `asking`: what the asking took, one look at the layout that stands where no picture is drawn. `givers` false: a page kept as it does without a picture
 * above a block, and does without one still when the holes are asked for once more with the last sheet saved.
 */
function keptFrom(make, factor, givers = true) {
	const own = fromSpaces(make(), factor, givers);
	const { used } = own.p.lay();
	const stays = (gives) => ({ ...own, gives, asking: { measures: 1, rounds: 0, layouts: 0 } });
	if (used.length < 2 || used.at(-1) > LITTLE * own.p.H) return stays(null);
	const asked = givers ? without(spaced(make(), factor)) : withoutGivers(() => without(spaced(make(), factor)));
	if (!asked.last.saved || !asked.last.picture || asked.holes > own.holes) return stays(false);
	const [with_, less] = [costOf(asked.result), costOf(own.result)];
	return { ...asked, gives: [asked.last.scale, asked.last.to], asking: Object.fromEntries(Object.entries(with_).map(([name, value]) => [name, value - less[name]])) };
}

/** A page as PAGES writes it. */
const inShort = ({ sheets, holes, came, givers = true }) => [sheets, holes, ...(!givers || (!holes && came.borrowed) ? [Math.round(came.lost * 100) / 100] : [])];

/** The tries of a step in short: [[factor, sheets, holes]]; null where none was made. */
const triesOf = (step) => (step && step.tried ? step.tried.map(({ factor, sheets, holes }) => [factor, sheets, holes]) : null);

/** The sheets of a page but the last whose foot is a hole, as the page lies on the paper. */
const openFeet = (p) => p.lay().used.slice(0, -1).filter((low) => (p.H - low) / p.H > HOLE).length;

/**
 * Small pages by lot for every ending: [set, seed, the page that stood, the tries, the factor kept, what gives for the last sheet of the page that is
 * kept], a page as [sheets, holes], a try as [factor, sheets, holes]. They are what the settle without the step and the settles from the tries'
 * spaces by themselves come to (the first test holds them to it), and the factor kept is the rule's: byTheRule(). The last one is keptFrom()'s: a
 * picture, as [its share of its size, the sheets there are then], or false for nothing; none is written where that sheet is full enough to stay.
 * What the pictures of a page lost of their size, all told, stands after its holes where the rule asks for it: on a page without a hole for which a
 * picture above a block gave, and on a try settled without such pictures.
 */
const PAGES = [
	// 0.92 is kept at once, as it leaves no hole and no end of a few lines: on one sheet less, on as many; where nothing had saved the last sheet, where a picture had
	['short', 202, [2, 1], [[0.92, 1, 0]], 0.92],
	['compact', 647, [2, 1], [[0.92, 1, 0]], 0.92],
	['short', 605, [3, 1], [[0.92, 2, 0]], 0.92],
	['short', 1945, [2, 1], [[0.92, 2, 0]], 0.92],
	// 0.92 leaves no hole, but ends on a few lines: 0.85 is tried for those, and ends on as many. 0.92 is kept, made again, and nothing gives for its last sheet
	['short', 3809, [2, 1], [[0.92, 2, 0], [0.85, 2, 0]], 0.92, false],
	// or 0.85 has no such end, on a sheet fewer: it is kept
	['long', 637, [4, 1], [[0.92, 4, 0], [0.85, 3, 0]], 0.85],
	// 0.92 is kept after 0.85 was tried, which left as many holes, or more
	['long', 3608, [4, 2], [[0.92, 3, 1], [0.85, 3, 1]], 0.92],
	['short', 1278, [5, 2], [[0.92, 5, 1], [0.85, 5, 1]], 0.92],
	['compact', 1751, [4, 2], [[0.92, 3, 1], [0.85, 3, 1]], 0.92],
	['tall', 2639, [10, 2], [[0.92, 10, 1], [0.85, 10, 2]], 0.92],
	// 0.85 is kept, and 0.92 was no better: as many holes, more of them, a sheet more
	['short', 1604, [2, 1], [[0.92, 2, 1], [0.85, 2, 0]], 0.85],
	['short', 2040, [2, 1], [[0.92, 2, 1], [0.85, 1, 0]], 0.85],
	['short', 2240, [3, 2], [[0.92, 3, 2], [0.85, 2, 1]], 0.85],
	['small', 155, [4, 2], [[0.92, 4, 2], [0.85, 3, 0]], 0.85],
	['short', 498, [5, 1], [[0.92, 5, 2], [0.85, 4, 0]], 0.85],
	['short', 732, [2, 1], [[0.92, 3, 1], [0.85, 2, 0]], 0.85],
	// 0.85 is kept, though 0.92 was better too
	['short', 869, [4, 2], [[0.92, 4, 1], [0.85, 4, 0]], 0.85],
	['long', 2538, [6, 2], [[0.92, 5, 1], [0.85, 5, 0]], 0.85],
	['large', 1761, [6, 3], [[0.92, 6, 1], [0.85, 5, 0]], 0.85, false],
	// the page that is kept ends on a sheet of little, and a picture gives for it: at 0.92 after 0.85, at 0.85, with a hole left and without,
	// where a picture had given for the last sheet of the page that stood (long 4669, compact 17) and where none had
	['short', 2533, [3, 1], [[0.92, 3, 0], [0.85, 3, 0]], 0.92, [0.736, 2]],
	['long', 4669, [5, 2], [[0.92, 5, 0], [0.85, 5, 0]], 0.92, [0.846, 4]],
	['short', 3793, [5, 2], [[0.92, 5, 1], [0.85, 5, 1]], 0.92, [0.963, 4]],
	['short', 5773, [3, 1], [[0.92, 3, 1], [0.85, 3, 0]], 0.85, [0.779, 2]],
	['short', 3436, [4, 2], [[0.92, 4, 2], [0.85, 4, 1]], 0.85, [0.781, 3]],
	['compact', 17, [3, 2], [[0.92, 4, 2], [0.85, 3, 0]], 0.85, [0.902, 2]],
	// (and nothing does, on a page that had to be made again)
	['small', 2525, [4, 2], [[0.92, 4, 1], [0.85, 4, 1]], 0.92, false],
	// nothing is kept: as many holes, more, as many on fewer sheets, on a sheet more, fewer of them on a sheet more
	['short', 2084, [2, 1], [[0.92, 2, 1], [0.85, 2, 1]], false],
	['short', 119, [3, 1], [[0.92, 3, 1], [0.85, 3, 2]], false],
	['short', 1846, [3, 1], [[0.92, 3, 2], [0.85, 3, 2]], false],
	['long', 958, [4, 1], [[0.92, 3, 1], [0.85, 3, 1]], false],
	['long', 3649, [2, 1], [[0.92, 3, 1], [0.85, 3, 1]], false],
	['tall', 429, [7, 2], [[0.92, 8, 2], [0.85, 8, 1]], false],
	// the last sheet was saved by the page's spaces, at 0.955, 0.935 and 0.85: what stands no more than STEP under those is not tried
	['short', 408, [3, 1], [[0.92, 3, 1], [0.85, 3, 1]], false],
	['tall', 665, [6, 1], [[0.85, 6, 1]], false],
	['long', 1252, [4, 1], null, null],
	// the last sheet holds little, no look vouches for it and a hole is left: no settle is made in the dark, the tries settle the page at those factors. They keep a page, whose own last sheet a picture saves, or nothing does, or that ends on a full one
	['small', 5, [7, 2], [[0.92, 6, 0], [0.85, 6, 0]], 0.92, [0.732, 5]],
	['large', 12, [9, 2], [[0.92, 9, 2], [0.85, 8, 0]], 0.85, [0.815, 7]],
	['tall', 72, [6, 1], [[0.92, 6, 1], [0.85, 5, 0]], 0.85, false],
	['large', 25, [5, 1], [[0.92, 5, 1], [0.85, 4, 0]], 0.85],
	// or one that has the hole still, and the sheet back: WITH AS MANY HOLES, the page that stood ended on a few lines. At 0.92, where 0.85 is no better than that; or at 0.85 alone
	['short', 445, [5, 1], [[0.92, 4, 1], [0.85, 4, 1]], 0.92],
	['large', 1252, [6, 1], [[0.92, 6, 1], [0.85, 5, 1]], 0.85],
	// or none: as many sheets, and a hole more
	['long', 13, [3, 1], [[0.92, 3, 1], [0.85, 3, 1]], false],
	['compact', 77, [7, 2], [[0.92, 7, 2], [0.85, 7, 3]], false],
	// no hole is left, but a picture above a block gave for one: smaller spaces are asked whether they do without it. 0.92 does at once, for less of its
	// pictures' size; also where nothing had saved the last sheet
	['short', 902, [3, 0, 0.45], [[0.92, 3, 0, 0.31]], 0.92],
	['small', 144, [4, 0, 0.24], [[0.92, 4, 0, 0.18]], 0.92],
	// (it ends on a few lines: 0.85 is tried for those, with the pictures above giving, as nothing is asked of them any more)
	['compact', 1485, [6, 0, 0.97], [[0.92, 6, 0, 0.87], [0.85, 6, 0]], 0.92, false],
	// 0.85 does, where 0.92 leaves a hole, leaves one on a sheet more (once where a picture had saved the last sheet), or has its pictures lose nearly as much
	['large', 2463, [5, 0, 0.73], [[0.92, 5, 1, 0.56], [0.85, 5, 0, 0.68]], 0.85],
	['tall', 1170, [3, 0, 0.35], [[0.92, 4, 1, 0], [0.85, 3, 0, 0.28]], 0.85],
	['compact', 2525, [3, 0, 0.39], [[0.92, 4, 1, 0.27], [0.85, 3, 0, 0.28]], 0.85],
	['small', 1665, [3, 0, 0.26], [[0.92, 3, 0, 0.24], [0.85, 3, 0, 0.21]], 0.85],
	// neither does: a hole is left on as many sheets, on one more, two on one more; or none, but the pictures lose more, or less by 0.03, which is not enough
	['tall', 1561, [2, 0, 0.27], [[0.92, 2, 1, 0], [0.85, 2, 1, 0]], false],
	['short', 1514, [2, 0, 0.15], [[0.92, 3, 1, 0], [0.85, 3, 1, 0]], false],
	['compact', 226, [2, 0, 0.17], [[0.92, 3, 1, 0], [0.85, 3, 2, 0]], false],
	['tall', 414, [4, 0, 0.19], [[0.92, 4, 0, 0.28], [0.85, 4, 0, 0.28]], false],
	['long', 1773, [2, 0, 0.24], [[0.92, 3, 1, 0.04], [0.85, 2, 0, 0.28]], false],
	['short', 2127, [3, 0, 0.36], [[0.92, 3, 0, 0.33], [0.85, 3, 0, 0.33]], false],
	// (where a picture had saved the last sheet, and where nothing had)
	['compact', 553, [2, 0, 0.38], [[0.92, 3, 1, 0], [0.85, 3, 1, 0]], false],
	['compact', 1209, [3, 0, 0.26], [[0.92, 3, 1, 0], [0.85, 3, 1, 0]], false],
	// a hole is left, and 0.92 leaves none, but with a picture above that gives: 0.85 is asked whether it does without. Its pictures lose less
	['tall', 399, [4, 1], [[0.92, 3, 0, 0.49], [0.85, 3, 0, 0.45]], 0.85],
	['large', 306, [5, 1], [[0.92, 4, 0, 0.26], [0.85, 4, 0, 0.16]], 0.85],
	// or they lose as much, or more; or it leaves a hole, on as many sheets as there were or on more: the page of 0.92 is kept, made again
	['compact', 364, [7, 1], [[0.92, 7, 0, 0.65], [0.85, 7, 0, 0.65]], 0.92],
	['tall', 248, [2, 1], [[0.92, 1, 0, 0.27], [0.85, 1, 0, 0.29]], 0.92],
	['tall', 2183, [5, 1], [[0.92, 5, 0, 0.28], [0.85, 5, 1, 0.16]], 0.92],
	['short', 404, [5, 1], [[0.92, 4, 0, 0.72], [0.85, 5, 2, 0.12]], 0.92],
	['compact', 745, [3, 1], [[0.92, 3, 0, 0.35], [0.85, 4, 2, 0]], 0.92],
	// (and a picture gives for the last sheet of the page that is kept)
	['small', 1541, [4, 2], [[0.92, 4, 0, 0.54], [0.85, 5, 2, 0.25]], 0.92, [0.899, 3]],
];

/** The pages of PAGES and more as the lot has them, each settled so: [{ name, make, rest (the page before), now, before (without()), rule (byTheRule() for it), alone (a page for every try of the rule), kept (keptFrom(), or null) }]. */
const pages = (() => {
	let seen = null;
	const one = (set, seed) => {
		const make = () => pageOf(blocksOf(set, seed), SETS[set].options);
		const p = make();
		const rest = wholePage(p.doc);
		const now = settled(p);
		const before = without(make());
		const alone = [];
		const rule = byTheRule({ factor: before.spaces, ...before.came }, (factor, givers) => {
			alone.push(fromSpaces(make(), factor, givers));
			return alone.at(-1).came;
		});
		return { name: `${set} ${seed}`, make, rest, now, before, rule, alone, kept: rule.kept ? keptFrom(make, rule.kept, rule.givers) : null };
	};
	return () => {
		seen = seen || [...PAGES, ...['short', 'tall'].flatMap((set) => Array.from({ length: 12 }, (_, k) => [set, k + 1]))].map(([set, seed]) => one(set, seed));
		return seen;
	};
})();

test('(the pages tell every ending there is, and what each try has to come to)', () => {
	const seen = pages().slice(0, PAGES.length).map(({ name, now, before, rule, alone, kept }) => {
		const tries = alone.map((one) => [one.factor, ...inShort(one)]);
		return [name, inShort(before), now.step && tries, now.step && rule.kept, ...(kept && kept.gives !== null ? [kept.gives] : [])];
	});
	assert.deepEqual(seen, PAGES.map(([set, seed, ...wants]) => [`${set} ${seed}`, ...wants]));
	const others = pages().slice(PAGES.length);
	const [holed, kept] = [others.filter(({ before }) => before.holes > 0), others.filter(({ now }) => now.step && now.step.kept)];
	// (tall 6 has none any more: on its sheet 4 the picture of 634 px stands before a heading and a picture of 268 that miss the sheet by 634 + 26.67 + 40.8 + 10.67
	// + 268 - 879 = 101.13 px, and gives 103. It is asked for that, in vain)
	assert.deepEqual([holed.length, kept.length, others.filter(({ now }) => now.step && !now.step.holes).map(({ name }) => name)], [10, 3, ['tall 6']], 'pages with a hole and pages kept, among the others, and those asked without a hole');
});

/**
 * The tries that are told and not made, by the page: the asking about its last sheet had settled the page at that factor, and the page so is no better than the one the try is held against (lastsheet.js, NOTHING SETTLED TWICE: "it is told as `known:
 * true`, and what it would have cost is left for the next factor"). Compact 1485 has no hole and ends 172 px down its last sheet: settled at both factors for that, in vain. The try at 0.92 is made all the same: a picture above a block gave for a hole
 * of the page that stands, and a try without such pictures is another page than the asking's. It is kept, and the one at 0.85 is no better than it.
 */
const KNOWN = Object.freeze({ 'compact 1485': [0.85] });
const knownOf = (name) => KNOWN[name] || [];

test('the step says the page that stood, each try as its spaces make it by themselves, and the better page that is kept: a try that the asking about the last sheet has made before with the others, and as `known`', () => {
	for (const [name, factors] of Object.entries(KNOWN)) {
		const { before, now } = pages().find((page) => page.name === name);
		assert.ok(factors.every((factor) => before.last.afresh.at.includes(factor)), `${name}: the ground: the asking about its last sheet settled it there`);
		assert.deepEqual([now.last, before.holes, before.came.borrowed], [before.last, 0, true], name);
	}
	for (const { name, now, before, rule, alone } of pages()) {
		const tried = alone.map(({ factor, sheets, holes }) => ({ factor, sheets, holes, ...(knownOf(name).includes(factor) ? { known: true } : {}) }));
		const { why, ...said } = now.step || {};
		assert.deepEqual(now.step && said, tried.length ? { holes: before.holes, sheets: before.sheets, tried, kept: rule.kept } : null, name);
		if (before.holes) assert.equal(why, tried.length && !rule.kept ? 'no page with fewer holes' : undefined, name);
		assert.equal(now.spaces, rule.kept || before.spaces, name);
	}
});

test('no page takes a sheet more for it, and none has a hole more: as its result says, and as its sheets lie', () => {
	let [fewer, without, asMany] = [0, 0, 0];
	for (const { name, now, before, alone } of pages()) {
		for (const { p, sheets, holes } of [now, before]) assert.deepEqual([p.lay().sheets, openFeet(p)], [sheets, holes], name);
		assert.ok(now.sheets <= before.sheets, `${name}: ${before.sheets} sheets, now ${now.sheets}`);
		assert.ok(now.holes <= before.holes, `${name}: ${before.holes} holes, now ${now.holes}`);
		// (a page that had no hole: a sheet goes, or its pictures lose less. One with as many holes: lastsheet.js, WITH AS MANY HOLES, "kept only where the page it is held against ends on a few lines and it is the BETTER PAGE")
		const { came } = (now.step && now.step.kept && alone.find(({ factor }) => factor === now.step.kept)) || now;
		const as = before.holes > 0 && came.holes === before.holes && before.came.little && came.sheets < before.came.sheets && isCheaper(came, before.came);
		const better = as || (before.holes ? came.holes < before.holes : now.sheets < before.sheets || now.came.lost < before.came.lost - 0.03);
		assert.equal(better, now.spaces !== before.spaces, `${name}: its spaces give where a hole goes for it, or a picture above a block has its size again, or its end of a few lines at no price in holes, and only there`);
		fewer += before.holes - now.holes;
		without += better && !before.holes ? 1 : 0;
		asMany += as ? 1 : 0;
	}
	assert.ok(fewer > 20 && without > 5 && asMany > 1, `${fewer} holes fewer in all, ${without} pages without a hole that are better, ${asMany} with as many holes on fewer sheets`);
});

/** Two settles of a page say and leave the same, to the letter. */
function assertSame(one, other, name) {
	assert.equal(one.page, other.page, `${name}: the page`);
	assert.equal(one.facts, other.facts, `${name}: the result`);
	assert.deepEqual(one.told, other.told, `${name}: what is told of wide pieces`);
}

test('as they were drawn, with the picture that gives for the block under it, the pages of CHANGED end on no sheet more with no hole more, from spaces no smaller', () => {
	const better = { sheets: 0, holes: 0, spaces: 0 };
	for (const name of Object.keys(CHANGED)) {
		const [set, seed] = name.split(' ');
		const page = (how) => settled(pageOf(blocksOf(set, Number(seed), how), SETS[set].options));
		const [given, not] = [page({ asDrawn: true }), page()];
		const tried = ({ p }) => p.log.read().steps.filter((step) => step.name === 'holes').flatMap(({ data }) => data.tried || []).filter(({ how, stays }) => how === 'a picture above gives' && stays).length;
		assert.deepEqual([tried(given) > 0, tried(not)], [true, 0], `${name}: a picture gives as it was drawn, and none as it is changed`);
		assert.ok(given.sheets <= not.sheets && given.holes <= not.holes && given.spaces >= not.spaces, `${name}: ${[given.sheets, given.holes, given.spaces]}, without the picture ${[not.sheets, not.holes, not.spaces]}`);
		for (const what of Object.keys(better)) better[what] += given[what] !== not[what] ? 1 : 0;
		assert.deepEqual([given.p.lay().sheets, openFeet(given.p)], [given.sheets, given.holes], `${name}: as its result says`);
	}
	assert.ok(Object.values(better).every((times) => times > 0), `each of the three is better on one of them: ${JSON.stringify(better)}`);
});

test('a page without a hole is not asked where no picture above a block gave for one, and nor is one whose spaces gave all they may for its last sheet: the same page, at the same cost', () => {
	const costs = ({ measures, layouts, rounds }) => ({ measures, layouts, rounds });
	const asked = pages().filter(({ now }) => now.step === null);
	for (const { name, now, before } of asked) {
		assertSame(now, before, name);
		assert.deepEqual([now.spaces, costs(now.result)], [before.spaces, costs(before.result)], name);
	}
	assert.deepEqual([asked.filter(({ before }) => !before.holes).length, asked.filter(({ before }) => before.holes).map(({ name }) => name)], [13, ['long 1252']]);
	assert.ok(asked.every(({ before }) => before.holes || !before.came.borrowed), 'no picture above gave on any of them');
});

test('a page that is kept is, to the letter, the page its spaces make by themselves, also where it was made again after a later try, and with a picture drawn smaller where that saves its last sheet', () => {
	for (const { name, now, alone, kept } of pages()) {
		if (!kept) continue;
		assertSame(now, kept, name);
		if (!kept.gives) assertSame(now, alone.find(({ factor }) => factor === now.step.kept), `${name}, where no picture gives`);
	}
});

test('the page that is kept is asked about its last sheet where that holds little: a picture alone gives for it, for a sheet less and no hole more, and its spaces stay as they were kept', () => {
	for (const { name, now, alone, kept } of pages()) {
		if (!kept) {
			assert.equal(now.ended, null, `${name}: nothing was kept, and nothing is asked once more`);
			continue;
		}
		const own = alone.find(({ factor }) => factor === now.step.kept);
		const { used } = own.p.lay();
		assert.equal(now.ended === null, used.length < 2 || used.at(-1) > LITTLE * own.p.H, `${name}: asked where its last sheet holds little, and only there`);
		if (!now.ended) continue;
		const { saved, scale, to, why, sheets, held, factor } = now.ended;
		assert.deepEqual([sheets, held, factor], [own.sheets, Math.round(used.at(-1)), undefined], `${name}: what is said of that sheet, and no factor: its spaces are not asked`);
		assert.deepEqual([saved, saved ? [scale, to] : why], kept.gives ? [true, kept.gives] : [false, 'the spaces have given already'], name);
		// (the page the step tells is the one its steps left: what a picture gives after that is told of the last sheet)
		assert.deepEqual([now.sheets, now.holes, now.spaces], [kept.gives ? own.sheets - 1 : own.sheets, own.holes, now.step.kept], name);
	}
});

test('where no try is better the page that stood is there again, to the letter, and its result says what it said', () => {
	let vain = 0;
	for (const { name, now, before } of pages()) {
		if (!now.step || now.step.kept) continue;
		vain += 1;
		assertSame(now, before, name);
		assert.deepEqual([now.spaces, now.last], [before.spaces, before.last], name);
	}
	assert.ok(vain > 15, `${vain} pages were tried in vain`);
});

test('no settle is made in the dark while a hole is left: the tries settle the page at those very factors, for the sheet as well as for the hole; with no hole left they are made at once', () => {
	// lastsheet.js > WHERE HOLES ARE LEFT: "And no settle is made in the dark while a hole is left: the tries settle the page at those very factors anyway, for the sheet and for the hole."
	const [tried, kept, atOnce] = [[], [], []];
	for (const { name, now, before } of pages()) {
		const { last, step } = now;
		if (!last || last.saved || last.why !== 'the least factor saves no sheet') continue;
		assert.equal(last.factor, HOLE_FACTORS.at(-1), name);
		if (before.holes) {
			assert.deepEqual(['afresh' in last, Boolean(step.tried)], [false, true], `${name}: none, and the tries`);
			assert.deepEqual(step.tried.map(({ factor }) => factor), HOLE_FACTORS.slice(0, step.tried.length), name);
			(step.kept ? kept : tried).push(name);
		} else {
			assert.deepEqual(last.afresh.at, HOLE_FACTORS, `${name}: with no hole left`);
			atOnce.push(name);
		}
	}
	assert.ok(kept.length >= 6 && tried.length >= 2 && atOnce.length >= 2, `kept ${kept.length}: ${kept}; tried in vain ${tried.length}: ${tried}; made at once ${atOnce.length}: ${atOnce}`);
});

test('the tries cost what such settles cost by themselves and one look more, a layout more where a page is made again, and what asking about the last sheet of the page that is kept costs; one that is known costs nothing', () => {
	// One measure more: the look that counts the sheets of the page that stood. A try ends with such a look too, where a settle by itself ends
	// with the measure that describes the page. A look reads the layout that stands, so it lays nothing out; the page that is made again from
	// its notes is laid out once more, to be described. A page that is kept is looked at once more, for its last sheet; and where a picture
	// gives for that the holes and the numbers are asked again (another picture may grow by what came free: a look more) and the page looked at.
	// A try that is known is not made: no settle, no look, and the page of the try before it stands as it was.
	const all = (list, name) => list.reduce((sum, { result }) => sum + result[name], 0);
	for (const { name, now, before, alone: tries, kept } of pages()) {
		if (!now.step) continue;
		const alone = tries.filter(({ factor }) => !knownOf(name).includes(factor));
		const again = now.step.kept !== alone.at(-1).factor;
		const asking = kept ? kept.asking : { measures: 0, rounds: 0, layouts: 0 };
		assert.deepEqual(
			costOf(now.result),
			{
				measures: all([before, ...alone], 'measures') + 1 + asking.measures,
				rounds: all([before, ...alone], 'rounds') + asking.rounds,
				layouts: all([before, ...alone], 'layouts') + (again ? 1 : 0) + asking.layouts,
			},
			name,
		);
		const since = now.whys.slice(now.whys.lastIndexOf('spaces') + 1).join(' ');
		assert.match(since, !kept ? /^final$/ : kept.gives ? /^last holes (grow )?number last final$/ : /^last final$/, `${name}: what is measured after the tries`);
	}
});

test('a page that is counted again is made from its notes, with no try made twice, and leaving it gives the page back whole', () => {
	for (const { name, rest, now } of pages()) {
		const { p } = now;
		const second = settled(p);
		assertSame(second, now, name);
		assert.deepEqual([second.result.again, second.spaces, second.step, second.last, second.result.measures, second.result.layouts], [true, now.spaces, null, null, 2, 1], name);
		// (and in a later stay, on a ledger of its own)
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc), rest, name);
	}
});

/**
 * A page of one hole, px by px (Letter: 879 px a sheet; a line of 20 px, 12 px under a block, the closing lines 40 px under a space of 26.67).
 * Sheet 1 holds four texts of 31 lines: 620 + 3 x 12 = 656 px. 223 are free, 0.254 of the sheet: a hole, where the picture does not come back.
 * It stands 12 px under the last text and has to leave 3 px at the foot (holes.js > FOOT_LEAST), and the four spaces of 12 px on that sheet give a
 * quarter of themselves less one px (SQUEEZE_MOST, SQUEEZE_SLACK): 223 - 12 - 3 + 11 = 219 px. At 0.72 of its size, the least there is (FIT_MIN), a
 * picture of 219 / 0.72 = 304.2 px does it.
 *   With the spaces at f, the type and the leading are at t = 1 - (1 - f) / 5: a line is 20 x t x t, a space 12 x f.
 *     0.92   t 0.984   31 lines of 19.365, 3 spaces of 11.04: 633.44   245.56 free - 11.04 - 3 + 10.04 = 241.56   / 0.72 = 335.5 px
 *     0.85   t 0.97    31 lines of 18.818, 3 spaces of 10.2: 613.96    265.04 free - 10.2 - 3 + 9.2 = 261.04      / 0.72 = 362.6 px
 * The other two texts and the closing lines are on sheet 2, with the picture or without it.
 */
const HOLE_PAGE = (picture) => pageOf([...words(8, 8, 8, 7), ['picture', picture], ...words(9, 9)]);

test('a hole that the page\'s own spaces leave is closed at the first factor that brings the picture back, to the px', () => {
	const seen = [304, 305, 335, 336, 362, 363].map((picture) => {
		const { sheets, holes, spaces, step } = settled(HOLE_PAGE(picture));
		return [picture, triesOf(step), spaces, [sheets, holes]];
	});
	assert.deepEqual(seen, [
		[304, null, 1, [2, 0]],
		[305, [[0.92, 2, 0]], 0.92, [2, 0]],
		[335, [[0.92, 2, 0]], 0.92, [2, 0]],
		[336, [[0.92, 2, 1], [0.85, 2, 0]], 0.85, [2, 0]],
		[362, [[0.92, 2, 1], [0.85, 2, 0]], 0.85, [2, 0]],
		[363, [[0.92, 2, 1], [0.85, 2, 1]], 1, [2, 1]],
	]);
});

/**
 * Two holes: the same four texts, a block of one piece, two texts of 11 lines in all, a picture, and four texts of 9 lines, which take a sheet to themselves with
 * the closing lines (822.67 px), and two where the picture stands above them.
 *   A first block of 400 px never comes back, as it holds no picture. (A picture of 400 px would not either; but it would give for the second one:
 *     holes-giver.test.mjs.) Sheet 2 then holds 400 + 220 + 2 x 12 = 644 px, 235 are free (0.267), and three spaces are on it:
 *     235 - 12 - 3 + 8 = 228, / 0.72 = 316.7 px for the picture. At 0.92 635.1 px, 243.9 free: 237.14, 329.4 px. At 0.85 627.4, 251.6 free: 245.05, 340.3.
 *   A picture of 350 px in its place comes back at 0.85 alone (335.5 and 362.6 px, above). Until then 285 px of sheet 2 are free, 0.32 of it, and from 0.3 on the least
 *     share slides (holes.js > SLIDE_FROM): 0.72 - 0.12 x 0.02 / 0.2 = 0.708. So 285 - 15 + 8 = 278 px do for a second of 392.7 px. At 0.92 293.9 px
 *     are free (0.33, a share of 0.702): 287.14, 409 px. At 0.85 the first is gone from sheet 2, and the second fits there as it is. (The first gives nothing for
 *     a second one of 392 to 410 px, which misses the sheet by 119 px or more: it has 0.28 of its 350 to give, 98 px.)
 */
const twoHoles = (first, second) => [...words(8, 8, 8, 7), [first === 350 ? 'picture' : 'piece', first], ...words(6, 5), ['picture', second], ...words(9, 9, 9, 9)];
const TWO_HOLES = (first, second) => pageOf(twoHoles(first, second));

test('of two holes one is closed at the mildest factor that does it, and a stronger one is taken where it closes the other as well', () => {
	const seen = [[400, 316], [400, 317], [400, 329], [400, 330], [400, 340], [400, 341], [350, 392], [350, 393], [350, 408], [350, 410]].map(([first, second]) => {
		const before = without(TWO_HOLES(first, second));
		const { sheets, holes, spaces, step } = settled(TWO_HOLES(first, second));
		return [first, second, [before.sheets, before.holes], triesOf(step), spaces, [sheets, holes]];
	});
	assert.deepEqual(seen, [
		[400, 316, [3, 1], [[0.92, 3, 1], [0.85, 3, 1]], 1, [3, 1]], // the second comes back by itself: no factor does more
		[400, 317, [4, 2], [[0.92, 3, 1], [0.85, 3, 1]], 0.92, [3, 1]], // as good at 0.85: the milder page stands
		[400, 329, [4, 2], [[0.92, 3, 1], [0.85, 3, 1]], 0.92, [3, 1]],
		[400, 330, [4, 2], [[0.92, 4, 2], [0.85, 3, 1]], 0.85, [3, 1]],
		[400, 340, [4, 2], [[0.92, 4, 2], [0.85, 3, 1]], 0.85, [3, 1]],
		[400, 341, [4, 2], [[0.92, 4, 2], [0.85, 4, 2]], 1, [4, 2]],
		[350, 392, [3, 1], [[0.92, 3, 1], [0.85, 3, 0]], 0.85, [3, 0]],
		[350, 393, [4, 2], [[0.92, 3, 1], [0.85, 3, 0]], 0.85, [3, 0]], // better at 0.92, better still at 0.85
		[350, 408, [4, 2], [[0.92, 3, 1], [0.85, 3, 0]], 0.85, [3, 0]],
		[350, 410, [4, 2], [[0.92, 4, 2], [0.85, 3, 0]], 0.85, [3, 0]],
	]);
});

/**
 * A hole whose closing sets the sheets behind it otherwise: the same four texts and a picture of 320 px, which 0.92 brings back; a text of 25 lines,
 * pictures of 180 and 676 px; then one of `last` px and a text of 20 lines.
 *   As it stands the picture of 320 px and the text of 25 lines take sheet 2, the two pictures sheet 3 (180 + 12 + 676 px). With the first one back on
 *     sheet 1 the one of 180 px follows the text on sheet 2 and the one of 676 px has sheet 3 to itself. At either factor less than a quarter of both
 *     is free (0.207 to 0.231 of a sheet): no hole, and no room for the next picture.
 *   So the last picture begins sheet 4 whatever is done. Under it stand 20 lines, two spaces and the closing lines, which a settle draws up to 12 px:
 *     as it stands   last + 400 + 2 x 12 + 52 = last + 476         403 px at most; a taller one the last sheet's own step draws smaller: four sheets
 *     0.92           last + 387.3 + 2 x 11.04 + 52 = last + 461.4  417 px, or there is a fifth sheet
 *     0.85           last + 376.4 + 2 x 10.2 + 52 = last + 448.8   430 px
 */
const SHEET_MORE = (last) => pageOf([...words(8, 8, 8, 7), ['picture', 320], ...words(8, 8, 9), ['picture', 180], ['picture', 676], ['picture', last], ...words(10, 10)]);

test('a page without a hole is no better on a sheet more, and the tries go on after it: a stronger factor may do with the sheets there are', () => {
	const seen = [417, 418, 430, 431].map((last) => {
		const before = without(SHEET_MORE(last));
		const { sheets, holes, spaces, step } = settled(SHEET_MORE(last));
		return [last, [before.sheets, before.holes], triesOf(step), spaces, [sheets, holes]];
	});
	assert.deepEqual(seen, [
		[417, [4, 1], [[0.92, 4, 0]], 0.92, [4, 0]],
		[418, [4, 1], [[0.92, 5, 0], [0.85, 4, 0]], 0.85, [4, 0]],
		[430, [4, 1], [[0.92, 5, 0], [0.85, 4, 0]], 0.85, [4, 0]],
		[431, [4, 1], [[0.92, 5, 0], [0.85, 5, 0]], 1, [4, 1]],
	]);
});

/**
 * The page of one hole with a longer text after the picture: `count` texts of `lines` lines and one of `more`, whose end the last sheet's own step
 * brings back with the page's spaces first, at the factor in the table (lastsheet-settle.test.mjs holds what that step does).
 */
const LAST_FIRST = (picture, count, lines, more) => pageOf([...words(8, 8, 8, 7), ['picture', picture], ...words(...Array(count).fill(lines), more)]);

test('under a factor that saved the last sheet those are tried that stand two hundredths under it or more, each on the page\'s own values', () => {
	// (Which of them closes the hole is reckoned above: a picture up to 335 px at 0.92, one up to 362 at 0.85.)
	const seen = [[325, 8, 7, 8], [345, 8, 7, 7], [420, 9, 6, 5], [345, 9, 6, 9], [420, 8, 7, 4], [355, 8, 7, 9], [400, 8, 7, 6], [325, 9, 7, 3]].map((page) => {
		const before = without(LAST_FIRST(...page));
		const now = settled(LAST_FIRST(...page));
		assert.deepEqual([before.last.saved, before.last.factor], [true, before.spaces], `${page}: the spaces saved its last sheet`);
		const own = tokensOf();
		const share = (name) => (SPACES.includes(name) ? now.spaces : Math.round(typeFactor(now.spaces) * 10000) / 10000);
		for (const name of [...SPACES, ...TYPE, ...LEADING]) assert.equal(now.p.html.style.getPropertyValue(name), `calc(${own.get(name)} * ${share(name)})`, `${page}: ${name}`);
		return [...page, [before.spaces, before.holes], now.step && now.step.tried.map(({ factor, holes }) => [factor, holes]), [now.spaces, now.holes]];
	});
	assert.deepEqual(seen, [
		[325, 8, 7, 8, [0.95, 1], [[0.92, 0]], [0.92, 0]],
		[345, 8, 7, 7, [0.96, 1], [[0.92, 1], [0.85, 0]], [0.85, 0]],
		[420, 9, 6, 5, [0.94, 1], [[0.92, 1], [0.85, 1]], [0.94, 1]],
		[345, 9, 6, 9, [0.935, 1], [[0.85, 0]], [0.85, 0]],
		[420, 8, 7, 4, [0.935, 1], [[0.85, 1]], [0.935, 1]],
		[355, 8, 7, 9, [0.87, 1], [[0.85, 0]], [0.85, 0]],
		[400, 8, 7, 6, [0.85, 1], null, [0.85, 1]],
		// (0.875 closed the hole by the way, up to 353 px: it is the page that stands that is asked about, and it has none)
		[325, 9, 7, 3, [0.875, 0], null, [0.875, 0]],
	]);
});

/**
 * A page that is kept at 0.85 and ends on a sheet of little, but for its last text: 15 lines, pictures of 240, 500 and 540 px, and a text of `lines` lines.
 *   The second picture finds 327 px empty, 0.372 of the sheet, and may be drawn at 0.72 - 0.12 x 0.072 / 0.2 = 0.677 of its size: 338 px, where there is room
 *     for 327 - 15. At 0.92 it may be 334.8 px and has room for 323.4, at 0.85 331.8 px and has room for 333.3: it comes back there.
 *   Sheet 2 is the picture of 540 px then, 10.2 px and the text's lines of 18.818 px, 17 of them at the most (870.1 px), and the closing lines, 66.67 px or
 *     with a small space above them 52. With 13 lines there is room for them (861.5 px), with 14 for them close (865.7), and from 15 on they go over the
 *     edge and take two lines with them, or as many as do not fit.
 *   From there on the picture gives: with `lines` lines 602.2 + 18.818 x lines - 879 px are over, and it is asked for 4 more. Of its 540 px it may give 0.28,
 *     151.2: 22 lines ask for 141.2, 23 for 160.
 *   Sheet 3 holds the text's last lines and 66.67 px. A quarter of a sheet is 219.75 px: 8 lines do not fill that (217.2, a text of 25 lines), 9 do.
 */
const KEPT_THIN = (lines) => pageOf([...words(15), ['picture', 240], ['picture', 500], ['picture', 540], ...words(lines)]);

test('the last sheet of a page that is kept is saved while its picture may give what is wanted, to the line, and is asked about up to a quarter of a sheet', () => {
	const seen = Array.from({ length: 14 }, (_, k) => k + 13).map((lines) => {
		const { sheets, holes, spaces, last, ended, step, result, p } = settled(KEPT_THIN(lines));
		assert.deepEqual([last, triesOf(step).map(([factor, , left]) => [factor, left]), spaces, holes], [null, [[0.92, 1], [0.85, 0]], 0.85, 0], `${lines} lines`);
		assert.equal(p.lay().sheets, sheets);
		return [lines, triesOf(step)[1][1], ended && [ended.held, ended.room], ended && (ended.saved ? ended.scale : false), sheets, result.tightened];
	});
	assert.deepEqual(seen, [
		// [the text's lines, sheets as its steps leave it, what the last one holds and what is free before it, the picture's share, sheets, the closing lines close]
		[13, 2, null, null, 2, false],
		[14, 2, null, null, 2, true],
		[15, 3, [104, 84], 0.982, 2, true],
		[16, 3, [104, 65], 0.947, 2, true],
		[17, 3, [104, 47], 0.912, 2, true],
		[18, 3, [104, 28], 0.877, 2, true],
		[19, 3, [104, 9], 0.843, 2, true],
		[20, 3, [123, 9], 0.808, 2, true],
		[21, 3, [142, 9], 0.773, 2, true],
		[22, 3, [161, 9], 0.738, 2, true],
		[23, 3, [180, 9], false, 3, false],
		[24, 3, [198, 9], false, 3, false],
		[25, 3, [217, 9], false, 3, false],
		[26, 3, null, null, 3, false],
	]);
	for (const lines of [16, 24]) assertSame(settled(KEPT_THIN(lines)), keptFrom(() => KEPT_THIN(lines), 0.85), `${lines} lines`);
});

/** The factor a page's spaces are drawn at now, as its root says it. */
const factorOf = (p) => Number((/ \* ([\d.]+)\)$/.exec(p.html.style.getPropertyValue(SPACES[0])) || [0, 1])[1]);

/**
 * For settled(): the page's own layouts, with `each(api)` in the place of what a reader is given, and `ms` more on the clock at the first measure
 * with the spaces at `factor`.
 */
function through(p, { factor = 1, ms = 0, each = (api) => api }) {
	let due = ms;
	return {
		standing: (...given) => {
			const layout = p.standing(...given);
			return {
				...layout,
				measure: ({ read } = {}) => {
					if (due && factorOf(p) === factor) {
						p.win.clock += due;
						due = 0;
					}
					return layout.measure({ read: read && ((api) => read(each(api))) });
				},
			};
		},
	};
}

/** The page says it holds so many elements. */
function weighing(p, count) {
	const own = p.text.querySelectorAll.bind(p.text);
	Object.defineProperty(p.text, 'querySelectorAll', { value: (selector) => (selector === '*' ? { length: count } : own(selector)) });
	return p;
}

/**
 * Blocks behind `count` sheets that take a settle many measures: 22 lines and a picture of 480 px each, which has room for (879 - 440 - 12 - 3) / 480 = 0.883
 * of its size and is drawn at that. Every one is a repair of the first steps, a look and a layout; and what comes after them begins a sheet, as
 * it would by itself.
 */
const behind = (count, blocks) => pageOf([...Array.from({ length: count }, () => [['words', 22], ['picture', 480]]).flat(), ...blocks]);

test('how many factors a page is tried at is reckoned from its weight: the measures its settle took, its sheets and its elements', () => {
	// TWO_HOLES(350, 400) leaves one hole at 0.92 and none at 0.85: a page too heavy for both stays with the one. Behind 17 sheets it is 21 sheets as it stands,
	// and the settle's steps are 39 measures: 5, and two for each of the 17 pictures. A measure is reckoned at 3 ms, 0.1 a sheet and 1 for every 1500
	// elements. What the tries may cost, 2400 ms, is two settles of 1200, so of 30.769 ms a measure: 25.669 for the elements, 38503.8 of them.
	const seen = [[17, 40000], [17, 38504], [17, 38503], [16, 40000]].map(([count, elements]) => {
		const make = () => weighing(behind(count, twoHoles(350, 400)), elements);
		const { step, spaces, sheets, holes, page, whys } = settled(make());
		assert.equal(whys.indexOf('last'), 5 + 2 * count, 'the measures of the first steps: the look at its last sheet is not among them');
		assert.equal(page === fromSpaces(make(), step.kept).page, true, `${count} sheets, ${elements} elements: the page of the factor that is kept`);
		return [count, elements, step.sheets, triesOf(step), step.untried, step.cost, [spaces, sheets, holes]];
	});
	assert.deepEqual(seen, [
		[17, 40000, 21, [[0.92, 20, 1]], [0.85], 1239, [0.92, 20, 1]],
		[17, 38504, 21, [[0.92, 20, 1]], [0.85], 1200, [0.92, 20, 1]],
		[17, 38503, 21, [[0.92, 20, 1], [0.85, 20, 0]], undefined, undefined, [0.85, 20, 0]],
		// (a sheet fewer and its two measures: 37 of 31.667 ms, 1171.7)
		[16, 40000, 20, [[0.92, 19, 1], [0.85, 19, 0]], undefined, undefined, [0.85, 19, 0]],
	]);
	assert.deepEqual([settleCost(39, 38503, 21) <= HOLE_TIME / 2, settleCost(39, 38504, 21) > HOLE_TIME / 2], [true, true]);
});

test('and by no clock: a try may take hours, and the page is the one it is in no time', () => {
	const HOURS = 5 * 3600 * 1000;
	for (const [name, make] of [['one hole', () => HOLE_PAGE(340)], ['two holes', () => TWO_HOLES(350, 400)], ['a last sheet to save', () => KEPT_THIN(18)], ['heavy', () => weighing(behind(17, twoHoles(350, 400)), 40000)]]) {
		const quick = settled(make());
		for (const factor of [1, 0.92, 0.85]) {
			const p = make();
			const slow = settled(p, through(p, { factor, ms: HOURS }));
			if (quick.step.tried.some((one) => one.factor === factor)) assert.ok(slow.result.ms >= HOURS, `${name}: hours at ${factor}`);
			assertSame(slow, quick, `${name}, slow at ${factor}`);
			assert.deepEqual([slow.step, slow.last, slow.ended, slow.spaces, costOf(slow.result)], [quick.step, quick.last, quick.ended, quick.spaces, costOf(quick.result)], `${name}, slow at ${factor}`);
		}
	}
});

/**
 * Two pages whose contents list has a sheet number: of one hole that both factors close, and of two, the first of which, before a block that holds no picture,
 * neither closes and the second either (its picture may be 329 px tall as the page stands, 342 at 0.92 and 354 at 0.85).
 */
const NUMBERED = () => pageOf([['contents', ['part-1']], ...words(7, 8, 8, 6), ['picture', 330], ['heading', 'part-1'], ...words(9, 9)]);
const NUMBERED_TWO = () => pageOf([['contents', ['part-1']], ...words(7, 8, 8, 6), ['piece', 400], ['heading', 'part-1'], ...words(8), ['picture', 336], ...words(9, 9, 9, 9)]);

/** For settled(): at these factors no round finds the number that the one before it wrote, so the settle does not end firm. */
function restlessAt(p, factors, more = {}) {
	let n = 100;
	return through(p, { ...more, each: (api) => (factors.includes(factorOf(p)) ? { ...api, textSheetOf: () => (n += 1) } : api) });
}

test('a try that does not end firm is not kept, whatever it closed; the next factor is tried, and a page kept before it is made again', () => {
	const seen = [[NUMBERED, []], [NUMBERED, [0.92]], [NUMBERED, [0.92, 0.85]], [NUMBERED_TWO, []], [NUMBERED_TWO, [0.85]]].map(([make, factors]) => {
		const p = make();
		const now = settled(p, restlessAt(p, factors));
		const { tried, kept } = now.step;
		assertSame(now, kept ? fromSpaces(make(), kept) : without(make()), `${factors}`);
		return [tried, kept, [now.sheets, now.holes]];
	});
	const [no, yes] = [(factor) => ({ factor, firm: false }), (factor, sheets, holes) => ({ factor, sheets, holes })];
	assert.deepEqual(seen, [
		[[yes(0.92, 2, 0)], 0.92, [2, 0]],
		[[no(0.92), yes(0.85, 2, 0)], 0.85, [2, 0]],
		[[no(0.92), no(0.85)], false, [2, 1]],
		[[yes(0.92, 3, 1), yes(0.85, 3, 1)], 0.92, [3, 1]],
		[[yes(0.92, 3, 1), no(0.85)], 0.92, [3, 1]],
	]);
	// (and a page that does not end firm as it stands is not asked: nothing says what it would be held against)
	const p = NUMBERED();
	const result = settle(p.ctx, restlessAt(p, [1, 0.92, 0.85]));
	assert.deepEqual([result.converged, result.holes.left.length, result.spaces, p.log.read().steps.filter(({ name }) => name === 'spaces').length], [false, 1, undefined, 0]);
});

test('a try that does not end firm is a try like any other, however long it took: the next factor is tried where there is one', () => {
	// (A settle that does not end firm has made all of its ten rounds: the dearest try there is.)
	const p = NUMBERED();
	const now = settled(p, restlessAt(p, [0.92], { factor: 0.92, ms: 3600 * 1000 }));
	assert.deepEqual([now.step.tried, now.step.kept, 'untried' in now.step], [[{ factor: 0.92, firm: false }, { factor: 0.85, sheets: 2, holes: 0 }], 0.85, false]);
	assertSame(now, fromSpaces(NUMBERED(), 0.85), 'the page of the next factor');
	// and where the page is too heavy for the next, it is left out for that and nothing else is said of it: the page that stood
	const many = () => weighing(pageOf([['contents', ['part-1']], ...Array.from({ length: 17 }, () => [['words', 20], ['picture', 480]]).flat(), ...words(8, 8, 8, 7), ['picture', 345], ['heading', 'part-1'], ...words(9, 9)]), 40000);
	const heavy = many();
	const one = settled(heavy, restlessAt(heavy, [0.92]));
	assert.deepEqual([one.step.tried, one.step.untried, one.step.kept], [[{ factor: 0.92, firm: false }], [0.85], false]);
	assertSame(one, without(many()), 'the page that stood');
});

test('what is told of a table too wide for the page is what holds on the page that stands, whichever was tried last', () => {
	// A table of 70 em: 0.806 of its size makes it as wide as the text. It is as wide as its type is large, so 0.806 / 0.984 = 0.819 does at 0.92, and
	// 0.806 / 0.97 = 0.831 at 0.85. The last page is one whose spaces at 0.95 saved its last sheet first: the type at 0.99, the table at 0.814. (Kept
	// upright by the reader against the option, where there is one: that is told too.)
	const withTable = (second) => [...words(8, 8, 8, 7), ['piece', 400], ...words(6, 5), ['picture', second], ...words(9), ['table', 70], ...words(9, 9)];
	const lastFirst = [...words(8, 8, 8, 7), ['picture', 420], ['table', 70], ...words(7, 7, 7, 7, 7, 7, 7, 7)];
	for (const [options, hand] of [[{}, []], [{ wide: 'landscape', turned: ['!/table[1]'] }, ['!/table[1]']]]) {
		const seen = [withTable(320), withTable(335), withTable(345), lastFirst].map((blocks, i) => {
			const make = () => pageOf(blocks, options);
			const now = settled(make());
			assertSame(now, now.step.kept ? fromSpaces(make(), now.step.kept) : without(make()), `page ${i + 1}`);
			// (and again in a later stay)
			const { p } = now;
			p.ctx.ledger.restore();
			p.ctx = p.view.contextFor({ paper: 'letter', ...options });
			const later = settled(p);
			assert.deepEqual([later.result.again, later.spaces], [true, now.spaces], `page ${i + 1}`);
			assertSame(later, now, `page ${i + 1}, a later stay`);
			const { portrait } = now.told.pieces.find(({ kind }) => kind === 'table').scale;
			return [now.step.tried.map(({ factor }) => factor), now.step.kept, now.spaces, portrait, now.told.hand];
		});
		assert.deepEqual(seen, [
			[[0.92, 0.85], 0.92, 0.92, 0.819, hand],
			[[0.92, 0.85], 0.85, 0.85, 0.831, hand],
			[[0.92, 0.85], false, 1, 0.806, hand],
			[[0.92, 0.85], false, 0.95, 0.814, hand],
		]);
	}
});

test('a page with a piece on a landscape sheet is left with its hole, and so is one of over 40000 elements, and where holes are not to be closed nothing is asked', () => {
	const withTable = (options) => pageOf([...words(8, 8, 8, 7), ['picture', 320], ...words(9), ['table', 80], ...words(9)], options);
	const upright = settled(withTable({ wide: 'landscape', turned: ['!/table[1]'] }));
	assert.deepEqual([upright.spaces, upright.holes], [0.92, 0], 'upright, the same page gives');
	const turned = settled(withTable({ wide: 'landscape' }));
	assert.deepEqual([turned.result.turned.length, turned.step, turned.spaces, turned.holes], [1, null, 1, 1]);
	assertSame(turned, without(withTable({ wide: 'landscape' })), 'turned');

	const heavy = (count) => weighing(HOLE_PAGE(320), count);
	assert.equal(settled(heavy(40000)).spaces, 0.92);
	const left = settled(heavy(40001));
	assert.deepEqual(left.step, { holes: 1, kept: false, why: 'too heavy', elements: 40001 });
	const plain = without(heavy(40001));
	assertSame(left, plain, 'heavy');
	assert.equal(left.result.measures, plain.result.measures, 'and nothing is looked at for it');

	const off = settled(pageOf([...words(8, 8, 8, 7), ['picture', 320], ...words(9, 9)], { holes: 'off' }));
	assert.deepEqual([off.step, off.spaces, openFeet(off.p)], [null, 1, 1]);
});
