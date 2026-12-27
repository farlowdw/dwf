/**
 * settle-again-holes.test.mjs: a settled page made again (../measure/settle.js, SETTLED AGAIN in its header) where
 * the first settle had something to repair: a picture drawn smaller, a sheet squeezed, a listing or a box let break
 * (holes.js), a thin last sheet saved by the page's spaces or by a picture (lastsheet.js, with settle.js's
 * settleSteps and settleMore), a hole that nothing closed and that smaller spaces do (lastsheet.js > fewerHoles) and
 * the last sheet of that page saved by a picture, the head of a table drawn in a listing said again (heads.js). And that a last sheet and smaller spaces tried in vain leave
 * nothing behind, that pages made at random are made again as they were, and what the repairs themselves promise of a
 * page the settle looks over more than once.
 * On pages with a small layout of their own (t2-paper.mjs). When a page is made again and when not:
 * settle-again.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/settle-again-holes.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   Each page below was made as small as it goes while it still takes its path through the settle, so a changed
 *   limit (holes.js, lastsheet.js) can send it another way: the first lines of its test say which way it took, and
 *   fail first. made() in t2-paper.mjs shows where every block fell, view.log what the settle found.
 *   A page that ends with a hole left is settled afresh from smaller spaces, at 0.92 and then at 0.85, and the first with
 *   fewer holes is what is printed. So is one without a hole, where a picture above a block gave for it: without such a picture then, for a
 *   sheet less or for pictures that lose less. A page here whose hole is to stay has it larger than the spaces can close: its comment
 *   says by how much. A page may come to end on a line alone for it, a bare end the page before had not: that a try which closes a hole is kept with one, and that the picture which gives for that line is asked for it next, is
 *   what the first three pages of "a page kept from smaller spaces for its hole, whose own last sheet a picture saves then" are for (lastsheet.js, NO NEW BARE END; told-again.test.mjs has the first of them as well). The page that is kept is asked about its own last sheet: lastSheetsOf(view) tells what was said of it from what
 *   was said of the page before. And where a page with a hole left ends on a sheet that holds little, no settle that no look vouches for is made for that sheet: those two settles
 *   are made for the hole, and one with as many holes is kept as well where it is the better page (lastsheet.js > WITH AS MANY HOLES). What waits for them is the spaces with a list of addresses in columns
 *   alone, and no page here has such a list: nothing is asked late.
 *   The random pages: randomBlocks(); PE_PAGES=2000 runs that many. They begin at seed FIRST, so that every ending there is comes up at
 *   least twice among the 80 a run takes, but for those that come on one page of forty and fewer: the seeds of LENT and of AFRESH are asked for them. Where one no
 *   longer comes up the test says which, and another FIRST, or other seeds, have to be found.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKS } from '../measure/breaks.js';
import { HEAD_CLASS } from '../measure/heads.js';
import { SQUEEZE_MOST } from '../measure/holes.js';
import { FACTOR_LEAST, HOLE_FACTORS } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { comparable, factsOf, issuesOf, paperView, stepsOf } from './t2-paper.mjs';

/** One settle of a stay in a view, over the view's own layout. */
const count = (view, ctx, deps = {}) => settle(ctx, { standing: view.standing, ...deps });

/** What a settle closed, in short: which block, and how. */
const closed = (result) => result.holes.closed.map(({ el, scale, squeeze, released, gave }) => [el, { ...(scale ? { scale } : {}), ...(squeeze ? { squeeze } : {}), ...(released ? { released } : {}), ...(gave ? { gave } : {}) }]);

/** The holes a settle left, in short: the sheet, and why. */
const left = (result) => result.holes.left.map(({ sheet, why }) => [sheet, why]);

/**
 * What the first settle in a view's log said of the last sheet: { last, second, ended }, each null where nothing. `last`: of the page as its steps left it; `second`: of that page once more, where a picture saved
 * its last sheet and it ends on a few lines all the same; `ended`: of the page kept for its holes. Nothing waits for the tries against holes on a page without a list of addresses, and nothing is asked after tries that kept nothing.
 */
function lastSheetsOf(view) {
	const { steps } = view.log.read();
	const own = steps.slice(0, steps.findIndex(({ name }) => name === 'again') + 1 || steps.length);
	const at = own.findIndex(({ name }) => name === 'spaces');
	const [first, after] = [at < 0 ? own : own.slice(0, at), at < 0 ? [] : own.slice(at)].map((list) => list.filter(({ name }) => name === 'last-sheet').map(({ data }) => data));
	const [last = null, second = null] = first;
	assert.ok(first.length <= 2 && after.length <= 1, 'asked about once each');
	assert.ok(!second || Boolean(last.saved && last.picture), 'once more only where a picture had saved a sheet');
	const kept = at >= 0 && Boolean(own[at].data.kept);
	assert.ok([...first, ...after].every((step) => !('waits' in step) && !('late' in step)), 'nothing waits');
	assert.ok(kept || !after.length, 'and nothing is asked after tries that kept nothing');
	return { last, second, ended: after[0] || null };
}

/** An element's own size and spaces as the settle wrote them. */
const drawn = (el) => Object.fromEntries(['width', 'height', 'margin-top', 'margin-bottom'].map((name) => [name, el.style.getPropertyValue(name)]).filter(([, value]) => value));

/**
 * A page settled, made again in the same stay, given back, and made again in a later one: each time the page and the
 * result the first settle left, with nothing found out a second time. Returns { view, first } for what more there is
 * to say of the page, which then stands as the later stay left it.
 */
function madeAgain(blocks, options = {}) {
	const view = paperView(blocks);
	const rest = comparable(view.doc);
	const ctx = view.enter(options);
	const entered = ctx.ledger.size;
	const first = count(view, ctx);
	const page = comparable(view.doc);
	const { size } = ctx.ledger;
	assert.deepEqual([first.exact, first.converged, issuesOf(view)], [true, true, []], 'the first settle ended firm');

	const said = view.log.read().steps.length;
	const second = count(view, ctx);
	assert.deepEqual(stepsOf(view, 'again'), [{ made: true, sheets: first.sheets, changes: size - entered, measures: 2 }]);
	assert.deepEqual(view.log.read().steps.slice(said).map((step) => step.name), ['measure#1', 'measure#2', 'again'], 'no hole was looked for and no last sheet asked about');
	assert.deepEqual(factsOf(second), factsOf(first));
	assert.equal(comparable(view.doc), page);
	assert.equal(ctx.ledger.size, size);
	ctx.ledger.restore();
	assert.equal(comparable(view.doc), rest, 'leaving gives the page back to the letter');

	const later = view.enter(options);
	const third = count(view, later);
	assert.equal(third.again, true);
	assert.deepEqual(factsOf(third), factsOf(first));
	assert.equal(comparable(view.doc), page);
	later.ledger.restore();
	assert.equal(comparable(view.doc), rest);
	const last = view.enter(options);
	assert.equal(count(view, last).again, true);
	assert.equal(comparable(view.doc), page);
	assert.deepEqual([issuesOf(view), view.asked], [[], []]);
	return { view, first };
}

