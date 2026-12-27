/**
 * holes-run.test.mjs: the holes no whole block is the cause of, and what the boxes of a site ask of the hole
 * repairs (../measure/holes.js):
 *   - THE RUN (runAt, runOf): a heading, a label, a sentence that announces a list and the list's first two
 *     items are tied one to the next and come back together or not at all. The spaces of the sheet and of the
 *     run are drawn smaller where they give what the run misses the room by; where they do not, the hold
 *     between two items of the list is let go (releaseItem), unless the item would end the sheet as a heading
 *     with too little under it;
 *   - THE CLOSING EDGE of a box that goes on (closingEdges): a box that has its padding and rule on every piece
 *     is closed under what stays on the sheet, and a block that fits by itself and not with that edge is the
 *     cause of its hole;
 *   - A CONTAINER WITH NO BOX of its own (data-pe-plain="through"): its children stand in its place, for what
 *     opens a sheet and for the spaces of a sheet;
 *   - A LISTING IN A BOX held whole (listingAcross): where the listing stands where the sheet would end, the
 *     two are let break together.
 * The other repairs are in holes-rules.test.mjs and holes-lead.test.mjs.
 *
 * HOW IT WORKS
 *   The pages are t5-sheets.mjs's: they lay themselves out, 1000 px a sheet, 20 px a line. That layout knows
 *   what holds two blocks together from their `look`, so a hold that a mark makes or lifts is a getter on the
 *   look: announcing() is held while it carries data-pe-next, the items of list() as _lists.scss holds them,
 *   unless data-pe-free says otherwise.
 *
 * HOW TO CHANGE IT
 *   The limits are holes.js's own: HOLE (a quarter of the sheet), SQUEEZE_MOST (0.75), SQUEEZE_MARGIN (0.03),
 *   SQUEEZE_SLACK (1 px), LEAD_LEAVES (a fifth), RELEASE_LEAVES (0.15), FOOT_ROOM (12 px). A test that sits on
 *   one of them says the sum it sits on.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { sheets } from './t5-sheets.mjs';

/* ------------------------------------------------------------------------------------------------ the pages */

/** A block of text exactly `height` px tall. */
const ink = (page, height, look = {}) => page.box('div', {}, { height, ...look }, 'Words.');

/** A heading, held to what follows by the stylesheet's own rule. */
const heading = (page, height = 100, look = {}) => page.box('h2', {}, { height, above: 30, below: 10, after: 'avoid', ...look }, 'A heading');

/** The label of a card: a row, held to what follows. */
const label = (page) => page.box('div', { 'data-pe-box-head': '' }, { height: 36, after: 'avoid' }, 'A label');

/** A sentence that announces what follows: held to it while it carries the mark. */
function announcing(page, height = 40, look = {}) {
	const el = page.box('p', { [MARKS.next]: '' }, { height, below: 12, ...look }, 'These are the steps:');
	Object.defineProperty(page.looks.get(el), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(MARKS.next) ? 'avoid' : undefined) });
	return el;
}

/** A list of items of so many lines each, held as _lists.scss holds them: the first to the second, the last but one to the last, unless data-pe-free says otherwise. */
function list(page, items) {
	const made = items.map((lines, k) => {
		const li = page.box('li', {}, { lines, below: 3 }, 'An item.');
		const first = k === 0 && items.length > 1;
		const lastButOne = k === items.length - 2;
		if (first || lastButOne) {
			Object.defineProperty(page.looks.get(li), 'after', {
				configurable: true,
				enumerable: true,
				get: () => {
					const free = (li.getAttribute(MARKS.free) || '').split(/\s+/);
					return (first && !free.includes('first')) || (lastButOne && !free.includes('last')) ? 'avoid' : undefined;
				},
			});
		}
		return li;
	});
	return { ul: page.box('ul', {}, { below: 12 }, ...made), items: made };
}

/**
 * The page of the run: `foot` px of text, then a heading (100), a label (36), a sentence (40) and a list of four
 * one-line items, then text. The run ends after the second item: 30 px of space above the heading, 100, 10, 36,
 * 40, 12, 20, 3 and 20 are 271 px.
 */
function runPage(foot, { sentence = true } = {}) {
	const page = sheets();
	const head = heading(page);
	const { ul, items } = list(page, [1, 1, 1, 1]);
	page.write(ink(page, foot), head, label(page), ...(sentence ? [announcing(page)] : []), ul, page.words(30));
	return { page, head, items };
}

