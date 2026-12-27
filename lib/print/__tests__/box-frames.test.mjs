/**
 * box-frames.test.mjs: a box of the site's own (a card, a tinted box: ../measure/siteBoxes.js) that a sheet cuts
 * with blank under its last block there ends its frame under that block, not at the sheet's foot (../measure/
 * breaks.js > inkEnd, boxLook, boxPaint, boxEnds, writeBox, writeBreaks, repaintCuts; the rules of
 * css/print/_boxes.scss for the mark). The browser draws the piece a box leaves down to the foot whatever stands in
 * it: where a picture too tall for what was left had moved on whole, a third of a sheet stood framed and empty.
 *
 * WHAT IS PROVEN
 *   The picture itself (boxPaint): a rounded frame for each piece, where it stands and what it is drawn with. Which
 *   boxes get one, reached as the settle reaches them (planBreaks, readBreaks inside a layout, writeBreaks after it,
 *   repaintCuts when all is read): from 40 px of blank on, and never where the engine cannot tell for certain where
 *   the box's last block on a sheet ends, since a frame closed too early would be drawn across what the box still
 *   shows. How far under that block the frame ends. A box inside a box. What a box must look like for a picture to
 *   stand in for its frame. How it is written, taken off, left for later and told; that nothing moves and nothing is
 *   left. The stylesheet's rules for the mark. What the browser makes of the picture is for a real sheet.
 *   The guards that leave a box alone where the picture would be wrong on paper have a file of their own:
 *   box-guards.test.mjs.
 *
 * THE PAGES are made up by hand: boxPage.mjs says how. The page most tests start from is CUT (cut() there): a box from
 * 500 px down sheet 1 to its foot and 300 px down sheet 2, with a padding of 16 px and a rule of 1: its last block ends
 * 17 px above its end.
 *
 * HOW TO CHANGE IT
 *   A new thing the engine cannot tell for certain is one more page in "left as it was", next to the same page
 *   without that thing, which must get its frame: a page that would be left alone anyway proves nothing. A new
 *   condition on the look is one more line in the tests of the look. Expected numbers are worked out from the page's
 *   own tops and heights, in the test, never read off the engine.
 * Run with `npm run test:shared`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boxPaint, laterPaint, MARKS, onlyBoxColours, paintedBoxes, planBreaks, readBreaks, repaintCuts, writeBreaks } from '../measure/breaks.js';
import { SITE } from '../measure/siteBoxes.js';
import { CLEAR, closedAt, CORNERS, cut, DARK, early, frameOf, HAIR, layersOf, LINE, nested, OPEN, pageOf, places, placesOf, relay, settled, SIDES, TINT, UNDER } from './boxPage.mjs';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { listing, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

/** Px of blank that make a frame worth ending early (breaks.js > BOX_BLANK). */
const BLANK = 40;

/** How many boxes deep, the box itself among them, the last block on a sheet is looked for (breaks.js > BOX_DEPTH). */
const DEPTH = 10;

/** Px something may reach below a frame's early end before the frame is taken for drawn across it (breaks.js > BOX_SLACK). */
const SLACK = 4;

const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 0.011, `${message || 'about'}: ${a}, not ${b}`);

// ---------------------------------------------------------------- the picture

test('boxPaint: a frame for each piece at the sum of the heights before it, a full one as tall as its piece, an early one as far as it ends', () => {
	const pieces = [{ height: 400, ends: 217 }, { height: 900, ends: 900 }, { height: 900, ends: 650.5 }, { height: 120, ends: 120 }];
	assert.deepEqual(placesOf(boxPaint(pieces, HAIR)), [[0, 217], [400, 900], [1300, 650.5], [2200, 120]]);
	// the heights a browser gives are no whole pixels: written to the hundredth, summed as they are
	const odd = [{ height: 254.664, ends: 116.297 }, { height: 254.664, ends: 254.664 }, { height: 299.13, ends: 299.13 }];
	assert.deepEqual(placesOf(boxPaint(odd, HAIR)), [[0, 116.3], [254.66, 254.66], [509.33, 299.13]]);
});

test('boxPaint: a frame never runs over its piece, and a piece whose frame has no height gets none while the others keep their places', () => {
	assert.deepEqual(placesOf(boxPaint([{ height: 400, ends: 460 }, { height: 300, ends: 300 }], HAIR)), [[0, 400], [400, 300]]);
	assert.deepEqual(placesOf(boxPaint([{ height: 20, ends: 0 }, { height: 900, ends: 500 }, { height: 300, ends: 300 }], HAIR)), [[20, 500], [920, 300]]);
	assert.deepEqual(placesOf(boxPaint([{ height: 400, ends: 200 }, { height: 900, ends: 0 }, { height: 300, ends: 300 }], HAIR)), [[0, 200], [1300, 300]]);
	assert.equal(boxPaint([], HAIR), '');
});

test('boxPaint: the rule lies whole inside the piece, its corners round to the outside as the box\'s own are', () => {
	// (a path is drawn along the middle of its rule: half the rule in from every edge, as much less wide and high as
	// the rule is, and the middle of a corner of radius r has r less half the rule)
	for (const width of [1, 0.75, 3]) {
		for (const radius of [0, 8, 12]) {
			const [{ rule }] = layersOf(boxPaint([{ height: 400, ends: 200 }], `${width}|${radius}|${LINE}|none`));
			const say = `a rule of ${width} px, a corner of ${radius}`;
			near(rule.x, width / 2, `${say}: x`);
			near(rule.y, width / 2, `${say}: y`);
			near(rule.lessWide, width, `${say}: width`);
			near(rule.lessHigh, width, `${say}: height`);
			near(rule.rx, Math.max(0, radius - width / 2), `${say}: rx`);
			near(rule.ry, Math.max(0, radius - width / 2), `${say}: ry`);
			assert.equal(rule.width, width, say);
		}
	}
	// a corner smaller than half the rule is a sharp one, not one of a radius under nothing
	assert.equal(layersOf(boxPaint([{ height: 400, ends: 200 }], `3|1|${LINE}|none`))[0].rule.rx, 0);
});

test('boxPaint: the fill reaches out to the frame\'s outer edge under the rule, whether the rule is drawn or only takes its room', () => {
	// (as a box draws itself: its ground lies under its rule too, and its outer corners are the box\'s own)
	for (const look of [`3|8|${LINE}|${TINT}`, `3|8|none|${TINT}`, `0|8|none|${TINT}`]) {
		assert.deepEqual(layersOf(boxPaint([{ height: 400, ends: 200 }], look))[0].fill, { rx: 8, ry: 8, colour: TINT }, look);
	}
});

test('boxPaint: drawn with the rule\'s colour and the fill\'s, or without the one that is not there', () => {
	/** The rule's colour and width, and the fill's colour; null for a shape that is not drawn. */
	const drawn = (look) => {
		const [{ fill, rule }] = layersOf(boxPaint([{ height: 400, ends: 200 }], look));
		return [rule && rule.colour, rule && rule.width, fill && fill.colour];
	};
	assert.deepEqual(drawn(`1|12|${LINE}|none`), [LINE, 1, null], 'a hairline and no fill');
	assert.deepEqual(drawn(`3|8|${LINE}|${TINT}`), [LINE, 3, TINT], 'both');
	assert.deepEqual(drawn(`0|8|none|${TINT}`), [null, null, TINT], 'a tint and no rule');
	assert.deepEqual(drawn(`6|8|none|${TINT}`), [null, null, TINT], 'a rule that takes room and draws nothing');
	assert.deepEqual(drawn(`0|8|${LINE}|${TINT}`), [null, null, TINT], 'a rule of no width draws nothing, whatever its colour');
	assert.deepEqual(drawn(`0|8|${LINE}|none`), [null, null, null], 'and without a fill nothing is drawn');
	// colours as a browser may write them: with a share, with a name of a colour space
	assert.deepEqual(drawn('0.75|0|rgba(12, 34, 56, 0.5)|color(srgb 0.1 0.2 0.3 / 0.4)'), ['rgba(12, 34, 56, 0.5)', 0.75, 'color(srgb 0.1 0.2 0.3 / 0.4)']);
});

