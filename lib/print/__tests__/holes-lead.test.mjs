/**
 * holes-lead.test.mjs: the last of the hole repairs (../measure/holes.js): the text that is held to a block which
 * moved lets go of it, ends the sheet with the hole, and the block opens the next sheet (releaseLead; what may let
 * go: leadOf, hole.parts). With it the two limits the reckoning of the other repairs was brought down to
 * (FOOT_LEAST, SQUEEZE_SLACK), and what the thin last sheet asks of this file (footBefore). The other repairs are
 * in holes-rules.test.mjs, how often a page is looked at in holes.test.mjs, whole made-up pages in
 * holes-pages.test.mjs.
 *
 * HOW IT WORKS
 *   Most pages are t5-sheets.mjs's: they lay themselves out, 1000 px a sheet, 20 px a line. That layout knows
 *   what holds two blocks together only from their `look`, so a line that is held BY THE MARK (data-pe-next, whose
 *   rule is in css/print/_type.scss) is made with marked(): it is held while the mark is on it and free once the
 *   mark is gone. The settle's own steps run on t3-paper.mjs, a Letter sheet with the stylesheet's tokens, where
 *   spoken() makes the same line.
 *   announced() is the page most tests start from: 740 px of text, then a heading (40), a line (60) and a picture
 *   that does not fit under them, so that all three stand on sheet 2 and sheet 1 is 26% empty.
 *
 * TESTS MARKED todo
 *   Each says what a comment of the engine promises, or what a reader would expect of the repair, and what happens
 *   instead (as of commit 4302e8b). It runs and fails, which does not fail the file. When the engine does it, the
 *   test passes: take the mark off then.
 *
 * HOW TO CHANGE IT
 *   The limits are holes.js's own: LEAD_LEAVES (a fifth of the sheet: 200 px here), HOLE (a quarter), FOOT_LEAST (3
 *   px) and SQUEEZE_SLACK (1 px). A test that sits on one of them says the sum it sits on. What may let go of a
 *   block: MAY and MAY_NOT, one line each. The made-up pages: partsPage() (COUNT of them) and settledPage().
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { orphanLabels } from '../diagnostics/detectors.js';
import { footBefore } from '../measure/holes.js';
import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';
import { LINE, sheets } from './t5-sheets.mjs';

const { next: NEXT, lead: LABEL } = MARKS;

/** How many made-up pages of each sort. */
const COUNT = 40;

/* ------------------------------------------------------------------------------------------------ the pages */

/** A block of text exactly `height` px tall. */
const ink = (page, height, look = {}) => page.box('div', {}, { height, ...look }, 'Words.');

/** A figure around a picture so many px tall. */
const figure = (page, height, look = {}, ...more) => page.box('figure', {}, look, page.picture(height), ...more);

/** Marks an element as held to what prints after it, which it is as long as it has the mark; so are the `boxes` it ends. */
function marked(page, el, ...boxes) {
	el.setAttribute(NEXT, '');
	for (const one of [el, ...boxes]) Object.defineProperty(page.looks.get(one), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(NEXT) ? 'avoid' : undefined) });
	return el;
}

/** An announcing line `height` px tall, held by the mark. */
const line = (page, height = 60, look = {}) => marked(page, page.box('p', {}, { height, ...look }, 'The drawing shows it:'));

/** A heading, held by the stylesheet's own rule. */
const heading = (page, height = 40, look = {}) => page.box('h2', {}, { height, after: 'avoid', ...look }, 'A heading');

/** The page most tests start from (see the header): { page, text, head, lead, block }. */
function announced({ foot = 740, head = 40, lead = 60, block = 850 } = {}) {
	const page = sheets();
	const made = {
		page,
		text: ink(page, foot),
		head: head ? heading(page, head) : null,
		lead: typeof lead === 'number' ? line(page, lead) : lead(page),
		block: typeof block === 'number' ? figure(page, block) : block(page),
	};
	page.write(made.text, ...(made.head ? [made.head] : []), made.lead, made.block, page.words(20));
	return made;
}

/** One asking: its report, the tries the log tells of, how many were counted, and whether the page and the ledger are as they were. */
function asked(page, gaveUp = new Map(), spent = { tries: 0 }) {
	const was = page.still();
	const { size } = page.ctx.ledger;
	const had = spent.tries;
	const report = page.run(gaveUp, spent);
	return { report, tried: page.step().tried, counted: spent.tries - had, same: page.still() === was && page.ctx.ledger.size === size };
}

/** What was closed, in short: [sheet, how]. */
const closed = (report) => report.closed.map(({ sheet, scale, squeeze, released, parted }) => [sheet, { ...(scale ? { scale } : {}), ...(squeeze ? { squeeze } : {}), ...(released ? { released } : {}), ...(parted ? { parted } : {}) }]);

/** Where an element stands, in short: 'sheet:top-sheet:bottom'. */
const place = (page, el) => {
	const { first, last, top, bottom } = page.where(el);
	return `${first}:${top}-${last}:${bottom}`;
};

/** Numbers between 0 and 1 that are the same for the same seed. */
function numbers(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/* --------------------------------------------------------------------------------------------- what it does */

test('a picture that does not fit lets go of what announces it: the heading and the line end the sheet with the hole, the picture opens the next one', () => {
	const { page, head, lead, block } = announced();
	assert.deepEqual([head, lead, block].map((el) => place(page, el)), ['2:0-2:40', '2:40-2:100', '2:100-2:950'], 'all three moved');
	const was = page.still();
	const { report, tried, counted } = asked(page);
	assert.deepEqual([head, lead, block].map((el) => place(page, el)), ['1:740-1:780', '1:780-1:840', '2:0-2:850']);
	assert.deepEqual(report, { before: 1, closed: [{ sheet: 1, empty: 0.26, kind: 'picture', need: 0.174, el: '/figure[1]', parted: true }], left: [] });
	assert.deepEqual(tried, [{ sheet: 1, how: 'release-lead', stays: true, left: 0.16 }]);
	assert.deepEqual([page.calls, counted], [['holes', 'fit', 'holes'], 1], 'one look, one counted try, and a look at the page as it then is');
	// The line's marks are all that changed: no longer held to what prints after it, and parted on purpose.
	assert.deepEqual([lead.hasAttribute(NEXT), lead.getAttribute('data-pe-parted')], [false, '']);
	lead.setAttribute(NEXT, '');
	lead.removeAttribute('data-pe-parted');
	assert.equal(page.still(), was);
});

test('right under a heading or a label, a text of fewer than three lines does not let go: it would leave the heading at the foot with a line', () => {
	// (20 px a line on these pages. holes.js > thinUnderHead)
	const tried = (made) => {
		const { report } = asked(made.page);
		return [closed(report), report.left.length, made.lead.hasAttribute(NEXT)];
	};
	assert.deepEqual(tried(announced({ lead: 20 })), [[], 1, true], 'a heading and one line');
	assert.deepEqual(tried(announced({ lead: 40 })), [[], 1, true], 'a heading and two lines');
	assert.deepEqual(tried(announced({ lead: 60 })), [[[1, { parted: true }]], 0, false], 'a heading and three lines');
	assert.deepEqual(tried(announced({ lead: (page) => line(page, 78, { line: 26 }) })), [[[1, { parted: true }]], 0, false], 'three lines of 26 px');
	assert.deepEqual(tried(announced({ lead: (page) => line(page, 52, { line: 26 }) })), [[], 1, true], 'two lines of 26 px');
	// (without a heading two lines let go, where they fill the foot)
	assert.deepEqual(tried(announced({ foot: 748, head: 0, lead: (page) => line(page, 52, { line: 26 }) })), [[[1, { parted: true }]], 0, false], 'two lines under running text');
	// (a label leads as a heading does)
	const page = sheets();
	const [label, lead] = [marked(page, page.words(1, {}, { [LABEL]: '' })), line(page, 40)];
	page.write(ink(page, 740), label, lead, figure(page, 850), page.words(20));
	assert.deepEqual([closed(asked(page).report), lead.hasAttribute(NEXT)], [[], true], 'a label and two lines');
});

test('a label in running text is a line of it: with a paragraph right above it, a label and one line may end a sheet', () => {
	// (thinUnderHead, A LABEL IN RUNNING TEXT. `foot` px of text, then what `above` makes, a label and one announcing line, each
	// one line of 30 px, and a picture that does not fit. The sheet is left 26% to 28% empty unless the line lets go, and what
	// comes back leaves it 20% empty at the most in every case: only the rule says no.)
	const tried = (foot, above) => {
		const page = sheets();
		const [label, lead] = [marked(page, page.box('p', { [LABEL]: '' }, { height: 30, line: 30 }, 'A label.')), line(page, 30, { line: 30 })];
		page.write(ink(page, foot), ...above(page), label, lead, figure(page, 850), page.words(20));
		const { report } = asked(page);
		return [closed(report), report.left.length, lead.hasAttribute(NEXT), page.where(label).first];
	};
	const parted = [[[1, { parted: true }]], 0, false, 1];
	const kept = [[], 1, true, 2];
	assert.deepEqual(tried(720, (page) => [heading(page), marked(page, page.words(1))]), parted, 'a heading, a line, a label and a line: three rows under the heading');
	assert.deepEqual(tried(720, (page) => [marked(page, page.words(1))]), parted, 'a line, a label and a line under running text');
	assert.deepEqual(tried(700, (page) => [page.words(2)]), parted, 'a paragraph that is not held to the label counts as well: the label comes back under it');
	assert.deepEqual(tried(720, (page) => [heading(page)]), kept, 'a label right under a heading leads with it: two rows under the heading');
	assert.deepEqual(tried(740, () => []), kept, 'a label that no paragraph stands above leads what follows it');
	assert.deepEqual(tried(620, (page) => [marked(page, page.words(1)), figure(page, 100)]), kept, 'nor does it count behind a picture');
	assert.deepEqual(tried(720, (page) => [marked(page, page.words(1, {}, { [LABEL]: '' }))]), kept, 'nor under another label that leads');
});

test('it is written through the ledger: the page is given back to the letter, and the mark with it', () => {
	const { page, lead } = announced();
	const was = page.still();
	const mark = page.ctx.ledger.mark();
	asked(page);
	assert.deepEqual(page.ctx.ledger.rollback(mark).failed, []);
	assert.equal(page.still(), was);
	assert.equal(lead.getAttribute(NEXT), '');
});

test('whatever kind of block moved, the text before it may stay behind (a sentence and its formula: see the todo tests)', () => {
	const kinds = {
		picture: (page) => figure(page, 850),
		'short text': (page) => page.box('div', { 'data-pe-solid': '' }, { height: 500 }, 'Text kept whole.'),
		'short listing': (page) => page.listing(11, { above: 10, padBottom: 90 }),
		figure: (page) => page.box('figure', { class: 'pe-grid' }, { height: 500 }, 'Rows and a line.'),
	};
	for (const [kind, block] of Object.entries(kinds)) {
		const { page, lead, block: moved } = announced({ block });
		const { report } = asked(page);
		assert.deepEqual([report.closed.map((one) => [one.kind, one.parted]), report.left], [[[kind, true]], []], kind);
		assert.deepEqual([page.where(lead).last, page.where(moved).first, page.where(moved).top], [1, 2, 0], kind);
	}
});

test('only a hole is closed so: at a short foot, a quarter of the sheet, the line stays with its picture', () => {
	const short = announced({ foot: 750 });
	const { report, same, counted } = asked(short.page);
	assert.deepEqual([report.closed, same, counted, short.page.calls], [[], true, 0, ['holes']]);
	assert.deepEqual(short.page.step().looks[0].map((one) => [one.empty, one.near]), [[0.25, true]]);
	assert.deepEqual(closed(asked(announced({ foot: 749 }).page).report), [[1, { parted: true }]], 'one px more is a hole');
});

test('a hole on a later sheet, and two holes on one page: each is closed by the line before its own picture, one after the other', () => {
	const page = sheets();
	const [first, second] = [line(page), line(page)];
	const [one, two] = [figure(page, 850), figure(page, 700)];
	// Sheet 1 ends at 740, sheet 2 is full, and the text after it ends sheet 3 at 740.
	page.write(ink(page, 740), first, one, ink(page, 140), page.box('p', {}, { height: 740, before: 'page' }, 'Words.'), second, two, page.words(20));
	const { report, counted } = asked(page);
	assert.deepEqual(closed(report), [[1, { parted: true }], [3, { parted: true }]]);
	assert.deepEqual([page.calls, counted], [['holes', 'fit', 'holes', 'fit', 'holes'], 2]);
	assert.deepEqual([first, one, second, two].map((el) => place(page, el)), ['1:740-1:800', '2:0-2:850', '3:740-3:800', '4:0-4:700']);
});

/* ----------------------------------------------------------------------------------------- what may let go */

/**
 * What may let go of the block: name -> what is written under the text, { lead, block, write }, `lead` being what
 * loses the mark. `foot`: how tall the text is (740 where nothing is said: all of `write` moves); `head`: how far
 * down its sheet the block stands when it opens it (0 where nothing is said).
 */
const MAY = {
	'a line right before it': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, write: [lead, block] };
	},
	'a list': (page) => {
		const lead = marked(page, page.box('ul', {}, {}, page.box('li', {}, { lines: 3 }, 'A point.')));
		const block = figure(page, 700);
		return { lead, block, write: [lead, block] };
	},
	'a quotation': (page) => {
		const lead = marked(page, page.box('blockquote', {}, { padTop: 5, padBottom: 5 }, page.words(3)));
		const block = figure(page, 700);
		return { lead, block, write: [lead, block] };
	},
	'a line in a paragraph that is kept whole': (page) => {
		const lead = marked(page, page.words(3, {}, { [MARKS.solid]: '' }));
		const block = figure(page, 700);
		return { lead, block, write: [lead, block] };
	},
	'a line before a box the block opens': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, write: [lead, page.box('div', {}, {}, block, page.words(3))] };
	},
	'a line before a box with an edge and room inside that the block opens': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, head: 11, write: [lead, page.box('blockquote', {}, { padTop: 10, ruleTop: 1, padBottom: 10 }, block, page.words(3))] };
	},
	'a line before three boxes, one in the other, that the block opens': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, write: [lead, page.box('div', {}, {}, page.box('section', {}, {}, page.box('div', {}, {}, block)), page.words(3))] };
	},
	'the last line of a box': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		const box = page.box('div', {}, {}, page.words(1), lead);
		marked(page, lead, box);
		return { lead, block, foot: 720, write: [box, block] };
	},
	'the last line of a box in a box, before a box the block opens': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		const inner = page.box('div', {}, {}, page.words(1), lead);
		const outer = page.box('section', {}, {}, inner);
		marked(page, lead, inner, outer);
		return { lead, block, foot: 720, write: [outer, page.box('div', {}, {}, block)] };
	},
	'a line in the block\'s own list item': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, write: [page.box('ol', {}, {}, page.box('li', {}, {}, lead, block), page.box('li', {}, {}, page.words(3)))] };
	},
	'a line that opens the quotation the block stands in': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, write: [page.box('blockquote', {}, { padTop: 10, padBottom: 10 }, lead, block, page.words(3))] };
	},
	'a line, with an empty anchor and what is not displayed between the two': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		return { lead, block, write: [lead, page.box('a', { id: 'here' }, { absolute: true }), page.box('div', {}, { none: true }, 'Not shown.'), block] };
	},
	'the last line of a box, with an anchor and what is not displayed after it': (page) => {
		const [lead, block] = [line(page), figure(page, 700)];
		const box = page.box('div', {}, {}, page.words(1), lead, page.box('span', { [MARKS.empty]: '' }, { absolute: true }), page.box('p', {}, { none: true }, 'Not shown.'));
		marked(page, lead, box);
		return { lead, block, foot: 720, write: [box, block] };
	},
};