/** The page of a twin: `blocks` changed by `change` before anything was settled, then settled once. */
function twinOf(blocks, change) {
	const view = paperView(blocks);
	change(view);
	const ctx = view.enter();
	const only = count(view, ctx);
	return { view, ctx, only, page: comparable(view.doc) };
}

// ---------------------------------------------------------------- holes

test('a page whose holes were closed is made again with every repair as it was: a picture smaller, a sheet squeezed, a listing let break; the list of what was closed and what was left is the first settle\'s', () => {
	const { view, first } = madeAgain([{ pic: 237, wide: 493, raster: 352 }, { p: 10 }, { h2: 's1' }, { p: 9 }, { code: 17 }, { p: 12 }, { h2: 's2' }, { box: 7 }, { box: 11 }, { pic: 269, wide: 280, raster: 315 }, { p: 16 }, { code: 18, short: true }, { pic: 261, wide: 280, raster: 484 }]);
	// (0.94: the room is reckoned from the foot of the last line on the sheet, 2 px under the foot of its type)
	assert.deepEqual(closed(first), [['#s2/div[1]', { squeeze: 0.77 }], ['#s2/div[3]', { released: true }], ['#s2/img[2]', { scale: 0.94 }]]);
	assert.deepEqual([first.holes.before, left(first)], [5, [[5, 'too-small']]]);
	assert.deepEqual(drawn(view.block(12)), { width: '264px', height: '246px' });
	// (the box misses its sheet by 6 px, and there are 36 px of spaces on it)
	assert.deepEqual(drawn(view.block(7)), { 'margin-top': '9.24px', 'margin-bottom': '9.24px' });
	assert.equal(view.block(11).hasAttribute(MARKS.short), false, 'the listing let break');
});

test('a picture that needed its sheet\'s spaces as well is made again with both', () => {
	const { view, first } = madeAgain([{ pic: 185 }, { h2: 's1' }, { pic: 76 }]);
	assert.deepEqual(closed(first), [['#s1/img[1]', { scale: 0.77, squeeze: 0.75 }]]);
	assert.deepEqual([first.sheets, stepsOf(view, 'last-sheet').length], [1, 0], 'so the last sheet had nothing to save');
	assert.deepEqual(drawn(view.block(2)), { width: '385px', height: '58px', 'margin-top': '9px', 'margin-bottom': '9px' });
	assert.deepEqual(drawn(view.block(1)), { 'margin-top': '18px', 'margin-bottom': 'calc(6px - var(--pe-need, 0px))' }, 'a heading: the room it may be given is taken back by the same margin');
});

test('with the holes left as they are (the option off) nothing is repaired and nothing is asked, the first time or again', () => {
	const { first } = madeAgain([{ pic: 269, wide: 493 }, { p: 10 }, { h2: 's1' }, { p: 21 }, { box: 7 }], { holes: 'off' });
	assert.deepEqual(first.holes, { before: 0, closed: [], left: [] });
	assert.equal('spaces' in first, false);
});

// ---------------------------------------------------------------- the last sheet

/** The space token as it stands on the root, or ''. */
const token = (view) => view.doc.documentElement.style.getPropertyValue('--pe-gap');

test('a page whose last sheet was saved by its spaces is made again from the same spaces, and says the same factor', () => {
	const { view, first } = madeAgain([{ p: 8 }, { code: 10, short: true }, { h2: 's1' }, { p: 14 }, { p: 12 }, { end: true }]);
	assert.deepEqual([first.spaces, first.sheets], [0.915, 3]);
	assert.equal(token(view), 'calc(10px * 0.915)', 'the token\'s own value, once times the factor, however often the page is settled');
	assert.equal(stepsOf(view, 'last-sheet').length, 1, 'the last sheet was asked about once, by the first settle alone');
});

test('and so is one that needed the least factor, a sheet squeezed under it and the pictures of its cut rules', () => {
	const squeezed = madeAgain([{ p: 5 }, { box: 6 }, { code: 4, short: true }, { h2: 's1' }, { h2: 's2' }, { code: 14 }]);
	assert.deepEqual([squeezed.first.spaces, squeezed.first.sheets, closed(squeezed.first)], [FACTOR_LEAST, 2, [['/div[2]', { squeeze: 0.75 }]]]);
	// (the picture in the quotation is drawn smaller to stay on sheet 1, and the line under it goes over the edge)
	const cut = madeAgain([{ quote: [{ p: 8 }, { pic: 143 }, { p: 1 }] }, { p: 8 }, { h2: 's1' }, { p: 6 }, { end: true }]);
	assert.deepEqual([cut.first.spaces, cut.first.sheets, closed(cut.first)], [FACTOR_LEAST, 2, [['/img[1]', { scale: 0.91 }]]]);
	assert.equal(cut.view.block(0).hasAttribute(MARKS.cut), true);
	assert.match(cut.view.block(0).getAttribute('style'), /--pe-rule-cut: linear-gradient/, 'the cut rule has its picture');
});