/** The sheet each of some elements stands on. */
const sheetsOf = (page, ...els) => els.map((el) => page.where(el).first);

/* ------------------------------------------------------------------------------------------------- the run */

test('a run of tied blocks that misses its sheet by a little comes back with the spaces drawn smaller', () => {
	// 265 px of room, the run needs 271: 6 px short. The spaces of the run are 30, 10, 12 and 3: 55 px, and
	// (55 - 6 - 1) / 55 = 0.87, less the margin: 0.84.
	const { page, head, items } = runPage(735);
	assert.deepEqual([page.count(), ...sheetsOf(page, head, items[1])], [2, 2, 2], 'as found: the heading and all it is tied to on the next sheet');
	assert.deepEqual(page.feet()[0], 0.265);
	const report = page.run();
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze', share: 0.84, of: 55, short: 6, run: true, stays: true }]);
	assert.deepEqual(report.closed.map(({ sheet, kind, squeeze, run }) => [sheet, kind, squeeze, run]), [[1, 'unknown', 0.84, true]]);
	assert.deepEqual(report.left, []);
	assert.deepEqual(sheetsOf(page, head, items[0], items[1], items[2]), [1, 1, 1, 2], 'the run stands on the sheet, cut where it ends');
	assert.equal(head.getAttribute('data-pe-squeezed'), '84');
	assert.ok(page.feet()[0] < 0.01);
});

test('where the spaces do not give enough, the hold between the first two items of the list is let go', () => {
	// 255 px of room: 16 px short, and (55 - 16 - 1) / 55 is under 0.75. Cut after the first item the run
	// needs 248 px: 7 px are left at the foot.
	const { page, head, items } = runPage(745);
	const report = page.run();
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'release-item', stays: true }]);
	assert.deepEqual(report.closed.map(({ sheet, freed }) => [sheet, freed]), [[1, true]]);
	assert.equal(items[0].getAttribute(MARKS.free), 'first last');
	assert.deepEqual(sheetsOf(page, head, items[0], items[1]), [1, 1, 2]);
	assert.deepEqual(report.left, []);
});

test('with a whole block further down the next sheet than the room is tall, the run is read all the same', () => {
	// The paragraph held whole stands 300 px down the next sheet: more above it than the 265 px of room. It is
	// named as the block, and it is not the cause: the run is.
	const page = sheets();
	const head = heading(page);
	const { ul, items } = list(page, [1, 1, 1, 1]);
	const solid = page.words(3, {}, { [MARKS.solid]: '' });
	page.write(ink(page, 735), head, label(page), announcing(page), ul, solid, page.words(30));
	const report = page.run();
	assert.deepEqual(page.step().looks[0].map(({ sheet, kind }) => [sheet, kind]), [[1, 'short text']]);
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze', share: 0.84, of: 55, short: 6, run: true, stays: true }]);
	assert.deepEqual(sheetsOf(page, head, items[1], items[2], solid), [1, 1, 2, 2]);
	assert.deepEqual(report.left, []);
});

test('the hold is not let go where the item would end the sheet with too little under a heading', () => {
	// No sentence and no label: one line of one item under the heading. 251 px of room; the run needs
	// 30 + 180 + 10 + 20 + 3 + 20 = 263 px, 12 short, and the 43 px of space do not give them at 0.75. Cut
	// after the first item it would need 240 px.
	const page = sheets();
	const head = heading(page, 180);
	const { ul, items } = list(page, [1, 1, 1, 1]);
	page.write(ink(page, 749), head, ul, page.words(30));
	const before = page.still();
	const report = page.run();
	assert.deepEqual([page.step().tried, report.closed, page.still() === before], [[], [], true]);
	assert.deepEqual(report.left.map((one) => [one.sheet, one.why, one.room, one.run]), [[1, 'no-block', 251, 12]], 'the hole tells by how much its run misses the room');
	assert.equal(items[0].hasAttribute(MARKS.free), false);
});