for (const [name, make] of Object.entries(MAY)) {
	test(`${name} lets go of it`, () => {
		const page = sheets();
		const { lead, block, foot: tall = 740, head = 0, write } = make(page);
		page.write(ink(page, tall), ...write, page.words(20));
		assert.deepEqual([page.where(lead).first, page.where(block).first, page.feet()[0]], [2, 2, 0.26], 'both moved');
		const marks = page.text.querySelectorAll(`[${NEXT}]`).length;
		const { report, tried } = asked(page);
		assert.deepEqual([closed(report), report.left], [[[1, { parted: true }]], []]);
		assert.deepEqual(tried.map(({ how, stays }) => [how, stays]), [['release-lead', true]]);
		assert.deepEqual([page.where(lead).last, page.where(block).first, page.where(block).top], [1, 2, head], 'the line ends sheet 1, the block opens sheet 2');
		assert.deepEqual([lead.hasAttribute(NEXT), page.text.querySelectorAll(`[${NEXT}]`).length], [false, marks - 1], 'no other mark is touched');
	});
}

/** What may not: name -> what is written under the text. In each something is held to the block, and moved with it. */
const MAY_NOT = {
	'a line without the mark, held by something else': (page) => [page.words(3, { after: 'avoid' }), figure(page, 700)],
	'a heading of any level, though it had the mark': (page) => [heading(page, 60), figure(page, 700)],
	'a label, which has both marks': (page) => [marked(page, page.words(3, {}, { [LABEL]: '' })), figure(page, 700)],
	'a label that ends a box': (page) => {
		const label = page.words(3, {}, { [LABEL]: '' });
		const box = page.box('div', {}, {}, label);
		marked(page, label, box);
		return [box, figure(page, 700)];
	},
	'a marked line further up, with a line that is none of it between': (page) => [line(page, 40), page.words(1, { after: 'avoid' }), figure(page, 700)],
	'the first line of the box that stands before it': (page) => [page.box('div', { [MARKS.solid]: '' }, { after: 'avoid' }, line(page, 40), page.words(1)), figure(page, 700)],
	'a line before a box that opens with something else': (page) => [line(page, 40), page.box('div', {}, {}, page.words(1, { after: 'avoid' }), figure(page, 700))],
	'the last line of eight boxes, one in the other, with no mark on any of them': (page) => {
		let at = page.words(3, { after: 'avoid' });
		for (let k = 0; k < 8; k += 1) at = page.box('div', {}, { after: 'avoid' }, at);
		return [at, figure(page, 700)];
	},
	'nothing at all before it': (page) => [figure(page, 700)],
};

for (const [name, make] of Object.entries(MAY_NOT)) {
	test(`not let go: ${name}`, () => {
		const page = sheets();
		page.write(ink(page, 740), ...make(page), page.words(20));
		if (name.startsWith('a heading')) page.text.querySelector('h2').setAttribute(NEXT, '');
		const { report, tried, same } = asked(page);
		assert.deepEqual([report.closed, report.left.map((one) => [one.sheet, one.why]), tried, same], [[], [[1, 'too-small']], [], true]);
	});
}

test('not let go: each of the six levels of heading, before a box that cannot be drawn smaller either', () => {
	for (const level of [1, 2, 3, 4, 5, 6]) {
		const page = sheets();
		page.write(ink(page, 740), marked(page, page.box(`h${level}`, {}, { height: 60 }, 'A heading')), page.box('div', { 'data-pe-solid': '' }, { height: 700 }, 'Whole.'), page.words(20));
		const { report, same } = asked(page);
		assert.deepEqual([report.closed, report.left.map((one) => one.why), same], [[], ['cannot-shrink'], true], `h${level}`);
	}
});

test('a line that is itself cut over the edge lets go: its last two lines come back under the two that end the sheet, and the picture opens the next one', () => {
	const page = sheets();
	// 60 px of room at a foot of 740 - 40: of four lines two stand on sheet 1 and two go with the picture.
	const lead = marked(page, page.words(4));
	const block = figure(page, 850);
	page.write(ink(page, 700), lead, block, page.words(20));
	assert.equal(place(page, lead), '1:700-2:40');
	const { report, tried } = asked(page);
	// (Held, the text stopped in the middle of its sentence over a sheet 26% empty: the piece to free is the text
	// itself, which its own hold has cut: holes.js > tornAt. Whole, it leaves 22%, a short foot before a picture
	// that fits nowhere, and no hole.)
	assert.deepEqual([closed(report), report.closed[0].torn, report.left, tried], [[[1, { parted: true }]], true, [], [{ sheet: 1, how: 'release-cut', stays: true, left: 0.22 }]]);
	assert.deepEqual([lead, block].map((el) => place(page, el)), ['1:700-1:780', '2:0-2:850']);
});

test('a list of which the last point alone moved with the block lets go as a text cut by its hold does: the point ends the sheet', () => {
	const page = sheets();
	const [first, last] = [page.box('li', {}, { lines: 2 }, 'A point.'), page.box('li', { [MARKS.solid]: '' }, { lines: 3 }, 'Another.')];
	const [lead, block] = [marked(page, page.box('ul', {}, {}, first, last)), figure(page, 700)];
	page.write(ink(page, 700), lead, block, page.words(20));
	assert.deepEqual([first, last, block].map((el) => place(page, el)), ['1:700-1:740', '2:0-2:60', '2:60-2:760']);
	const { report, tried } = asked(page);
	// (The list is cut between its points by its own hold, and the room under the first takes the last: whole, the
	// list ends sheet 1 with a fifth of it left, where it was 26% empty over a list broken in two.)
	assert.deepEqual([closed(report), report.left, tried], [[[1, { parted: true }]], [], [{ sheet: 1, how: 'release-cut', stays: true, left: 0.2 }]]);
	assert.deepEqual([last, block].map((el) => place(page, el)), ['1:740-1:800', '2:0-2:700']);
	assert.equal(lead.hasAttribute(NEXT), false);
});

test('of two lines in a row the one right before the picture lets go; the first keeps its mark and comes back with it', () => {
	const page = sheets();
	const [first, second] = [line(page, 40), line(page, 40)];
	const [head, block] = [heading(page), figure(page, 850)];
	page.write(ink(page, 730), head, first, second, block, page.words(20));
	const { report } = asked(page);
	assert.deepEqual(closed(report), [[1, { parted: true }]]);
	assert.deepEqual([first, second].map((el) => el.hasAttribute(NEXT)), [true, false]);
	assert.deepEqual([head, first, second, block].map((el) => place(page, el)), ['1:730-1:770', '1:770-1:810', '1:810-1:850', '2:0-2:850']);
});