test('boxPaint: every frame of a box is the same drawing, and nothing in it can end the address it is written as', () => {
	const paint = boxPaint([{ height: 400, ends: 217 }, { height: 900, ends: 900 }, { height: 120, ends: 120 }], `1|12|${LINE}|${TINT}`);
	const drawings = paint.match(/url\("[^"]*"\)/g);
	assert.equal(drawings.length, 3);
	assert.equal(new Set(drawings).size, 1);
	assert.equal(/[\s"#<>]/.test(drawings[0].slice(5, -2)), false, drawings[0]);
	assert.equal(paint.includes('undefined') || paint.includes('NaN'), false);
});

test('boxPaint: a frame lower than two of its corners has corners of half its height; the others keep the box\'s own', () => {
	// (a box draws itself so: corners that do not fit are all made smaller alike, and stay round. A picture\'s corner that
	// is too high for it is cut in its height alone: an ellipse)
	const cornersOf = (paint) => layersOf(paint).map(({ fill, rule }) => [fill.rx, fill.ry, rule.rx, rule.ry]);
	const look = `2|12|${LINE}|${TINT}`;
	assert.deepEqual(cornersOf(boxPaint([{ height: 400, ends: 14 }, { height: 900, ends: 900 }, { height: 24, ends: 24 }, { height: 23, ends: 23 }], look)), [[7, 7, 6, 6], [12, 12, 11, 11], [12, 12, 11, 11], [11.5, 11.5, 10.5, 10.5]]);
	// (by the height of the frame that is drawn, which never runs over its piece)
	assert.deepEqual(cornersOf(boxPaint([{ height: 10, ends: 60 }, { height: 300, ends: 300 }], look)), [[5, 5, 4, 4], [12, 12, 11, 11]]);
	// (a look that says nothing of its corners has none, and no drawing with a word for a number)
	assert.deepEqual(cornersOf(boxPaint([{ height: 400, ends: 200 }], `1||${LINE}|${TINT}`)), [[0, 0, 0, 0]]);
});

test('the corners of a very round box are no larger than half its width: a piece taller than it is wide keeps its straight sides', () => {
	// (kept to half the frame's height alone, a box 600 px wide that says 9999 px was drawn as an oval on a sheet it fills)
	const page = pageOf(({ box, words }) => box({ radius: '9999px' }, [on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 300)], words(on(0, 517, 700)), words(on(1, 17, 890)), words(on(2, 17, 283))));
	const rules = layersOf(page.read().seen.boxes.get(page.box).paint).map(({ rule }) => [rule.rx, rule.ry]);
	// (the rule's line runs half a px inside the frame's edge)
	assert.deepEqual(rules, [[108, 108], [299.5, 299.5], [149.5, 149.5]]);
	// (a narrow one whose first frame ends early: half its width, 75 px, where half the frame's height would be 108.5)
	const narrow = pageOf(({ box, words }) => box({ radius: '9999px' }, [on(0, 500, SHEET, { width: 150 }), on(1, 0, 300, { width: 150 })], words(on(0, 517, 700, { width: 116 })), words(on(1, 17, 283, { width: 116 }))));
	assert.deepEqual(layersOf(narrow.read().seen.boxes.get(narrow.box).paint).map(({ top, height, rule }) => [top, height, rule.rx, rule.ry]), [[0, 217, 74.5, 74.5], [400, 300, 74.5, 74.5]]);
});

// ---------------------------------------------------------------- which boxes get a picture

test('a box cut with 40 px of blank under where its frame would end gets the picture; with 39 it is left as it was', () => {
	// (the frame would end UNDER px below the last block: the blank is counted from there to the sheet's foot)
	const at = (blank) => cut({ foot: SHEET - UNDER - blank });
	assert.deepEqual(frameOf(at(BLANK)), { look: HAIR, places: early(SHEET - UNDER - BLANK), inset: '1px' });
	assert.equal(frameOf(at(BLANK - 1)), null);
	assert.equal(frameOf(at(BLANK - 0.01)), null);
	assert.deepEqual(places(at(BLANK + 1)), early(SHEET - UNDER - BLANK - 1));
	assert.deepEqual(places(at(180)), early(SHEET - UNDER - 180));
	assert.equal(frameOf(at(0)), null, 'a box whose last block meets the foot');
});

test('a box that no sheet cuts gets none, and is asked for its pieces once and for nothing more', () => {
	const page = pageOf(({ box, words }) => [box({}, [on(0, 100, 700)], words(on(0, 117, 200))), box({}, [on(1, 0, 900)], words(on(1, 17, 80)))]);
	assert.equal(page.read().seen.boxes.size, 0);
	for (const one of page.boxes) assert.deepEqual([one.asked, one.firstElementChild.asked || 0], [1, 0], 'one look at its pieces, none at what it holds');
	// a piece of no height is none: the box stands on one sheet
	const page2 = pageOf(({ box, words }) => box({}, [on(0, 900, 900), on(1, 0, 500)], words(on(1, 17, 80))));
	assert.equal(page2.read().seen.boxes.size, 0);
	// (nor is one of no height the box's last, whose end the others are given)
	const page3 = pageOf(({ box, words }) => box({}, [on(0, 500, SHEET), on(1, 0, 300), on(2, 0, 0)], words(on(0, 517, 700)), words(on(1, 17, 300 - UNDER))));
	assert.deepEqual(places(page3), early(700));
});

test('a box whose words run on over the foot is as full as it gets: no picture, however short its lines there are', () => {
	assert.equal(frameOf(cut({ more: ({ words }) => words(on(0, 712, 720), on(1, 0, 10)) })), null);
	// (the same box without that paragraph gets one)
	assert.deepEqual(places(cut()), early(700));
});

test('a block that ends on the sheet counts by its own box there, whatever it is; one that opens a later sheet is passed over', () => {
	// a table, a grid, a listing, a row that breaks nowhere: they end on the sheet, and the frame under them
	for (const display of ['block', 'table', 'grid', 'flex', 'flow-root', 'list-item']) {
		assert.deepEqual(places(cut({ more: ({ kid, words }) => kid({ display }, [on(0, 712, 780)], words(on(0, 712, 730))) })), early(780), display);
	}
	assert.deepEqual(places(cut({ more: ({ doc }) => place(listing(doc, ['a', 'b']), on(0, 712, 760)) })), early(760));
	// (one in two pieces beside one another: by the lower)
	assert.deepEqual(places(cut({ more: ({ kid }) => kid({}, [on(0, 712, 790, { width: 280 }), on(0, 712, 750, { left: 320, width: 280 })]) })), early(790));
	// two blocks that moved on, not one
	assert.deepEqual(places(cut({ more: ({ kid }) => [kid({}, [on(1, 0, 5)]), kid({}, [on(1, 6, 12)])] })), early(700));
});

test('a child without a box, hidden with all it holds, is stepped over, and so is one that is out of the flow; but no frame is closed over one that reaches lower', () => {
	assert.deepEqual(places(cut({ more: ({ kid, words }) => [kid({ display: 'none' }, [], words()), kid({ display: 'none' }, [])] })), early(700));
	for (const position of ['absolute', 'fixed']) {
		// (in a box that is placed itself: what is placed against something outside the box has a test of its own)
		const over = (...pieces) => places(cut({ look: { position: 'relative' }, more: ({ kid, words }) => kid({ position }, pieces, words(...pieces)) }));
		// (one that lies over the last block; one that hangs under it, inside the frame or a hair out of it)
		assert.deepEqual(over(on(0, 505, 520)), early(700), position);
		assert.deepEqual(over(on(0, 690, 700 + UNDER)), early(700), position);
		assert.deepEqual(over(on(0, 690, 700 + UNDER + SLACK)), early(700), position);
		// (one that hangs lower than that, one that stands under where the frame would end, one that goes on over the foot:
		// the frame would be drawn across it, or it would stand outside)
		assert.equal(over(on(0, 690, 700 + UNDER + SLACK + 1)), null, position);
		assert.equal(over(on(0, 880, 895)), null, position);
		assert.equal(over(on(0, 850, SHEET), on(1, 0, 40)), null, position);
	}
	// (one that is moved from its place, or keeps to the sheet's head, is in the flow)
	for (const position of ['relative', 'sticky']) assert.deepEqual(places(cut({ more: ({ kid }) => kid({ position }, [on(0, 712, 760)]) })), early(760), position);
});

test('the last block is followed through the containers that go on over the foot, as deep as ten boxes', () => {
	/** CUT with what it holds in `deep` containers, one in the other. */
	const within = (deep, display = 'block') => cut({ wrap: (inside, { kid }) => {
		let held = inside;
		for (let at = 0; at < deep; at += 1) held = [kid({ display }, [on(0, 517, SHEET), on(1, 0, 300 - UNDER)], ...held)];
		return held;
	} });
	assert.deepEqual(places(within(0)), early(700));
	for (const display of ['block', 'list-item', 'flow-root']) assert.deepEqual(places(within(2, display)), early(700), display);
	// (the box itself is the first of the ten)
	assert.deepEqual(places(within(DEPTH - 1)), early(700));
	assert.equal(frameOf(within(DEPTH)), null, 'deeper than that nobody looks: it cannot be told');
});

// ---------------------------------------------------------------- left as it was

/**
 * CUT with a listing of two lines after its second paragraph, which goes on over the foot: `first`, `second` say where
 * its lines stand, `end` how far down sheet 2 it ends. Its lines are set as blocks under one another, as a site may:
 * followed inwards like any container, it would end at its last line.
 */
const withListing = (first, second, end = 10) => cut({ more: ({ doc, view }) => {
	const block = listing(doc, ['one', 'two']);
	const whole = [on(0, 712, SHEET), on(1, 0, end)];
	block.querySelectorAll('div, pre, code').concat(block).forEach((one) => view.css(place(one, ...whole), { display: 'block' }));
	block.querySelectorAll('.token-line').forEach((line, k) => view.css(place(line, k === 0 ? first : second), { display: 'block' }));
	return block;
} });

/**
 * Pages where it cannot be told for certain where the last thing the box shows on sheet 1 ends: { what, page }. Each is
 * CUT with one thing more, or one thing otherwise.
 */
const UNTOLD = [
	['words of the box\'s own that nobody can say the line of', ({ words: way }) => cut({ more: ({ doc }) => doc.createTextNode(way) })],
	['such words in a container', () => cut({ wrap: (inside, { kid, doc }) => [kid({}, [on(0, 517, SHEET), on(1, 0, 283)], ...inside.slice(0, 2), doc.createTextNode('Bare words.'), inside[2])] })],
	['such words in the place of a child without a box', () => cut({ more: ({ kid, doc }) => kid({ display: 'contents', tag: 'span' }, [], doc.createTextNode('Bare words.')) })],
	...['left', 'right'].map((float) => [`a child that floats (${float})`, () => cut({ more: ({ kid }) => kid({ float }, [on(0, 612, 690)]) })]),
	['a child that floats, in the place of a child without a box', () => cut({ more: ({ kid }) => kid({ display: 'contents' }, [], kid({ float: 'left' }, [on(0, 612, 690)])) })],
	['a table that goes on over the foot', () => cut({ more: ({ kid }) => kid({ tag: 'table', display: 'table' }, [on(0, 712, SHEET), on(1, 0, 10)], kid({ tag: 'tbody', display: 'table-row-group' }, [on(0, 712, 760)])) })],
	...['flex', 'grid', 'inline-block'].map((display) => [`a ${display} box that goes on over the foot`, () => cut({ more: ({ kid, words }) => kid({ display }, [on(0, 712, SHEET), on(1, 0, 10)], words(on(0, 712, 820)), words(on(0, 712, 740))) })]),
	...['flex', 'grid', 'table-cell', 'contents'].map((display) => [`the box itself sets what it holds side by side (${display})`, () => cut({ look: { display } })]),
	// (its first line runs down to 5 px over the foot: no row of blank under it, and no frame of its own that ends early)
	['a listing that goes on over the foot and fills the sheet', () => withListing(on(0, 720, 895), on(1, 0, 10))],
];

test('left as it was wherever it cannot be told for certain where the last thing on the sheet ends', () => {
	for (const [what, page] of UNTOLD) assert.equal(frameOf(page({ words: 'Bare words.' })), null, what);
	// (white space between blocks is no word: the source's own line ends; nor is it one in a child without a box, nor is such a child that holds nothing)
	assert.deepEqual(places(UNTOLD[0][1]({ words: '\n\t\t ' })), early(700));
	for (const inside of [[], ['\n\t']]) assert.deepEqual(places(cut({ more: ({ kid, doc }) => kid({ display: 'contents' }, [], ...inside.map((one) => doc.createTextNode(one))) })), early(700));
});

test('told by the page\'s order: words and a child in a line by where their lines end, a child without a box by what stands in its place', () => {
	/** Words of a node's own whose lines stand at `lines`. */
	const said = (doc, ...lines) => place(doc.createTextNode('Bare words.'), ...lines);
	// words of the box's own under its last block: the frame is closed under their last line
	assert.deepEqual(places(cut({ more: ({ doc }) => said(doc, on(0, 712, 732), on(0, 732, 752)) })), early(752));
	// (one letter is a word)
	assert.deepEqual(places(cut({ more: ({ doc }) => place(doc.createTextNode('x'), on(0, 712, 732)) })), early(732));
	// words above the last block stand above it, and nobody asks for their lines: before all blocks, between two of them
	assert.deepEqual(places(cut({ wrap: (inside, { doc }) => [doc.createTextNode('Bare words.'), ...inside] })), early(700));
	assert.deepEqual(places(cut({ wrap: ([first, ...rest], { doc }) => [first, doc.createTextNode('Bare words.'), ...rest] })), early(700));
	// (words that take no room, as words set at no size, show nothing)
	assert.deepEqual(places(cut({ more: ({ doc }) => said(doc, on(0, 712, 712)) })), early(700));
	// words that went over to the next sheet say nothing of this one; words that run on over the foot fill it
	assert.deepEqual(places(cut({ more: ({ doc }) => said(doc, on(1, 0, 12)) })), early(700));
	assert.equal(frameOf(cut({ more: ({ doc }) => said(doc, on(0, 712, SHEET), on(1, 0, 12)) })), null);
	// a child in a line of words: by its own box
	for (const display of ['inline', 'inline-block', 'inline-flex', 'inline-grid', 'inline-table']) assert.deepEqual(places(cut({ more: ({ kid }) => kid({ tag: 'span', display }, [on(0, 712, 730)]) })), early(730), display);
	// (an empty one shows nothing and makes no line of its own: a line break)
	assert.deepEqual(places(cut({ more: ({ kid }) => kid({ tag: 'br', display: 'inline' }, [on(0, 712, 730, { width: 0 })]) })), early(700));
	// what stands in the place of a child without a box, as deep as such children go
	assert.deepEqual(places(cut({ more: ({ kid, words }) => kid({ display: 'contents' }, [], words(on(0, 712, 820))) })), early(820));
	assert.deepEqual(places(cut({ more: ({ kid, words }) => kid({ display: 'contents' }, [], kid({ display: 'contents' }, [], words(on(0, 712, 820)), words(on(1, 0, 10)))) })), early(820));
	assert.deepEqual(places(cut({ more: ({ kid }) => kid({ display: 'contents' }, [], kid({ tag: 'img', display: 'inline' }, [on(0, 712, 790)])) })), early(790));
	assert.deepEqual(places(cut({ more: ({ kid, doc }) => kid({ display: 'contents', tag: 'span' }, [], said(doc, on(0, 712, 812))) })), early(812));
	// (and what in it went over says nothing of this sheet)
	assert.deepEqual(places(cut({ more: ({ kid, words }) => kid({ display: 'contents' }, [], words(on(1, 0, 10))) })), early(700));
});

test('a listing in the box says itself where it ends on a sheet: where its own frame ends under its last line there, the box\'s ends under that; its containers are asked nothing', () => {
	// (its second line went over: its frame ends under its first, as far under it as its own end stands under its last line, 6 px)
	const page = withListing(on(0, 720, 740), on(1, 0, 10), 16);
	const block = page.box.querySelector('.theme-code-block');
	assertSame(Array.from(page.read().seen.frames.keys()), [block]);
	assert.deepEqual(places(page), early(740 + 6));
	// (told by what it is, and by nothing in it: the containers inside it are plain blocks, and nobody asks where they are)
	assert.equal(page.ctx.sel.docusaurus.codeBlock.includes('theme-code-block'), true);
	assert.equal(page.win.getComputedStyle(block).display, 'block');
	assert.deepEqual(block.querySelectorAll('div, pre, code').map((one) => one.asked || 0), [0, 0, 0]);
	// one whose lines fill the sheet has no frame that ends early there: the box is as full as it gets
	assert.equal(frameOf(UNTOLD.at(-1)[1]({})), null);
	// the same boxes without the listing's name: containers of a block that ends at 740, 6 px over their own end
	const plain = cut({ more: ({ kid, words }) => kid({}, [on(0, 712, SHEET), on(1, 0, 16)], kid({}, [on(0, 712, SHEET), on(1, 0, 16)], words(on(0, 712, 740)), words(on(1, 0, 10)))) });
	assert.deepEqual(places(plain), early(740 + 6));
});

test('a piece that shows no block of the box is drawn to the foot, and says nothing of the others', () => {
	// the box opens at sheet 1's foot with its padding only; sheet 2 ends early
	const page = pageOf(({ box, words }) => box({}, [on(0, 700, SHEET), on(1, 0, SHEET), on(2, 0, 200)], words(on(1, 17, 400)), words(on(2, 17, 200 - UNDER))));
	assert.deepEqual(places(page), [[0, 200], [200, 400 + UNDER], [1100, 200]]);
	// a sheet in the middle that shows none of it: a block ended before it, the next opens after it
	const hollow = pageOf(({ box, words }) => box({}, [on(0, 700, SHEET), on(1, 0, SHEET), on(2, 0, 200)], words(on(0, 717, 750)), words(on(2, 17, 200 - UNDER))));
	assert.deepEqual(places(hollow), [[0, 50 + UNDER], [200, 900], [1100, 200]]);
});

test('left as it was where the box\'s own end says nothing: its last piece shows no block, or one that cannot be told', () => {
	// (its padding alone went over: how far its end stands under its last block is not to be read)
	assert.equal(frameOf(pageOf(({ box, words }) => box({}, [on(0, 500, SHEET), on(1, 0, 17)], words(on(0, 517, 700))))), null);
	// (it closes with words nobody can say the line of: a frame on sheet 1 would end nobody knows how far under its last block)
	assert.equal(frameOf(pageOf(({ box, words, doc }) => box({}, [on(0, 500, SHEET), on(1, 0, 300)], words(on(0, 517, 700)), words(on(1, 17, 200)), doc.createTextNode('Bare words.')))), null);
	// (one that closes with a row of tags in a line is told by that line, as one that closes with a block)
	const closing = (display) => pageOf(({ box, kid, words }) => box({}, [on(0, 500, SHEET), on(1, 0, 300)], words(on(0, 517, 700)), words(on(1, 17, 200)), kid({ tag: 'span', display }, [on(1, 212, 283)])));
	for (const display of ['inline', 'inline-flex', 'block']) assert.deepEqual(places(closing(display)), early(700), display);
	// and three pieces, the first two early, are all left alone then
	assert.equal(frameOf(pageOf(({ box, kid, words }) => box({}, [on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 300)], words(on(0, 517, 700)), words(on(1, 17, 300)), kid({ float: 'left' }, [on(2, 17, 200)])))), null);
});

// ---------------------------------------------------------------- how far under the last block

test('the frame ends as far under the last block of a sheet as the box\'s real end stands under its last block', () => {
	/** A box whose real end stands `under` px below its last block. */
	const ends = (under, foot = 600) => pageOf(({ box, words }) => box({}, [on(0, 500, SHEET), on(1, 0, 300)], words(on(0, 517, foot)), words(on(1, 17, 300 - under))));
	// (a padding of 16 and a hairline; a rule of 3 px and no padding; the 4 px that stay of a floor, the margin that
	// took the rest of it, 12, and the rule; a padding of 24 and a rule of 0.75; a block that fills the box; a box that is
	// 120 px taller than what it holds)
	for (const under of [17, 3, 4 + 12 + 1, 24.75, 0, 120]) assert.deepEqual(places(ends(under)), early(600, under), `${under} px`);
	// (a last block that hangs out of the box's end: the frame ends right under the last block, not inside it)
	assert.deepEqual(places(ends(-10)), early(600, 0));
	// never beyond the piece: where that room is more than is left, the frame is the browser's own, to the foot
	assert.equal(frameOf(ends(260, 700)), null);
	assert.equal(frameOf(ends(161, 700)), null);
	assert.deepEqual(places(ends(160, 700)), early(700, 160));
});

test('three pieces, two of them early; the first alone, the middle one alone; the last is always whole', () => {
	/** A box over three sheets: on the first from 600 px down it to `a`, on the second to `b`, 250 px on the third; its blocks end UNDER px over its end. */
	const three = (a, b) => pageOf(({ box, words }) => box({}, [on(0, 600, SHEET), on(1, 0, SHEET), on(2, 0, 250)], words(on(0, 617, a)), words(on(1, 17, b)), words(on(2, 17, 250 - UNDER))));
	const full = SHEET - UNDER;
	assert.deepEqual(places(three(700, 500)), [[0, 100 + UNDER], [300, 500 + UNDER], [1200, 250]]);
	assert.deepEqual(places(three(700, full)), [[0, 100 + UNDER], [300, 900], [1200, 250]]);
	assert.deepEqual(places(three(full, 500)), [[0, 300], [300, 500 + UNDER], [1200, 250]]);
	assert.equal(frameOf(three(full, full)), null);
	// each piece is judged by its own blank
	assert.deepEqual(places(three(full - 39, full - 40)), [[0, 300], [300, 860], [1200, 250]]);
	// a block over two sheets counts on each by its piece there
	const over = pageOf(({ box, kid, words }) => box({}, [on(0, 600, SHEET), on(1, 0, SHEET), on(2, 0, 250)], words(on(0, 617, 640)), kid({ tag: 'figure' }, [on(0, 650, SHEET), on(1, 0, 420)], words(on(0, 650, 780)), words(on(1, 0, 420))), words(on(2, 17, 233))));
	assert.deepEqual(places(over), [[0, 180 + UNDER], [300, 420 + UNDER], [1200, 250]]);
	// however much room its last sheet has under its last block (that room is what the others are given)
	assert.deepEqual(places(pageOf(({ box, words }) => box({}, [on(0, 600, SHEET), on(1, 0, 400)], words(on(0, 617, 700)), words(on(1, 17, 300))))), [[0, 200], [300, 400]]);
});

// ---------------------------------------------------------------- a box inside a box

/*
 * The outer box of these pages is a tint and nothing more: no rule and no padding that it would repeat where a sheet cuts it.
 * In a box that has either, one inside it gets no picture (box-guards.test.mjs).
 */

test('a box inside a box: the outer frame ends under the inner one\'s end, by its own distance', () => {
	const page = nested();
	const [outer, inner] = page.boxes;
	assert.deepEqual(frameOf(page, inner), { look: `3|8|${LINE}|${TINT}`, places: [[0, 200 + 9], [400, 309]], inset: '3px' });
	// (700, 9 px to the inner frame's foot, 21 px to the outer one's)
	assert.deepEqual(frameOf(page, outer), { look: `0|12|none|${TINT}`, places: [[0, 300 + 9 + 21], [500, 330]], inset: '0px' });
});

test('a box inside a box: where the inner one is drawn to the foot, or cannot be drawn as a picture, the outer one is left alone with it', () => {
	const none = (page) => assert.deepEqual(page.boxes.map((one) => frameOf(page, one)), [null, null]);
	none(nested({ runs: true })); // its words run on
	none(nested({ foot: SHEET - 9 - 39 })); // less than 40 px of blank under it
	none(nested({ inner: { backgroundImage: 'linear-gradient(red, blue)' } })); // it ends early, and its frame cannot
	none(nested({ inner: { after: '"\\201d"' } }));
	// (39 px under the inner frame's end, 18 under the outer one's: neither. 61 and 40: both)
	const both = nested({ foot: SHEET - 9 - 61 });
	assert.deepEqual(both.boxes.map((one) => places(both, one)), [[[0, 830 + 9 + 21 - 400], [500, 330]], [[0, 830 + 9 - 500], [400, 309]]]);
	// (45 under the inner one's, 24 under the outer one's: the inner one alone)
	const alone = nested({ foot: SHEET - 9 - 45 });
	assert.deepEqual(alone.boxes.map((one) => places(alone, one)), [null, [[0, 846 + 9 - 500], [400, 309]]]);
});

test('a box inside a box, sheet by sheet: the outer one follows the inner one\'s early end where it has one, and runs to the foot where it has none', () => {
	const page = pageOf(({ box, words }) => box(
		{ ...OPEN },
		[on(0, 400, SHEET), on(1, 0, SHEET), on(2, 0, 330)],
		box({}, [on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 309)], words(on(0, 509, 600)), words(on(1, 9, 880), on(2, 9, 30)), words(on(2, 40, 300))),
	));
	const [outer, inner] = page.boxes;
	assert.deepEqual(places(page, inner), [[0, 100 + 9], [400, 900], [1300, 309]]);
	assert.deepEqual(places(page, outer), [[0, 200 + 9 + 21], [500, 900], [1400, 330]]);
	// an inner box that ends on the sheet is a block like any other, picture or none
	const over = pageOf(({ box, words }) => box({}, [on(0, 400, SHEET), on(1, 0, 300)], box({}, [on(0, 500, 720)], words(on(0, 517, 703))), words(on(1, 17, 283))));
	assert.deepEqual(over.boxes.map((one) => places(over, one)), [[[0, 320 + UNDER], [500, 300]], null]);
});