test('a run that the reading has fit, and that did not come back, is not tried: something else holds it', () => {
	// A paragraph of 12 lines that the page never cuts, though no rule says so, under a heading: by the rules
	// it could be cut after two lines, and the run would need 30 + 100 + 10 + 40 px of the 300.
	const page = sheets();
	const head = heading(page);
	const body = page.box('p', {}, { height: 240, mono: true }, 'Twelve lines.');
	page.write(ink(page, 700), head, body, page.words(30));
	assert.deepEqual(sheetsOf(page, head), [2]);
	const report = page.run();
	assert.deepEqual([page.step().tried, report.closed, report.left.map((one) => [one.sheet, one.why, one.room, one.run])], [[], [], [[1, 'no-block', 300, undefined]]]);
});

test('a block that stands within the room of the sheet is the cause as before: no run is read for it', () => {
	// A heading, a label and a paragraph held whole: 176 px above the paragraph in 400 px of room, 16 px short.
	const page = sheets();
	const body = page.box('p', { [MARKS.solid]: '' }, { height: 240 }, 'Twelve lines.');
	page.write(ink(page, 600), heading(page), label(page), body, page.words(30));
	const report = page.run();
	assert.deepEqual(report.left.map((one) => [one.sheet, one.why, one.room, one.lead, one.short, one.run]), [[1, 'cannot-shrink', 400, 176, 16, undefined]]);
});

/* ---------------------------------------------------------------------------------------- the closing edge */

test('a block that fits by itself and not with the closing edge of its box is the cause of its hole', () => {
	// 400 px of room. The card has 10 px of padding above and 12 below (a rule of 2 with it), on every piece;
	// its picture of 360 px needs 20 (space) + 10 + 360 + 12 = 402 px.
	const page = sheets();
	const picture = page.picture(360);
	const card = page.box('article', { 'data-pe-tall': '', 'data-pe-site-box': 'floor' }, { above: 20, padTop: 10, padBottom: 10, ruleBottom: 2, copied: true }, page.box('figure', {}, {}, picture), page.words(30));
	page.write(ink(page, 600), card);
	assert.deepEqual(sheetsOf(page, card), [2], 'as found: the card opens the next sheet');
	const report = page.run();
	// (400 - 20 - 10 - 12 - 12 of FOOT_ROOM) / 360 = 0.961
	assert.deepEqual(report.closed.map(({ sheet, kind, need, scale }) => [sheet, kind, need, scale]), [[1, 'picture', 0.961, 0.96]]);
	assert.deepEqual(sheetsOf(page, card, picture), [1, 1]);
	assert.deepEqual(report.left, []);
});

test('the closing edge of a box that ends with the block is counted once, as its floor', () => {
	// The card ends with the picture: its floor hangs under the picture and is no closing edge on top of that.
	const page = sheets();
	const picture = page.picture(360);
	const card = page.box('article', { 'data-pe-tall': '' }, { above: 20, padTop: 10, padBottom: 10, ruleBottom: 2, copied: true }, page.box('figure', {}, {}, picture));
	page.write(ink(page, 600), card, page.words(30));
	const report = page.run();
	assert.deepEqual(report.closed.map(({ sheet, need }) => [sheet, need]), [[1, 0.961]]);
});

/* ------------------------------------------------------------------------------ a container with no box */

test('the spaces of blocks inside a container with no box of its own are the sheet\'s spaces', () => {
	// Four paragraphs with 20 px under each stand inside a container that has no box; the formula after them
	// misses the sheet by 10 px, and the 80 px of space give it: (80 - 10 - 1) / 80 = 0.86, less the margin.
	const page = sheets();
	const paragraphs = [0, 1, 2, 3].map(() => page.words(8, { below: 20 }));
	const through = page.box('div', { 'data-pe-plain': 'through' }, { through: true }, ...paragraphs);
	const formula = page.box('div', { class: 'katex-display' }, { height: 290, above: 20 }, 'x');
	page.write(page.box('section', {}, {}, through), formula, page.words(30));
	assert.deepEqual(sheetsOf(page, formula), [2]);
	assert.equal(page.read(() => through.getClientRects().length), 0, 'the container has no box');
	const report = page.run();
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze', share: 0.83, of: 80, short: 10, stays: true }]);
	assert.deepEqual(sheetsOf(page, formula), [1]);
	assert.deepEqual(report.left, []);
});