/* ------------------------------------------------------------------------------------------- the edges, by a px */

test('at most a fifth of the sheet stays empty under the line: 200 px of 1000 will do, with 201 nothing is tried', () => {
	// 740 px of text and a line of 60, or of 59.
	const will = announced({ head: 0 });
	assert.deepEqual(closed(asked(will.page).report), [[1, { parted: true }]]);
	assert.deepEqual([will.page.step().tried[0].left, will.page.feet()[0]], [0.2, 0.2]);
	const not = announced({ head: 0, lead: 59 });
	const { report, tried, counted, same } = asked(not.page);
	assert.deepEqual([report.closed, report.left.map((one) => one.why), tried, counted, same, not.page.calls], [[], ['too-small'], [], 0, true, ['holes']]);
});

test('what stands above the block must fit the room, to the px, or nothing is tried', () => {
	// 260 px of room: a heading of 40 and a line of 220, or of 221.
	const will = announced({ lead: 220, block: 700 });
	assert.deepEqual(closed(asked(will.page).report), [[1, { parted: true }]]);
	assert.equal(place(will.page, will.lead), '1:780-1:1000', 'it ends with the sheet');
	const not = announced({ lead: 221, block: 700 });
	const { report, tried, same } = asked(not.page);
	assert.deepEqual([report.closed, tried, same], [[], [], true]);
});

test('the space that would stand above what comes back counts, in the room and in what is left', () => {
	// 740 px of text with 30 under it: what comes back stands at 770.
	const page = (height) => {
		const made = sheets();
		const lead = line(made, height, { above: 12 });
		made.write(ink(made, 740, { below: 30 }), lead, figure(made, 700), made.words(20));
		return { made, lead };
	};
	const tall = page(230);
	assert.deepEqual(closed(asked(tall.made).report), [[1, { parted: true }]]);
	assert.equal(place(tall.made, tall.lead), '1:770-1:1000');
	assert.deepEqual([asked(page(231).made).tried, asked(page(29).made).tried], [[], []], 'one px more than the room, and 201 px left');
	const low = page(30);
	assert.deepEqual([closed(asked(low.made).report), low.made.step().tried[0].left], [[[1, { parted: true }]], 0.2]);
});

test('the room is what is left under the floor of the box that ends the sheet, not under its last line', () => {
	// The box ends at 740: 710 px of text, 28 of room inside it and a rule of 2.
	const page = (height) => {
		const made = sheets();
		const lead = line(made, height);
		made.write(made.box('blockquote', {}, { padBottom: 28, ruleBottom: 2 }, ink(made, 710)), lead, figure(made, 700), made.words(20));
		return { made, lead };
	};
	const will = page(260);
	assert.deepEqual(closed(asked(will.made).report), [[1, { parted: true }]]);
	assert.equal(place(will.made, will.lead), '1:740-1:1000');
	const { report, tried } = asked(page(261).made);
	assert.deepEqual([report.closed, report.left.map((one) => one.empty), tried], [[], [0.29], []]);
});

test('inside a box that has its padding on every piece, the room ends above the padding it draws again at the sheet\'s foot', () => {
	const page = (height) => {
		const made = sheets();
		const [lead, block] = [line(made, height), figure(made, 700)];
		// The note begins at 20: its padding of 10, a text of 700, and 10 more at the foot of the sheet: 260 are free.
		made.write(ink(made, 20), made.box('div', { class: 'theme-admonition', [MARKS.tall]: '' }, { padTop: 10, padBottom: 10, copied: true }, ink(made, 700), lead, block, made.words(5)));
		return { made, lead, block };
	};
	const { made, lead, block } = page(250);
	assert.deepEqual(closed(asked(made).report), [[1, { parted: true }]]);
	assert.deepEqual([place(made, lead), place(made, block)], ['1:730-1:980', '2:10-2:710']);
	assert.deepEqual(asked(page(261).made).tried, []);
});

test('the try decides, by the ink: a line the reckoning lets through and that leaves the foot emptier than a fifth is held again', () => {
	// Its box ends at 800 with the 6 px under its last line, its ink at 794: 206 px are left.
	const page = sheets();
	const lead = marked(page, page.words(3, { descent: 6 }));
	page.write(ink(page, 734), lead, figure(page, 850), page.words(20));
	const { report, tried, counted, same } = asked(page);
	assert.deepEqual(tried, [{ sheet: 1, how: 'release-lead', stays: false, left: 0.21 }]);
	assert.deepEqual([report.closed, report.left.map((one) => one.why), counted, same, page.calls], [[], ['too-small'], 1, true, ['holes', 'fit']]);
	assert.ok(lead.hasAttribute(NEXT));
});

test('a line that does not come back once it is free is held again, and the log has no foot to tell', () => {
	const page = sheets();
	// (it needs 300 px once it is let go, and 260 are free)
	const lead = marked(page, page.box('p', {}, { get height() { return lead && !lead.hasAttribute(NEXT) ? 300 : 60; } }, 'The drawing shows it:'));
	const head = heading(page);
	page.write(ink(page, 740), head, lead, figure(page, 600), page.words(20));
	const { report, tried, counted, same } = asked(page);
	assert.deepEqual(tried, [{ sheet: 1, how: 'release-lead', stays: false }]);
	assert.deepEqual([report.closed, report.left.map((one) => one.why), counted, same], [[], ['too-small'], 1, true]);
	assert.deepEqual([head, lead].map((el) => place(page, el)), ['2:0-2:40', '2:40-2:100'], 'the heading was not left behind without it');
});

test('a line that comes back only in part does not end the sheet: it is held again', () => {
	const page = sheets();
	const lead = marked(page, page.box('p', {}, { get lines() { return lead && !lead.hasAttribute(NEXT) ? 16 : 3; } }, 'The drawing shows it:'));
	page.write(ink(page, 740), lead, figure(page, 600), page.words(20));
	const { report, tried, same } = asked(page);
	assert.deepEqual([tried, report.closed, same], [[{ sheet: 1, how: 'release-lead', stays: false }], [], true]);
});

/* ----------------------------------------------------------------------------- the last repair, a counted one */

/** `count` texts of 100 px with 20 under each, and what the first of them grows by while another repair is tried. */
const texts = (page, count, swells = 0) => Array.from({ length: count }, (_, k) => page.words(5, { below: 20, swells: k ? 0 : swells }));

/** For each earlier repair a page it closes, what it closes it with, and what the log then tells. In each the line could stay behind as well. `swells`: px the text grows by once a repair is tried, so that the block does not come back. */
const EARLIER = {
	'a picture drawn smaller': [(page, swells) => [page.words(37, { swells }), line(page), figure(page, 230)], { scale: 0.82 }, []],
	'a squeeze': [(page, swells) => [...texts(page, 6, swells), line(page, 80), page.box('div', { 'data-pe-solid': '' }, { height: 220 }, 'Whole.')], { squeeze: 0.79 }, ['squeeze']],
	'a picture and the spaces together': [(page, swells) => [...texts(page, 6, swells), line(page, 80), figure(page, 300)], { scale: 0.72, squeeze: 0.75 }, ['squeeze and fit']],
	'a listing let break': [(page, swells) => [page.words(37, { swells }), line(page), page.listing(14)], { released: true }, ['release']],
	'a box let break': [(page, swells) => [page.words(37, { swells }), line(page), page.box('div', { 'data-pe-whole': '' }, {}, page.words(10), page.words(10))], { released: true }, ['release-box']],
};

for (const [name, [make, how, log]] of Object.entries(EARLIER)) {
	test(`${name} closes the hole first, and the line stays with its block; where that fails, the line lets go`, () => {
		const build = (swells) => {
			const page = sheets();
			const blocks = make(page, swells);
			page.write(blocks, page.words(20));
			return { page, lead: blocks.at(-2) };
		};
		const first = build(0);
		const { report, tried } = asked(first.page);
		assert.deepEqual(closed(report), [[1, how]]);
		assert.deepEqual([tried.map((one) => one.how), first.lead.hasAttribute(NEXT)], [log, true]);

		const free = build(0);
		free.lead.removeAttribute(NEXT);
		assert.ok(free.page.where(free.lead).last === 1 && free.page.feet()[0] <= 0.2, 'the line alone would have closed it too');

		const then = build(200);
		const second = asked(then.page);
		assert.deepEqual(closed(second.report), [[1, { parted: true }]]);
		assert.deepEqual(second.tried.map((one) => [one.how, one.stays]), [...log.map((one) => [one, false]), ['release-lead', true]]);
		assert.equal(then.page.tries.at(-1), '', 'tried on the page as it was: nothing of the repair before is left on it');
	});
}

test('it is one of the tries a settle has: with one left it is made, with none it is not', () => {
	for (const [tries, most, parted] of [[0, 1, true], [2, 3, true], [3, 3, false], [0, 0, false]]) {
		const { page } = announced();
		const spent = { tries, most };
		const { report, same } = asked(page, new Map(), spent);
		assert.deepEqual([report.closed.length === 1, same, spent.tries], [parted, !parted, tries + (parted ? 1 : 0)], `${tries} of ${most}`);
	}
	// A squeeze that failed took the only try.
	const page = sheets();
	page.write(EARLIER['a squeeze'][0](page, 200), page.words(20));
	const { report, tried, same } = asked(page, new Map(), { tries: 0, most: 1 });
	assert.deepEqual([tried.map((one) => one.how), report.left.map((one) => one.why), same], [['squeeze'], ['no-tries'], true]);
});

test('a line that did not come back is not tried again while its hole reads the same, and is where it reads otherwise', () => {
	const page = sheets();
	let grown = 300;
	const lead = marked(page, page.box('p', {}, { get height() { return lead && !lead.hasAttribute(NEXT) ? grown : 60; } }, 'The drawing shows it:'));
	const text = ink(page, 740);
	page.write(text, lead, figure(page, 600), page.words(20));
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	assert.equal(asked(page, gaveUp, spent).counted, 1);
	const again = asked(page, gaveUp, spent);
	assert.deepEqual([again.counted, again.tried, page.calls, again.report.left.length], [0, [], ['holes'], 1], 'the same hole: one look');
	grown = 60;
	assert.equal(asked(page, gaveUp, spent).counted, 0, 'it would come back now, and nothing says so: the hole reads the same');
	page.looks.get(text).height = 741;
	assert.deepEqual(closed(asked(page, gaveUp, spent).report), [[1, { parted: true }]], 'one px less room is another hole');
	assert.equal(spent.tries, 2);
});

test('asked once more with the same memory, a page whose line let go is looked at once and left alone', () => {
	const { page } = announced();
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	asked(page, gaveUp, spent);
	const { report, tried, counted, same } = asked(page, gaveUp, spent);
	assert.deepEqual([report, tried, counted, same, page.calls], [{ before: 0, closed: [], left: [] }, [], 0, true, ['holes']], 'its foot, 16% of the sheet, is a short one, and nothing is tried for it');
});

/* ---------------------------------------------------------------------------------- a measure that fails */

