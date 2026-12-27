/**
 * box-guards.test.mjs: where the frame of a cut box (../measure/breaks.js > BOX FRAMES; box-frames.test.mjs) is left to the
 * browser, because the picture that would stand in for it would be wrong on paper. A box that is left alone is drawn down
 * to the sheet's foot, as it always was: that is never wrong, only less good. A picture that crosses words, or stands beside
 * its box, is. So each guard has two kinds of page here: one it must leave alone, and next to it the same page without
 * the one thing, which must get its frame (a guard that leaves everything alone would pass the first alone).
 *
 * WHAT IS PROVEN, guard by guard
 *   sheetOfBox      a block stands on the sheet its middle is on, not its left edge
 *   boxEnds         a box with two pieces on one sheet (it stands in columns of the page's own) is no box over two sheets
 *   inColumns       blocks set in columns stand beside one another: the last of them says nothing
 *   drawsOwn        a container that goes on over the foot and draws something of its own is drawn to the foot
 *   sticksOut       no frame is closed over anything the box shows lower down, wherever in the box it stands
 *   tailOf          how far a container ends under its last block, and where that cannot be told
 *   lastShown       the last thing in the page's order: a child without a box is asked for what stands in its place
 *   linesEnd        a line of words ends where its own box does, half its leading under its letters
 *   barEnds         a quotation whose bar the engine ends early draws nothing under its last line, unless it draws more
 *   frameStops      a listing whose own frame ends early says where the box around it ends
 *   scaled          the layout's px are the picture's px, or there is no picture
 *   cloneAround     a box in a box that repeats its rule or its padding at the cut
 *   oddInside       what the mark would move, or paint over
 *   lookOf          boxes that draw or clip in a way the picture cannot
 *   UNMARKABLE      boxes on which the mark does not do what it is for: proved when it is written, and at every read
 *   markedLooks     the looks of all marked boxes, read in one go
 *   readBreaks      no picture at all on a page the browser prints smaller; and paginate.js hands that on
 *
 * The pages are boxPage.mjs's (its header says how). CUT is a box from 500 px down sheet 1 to its foot and 300 px down
 * sheet 2, its last block on sheet 1 ending at 700, its end UNDER px below its last block.
 *
 * HOW TO CHANGE IT
 *   A new guard is one more test, with both kinds of page. A new thing a guard asks for is one more line in its lists.
 * Run with `npm run test:shared`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frameStops, laterPaint, MARKS, planBreaks, readBreaks, repaintCuts, writeBreaks } from '../measure/breaks.js';
import { standing } from '../measure/paginate.js';
import { SITE } from '../measure/siteBoxes.js';
import { CLEAR, cut, early, frameOf, HAIR, LINE, nested, OPEN, pageOf, places, SIDES, TINT, UNDER } from './boxPage.mjs';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { walkStage } from './t4-walkStage.mjs';
import { listing, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

/** Px something may reach below a frame's early end before the frame is taken for drawn across it (breaks.js > BOX_SLACK). */
const SLACK = 4;

/** CUT with all it holds in one container that goes on over the foot, whose style is `css`. */
const within = (css) => cut({ wrap: (inside, { kid }) => [kid(css, [on(0, 517, SHEET), on(1, 0, 300 - UNDER)], ...inside)] });

/** CUT, of the look `look`, with one element more before its second paragraph (so not the last block on the sheet): of the style `css`, with these pieces. */
const beside = (css, pieces, look = {}) => cut({ look, wrap: ([first, ...rest], { kid }) => [first, kid(css, pieces), ...rest] });

/** Asserts that each page of { what: page } is left as it was, and names those that are not. */
const allLeft = (pages, say) => assert.deepEqual(Object.entries(pages).filter(([, page]) => places(page) !== null).map(([what]) => what), [], say);

/** Asserts that each page of { what: page } gets the frames of CUT, and names those that do not. */
const allDrawn = (pages, say) => assert.deepEqual(Object.entries(pages).filter(([, page]) => JSON.stringify(places(page)) !== JSON.stringify(early(700))).map(([what]) => what), [], say);