test('a page kept from smaller spaces for its hole, whose own last sheet a picture saves then, is made again with both; and one whose last sheet nothing saves as it was kept, a line alone on it that was not there before', () => {
	// lastsheet.js, NOTHING SETTLED TWICE > NO NEW BARE END: "A try that leaves a hole fewer is kept with such an end: a foot left empty in the middle of the text is the worse of the two, and the last sheet of the page that is kept is asked about next
	// (a made-up page of the tests: the hole closed at 85%, a line alone on its last sheet, and a picture then gives for that line)." The first page here is that one.
	// (A sheet is 400 px, the header 40 with 20 under it, a picture has 12 above and below it, a line is 20, the closing lines 20 under a space
	// of 26.67; at 0.85 the spaces are 17, 10.2 and 8.5 under a text. A picture may be drawn at 0.72 of its size, and the spaces of its sheet
	// give a quarter of themselves less 1 px for one that needs no more: 3 px are left at the foot then.)
	// The first picture cannot give for the second, which would have to miss the sheet by less than 0.28 of the first's height; it gives for the closing lines.
	const seen = [
		// The second picture finds 400 - 261 - 12 = 127 px: with 3 at the foot and 7 of the spaces 0.704 of its 186. At 0.92 129.56 - 3 + 6.36 = 132.92 px, 0.715;
		// at 0.85 131.8 - 3 + 5.8 = 134.6, 0.7237. (It misses by 59 px, 56.4 at 0.92: 60 and 58 are asked of the 56.28 the first may give.) The closing lines stand alone
		// on a second sheet then, 46.67 px, and 5.6 are free on the first: 32 - 5.6 + 4 = 30.4 of the first picture's 201.
		[{ pic: 201 }, { pic: 186 }, { end: true }],
		// Both pictures are over for the first sheet. Under the first one 177 px of sheet 2 are free: 177 - 12 - 3 + 2 = 164, 0.7193 of the 228 of the second; at 0.92
		// 177 - 11.04 - 3 + 1.76 = 164.72, 0.7225. (It misses by 63 px, and the first may give 62.44.) The closing lines stand alone on a third sheet then, 4.72 px are
		// free on the second, and the first picture gives 32 - 4.72 + 4 = 31.28 of its 223. (A page without a hole that ends on so little is tried at 0.85 as well before it is asked: 223 + 10.2 + 164 px, and three sheets too.)
		[{ p: 14 }, { pic: 223 }, { pic: 228 }, { end: true }],
		// Under the picture of 90 and three lines the one of 245 has room for 400 - 234 - 3 + 10 = 173 px, 0.706; at 0.92 for 0.717, at 0.85 for 0.726. It has as good as
		// nothing left to give for the closing lines, which stand alone on sheet 2 then, and the one of 90 would have to give a third of its size.
		[{ pic: 90 }, { p: 3 }, { pic: 245 }, { end: true }],
	].map((blocks) => {
		const { view, first } = madeAgain(blocks);
		const { last, ended } = lastSheetsOf(view);
		const [asked] = stepsOf(view, 'spaces');
		assert.equal(last, null, 'the page as its steps left it ends on a sheet that is full enough');
		assert.deepEqual([asked.kept, first.holes.left], [first.spaces, []]);
		// (the closing lines alone are 20 px of a sheet of 400: a twentieth, which is bare. No try is told so: each of them that is kept leaves a hole fewer, or ends as the one before it did)
		assert.deepEqual([ended.held, asked.tried.some((one) => 'bare' in one)], [20, false], 'a bare end, for a hole that is closed');
		assert.equal(ended.sheets, asked.tried.find(({ factor }) => factor === asked.kept).sheets, 'what the steps of the kept page left');
		return [first.spaces, asked.tried.map(({ holes }) => holes), ended.sheets, ended.saved ? [ended.picture, ended.scale, ended.to] : ended.why, first.sheets, first.tightened];
	});
	assert.deepEqual(seen, [
		[0.85, [1, 0], 2, ['/img[1]', 0.848, 1], 1, true],
		[0.92, [0, 0], 3, ['/img[1]', 0.859, 2], 2, true],
		[0.85, [1, 0], 2, 'the spaces have given already', 2, false],
	]);
});

test('a page whose hole the picture above the block closed is made again so, and its last sheet asks another picture or none: one that gave once gives no more; smaller spaces that do no better without it leave nothing behind', () => {
	// The second picture misses its sheet by 60 + 220 + 12 + 160 - 400 = 52 px: more than the spaces give, and its own least share is 115.2 px where 112 can be had.
	// The first one gives 53 of its 220: floor(167 / 220 * 1000) = 759, 166 px. Its sheet is 398 px full then, and a line and the closing lines, 66.67, stand on the
	// second. 66 px are wanted for them (12 above the line and its 20, 12 over the closing lines drawn close and their 20, less the 2 that are free, and 4 for the
	// rounding): more than 0.28 of 160, and the first has given.
	const one = madeAgain([{ pic: 220 }, { pic: 160 }, { p: 1 }, { end: true }]);
	assert.deepEqual([one.first.sheets, closed(one.first), one.first.holes.left, one.first.spaces], [2, [['/img[2]', { gave: 0.76 }]], [], undefined]);
	assert.deepEqual([drawn(one.view.block(0)), drawn(one.view.block(1))], [{ width: '379px', height: '166px' }, {}]);
	const { last, ended } = lastSheetsOf(one.view);
	assert.deepEqual([last.saved, last.picture, last.factor, ended], [false, undefined, FACTOR_LEAST, null]);
	// It has no hole, and a picture that is none of the hole's own gave for that: smaller spaces are asked whether they do without it. At 0.92 the second has 110.56 px under the
	// first, less 3 at the foot and with 6.36 of the spaces 0.712 of its size: a hole. At 0.85 112.8 - 3 + 5.8 = 115.6 px, 0.7225: it is back at 0.72, and has lost 0.28 where
	// the first had given 0.24. No better page than this one.
	const asked = ({ view }) => stepsOf(view, 'spaces').map(({ holes, sheets, tried, kept }) => ({ holes, sheets, tried, kept }));
	assert.deepEqual(asked(one), [{ holes: 0, sheets: 2, tried: [{ factor: 0.92, sheets: 2, holes: 1 }, { factor: 0.85, sheets: 2, holes: 0 }], kept: false }]);
	// Here the first gives 50 of its 265 (it stands alone on sheet 2, 135 px are free under it, 12 + 172 are wanted): floor(215 / 265 * 1000) = 811, 214 px. The
	// closing lines stand alone on a third sheet, 2 px are free before them, and it is the second picture that gives the 32 - 2 + 4 = 34 for them: 0.802, 137 px.
	const two = madeAgain([{ p: 14 }, { pic: 265 }, { pic: 172 }, { end: true }]);
	assert.deepEqual([two.first.sheets, closed(two.first), two.first.holes.left, two.first.tightened], [2, [['/img[2]', { gave: 0.81 }]], [], true]);
	assert.deepEqual([drawn(two.view.block(1)).height, drawn(two.view.block(2)).height], ['214px', '137px']);
	const saved = lastSheetsOf(two.view).last;
	assert.deepEqual([saved.saved, saved.picture, saved.scale, saved.to], [true, '/img[2]', 0.802, 2]);
	// (without the first the second has 124.8 px at 0.85, less 3 and with 1.55 of the space over it 0.717 of its size: a hole at either factor, and three sheets again)
	assert.deepEqual(asked(two), [{ holes: 0, sheets: 2, tried: [{ factor: 0.92, sheets: 3, holes: 1 }, { factor: 0.85, sheets: 3, holes: 1 }], kept: false }]);
});