test('a measure that fails at the try leaves the page, the mark and the ledger as they were; one that fails at the look after it leaves the line free', () => {
	const failing = announced();
	failing.page.fails = (why) => why === 'fit';
	const { report, tried, counted, same } = asked(failing.page);
	assert.deepEqual([report.closed, report.left.map((one) => one.why), tried, counted, same], [[], ['too-small'], [{ sheet: 1, how: 'release-lead', stays: false }], 1, true]);
	assert.equal(failing.lead.getAttribute(NEXT), '');

	const after = announced();
	after.page.fails = (why, n) => n === 3;
	const late = asked(after.page);
	assert.deepEqual([closed(late.report), late.report.left, after.page.calls, after.lead.hasAttribute(NEXT)], [[[1, { parted: true }]], [], ['holes', 'fit', 'holes'], false]);
});

test('a try that cannot be taken back whole is told: the page is looked at afresh', () => {
	const { page } = announced();
	page.before = (why) => {
		if (why === 'fit') page.ctx.ledger.undo('a change of the test', () => { throw new Error('it cannot be undone'); });
	};
	page.fails = (why) => why === 'fit';
	const { report } = asked(page);
	assert.deepEqual([page.calls, report.closed, report.left.length], [['holes', 'fit', 'holes'], [], 1]);
});

/* ------------------------------------------------------------------------- the two limits, by a px either way */

test('a picture at its smallest share is tried where 3 px are left under it, and not where 2 are', () => {
	// At 0.72 a picture of 500 is 360 px tall: under 637 px of text it ends at 997.
	const page = (foot) => {
		const made = sheets();
		const picture = made.picture(500);
		made.write(ink(made, foot), made.box('figure', {}, {}, picture), made.words(20));
		return { made, picture };
	};
	const will = page(637);
	const { report } = asked(will.made);
	assert.deepEqual([closed(report), will.made.tries, place(will.made, will.picture)], [[[1, { scale: 0.72 }]], ['picture 72'], '1:637-1:997']);
	const not = asked(page(638).made);
	assert.deepEqual([not.report.closed, not.report.left.map((one) => one.why), not.same], [[], ['too-small'], true]);
});

test('so it is at a short foot, at nine tenths of the picture\'s size: 3 px will do, 2 will not', () => {
	// 180 px of a picture of 200, under 817 px of text or 818.
	const page = (height) => {
		const made = sheets();
		const picture = made.picture(200);
		made.write(ink(made, height), made.box('figure', {}, {}, picture), made.words(20));
		return { made, picture };
	};
	const will = page(817);
	assert.deepEqual(closed(asked(will.made).report), [[1, { scale: 0.9 }]]);
	assert.equal(place(will.made, will.picture), '1:817-1:997');
	const { report, counted, same } = asked(page(818).made);
	assert.deepEqual([report.closed, report.left, counted, same], [[], [], 0, true], 'a short foot nothing closes is no hole');
});

test('with the spaces drawn smaller too, both limits hold together: 4 px are left under the picture by the reckoning', () => {
	// Six texts of 100 px with 20 under each: the spaces give 30 px, 29 are counted on. At 0.72 a picture of 425 is 306.
	const page = (height) => {
		const made = sheets();
		const picture = made.picture(height);
		made.write(texts(made, 6), made.box('figure', {}, {}, picture), made.words(20));
		return { made, picture };
	};
	const will = page(425);
	assert.deepEqual(closed(asked(will.made).report), [[1, { scale: 0.72, squeeze: 0.75 }]]);
	assert.equal(place(will.made, will.picture), '1:690-1:996');
	const { report, tried, same } = asked(page(426).made);
	assert.deepEqual([report.closed, report.left.map((one) => one.why), tried, same], [[], ['too-small'], [], true]);
});

test('a squeeze is tried where one px is left over at three quarters, and not where none is', () => {
	// Seven texts of 100 px with 20 under each but the last, which has none: six spaces give 30 px.
	const page = (height) => {
		const made = sheets();
		const block = made.box('div', { 'data-pe-solid': '' }, { height }, 'Whole.');
		made.write(texts(made, 6), block, made.words(20));
		return { made, block };
	};
	// 720 px with the space above it: a block of 309 misses by 29, one of 310 by 30.
	const will = page(309);
	assert.deepEqual(closed(asked(will.made).report), [[1, { squeeze: 0.75 }]]);
	assert.equal(place(will.made, will.block), '1:690-1:999');
	const not = asked(page(310).made);
	assert.deepEqual([not.report.closed, not.tried, not.same], [[], [], true]);
});

/* ------------------------------------------------------------------------ footBefore: the floor and the space */

/** All that footBefore() says of the edge before column `col`: { floor, above, again }. */
const footAll = (page, col = 1) => page.read((api) => footBefore(page.ctx, api, col, page.doc.body.getBoundingClientRect().top));

/** Its floor and its space. */
const foot = (page, col = 1) => {
	const { floor, above } = footAll(page, col);
	return { floor, above };
};

test('footBefore: the floor is the foot of the box that ends the sheet, with its padding and its rule', () => {
	const page = (...blocks) => {
		const made = sheets();
		return made.write(blocks.map((one) => one(made)), figure(made, 700));
	};
	assert.deepEqual(foot(page((made) => ink(made, 640))), { floor: 640, above: 0 });
	assert.deepEqual(foot(page((made) => made.box('blockquote', {}, { padBottom: 17, ruleBottom: 2 }, ink(made, 600)))), { floor: 619, above: 0 });
	assert.deepEqual(foot(page((made) => made.box('div', {}, { padBottom: 9 }, made.box('div', {}, { padBottom: 17 }, ink(made, 600))))), { floor: 626, above: 0 }, 'a box in a box');
	assert.deepEqual(foot(page((made) => ink(made, 640), (made) => made.box('a', { id: 'here' }, { absolute: true }), (made) => made.box('div', {}, { none: true }, 'Not shown.'))), { floor: 640, above: 0 }, 'what takes no room is no floor');
});

test('footBefore: in a box that goes on, the floor is the last thing in it before the edge; one that has its padding on every piece takes that too', () => {
	const inside = (look) => {
		const page = sheets();
		page.write(ink(page, 100), page.box('div', {}, look, ink(page, 500), figure(page, 700)), page.words(5));
		return foot(page);
	};
	assert.deepEqual(inside({}), { floor: 600, above: 0 });
	assert.deepEqual(inside({ padTop: 10, padBottom: 15, ruleBottom: 1 }), { floor: 610, above: 0 }, 'the box is not at its end: its floor is on the next sheet');
	assert.deepEqual(inside({ padTop: 10, padBottom: 15, ruleBottom: 1, copied: true }), { floor: 626, above: 0 }, 'its padding and rule stand at the foot of each sheet');
});

test('footBefore: what a box that goes on over the edge draws a second time there is told, foot and head, box in box summed; a box that ends or begins at the edge draws nothing twice', () => {
	// holes.js > drawnAgain; lastsheet.js asks for neither side once the box is back in one piece
	const again = (...looks) => {
		const page = sheets();
		const nest = (at) => (at === looks.length ? [ink(page, 500), figure(page, 700)] : [page.box('div', {}, looks[at], ...nest(at + 1))]);
		page.write(ink(page, 100), ...nest(0), page.words(5));
		return footAll(page).again;
	};
	assert.deepEqual(again({}), { foot: 0, head: 0 }, 'a box that is cut and draws its padding once');
	assert.deepEqual(again({ padTop: 10, padBottom: 15, ruleBottom: 1 }), { foot: 0, head: 0 }, 'padding, but not on every piece');
	assert.deepEqual(again({ padTop: 10, padBottom: 15, ruleBottom: 1, copied: true }), { foot: 16, head: 10 });
	assert.deepEqual(again({ padTop: 10, padBottom: 15, copied: true }, { padTop: 4, ruleTop: 1, padBottom: 6, copied: true }), { foot: 21, head: 15 }, 'two boxes, one in the other');
	const whole = sheets();
	whole.write(whole.box('div', {}, { padTop: 10, padBottom: 15, copied: true }, ink(whole, 600)), figure(whole, 700));
	assert.deepEqual(footAll(whole).again, { foot: 0, head: 0 }, 'a box that ends on the sheet before');
});

test('footBefore: the space above is the larger of the two that meet there, its own or its first child\'s, and the one below what ends the sheet or its last child\'s', () => {
	const between = (before, after) => {
		const page = sheets();
		page.write(before(page), after(page), page.words(5));
		return foot(page).above;
	};
	const text = (look) => (page) => ink(page, 600, look);
	const picture = (look) => (page) => figure(page, 700, look);
	const inBox = (look, inner) => (page) => page.box('div', {}, look, inner(page));
	assert.equal(between(text({}), picture({ above: 24 })), 24);
	assert.equal(between(text({ below: 30 }), picture({ above: 24 })), 30);
	assert.equal(between(text({ below: 12 }), picture({ above: 24 })), 24);
	assert.equal(between(text({}), inBox({ above: 5 }, picture({ above: 24 }))), 24, 'a first child\'s space runs out through a box that is open above');
	for (const closed of [{ padTop: 1 }, { padTop: 0.5 }, { ruleTop: 0.5 }]) assert.equal(between(text({}), inBox({ above: 5, ...closed }, picture({ above: 24 }))), 5, 'and not through one that is closed, by however little: there it is in the layout');
	assert.equal(between(inBox({ below: 5 }, text({ below: 30 })), picture({})), 30, 'a last child\'s space runs out through a box that is open below');
	assert.equal(between(inBox({ below: 5, padBottom: 1 }, text({ below: 30 })), picture({})), 5);
});

test('footBefore: where a text runs on over the edge no space comes back, and a page that is one text has no floor', () => {
	const page = sheets();
	page.write(ink(page, 300, { below: 20 }), page.words(60, { above: 24 }));
	assert.deepEqual(foot(page), { floor: 300, above: 0 }, 'the box that ends there is the one above the text');
	const one = sheets();
	one.write(one.words(60));
	assert.deepEqual(foot(one), { floor: 0, above: 0 });
	const note = sheets();
	note.write(note.box('div', {}, { padTop: 10, padBottom: 10, copied: true }, note.words(60)));
	assert.deepEqual(foot(note), { floor: 0, above: 0 }, 'nor has a note that is one text: its padding alone is none');
	const bare = sheets();
	bare.write(ink(bare, 600), figure(bare, 700, { above: 24 }));
	bare.win.getComputedStyle = undefined;
	assert.deepEqual(foot(bare), { floor: 0, above: 0 }, 'without a style nothing can be told');
});