test('what stands before a block is the last thing in a container with no box, not what stands before the container', () => {
	// The space under the last paragraph in the container is the space above the formula: 30 px, not the 5
	// under the text before the container.
	const page = sheets();
	const through = page.box('div', { 'data-pe-plain': 'through' }, { through: true }, page.words(10), page.words(10, { below: 30 }));
	const formula = page.box('div', { class: 'katex-display' }, { height: 290 }, 'x');
	page.write(ink(page, 300, { below: 5 }), through, formula, page.words(30));
	// 300 + 5 + 200 + 200 = 705; 30 + 290 = 320 px in 295 of room: 25 px short
	const report = page.run();
	assert.deepEqual(report.left.map((one) => [one.sheet, one.room, one.lead, one.short]), [[1, 295, 30, 25]]);
});

/* ---------------------------------------------------------------------------- a listing in a box held whole */

/** A box held whole that holds a line and a listing of so many lines, held whole too. */
function dropdown(page, lines) {
	const listing = page.listing(lines);
	const box = page.box('details', { 'data-pe-whole': '' }, { above: 20, padTop: 10, padBottom: 10 }, page.words(1, { after: 'avoid' }), listing);
	return { box, listing };
}

test('a box held whole whose listing stands where the sheet would end is let break with the listing', () => {
	// 260 px of room; the box: 10 + 20 + (10 + 14 lines + 10) + 10 = 340 px.
	const page = sheets();
	const { box, listing } = dropdown(page, 14);
	page.write(ink(page, 740), box, page.words(30));
	assert.deepEqual(sheetsOf(page, box), [2]);
	const report = page.run();
	assert.deepEqual(page.step().tried.map(({ how, stays, listing: with_ }) => [how, stays, with_]), [['release-box', true, true]]);
	assert.deepEqual([box.hasAttribute('data-pe-whole'), box.getAttribute('data-pe-tall'), listing.hasAttribute('data-pe-short')], [false, '', false]);
	assert.deepEqual(sheetsOf(page, box), [1]);
	assert.deepEqual(report.left, []);
	assert.ok(page.feet()[0] <= 0.15);
});

test('a listing too short for a clean cut stays whole in its box, and the box where it was', () => {
	// 11 lines: under RELEASE_LINES. The box let break alone would leave its line at the foot and the sheet as empty.
	const page = sheets();
	const { box, listing } = dropdown(page, 11);
	page.write(ink(page, 740), box, page.words(30));
	const before = page.still();
	const report = page.run();
	assert.deepEqual(page.step().tried.map(({ how, stays, listing: with_ }) => [how, stays, with_]), [['release-box', false, undefined]]);
	assert.deepEqual([box.hasAttribute('data-pe-whole'), listing.hasAttribute('data-pe-short'), page.still() === before], [true, true, true]);
	assert.deepEqual(report.left.map((one) => [one.sheet, one.why]), [[1, 'cannot-shrink']]);
});

/* ------------------------------------------------------------------ a short foot that would open a hole */

/** A displayed formula so many px tall: nothing in it can be drawn smaller. */
const formula = (page, height, look = {}) => page.box('div', { class: 'katex-display' }, { height, ...look }, 'x');

/**
 * Sheet 1: four paragraphs of nine lines with 20 px under each (780 px), then a formula of 210 px that misses
 * the sheet by 10: a foot 22% empty, and the 80 px of space give the 10. Sheet 2: the formula, 740 px of text,
 * and `after`, which does not fit and opens sheet 3.
 */
function shortFoot(after) {
	const page = sheets();
	const first = formula(page, 210, { above: 20 });
	const next = after(page);
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, ink(page, 740), next, page.words(30));
	return { page, first, next };
}

test('a short foot is not closed where that opens a hole further down', () => {
	// The formula back on sheet 1, sheet 2 holds 740 px of text and a formula of 300 px misses its 260 px of
	// room: a hole of 26% where the foot was 5% empty, and nothing can be done about it.
	const { page, first, next } = shortFoot((made) => formula(made, 300));
	assert.deepEqual([page.feet(), sheetsOf(page, first, next)], [[0.22, 0.05], [2, 3]]);
	const before = page.still();
	const report = page.run();
	assert.deepEqual(page.step().tried, [
		{ sheet: 1, how: 'squeeze', share: 0.83, of: 80, short: 10, stays: true },
		{ sheet: 1, how: 'undone', for: 2 },
	]);
	assert.deepEqual([report.closed, report.left, page.still() === before], [[], [], true], 'the page is as it was, and no hole is told');
	assert.deepEqual(sheetsOf(page, first, next), [2, 3]);
});