test('boxes beside one another are each read for themselves, whichever stands first', () => {
	const page = pageOf(({ box, words }) => [
		box({}, [on(0, 500, SHEET), on(1, 0, 100)], words(on(0, 517, 700)), words(on(1, 17, 83))),
		box({}, [on(1, 200, 400)], words(on(1, 217, 300))),
		box({ rule: 0, radius: '4px', ground: TINT }, [on(1, 500, SHEET), on(2, 0, 200)], words(on(1, 510, 600)), words(on(2, 10, 190))),
	]);
	assert.deepEqual(page.boxes.map((one) => frameOf(page, one)), [
		{ look: HAIR, places: [[0, 200 + UNDER], [400, 100]], inset: '1px' },
		null,
		{ look: `0|4|none|${TINT}`, places: [[0, 110], [400, 200]], inset: '0px' },
	]);
});

// ---------------------------------------------------------------- the look

test('the look: what the mark says a frame is drawn with, the rule\'s width and the corners\' radius in px, the two colours', () => {
	const look = (values) => {
		const frame = frameOf(cut({ look: values }));
		return frame && [frame.look, frame.inset];
	};
	assert.deepEqual(look({}), [HAIR, '1px']);
	assert.deepEqual(look({ rule: 0.75, radius: '9.336px', ground: TINT }), [`0.75|9.34|${LINE}|${TINT}`, '0.75px']);
	assert.deepEqual(look({ rule: 3, radius: '0px' }), [`3|0|${LINE}|none`, '3px']);
	assert.deepEqual(look({ rule: 1.3333 }), [`1.33|12|${LINE}|none`, '1.33px'], 'to the hundredth, as the picture has them');
	assert.deepEqual(look({ rule: 0, ground: TINT }), [`0|12|none|${TINT}`, '0px'], 'a tint without a rule');
	assert.deepEqual(look({ position: 'relative' }), [HAIR, '1px'], 'moved from its place, it still stands in the flow');
	assert.deepEqual(look({ after: 'normal' }), [HAIR, '1px']);
	// (a rule that is switched off, whatever width it would have: the browser says 0 then, an older one may not)
	const off = (style) => Object.fromEntries(SIDES.flatMap((side) => [[`border${side}Style`, style], [`border${side}Width`, '3px']]));
	for (const style of ['none', 'hidden']) assert.deepEqual(look({ ground: TINT, ...off(style) }), [`0|12|none|${TINT}`, '0px'], style);
	// (a fill nobody sees is none, however the browser writes it)
	for (const clear of ['transparent', 'rgba(255, 255, 255, 0)', 'color(srgb 1 1 1 / 0)', '']) assert.deepEqual(look({ ground: clear }), [HAIR, '1px'], clear);
	assert.deepEqual(look({ ground: 'rgba(0, 0, 0, 0.05)' }), [`1|12|${LINE}|rgba(0, 0, 0, 0.05)`, '1px'], 'one that is seen a little is one');
	assert.deepEqual(look({ ground: 'rgb(10, 20, 0)' }), [`1|12|${LINE}|rgb(10, 20, 0)`, '1px'], 'and one that ends in a 0 is no clear one');
});