test('footBefore, on pages of any kind: what opens a sheet would stand at the floor and the space it tells, were the sheet before without an end', () => {
	const page = (seed, high) => {
		const next = numbers(seed);
		const pick = (...list) => list[Math.floor(next() * list.length)];
		const made = sheets({ high });
		const gaps = () => ({ above: pick(0, 0, 10, 16, 24), below: pick(0, 10, 16, 20) });
		const block = (deep) => {
			const kind = Math.floor(next() * (deep ? 3 : 4));
			if (kind === 0) return ink(made, 40 + Math.floor(next() * 260), gaps());
			if (kind === 1) return figure(made, 80 + Math.floor(next() * 500), { ...gaps(), padBottom: pick(0, 8) });
			if (kind === 2) return made.box('hr', {}, { height: 3, ...gaps() });
			return made.box('div', {}, { ...gaps(), padTop: pick(0, 0, 10), padBottom: pick(0, 0, 12), ruleBottom: pick(0, 2) }, ...Array.from({ length: 1 + Math.floor(next() * 4) }, () => block(true)));
		};
		return made.write(Array.from({ length: 12 }, () => block(false)));
	};
	let told = 0;
	for (let seed = 1; seed <= COUNT * 3; seed += 1) {
		const [short, long] = [page(seed, 1000), page(seed, 100000)];
		const all = short.text.querySelectorAll('*');
		const places = all.map((el) => short.where(el));
		const at = places.findIndex((one) => one.first === 2);
		// (Where a box is cut and only its floor went over, nothing opens the sheet: such a page says nothing here.)
		if (at < 0 || places[at].top !== 0 || places.some((one, k) => one.first === 1 && one.last > 1 && !all[k].contains(all[at]))) continue;
		const { floor, above } = foot(short);
		told += 1;
		assert.equal(floor + above, long.where(long.text.querySelectorAll('*')[at]).top, `page ${seed}: ${floor} and ${above}`);
	}
	assert.ok(told > COUNT, `asked of ${told} pages`);
});

/* ------------------------------------------------------------------------------------------ pages of any kind */

/**
 * A page of four parts, each on a sheet of its own to begin with: a text that leaves 200 to 440 px free, a heading
 * or not, what announces the block (one line or two, a list, the last line of a box, a label, a line without the
 * mark), and a block that stays whole and has no room under them. `parts`: for each what holds the mark (null for a
 * label or no mark), what is held to the block besides, and the block.
 */
function partsPage(seed) {
	const next = numbers(seed);
	const int = (from, to) => from + Math.floor(next() * (to - from + 1));
	const pick = (...list) => list[int(0, list.length - 1)];
	const page = sheets();
	const { box, words } = page;
	const gap = () => ({ above: pick(0, 0, 10, 16), below: pick(0, 10, 16, 20) });
	const announces = {
		line: () => { const el = line(page, int(20, 200), gap()); return [el, [el]]; },
		'two lines': () => { const [one, el] = [line(page, 20, gap()), line(page, int(20, 150), gap())]; return [el, [one, el]]; },
		list: () => { const el = marked(page, box('ul', {}, gap(), box('li', {}, { height: int(20, 160) }, 'A point.'))); return [el, [el]]; },
		'end of a box': () => { const el = line(page, int(20, 160), { below: pick(0, 10) }); const outer = box('div', {}, gap(), el); marked(page, el, outer); return [el, [outer]]; },
		label: () => [null, [marked(page, words(int(1, 3), gap(), { [LABEL]: '' }))]],
		unmarked: () => [null, [words(int(1, 3), { ...gap(), after: 'avoid' })]],
	};
	const moves = {
		figure: (height) => page.box('figure', {}, { ...gap(), padBottom: pick(0, 0, 8) }, page.picture(height, {}, { natural: pick(0, 500, 1500) })),
		whole: (height) => box('div', { [MARKS.solid]: '' }, { ...gap(), height }, 'Whole.'),
		listing: () => page.listing(int(12, 20), gap()),
		'whole box': (height) => box('blockquote', { [MARKS.whole]: '' }, { ...gap(), padTop: 10, padBottom: 10 }, box('div', { [MARKS.solid]: '' }, { height }, 'Whole.'), words(2)),
	};
	const parts = [];
	for (let k = 0; k < 4; k += 1) {
		const text = ink(page, int(560, 800), { ...gap(), before: k ? 'page' : 'auto' });
		const head = next() < 0.5 ? heading(page, int(24, 44), { above: pick(20, 30), below: pick(8, 12) }) : null;
		const [lead, written] = announces[pick(...Object.keys(announces))]();
		const block = moves[pick(...Object.keys(moves))](int(300, 600));
		const opened = next() < 0.3 ? box('div', {}, { ...gap(), padTop: pick(0, 6) }, block, words(2)) : block;
		const all = [...(head ? [head] : []), ...written, opened];
		page.write(text, next() < 0.2 ? box('li', {}, gap(), ...all) : all, words(int(4, 9), gap()));
		parts.push({ text, head, lead, block, opened, last: written.at(-1), under: Boolean(head) && Boolean(lead) && (written[0] === lead || written[0].firstElementChild === lead) });
	}
	return { page, parts };
}

test('on pages of any kind: what the report calls parted is parted. The line ends the sheet with the hole, no more than a fifth of it is left, and the block opens the next', () => {
	const seen = { parted: 0, others: 0, left: 0 };
	for (let seed = 1; seed <= COUNT; seed += 1) {
		const { page, parts } = partsPage(seed);
		const marks = page.text.querySelectorAll(`[${NEXT}]`).length;
		const sheetsBefore = page.count();
		const { report, tried } = asked(page);
		const parted = report.closed.filter((one) => one.parted);
		const free = parts.filter(({ lead }) => lead && !lead.hasAttribute(NEXT));
		const name = `page ${seed}`;
		assert.deepEqual([free.length, marks - page.text.querySelectorAll(`[${NEXT}]`).length], [parted.length, parted.length], `${name}: one mark gone for each`);
		assert.deepEqual(tried.filter((one) => one.how === 'release-lead' && one.stays).map((one) => one.sheet), parted.map((one) => one.sheet), name);
		const feet = page.feet();
		free.forEach(({ lead, opened, last }, k) => {
			const { sheet, el } = parted[k];
			assert.deepEqual([page.where(lead).last, page.where(last).last, page.where(opened).first, page.where(opened).top], [sheet, sheet, sheet + 1, 0], `${name}: ${el}`);
			assert.ok(feet[sheet - 1] <= 0.2, `${name}: sheet ${sheet} is ${feet[sheet - 1]} empty`);
			const said = tried.find((one) => one.how === 'release-lead' && one.stays && one.sheet === sheet).left;
			assert.equal(said, Math.round(feet[sheet - 1] * 100) / 100, `${name}: what the log says of sheet ${sheet}`);
		});
		assert.ok(page.count() <= sheetsBefore, `${name}: ${sheetsBefore} sheets, and ${page.count()}`);
		seen.parted += parted.length;
		seen.others += report.closed.length - parted.length;
		seen.left += report.left.length;
	}
	assert.ok(seen.parted > COUNT / 2 && seen.others > 5 && seen.left > COUNT / 2, `the pages are worth asking: ${JSON.stringify(seen)}`);
});

test('on pages of any kind: no hole is left that a marked line before its block would have closed, and a line whose block was brought back is as it was', () => {
	let looked = 0;
	for (let seed = 1; seed <= COUNT; seed += 1) {
		const { page, parts } = partsPage(seed);
		const [gaveUp, spent] = [new Map(), { tries: 0 }];
		asked(page, gaveUp, spent);
		const { report } = asked(page, gaveUp, spent);
		for (const { text, lead, block, under } of parts) {
			if (!lead || !lead.hasAttribute(NEXT)) continue;
			// (right under a heading a text of fewer than three lines stays with its block, whatever it would close)
			const stands = page.where(lead);
			if (under && stands.first === stands.last && Math.round((stands.bottom - stands.top) / 20) < 3) continue;
			const sheet = page.where(text).last;
			if (!report.left.some((one) => one.sheet === sheet) || page.where(block).first !== sheet + 1 || page.where(lead).first !== sheet + 1) continue;
			lead.removeAttribute(NEXT);
			const [at, empty] = [page.where(lead).last, page.feet()[sheet - 1]];
			lead.setAttribute(NEXT, '');
			looked += 1;
			assert.ok(at !== sheet || empty > 0.2, `page ${seed}: the line would end sheet ${sheet} and leave ${empty} of it`);
		}
	}
	assert.ok(looked > 5, `asked of ${looked} lines`);
});

test('on pages of any kind: the ledger gives the page back, measures that fail leave no line half let go, and the same page gets the same answer', () => {
	for (let seed = 1; seed <= COUNT; seed += 1) {
		const { page } = partsPage(seed);
		const was = page.still();
		const mark = page.ctx.ledger.mark();
		const [first, step] = [asked(page).report, page.step()];
		const after = page.still();
		assert.deepEqual(page.ctx.ledger.rollback(mark).failed, []);
		assert.equal(page.still(), was, `page ${seed}`);
		assert.deepEqual([asked(page).report, page.step().tried, page.still()], [first, step.tried, after], `page ${seed}, asked again from the start`);
		page.ctx.ledger.rollback(mark);
		// Every other try fails: what is told is what stands.
		const next = numbers(seed * 7 + 1);
		page.fails = (why) => why === 'fit' && next() < 0.5;
		const marks = page.text.querySelectorAll(`[${NEXT}]`).length;
		const { report } = asked(page);
		page.fails = null;
		assert.equal(marks - page.text.querySelectorAll(`[${NEXT}]`).length, report.closed.filter((one) => one.parted).length, `page ${seed}, with measures that fail`);
		page.ctx.ledger.rollback(mark);
		assert.equal(page.still(), was, `page ${seed}`);
	}
});

/* --------------------------------------------------------------------------- what it does not do today (todo) */

/** A displayed formula as the built pages have it: a span among the blocks, set as a block (katex.css). */
const formula = (page, height, look = {}) => page.box('span', { class: 'katex-display' }, { height, ...look }, 'E = mc');

test('footBefore: a displayed formula is a block: the space above it counts where it opens a sheet, its foot and the space below it where it ends one', () => {
	const page = (...blocks) => {
		const made = sheets();
		return made.write(blocks.map((one) => one(made)));
	};
	const [opens, ends] = [
		page((made) => ink(made, 700, { below: 16 }), (made) => formula(made, 400, { above: 12, below: 15 }), (made) => made.words(5)),
		page((made) => ink(made, 500, { below: 16 }), (made) => formula(made, 100, { above: 12, below: 15 }), (made) => figure(made, 700)),
	];
	assert.deepEqual([foot(opens), foot(ends)], [{ floor: 700, above: 16 }, { floor: 616, above: 15 }]);
});

test('a formula that misses its sheet by less than the spaces can give comes back, as a box of its size does', () => {
	const page = (make) => {
		const made = sheets();
		made.write(texts(made, 6), make(made, { above: 24, below: 20 }), made.words(20));
		return made;
	};
	const box = asked(page((made, look) => made.box('div', { [MARKS.solid]: '' }, { height: 300, ...look }, 'Whole.'))).report;
	assert.deepEqual(closed(box), [[1, { squeeze: 0.76 }]], 'it misses by the 24 px above it');
	const { report } = asked(page((made, look) => formula(made, 300, look)));
	assert.deepEqual([closed(report), report.left.map((one) => one.why)], [closed(box), []]);
});

test('on a sheet of text and formulas a squeeze counts and draws the spaces that are there, those at the formulas with them', () => {
	// Seven times two lines and a formula (12 px between them, 15 under the formula), then a box that misses by 11 px.
	const page = (make) => {
		const made = sheets();
		const block = made.box('div', { [MARKS.solid]: '' }, { height: 262 }, 'Whole.');
		made.write(Array.from({ length: 7 }, () => [made.words(2, { below: 12 }), make(made, 40, { above: 12, below: 15 })]).flat(), block, made.words(20));
		return made;
	};
	const box = asked(page((made, height, look) => made.box('div', { [MARKS.solid]: '' }, { height, ...look }, 'Whole.')));
	assert.deepEqual([closed(box.report), box.tried.map((one) => [one.of, one.stays])], [[[1, { squeeze: 0.9 }]], [[189, true]]], 'what boxes of the same size give');
	const { report, tried } = asked(page(formula));
	assert.deepEqual([closed(report), tried.map((one) => [one.of, one.stays])], [closed(box.report), [[189, true]]]);
});