test('a short foot is closed where what follows still finds its place', () => {
	// The same page with text after the 740 px: it goes on over the edge wherever that is.
	const { page, first } = shortFoot((made) => made.words(15));
	const report = page.run();
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze', share: 0.83, of: 80, short: 10, stays: true }]);
	assert.deepEqual(report.closed.map(({ sheet, near, squeeze }) => [sheet, near, squeeze]), [[1, true, 0.83]]);
	assert.deepEqual(sheetsOf(page, first), [1]);
});

/* ---------------------------------------------------------------------------- a foot's repair on trial */

/**
 * Sheet 1 as shortFoot() has it. Then eight paragraphs of three lines with 30 px under each (720 px, 240 of
 * them space) and a formula of 300 px. With the first formula at the head of sheet 2 that sheet ends 10% empty,
 * the second formula on sheet 3: no hole, no foot. With the first formula back on sheet 1 the second misses
 * the 280 px of room by 20: a hole of 31%, which the spaces of its sheet close at 0.88.
 */
function footOpensHole() {
	const page = sheets();
	const [first, second] = [formula(page, 210, { above: 20 }), formula(page, 300)];
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, ...Array.from({ length: 8 }, () => page.words(3, { below: 30 })), second, page.words(30));
	return { page, first, second };
}

test('a short foot stays closed where the hole its repair opens is closed in its turn', () => {
	const { page, first, second } = footOpensHole();
	assert.deepEqual([page.feet().slice(0, 2), sheetsOf(page, first, second)], [[0.22, 0.1], [2, 3]]);
	const report = page.run();
	assert.deepEqual(page.step().tried.map((one) => [one.sheet, one.how, one.stays]), [[1, 'squeeze', true], [2, 'squeeze', true]]);
	assert.deepEqual(report.closed.map(({ sheet, near, squeeze }) => [sheet, Boolean(near), squeeze]), [[1, true, 0.83], [2, false, 0.88]]);
	assert.deepEqual([report.left, sheetsOf(page, first, second), page.step().after], [[], [1, 2], ['first', 'closed', 'closed']]);
});

test('the foot is taken back where no try is left for the hole it opened, and the hole is not told: the page has none', () => {
	// The same page with one try: the foot has it, the hole its repair opens has none.
	const { page, first, second } = footOpensHole();
	const before = page.still();
	const [gaveUp, spent] = [new Map(), { tries: 0, most: 1 }];
	const report = page.run(gaveUp, spent);
	assert.deepEqual(page.step().tried, [
		{ sheet: 1, how: 'squeeze', share: 0.83, of: 80, short: 10, stays: true },
		{ sheet: 1, how: 'undone', for: 2 },
	]);
	assert.deepEqual([report.closed, report.left, page.still() === before, sheetsOf(page, first, second)], [[], [], true, [2, 3]]);
	// (what the trial remembered of the hole is forgotten with it: the foot alone was given up, and no block is told as starved)
	assert.deepEqual([gaveUp.size, gaveUp.has(first), spent.starved, spent.tries], [1, true, undefined, 1]);
	// Asked again, the foot is not tried a second time: it reads as it did.
	const again = page.run(gaveUp, spent);
	assert.deepEqual([again.closed, again.left, page.step().tried, page.calls], [[], [], [], ['holes']]);
});

test('a foot taken back leaves the feet after it their turn, each judged by itself', () => {
	// Two parts on sheets of their own. The first is footOpensHole() with a second formula that nothing brings
	// back (the text before it is one block: no space to give): its foot is closed, opens a hole, and is taken
	// back. The second part's foot is closed and stays closed.
	const page = sheets();
	const [one, hole, two] = [formula(page, 210, { above: 20 }), formula(page, 300), formula(page, 210, { above: 20 })];
	const text = (start) => [0, 1, 2, 3].map((n) => page.words(9, { below: 20, ...(n === 0 && start ? { before: 'page' } : {}) }));
	page.write(...text(false), one, ink(page, 740), hole, page.words(30), ...text(true), two, page.words(30));
	assert.deepEqual(sheetsOf(page, one, hole, two), [2, 3, 5]);
	const report = page.run();
	assert.deepEqual(page.step().tried.map((x) => [x.sheet, x.how]), [[1, 'squeeze'], [1, 'undone'], [4, 'squeeze']]);
	assert.deepEqual([report.closed.map((x) => [x.sheet, Boolean(x.near)]), report.left, sheetsOf(page, one, hole, two)], [[[4, true]], [], [2, 3, 4]]);
});