/** What a container or a box may draw of its own: each of these is one. */
const DRAWS = {
	...Object.fromEntries(SIDES.map((side) => [`a rule: ${side}`, { [`border${side}Width`]: '1px', [`border${side}Style`]: 'solid', [`border${side}Color`]: LINE }])),
	'a dashed rule': { borderLeftWidth: '3px', borderLeftStyle: 'dashed', borderLeftColor: LINE },
	'a tint': { backgroundColor: TINT },
	'a tint that is hardly seen': { backgroundColor: 'rgba(0, 0, 0, 0.03)' },
	'a picture for a ground': { backgroundImage: 'linear-gradient(red, blue)' },
	'a shadow': { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px' },
	'an outline': { outlineStyle: 'solid', outlineWidth: '1px' },
};

/** And nothing of these is drawn. */
const DRAWS_NOTHING = {
	'nothing said': {},
	'a rule switched off': { borderLeftWidth: '3px', borderLeftStyle: 'none', borderLeftColor: LINE },
	'a rule that is hidden': { borderTopWidth: '3px', borderTopStyle: 'hidden', borderTopColor: LINE },
	'a rule of no width': { borderBottomWidth: '0px', borderBottomStyle: 'solid', borderBottomColor: LINE },
	'a rule nobody sees': { borderRightWidth: '3px', borderRightStyle: 'solid', borderRightColor: CLEAR },
	'a clear ground': { backgroundColor: 'transparent', backgroundImage: 'none' },
	'no shadow': { boxShadow: 'none' },
	'an outline of no width': { outlineStyle: 'solid', outlineWidth: '0px' },
	'an outline switched off': { outlineStyle: 'none', outlineWidth: '3px' },
};

// ---------------------------------------------------------------- which sheet a box stands on

test('sheetOfBox: a block that hangs out 70 px to the left stands on the sheet its middle is on, not on the sheet before', () => {
	const hangs = { left: -70, width: 670 };
	// (sheet 2 opens with a picture drawn out to the left: by its left edge it was a block of sheet 1, and the frame there was
	// closed where the picture stands on its own sheet)
	const next = cut({ wrap: ([first, second], { kid, words }) => [first, second, kid({ tag: 'figure' }, [on(1, 17, 200, hangs)]), words(on(1, 212, 300 - UNDER))] });
	assert.deepEqual(places(next), early(700));
	// (the last block of sheet 1 hangs out: by its left edge it was on no sheet at all)
	assert.deepEqual(places(cut({ more: ({ kid }) => kid({ tag: 'figure' }, [on(0, 712, 780, hangs)]) })), early(780));
	// (the last block of the box, which says how far its end stands under it)
	assert.deepEqual(places(cut({ wrap: ([first, second], { kid }) => [first, second, kid({ tag: 'figure' }, [on(1, 17, 300 - UNDER, hangs)])] })), early(700));
	// (the box itself, with all it holds)
	const whole = pageOf(({ box, words }) => box({}, [on(0, 500, SHEET, { left: -70, width: 740 }), on(1, 0, 300, { left: -70, width: 740 })], words(on(0, 517, 700, { left: -53, width: 706 })), words(on(1, 17, 300 - UNDER, { left: -53, width: 706 }))));
	assert.deepEqual(places(whole), early(700));
	// (and what is drawn lower than the frame by something that hangs out is seen where it is drawn)
	allLeft({ 'a picture before the last block, drawn lower': beside({}, [on(0, 605, 800, hangs)]) });
});

test('sheetOfBox: a block wider than its sheet stands on the sheet it starts on, however far it runs out to the right', () => {
	for (const at of [{ width: 1300 }, { width: 2500 }, { left: 500, width: 600 }]) assert.deepEqual(places(cut({ more: ({ kid }) => kid({ tag: 'pre' }, [on(0, 712, 780, at)]) })), early(780), JSON.stringify(at));
	// (where nobody says how wide a sheet is, by its middle)
	const { W, ...rest } = sheetsApi({ sheets: 5 });
	assert.equal(W, 600);
	assert.deepEqual(places(cut(), undefined, rest), early(700));
});

test('a box with two pieces on one sheet stands in columns of the page\'s own: its pieces are no sheets\' pieces, and it is left as it was', () => {
	const left = { left: 0, width: 280 };
	const right = { left: 320, width: 280 };
	/** A box in two pieces, the second of them on `sheet`: words down to 700 in the first, a picture down to 783 in the second. */
	const twice = (sheet, at) => pageOf(({ box, words, kid }) => box({}, [on(0, 500, SHEET, left), on(sheet, 0, 800, at)], words(on(0, 517, 700, left)), kid({ tag: 'figure' }, [on(sheet, 17, 800 - UNDER, at)])));
	// (the last block on the sheet is the picture beside: the first piece would end under that, not under its own words)
	assert.equal(places(twice(0, right)), null, 'two columns on one sheet');
	assert.deepEqual(places(twice(1, left)), [[0, 200 + UNDER], [400, 800]], 'the same pieces on two sheets');
	// (one sheet's two pieces among pieces of others)
	const among = pageOf(({ box, words, kid }) => box({}, [on(0, 500, SHEET, right), on(1, 0, SHEET, left), on(1, 0, 800, right)], words(on(0, 517, 700, right)), words(on(1, 17, 600, left)), kid({ tag: 'figure' }, [on(1, 17, 800 - UNDER, right)])));
	assert.equal(places(among), null);
});

// ---------------------------------------------------------------- where the last block on a sheet ends

test('inColumns: what is set in columns, by their number or by their width, in the box or in a container of it, is not followed', () => {
	const columns = { 'by their number': { columnCount: '2' }, 'by their width': { columnCount: 'auto', columnWidth: '200px' }, both: { columnCount: '2', columnWidth: '200px' } };
	allLeft(Object.fromEntries(Object.entries(columns).map(([what, css]) => [what, within(css)])), 'a container that goes on over the foot');
	allLeft(Object.fromEntries(Object.entries(columns).map(([what, look]) => [what, cut({ look })])), 'the box itself');
	const none = { auto: { columnCount: 'auto', columnWidth: 'auto' }, 'an older browser\'s answer': { columnCount: undefined, columnWidth: undefined } };
	allDrawn(Object.fromEntries(Object.entries(none).map(([what, css]) => [what, within(css)])));
	allDrawn(Object.fromEntries(Object.entries(none).map(([what, look]) => [what, cut({ look })])));
	// (one that ends on the sheet is a block like any other, whatever is set beside what in it)
	assert.deepEqual(places(cut({ more: ({ kid, words }) => kid({ columnCount: '2' }, [on(0, 712, 780)], words(on(0, 712, 780)), words(on(0, 712, 740))) })), early(780));
});

test('drawsOwn: a container that goes on over the foot and draws a rule, a ground, a shadow or an outline leaves the box alone; one that draws nothing does not', () => {
	// (it is drawn down to the foot itself: a frame closed under its last block would be drawn across it)
	allLeft(Object.fromEntries(Object.entries(DRAWS).map(([what, css]) => [what, within(css)])));
	allDrawn(Object.fromEntries(Object.entries(DRAWS_NOTHING).map(([what, css]) => [what, within(css)])));
	// (in a plain container, one further in)
	const deeper = (css) => cut({ wrap: (inside, { kid }) => [kid({}, [on(0, 517, SHEET), on(1, 0, 283)], kid(css, [on(0, 517, SHEET), on(1, 0, 283)], ...inside))] });
	allLeft({ deeper: deeper({ backgroundColor: TINT }) });
	allDrawn({ deeper: deeper({}) });
	// (it is that sheet alone it says nothing of: the sheet it ends on may end early under it)
	const note = (css, more = (held) => held) => pageOf(({ box, kid, words }) => box(
		{},
		[on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 200)],
		words(on(0, 517, 600)),
		more(kid(css, [on(0, 612, SHEET), on(1, 0, 400)], words(on(0, 620, 700)), words(on(1, 0, 392))), kid),
		words(on(2, 17, 200 - UNDER)),
	));
	const tinted = { backgroundColor: TINT };
	assert.deepEqual(places(note(tinted)), [[0, 400], [400, 400 + UNDER], [1300, 200]]);
	assert.deepEqual(places(note(tinted, (held, kid) => kid({}, [on(0, 612, SHEET), on(1, 0, 400)], held))), [[0, 400], [400, 400 + UNDER], [1300, 200]], 'in a plain container');
	assert.deepEqual(places(note({})), [[0, 200 + 8 + UNDER], [400, 400 + UNDER], [1300, 200]], 'one that draws nothing');
	// (one that ends on the sheet draws what it likes: the frame ends under it)
	for (const [what, css] of Object.entries(DRAWS)) assert.deepEqual(places(cut({ more: ({ kid, words }) => kid(css, [on(0, 712, 780)], words(on(0, 720, 772))) })), early(780), what);
});

test('tailOf: how far a container\'s end stands under its last block is read at its own end; where that cannot be told, the box is left as it was', () => {
	/** A box over three sheets that holds a container and a line more: the container's pieces and blocks as said. */
	const three = (pieces, blocks) => pageOf(({ box, kid, words }) => box(
		{},
		[on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 200)],
		words(on(0, 517, 600)),
		kid({}, pieces, ...blocks({ kid, words })),
		words(on(2, 120, 200 - UNDER)),
	));
	const whole = [on(0, 612, SHEET), on(1, 0, SHEET), on(2, 0, 110)];
	// (10 px under its last block at its end, on sheet 3; so 10 px and the box's 17 under its block on sheet 1; sheet 2 is full)
	assert.deepEqual(places(three(whole, ({ words }) => [words(on(0, 622, 700)), words(on(1, 10, 890)), words(on(2, 0, 100))])), [[0, 200 + 10 + UNDER], [400, SHEET], [1300, 200]]);
	// (one that ends with a line of words is the next test's matter)
	const untold = {
		'its last block ends a sheet before it does: its padding alone went over': three(whole, ({ words }) => [words(on(0, 622, 700)), words(on(1, 10, 890))]),
		'its last block floats': three(whole, ({ words, kid }) => [words(on(0, 622, 700)), words(on(1, 10, 890)), kid({ float: 'left' }, [on(2, 0, 100)])]),
	};
	allLeft(untold);
	// (its last block hangs out of its end: the frame ends right under the last block, and the box's own 17 px)
	assert.deepEqual(places(three(whole, ({ words }) => [words(on(0, 622, 700)), words(on(1, 10, 890)), words(on(2, 0, 125))])), [[0, 200 + UNDER], [400, SHEET], [1300, 200]]);
	// (a box of the site's own in a container: under its frame's early end stands what the container has under it, 10 px, and the outer box's 11)
	const pair = pageOf(({ box, kid, words }) => box(OPEN, [on(0, 400, SHEET), on(1, 0, 330)], kid({}, [on(0, 500, SHEET), on(1, 0, 319)], box({}, [on(0, 500, SHEET), on(1, 0, 309)], words(on(0, 517, 700)), words(on(1, 17, 309 - UNDER))))));
	assert.deepEqual(pair.boxes.map((box) => places(pair, box)), [[[0, 300 + UNDER + 10 + 11], [500, 330]], [[0, 200 + UNDER], [400, 309]]]);
	// (a rule that ends a sheet has lost its paint there and is passed over, at the container's end as anywhere: the container
	// ends 40 px under its last words, 18 px under the rule. Where a line follows on the same sheet, the rule is drawn and counts)
	const ruled = (next) => pageOf(({ box, kid, words }) => box(
		{},
		[on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 200)],
		kid({}, [on(0, 500, SHEET), on(1, 0, 600)], words(on(0, 622, 700)), words(on(1, 10, 560)), kid({ tag: 'hr' }, [on(1, 580, 582)])),
		...next(words),
		words(on(2, 0, 200 - UNDER)),
	));
	assert.deepEqual(places(ruled(() => [])), [[0, 200 + 40 + UNDER], [400, 600 + UNDER], [1300, 200]]);
	assert.deepEqual(places(ruled((words) => [words(on(1, 610, 700))])), [[0, 200 + 18 + UNDER], [400, 700 + UNDER], [1300, 200]]);
});