test('the look: a box whose frame a picture cannot stand in for is left as it was', () => {
	const left = (what, values) => assert.equal(frameOf(cut({ look: values })), null, what);
	for (const side of SIDES) {
		left(`a ${side} rule of another width`, { [`border${side}Width`]: '4px' });
		left(`no ${side} rule`, { [`border${side}Width`]: '0px', [`border${side}Style`]: 'none' });
		left(`a dashed ${side} rule`, { [`border${side}Style`]: 'dashed' });
		left(`a ${side} rule of another colour`, { [`border${side}Color`]: 'rgb(1, 2, 3)' });
	}
	left('a dashed rule', Object.fromEntries(SIDES.map((side) => [`border${side}Style`, 'dashed'])));
	left('a bar at one side', { rule: 0, borderLeftWidth: '4px', borderLeftStyle: 'solid', ground: TINT });
	for (const corner of CORNERS) {
		left(`a ${corner} corner of another radius`, { [`border${corner}Radius`]: '4px' });
		left(`a ${corner} corner that is no one length in px`, { [`border${corner}Radius`]: '12px 6px' });
	}
	left('corners in per cent', { radius: '50%' });
	left('a ground that is a picture', { backgroundImage: 'url("/a.png")' });
	left('a ground that is a gradient, over a tint', { backgroundImage: 'linear-gradient(red, blue)', ground: TINT });
	left('it clips across', { overflowX: 'hidden' });
	left('it clips down', { overflowY: 'clip' });
	for (const position of ['absolute', 'fixed', 'sticky']) left(`placed by itself: ${position}`, { position });
	for (const content of ['""', '"\\201d"', 'counter(x)', 'url("/a.png")']) left(`something of its own after what it holds: ${content}`, { after: content });
	left('neither a rule nor a ground', { rule: 0 });
	left('a rule nobody sees, and no ground', { line: CLEAR });
});