test('a part\'s last sheet that the foot\'s repair leaves emptier is no hole more: the sheet ends before a break the page asks for', () => {
	// Sheet 1 as shortFoot() has it. Sheet 2: the formula and 560 px of text, 23% empty, then a part that opens
	// its own sheet. With the formula back on sheet 1, sheet 2 ends 44% empty: the same paper, nothing worse.
	// (Counted as a hole, it took the foot's repair back on every page whose sections open a sheet.)
	const page = sheets();
	const first = formula(page, 210, { above: 20 });
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, ink(page, 560), page.words(30, { before: 'page' }));
	assert.deepEqual([page.feet().slice(0, 2), sheetsOf(page, first)], [[0.22, 0.23], [2]]);
	const report = page.run();
	assert.deepEqual(page.step().tried.map((one) => [one.sheet, one.how, one.stays]), [[1, 'squeeze', true]]);
	assert.deepEqual([report.closed.map(({ sheet, near }) => [sheet, near]), report.left, sheetsOf(page, first), page.feet()[1]], [[[1, true]], [], [1], 0.44]);
});

/* --------------------------------------------------------------------------------- no try left for a hole */

test('a hole no try was left for says so at every asking of the settle', () => {
	// Two holes that a squeeze closes, and one try: the first has it, and the formula that comes back for it
	// leaves the second (700 px of text on sheet 2, then a formula that misses by 10). Asked again with the
	// same memory, the second is found as it was and is still told as one that had no try, not as one nothing
	// helps.
	const page = sheets();
	const one = formula(page, 290, { above: 20 });
	const two = formula(page, 290, { above: 20 });
	const text = (last) => [8, 8, 8, last].map((lines) => page.words(lines, { below: 20 }));
	page.write(...text(8), one, ink(page, 60, { below: 20 }), ...text(4), two, page.words(30));
	const gaveUp = new Map();
	const spent = { tries: 0, most: 1 };
	const first = page.run(gaveUp, spent);
	assert.deepEqual([first.closed.map((hole) => hole.sheet), first.left.map((hole) => [hole.sheet, hole.why])], [[1], [[2, 'no-tries']]]);
	const second = page.run(gaveUp, spent);
	assert.deepEqual([second.closed, second.left.map((hole) => [hole.sheet, hole.why]), page.step().tried], [[], [[2, 'no-tries']], []]);
});

/* ------------------------------------------------------------------------- holes counted, not known again */

test('a short foot is closed where the hole behind it only moves to another block', () => {
	// Sheet 2 ends 39% empty before a formula of 450 px. With the first formula back on sheet 1 that one fits
	// sheet 2, and two sheets on a formula of 500 px, which stood at a sheet's head, misses the sheet before
	// by 40: one hole before, one hole after, on another sheet before another block. Nothing was opened.
	const page = sheets();
	const [first, moved, later] = [formula(page, 210, { above: 20 }), formula(page, 450), formula(page, 500)];
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, ink(page, 400), moved, formula(page, 300), formula(page, 240), later, page.words(30));
	assert.deepEqual([page.feet().slice(0, 3), sheetsOf(page, first, moved, later)], [[0.22, 0.39, 0.01], [2, 3, 4]]);
	const report = page.run();
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze', share: 0.83, of: 80, short: 10, stays: true }]);
	assert.deepEqual([report.closed.map((hole) => hole.sheet), report.left.map((hole) => [hole.sheet, hole.empty, hole.why])], [[1], [[3, 0.46, 'cannot-shrink']]]);
	assert.deepEqual([sheetsOf(page, first, moved, later), page.step().after], [[1, 2, 4], ['first', 'closed']]);
});

/* ---------------------------------------------------------------------------------------- what a look reads */