test('a formula right under a heading, held to the picture after it, is the one line there and stays; a tall one lets go as a text does', () => {
	// (linesOf: a displayed formula is ONE line up to 3.6 lines high, 72 px here, the measure by which keeps.js holds it to what
	// follows as the heading's one line. Counted by its height, one of 60 px was three lines: the heading and the formula ended
	// the sheet, the pair keeps.js is there to keep off a sheet's foot.)
	const low = announced({ lead: (made) => marked(made, formula(made, 60)) });
	const kept = asked(low.page).report;
	assert.deepEqual([closed(kept), kept.left.map((one) => [one.sheet, one.why]), place(low.page, low.lead)], [[], [[1, 'too-small']], '2:40-2:100']);
	const { page, lead, block } = announced({ lead: (made) => marked(made, formula(made, 80)) });
	const { report } = asked(page);
	assert.deepEqual([closed(report), report.left], [[[1, { parted: true }]], []]);
	assert.deepEqual([place(page, lead), place(page, block)], ['1:780-1:860', '2:0-2:850']);
});

test('a sentence lets go of the displayed formula it runs on into where the two left a hole, as a line lets go of its picture', () => {
	// (PARTS_FORMULA in holes.js. keeps.js holds the two together; where the formula does not fit what is left of a sheet
	// and nothing brings it back, the sentence ends that sheet and the formula opens the next: seen on two sheets of the
	// mathematics site, both fuller and better for it. Not right under a heading: see thinUnderHead.)
	const page = sheets();
	const [sentence, block] = [marked(page, page.words(3)), formula(page, 300, { above: 12, below: 15 })];
	page.write(ink(page, 740), sentence, block, page.words(20));
	assert.equal(place(page, sentence), '2:0-2:60');
	const { report } = asked(page);
	assert.deepEqual([closed(report), place(page, sentence), page.where(block).first, page.where(block).top], [[[1, { parted: true }]], '1:740-1:800', 2, 0]);
});

test('a formula its sentence let go of opens the next sheet with a px of room above it; a picture has none, and a try that is refused leaves none', () => {
	// (KaTeX's ink rises a fraction of a px above a formula's box. Where a formula opened a sheet, the tops of its four tall
	// brackets were printed at the very foot of the sheet before, a tenth of a millimetre high: the one such place on 1985
	// sheets, and a text let go is nearly the only way a formula comes to open a sheet.)
	const room = (el) => [el.style.getPropertyValue('padding-top'), el.style.getPropertyPriority('padding-top')];
	const page = sheets();
	const [sentence, block] = [marked(page, page.words(3)), formula(page, 300, { above: 12, below: 15 })];
	page.write(ink(page, 740), sentence, block, page.words(20));
	const mark = page.ctx.ledger.mark();
	assert.deepEqual(closed(asked(page).report), [[1, { parted: true }]]);
	assert.deepEqual(room(block), ['1px', 'important']);
	page.ctx.ledger.rollback(mark);
	assert.deepEqual([room(block), sentence.hasAttribute(NEXT)], [['', ''], true], 'through the ledger: given back with the page');
	// in a paragraph that holds nothing else, the formula is what gets the room
	const boxed = sheets();
	const inner = formula(boxed, 300);
	const [words, para] = [marked(boxed, boxed.words(3)), boxed.box('p', {}, { above: 12, below: 15 }, inner)];
	boxed.write(ink(boxed, 740), words, para, boxed.words(20));
	assert.deepEqual(closed(asked(boxed).report), [[1, { parted: true }]]);
	assert.deepEqual([room(inner), room(para)], [['1px', 'important'], ['', '']]);
	// a picture's ink ends at its box
	const pictured = announced();
	assert.deepEqual(closed(asked(pictured.page).report), [[1, { parted: true }]]);
	assert.deepEqual([room(pictured.block), room(pictured.block.firstElementChild)], [['', ''], ['', '']]);
	// refused (201 px of the sheet would stay empty under the sentence): nothing stays behind
	const refused = sheets();
	const [lead, tall] = [marked(refused, refused.words(3)), formula(refused, 300, { above: 12, below: 15 })];
	refused.write(ink(refused, 739), lead, tall, refused.words(20));
	const { report, same } = asked(refused);
	assert.deepEqual([closed(report), room(tall), same], [[], ['', ''], true]);
});

test('a text held to a quotation that is held to the block lets go where the quotation cannot: the chain parts at the lowest link that fits', () => {
	// (A sentence, a quotation that ends in a colon, a listing: the text rules hold all three together. On a deck the
	// card's question, its label, the sentence and the quotation came to 376 px for a room of 293: only the quotation
	// was asked, it could not end the sheet, and 36% of it stayed empty, a sheet more, where the sentence alone could.)
	const chain = (quoted) => {
		const page = sheets();
		const [head, lead] = [heading(page), line(page, 60)];
		const quote = marked(page, page.box('blockquote', {}, { height: quoted }, 'Quoted words:'));
		const block = figure(page, 600);
		page.write(ink(page, 740), head, lead, quote, block, page.words(20));
		return { page, head, lead, quote, block };
	};
	const { page, head, lead, quote, block } = chain(250);
	assert.deepEqual([head, lead, quote, block].map((el) => place(page, el)), ['2:0-2:40', '2:40-2:100', '2:100-2:350', '2:350-2:950'], 'all four moved');
	const { report, tried } = asked(page);
	assert.deepEqual([closed(report), report.left], [[[1, { parted: true }]], []]);
	assert.deepEqual(tried, [{ sheet: 1, how: 'release-lead', stays: true, left: 0.16 }]);
	assert.deepEqual([head, lead, quote, block].map((el) => place(page, el)), ['1:740-1:780', '1:780-1:840', '2:0-2:250', '2:250-2:850']);
	assert.deepEqual([lead.hasAttribute(NEXT), lead.getAttribute('data-pe-parted'), quote.hasAttribute(NEXT), quote.hasAttribute('data-pe-parted')], [false, '', true, false], 'the quotation still holds its block');
	// the quotation fits the room: it is the one that lets go, and the sentence stays held to it
	const low = chain(100);
	assert.deepEqual(closed(asked(low.page).report), [[1, { parted: true }]]);
	assert.deepEqual([low.lead, low.quote, low.block].map((el) => place(low.page, el)), ['1:780-1:840', '1:840-1:940', '2:0-2:600']);
	assert.deepEqual([low.lead.hasAttribute(NEXT), low.quote.hasAttribute(NEXT)], [true, false]);
});

/* ------------------------------------------------------------------------------- a text cut by its own hold */

/** A text of so many lines that leads to what prints after it, held by the mark (a browser cuts it two lines before its end where that does not fit under it). */
const sentence = (page, lines, look = {}) => marked(page, page.box('p', {}, { lines, ...look }, 'Words that lead to the drawing:'));

/** A page that ends its first sheet inside such a text: `foot` px of text, the text of `lines` lines, a figure `block` px tall. */
function cut({ foot = 700, lines = 8, block = 400, look = {} } = {}) {
	const page = sheets();
	const made = { page, text: ink(page, foot), lead: sentence(page, lines, look), block: figure(page, block) };
	page.write(made.text, made.lead, made.block, page.words(20));
	return made;
}

test('a text cut by its own hold lets go of its block: its last two lines come back, it ends the sheet whole, and the block opens the next one', () => {
	// (Eight lines from 700 on end at 860 and fit; the figure of 400 does not stand under them, so the browser
	// turns the page two lines before the end: six lines, 180 px of white under a sentence that stops halfway,
	// and its last two lines over the figure on the next sheet.)
	const { page, lead, block } = cut();
	assert.deepEqual([lead, block].map((el) => place(page, el)), ['1:700-2:40', '2:40-2:440'], 'cut: six lines and two');
	assert.deepEqual(page.feet().slice(0, 1), [0.18], 'a short foot, in the middle of a sentence');
	const was = page.still();
	const { report, tried, counted } = asked(page);
	assert.deepEqual([lead, block].map((el) => place(page, el)), ['1:700-1:860', '2:0-2:400']);
	assert.deepEqual(report, { before: 0, closed: [{ sheet: 1, empty: 0.18, kind: 'picture', need: 0.32, near: true, el: '/figure[1]', parted: true, torn: true }], left: [] });
	assert.deepEqual(tried, [{ sheet: 1, how: 'release-cut', stays: true, left: 0.14 }]);
	assert.deepEqual([page.calls, counted], [['holes', 'fit', 'holes'], 1], 'one look, one counted try, and the look that tells whether the page is the worse for it');
	assert.deepEqual([lead.hasAttribute(NEXT), lead.getAttribute('data-pe-parted')], [false, ''], 'let go on purpose, and said so');
	page.ctx.ledger.restore();
	assert.equal(page.still(), was, 'leaving gives the page back');
});

test('a hole under a text cut by its hold: the text is made whole where nothing brings its block back, and the hole that is left is told as left', () => {
	// (500 px, eight lines, a figure of 900: six lines end the sheet at 620, 38% empty; at no size it may have
	// does the figure stand under the two lines. Whole, the text ends at 660 and the figure opens the next sheet.)
	const { page, lead, block } = cut({ foot: 500, block: 900 });
	assert.deepEqual([lead, block].map((el) => place(page, el)), ['1:500-2:40', '2:40-2:940']);
	const { report, tried } = asked(page);
	assert.deepEqual([lead, block].map((el) => place(page, el)), ['1:500-1:660', '2:0-2:900']);
	assert.deepEqual(closed(report), [[1, { parted: true }]]);
	assert.equal(report.closed[0].torn, true);
	assert.deepEqual(report.left.map(({ sheet, empty, why }) => [sheet, empty, why]), [[1, 0.34, 'too-small']], 'the hole is smaller by the two lines, and still told');
	assert.equal(tried.filter((one) => one.how === 'release-cut' && one.stays).length, 1);
});

test('a text cut by its hold stays held where the sheet\'s spaces bring its block back under it: nothing is parted for what a squeeze gives', () => {
	// (90 px, five paragraphs with 20 px under each, the text from 690 on, 10 px, a box of 150 kept whole: it ends at
	// 1010. A picture there would be drawn a little smaller first, as for any short foot, and nothing parted either.)
	const page = sheets();
	const paras = Array.from({ length: 5 }, () => page.words(5, { below: 20 }));
	const lead = sentence(page, 8, { below: 10 });
	const block = page.box('div', { [MARKS.whole]: '' }, { height: 150 }, 'A box kept whole.');
	page.write(ink(page, 90), ...paras, lead, block, page.words(20));
	assert.deepEqual([lead, block].map((el) => place(page, el)), ['1:690-2:40', '2:50-2:200'], 'cut');
	const { report } = asked(page);
	assert.equal(report.closed.length, 1);
	assert.ok(report.closed[0].squeeze > 0 && !report.closed[0].parted, 'closed by the spaces');
	assert.deepEqual([page.where(lead).last, page.where(block).last, lead.hasAttribute(NEXT)], [1, 1, true], 'the text and its block on one sheet, held as before');
});

