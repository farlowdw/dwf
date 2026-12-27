/**
 * v1-back.test.mjs: the repair that sends text BACK (../measure/holes.js > findHoles, hole.back; releaseLead). Where a
 * block cannot stand under the text it is held to on any sheet (a picture as tall as a sheet), the hold has sent the
 * text to a sheet of its own; it goes back to the sheet it came from where that has the room. holes-lead.test.mjs has
 * three pages of it in a whole settle; here are the boxes the text may stand in, the edges the room is measured to,
 * what must stop it, and what happens when the try does not come out as reckoned.
 *
 * HOW IT WORKS
 *   The first pages are t5-sheets.mjs's: 1000 px a sheet, 20 px a line, blocks one under the other with no space unless
 *   their look says one. stranded() is the page most tests start from: text, a line of 60 px held to a picture of 950
 *   px, which leaves the line alone on sheet 2, and text. The last pages are whole settles on t3-paper.mjs (Letter
 *   sheets of 879 px), where a chain of held blocks breaks as Chrome breaks it.
 *
 * HOW TO CHANGE IT
 *   No page of t5-sheets.mjs can be made after the first page of t3-paper.mjs: keep the whole settles at the end.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';
import { sheets } from './t5-sheets.mjs';

const { next: NEXT, solid: SOLID, parted: PARTED, tall: TALL_BOX, whole: WHOLE_BOX } = MARKS;

/** A picture so tall that a line of 60 px and it do not stand on one sheet of 1000. */
const TALL = 950;

/* ------------------------------------------------------------------------------------------------ the pages */

/** A block of text exactly `height` px tall. */
const ink = (page, height, look = {}) => page.box('div', {}, { height, ...look }, 'Words.');

/** A figure around a picture so many px tall. */
const figure = (page, height, look = {}) => page.box('figure', {}, look, page.picture(height));

/** A line that announces what follows it: held to it as long as it has the mark (css/print/_type.scss). */
function line(page, height = 60, look = {}) {
	const el = page.box('p', { [NEXT]: '' }, { height, ...look }, 'The drawing shows it:');
	Object.defineProperty(page.looks.get(el), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(NEXT) ? 'avoid' : undefined) });
	return el;
}

/** A box that goes on over a sheet's edge with its padding on every piece, as the edition's notes have it. */
const note = (page, ...inside) => page.box('div', { class: 'theme-admonition', [TALL_BOX]: '' }, { padTop: 10, padBottom: 10, copied: true }, ...inside);

/**
 * A page on which a line stands alone: `foot` px of text (or the blocks `before(page)` makes), the line, the picture,
 * then `lines` of text. `wrap(page, line, block)` puts the two into a box of its own making.
 */
function stranded({ foot = 700, height = 60, tall = TALL, before = null, block: make = null, wrap = null, look = {}, lines = 20 } = {}) {
	const page = sheets();
	const lead = line(page, height, look);
	const block = make ? make(page) : figure(page, tall);
	page.write(before ? before(page) : ink(page, foot), wrap ? wrap(page, lead, block) : [lead, block], page.words(lines));
	return { page, lead, block };
}

/** One asking: its report, the tries the log tells of, how many were counted, and whether page and ledger are as they were. */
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

/* --------------------------------------------------------------------------------------------- what it does */

test('text alone on a sheet goes back to the one before it; the block opens the sheet it left, at its own size, and the page has a sheet less', () => {
	const { page, lead, block } = stranded();
	assert.deepEqual([page.count(), place(page, lead), place(page, block)], [4, '2:0-2:60', '3:0-3:950']);
	const { report, tried, counted } = asked(page);
	assert.deepEqual([page.count(), place(page, lead), place(page, block)], [3, '1:700-1:760', '2:0-2:950']);
	assert.deepEqual([closed(report), report.left, counted], [[[2, { parted: true }]], [], 1]);
	assert.deepEqual(tried, [{ sheet: 2, how: 'release-lead', stays: true, back: true, left: 0.24 }]);
	assert.deepEqual([lead.hasAttribute(NEXT), lead.hasAttribute(PARTED)], [false, true]);
	page.ctx.ledger.restore();
	assert.deepEqual([lead.hasAttribute(NEXT), lead.hasAttribute(PARTED), page.count()], [true, false, 4], 'and the page is given back');
});