test('tailOf: a paragraph with a picture on one sheet and its last words on the next ends with those words: its frame is closed under the picture', () => {
	// (taken for one whose end cannot be told, such a box ran on empty to the foot: on real pages up to 274 px of frame. The
	// line of words ends the paragraph's own room: under it stand its padding and its rule, and nothing else)
	// (as a site's pages have it: a picture set as a block, a line break nobody sees, and words in bold)
	const page = (css = {}) => cut({ wrap: (inside, { kid }) => [inside[0], kid({ tag: 'p', paddingBottom: '0px', borderBottomWidth: '0px', ...css }, [on(0, 612, SHEET), on(1, 0, 40)],
		kid({ tag: 'img', display: 'block' }, [on(0, 612, 700)]), kid({ tag: 'br', display: 'none' }, []), kid({ tag: 'strong', display: 'inline' }, [on(1, 10, 30)])), inside[2]] });
	assert.deepEqual(places(page()), early(700));
	assert.deepEqual(places(page({ paddingBottom: '6px', borderBottomWidth: '2px' })), early(700 + 6 + 2));
});

// ---------------------------------------------------------------- frames that ran on empty

/*
 * Four kinds of card on real pages that were left alone and need not be: each was drawn to the sheet's foot with up to a
 * quarter of a sheet of empty frame under its last line, which is what the picture is there to end (70 pieces on 28 pages
 * of one site). In each the engine has already said where the last thing on the sheet ends, or can.
 */

test('lastShown: what stands in a wrapper from which the engine itself has taken the box is asked as if it stood in the box', () => {
	// (measure/siteBoxes.js takes the box from the bare wrappers in a card with a closing row: data-pe-plain="through",
	// display: contents in css/print/_boxes.scss. Taken for a child that cannot be told, no such card ever ended early. The
	// wrapper adds nothing of its own, so its children say all there is)
	/** CUT with its second paragraph and all after it in `deep` such wrappers, and a closing row after them. */
	const page = (deep, row = []) => cut({ wrap: ([first, ...rest], { kid }) => {
		let inside = rest;
		for (let k = 0; k < deep; k += 1) {
			const wrapper = kid({ display: 'contents' }, [], ...inside);
			wrapper.setAttribute(SITE.plain, 'through');
			inside = [wrapper];
		}
		return [first, ...inside, ...row.map((piece) => kid({ tag: 'footer', display: 'flex' }, [piece]))];
	} });
	for (const deep of [1, 3]) assert.deepEqual(places(page(deep)), early(700), `${deep} deep`);
	assert.deepEqual(places(page(2, [on(1, 270, 300 - UNDER)])), early(700), 'with its closing row');
});

/** A quotation's bar, as the edition draws a quotation. */
const BAR = { tag: 'blockquote', borderLeftStyle: 'solid', borderLeftWidth: '2px', borderLeftColor: LINE };

/** CUT with a quotation in the place of its second paragraph, which goes on overleaf: what it draws besides its bar, and its lines on sheet 1. */
const quoted = (css = {}, lines = [on(0, 612, 700)]) => cut({ wrap: ([first, , picture], { kid, words }) => [first, kid({ ...BAR, ...css }, [on(0, 612, SHEET), on(1, 0, 60)], words(...lines), words(on(1, 0, 60))), place(picture, on(1, 72, 300 - UNDER))] });

test('barEnds: a quotation whose bar the engine itself ends early draws nothing under its last line: the frame around it is closed there', () => {
	// (the bar of a cut quotation is a picture that ends with its last line on the sheet: ruleEnds, read just before the boxes.
	// Taken for a ground that runs down to the foot, it had a frame that was closed rightly before drawn to the foot again)
	const page = quoted();
	const { seen } = page.read();
	assertSame(seen.cuts.map((one) => one.box), [page.box.querySelector('blockquote')]);
	assert.deepEqual(places(page), early(700));
	// (a ground of its own goes with the mark that carries the bar's picture: css/print/_dropdowns-tabs.scss)
	assert.deepEqual(places(quoted({ backgroundColor: TINT })), early(700));
	// (and one that carries the mark already, its rule clear and the picture for its ground, is the same quotation)
	const marked = quoted({ borderLeftColor: CLEAR, backgroundImage: 'linear-gradient(rgb(1, 2, 3), rgb(1, 2, 3))' });
	assert.deepEqual(places(marked), early(700));
});