test('what may be cut by its hold and let go, and what is left alone', () => {
	// a text cut where its sheet is full is cut as any text is: nothing is tried
	const full = cut({ foot: 860, lines: 8, block: 200 });
	assert.deepEqual(place(full.page, full.lead), '1:860-2:40', 'seven lines fill the sheet, one would be alone: six and two');
	assert.deepEqual([asked(full.page).report.closed, full.lead.hasAttribute(NEXT)], [[], true]);
	// a text that is not held is cut by nobody's hold
	const free = cut();
	free.lead.removeAttribute(NEXT);
	assert.deepEqual([place(free.page, free.lead), asked(free.page).report.closed], ['1:700-1:860', []]);
	// a list held to its picture, cut between its items, is whole again as a paragraph is
	const page = sheets();
	const items = Array.from({ length: 6 }, () => page.box('li', {}, { lines: 2 }, 'A point.'));
	const list = marked(page, page.box('ul', {}, {}, ...items));
	const block = figure(page, 400);
	page.write(ink(page, 620), list, block, page.words(20));
	const before = place(page, list);
	const { report } = asked(page);
	assert.deepEqual([before, place(page, list), place(page, block)], ['1:620-2:40', '1:620-1:860', '2:0-2:400']);
	assert.deepEqual(closed(report), [[1, { parted: true }]]);
});

test('a text cut by its hold inside a box that is closed on every piece comes back with the room the box\'s foot leaves it', () => {
	// (A note with 16 px of padding and rule at each end, drawn on every piece: its text of eight lines is cut
	// before the quotation it leads to. The two lines come back under the six, over the note's foot.)
	const page = sheets();
	const lead = sentence(page, 8);
	const quote = page.box('blockquote', {}, { height: 300 }, 'Quoted words.');
	const note = page.box('div', { class: 'theme-admonition', 'data-pe-tall': '' }, { padTop: 16, padBottom: 16, copied: true, whole: false }, page.words(4), lead, quote, page.words(6));
	page.write(ink(page, 600), note, page.words(20));
	assert.deepEqual([place(page, lead), place(page, quote)], ['1:696-2:56', '2:56-2:356'], 'cut inside the note');
	const { report } = asked(page);
	assert.deepEqual([place(page, lead), place(page, quote)], ['1:696-1:856', '2:16-2:316']);
	assert.deepEqual(closed(report), [[1, { parted: true }]]);
});

test('a title set as a list is a label, and never what ends a sheet', () => {
	// "2. **A title**": one item that is nothing but a short bold label (keeps.js: isTitleList).
	const title = (made) => marked(made, made.box('ol', {}, { above: 12, below: 12 }, made.box('li', {}, {}, made.box('strong', {}, { lines: 1 }, 'A title'))));
	const { page, lead } = announced({ lead: title });
	assert.equal(place(page, lead), '2:52-2:72', 'under its heading, over its picture');
	const { report } = asked(page);
	assert.deepEqual([page.where(lead).first, closed(report)], [2, []]);
});

test('what this repair parts on purpose is not told as a fault', () => {
	const { page, lead } = announced({ block: (made) => made.box('p', { [MARKS.figure]: '' }, {}, made.picture(850)) });
	assert.deepEqual(closed(asked(page).report), [[1, { parted: true }]]);
	const blocks = page.text.children.map((el, i) => {
		const { first, last } = page.where(el);
		return { el, i, tag: el.localName, sheet: first, spans: last - first + 1, why: 'flow' };
	});
	const on = (n) => blocks.filter((one) => one.sheet <= n && one.sheet + one.spans > n).map((one) => one.i);
	const measured = { textArea: { w: 600, h: 1000 }, sheets: page.count(), blocks, perSheet: Array.from({ length: page.count() }, (_, k) => ({ n: k + 1, used: 0, free: 0, first: on(k + 1)[0], last: on(k + 1).at(-1) })) };
	assert.equal(blocks[measured.perSheet[0].last].el === lead, true);
	assert.deepEqual(orphanLabels(measured, (el) => page.ctx.log.el(el)), []);
});

test('a line in a note that fits the room lets go, however little is left under it', () => {
	const page = sheets();
	const [lead, block] = [line(page, 260), figure(page, 700)];
	page.write(ink(page, 20), page.box('div', { class: 'theme-admonition', [MARKS.tall]: '' }, { padTop: 10, padBottom: 10, copied: true }, ink(page, 700), lead, block, page.words(5)));
	assert.deepEqual(closed(asked(page).report), [[1, { parted: true }]]);
	assert.equal(place(page, lead), '1:730-1:990');
});

test('a line that ends a box with a floor lets go only where the floor stays with it: the block opens the next sheet', () => {
	const page = sheets();
	const [lead, block] = [line(page, 260), figure(page, 700)];
	const box = page.box('div', {}, { padBottom: 20 }, lead);
	marked(page, lead, box);
	page.write(ink(page, 730), box, block, page.words(20));
	asked(page);
	const at = page.where(block);
	assert.ok(at.first === 2 && (at.top === 0 || lead.hasAttribute(NEXT)), `the picture stands ${at.top} px down sheet 2, under the box's floor`);
});

test('the line is found out through every box the block opens, and in through every last one', () => {
	for (const [out, deep] of [[8, 0], [0, 6], [9, 0], [0, 7]]) {
		const page = sheets();
		const lead = line(page);
		let block = figure(page, 700);
		for (let k = 0; k < out; k += 1) block = page.box('div', {}, {}, block);
		const boxes = [];
		for (let k = 0; k < deep; k += 1) boxes.push(page.box('div', {}, {}, boxes.at(-1) || lead));
		marked(page, lead, ...boxes);
		page.write(ink(page, 740), boxes.at(-1) || lead, block, page.words(20));
		assert.deepEqual(closed(asked(page).report), [[1, { parted: true }]], `${out} out, ${deep} in`);
	}
});

/* ---------------------------------------------------------------------------------- inside a whole settle */
// (These come last: the first page of t3-paper.mjs gives every element of the fake document another way to answer for
// its boxes, for good, and no page of t5-sheets.mjs can be made after it.)

/** A line of a Letter sheet's page that announces what follows it: held by its mark. Two or three lines stay whole. */
function spoken(p, lines = 1) {
	const el = p.make('p', { [NEXT]: '', ...(lines === 2 || lines === 3 ? { [MARKS.solid]: '' } : {}) }, 'The drawing shows it:');
	return p.block(el, {
		below: '--pe-gap',
		rows() {
			this.holdsNext = el.hasAttribute(NEXT);
			return Array.from({ length: lines }, (_, k) => ({ height: p.line(), node: el.childNodes[0], keep: el.hasAttribute(MARKS.solid) || k < 2 || lines - k < 2 }));
		},
	});
}

/** A box kept whole on such a page, with no picture in it to draw smaller. */
const boxed = (p, height) => {
	const el = p.make('div', { [MARKS.whole]: '' }, 'A box kept whole.');
	return p.block(el, { below: '--pe-gap', rows: () => [{ height, node: el.childNodes[0] }] });
};

/** Contents, `first` lines of text, a heading, an announcing line and a block, then text: { p, head, lead, block }. */
function spokenPage(first, lines, make) {
	const p = paper();
	p.contents('part');
	p.words(first, { below: 0 });
	const [head, lead] = [p.heading('A part', 'part'), spoken(p, lines)];
	const block = make(p);
	p.words(6);
	p.words(20);
	return { p, head, lead, block };
}

/** One settle: its result, the page as it then lies, and what each asking for the holes said. */
function settled(p) {
	const before = p.log.read().steps.length;
	const result = settle(p.ctx, { standing: p.standing });
	const { steps, issues } = p.log.read();
	return { result, laid: p.lay(), issues, askings: steps.slice(before).filter((one) => one.name === 'holes').map((one) => one.data) };
}

/** Where each of the elements starts: [sheet, px down it]. */
const starts = (laid, ...elements) => elements.map((el) => [laid.sheetOf(el), Math.round(laid.topOf(el))]);

test('in a whole settle: the heading and its three lines end the sheet, the picture opens the next, and the contents name the sheet the heading came back to', () => {
	const { p, head, lead, block } = spokenPage(29, 3, (page) => page.picture(680));
	assert.deepEqual(starts(p.lay(), head, lead, block.parentElement), [[2, 0], [2, 51], [2, 123]], 'all three moved, off a sheet 29% empty');
	const { result, laid, askings, issues } = settled(p);
	assert.deepEqual(closed(result.holes), [[1, { parted: true }]]);
	assert.deepEqual([result.holes.before, result.holes.left, result.converged, issues], [1, [], true, []]);
	assert.deepEqual(starts(laid, head, lead, block.parentElement), [[1, 648], [1, 699], [2, 0]]);
	const left = (p.H - laid.used[0]) / p.H;
	assert.deepEqual(askings.map(({ tried, tries }) => [tried, tries]), [[[{ sheet: 1, how: 'release-lead', stays: true, left: Math.round(left * 100) / 100 }], 1], [[], 1]], 'tried once, by the first of the two askings');
	assert.equal(p.doc.querySelector('.pe-toc [data-pe-page]').textContent, '1');
});

test('in a whole settle: a heading with one line under it, or two, does not end a sheet for a hole: the hole is the end of a part, and the three stay together', () => {
	// (holes.js > thinUnderHead. On a page of the mathematics site the heading and its "Consider the following:" ended a
	// sheet, the formula stood overleaf: worse than the foot 29% empty it closed.)
	for (const [lines, tall, down, need] of [[1, 760, 83, 0.178], [2, 700, 103, 0.165]]) {
		const { p, head, lead, block } = spokenPage(29, lines, (page) => page.picture(tall));
		const { result, laid, askings } = settled(p);
		assert.deepEqual(starts(laid, head, lead, block.parentElement), [[2, 0], [2, 51], [2, down]], `${lines} line(s)`);
		assert.deepEqual([closed(result.holes), result.holes.left.map((one) => [one.sheet, one.empty, one.need, one.why])], [[], [[1, 0.29, need, 'too-small']]]);
		// (The hole is left, so the page is settled afresh from smaller spaces, twice: lastsheet.js > fewerHoles. Two askings a
		// settle. At 0.85 the text leaves 37.48 px more on sheet 1, and the picture could be drawn at 0.24 of its size there: the
		// hole stays, and the text is let go for it no more than before.)
		assert.deepEqual([askings.map(({ tried, tries }) => [tried, tries]), lead.hasAttribute(NEXT)], [Array(6).fill([[], 0]), true], 'and nothing is tried for it');
		assert.deepEqual(p.log.read().steps.filter((one) => one.name === 'spaces').map(({ data }) => [data.tried.map((one) => [one.factor, one.holes]), data.kept]), [[[[0.92, 1], [0.85, 1]], false]]);
		assert.equal(p.doc.querySelector('.pe-toc [data-pe-page]').textContent, '2');
	}
});