test('the look: a box in which something is placed against a box outside it is left as it was, since the mark places the box', () => {
	/** CUT with `more` after its second paragraph. */
	const placed = (more, look = {}) => places(cut({ more, look }));
	const at = [on(0, 505, 520)];
	assert.equal(placed(({ kid }) => kid({ position: 'absolute' }, at)), null);
	assert.equal(placed(({ kid }) => kid({}, [on(0, 612, 690)], kid({}, [on(0, 612, 690)], kid({ position: 'absolute' }, at)))), null, 'however deep it stands');
	// (one in a line of words does no less than one that is a child of the box)
	assert.equal(places(cut({ wrap: ([first, ...rest], { doc, view }) => {
		first.appendChild(view.css(h(doc, 'span', {}), { position: 'absolute' }));
		return [first, ...rest];
	} })), null);
	// placed inside the box all the same: in a box that is placed itself, in a block of it that is, in a drawing or a formula
	assert.deepEqual(placed(({ kid }) => kid({ position: 'absolute' }, at), { position: 'relative' }), early(700));
	for (const position of ['relative', 'sticky']) assert.deepEqual(placed(({ kid }) => kid({ position }, [on(0, 612, 690)], kid({}, [on(0, 612, 690)], kid({ position: 'absolute' }, at)))), early(690), position);
	const drawn = (tag, attrs) => placed(({ doc, view, words }) => {
		const holder = h(doc, tag, attrs, view.css(h(doc, 'span', {}), { position: 'absolute' }));
		const line = words(on(0, 612, 690));
		line.appendChild(holder);
		return line;
	});
	assert.deepEqual(drawn('svg', {}), early(690));
	assert.deepEqual(drawn('span', { class: 'katex' }), early(690));
	assert.equal(drawn('span', {}), null, '(the same in a plain element)');
	// one that keeps to the sheet is placed against the sheet, whatever stands around it
	assert.deepEqual(placed(({ kid }) => kid({ position: 'fixed' }, at)), early(700));
});

test('a box that carries the mark is read by its own colours, shown for the length of the read: the same picture, and nothing is written twice', () => {
	const page = cut({ look: { ground: TINT } });
	const { ctx, box, read, win } = page;
	const first = frameOf(page);
	const { plan, seen } = read();
	writeBreaks(ctx, plan, seen, false);
	assert.equal(box.getAttribute(MARKS.boxed), `1|12|${LINE}|${TINT}`);
	// (its own rule and fill are clear now, it is placed, and it has an ::after: each of them would have left it alone)
	const shows = () => [win.getComputedStyle(box).borderTopColor, win.getComputedStyle(box).backgroundColor, win.getComputedStyle(box, '::after').content];
	assert.deepEqual(shows(), [CLEAR, CLEAR, '""']);
	let told = 0;
	const unwatch = ctx.ledger.watch(() => {
		told += 1;
	});
	const { size } = ctx.ledger;
	assert.deepEqual(frameOf(page), first);
	assert.equal(box.hasAttribute(MARKS.boxLooked), false, 'told to show them for the read alone');
	assert.deepEqual(shows(), [CLEAR, CLEAR, '""']);
	assert.deepEqual(writeBreaks(ctx, plan, read(plan).seen, false), { changed: 0, marks: [] });
	const later = laterPaint();
	writeBreaks(ctx, plan, read(plan).seen, false, later);
	assert.equal(later.boxes.size, 0);
	repaintCuts(ctx, later);
	assert.deepEqual([told, ctx.ledger.size], [0, size]);
	unwatch();
	// (and where the read fails half way, the box does not go on showing them)
	const styled = win.getComputedStyle;
	win.getComputedStyle = (element, part) => {
		if (element.hasAttribute(MARKS.boxLooked)) throw new Error('no style');
		return styled(element, part);
	};
	assert.throws(() => read(plan), /no style/);
	win.getComputedStyle = styled;
	assert.equal(box.hasAttribute(MARKS.boxLooked), false);
	// a box without the mark is never told so
	const other = cut();
	const plain = other.win.getComputedStyle;
	other.win.getComputedStyle = (element, part) => {
		assert.equal(element.hasAttribute(MARKS.boxLooked), false);
		return plain(element, part);
	};
	assert.deepEqual(places(other), early(700));
});