test('barEnds: a cut quotation that draws more than its bar is drawn down to the foot with it, and so is one whose bar does not end early', () => {
	allLeft({
		'a rule across its head': quoted({ borderTopStyle: 'solid', borderTopWidth: '1px', borderTopColor: LINE }),
		'a rule down its other side': quoted({ borderRightStyle: 'solid', borderRightWidth: '1px', borderRightColor: LINE }),
		'a rule across its foot': quoted({ borderBottomStyle: 'solid', borderBottomWidth: '1px', borderBottomColor: LINE }),
		'a shadow': quoted({ boxShadow: 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px' }),
		'an outline': quoted({ outlineStyle: 'solid', outlineWidth: '1px' }),
		// (its lines fill the sheet: its bar runs to the foot, and is no picture)
		'lines down to the foot': quoted({}, [on(0, 612, SHEET)]),
	});
	const full = quoted({}, [on(0, 612, SHEET)]);
	assert.deepEqual(full.read().seen.cuts, []);
	// (the same rules where nobody sees them are no rules)
	assert.deepEqual(places(quoted({ borderTopStyle: 'solid', borderTopWidth: '1px', borderTopColor: CLEAR, borderBottomStyle: 'none', borderBottomWidth: '3px', borderBottomColor: LINE })), early(700));
});

test('a listing whose frame the engine itself ends early is not as full as the sheet gets: the frame around it is closed under it', () => {
	// (a listing that goes on over the foot was taken to fill the sheet. Where its next lines moved together, its own frame is
	// closed under its last line there (frameEnds, read just before the boxes), and the card around it ran on empty to the
	// foot: on real pages up to 98 px more than its own end leaves)
	/** A box with such a listing; `css`: what the listing draws of its own. */
	const made = (css = {}) => pageOf(({ box, words, doc, view }) => {
		const block = view.css(listing(doc, ['one', 'two', 'three', 'four']), css);
		block.querySelectorAll('div, pre, code').concat(block).forEach((one) => place(one, on(0, 600, SHEET - UNDER), on(1, UNDER, 81)));
		block.querySelectorAll('.token-line').forEach((line, k) => place(line, k < 2 ? on(0, 608 + 15 * k, 623 + 15 * k) : on(1, 6 + 15 * k, 21 + 15 * k)));
		return box({}, [on(0, 500, SHEET), on(1, 0, 81 + UNDER)], words(on(0, 517, 580)), block);
	});
	const page = made();
	const { seen } = page.read();
	assertSame(Array.from(seen.frames.keys()), [page.box.querySelector('.theme-code-block')]);
	// (its last line on the sheet ends at 638, its frame as far below it as its end stands under its last line: 15 px)
	assert.deepEqual(places(page), [[0, 638 + 15 + UNDER - 500], [400, 81 + UNDER]]);
	// (a listing draws a frame and a ground of its own, and the engine ends them where its picture ends: what it draws is not in the way)
	assert.deepEqual(places(made({ backgroundColor: TINT, backgroundImage: 'linear-gradient(red, blue)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: LINE })), [[0, 638 + 15 + UNDER - 500], [400, 81 + UNDER]]);
});

test('lastShown: the words of a paragraph\'s own are asked by their lines: the frame is closed under them, or under a picture between them, whichever ends lower', () => {
	// (words of a container's own were taken to run down to the foot. Those of a paragraph do not where its next line has to
	// stay with the picture after it: on real pages up to 208 px more of empty frame than the box's own end leaves)
	/** CUT whose second paragraph has words of its own, a picture and more words, which went over: where the first words and the picture stand, and how the picture is set. */
	const page = (first, picture, display) => cut({ wrap: (inside, { kid, doc }) => [inside[0], kid({ tag: 'p' }, [on(0, 612, SHEET), on(1, 0, 20)],
		place(doc.createTextNode('Words, then'), first), kid({ tag: 'img', display }, [picture]), place(doc.createTextNode('and more words.'), on(1, 0, 20))), place(inside[2], on(1, 32, 300 - UNDER))] });
	for (const display of ['inline', 'block']) assert.deepEqual(places(page(on(0, 612, 632), on(0, 640, 700), display)), early(700), `the picture is the last thing on the sheet (${display})`);
	// (a picture in the words' own line, as a browser sets one that nothing says otherwise of, and taller than they are)
	assert.deepEqual(places(page(on(0, 680, 700), on(0, 612, 672), 'inline')), early(700), 'the words are');
});

test('linesEnd: a line ends half its leading under its letters, as far down as a paragraph that ended with it would reach', () => {
	/** CUT whose second paragraph goes on overleaf: letters 16 px tall, the last ones on sheet 1 down to 696; `css` says how tall its lines are. */
	const page = (css) => cut({ wrap: (inside, { kid, doc }) => [inside[0], kid({ tag: 'p', ...css }, [on(0, 612, SHEET), on(1, 0, 24)],
		place(doc.createTextNode('Words that go on.'), on(0, 656, 672), on(0, 680, 696), on(1, 4, 20))), place(inside[2], on(1, 36, 300 - UNDER))] });
	// (lines of 24 px: 4 px of leading under the letters, and the line's own box ends at 700)
	assert.deepEqual(places(page({ lineHeight: '24px' })), early(700));
	// (a line no taller than its letters; one whose height is no number of px; letters that hang out of their line: at the letters)
	for (const lineHeight of ['16px', 'normal', '12px']) assert.deepEqual(places(page({ lineHeight })), early(696), lineHeight);
	// (words in a child of the line count by their own line's height, and the child by its own box: a padding that hangs out of the line)
	const within = (css, pieces) => cut({ wrap: (inside, { kid, doc }) => [inside[0], kid({ tag: 'p', lineHeight: '24px' }, [on(0, 612, SHEET), on(1, 0, 24)],
		kid({ tag: 'code', display: 'inline', ...css }, pieces, place(doc.createTextNode('code'), on(0, 682, 694))), place(doc.createTextNode('and words.'), on(1, 4, 20))), place(inside[2], on(1, 36, 300 - UNDER))] });
	assert.deepEqual(places(within({ lineHeight: '24px' }, [on(0, 680, 696)])), early(700));
	assert.deepEqual(places(within({ lineHeight: '24px' }, [on(0, 670, 706)])), early(706));
	// (a block in a child of the line, and a child that floats: nobody can say where that line ends)
	const odd = (css) => cut({ wrap: (inside, { kid, words, doc }) => [inside[0], kid({ tag: 'p' }, [on(0, 612, SHEET), on(1, 0, 24)],
		kid({ tag: 'span', display: 'inline', ...css }, [on(0, 680, 696)], words(on(0, 680, 696))), place(doc.createTextNode('and words.'), on(1, 4, 20))), place(inside[2], on(1, 36, 300 - UNDER))] });
	allLeft({ 'a block in a child of the line': odd({}), 'a child of the line that floats': odd({ float: 'left' }) });
	/** The first page with something more in the paragraph, before its words. */
	const along = (more, look = {}) => cut({ look, wrap: (inside, { kid, doc }) => [inside[0], kid({ tag: 'p', lineHeight: '24px' }, [on(0, 612, SHEET), on(1, 0, 24)],
		...more({ kid, doc }), place(doc.createTextNode('Words that go on.'), on(0, 680, 696), on(1, 4, 20))), place(inside[2], on(1, 36, 300 - UNDER))] });
	assert.deepEqual(places(along(() => [])), early(700));
	// (words nobody can say the line of, and a child of the paragraph that floats beside its lines: it cannot be told)
	allLeft({
		'words without a line before them': along(({ doc }) => [doc.createTextNode('Bare words.')]),
		'a float before them': along(({ kid }) => [kid({ float: 'left' }, [on(0, 620, 660)])]),
	});
	// (what is placed out of the flow is none of the line's: the text a formula hides, a badge. One that hangs lower than the
	// frame is sticksOut's matter)
	assert.deepEqual(places(along(({ kid }) => [kid({ tag: 'img', display: 'inline', position: 'absolute' }, [on(0, 690, 712)])], { position: 'relative' })), early(700));
	// (the lines of the next sheet say nothing of this one, however low they stand there)
	const long = pageOf(({ box, kid, words, doc }) => box({}, [on(0, 500, SHEET), on(1, 0, 840)], words(on(0, 517, 600)),
		kid({ tag: 'p', lineHeight: '24px' }, [on(0, 612, SHEET), on(1, 0, 780)], place(doc.createTextNode('Words that go on, and on.'), on(0, 680, 696), on(1, 4, 20), on(1, 756, 772))),
		words(on(1, 790, 840 - UNDER))));
	assert.deepEqual(places(long), [[0, 700 + UNDER - 500], [400, 840]]);
	// (a sheet that shows no line of the box's words is no sheet they end on: its piece is drawn to the foot)
	const hollow = pageOf(({ box, kid, words, doc }) => box({}, [on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 300)], words(on(0, 517, 600)),
		place(doc.createTextNode('Words of its own.'), on(0, 612, 632)), kid({ tag: 'figure' }, [on(2, 17, 300 - UNDER)])));
	assert.deepEqual(places(hollow), [[0, 632 + UNDER - 500], [400, SHEET], [1300, 300]]);
});

test('frameStops: where each piece of a cut listing\'s frame ends early: under its last line there where a row or more would stand empty, and never the last', () => {
	const pieces = [{ top: 600, height: 300, foot: 640 }, { top: 0, height: 900, foot: 890 }, { top: 0, height: 900, foot: 0 }, { top: 0, height: 80, foot: 60 }];
	// (a piece that shows no line ends at its own top: no paint at all)
	assert.deepEqual(frameStops(pieces, { under: 12, row: 20 }), [652, null, 0, null]);
	// (a row less the half px a browser may be out is a row; less than that is none)
	const blank = (px) => frameStops([{ top: 0, height: 100, foot: 100 - px }, { top: 0, height: 50, foot: 50 }], { under: 0, row: 20 });
	assert.deepEqual([blank(19.5), blank(19.4)], [[80.5, null], [null, null]]);
	assert.deepEqual(frameStops(pieces, { under: 12 }), [null, null, null, null], 'a row nobody knows');
	assert.deepEqual(frameStops(pieces, { under: 12, row: Infinity }), [null, null, null, null]);
});

test('a listing that opens at a sheet\'s foot and shows no line there says nothing of where the box around it ends: the box is left alone', () => {
	/** A box over two sheets with a listing whose lines all stand on sheet 2: its head alone, from `top`, is on sheet 1. */
	const page = (top) => pageOf(({ box, words, doc }) => {
		const block = listing(doc, ['one', 'two']);
		block.querySelectorAll('div, pre, code').concat(block).forEach((one) => place(one, ...(top < SHEET ? [on(0, top, SHEET)] : []), on(1, 0, 60)));
		block.querySelectorAll('.token-line').forEach((line, k) => place(line, on(1, 10 + 20 * k, 30 + 20 * k)));
		return box({}, [on(0, 500, SHEET), on(1, 0, 60 + UNDER)], words(on(0, 517, 700)), block);
	});
	// (100 px of it: were its top taken for where it ends, the box's frame would be closed there, with 83 px of blank to spare)
	assert.equal(places(page(800)), null);
	// (the same listing whole on sheet 2: the box ends under its paragraph on sheet 1)
	assert.deepEqual(places(page(SHEET)), [[0, 700 + UNDER - 500], [400, 60 + UNDER]]);
});

// ---------------------------------------------------------------- what the frame would be drawn across

test('sticksOut: nothing in the box may reach lower than the frame, wherever it stands and whatever it is; what draws nothing may', () => {
	const low = [on(0, 605, 800)];
	allLeft({
		'a block': beside({}, low),
		'a table': beside({ tag: 'table', display: 'table' }, low),
		'one that is moved from its place': beside({ position: 'relative' }, low),
		'one that is seen a little': beside({ opacity: '0.1' }, low),
		'one deep in the box, in blocks that do not grow with it': cut({ wrap: ([first, ...rest], { kid }) => [first, kid({}, [on(0, 605, 620)], kid({}, [on(0, 605, 620)], kid({}, low))), ...rest] }),
	});
	allDrawn({
		'the same, no lower than the frame': beside({}, [on(0, 605, 700 + UNDER + SLACK)]),
		'not seen': beside({ visibility: 'hidden' }, low),
		'folded away': beside({ visibility: 'collapse' }, low),
		'of no height': beside({}, [on(0, 800, 800)]),
		'of no width': beside({}, [on(0, 605, 800, { width: 0 })]),
		'without a box': beside({ display: 'none' }, []),
		'on the next sheet': beside({}, [on(1, 0, 890)]),
	});
});

test('sticksOut: a formula, a drawing and a listing are asked for their own box, and not for their parts', () => {
	const [inside, low] = [[on(0, 605, 690)], [on(0, 640, 800)]];
	const holder = (tag, attrs, own) => cut({ wrap: ([first, ...rest], { doc, view }) => {
		const part = place(h(doc, 'span', {}), ...low);
		const whole = view.css(place(h(doc, tag, attrs, part), ...own), {});
		return [first, whole, ...rest];
	} });
	// (a formula's struts and a listing's lines reach out of their boxes and draw nothing there)
	allDrawn({ 'a formula': holder('div', { class: 'katex' }, inside), 'a drawing': holder('svg', {}, inside), 'a listing': holder('div', { class: 'theme-code-block' }, inside) });
	allLeft({ 'any other box': holder('div', {}, inside), 'a formula that itself is lower': holder('div', { class: 'katex' }, low), 'a drawing that itself is': holder('svg', {}, low), 'a listing that itself is': holder('div', { class: 'theme-code-block' }, low) });
});

test('sticksOut: what goes on over the foot is drawn down to it, unless it only holds blocks under one another', () => {
	const over = [on(0, 605, SHEET), on(1, 0, 10)];
	const placed = { position: 'relative' };
	allLeft({
		'a float': beside({ float: 'left' }, over),
		'one placed by itself': beside({ position: 'absolute' }, over, placed),
		'one placed against the sheet': beside({ position: 'fixed' }, over),
		...Object.fromEntries(['flex', 'grid', 'table', 'inline-block'].map((display) => [display, beside({ display }, over)])),
		...Object.fromEntries(Object.entries(DRAWS).map(([what, css]) => [`a container that draws ${what}`, beside(css, over)])),
	});
	allDrawn({
		...Object.fromEntries(['block', 'list-item', 'flow-root'].map((display) => [display, beside({ display }, over)])),
		...Object.fromEntries(Object.entries(DRAWS_NOTHING).map(([what, css]) => [what, beside(css, over)])),
	});
	// (what such a container holds is asked itself)
	const holding = (low) => cut({ wrap: ([first, ...rest], { kid }) => [first, kid({}, over, kid({}, [on(0, 605, low)])), ...rest] });
	allLeft({ 'it holds a block that reaches lower': holding(800) });
	allDrawn({ 'it holds one that does not': holding(690) });
});

test('sticksOut: a box of the site\'s own in the box counts by its frame\'s early end where it has one, and to the foot where it has none', () => {
	/** A tint from 400 px down sheet 1; in it a box over both sheets whose last block there ends at `foot`; drawn back over it a paragraph that ends at 700, the last block in the page's order. */
	const page = (foot, inner = {}) => pageOf(({ box, words }) => box(
		OPEN,
		[on(0, 400, SHEET), on(1, 0, 330)],
		box(inner, [on(0, 500, SHEET), on(1, 0, 200)], words(on(0, 517, foot)), words(on(1, 17, 200 - UNDER))),
		words(on(0, 640, 700)),
		words(on(1, 212, 330 - 9)),
	));
	const both = (one) => one.boxes.map((box) => places(one, box));
	// (the outer frame would end at 709: the inner one's, at 713, is within the 4 px; at 714 it is not)
	assert.deepEqual(both(page(709 + SLACK - UNDER)), [[[0, 309], [500, 330]], [[0, 213], [400, 200]]]);
	assert.deepEqual(both(page(709 + SLACK - UNDER + 1)), [null, [[0, 214], [400, 200]]]);
	// (no early end of its own: a frame that is drawn down to the foot)
	assert.deepEqual(both(page(600, { backgroundImage: 'linear-gradient(red, blue)' })), [null, null]);
});

test('sticksOut: sheet by sheet: what is low on another sheet is not in the way; a box with something in the way on one sheet is left alone on all', () => {
	/** A box over three sheets: its last blocks end at 700 on the first and at 600 on the second. `more`: what else it holds. */
	const three = (...more) => pageOf(({ box, kid, words }) => box(
		{},
		[on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 200)],
		...more.map((pieces) => kid({}, pieces)),
		words(on(0, 517, 700)), words(on(1, 17, 600)), words(on(2, 17, 200 - UNDER)),
	));
	const plain = [[0, 200 + UNDER], [400, 600 + UNDER], [1300, 200]];
	assert.deepEqual(places(three()), plain);
	assert.deepEqual(places(three([on(2, 0, 190)], [on(0, 517, 717)], [on(1, 0, 617)])), plain);
	for (const sheet of [0, 1]) assert.equal(places(three([on(sheet, 500, 850)])), null, `sheet ${sheet + 1}`);
	// (low on sheet 2, where the blocks fill the sheet and no frame ends early: no matter)
	const full = pageOf(({ box, kid, words }) => box({}, [on(0, 500, SHEET), on(1, 0, SHEET), on(2, 0, 200)], kid({}, [on(1, 800, 895)]), words(on(0, 517, 700)), words(on(1, 17, 880)), words(on(2, 17, 200 - UNDER))));
	assert.deepEqual(places(full), [[0, 200 + UNDER], [400, SHEET], [1300, 200]]);
});

// ---------------------------------------------------------------- where the picture would not fit

test('scaled: a box drawn at another size than it is laid out in is left as it was, by its zoom or by its width; the width of its pieces\' columns is not its width', () => {
	const zoomed = (zoom, look = {}) => {
		const page = cut({ look });
		page.box.currentCSSZoom = zoom;
		return page;
	};
	allLeft({ 'larger, by a zoom': zoomed(1.5), 'smaller, by a zoom': zoomed(0.9), 'a little larger': zoomed(1.01), 'a little smaller': zoomed(0.99) });
	allDrawn({ 'not zoomed': zoomed(1), 'by less than anyone sees': zoomed(1.0005), 'a browser that does not say': zoomed(undefined) });
	// (the piece is 600 px wide on the sheet: 566 of what the box holds, 32 of padding and 2 of rule)
	const wide = (width, more = {}) => cut({ look: { width, ...more } });
	const border = { boxSizing: 'border-box' };
	allDrawn({
		'the width of what it holds': wide('566px'),
		'its own, where the style counts so': wide('600px', border),
		'a px more': wide('567px'),
		'a px less': wide('565px'),
		'no width in px': wide('auto'),
		'a share': wide('50%'),
	});
	allLeft({
		'drawn smaller, by a transform': wide('708px'),
		'drawn larger': wide('400px'),
		'two px more': wide('568px'),
		'two px less': wide('564px'),
		'the width of what it holds, where the style counts all of it': wide('566px', border),
		'its own width, where the style counts what it holds': wide('600px'),
	});
	// (a rule and a padding of other sizes at each side: all four are in the width)
	allDrawn({ 'a padding at one side': wide('540px', { paddingLeft: '42px' }), 'at the other': wide('540px', { paddingRight: '42px' }) });
	assert.deepEqual(places(wide('562px', { rule: 3, paddingTop: '14px', paddingBottom: '14px' })), early(700));
	// (offsetWidth of a box in two pieces is the width of both columns and the gap between them: not asked)
	const page = cut();
	assert.equal(page.box.offsetWidth, 1600);
	assert.deepEqual(places(page), early(700));
	Object.defineProperty(page.box, 'offsetWidth', { configurable: true, get() {
		throw new Error('asked for the width of all its columns');
	} });
	assert.deepEqual(places(page), early(700));
});

test('cloneAround: a box in a box that repeats a rule or a padding at the cut is left as it was; one in a box that repeats nothing is not', () => {
	const clone = { boxDecorationBreak: 'clone', webkitBoxDecorationBreak: 'clone' };
	/** CUT in a container of the style `css`, and that in another of the style `far`. */
	const inside = (css, far = {}) => pageOf(({ box, kid, words }) => kid(far, [on(0, 400, SHEET), on(1, 0, 340)], kid(css, [on(0, 400, SHEET), on(1, 0, 340)], box({}, [on(0, 500, SHEET), on(1, 0, 300)], words(on(0, 517, 700)), words(on(1, 17, 300 - UNDER))))));
	const takes = Object.fromEntries(['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].map((name) => [name, { [name]: '1px' }]));
	allLeft({
		...Object.fromEntries(Object.entries(takes).map(([what, css]) => [what, inside({ ...clone, ...css })])),
		'further out': inside({}, { ...clone, paddingTop: '20px' }),
		'further out, round one that repeats and has nothing to repeat': inside(clone, { ...clone, paddingTop: '20px' }),
		'as an older browser calls it': inside({ boxDecorationBreak: undefined, webkitBoxDecorationBreak: 'clone', paddingTop: '20px' }),
		'by its own name alone': inside({ boxDecorationBreak: 'clone', webkitBoxDecorationBreak: undefined, paddingTop: '20px' }),
	});
	allDrawn({
		'nothing at the cut': inside(clone),
		'room at its sides alone': inside({ ...clone, paddingLeft: '20px', paddingRight: '20px', borderLeftWidth: '3px', borderRightWidth: '3px' }),
		'a rule and a padding that are not repeated': inside({ boxDecorationBreak: 'slice', webkitBoxDecorationBreak: 'slice', paddingTop: '20px', borderTopWidth: '1px' }),
		'nothing said of it': inside({ paddingTop: '20px', borderTopWidth: '1px' }),
	});
	// (the page's body is no such box: the sheet's own room is the browser's to give)
	const page = cut();
	page.css(page.doc.body, { ...clone, paddingTop: '20px' });
	assert.deepEqual(places(page), early(700));
	// (what stands round the box is asked only: the box's own rule and padding, repeated at every cut, are in its picture)
	assert.equal(page.win.getComputedStyle(page.box).boxDecorationBreak, 'clone');
});

// ---------------------------------------------------------------- what the mark would change

test('oddInside: something drawn behind what surrounds it would vanish under the picture\'s ground: the box is left as it was, placed or not', () => {
	for (const position of ['static', 'relative']) {
		const holding = (css, look = {}) => beside({ position: 'relative', ...css }, [on(0, 605, 690)], { position, ground: TINT, ...look });
		allLeft({ '-1': holding({ zIndex: '-1' }), '-20': holding({ zIndex: '-20' }) }, position);
		allDrawn({ auto: holding({ zIndex: 'auto' }), 0: holding({ zIndex: '0' }), 3: holding({ zIndex: '3' }), 'nothing said': holding({}) }, position);
	}
	// (however deep, and in a block that is placed itself)
	const deep = (css) => cut({ wrap: ([first, ...rest], { kid }) => [first, kid({ position: 'relative' }, [on(0, 605, 690)], kid({}, [on(0, 605, 690)], kid(css, [on(0, 605, 690)]))), ...rest] });
	allLeft({ deep: deep({ position: 'relative', zIndex: '-1' }) });
	allDrawn({ deep: deep({ position: 'relative', zIndex: '1' }) });
	// (the parts of a formula and of a drawing are set inside themselves)
	const part = (tag, attrs) => cut({ wrap: ([first, ...rest], { doc, view }) => [first, place(h(doc, tag, attrs, view.css(place(h(doc, 'span', {}), on(0, 605, 690)), { zIndex: '-1', position: 'relative' })), on(0, 605, 690)), ...rest] });
	allDrawn({ 'a formula': part('span', { class: 'katex' }), 'a drawing': part('svg', {}) });
	allLeft({ 'any other box': part('span', {}) });
});

test('oddInside: a part placed before or after what a child holds is placed as a child would be: against the box, once it carries the mark', () => {
	const bar = { content: '""', position: 'absolute' };
	/** CUT whose second paragraph has a part of its own, in a box of the style `look`; `holds`: the paragraph's own style. */
	const parted = (which, css, look = {}, holds = {}) => cut({ look, wrap: ([first, second, ...rest], { part, css: say, view }) => [first, view.css(part(second, which, css), holds), ...rest] });
	for (const which of ['::before', '::after']) {
		allLeft({
			'a part placed against a box outside': parted(which, bar),
			'one with words': parted(which, { content: '"\\2022"', position: 'absolute' }),
		}, which);
		allDrawn({
			'the box is placed itself: nothing changes': parted(which, bar, { position: 'relative' }),
			'the paragraph is: it is placed against that': parted(which, bar, {}, { position: 'relative' }),
			'in the line of words': parted(which, { content: '"\\2022"', position: 'static' }),
			'not drawn': parted(which, { content: 'none', position: 'absolute' }),
			'not drawn, as another browser says it': parted(which, { content: 'normal', position: 'absolute' }),
		}, which);
	}
	// (one in a line of words does no less than one that is a child of the box; in a formula it is the formula's own)
	const deep = (attrs) => cut({ wrap: ([first, ...rest], { doc, part }) => {
		first.appendChild(h(doc, 'span', attrs, part(h(doc, 'span', {}), '::before', bar)));
		return [first, ...rest];
	} });
	allLeft({ 'in a line of words': deep({}) });
	allDrawn({ 'in a formula': deep({ class: 'katex' }) });
});

// ---------------------------------------------------------------- what the picture cannot draw

test('lookOf: a box that draws or clips in a way the picture cannot is left as it was', () => {
	const having = (looks) => Object.fromEntries(Object.entries(looks).map(([what, look]) => [what, cut({ look })]));
	allLeft(having({
		'a fieldset: its rule is open at its legend': { tag: 'fieldset' },
		'contain: paint': { contain: 'paint' },
		'contain: strict': { contain: 'strict' },
		'contain: content': { contain: 'content' },
		'contain: several': { contain: 'layout paint' },
		'content-visibility: auto': { contentVisibility: 'auto' },
		'content-visibility: hidden': { contentVisibility: 'hidden' },
		'a ground that ends at the rule': { ground: TINT, backgroundClip: 'padding-box' },
		'a ground that ends at the padding': { ground: TINT, backgroundClip: 'content-box' },
		'a ground in the letters': { ground: TINT, backgroundClip: 'text' },
		'a picture for a rule': { borderImageSource: 'linear-gradient(red, blue)' },
		'an outline': { outlineStyle: 'dotted', outlineWidth: '0.5px' },
		'a shadow': { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px' },
		'a part placed before what it holds': { position: 'relative', before: { content: '""', position: 'absolute' } },
		'one placed against the sheet': { position: 'relative', before: { content: '"x"', position: 'fixed' } },
	}));
	allDrawn(having({
		'a section': { tag: 'section' },
		'contain: layout': { contain: 'layout' },
		'contain: size and style': { contain: 'size style' },
		'contain: inline-size': { contain: 'inline-size' },
		'an older browser': { contain: undefined, contentVisibility: undefined, backgroundClip: undefined, borderImageSource: undefined, outlineStyle: undefined, boxShadow: undefined },
		'a ground nobody sees, that ends at the rule': { backgroundClip: 'padding-box' },
		'an outline of no width': { outlineStyle: 'solid', outlineWidth: '0px' },
		'an outline switched off': { outlineStyle: 'none', outlineWidth: '3px' },
		'words before what it holds, in the line': { before: { content: '"x"', position: 'static' } },
		'a part that is not drawn': { before: { content: 'none', position: 'absolute' } },
		'a part that is not drawn, as another browser says it': { before: { content: 'normal', position: 'absolute' } },
	}));
});

test('lookOf: a box that carries its picture gives it up when it comes to be one of those', () => {
	const later = {
		'a shadow': { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px' },
		'an outline': { outlineStyle: 'solid', outlineWidth: '1px' },
		'contain: paint': { contain: 'paint' },
		'a picture for a rule': { borderImageSource: 'linear-gradient(red, blue)' },
		'a ground that ends at the rule': { ground: TINT, backgroundClip: 'padding-box' },
	};
	for (const [what, look] of Object.entries(later)) {
		const page = cut();
		const plan = planBreaks(page.ctx);
		const round = () => writeBreaks(page.ctx, plan, page.read(plan).seen, false);
		round();
		assert.equal(page.box.getAttribute(MARKS.boxed), HAIR);
		page.paint(page.box, look);
		round();
		assert.equal(page.box.hasAttribute(MARKS.boxed), false, what);
	}
});

// ---------------------------------------------------------------- where the mark does nothing

/** What a page's own styles may keep of a box although it carries the mark, by an !important of their own. */
const KEEPS = {
	'it stays where it stands in the text': { position: 'static' },
	...Object.fromEntries(SIDES.map((side) => [`its ${side} rule keeps its colour`, { [`border${side}Color`]: LINE }])),
	'its fill keeps its colour': { backgroundColor: TINT },
};
const OUTWEIGHED = 'the page\'s own styles outweigh the mark';
/** What a page's log says of marks written at the end of a count, as [mark, why]. */
const told = (page) => page.ctx.log.read().steps.filter((step) => step.name === 'break-marks').flatMap((step) => step.data.marks.map(({ mark, why }) => [mark, why]));

test('UNMARKABLE: a box that the mark does not place, or that still shows its own rule or fill, gives the mark back at once and is not asked again', () => {
	for (const [what, marked] of Object.entries(KEEPS)) {
		// (at the end of a count, where nothing looks at the page again; and in the round, where the pictures are not left for later)
		for (const later of [laterPaint(), null]) {
			const page = cut({ look: { ground: TINT, marked } });
			const { ctx, box, read, doc, before } = page;
			const plan = planBreaks(ctx);
			// (nothing of it is seen before the box carries the mark)
			assert.deepEqual(places(page), early(700), what);
			const { marks } = writeBreaks(ctx, plan, read(plan).seen, false, later);
			if (later) repaintCuts(ctx, later);
			const said = later ? told(page) : marks.map(({ mark, why }) => [mark, why]);
			assert.deepEqual([said.map(([mark]) => mark), said.at(-1)[1]], [[MARKS.boxed, `-${MARKS.boxed}`], OUTWEIGHED], what);
			assert.deepEqual([box.hasAttribute(MARKS.boxed), box.style.getPropertyValue(MARKS.boxProperty), box.style.getPropertyValue(MARKS.boxWidth)], [false, '', ''], what);
			// (it looks as any other again, and is not marked again: two rounds of the settle would never agree)
			for (let again = 0; again < 2; again += 1) assert.deepEqual([frameOf(page), writeBreaks(ctx, plan, read(plan).seen, false, later).marks, later && later.boxes.size], [null, [], later && 0], what);
			ctx.ledger.restore();
			assert.equal(pageText(doc), before, what);
			assert.equal(frameOf(page), null, `${what}: nor when the page is entered again`);
		}
	}
});

test('UNMARKABLE: a box on which the mark did what it is for, and does no more, loses it at the next read and is not asked again', () => {
	for (const [what, keeps] of Object.entries(KEEPS)) {
		const marked = {};
		const page = cut({ look: { ground: TINT, marked } });
		const { ctx, box, read } = page;
		const plan = planBreaks(ctx);
		const round = () => writeBreaks(ctx, plan, read(plan).seen, false).marks.map(({ mark }) => mark);
		assert.deepEqual([round(), round()], [[MARKS.boxed], []], what);
		// (a rule of the page's comes to bear, as one of another tone's)
		Object.assign(marked, keeps);
		assert.deepEqual([round(), round(), box.hasAttribute(MARKS.boxed)], [[`-${MARKS.boxed}`], [], false], what);
		// (and when it does so no more: once is enough)
		for (const name of Object.keys(keeps)) delete marked[name];
		assert.deepEqual([frameOf(page), round()], [null, []], what);
	}
	// (one on which it does not is not told to show its colours: it shows them)
	const marked = {};
	const page = pageOf(({ box, words }) => [0, 2].map((at) => box({ ground: TINT, marked: at ? marked : {} }, [on(at, 500, SHEET), on(at + 1, 0, 300)], words(on(at, 517, 700)), words(on(at + 1, 17, 283)))));
	const plan = planBreaks(page.ctx);
	writeBreaks(page.ctx, plan, page.read(plan).seen, false);
	assert.deepEqual(page.boxes.map((box) => box.hasAttribute(MARKS.boxed)), [true, true]);
	marked.position = 'static';
	const shown = [];
	for (const box of page.boxes) {
		const { setAttribute } = box;
		box.setAttribute = (name, value) => {
			shown.push([page.boxes.indexOf(box), name]);
			setAttribute.call(box, name, value);
		};
	}
	const { seen } = page.read(plan);
	assert.deepEqual(shown, [[0, MARKS.boxLooked]]);
	writeBreaks(page.ctx, plan, seen, false);
	assert.deepEqual(page.boxes.map((box) => box.hasAttribute(MARKS.boxed)), [true, false]);
	assert.deepEqual(page.boxes.map((box) => places(page, box)), [early(700), null], 'the box beside it keeps its picture');
});

test('UNMARKABLE: a box around one that gives its mark back gives its own back with it: its frame would end over the other\'s', () => {
	// (the outer frame ends under the inner one's early end, as both were read; the inner one is then drawn to the foot by
	// the browser, across it. The next count would take the outer one off, but the page may be printed after the first)
	const whys = (marks) => marks.filter(([mark]) => mark === `-${MARKS.boxed}`).map(([, why]) => why);
	for (const kept of [true, false]) {
		const page = nested({ inner: { marked: { position: 'static' } } });
		const plan = planBreaks(page.ctx);
		const later = kept ? laterPaint() : undefined;
		const { marks } = writeBreaks(page.ctx, plan, page.read(plan).seen, false, later);
		if (kept) repaintCuts(page.ctx, later);
		assert.deepEqual(page.boxes.map((box) => box.hasAttribute(MARKS.boxed)), [false, false], `kept for later: ${kept}`);
		assert.deepEqual(page.boxes.map((box) => box.style.getPropertyValue(MARKS.boxProperty)), ['', '']);
		// (what is written at once is the caller's to tell; what is kept for later tells itself)
		assert.deepEqual(whys(kept ? told(page) : marks.map(({ mark, why }) => [mark, why])), ['the page\'s own styles outweigh the mark', 'a box in it gave its mark back']);
		// (at the next read the inner one is drawn by the browser, down to the foot: the outer one is as full as it gets, and stays as it is)
		const next = writeBreaks(page.ctx, plan, page.read(plan).seen, false);
		assert.deepEqual([next.marks.filter(({ mark }) => mark.includes(MARKS.boxed)), page.boxes.map((box) => box.hasAttribute(MARKS.boxed))], [[], [false, false]]);
	}
	// (a box beside the one that gives its mark back, and one inside it, keep theirs)
	const page = nested({ outer: { marked: { position: 'static' } } });
	const plan = planBreaks(page.ctx);
	writeBreaks(page.ctx, plan, page.read(plan).seen, false);
	assert.deepEqual(page.boxes.map((box) => box.hasAttribute(MARKS.boxed)), [false, true]);
});

test('the mark is proved on all boxes that are new to it in one go, after the last of them is written; where none is new, nothing is asked', () => {
	const count = 5;
	const page = pageOf(({ box, words }) => Array.from({ length: count }, (_, at) => box({ ground: TINT, marked: at % 2 ? { position: 'static' } : {} }, [on(at, 500, SHEET), on(at + 1, 0, 300)], words(on(at, 517, 700)), words(on(at + 1, 17, 283)))));
	const { ctx, boxes, win } = page;
	const plan = planBreaks(ctx);
	const seen = [];
	const unwatch = ctx.ledger.watch(() => seen.push('write'));
	const styled = win.getComputedStyle;
	win.getComputedStyle = (element, part) => {
		if (boxes.includes(element)) seen.push('read');
		return styled(element, part);
	};
	const round = (later) => {
		const found = page.read(plan).seen;
		seen.length = 0;
		writeBreaks(ctx, plan, found, false, later);
		if (later) repaintCuts(ctx, later);
		return seen.filter((what, at) => what !== seen[at - 1]);
	};
	const stands = () => boxes.map((box) => box.hasAttribute(MARKS.boxed));
	// (written, read, and those that gave the mark back written once more: one calculation of the page's styles for them all)
	const later = laterPaint();
	assert.deepEqual([round(later), stands()], [['write', 'read', 'write'], [true, false, true, false, true]]);
	assert.deepEqual(round(later), [], 'they stand');
	// (another picture for a box that has the mark: nothing about the mark is new; left for later or not)
	for (const [foot, kept] of [[720, later], [730, null]]) {
		for (const box of boxes) place(box.children[0], on(boxes.indexOf(box), 517, foot));
		assert.deepEqual([round(kept), round(kept)], [['write'], []], `down to ${foot}`);
	}
	unwatch();
	ctx.ledger.restore();
	assert.equal(pageText(page.doc), page.before);
});

test('a box that sticks is kept where it stands by the edition itself (forms/fixed.js), and is refused before it carries any mark', () => {
	const page = cut();
	page.box.setAttribute(MARKS.unfixed, 'sticky');
	assert.equal(places(page), null);
	page.box.removeAttribute(MARKS.unfixed);
	assert.deepEqual(places(page), early(700), 'the same box, once it is not');
	// (the name is written in two files: the form's own, and the marks'. And the rule that keeps the box so is the edition's)
	const form = readFileSync(new URL('../forms/fixed.js', import.meta.url), 'utf8');
	assert.deepEqual(Array.from(form.matchAll(/position === 'sticky'\) ctx\.ledger\.attr\(element, '([^']+)', position\)/g), ([, name]) => name), [MARKS.unfixed]);
	const sheet = readFileSync(new URL('../../../css/print/_page.scss', import.meta.url), 'utf8');
	assert.match(sheet, new RegExp(`\\[${MARKS.unfixed}\\][^{,]*\\{ position: static !important; \\}`));
});

test('the stylesheet: a box of the site\'s own changes its colours at once, however slowly the site has them come and go', () => {
	// (a card that answers the pointer: read the moment the mark has changed its colours it would still say the old ones, and
	// be taken for one that keeps them; and it would show its own frame and the picture for as long as the change takes)
	const sheet = readFileSync(new URL('../../../css/print/_boxes.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	const rules = Array.from(sheet.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, head, body]) => [head.trim(), body.trim()]);
	const every = rules.filter(([head]) => head === `html[data-pe] .theme-doc-markdown [${SITE.box}]:not(#pe-a)`).map(([, body]) => body).join('\n');
	assert.match(every, /(^|\s)transition: none !important;/);
});

// ---------------------------------------------------------------- read in one go

test('markedLooks: the marked boxes are all told to show their colours before the first is read, and all to hide them after the last', () => {
	const count = 4;
	const page = pageOf(({ box, words }) => Array.from({ length: count }, (_, at) => box({ ground: TINT }, [on(at, 500, SHEET), on(at + 1, 0, 300)], words(on(at, 517, 700)), words(on(at + 1, 17, 283)))));
	const { ctx, boxes, win } = page;
	const plan = planBreaks(ctx);
	writeBreaks(ctx, plan, page.read(plan).seen, false);
	assert.equal(boxes.filter((box) => box.hasAttribute(MARKS.boxed)).length, count);
	const seen = [];
	for (const box of boxes) {
		const { setAttribute, removeAttribute } = box;
		box.setAttribute = (name, value) => {
			seen.push(`set ${name}`);
			setAttribute.call(box, name, value);
		};
		box.removeAttribute = (name) => {
			seen.push(`off ${name}`);
			removeAttribute.call(box, name);
		};
	}
	const styled = win.getComputedStyle;
	win.getComputedStyle = (element, part) => {
		if (boxes.some((box) => box.hasAttribute(MARKS.boxLooked)) && boxes.includes(element) && !part) seen.push('read');
		return styled(element, part);
	};
	// (a write between two reads of a style makes the browser work the page's styles out anew: one round of writes before
	// all reads and one after them is two such, however many boxes there are; box by box it was two for each)
	const read = page.read(plan).seen;
	const runs = seen.filter((what, at) => what !== seen[at - 1]);
	assert.deepEqual(runs, [`set ${MARKS.boxLooked}`, 'read', `off ${MARKS.boxLooked}`]);
	assert.deepEqual([seen.filter((what) => what.startsWith('set')).length, seen.filter((what) => what.startsWith('off')).length], [count, count]);
	assert.deepEqual(boxes.map((box) => read.boxes.get(box).look), boxes.map(() => `1|12|${LINE}|${TINT}`), 'and each is read by its own colours');
	assert.deepEqual(writeBreaks(ctx, plan, read, false).marks, []);
	// (a read that fails leaves none of them showing them)
	win.getComputedStyle = (element, part) => {
		if (element === boxes[1] && element.hasAttribute(MARKS.boxLooked)) throw new Error('no style');
		return styled(element, part);
	};
	assert.throws(() => page.read(plan), /no style/);
	assert.deepEqual(boxes.map((box) => box.hasAttribute(MARKS.boxLooked)), boxes.map(() => false));
	// (a page without a mark is not written at all)
	win.getComputedStyle = styled;
	ctx.ledger.restore();
	seen.length = 0;
	page.read(plan);
	assert.deepEqual(seen.filter((what) => what !== 'read'), []);
});

// ---------------------------------------------------------------- a page the browser prints smaller

/** A card that a sheet cuts with blank under its last block there, and under it a listing that the next sheet cuts so. */
function cardAndListing() {
	return pageOf(({ box, words, doc }) => {
		const block = listing(doc, ['one', 'two', 'three', 'four']);
		block.querySelectorAll('div, pre, code').concat(block).forEach((one) => place(one, on(1, 500, SHEET), on(2, 0, 60)));
		block.querySelectorAll('.token-line').forEach((line, k) => place(line, k < 2 ? on(1, 508 + 15 * k, 523 + 15 * k) : on(2, 6 + 15 * (k - 2), 21 + 15 * (k - 2))));
		return [box({}, [on(0, 500, SHEET), on(1, 0, 300)], words(on(0, 517, 700)), words(on(1, 17, 283))), block];
	});
}

test('a page the browser prints smaller gets no picture of a frame, neither a listing\'s nor a box\'s, and those that stand are taken off', () => {
	const page = cardAndListing();
	const { ctx, box, doc, before } = page;
	const block = page.text.querySelector('.theme-code-block');
	const plan = planBreaks(ctx);
	const read = (shrink) => readBreaks(ctx, plan, { ...sheetsApi({ sheets: 5 }), shrink }, false);
	const made = (seen) => [Array.from(seen.frames.keys()), Array.from(seen.boxes.keys())];
	for (const shrink of [1, undefined]) assertSame(made(read(shrink)).flat(), [block, box], String(shrink));
	// (however little it is: the sum of the pieces is off by it on every sheet)
	for (const shrink of [1.0001, 1.06, 1.25]) assertSame(made(read(shrink)).flat(), [], String(shrink));
	const marks = () => [block.hasAttribute(MARKS.framed), box.hasAttribute(MARKS.boxed)];
	writeBreaks(ctx, plan, read(1), false);
	assert.deepEqual(marks(), [true, true]);
	// (something wide came in, and the page is shrunk from now on: in the round, and where the pictures are left for later)
	const { marks: off } = writeBreaks(ctx, plan, read(1.06), false);
	assert.deepEqual([marks(), off.map((mark) => mark.mark).sort()], [[false, false], [`-${MARKS.boxed}`, `-${MARKS.framed}`]]);
	assert.deepEqual([box.style.getPropertyValue(MARKS.boxProperty), box.style.getPropertyValue(MARKS.boxWidth)], ['', '']);
	writeBreaks(ctx, plan, read(1), false);
	assert.deepEqual(marks(), [true, true], 'and they are made again when it is not');
	const later = laterPaint();
	writeBreaks(ctx, plan, read(1.06), false, later);
	assert.deepEqual([marks(), later.boxes.get(box)], [[true, true], null]);
	repaintCuts(ctx, later);
	assert.deepEqual(marks(), [false, false]);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('the measure tells its readers by how much the browser makes the page smaller', () => {
	const shrinkOf = (wide) => {
		const stage = walkStage();
		stage.put(stage.box('one'), stage.box('two'));
		if (wide) stage.wide = wide;
		const layout = standing(stage.ctx);
		const { answer, shrink } = layout.measure({ read: (api) => api.shrink });
		layout.end();
		return [answer, shrink];
	};
	assert.deepEqual(shrinkOf(null), [1, 1], 'a page as wide as its sheets');
	// (Letter paper's text is 663 px wide)
	assert.deepEqual(shrinkOf(700), [700 / 663, 700 / 663], 'one with something wider in it');
});