test('a listing that the picture above it keeps whole is not let break by smaller spaces to give the picture its size again', () => {
	// A picture of 100 px, 12, and a listing of 15 lines that may break where nothing else helps, 240 px, miss a sheet of 340 by 12. The picture gives 13, 0.87 of its size, and the listing ends
	// sheet 1 whole, at 399 px; the text and the closing lines are sheet 2.
	// From spaces at 0.92 and without the picture nine of its lines stay and six go over to sheet 2. As many sheets, no hole: the page is kept, for those 13 px.
	const view = paperView([{ pic: 100 }, { code: 15, short: true }, { p: 10 }, { end: true }]);
	const only = count(view, view.enter());
	assert.deepEqual([only.sheets, closed(only), view.made().filter((place) => /^div .* 2:0-/.test(place))], [2, [['/div[1]', { gave: 0.87 }]], []]);
});

test('a result says spaces only where they saved a sheet, made again or not', () => {
	const { view, first } = madeAgain([{ h2: 's1' }, { h2: 's2' }, { pic: 305 }, { p: 3 }]);
	// (246 px are free under the first heading, a hole. lastsheet.js: "no settle is made in the dark while a hole is left": the tries against it settle the page at those very factors, and keep nothing)
	const { last } = lastSheetsOf(view);
	const [against] = stepsOf(view, 'spaces');
	assert.deepEqual([last.saved, last.factor, 'afresh' in last], [false, FACTOR_LEAST, false], 'the spaces were tried on the page as it stands, and saved none');
	assert.deepEqual([against.kept, against.tried.map(({ factor }) => factor)], [false, HOLE_FACTORS]);
	assert.equal(first.sheets, 3);
	assert.equal('spaces' in first, false);
	// (and a page with no hole has them made at once: the last page of IN_VAIN)
	const free = madeAgain(IN_VAIN.at(-1).blocks);
	const [only, ...more] = stepsOf(free.view, 'last-sheet');
	assert.deepEqual([only.saved, only.afresh.at, 'waits' in only, more, stepsOf(free.view, 'spaces'), 'spaces' in free.first], [false, HOLE_FACTORS, false, [], [], false]);
});

test('a page that has grown since its spaces saved a sheet gets its own spaces back where they save none any more', () => {
	const blocks = [{ p: 4 }, { h2: 's1' }, { h2: 's2' }, { code: 5 }, { h2: 's3' }, { h2: 's4' }, { p: 3 }, { p: 2 }];
	const longer = (view) => view.block(7).setAttribute('data-lines', '12');
	const view = paperView(blocks);
	const ctx = view.enter();
	const first = count(view, ctx);
	assert.deepEqual([first.spaces, token(view)], [0.88, 'calc(10px * 0.88)']);
	longer(view);
	const second = count(view, ctx);
	const twin = twinOf(blocks, longer);
	assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [false]);
	assert.equal('spaces' in second, false);
	assert.equal(token(view), '');
	assert.deepEqual(factsOf(second), factsOf(twin.only));
	assert.equal(comparable(view.doc), twin.page);
	assert.equal(ctx.ledger.size, twin.ctx.ledger.size);
});

test('a last sheet saved by a picture is saved by it again; what the look after the picture closed is in the list beside what was closed before', () => {
	// (the second picture opens sheet 2, and a third of the listing goes over to sheet 3. Drawn smaller, the picture has the
	// listing back, and is itself only 5 px too tall for the foot of sheet 1)
	const { view, first } = madeAgain([{ pic: 254 }, { pic: 110 }, { code: 19 }]);
	assert.equal(first.sheets, 2);
	assert.equal('spaces' in first, false, 'the picture alone gave way');
	assert.deepEqual(drawn(view.block(1)), { width: '363px', height: '79px', 'margin-top': '9.36px', 'margin-bottom': '9.36px' });
	assert.deepEqual([first.holes.before, closed(first), left(first)], [0, [['/img[2]', { squeeze: 0.78 }]], []]);

	// (the same end, after a sheet no picture can fill and one a picture filled in the first look)
	const longer = madeAgain([{ p: 8 }, { pic: 300 }, { p: 9 }, { pic: 300 }, { pic: 202 }, { pic: 100 }, { pic: 110 }, { code: 19 }]);
	const looks = stepsOf(longer.view, 'holes');
	// (The hole that stays has the page settled afresh from smaller spaces, twice, two looks each. 180 px are free on sheet 1,
	// 156 of them for a picture of 300 with 12 above it and 12 at the foot: 0.52 of its size. The 32 px of spaces over it are
	// 4.8 less at 0.85: 0.536, too small all the same. And in both the picture of 110 has its own size again: 202, 100 and
	// 110 px with two spaces of 10.2 are 432.4 of the 400 of a sheet, and the page has the six sheets it had before.)
	assert.deepEqual(stepsOf(longer.view, 'spaces').map(({ holes, sheets, tried, kept }) => [holes, sheets, tried, kept]), [[1, 5, [{ factor: 0.92, sheets: 6, holes: 1 }, { factor: 0.85, sheets: 6, holes: 1 }], false]]);
	assert.deepEqual(looks.map((look) => look.closed.length), [1, 0, 1, 1, 0, 1, 0], 'two looks of the steps, one after the picture, and two at each of the smaller spaces');
	assert.deepEqual(closed(longer.first), [['/img[2]', { scale: 0.92 }], ['/img[5]', { squeeze: 0.75 }]]);
	assert.deepEqual([longer.first.holes.before, longer.first.holes.left], [2, looks[2].left], 'before: what the very first look found; left: what the last one left of the page that stands');
	assert.deepEqual(left(longer.first), [[1, 'too-small']]);
});