/** A hole on sheet 2 that a squeeze is reckoned to close, behind a short foot on sheet 1 that one does close. */
function footThenHole() {
	const page = sheets();
	const first = formula(page, 210, { above: 20 });
	const grows = page.words(7, { below: 30 });
	const second = formula(page, 300, { above: 20 });
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, grows, page.words(7, { below: 30 }), page.words(7, { below: 30 }), second, page.words(30));
	return { page, first, grows, second };
}

test('the spaces of the short feet are read in a look of their own where a hole\'s try has failed before their turn', () => {
	// Sheet 2: the first formula, three paragraphs (510 px with their spaces, the ink ends 31% above the foot)
	// and 280 px of room for a formula of 300: a hole, and the spaces of the sheet to give what it misses by.
	// Its try fails (the first paragraph is 60 px taller in every layout that tries something), the page is
	// as it was, and the foot of sheet 1 has its turn: its spaces were not read while the hole had one.
	const { page, first, grows, second } = footThenHole();
	assert.deepEqual([page.feet().slice(0, 2), sheetsOf(page, first, second)], [[0.22, 0.31], [2, 3]]);
	page.before = (why) => { page.looks.get(grows).height = why === 'fit' ? 200 : 140; };
	const report = page.run();
	assert.deepEqual(page.step().tried.map((one) => [one.sheet, one.how, one.stays]), [[2, 'squeeze', false], [1, 'squeeze', true]]);
	assert.deepEqual([page.step().after, page.calls], [['first', 'again', 'closed'], ['holes', 'fit', 'holes', 'fit', 'holes']]);
	assert.deepEqual([report.closed.map((hole) => [hole.sheet, hole.near]), sheetsOf(page, first)], [[[1, true]], [1]]);
});

test('no look of their own where no hole has anything to try: one look, and one after the foot is closed', () => {
	// The same page with nothing to squeeze on sheet 2 (one block of 510 px): the hole has no turn, and the
	// first look reads the feet's spaces with the rest.
	const page = sheets();
	const first = formula(page, 210, { above: 20 });
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, ink(page, 510), formula(page, 300), page.words(30));
	assert.deepEqual(page.feet().slice(0, 2), [0.22, 0.28]);
	const report = page.run();
	assert.deepEqual([page.step().after, page.calls], [['first', 'closed'], ['holes', 'fit', 'holes']]);
	assert.deepEqual(report.closed.map((hole) => [hole.sheet, hole.near]), [[1, true]]);
});

test('asked again with nothing changed, a page costs one look: what was given up has no turn, and no foot\'s spaces are read for it', () => {
	const { page, grows } = footThenHole();
	page.before = (why) => { page.looks.get(grows).height = why === 'fit' ? 200 : 140; };
	const [gaveUp, spent] = [new Map(), { tries: 0, most: 1 }];
	// (one try: the hole's first share, which fails; none is left for its second, nor for the foot)
	const first = page.run(gaveUp, spent);
	assert.deepEqual([first.closed, first.left.map((hole) => [hole.sheet, hole.why]), page.calls], [[], [[2, 'no-tries']], ['holes', 'fit']]);
	const second = page.run(gaveUp, spent);
	assert.deepEqual([second, page.calls, page.step().after], [first, ['holes'], ['first']]);
});

/* ------------------------------------------------------------------------------- the tries of the short feet */

/** Three parts, each on sheets of its own: 780 px of text and a formula that misses its sheet by 10 (a foot 22% empty that a squeeze closes); then a hole of 29% that a squeeze closes too. */
function feetAndHole() {
	const page = sheets();
	const part = (k) => [...[0, 1, 2, 3].map((n) => page.words(9, { below: 20, ...(n === 0 && k > 0 ? { before: 'page' } : {}) })), formula(page, 210, { above: 20 })];
	const last = [...[0, 1, 2, 3, 4].map((n) => page.words(6, { below: 28, ...(n === 0 ? { before: 'page' } : {}) })), formula(page, 270, { above: 20 }), page.words(30)];
	page.write(...part(0), ...part(1), ...part(2), ...last);
	return page;
}