test('the site\'s other tone gives the box other colours: its frame is due in them, and in nothing else', () => {
	const page = cut({ look: { ground: TINT } });
	const { ctx, box, read, paint, before, doc } = page;
	const plan = planBreaks(ctx);
	const later = laterPaint();
	const round = () => writeBreaks(ctx, plan, read(plan).seen, false, later);
	round();
	assert.equal(onlyBoxColours(later), false, 'a box that shows its own frame gets one');
	repaintCuts(ctx, later);
	assert.equal(onlyBoxColours(later), true, 'nothing is due');
	const drawn = () => {
		const [{ fill, rule }] = layersOf(box.style.getPropertyValue(MARKS.boxProperty));
		return [box.getAttribute(MARKS.boxed), rule.colour, fill.colour, box.style.getPropertyValue(MARKS.boxWidth)];
	};
	paint(box, DARK);
	round();
	assert.deepEqual([later.boxes.size, onlyBoxColours(later)], [1, true]);
	assert.deepEqual(drawn(), [`1|12|${LINE}|${TINT}`, LINE, TINT, '1px'], 'not yet');
	repaintCuts(ctx, later);
	assert.deepEqual(drawn(), [`1|12|${DARK.line}|${DARK.ground}`, DARK.line, DARK.ground, '1px']);
	assert.deepEqual(carried(box)[1], early(700));
	round();
	assert.equal(later.boxes.size, 0, 'and it stands');
	// more than its colours: the frame ends elsewhere, or its rule has another width
	paint(box, { ground: TINT });
	relay(page, 720);
	round();
	assert.deepEqual([later.boxes.size, onlyBoxColours(later)], [1, false]);
	relay(page, 700);
	paint(box, { ground: TINT, rule: 2 });
	round();
	assert.deepEqual([later.boxes.size, onlyBoxColours(later)], [1, false]);
	// it is to show its own frame again
	paint(box, { ground: TINT });
	relay(page, 860);
	round();
	assert.deepEqual([later.boxes.get(box), onlyBoxColours(later)], [null, false]);
	// one of two that is more than its colours is enough
	const two = nested();
	const both = planBreaks(two.ctx);
	const run = laterPaint();
	const again = () => writeBreaks(two.ctx, both, two.read(both).seen, false, run);
	again();
	repaintCuts(two.ctx, run);
	two.paint(two.boxes[0], { ...OPEN, ground: DARK.ground });
	two.paint(two.boxes[1], { ...DARK, rule: 3, radius: '8px' });
	again();
	assert.deepEqual([run.boxes.size, onlyBoxColours(run)], [2, true]);
	run.boxes.set(two.boxes[1], { ...run.boxes.get(two.boxes[1]), paint: boxPaint([{ height: 400, ends: 200 }, { height: 309, ends: 309 }], HAIR) });
	assert.equal(onlyBoxColours(run), false);
	assert.deepEqual([onlyBoxColours(null), onlyBoxColours(new Map()), onlyBoxColours(laterPaint())], [true, true, true], 'nothing left for later');
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('the whole settle: a page counted in light, then in dark, is made again from its notes with the frame in the dark tone\'s colour, and back again', () => {
	const stay = settled();
	const light = stay();
	// (a header of 40 px and 160 of words over the box, which opens at 232: 60 px of words, the end of the sheet at 400)
	assert.deepEqual([light.sheets, light.again, light.mark, light.drawn, light.at], [2, undefined, HAIR, [LINE, LINE], [[0, 60], [168, 332]]]);
	const same = stay();
	assert.deepEqual([same.again, same.mark, same.drawn, same.told.made], [true, HAIR, [LINE, LINE], true]);
	const dark = stay({ tone: 'dark' });
	assert.deepEqual([dark.mark, dark.drawn, dark.at], [`1|12|${DARK.line}|none`, [DARK.line, DARK.line], light.at]);
	assert.deepEqual([dark.again, dark.told.made, dark.told.painted], [true, true, 'light|color'], 'not found out afresh: it moves nothing');
	assert.deepEqual([stay().drawn, stay({ tone: 'dark' }).drawn, stay({ tone: 'dark', ink: 'gray' }).drawn], [[LINE, LINE], [DARK.line, DARK.line], [DARK.line, DARK.line]]);
	// (another colour under the same tone is no matter of the paint: the page is not as it was, and is found out afresh)
	const other = stay({}, { line: 'rgb(9, 9, 9)' });
	assert.deepEqual([other.again, other.told.made, other.drawn], [undefined, false, ['rgb(9, 9, 9)', 'rgb(9, 9, 9)']]);
});

// ---------------------------------------------------------------- written, left for later, taken off

/** The three things a box carries for its frame: the mark, the picture as places, the inset. */
const carried = (box) => [box.getAttribute(MARKS.boxed), placesOf(box.style.getPropertyValue(MARKS.boxProperty)), box.style.getPropertyValue(MARKS.boxWidth)];
const NOTHING = [null, [], ''];

const WHY = 'a sheet cuts it with blank under its last block';
const WHY_NOT = 'no blank under its last block on a sheet any more';

/** What the last 'break-marks' step of a page's log says, or null; and how many such steps there are. */
const steps = (page) => page.ctx.log.read().steps.filter((step) => step.name === 'break-marks');

test('without `later` the frame is written in the round and told with its reason, painted anew when its pieces change, and taken off the same way', () => {
	const page = cut();
	const { ctx, box, read, before, doc } = page;
	const plan = planBreaks(ctx);
	const round = () => writeBreaks(ctx, plan, read(plan).seen, false);
	assert.deepEqual(round(), { changed: 0, marks: [{ el: ctx.log.el(box), mark: MARKS.boxed, why: WHY }] });
	assert.deepEqual(carried(box), [HAIR, early(700), '1px']);
	assert.deepEqual(round(), { changed: 0, marks: [] }, 'it stands');
	// a paragraph more: the frame ends lower
	relay(page, 760);
	assert.deepEqual(round().marks, [{ el: ctx.log.el(box), mark: MARKS.boxed, why: WHY }]);
	assert.deepEqual(carried(box), [HAIR, early(760), '1px']);
	// the blank is gone: mark, picture and inset go
	relay(page, 860);
	assert.deepEqual(round(), { changed: 0, marks: [{ el: ctx.log.el(box), mark: `-${MARKS.boxed}`, why: WHY_NOT }] });
	assert.deepEqual(carried(box), NOTHING);
	assert.deepEqual(round().marks, []);
	assert.deepEqual(steps(page), [], 'the round logs its own marks');
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('with `later` nothing is written in the round: it is kept whole, named before it is written, written once and told, painted anew and taken off', () => {
	const page = cut();
	const { ctx, box, read, before, doc } = page;
	const plan = planBreaks(ctx);
	const later = laterPaint();
	let told = 0;
	const unwatch = ctx.ledger.watch(() => {
		told += 1;
	});
	const round = () => writeBreaks(ctx, plan, read(plan).seen, false, later);
	assert.deepEqual(round(), { changed: 0, marks: [] });
	assert.deepEqual([told, carried(box)], [0, NOTHING], 'the layout that stands stays');
	assertSame(Array.from(later.boxes.keys()), [box]);
	assert.deepEqual([later.boxes.get(box).look, placesOf(later.boxes.get(box).paint), later.boxes.get(box).inset], [HAIR, early(700), '1px']);
	assertSame(paintedBoxes(later), [box], 'the layout kept for the preview is told whose style is written');
	repaintCuts(ctx, later);
	assert.deepEqual(carried(box), [HAIR, early(700), '1px']);
	assert.equal(later.boxes.size, 0);
	assertSame(paintedBoxes(later), []);
	assert.deepEqual(steps(page).map((step) => step.data.marks), [[{ el: ctx.log.el(box), mark: MARKS.boxed, why: WHY }]]);
	// the same page read again: a frame that stands is not due (a count made again from its notes must find it so)
	told = 0;
	round();
	assert.equal(later.boxes.size, 0);
	repaintCuts(ctx, later);
	assert.deepEqual([told, steps(page).length], [0, 1]);
	// another picture is due, and is written over the first: the box carried its mark before, so nothing is told
	relay(page, 760);
	round();
	assert.deepEqual([later.boxes.size, carried(box)[1]], [1, early(700)], 'not yet');
	repaintCuts(ctx, later);
	assert.deepEqual(carried(box), [HAIR, early(760), '1px']);
	assert.equal(steps(page).length, 1);
	// it was due and moved back before it was written: what stands is taken out again
	relay(page, 720);
	round();
	assert.equal(later.boxes.size, 1);
	relay(page, 760);
	round();
	assert.equal(later.boxes.size, 0);
	// the blank is gone
	relay(page, 860);
	round();
	assertSame(Array.from(later.boxes.keys()), [box]);
	assert.equal(later.boxes.get(box), null);
	assert.equal(box.getAttribute(MARKS.boxed), HAIR);
	assertSame(paintedBoxes(later), [box]);
	repaintCuts(ctx, later);
	assert.deepEqual(carried(box), NOTHING);
	assert.deepEqual(steps(page).at(-1).data.marks, [{ el: ctx.log.el(box), mark: `-${MARKS.boxed}`, why: WHY_NOT }]);
	assert.equal(steps(page).length, 2);
	// a picture that was due and is not wanted any more is forgotten
	relay(page, 700);
	round();
	assert.equal(later.boxes.size, 1);
	relay(page, 860);
	round();
	assert.equal(later.boxes.size, 0);
	unwatch();
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('a frame that stands is not written a second time, whoever asks; a mark that the page itself took off is put back', () => {
	const page = cut();
	const { ctx, box, read } = page;
	const plan = planBreaks(ctx);
	const later = laterPaint();
	const round = () => writeBreaks(ctx, plan, read(plan).seen, false, later);
	round();
	const frame = later.boxes.get(box);
	repaintCuts(ctx, later);
	ctx.ledger.logbook(true);
	const from = ctx.ledger.mark();
	later.boxes.set(box, frame);
	repaintCuts(ctx, later);
	assert.deepEqual(ctx.ledger.since(from), []);
	// (a component that draws its element anew gives it the attributes it knows: the style stays, the mark is gone)
	box.removeAttribute(MARKS.boxed);
	round();
	assertSame(Array.from(later.boxes.keys()), [box]);
	assert.equal(onlyBoxColours(later), false, 'it shows its own frame: more than a colour is due');
	repaintCuts(ctx, later);
	assert.deepEqual(carried(box), [HAIR, early(700), '1px']);
});

test('a page of several boxes: each is judged by itself in every round, and written in the page\'s order', () => {
	const page = nested();
	const { ctx, read, boxes: [outer, inner] } = page;
	const plan = planBreaks(ctx);
	const later = laterPaint();
	writeBreaks(ctx, plan, read(plan).seen, false, later);
	assertSame(paintedBoxes(later), [outer, inner]);
	repaintCuts(ctx, later);
	assert.deepEqual(steps(page)[0].data.marks.map((mark) => mark.el), [ctx.log.el(outer), ctx.log.el(inner)]);
	assert.deepEqual([carried(outer)[1], carried(inner)[1]], [[[0, 330], [500, 330]], [[0, 209], [400, 309]]]);
	// the inner one fills its sheet: both go
	place(inner.children[0], on(0, 509, SHEET), on(1, 9, 30));
	writeBreaks(ctx, plan, read(plan).seen, false, later);
	assert.deepEqual(Array.from(later.boxes.values()), [null, null]);
	repaintCuts(ctx, later);
	assert.deepEqual([carried(outer), carried(inner)], [NOTHING, NOTHING]);
});

test('laterPaint: the frames that are due are copied for a run that may be taken back; and boxes, listings and cut rules are all named', () => {
	const run = laterPaint();
	const [a, b, c, d] = [{ is: 'rule' }, { is: 'edge' }, { is: 'listing' }, { is: 'box' }];
	run.set(a, 'rule');
	run.edges.set(b, 'head');
	run.frames.set(c, 'frame');
	run.boxes.set(d, { look: 'look' });
	assertSame(paintedBoxes(run), [a, c, d], 'a rule at an edge loses its paint by an attribute, not by its style');
	const copy = laterPaint(run);
	assertSame(paintedBoxes(copy), [a, c, d]);
	assert.equal(copy.boxes.get(d), run.boxes.get(d));
	copy.boxes.set(d, null);
	copy.boxes.set(a, null);
	assert.deepEqual([run.boxes.size, run.boxes.get(d)], [1, { look: 'look' }], 'the run it was copied from still stands');
	assert.equal(laterPaint().boxes.size, 0);
	// (a Map without the frames of boxes, as one that keeps the pictures of cut rules only)
	assertSame(paintedBoxes(new Map([[a, 'rule']])), [a]);
	assert.equal(laterPaint(new Map([[a, 'rule']])).boxes.size, 0);
});

test('`later` without room for boxes: the frame is written in the round, and repaintCuts has nothing to do for it', () => {
	const page = cut();
	const { ctx, box, read } = page;
	const { plan, seen } = read();
	const later = new Map();
	assert.deepEqual(writeBreaks(ctx, plan, seen, false, later).marks.map((mark) => mark.mark), [MARKS.boxed]);
	assert.deepEqual(carried(box), [HAIR, early(700), '1px']);
	repaintCuts(ctx, later);
	assert.deepEqual(carried(box), [HAIR, early(700), '1px']);
});

// ---------------------------------------------------------------- nothing moves, nothing is left

test('nothing is written but the box\'s mark and its two properties: the picture before the mark, and the mark off before the picture; the page comes back to the letter', () => {
	const page = cut();
	const { ctx, box, read, before, doc } = page;
	const { ledger } = ctx;
	const plan = planBreaks(ctx);
	const round = () => writeBreaks(ctx, plan, read(plan).seen, false);
	const noted = (from) => ledger.since(from).map((note) => {
		assertSame(note.el.node, box);
		return [note.op, note.name || note.property, note.value === null ? null : typeof note.value, note.priority || ''];
	});
	ledger.logbook(true);
	const start = ledger.mark();
	round();
	assert.deepEqual(noted(start), [['style', MARKS.boxProperty, 'string', ''], ['style', MARKS.boxWidth, 'string', ''], ['attr', MARKS.boxed, 'string', '']], 'a box that carries the mark shows no frame but its picture');
	// (another picture: the picture alone)
	relay(page, 760);
	const second = ledger.mark();
	round();
	assert.deepEqual(noted(second), [['style', MARKS.boxProperty, 'string', '']]);
	relay(page, 860);
	const third = ledger.mark();
	round();
	assert.deepEqual(noted(third), [['attr', MARKS.boxed, null, ''], ['style', MARKS.boxProperty, null, ''], ['style', MARKS.boxWidth, null, '']]);
	ledger.logbook(false);
	ledger.restore();
	assertSame(pageText(doc), before);
	// and with a style of the box's own, which stays
	const styled = cut();
	styled.box.setAttribute('style', 'color: red; margin-top: 3px');
	const own = pageText(styled.doc);
	const { plan: its, seen } = styled.read();
	writeBreaks(styled.ctx, its, seen, false);
	assert.match(styled.box.getAttribute('style'), /^color: red; margin-top: 3px; --pe-box-cut: /);
	styled.ctx.ledger.restore();
	assertSame(pageText(styled.doc), own);
});

test('the changes can be made again from the ledger\'s notes, and the page then reads as it was left: nothing is due', () => {
	const page = nested();
	const { ctx, read, doc } = page;
	const plan = planBreaks(ctx);
	ctx.ledger.logbook(true);
	const start = ctx.ledger.mark();
	const later = laterPaint();
	writeBreaks(ctx, plan, read(plan).seen, false, later);
	repaintCuts(ctx, later);
	const notes = ctx.ledger.since(start);
	const left = pageText(doc);
	ctx.ledger.rollback(start);
	assertSame(pageText(doc), page.before);
	assert.equal(ctx.ledger.redo(notes), true);
	assertSame(pageText(doc), left);
	writeBreaks(ctx, plan, read(plan).seen, false, later);
	assert.equal(later.boxes.size, 0);
});

test('without an exact count nothing is asked and nothing is written', () => {
	const page = cut();
	const ctx = { ...page.ctx, caps: { ...page.ctx.caps, exactCount: false } };
	const plan = planBreaks(ctx);
	assert.deepEqual(plan.boxes, []);
	const seen = readBreaks(ctx, plan, sheetsApi(), false);
	assert.equal(seen.boxes, undefined);
	assert.equal(page.box.asked || 0, 0);
	assert.deepEqual(writeBreaks(ctx, plan, seen, false), { changed: 0, marks: [] });
	assertSame(pageText(page.doc), page.before);
	// (with one, the plan holds the site's boxes in the page's order, and no other element)
	const two = nested();
	assertSame(planBreaks(two.ctx).boxes, two.boxes);
	// (a plan from before there were any: read and written as a page without one)
	const old = planBreaks(two.ctx);
	delete old.boxes;
	const none = readBreaks(two.ctx, old, sheetsApi(), false);
	assert.equal(none.boxes.size, 0);
	assert.deepEqual(writeBreaks(two.ctx, old, none, false).marks, []);
});

// ---------------------------------------------------------------- nothing is crossed, and the frame looks as the box's own

test('nothing that stands in the box is crossed by the foot of its frame: bare words in a child without a box', () => {
	const page = (...lines) => cut({ more: ({ kid, doc }) => kid({ display: 'contents', tag: 'span' }, [], place(doc.createTextNode('Bare words, 100 px of them, in a child without a box.'), ...lines)) });
	assert.equal(places(page()), null, 'where these words end cannot be told');
	// (where it can: under their last line. The first version closed the frame at 700, across them)
	assert.deepEqual(places(page(on(0, 712, 812))), early(812));
});

test('nothing that stands in the box is crossed by the foot of its frame: what reaches lower than the last block in the page\'s order', () => {
	const low = 800;
	/** Each page with something that reaches down to `to`: the last block in the page's order ends at 700 (or 732, 742). */
	const pages = (to) => ({
		'a float before the last block': cut({ wrap: ([first, ...rest], { kid }) => [first, kid({ float: 'right' }, [on(0, 610, to)]), ...rest] }),
		'a float in the last block, which does not grow with it': cut({ more: ({ kid, words }) => kid({}, [on(0, 712, 732)], kid({ float: 'right' }, [on(0, 712, to)]), words(on(0, 712, 732))) }),
		'something taller than the block that holds it': cut({ more: ({ kid }) => kid({}, [on(0, 712, 742)], kid({}, [on(0, 712, to)])) }),
		'a block before the last one, which is drawn back over it': cut({ wrap: ([first, ...rest], { kid }) => [first, kid({}, [on(0, 605, to)]), ...rest] }),
	});
	assert.deepEqual(Object.entries(pages(low)).filter(([, page]) => closedAt(page) < low).map(([what]) => what), []);
	// (the same pages where it reaches no lower than the frame: each gets its frame, so that it was this that left them alone)
	const ends = { 'a float before the last block': 700, 'a float in the last block, which does not grow with it': 732, 'something taller than the block that holds it': 742, 'a block before the last one, which is drawn back over it': 700 };
	for (const [what, foot] of Object.entries(ends)) assert.deepEqual(places(pages(foot + UNDER + SLACK)[what]), early(foot), what);
});

test('the frame ends under the last thing that is seen on the sheet: a rule that ends the sheet loses its paint and is not seen', () => {
	// (an author's rule between two parts, the last thing on sheet 1: the part after it opens sheet 2. breaks.js > readEdges)
	const page = cut({ more: ({ doc }) => place(h(doc, 'hr', {}), on(0, 722, 723)) });
	assert.equal(page.read().seen.edges.get(page.box.querySelector('hr')), 'foot');
	assert.deepEqual(places(page), early(700));
	// (however low it stands: it is not taken for something the frame is drawn across)
	assert.deepEqual(places(cut({ more: ({ doc }) => place(h(doc, 'hr', {}), on(0, 850, 851)) })), early(700));
	// one that ends no sheet is a block as any other
	const seen = cut({ wrap: ([first, second, picture], { doc, words }) => [first, second, place(h(doc, 'hr', {}), on(0, 722, 723)), words(on(0, 735, 760)), picture] });
	assert.equal(seen.read().seen.edges.size, 0);
	assert.deepEqual(places(seen), early(760));
});

test('how far under: the same on every sheet where what the box holds stands in a container that has the padding', () => {
	// (as in CUT, but the 16 px of padding are the container's: the container ends 1 px over the box's end, its last block 17)
	const page = cut({ wrap: (inside, { kid }) => [kid({}, [on(0, 501, SHEET), on(1, 0, 299)], ...inside)] });
	assert.deepEqual(places(page), early(700));
	// (two containers, one in the other, with 10 px and 6 px of their own under their last block)
	const deeper = cut({ wrap: (inside, { kid }) => [kid({}, [on(0, 501, SHEET), on(1, 0, 299)], kid({}, [on(0, 511, SHEET), on(1, 0, 289)], ...inside))] });
	assert.deepEqual(places(deeper), early(700));
	// (the container ends on the first sheet's foot, or moves its last block over: its last block's end is its own, as anywhere)
	const next = cut({ wrap: ([first, second, picture], { kid, words }) => [kid({}, [on(0, 517, SHEET), on(1, 0, 60)], first, second, words(on(1, 0, 52))), picture] });
	assert.deepEqual(places(next), early(700, UNDER + 8), 'the container shows 8 px under its last block at its own end, and 17 px are the box\'s');
});

test('the look: a rule that takes room and is not seen, over a ground: the picture covers the room the ground had', () => {
	assert.deepEqual(frameOf(cut({ look: { rule: 6, line: CLEAR, ground: TINT } })), { look: `6|12|none|${TINT}`, places: early(700), inset: '6px' }, '6 px out over the rule');
});

test('the look: a box that draws more of its frame than a rule and a ground is left as it was', () => {
	const pages = {
		'a picture for a rule': { look: { borderImageSource: 'linear-gradient(red, blue)' } },
		'a second rule outside the first': { look: { outlineStyle: 'solid', outlineWidth: '2px' } },
		'a shadow': { look: { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px' } },
		'a bar down its side, drawn before what it holds': { look: { position: 'relative', before: { content: '""', position: 'absolute' } } },
		// (the same bar as an element: a child out of the flow, as tall as the box on each sheet)
		'a bar down its side, a child as tall as the box': { look: { position: 'relative' }, more: ({ kid }) => kid({ position: 'absolute' }, [on(0, 500, SHEET), on(1, 0, 300)]) },
	};
	assert.deepEqual(Object.entries(pages).filter(([, page]) => closedAt(cut(page)) < SHEET).map(([what]) => what), []);
	// (none of these: an outline of no width, or one that is not drawn; words of its own before what it holds, in the line)
	for (const look of [{ outlineStyle: 'solid', outlineWidth: '0px' }, { outlineStyle: 'none', outlineWidth: '3px' }, { before: { content: '"\\201c"', position: 'static' } }, { before: { content: 'none', position: 'absolute' } }]) assert.deepEqual(places(cut({ look })), early(700), JSON.stringify(look));
});

/** A box that repeats its rules and its padding on every sheet it is cut by, as the edition has cards, tinted boxes and admonitions. */
const CLONE = { boxDecorationBreak: 'clone', webkitBoxDecorationBreak: 'clone', paddingTop: '20px', paddingBottom: '20px', borderTopWidth: '1px', borderBottomWidth: '1px' };

/*
 * On paper, and in the columns the engine measures in, the browser sets what is placed absolutely inside such a box too
 * low on the first of its sheets (by the box's own rules and paddings, top and bottom: 18 px for a card in a card) and too
 * high at its end. The box's own picture is not concerned (nothing cut stands round it), one inside another is: its head
 * rule ran through its first line of words. It is left alone, and so is the outer one, whose last block it is.
 */
test('a box inside another box that the sheet cuts too gets no picture: the browser would set it lower than the box', () => {
	const inCard = nested({ outer: { ...CLONE, rule: 1 } });
	assert.deepEqual(inCard.boxes.map((one) => frameOf(inCard, one)), [null, null]);
	const inAdmonition = pageOf(({ kid, box, words }) => kid(CLONE, [on(0, 400, SHEET), on(1, 0, 330)], box({}, [on(0, 500, SHEET - 21), on(1, 21, 309)], words(on(0, 517, 600)), words(on(1, 40, 292)))));
	assert.equal(frameOf(inAdmonition), null);
	// (the same box in a container that repeats nothing gets its picture)
	const inPlain = pageOf(({ kid, box, words }) => kid({}, [on(0, 400, SHEET), on(1, 0, 330)], box({}, [on(0, 500, SHEET - 21), on(1, 21, 309)], words(on(0, 517, 600)), words(on(1, 40, 292)))));
	assert.deepEqual(places(inPlain), [[0, 117], [379, 288]]);
});

/*
 * A cut listing's frame is drawn as a picture too, in a box as anywhere. The rule across its foot was a part placed
 * absolutely from the listing's end, which stood too high in a cut box for the reason above, through the last line of
 * code. It is a block of the text's flow now, and stands where the flow ends (listing-frames.test.mjs has its rules).
 */
test('a cut listing inside a box that the sheet cuts too keeps the engine\'s frame, whose foot is a block of the flow; the box\'s frame is closed under it', () => {
	const page = pageOf(({ box, words, doc }) => {
		const block = listing(doc, ['one', 'two', 'three', 'four']);
		block.querySelectorAll('div, pre, code').concat(block).forEach((one) => place(one, on(0, 600, SHEET - 21), on(1, 21, 81)));
		block.querySelectorAll('.token-line').forEach((line, k) => place(line, k < 2 ? on(0, 608 + 15 * k, 623 + 15 * k) : on(1, 6 + 15 * k, 21 + 15 * k)));
		return box(CLONE, [on(0, 500, SHEET), on(1, 0, 102)], words(on(0, 521, 580)), block);
	});
	const { seen } = page.read();
	assertSame(Array.from(seen.frames.keys()), [page.box.querySelector('.theme-code-block')]);
	// (the listing's last line on the sheet ends at 638, its frame as far under it as its own end stands under its last line, 15 px;
	// the box's 21 px under that, as its own end stands under the listing's)
	assert.deepEqual(placesOf(seen.boxes.get(page.box).paint), [[0, 638 + 15 + 21 - 500], [400, 102]]);
	const sheet = readFileSync(new URL('../../../css/print/_code.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	// (every rule for that part: the block that stands in every listing, marked or not, and what the mark draws it with)
	const FOOT = ['html[data-pe] .theme-code-block > div:last-child::after', 'html[data-pe] .theme-code-block[data-pe-framed] > div:last-child::after'];
	const foot = Array.from(sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter(([, head]) => head.split(',').some((one) => FOOT.includes(one.trim()))).map(([, , body]) => body).join('');
	assert.match(foot, /display: block;/);
	assert.match(foot, /position: relative;/);
	assert.doesNotMatch(foot, /absolute|\bbottom\s*:/);
});

// ---------------------------------------------------------------- the stylesheet

test('the stylesheet: a box that carries the mark shows no rule and no fill of its own, and its picture behind what it holds, over its rule', () => {
	assert.deepEqual([MARKS.boxed, MARKS.boxProperty, MARKS.boxWidth, MARKS.boxLooked, SITE.box], ['data-pe-boxed', '--pe-box-cut', '--pe-box-w', 'data-pe-box-look', 'data-pe-site-box']);
	const sheet = readFileSync(new URL('../../../css/print/_boxes.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	const rules = Array.from(sheet.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, head, body]) => ({
		head: head.trim(),
		says: Object.fromEntries(body.split(';').map((one) => one.trim()).filter(Boolean).map((one) => [one.slice(0, one.indexOf(':')).trim(), one.slice(one.indexOf(':') + 1).trim()])),
	})).filter((rule) => rule.head.includes(MARKS.boxed));
	const marked = `html[data-pe] .theme-doc-markdown [${SITE.box}][${MARKS.boxed}]`;
	assert.deepEqual(rules.map((rule) => rule.head), [`${marked}:not(#pe-a)`, `${marked}:not([${MARKS.boxLooked}]):not(#pe-a)`, `${marked}:not(#pe-a)::after`]);
	const [own, clear, after] = rules.map((rule) => rule.says);
	// (nothing here that has a size: the box's rule keeps its width, its padding and its margins are as they were)
	assert.deepEqual(own, { position: 'relative', 'z-index': '0' });
	// (but while the engine reads them)
	assert.deepEqual(clear, { 'border-color': 'transparent !important', 'background-color': 'transparent !important' });
	// (all: initial comes first: what a site says of the same part, a size, a rule, a turn, display: none, is none of the picture's)
	assert.equal(Object.keys(after)[0], 'all');
	assert.deepEqual(after, {
		all: 'initial',
		// (the two are the box's own and are not handed down: the layer asks for them)
		[MARKS.boxProperty]: 'inherit',
		[MARKS.boxWidth]: 'inherit',
		content: '\'\'',
		position: 'absolute',
		'z-index': '-1',
		inset: `calc(-1 * var(${MARKS.boxWidth}, 0px))`,
		background: `var(${MARKS.boxProperty}) !important`,
		'pointer-events': 'none',
		'-webkit-print-color-adjust': 'exact',
		'print-color-adjust': 'exact',
	});
	// the frame's colour goes wherever the edition gives a box one: this rule is the stronger (a mark more) than the one for a shadow's hairline
	assert.match(sheet, new RegExp(`\\[${SITE.box}~='shadow'\\]:not\\(#pe-a\\) \\{ border: [^}]*!important; \\}`));
	// the picture and the rule's width are made known as the box's own: written on a box, they change the style of nothing it holds
	for (const name of [MARKS.boxProperty, MARKS.boxWidth]) assert.equal(sheet.split(`@property ${name} { syntax: '*'; inherits: false; }`).length, 2, name);
});