test('once a picture has saved the last sheet the sheets are numbered again: a heading that came back with it has its new sheet in the contents list, on the page made again too', () => {
	const { view, first } = madeAgain([{ p: 6 }, { pic: 100, wide: 300 }, { h2: 'end' }, { p: 1 }]);
	const [asked] = stepsOf(view, 'last-sheet');
	assert.deepEqual([asked.picture, asked.sheets, asked.to], ['/img[1]', 2, 1], 'the heading stood on sheet 2 with the line under it');
	assert.deepEqual([first.sheets, first.numbered], [1, 1]);
	assert.equal(view.doc.querySelector('.pe-toc-page').textContent, '1');
});

test('a page that ends in a text, with no colophon after it, has its last sheet saved by the picture before that text', () => {
	// (six lines of the text stand on sheet 1, down to 392 of its 400 px, and two on sheet 2)
	const view = paperView([{ pic: 200 }, { p: 8 }]);
	const result = count(view, view.enter());
	const [asked] = stepsOf(view, 'last-sheet');
	assert.deepEqual([asked.held, asked.room], [40, 8]);
	assert.deepEqual([asked.picture, asked.scale, result.sheets], ['/img[1]', 0.82, 1]);
});

test('an end that runs onto a sheet of its own only once the sheets are numbered is drawn closer then, and is drawn closer on the page made again', () => {
	const { view, first } = madeAgain([{ code: 8 }, { pic: 169, wide: 408 }, { p: 21 }, { h2: 's2' }, { p: 13 }, { end: true }]);
	const whys = view.log.read().steps.filter((step) => step.name.startsWith('measure#')).map((step) => step.data.why);
	assert.ok(whys.indexOf('tighten') < whys.indexOf('number') && whys.lastIndexOf('tighten') > whys.indexOf('number'), 'asked before the numbering, in vain, and after it');
	assert.deepEqual([first.sheets, first.tightened], [3, true]);
	assert.equal(view.block(5).hasAttribute(MARKS.tight), true);
});

/**
 * Pages whose last sheet is thin and cannot be saved: why not, the picture that was drawn smaller and taken back (which, and
 * its share), and how many settles were made after a try (one after the picture, one or two from smaller spaces).
 * `afresh`: how many more were made for the hole the page is left with, from the spaces at 0.92 and at 0.85, in vain as
 * well; `known`: which of the two were not, the page having been settled there for its last sheet and being no better
 * so (lastsheet.js, NOTHING SETTLED TWICE: "it is told as `known: true`, and what it would have cost is left for the next
 * factor"). (Where the look at the least factor saves nothing the page is settled afresh all the same, at 0.92 and at 0.85: not while a hole is left, for which it is settled at those factors anyway: lastsheet.js, WHERE HOLES ARE LEFT.)
 * The hole of the first page is on sheet 1, 246 px under the first heading: the second one, the picture and the
 * spaces between them would need the picture at 0.551 of its 305 px, and at 0.590 with the spaces at 0.85. That of the
 * second page is on sheet 4, 269 px under a heading: 0.628 of the picture's 323 px, and 0.651. Under 0.72, all four.
 *
 * What makes a picture be tried in vain here: two headings stand before it, and the three are too tall for one sheet, so
 * the first heading ends the sheet before. Drawn smaller, the picture leaves the two headings the room to stand with it,
 * and the first one comes over and takes what was won. What makes a page save a sheet as it stands and none settled afresh:
 * a heading before a quotation, which comes back to the sheet before until the room it needs under it is reckoned anew.
 */
const IN_VAIN = [
	{ name: 'a picture, then the spaces', why: 'the least factor saves no sheet', picture: ['#s2/img[1]', 0.924], settles: 1, afresh: 2, known: [], blocks: [{ h2: 's1' }, { h2: 's2' }, { pic: 305 }, { p: 3 }] },
	{ name: 'a picture, then a whole settle from smaller spaces and one from the least, on a page with a cut rule', why: 'settled afresh it saves no sheet', picture: ['#t3/img[1]', 0.953], settles: 3, afresh: 1, known: [0.85], cut: true, blocks: [{ p: 11 }, { h2: 's1' }, { quote: [{ p: 13 }, { pic: 97 }, { p: 10 }] }, { pic: 89 }, { h3: 't2' }, { h3: 't3' }, { pic: 323 }, { p: 2 }] },
	{ name: 'the two whole settles, with no picture to draw smaller', why: 'settled afresh it saves no sheet', picture: null, settles: 2, afresh: 0, blocks: [{ p: 11 }, { h2: 's1' }, { quote: [{ p: 17 }] }, { end: true }] },
	// (ten lines and six of the next eight, 40 + 20 + 200 + 10 + 120 = 390 px; two lines and the closing lines are left, 40 + 26.67 + 20. The two spaces are 4.5 px smaller at 0.85, and a line wants 10 more than are free)
	{ name: 'the two settles in the dark, with no hole and no picture', why: 'the least factor saves no sheet', picture: null, settles: 2, afresh: 0, blocks: [{ p: 10 }, { p: 8 }, { end: true }] },
];

/** A twin of a page whose last sheet and whose holes are never asked about: lastsheet.js does nothing where the ledger keeps no logbook. */
function neverAsked(blocks) {
	const view = paperView(blocks);
	const ctx = view.enter();
	delete ctx.ledger.since;
	delete ctx.ledger.redo;
	return { view, ctx, only: count(view, ctx), page: comparable(view.doc) };
}

/** A result's facts without the count of rounds: a try that came to nothing ran some of its own. */
function withoutRounds(result) {
	const { rounds, ...rest } = factsOf(result);
	return rest;
}