test('whatever box it stands in: a point of a list, a note, a quotation, a dropdown, two of them one in the other', () => {
	const box = (tag, look = {}, attributes = {}) => (page, lead, block) => page.box(tag, attributes, look, lead, block, page.words(3));
	const wraps = {
		'a point of a list': (page, lead, block) => page.box('ul', {}, {}, page.box('li', {}, {}, page.words(2)), page.box('li', {}, {}, lead, block, page.words(3))),
		'a point in a point': (page, lead, block) => page.box('ul', {}, {}, page.box('li', {}, {}, page.box('ul', {}, {}, page.box('li', {}, {}, lead, block)))),
		'a quotation': box('blockquote', { padTop: 1, padBottom: 1 }),
		'a dropdown': box('details', { ruleTop: 1 }, { class: 'alert', open: '' }),
		'a note': (page, lead, block) => note(page, lead, block, page.words(3)),
		'a note in a point': (page, lead, block) => page.box('ul', {}, {}, page.box('li', {}, {}, note(page, lead, block))),
	};
	for (const [name, wrap] of Object.entries(wraps)) {
		const { page, lead, block } = stranded({ foot: 700, tall: 945, wrap });
		assert.deepEqual([page.where(lead).first, page.where(block).first], [2, 3], `${name}: the line stands without its block`);
		const count = page.count();
		assert.deepEqual(closed(asked(page).report), [[2, { parted: true }]], name);
		assert.deepEqual([page.where(lead).last, page.where(block).first, page.count()], [1, 2, count - 1], name);
	}
});

test('whatever the block is: a box kept whole, a formula, a drawing, a picture two boxes down, a listing', () => {
	const blocks = {
		'a box kept whole': (page) => page.box('div', { [WHOLE_BOX]: '' }, { height: TALL }, 'A box.'),
		'a displayed formula': (page) => page.box('span', { class: 'katex-display' }, { height: TALL }, 'E = mc'),
		'a drawing in a figure': (page) => page.box('figure', {}, {}, page.drawing(TALL)),
		'a figure in two boxes': (page) => page.box('div', {}, {}, page.box('div', {}, {}, figure(page, TALL))),
		'a listing kept whole, before it is let break': (page) => page.listing(47),
	};
	for (const [name, block] of Object.entries(blocks)) {
		const { page, lead, block: el } = stranded({ block });
		const tall = page.where(el).bottom;
		assert.deepEqual([closed(asked(page).report), place(page, lead), place(page, el)], [[[2, { parted: true }]], '1:700-1:760', `2:0-2:${tall}`], name);
	}
});

test('two such texts on one page: a try each, in the page\'s order', () => {
	const page = sheets();
	const [one, two] = [line(page), line(page)];
	const [first, second] = [figure(page, TALL), figure(page, TALL)];
	page.write(ink(page, 700), one, first, page.words(20), two, second, page.words(20));
	assert.equal(page.count(), 7);
	const { report, counted } = asked(page);
	assert.deepEqual([one, first, two, second].map((el) => place(page, el)), ['1:700-1:760', '2:0-2:950', '3:360-3:420', '4:0-4:950']);
	assert.deepEqual([closed(report), counted, page.count()], [[[2, { parted: true }], [4, { parted: true }]], 2, 5]);
});

/* -------------------------------------------------------------------------------- the room, and what stops it */