test('the short feet are tried only while fewer tries than theirs are spent; a hole has every try', () => {
	const closedWith = (spent) => {
		const page = feetAndHole();
		const report = page.run(new Map(), spent);
		return [report.closed.filter((hole) => !hole.near).length, report.closed.filter((hole) => hole.near).length, spent.tries];
	};
	// [holes closed, feet closed, tries]: the hole first, then the feet in the page's order
	assert.deepEqual(closedWith({ tries: 0, most: 5 }), [1, 3, 4], 'one number for both, as a caller of old gives it');
	assert.deepEqual(closedWith({ tries: 0, most: 5, feet: 2 }), [1, 1, 2], 'one foot: the second would be the third try');
	assert.deepEqual(closedWith({ tries: 0, most: 5, feet: 1 }), [1, 0, 1], 'the hole alone');
	assert.deepEqual(closedWith({ tries: 0, most: 1, feet: 0 }), [1, 0, 1]);
	assert.deepEqual(closedWith({ tries: 0, most: 0, feet: 0 }), [0, 0, 0]);
});

/* ------------------------------------------------------------------------------ what a call asks the page once */

/** How often a page's text was asked for its whole blocks, and its holder for what draws, while `run` ran. */
function asksOf(page, run) {
	const asked = { whole: 0, drawn: 0 };
	const spy = (node, key, mark) => {
		const real = node.querySelectorAll;
		node.querySelectorAll = function all(selector) {
			if (String(selector).includes(mark)) asked[key] += 1;
			return real.call(this, selector);
		};
		return () => { node.querySelectorAll = real; };
	};
	const undo = [spy(page.text, 'whole', '[data-pe-solid]'), spy(page.text.parentElement, 'drawn', 'canvas')];
	try {
		run();
	} finally {
		for (const back of undo) back();
	}
	return asked;
}

test('a call asks the page once for what draws, and once for its whole blocks where the text is large against them', () => {
	// 36 lines and a listing of 16 that misses the sheet: let break, it stays. Two looks. The text has one
	// whole block (the listing) in more than twenty elements, so the second look asks the listing itself
	// whether it is still one (it is not: its mark is gone) and the text for nothing.
	const page = sheets();
	const listing = page.listing(16);
	page.write(...Array.from({ length: 36 }, () => page.words(1)), listing, page.words(30));
	let report = null;
	const asked = asksOf(page, () => { report = page.run(); });
	assert.deepEqual([report.closed.map((hole) => hole.released), page.step().after, listing.hasAttribute('data-pe-short')], [[true], ['first', 'closed'], false]);
	assert.deepEqual(asked, { whole: 1, drawn: 1 });
	// A text small against its whole blocks is asked each time: two paragraphs and the listing.
	const small = sheets();
	small.write(small.words(18), small.words(18), small.listing(16), small.words(30));
	const again = asksOf(small, () => { report = small.run(); });
	assert.deepEqual([report.closed.map((hole) => hole.released), again], [[true], { whole: 2, drawn: 1 }]);
});

test('a block let break and whole again is found again as a whole block by the looks after', () => {
	// Sheet 2: the first formula, 520 px of text, and a listing of 25 lines that misses the 270 px of room.
	// Let break, its first lines do not stay (the text before it is 220 px taller in every layout that tries),
	// and it is whole again. Then the foot of sheet 1 is closed, and the look after that, which asks the kept
	// list, names the listing as the cause of the hole as the first look did: it is let break once more, and
	// with the formula gone from the sheet its first lines stay.
	const page = sheets();
	const first = formula(page, 210, { above: 20 });
	const grows = page.words(16);
	const listing = page.listing(25);
	page.write(...[0, 1, 2, 3].map(() => page.words(9, { below: 20 })), first, ...Array.from({ length: 10 }, () => page.words(1)), grows, listing, page.words(30));
	page.before = (why) => { page.looks.get(grows).height = why === 'fit' ? 540 : 320; };
	let report = null;
	const asked = asksOf(page, () => { report = page.run(); });
	const step = page.step();
	assert.deepEqual(step.tried.map((one) => [one.sheet, one.how, one.stays]), [[2, 'release', false], [1, 'squeeze', true], [2, 'release', true]]);
	assert.deepEqual([step.after, asked.whole], [['first', 'again', 'closed', 'closed'], 1]);
	assert.deepEqual(step.looks.map((look) => look.filter((hole) => !hole.near).map((hole) => hole.kind)), [['short listing'], ['short listing'], ['short listing'], []]);
	assert.deepEqual([report.closed.map((hole) => [hole.sheet, Boolean(hole.near), Boolean(hole.released)]), listing.hasAttribute('data-pe-short')], [[[1, true, false], [2, false, true]], false]);
});