test('in a whole settle: a page whose lines let go is made again from its notes as it was, and leaving gives it back', () => {
	const { p, lead } = spokenPage(29, 3, (page) => page.picture(680));
	const was = wholePage(p.doc);
	const first = settled(p);
	const page = wholePage(p.doc);
	assert.equal(lead.hasAttribute(NEXT), false);
	const second = settled(p);
	assert.deepEqual([second.result.again, second.result.sheets, second.result.holes, second.askings], [true, first.result.sheets, first.result.holes, []]);
	assert.equal(wholePage(p.doc), page);
	p.ctx.ledger.restore();
	assert.equal(wholePage(p.doc), was);
	assert.equal(lead.getAttribute(NEXT), '');
});

/** A page drawn by lot: parts of one to five texts, a heading or not, an announcing line or not, a picture or a box; and the closing lines. */
function settledPage(seed) {
	const next = numbers(seed);
	const int = (from, to) => from + Math.floor(next() * (to - from + 1));
	const p = paper();
	const headed = Array.from({ length: int(2, 5) }, () => next() < 0.6);
	const ids = headed.flatMap((yes, k) => (yes ? [`part-${k}`] : []));
	if (ids.length) p.contents(...ids);
	const parts = headed.map((yes, k) => {
		for (let n = int(1, 5); n > 0; n -= 1) p.words(int(2, 14));
		const head = yes ? p.heading(`Part ${k}`, `part-${k}`) : null;
		const lines = [1, 2, 3, 3, 3, 4][int(0, 5)];
		const lead = next() < 0.9 ? spoken(p, lines) : null;
		const block = next() < 0.7 ? p.picture(int(200, 700)).parentElement : boxed(p, int(300, 700));
		return { head, lead, block, lines };
	});
	p.words(int(4, 20));
	p.colophon();
	return { p, parts };
}

/**
 * Whether a text these askings let go on a sheet left it no more than a fifth empty, and a repair further up came after
 * it: what follows that one stands higher on its sheets, and the foot under the text is emptier than it was left.
 */
const roseAfter = (askings, sheet) => askings.some(({ tried }) => tried.some((one, k) => one.how === 'release-lead' && one.stays && one.sheet === sheet && one.left <= 0.2 && tried.slice(k + 1).some((later) => later.stays && later.sheet < sheet)));

test('in a whole settle, on pages drawn by lot: what the log calls parted is so on the page that is left, and the page is made again the same', () => {
	let parted = 0;
	let torn = 0;
	const risen = [];
	for (let seed = 1; seed <= COUNT * 4; seed += 1) {
		const { p, parts } = settledPage(seed);
		const { result, laid, askings, issues } = settled(p);
		const free = parts.filter(({ lead }) => lead && !lead.hasAttribute(NEXT));
		assert.equal(free.length, result.holes.closed.filter((one) => one.parted).length, `page ${seed}`);
		// (a text that its own hold had cut is whole again whatever it leaves under it: only a text of four lines can be cut)
		let cut = result.holes.closed.filter((one) => one.torn).length;
		torn += cut;
		for (const { lead, block, lines } of free) {
			const sheet = laid.sheetOf(lead);
			assert.deepEqual(starts(laid, block), [[sheet + 1, 0]], `page ${seed}: the block opens the next sheet`);
			const empty = (p.H - laid.used[sheet - 1]) / p.H;
			if (empty <= 0.2) continue;
			if (lines === 4 && cut > 0) cut -= 1;
			else {
				assert.ok(roseAfter(askings, sheet), `page ${seed}: sheet ${sheet} ends at ${laid.used[sheet - 1]} of ${p.H}`);
				assert.ok(empty < 0.25 || result.holes.left.some((one) => one.sheet === sheet), `page ${seed}: sheet ${sheet} is no hole, or told as one`);
				risen.push(seed);
			}
		}
		for (const { tries, of } of askings) assert.ok(tries <= of, `page ${seed}`);
		assert.deepEqual([result.converged, issues], [true, []], `page ${seed}`);
		const numbersNow = p.doc.querySelectorAll('.pe-toc [data-pe-page]').map((slot) => slot.textContent);
		assert.deepEqual(numbersNow, parts.filter(({ head }) => head).map(({ head }) => String(laid.sheetOf(head))), `page ${seed}: the contents`);
		const page = wholePage(p.doc);
		if (!free.length) continue;
		parted += free.length;
		assert.deepEqual([settled(p).result.again, wholePage(p.doc) === page], [true, true], `page ${seed}`);
	}
	assert.ok(parted > 5, `${parted} lines let go`);
	assert.ok(torn > 0, `${torn} of them cut by their own hold`);
	// (Page 30. The spaces at 0.92 close its two holes. There its last text left 15% of sheet 7 when it let go; then the text at
	// the foot of sheet 3, cut by its own hold, took its two lines back from the head of sheet 4: all that follows stands higher,
	// and sheet 7 is 22% empty. It is not the smaller spaces that do it: of the pages 161 to 1600, which are not drawn here, 950,
	// 1149 and 1205 tell the same without them, and on 1149 the foot is a hole again, and told as one.)
	assert.deepEqual(risen, [30]);
});

test('in a whole settle: a formula that misses its sheet by 2 px comes back, and the page takes two sheets', () => {
	const page = (tag, attributes) => {
		const p = paper();
		p.contents('part');
		p.heading('A part', 'part');
		for (const lines of [5, 6, 5, 4, 4]) p.words(lines);
		const block = p.make(tag, attributes, 'E = mc');
		p.block(block, { above: '--pe-math-above', below: '--pe-math-below', rows: () => [{ height: 242, node: block.childNodes[0] }] });
		for (const lines of [12, 14, 14]) p.words(lines);
		return p;
	};
	const box = settled(page('div', { [MARKS.solid]: '' })).result;
	assert.deepEqual([closed(box.holes), box.sheets], [[[1, { squeeze: 0.94 }]], 2]);
	const { holes, sheets: count } = settled(page('span', { class: 'katex-display' })).result;
	assert.deepEqual([closed(holes), holes.left, count], [closed(box.holes), [], 2]);
});

test('in a whole settle: on a page of text and formulas a box that misses its sheet by 13 px comes back, and the page takes two sheets', () => {
	const page = (tag, attributes) => {
		const p = paper();
		p.contents('part');
		p.heading('A part', 'part');
		for (let k = 0; k < 5; k += 1) {
			p.words(2);
			const one = p.make(tag, attributes, 'E = mc');
			p.block(one, { above: '--pe-math-above', below: '--pe-math-below', rows: () => [{ height: 40, node: one.childNodes[0] }] });
		}
		boxed(p, 260);
		for (const lines of [12, 14, 14]) p.words(lines);
		return p;
	};
	const box = settled(page('div', { [MARKS.solid]: '' })).result;
	assert.deepEqual([closed(box.holes), box.sheets], [[[1, { squeeze: 0.89 }]], 2]);
	const { holes, sheets: count } = settled(page('span', { class: 'katex-display' })).result;
	assert.deepEqual([closed(holes), holes.left, count], [closed(box.holes), [], 2]);
});

test('in a whole settle: a picture as tall as a sheet, under a heading and three lines, keeps its own size: the text goes back to the sheet it came from', () => {
	// (Before, the first asking drew it at 93% so that it stood under its text on sheet 2, and the second let the text go for
	// sheet 1: the picture then opened sheet 2 alone, 743 px tall on a sheet that takes its 797.)
	// The tallest a picture may be (--pe-figure-cap: 8.3in) does not stand on one sheet with a heading and three lines.
	const { p, head, lead, block } = spokenPage(30, 3, (page) => page.picture(797));
	const { result, laid } = settled(p);
	assert.deepEqual(result.holes.left, []);
	assert.deepEqual(starts(laid, head, lead, block.parentElement), [[1, 668], [1, 719], [2, 0]], 'nothing stands above it');
	assert.equal(p.sizeOf(block).height, 797);
	assert.deepEqual(closed(result.holes), [[2, { parted: true }]], 'the hole of the sheet the text stood alone on');
	assert.deepEqual([result.sheets, lead.hasAttribute('data-pe-parted')], [3, true]);
});

test('in a whole settle: text that cannot stand on one sheet with the block it is held to does not take a sheet of its own', () => {
	const page = () => spokenPage(30, 3, (p) => boxed(p, 780));
	const free = page();
	free.lead.removeAttribute(NEXT);
	assert.deepEqual([free.p.lay().sheets, Math.round(free.p.lay().used[0])], [3, 779], 'let go, the text ends sheet 1');
	const { p, head, lead, block } = page();
	const { result, laid } = settled(p);
	assert.deepEqual(starts(laid, head, lead, block), [[1, 668], [1, 719], [2, 0]]);
	assert.deepEqual([result.sheets, result.holes.left], [3, []]);
});

test('in a whole settle: where the sheet before has no room for it, the text stays where it is, and nothing is tried for it', () => {
	// (39 lines fill sheet 1: the heading and its three lines open sheet 2 by themselves. With the space above the heading they
	// take 138.13 px, and 57.67 are left. The hole of sheet 2 has the page settled afresh from smaller spaces, twice
	// (lastsheet.js > fewerHoles), and neither gives the room: they take 131.57 where 84.13 are left at 0.92, 125.84 where
	// 106.96 are at 0.85.)
	const { p, head, lead, block } = spokenPage(39, 3, (page) => boxed(page, 780));
	const { result, laid, askings } = settled(p);
	assert.deepEqual(starts(laid, head, lead, block), [[2, 0], [2, 51], [3, 0]]);
	assert.deepEqual([result.sheets, closed(result.holes), result.holes.left.map((one) => [one.sheet, one.empty, one.why])], [4, [], [[2, 0.87, 'cannot-shrink']]]);
	// (the box is asked to break, which this one cannot: one row; the text is not asked for anything. The same in each settle)
	assert.deepEqual(askings.map((one) => one.tried.map((step) => step.how)), [['release-box'], [], ['release-box'], [], ['release-box'], []]);
	assert.equal(lead.hasAttribute(NEXT), true);
});

test('in a whole settle: where smaller spaces give the sheet before that room, the text goes back to it, and the page takes a sheet less', () => {
	// (Two lines fewer: 97.67 px are left for the 138.13. From the spaces at 0.92 it is 122.86 for 131.57, and the hole stays;
	// at 0.85 it is 144.60 for 125.84. Sheet 1 then holds the contents (20 px, and 18.13 under them), 37 lines of 18.818, 22.67
	// above the heading: it stands at 757, its three lines 46.72 px under that.)
	const { p, head, lead, block } = spokenPage(37, 3, (page) => boxed(page, 780));
	assert.deepEqual([p.lay().sheets, ...starts(p.lay(), head, lead, block)], [4, [2, 0], [2, 51], [3, 0]], 'at the edition\'s own spaces');
	const { result, laid, askings } = settled(p);
	assert.deepEqual(starts(laid, head, lead, block), [[1, 757], [1, 804], [2, 0]]);
	assert.deepEqual([result.spaces, result.sheets, closed(result.holes), result.holes.left], [0.85, 3, [[2, { parted: true }]], []]);
	assert.deepEqual(askings.map((one) => one.tried.map((step) => step.how)), [['release-box'], [], ['release-box'], [], ['release-lead'], []]);
	assert.equal(lead.hasAttribute(NEXT), false);
});