test('the room is told to the px: under the last line, under the floor of a box, with the larger of the spaces that meet there', () => {
	const box = (page, high) => page.box('div', {}, { padBottom: 20 }, ink(page, high));
	for (const [name, made, goes] of [
		['940 px of text and a line of 60', { foot: 940 }, true],
		['941 and 60', { foot: 941 }, false],
		['910, a space of 30 above the line, 60', { foot: 910, look: { above: 30 } }, true],
		['911, 30 and 60', { foot: 911, look: { above: 30 } }, false],
		['910, a space of 30 below the text, 60', { before: (page) => ink(page, 910, { below: 30 }) }, true],
		['911, 30 below and 60', { before: (page) => ink(page, 911, { below: 30 }) }, false],
		['a box of 920 with a floor of 20, and 60', { before: (page) => box(page, 920) }, true],
		['a box of 921 with a floor of 20, and 60', { before: (page) => box(page, 921) }, false],
		['a picture of 940 and 60', { before: (page) => figure(page, 940) }, true],
		['a picture of 941 and 60', { before: (page) => figure(page, 941) }, false],
	]) {
		const { page, lead } = stranded(made);
		const { tried, report } = asked(page);
		assert.deepEqual(tried.map(({ stays, back }) => ({ stays, back })), goes ? [{ stays: true, back: true }] : [], name);
		assert.deepEqual([page.where(lead).last, closed(report)], goes ? [1, [[2, { parted: true }]]] : [2, [[2, { scale: 0.98 }]]], name);
	}
});

test('in a note that began before, the padding it draws again at the head of the sheet the text leaves is not counted; what it draws at the foot is', () => {
	// (900 px of text, the note's padding of 10, then text of `high` px, the line of 60 and the note's floor of 10 again)
	for (const [high, goes] of [[20, true], [21, false]]) {
		const page = sheets();
		const lead = line(page);
		const block = figure(page, 930);
		page.write(ink(page, 900), note(page, ink(page, high), lead, block, page.words(3)), page.words(20));
		assert.deepEqual([place(page, lead), page.where(block).first], ['2:10-2:70', 3]);
		assert.deepEqual([asked(page).tried.length, page.where(lead).last], goes ? [1, 1] : [0, 2], `${high} px`);
	}
});

test('a break the page asks for, before the text or before the block, stands: nothing goes back over it, and nothing is tried', () => {
	const before = stranded({ foot: 400, look: { before: 'page' } });
	assert.deepEqual([asked(before.page).tried, before.page.where(before.lead).first], [[], 2]);
	const own = stranded({ foot: 400, block: (page) => figure(page, TALL, { before: 'page' }) });
	const { report, same, tried } = asked(own.page);
	// (sheet 2 ends before the break the block asks for: no hole. Sheet 1 is one, with no block to name.)
	assert.deepEqual([tried, same, report.left.map((one) => [one.sheet, one.why])], [[], true, [[1, 'no-block']]]);
});

test('the sheet before a landscape sheet, and a landscape sheet itself, are no room to go back to', () => {
	const page = sheets();
	const lead = line(page, 60, { before: 'page' });
	page.write(ink(page, 400), page.box('div', { class: 'pe-land' }, { before: 'page', height: 600 }, 'Wide.'), lead, figure(page, TALL), page.words(20));
	assert.equal(page.where(lead).first, 3);
	const { tried, report } = asked(page);
	assert.deepEqual([tried, closed(report)], [[], [[3, { scale: 0.98 }]]]);
});

/* --------------------------------------------------------------------------- a try that does not come out */

test('text that does not come to stand on the sheet before after all is held again, to the letter, and the try is counted; the picture is then drawn smaller', () => {
	// (what the reckoning cannot see: the text above grows by a line once the page is changed)
	const { page, lead, block } = stranded({ foot: 930 });
	const above = page.text.children[0];
	const was = page.still();
	page.before = (why, n) => { page.looks.get(above).height = n === 2 ? 950 : 930; };
	const { report, tried, counted } = asked(page);
	assert.deepEqual([tried, counted], [[{ sheet: 2, how: 'release-lead', stays: false, back: true }], 1]);
	assert.deepEqual([closed(report), lead.hasAttribute(NEXT), lead.hasAttribute(PARTED)], [[[2, { scale: 0.98 }]], true, false]);
	assert.equal(page.where(block).first, 2);
	page.ctx.ledger.restore();
	assert.equal(page.still(), was);
});