test('a last sheet that could not be saved leaves no trace of what was tried: the page and the result are those of a settle that never tried, and so they are made again', () => {
	for (const { name, why, picture, settles, afresh, known, cut = false, blocks } of IN_VAIN) {
		const { first, view } = madeAgain(blocks);
		const twin = neverAsked(blocks);
		assert.equal(stepsOf(twin.view, 'last-sheet').length + stepsOf(twin.view, 'spaces').length, 0, name);
		assert.equal(comparable(view.doc), twin.page, name);
		assert.deepEqual(withoutRounds(first), withoutRounds(twin.only), name);
		const alone = paperView(blocks);
		const ctx = alone.enter();
		count(alone, ctx);
		const [asked, ...others] = stepsOf(alone, 'last-sheet');
		assert.deepEqual([asked.saved, asked.why, 'waits' in asked, asked.afresh && asked.afresh.at], [false, why, false, why === 'the least factor saves no sheet' && !afresh ? HOLE_FACTORS : undefined], name);
		assert.deepEqual(others, [], `${name}: and nothing is asked after the tries against the hole`);
		assert.deepEqual(asked.tried ? [asked.tried.picture, asked.tried.scale] : null, picture, name);
		assert.equal(twin.page.includes(` ${MARKS.cut}=`), cut, name);
		const whys = alone.log.read().steps.filter((step) => /^(measure#|holes)/.test(step.name)).map((step) => (step.data.why ? step.data.why : step.name));
		if (picture) assert.equal(whys[whys.indexOf('last') + 1], 'holes', `${name}: a picture was drawn smaller and the holes looked for again`);
		// (the tries on the page as it stands are measures for the last sheet alone, one after another. The page with a hole
		// left is looked at once more, for its sheets, and after each settle from smaller spaces)
		const settledAfter = (why, some) => some.filter((one, at) => some[at - 1] === why && !['last', 'spaces', 'final'].includes(one)).length;
		assert.deepEqual([settledAfter('last', whys), settledAfter('spaces', whys)], [settles, afresh], `${name}: settled anew`);
		// (every try is told, the ones that were not made as known: what the settle for the last sheet had come to there)
		assert.deepEqual(stepsOf(alone, 'spaces').map((step) => [step.kept, step.why, step.tried]), afresh ? [[false, 'no page with fewer holes', HOLE_FACTORS.map((factor) => ({ factor, sheets: first.sheets, holes: 1, ...(known.includes(factor) ? { known: true } : {}) }))]] : [], name);
		assert.equal(ctx.ledger.size, twin.ctx.ledger.size, `${name}: change for change`);
	}
});

// ---------------------------------------------------------------- what the settle puts in

test('the head of a table drawn in a listing, said again where a sheet opens inside it, is said again by a page made again: the same lines in the same place, counted the same', () => {
	const rule = '+----+-------+';
	const rows = Array.from({ length: 34 }, (_, at) => `| ${String(at + 1).padStart(2)} | n${String(at + 1).padEnd(4)} |`);
	const { view, first } = madeAgain([{ p: 6 }, { h2: 'one' }, { p: 3 }, { code: ['SELECT id, name', 'FROM people;', '', rule, '| id | name  |', rule, ...rows, rule] }, { p: 9 }]);
	assert.equal(first.heads, 1);
	const copies = view.doc.querySelectorAll(`.${HEAD_CLASS}`);
	assert.deepEqual(copies.map((line) => line.textContent), [rule, '| id | name  |', rule]);
	assert.equal(copies[2].nextElementSibling.textContent, '| 20 | n20   |', 'before the row that opens the sheet');
});

// ---------------------------------------------------------------- pages made at random

/** Numbers between 0 and 1 that follow from a seed alone. */
function numbersFrom(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), state | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A page of 8 to 35 blocks of every kind, the same for the same seed. */
function randomBlocks(seed) {
	const random = numbersFrom(seed);
	const from = (least, most) => least + Math.floor(random() * (most - least + 1));
	let heads = 0;
	const kinds = [
		[0.4, () => ({ p: from(1, 16) })],
		[0.52, () => ({ h2: `s${(heads += 1)}` })],
		[0.58, () => ({ h3: `t${(heads += 1)}` })],
		[0.74, () => ({ pic: from(70, 300), wide: from(200, 600), raster: from(300, 1500) })],
		[0.82, () => ({ code: from(4, 24), short: random() < 0.7 })],
		[0.9, () => ({ box: from(2, 12) })],
		[0.95, () => ({ quote: [{ p: from(1, 9) }, ...(random() < 0.6 ? [{ pic: from(80, 200) }] : []), { p: from(1, 5) }] })],
		[0.97, () => ({ hr: true })],
		[1, () => ({ table: from(2, 10) })],
	];
	const blocks = Array.from({ length: from(8, 34) }, () => {
		const drawnKind = random();
		return kinds.find(([under]) => drawnKind < under)[1]();
	});
	return random() < 0.7 ? [...blocks, { end: true }] : blocks;
}

/** The first of the random pages that are asked. */
const FIRST = 77;

/**
 * Seeds of pages without a hole, for which a picture above a block gave, that are settled afresh from smaller spaces: in vain (the first
 * three), kept at 0.92 (two), at 0.85 (two). (The four that are kept were found afresh once a try that lets more blocks break was no
 * better page any more: 69, 316, 477 and 718, kept before, each let a listing or a box break for a few hundredths of a picture.)
 */
const LENT = [59, 292, 681, 650, 1033, 636, 1074];

/**
 * Seeds of pages whose last sheet is saved by a settle in the dark (lastsheet.js > SETTLED AFRESH ALL THE SAME): the first two; and by a try against a hole that leaves as many (WITH AS MANY HOLES: 962 and 1366; on 2143 the sheet that
 * went is another than the last one). Such pages are one in five hundred.
 */
const AFRESH = [476, 1031, 962, 1366, 2143];

test('on pages made at random: every page is made again as it was, in its stay and in a later one, is given back to the letter, and a last sheet and smaller spaces tried in vain leave nothing', () => {
	const pages = Number(process.env.PE_PAGES) || 80;
	// (`gave`: a picture above the block gave the room for it)
	const seen = { firm: 0, squeezed: 0, smaller: 0, gave: 0, released: 0, left: 0, spaces: 0, picture: 0, vain: 0, fewer: 0, lent: 0, kept: 0, asMany: 0, without: 0, ended: 0, dark: 0, cut: 0, need: 0, top: 0 };
	for (const seed of [...Array.from({ length: pages }, (_, k) => FIRST + k), ...LENT, ...AFRESH]) {
		const blocks = randomBlocks(seed);
		const name = `page ${seed}`;
		const view = paperView(blocks);
		const rest = comparable(view.doc);
		const ctx = view.enter();
		const first = count(view, ctx);
		const page = comparable(view.doc);
		const { size } = ctx.ledger;
		const { last, second: more, ended } = lastSheetsOf(view);
		const [asked] = stepsOf(view, 'spaces');
		const repairs = first.holes.closed;

		const second = count(view, ctx);
		assert.equal(second.again === true, first.converged, name);
		assert.deepEqual(factsOf(second), factsOf(first), name);
		assert.equal(comparable(view.doc), page, name);
		assert.equal(ctx.ledger.size, size, name);
		const afresh = count(view, ctx, { again: false });
		assert.deepEqual(factsOf(afresh), factsOf(first), `${name}, afresh`);
		assert.equal(comparable(view.doc), page, `${name}, afresh`);
		ctx.ledger.restore();
		assert.equal(comparable(view.doc), rest, name);

		const later = view.enter();
		assert.deepEqual(factsOf(count(view, later)), factsOf(first), `${name}, a later stay`);
		assert.equal(comparable(view.doc), page, `${name}, a later stay`);
		later.ledger.restore();
		assert.equal(comparable(view.doc), rest, `${name}, a later stay`);
		assert.deepEqual([issuesOf(view), view.asked], [[], []], name);

		// (no settle is made in the dark while a hole is left: the page is settled at those factors for the hole)
		if (asked && asked.holes) assert.equal([last, more].some((one) => one && one.afresh), false, name);
		// (a page that no step made another, though one or more were asked)
		if ((last || asked) && !(last && last.saved) && !(asked && asked.kept)) {
			const twin = neverAsked(blocks);
			assert.equal(page, twin.page, `${name}, never asked about`);
			assert.deepEqual(withoutRounds(first), withoutRounds(twin.only), `${name}, never asked about`);
			seen.vain += last ? 1 : 0;
			seen.fewer += asked && asked.holes ? 1 : 0;
			seen.lent += asked && !asked.holes ? 1 : 0;
		}
		// (and one whose holes smaller spaces made fewer, or that had none and was settled without the picture that gave: on no sheet more, and then with no hole. Or one with as many on fewer sheets, where the page that stood ended on a few lines)
		if (asked && asked.kept) {
			const own = asked.tried.find((one) => one.factor === asked.kept);
			const asMany = own.holes === asked.holes && asked.holes > 0;
			assert.equal(first.spaces, asked.kept, name);
			assert.ok(HOLE_FACTORS.includes(asked.kept) && first.holes.left.length <= own.holes && (asMany ? own.sheets < asked.sheets : own.holes < (asked.holes || 1)) && first.sheets <= asked.sheets, name);
			if (asMany) assert.ok((more || last) && !(more || last).saved, `${name}: a page that ended on a few lines, for which nothing gave`);
			if (!asked.holes) assert.equal(repairs.some((one) => one.gave), false, `${name}: no picture above gives where one had`);
			seen[asMany ? 'asMany' : asked.holes ? 'kept' : 'without'] += 1;
			// (its own last sheet: a picture alone may give for it, for a sheet less; else it is the page its steps left)
			if (ended) assert.deepEqual([ended.sheets, ended.saved ? ended.to < own.sheets && Boolean(ended.picture) : ended.why], [own.sheets, ended.saved ? true : 'the spaces have given already'], name);
			assert.equal(first.sheets, ended && ended.saved ? ended.to : own.sheets, name);
			assert.ok(first.holes.left.length <= own.holes, name);
			seen.ended += ended ? 1 : 0;
		} else assert.equal(ended, null, name);
		seen.firm += first.converged ? 1 : 0;
		seen.squeezed += repairs.some((one) => one.squeeze) ? 1 : 0;
		seen.smaller += repairs.some((one) => one.scale) ? 1 : 0;
		seen.gave += repairs.some((one) => one.gave) ? 1 : 0;
		seen.released += repairs.some((one) => one.released) ? 1 : 0;
		seen.left += first.holes.left.length ? 1 : 0;
		seen.spaces += last && last.saved && !last.picture ? 1 : 0;
		seen.dark += last && last.saved && last.afresh ? 1 : 0;
		seen.picture += last && last.picture ? 1 : 0;
		for (const mark of ['cut', 'need', 'top']) seen[mark] += page.includes(` ${MARKS[mark]}=`) ? 1 : 0;
	}
	// (the pages must go on taking every way there is, or this test says less than it did)
	assert.deepEqual(Object.entries(seen).filter(([, times]) => times === 0), [], JSON.stringify(seen));
});

// ---------------------------------------------------------------- what the check must see

test('a sheet whose ink ends higher or lower than before is seen even where the block at its foot runs on to the next sheet', () => {
	for (const [blocks, at, lines, sheets] of [
		// (the last paragraph leaves two lines to sheet 2: with a line's room more above it, spaces a little smaller save the sheet)
		[[{ box: 4 }, { p: 6 }, { p: 7 }], 1, 5, 1],
		// (the last box was let break: with the first paragraph a line shorter, a squeeze keeps it whole on sheet 1)
		[[{ p: 2 }, { box: 5 }, { box: 10 }], 0, 1, 1],
	]) {
		const change = (view) => view.block(at).setAttribute('data-lines', String(lines));
		const view = paperView(blocks);
		const ctx = view.enter();
		assert.equal(count(view, ctx).sheets, 2);
		change(view);
		const second = count(view, ctx);
		const twin = twinOf(blocks, change);
		assert.equal(twin.only.sheets, sheets);
		assert.deepEqual(factsOf(second), factsOf(twin.only));
		assert.equal(comparable(view.doc), twin.page);
	}
});

test('a picture the settle drew smaller, and that the page has replaced by one of another shape since, is drawn at its own shape', () => {
	const blocks = [{ p: 5 }, { pic: 240, wide: 400 }, { p: 6 }];
	const change = (view) => {
		view.block(1).setAttribute('src', '/b.png');
		view.block(1).setAttribute('data-high', '340');
		view.block(1).setAttribute('data-wide', '200');
	};
	const view = paperView(blocks);
	const ctx = view.enter();
	assert.deepEqual(closed(count(view, ctx)), [['/img[1]', { scale: 0.9 }]]);
	change(view);
	const second = count(view, ctx);
	const twin = twinOf(blocks, change);
	assert.deepEqual(drawn(view.block(1)), drawn(twin.view.block(1)));
	assert.deepEqual(factsOf(second), factsOf(twin.only));
	assert.equal(comparable(view.doc), twin.page);
});

// ---------------------------------------------------------------- a page the settle looks over more than once

/** The share of its own size each picture that was drawn smaller ended at, by its place in the page's blocks. */
function shares(view, blocks) {
	return Object.fromEntries(blocks.map((block, at) => [at, block]).filter(([at, block]) => block.pic && view.block(at).style.getPropertyValue('height'))
		.map(([at, block]) => [at, Number.parseFloat(view.block(at).style.getPropertyValue('height')) / block.pic]));
}

/**
 * The least share of its size a picture may be drawn at (holes.js: FIT_MIN; only a picture sharp enough may go further,
 * for a large hole). A hundredth less is let be, as every size written is rounded down to a whole pixel.
 */
const LEAST = 0.72 - 0.01;

test('however often a settle looks for holes, no picture is drawn under the least share of its own size', () => {
	// (the first look has the last picture back on sheet 3. The numbering then finds the second heading alone at the foot of
	// sheet 2 and sends it over, all that follows moves down, and the picture falls off its sheet again. Its own pixels
	// let it go no further than LEAST, however large the hole)
	// (So the page ends with a hole, and is settled afresh from smaller spaces. The first picture is so tall that these change
	// nothing: with the spaces at 0.85 it ends 332.6 px down sheet 1, and the three lines after it still miss the sheet by
	// 2.8. All that follows stands as it did, and the last picture, which has room for 0.589 of its size, has it for 0.612.)
	const blocks = [{ h2: 's1' }, { pic: 175, wide: 353 }, { p: 3 }, { p: 13 }, { h2: 's2' }, { table: 6 }, { p: 3 }, { pic: 241, wide: 251, raster: 1000 }];
	const view = paperView(blocks);
	const result = count(view, view.enter());
	assert.deepEqual(closed(result)[0], ['#s2/img[1]', { scale: 0.76 }]);
	const { need, why } = result.holes.left[0];
	assert.deepEqual([result.holes.left.length, need, why, 'spaces' in result], [1, 0.589, 'too-small', false], 'and the hole it left stays');
	const share = shares(view, blocks)[7] || 1;
	assert.ok(share >= LEAST, `drawn at ${share.toFixed(3)} of its size`);
});

test('nor by the look after a picture saved the last sheet: a share the settle found too small for a picture is not reached in two steps', () => {
	// (0.629 is what the picture would need to stay on sheet 1: 180 px are free there, less the 12 above it and 12 at the
	// foot, of its 248. Drawn at 0.854 for the last sheet, 211 px high, it would need 0.739 of that, a share it might have
	// if it stood at its own size)
	// (The last sheet holds the closing lines alone, 20 px, 26.67 of space above them come back with them, and nothing is free
	// before it, 248 and 12 and 140 px are the sheet: 46.67 wanted. The closing lines give 14.67 of it, tight, the picture 32
	// and 4: 0.854)
	// (The hole stays, and the page is settled afresh from smaller spaces, twice, which leave it too: at 0.85 the 32 px over
	// the picture give 4.8, and squeezed on this sheet a quarter of the 27.2 that are left, less 1. With 3 px at the foot,
	// the least there may be, that is room for 0.708 of its size. The page that stands is the one the picture saved.)
	const blocks = [{ p: 8 }, { pic: 248 }, { p: 7 }, { end: true }];
	const view = paperView(blocks);
	const result = count(view, view.enter());
	const looks = stepsOf(view, 'holes');
	const refused = ({ left: [{ el, need, why }] }) => [el, need, why];
	assert.deepEqual(refused(looks[0]), ['/img[1]', 0.629, 'too-small'], 'the first look, with the page as it is');
	const [asked] = stepsOf(view, 'last-sheet');
	assert.deepEqual([asked.picture, asked.scale, asked.to, result.tightened, 'spaces' in result], ['/img[1]', 0.854, 2, true, false]);
	// (two looks before the last sheet is asked about, one after it: those of the smaller spaces come later)
	assert.deepEqual(refused(looks[2]), ['/img[1]', 0.739, 'too-small'], 'the look after it, with the picture smaller');
	assert.deepEqual(refused(result.holes), refused(looks[2]), 'and the one the result tells of');
	const share = shares(view, blocks)[1] || 1;
	assert.ok(share >= LEAST, `drawn at ${share.toFixed(3)} of its size`);
});

test('nor are a sheet\'s spaces drawn under the least share a squeeze may give them, however often it is looked at', () => {
	const blocks = [{ pic: 246 }, { pic: 121 }, { p: 9 }, { code: 5, short: true }, { p: 1 }];
	const view = paperView(blocks);
	const result = count(view, view.enter());
	assert.deepEqual(closed(result)[0], ['/div[1]', { squeeze: 0.75 }], 'the first look squeezed sheet 2, which the second picture opened');
	assert.equal(stepsOf(view, 'last-sheet')[0].picture, '/img[2]', 'that picture saved the last sheet');
	assert.deepEqual(closed(result)[1], ['/img[2]', { squeeze: 0.75 }], 'and came back to sheet 1, squeezed for it with the picture\'s own spaces');
	// (a listing and a picture have 12 px above and below them)
	const least = Math.min(...[0, 1, 3].flatMap((at) => ['margin-top', 'margin-bottom'].map((side) => Number.parseFloat(view.block(at).style.getPropertyValue(side)) || 12)));
	assert.ok(least >= 12 * SQUEEZE_MOST - 0.02, `a space of 12 px is drawn at ${least} px`);
});

test('nor is a picture that saved the last sheet drawn smaller again for a short foot', () => {
	// (drawn at 0.727 for the last sheet, the second picture is 1 px too tall for what is left of sheet 1)
	const blocks = [{ pic: 250 }, { pic: 110 }, { code: 19 }];
	const view = paperView(blocks);
	count(view, view.enter());
	const [asked] = stepsOf(view, 'last-sheet');
	assert.deepEqual([asked.picture, asked.scale], ['/img[2]', 0.727]);
	const share = shares(view, blocks)[1];
	assert.ok(share >= LEAST, `drawn at ${share.toFixed(3)} of its size`);
});

test('a hole whose picture was refused is looked at again where a later repair has changed the hole', () => {
	// (the numbering sends the heading over to sheet 2, which pushes the small picture and the line under it to sheet 3, and
	// the tall picture to a fourth. The look after that has the small picture back on sheet 2, at 0.9 of its size)
	const view = paperView([{ p: 12 }, { h2: 's1' }, { table: 13 }, { pic: 90 }, { p: 1 }, { pic: 380 }]);
	const result = count(view, view.enter());
	assert.deepEqual(closed(result)[0], ['#s1/img[1]', { scale: 0.9 }]);
	assert.deepEqual([left(result), closed(result)[1], result.sheets], [[], ['#s1/img[2]', { scale: 0.94 }], 3]);
});