test('a block nothing helps: the refused text is not asked again while its hole reads the same, by this asking or the next', () => {
	const { page, lead } = stranded({ foot: 930, block: (one) => one.box('div', { [WHOLE_BOX]: '' }, { height: TALL }, 'A block with no picture in it.') });
	const above = page.text.children[0];
	page.before = (why) => { page.looks.get(above).height = why === 'fit' ? 950 : 930; };
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	const first = asked(page, gaveUp, spent);
	assert.deepEqual(first.tried.map(({ how, stays, back }) => ({ how, stays, back })), [{ how: 'release-lead', stays: false, back: true }, { how: 'release-box', stays: false, back: undefined }]);
	assert.deepEqual([first.same, first.counted, closed(first.report)], [true, 2, []]);
	const second = asked(page, gaveUp, spent);
	assert.deepEqual([second.tried, second.counted, second.same, page.where(lead).first], [[], 0, true, 2]);
});

test('text goes back also where the sheet before it has the room only once a short foot further up is closed', () => {
	// (Sheet 1 ends 18% empty before a text that misses it by 10 px. That text and 800 px more leave sheet 2 no room for the line of 60;
	// once it stands on sheet 1 they leave 200 px. In the pinned Chrome three lines before a formula of 37 rows keep a sheet of their
	// own so, sheet 2 before them 29% empty; with two lines more of text above them the page has a sheet less.)
	const page = sheets();
	const text = (height, look = {}) => page.box('div', { [SOLID]: '' }, { height, ...look }, 'Text kept whole.');
	const [moves, lead, block] = [text(170), line(page), text(TALL)];
	page.write(...Array.from({ length: 7 }, () => ink(page, 100, { below: 20 })), moves, ink(page, 800), lead, block, page.words(5));
	const stand = () => [moves, lead, block].map((el) => page.where(el).first);
	assert.deepEqual([stand(), page.count()], [[2, 3, 4], 5]);
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	asked(page, gaveUp, spent);
	asked(page, gaveUp, spent);
	assert.deepEqual([stand(), page.count()], [[1, 2, 3], 4]);
});

test('with no try left it is not made, and the picture has its turn', () => {
	const { page, lead } = stranded();
	const { tried, report } = asked(page, new Map(), { tries: 3, most: 3 });
	assert.deepEqual([tried, closed(report), lead.hasAttribute(NEXT)], [[], [[2, { scale: 0.98 }]], true]);
});

test('text held to text held to the block, on a sheet each: all of it goes back to the sheet it came from, and the block keeps its size', () => {
	// (releaseLead: `api.lastSheetOf(hole.parts) !== ends`, ends being the sheet right before the hole's. In the pinned Chrome a
	// paragraph of two lines, then a note that opens with a line over a picture as tall as a sheet: one line stands alone on sheet
	// 2, one more and the note's opening on sheet 3, the picture on sheet 4, and nothing is repaired; let go, all of it stands on
	// sheet 1 and the picture opens sheet 2.)
	const page = sheets();
	const [one, two] = [line(page, 40), line(page, 60)];
	const block = figure(page, 960);
	page.write(ink(page, 500), one, note(page, two, block), page.words(20));
	assert.deepEqual([page.where(one).first, page.where(two).first, page.where(block).first, page.count()], [2, 3, 4, 5]);
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	asked(page, gaveUp, spent);
	asked(page, gaveUp, spent);
	assert.deepEqual([page.where(one).last, page.where(two).last, place(page, block), page.count()], [1, 1, '2:10-2:970', 3]);
	assert.equal(block.children[0].hasAttribute('data-pe-fitted'), false, 'nothing is drawn smaller for it');
});

test('a block whose text went back has its turn for the hole that then stands before it, in the same asking', () => {
	// (closeHoles: the text went back and the block was not tried itself; the hole before it on the sheet the text
	// went to is a new one. Without its turn that hole was told as 'not-tried', which says that the rounds ended.)
	const { page } = stranded({ foot: 200 });
	const { report } = asked(page);
	assert.deepEqual([closed(report), page.calls.length, report.left], [[[2, { parted: true }], [1, { scale: 0.77 }]], 5, []]);
	// (a block that holds nothing to draw smaller: the hole is left, and its reason is the block's own)
	const boxed = stranded({ foot: 200, block: (one) => one.box('div', { [WHOLE_BOX]: '' }, { height: TALL }, 'A block with no picture in it.') });
	const second = asked(boxed.page);
	assert.deepEqual(closed(second.report), [[2, { parted: true }]]);
	assert.deepEqual(second.report.left.map((one) => [one.sheet, one.empty, one.why]), [[1, 0.74, 'cannot-shrink']]);
	assert.deepEqual(second.tried.map(({ sheet, how, stays }) => [sheet, how, stays]), [[2, 'release-lead', true], [1, 'release-box', false]]);
});

/* ---------------------------------------------------------------------------------- inside a whole settle */
// (These come last: see the header.)

/** A line of a Letter sheet's page that announces what follows it: held by its mark. Two or three lines stay whole. */
function spoken(p, lines = 1) {
	const el = p.make('p', { [NEXT]: '', ...(lines === 2 || lines === 3 ? { [SOLID]: '' } : {}) }, 'The drawing shows it:');
	return p.block(el, {
		below: '--pe-gap',
		rows() {
			this.holdsNext = el.hasAttribute(NEXT);
			return Array.from({ length: lines }, (_, k) => ({ height: p.line(), node: el.childNodes[0], keep: el.hasAttribute(SOLID) || k < 2 || lines - k < 2 }));
		},
	});
}

/** Contents, `first` lines of text, a heading, an announcing line and a picture, then text: { p, head, lead, picture }. */
function spokenPage(first, lines, height) {
	const p = paper();
	p.contents('part');
	p.words(first, { below: 0 });
	const [head, lead] = [p.heading('A part', 'part'), spoken(p, lines)];
	const picture = p.picture(height);
	p.words(6);
	p.words(20);
	return { p, head, lead, picture };
}

/** One settle: its result, and the page as it then lies. */
function settled(p) {
	const result = settle(p.ctx, { standing: p.standing });
	return { result, laid: p.lay() };
}

test('in a whole settle: after text went back the contents name the sheet its heading stands on, the page is made again from its notes, and leaving gives it back to the letter', () => {
	const { p, head, lead, picture } = spokenPage(30, 3, 797);
	const was = wholePage(p.doc);
	const { result, laid } = settled(p);
	assert.deepEqual([laid.sheetOf(head), laid.sheetOf(lead), laid.sheetOf(picture.parentElement), result.sheets], [1, 1, 2, 3]);
	assert.equal(p.doc.querySelector('.pe-toc [data-pe-page]').textContent, '1');
	const page = wholePage(p.doc);
	const second = settled(p).result;
	assert.deepEqual([second.again, second.sheets, wholePage(p.doc) === page], [true, 3, true]);
	p.ctx.ledger.restore();
	assert.equal(wholePage(p.doc), was);
});

test('in a whole settle: a heading and one line do not go back to a sheet\'s foot where the picture stands under both at 98% of its size', () => {
	// (holes.js, its head: "a heading with one line under it at the foot of a sheet, and what the line announces on the next,
	// reads worse than the hole". thinUnderHead is asked for text that would stay behind and not for text that goes back.)
	const less = spokenPage(30, 1, 781);
	const under = settled(less.p);
	assert.deepEqual([under.laid.sheetOf(less.lead), under.laid.sheetOf(less.picture.parentElement), under.result.sheets], [2, 2, 3], 'a picture 2% less tall stands under them, on as many sheets');
	const { p, head, lead, picture } = spokenPage(30, 1, 797);
	const { result, laid } = settled(p);
	assert.equal(result.sheets, 3);
	assert.equal(laid.sheetOf(lead), laid.sheetOf(picture.parentElement), `the heading and its one line end sheet ${laid.sheetOf(head)}, the picture opens the next`);
});
