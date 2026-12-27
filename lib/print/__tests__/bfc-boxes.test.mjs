/**
 * bfc-boxes.test.mjs: the independent check of the box frames (../measure/breaks.js > BOX FRAMES): what the first tests of
 * them (box-frames.test.mjs) let through, and what the check found on made-up pages printed by a browser.
 *   1. One test for each wrong copy of the engine that box-frames.test.mjs did not notice.
 *   2. One test for each fault that a page made up by hand can show: what a reader should see. The engine keeps all of
 *      them now, most of them by leaving such a box alone: the browser draws its frame down to the foot then, as it always
 *      did. The guards that do so have their own tests, one by one, in box-guards.test.mjs.
 * The pages are boxPage.mjs's (a sheet is 900 px, on(sheet, top, bottom) a box's piece on one). The page most tests start
 * from is CUT: a box from 500 px down sheet 1 to its foot and 300 px down sheet 2, its last block on sheet 1 ending at 700,
 * its end 17 px below its last block.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKS, planBreaks, readBreaks, writeBreaks } from '../measure/breaks.js';
import { SITE } from '../measure/siteBoxes.js';
import { closedAt, cut, DARK, early, frameOf, HAIR, layersOf, LINE, OPEN, pageOf, places, placesOf, settled, SIDES, TINT, UNDER } from './boxPage.mjs';
import { listing, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

// ---------------------------------------------------------------- 1. what box-frames.test.mjs lets through

/** CUT with its blocks in a plain container that goes on over the foot, and `more(tools)` after its second paragraph, in that container. */
const deeper = (more = () => [], look = {}) => cut({ look, wrap: (inside, tools) => [tools.kid({}, [on(0, 517, SHEET), on(1, 0, 300 - UNDER)], ...inside.slice(0, 2), ...[more(tools)].flat(), inside[2])] });

test('one letter is a word: a container that shows it under its blocks is told by its line, and cannot be told where nobody can say that line', () => {
	assert.equal(places(cut({ more: ({ doc }) => doc.createTextNode('x') })), null);
	assert.equal(places(deeper(({ doc }) => doc.createTextNode(' x '))), null);
	assert.deepEqual(places(cut({ more: ({ doc }) => place(doc.createTextNode('x'), on(0, 712, 730)) })), early(730));
	assert.deepEqual(places(deeper(({ doc }) => place(doc.createTextNode(' x '), on(0, 712, 730)))), early(730));
});

test('what cannot be told in the box cannot be told in a container it holds either, and what can, can', () => {
	assert.deepEqual(places(deeper()), early(700));
	assert.equal(places(deeper(({ kid }) => kid({ float: 'left' }, [on(0, 712, 780)]))), null, 'a float');
	// (a child in a line of words is told by its own box, in a container as in the box)
	for (const display of ['inline', 'inline-block', 'inline-flex']) assert.deepEqual(places(deeper(({ kid }) => kid({ tag: 'span', display }, [on(0, 712, 780)]))), early(780), display);
	// (blocks of a container that are moved from their place, or keep to the sheet's head, are in the flow there too)
	for (const position of ['relative', 'sticky']) assert.deepEqual(places(deeper(({ kid }) => kid({ position }, [on(0, 712, 760)]))), early(760), position);
	for (const position of ['absolute', 'fixed']) {
		// (one that is out of the flow is no block of the container: it says nothing of where the frame ends. But a frame is
		// not closed over one that reaches lower: the box is left as it was then. The first version closed it across both)
		assert.deepEqual(places(deeper(({ kid }) => kid({ position }, [on(0, 640, 715)]), { position: 'relative' })), early(700), position);
		assert.equal(places(deeper(({ kid }) => kid({ position }, [on(0, 712, 760)]), { position: 'relative' })), null, position);
	}
});

test('a listing that goes on over the foot is known for one in a container of the box too: the box follows its frame\'s early end, or is as full as it gets', () => {
	/** `deeper` with a listing of two lines, the first down to `foot` on sheet 1, the second overleaf. */
	const page = (foot) => deeper(({ doc, view }) => {
		const block = listing(doc, ['one', 'two']);
		const whole = [on(0, 712, SHEET), on(1, 0, 10)];
		block.querySelectorAll('div, pre, code').concat(block).forEach((one) => view.css(place(one, ...whole), { display: 'block' }));
		block.querySelectorAll('.token-line').forEach((line, k) => view.css(place(line, k === 0 ? on(0, 720, foot) : on(1, 0, 10)), { display: 'block' }));
		return block;
	});
	// (160 px of blank under its first line: its own frame ends there, and the box's under it)
	assert.deepEqual(places(page(740)), early(740));
	// (5 px: no row of blank, its frame runs to the foot)
	assert.equal(places(page(895)), null);
});

test('a box of the site\'s own in a container of another one is known for one: the outer frame ends under the inner one\'s end, or neither ends early', () => {
	/** An outer box from 400 px down sheet 1, a plain container in it, in that an inner box from 500 px whose last block there ends at 700 (or runs on). */
	const boxed = (inner = {}, { runs = false, outer = {} } = {}) => pageOf(({ box, kid, words }) => box(
		{ ...OPEN, ...outer },
		[on(0, 400, SHEET), on(1, 0, 330)],
		words(on(0, 417, 488)),
		kid({}, [on(0, 500, SHEET), on(1, 0, 309)], box(inner, [on(0, 500, SHEET), on(1, 0, 309)], words(on(0, 509, 700), ...(runs ? [on(1, 9, 30)] : [])), words(on(1, 40, 300)))),
	));
	const page = boxed();
	// (9 px from the last block to the inner frame's foot, 21 from there to the outer one's)
	assert.deepEqual(page.boxes.map((one) => places(page, one)), [[[0, 300 + 9 + 21], [500, 330]], [[0, 209], [400, 309]]]);
	const none = (one, why) => assert.deepEqual(one.boxes.map((box) => places(one, box)), [null, null], why);
	none(boxed({ backgroundImage: 'linear-gradient(red, blue)' }), 'the inner one is drawn to the foot, so the outer one is');
	none(boxed({}, { runs: true }), 'and so where its words run on');
	// (the outer one a card, with a rule and a padding that it repeats on each sheet: a browser would set the inner one's
	// picture too low by both, so it has none. The first version drew it)
	none(boxed({}, { outer: { rule: 1, paddingTop: '16px', paddingBottom: '16px' } }), 'an outer one with a rule and a padding');
});

test('a browser\'s heights are no whole px: the frame of each piece stands where the sum of the unrounded ones is', () => {
	/** A box over four sheets, each piece `odd` px longer than a whole number; its last block on the first ends at 600. */
	const odd = 0.4;
	const page = pageOf(({ box, words }) => box(
		{},
		[on(0, 500, SHEET + odd), on(1, 0, SHEET + odd), on(2, 0, SHEET + odd), on(3, 0, 200 + odd)],
		words(on(0, 517, 600.25)), words(on(1, 17, SHEET - 17)), words(on(2, 17, SHEET - 17)), words(on(3, 17, 183 + odd)),
	));
	assert.deepEqual(places(page), [[0, 117.25], [400.4, 900.4], [1300.8, 900.4], [2201.2, 200.4]]);
});

test('every box of the site\'s own is asked, whatever its mark says of it: a shadow for a frame, a floor, or nothing', () => {
	for (const said of ['', 'shadow', 'floor', 'shadow floor']) {
		const page = cut();
		page.box.setAttribute(SITE.box, said);
		assert.deepEqual(places(page), early(700), `"${said}"`);
	}
});

test('the look: rules that differ by half a px are not one rule, and colours that differ in their share alone are not one colour', () => {
	for (const side of SIDES) {
		assert.equal(frameOf(cut({ look: { [`border${side}Width`]: '1.4px' } })), null, side);
		assert.equal(frameOf(cut({ look: { line: 'rgba(10, 20, 30, 0.5)', [`border${side}Color`]: 'rgba(10, 20, 30, 0.9)' } })), null, side);
	}
	assert.equal(frameOf(cut({ look: { line: 'rgba(10, 20, 30, 0.5)' } })).look, '1|12|rgba(10, 20, 30, 0.5)|none');
});

test('a box that has its picture gives it up when it comes to clip or to have a ground that is a picture, as one without would get none', () => {
	for (const more of [{ overflowX: 'hidden' }, { overflowY: 'clip' }, { backgroundImage: 'linear-gradient(red, blue)' }]) {
		const page = cut();
		const plan = planBreaks(page.ctx);
		writeBreaks(page.ctx, plan, page.read(plan).seen, false);
		assert.equal(page.box.getAttribute(MARKS.boxed), HAIR);
		page.paint(page.box, more);
		writeBreaks(page.ctx, plan, page.read(plan).seen, false);
		assert.equal(page.box.hasAttribute(MARKS.boxed), false, JSON.stringify(more));
	}
});

test('the whole settle: a layout kept for the preview is told of the box before its style is written under it; a tone that gives the box more than other colours is found out afresh, not made again from the notes', () => {
	// (one test for both: the helper teaches the fake DOM's one kind of element, and can do so once in a file)
	const stay = settled();
	const told = [];
	const shown = stay({}, {}, told);
	assert.deepEqual([shown.mark, shown.drawn.length], [HAIR, 2]);
	assert.deepEqual(told, [{ boxes: 1, before: null }], 'one box, named while it does not carry its mark yet');
	stay();
	const again = stay({ tone: 'dark' });
	assert.deepEqual([again.again, again.told.made], [true, true], 'other colours alone are made again');
	// (a rule of another width: another picture, not the one that stands in another colour)
	stay();
	const dark = stay({ tone: 'dark' }, { rule: 1.5 });
	assert.deepEqual([dark.again, dark.told.made, dark.mark], [undefined, false, `1.5|12|${DARK.line}|none`]);
	// (corners of another size move nothing: made again, and drawn as they are now)
	stay();
	assert.equal(stay({ tone: 'dark' }, { radius: '4px' }).mark, `1|4|${DARK.line}|none`);
});

// ---------------------------------------------------------------- 2. what the check found

test('a box whose place is taken back (a card that sticks: data-pe-unfix) is left as it was: the mark cannot place it', () => {
	// (as forms/fixed.js leaves a card with style="position: sticky": static on paper for good, by a rule stronger than the
	// mark's position: relative. The picture would be laid round the head of the whole page, and the box lose its frame)
	const page = cut();
	page.box.setAttribute('data-pe-unfix', 'sticky');
	assert.equal(places(page), null);
});

test('a container that draws a rule or a ground of its own and goes on over the foot is not crossed by the frame of the box it stands in', () => {
	const held = {
		'an admonition: a tint and a bar': { borderLeftWidth: '5px', borderLeftStyle: 'solid', borderLeftColor: 'rgb(0, 90, 200)', backgroundColor: TINT },
		'a tint alone': { backgroundColor: TINT },
		'a line down its left side': { borderLeftWidth: '1px', borderLeftStyle: 'solid', borderLeftColor: LINE },
	};
	const within = (look) => cut({ wrap: (inside, { kid }) => [kid(look, [on(0, 517, SHEET), on(1, 0, 283)], ...inside)] });
	const crossed = Object.entries(held).filter(([, look]) => closedAt(within(look)) < SHEET);
	assert.deepEqual(crossed.map(([what]) => what), []);
	assert.deepEqual(places(within({})), early(700), '(one that draws nothing is no reason)');
});

test('blocks that stand in columns side by side are not crossed: the last of them in the page\'s order need not reach lowest', () => {
	const low = 820;
	// (two columns: the first one's last block ends at 820 on the sheet, the second one's at 700)
	const pages = {
		'the box itself': cut({ look: { columnCount: '2', columnWidth: 'auto' }, wrap: ([first, ...rest], { words }) => [first, words(on(0, 612, low)), ...rest] }),
		'a container in it': cut({ wrap: ([first, ...rest], { kid, words }) => [kid({ columnCount: '2', columnWidth: 'auto' }, [on(0, 517, SHEET), on(1, 0, 283)], first, words(on(0, 612, low)), ...rest)] }),
	};
	assert.deepEqual(Object.entries(pages).filter(([, page]) => closedAt(page) < low).map(([what]) => what), []);
});

test('a block that hangs out of the box to the left is on the sheet it stands on', () => {
	// (the picture on sheet 2 hangs out 60 px to the left; the engine's own colOfX takes what lies up to 48 px left of a column for that column)
	const api = { ...sheetsApi({ sheets: 5 }), colOfX: (x) => Math.floor((x + 48) / 1000) };
	const page = pageOf(({ box, words, kid }) => box({}, [on(0, 500, SHEET), on(1, 0, 300)], words(on(0, 517, 600)), words(on(0, 612, 700)), kid({ tag: 'figure' }, [on(1, 17, 200, { left: -60, width: 660 })]), words(on(1, 212, 283))));
	const plan = planBreaks(page.ctx);
	const frame = readBreaks(page.ctx, plan, api, false).boxes.get(page.box);
	assert.deepEqual(frame && placesOf(frame.paint), early(700), 'the first sheet\'s frame ends under its two paragraphs, not where the picture stands on the next sheet');
});

test('a box that is zoomed, or stands in one that is, is left as it was: its picture would be drawn zoomed once more', () => {
	const page = cut({ look: { zoom: '1.5' } });
	page.box.currentCSSZoom = 1.5;
	assert.equal(places(page), null);
});

test('the look: a box the browser clips at its padding, or whose picture the site paints out, is left as it was', () => {
	const looks = { 'contain: paint': { contain: 'paint' }, 'contain: content': { contain: 'content' }, 'content-visibility: auto': { contentVisibility: 'auto' } };
	assert.deepEqual(Object.entries(looks).filter(([, look]) => frameOf(cut({ look })) !== null).map(([what]) => what), []);
	// (what a site says of a box's ::after without giving it a content, opacity 0 until the pointer is on it, is undone by the
	// picture's own rule: box-frames.test.mjs, the stylesheet)
});

test('the look: a ground that does not reach under the rule is not one the picture can draw: the box is left as it was', () => {
	// (the picture's ground reaches out to the box's edge, under the rule. With these it is smaller than that)
	for (const clip of ['padding-box', 'content-box']) assert.equal(frameOf(cut({ look: { rule: 6, line: 'rgba(0, 0, 0, 0.4)', ground: TINT, backgroundClip: clip } })), null, clip);
	// (the same rule, seen through, over a ground that does reach under it: the ground is drawn under all of the rule)
	const page = cut({ look: { rule: 6, line: 'rgba(0, 0, 0, 0.4)', ground: TINT } });
	const [{ fill, rule }] = layersOf(page.read().seen.boxes.get(page.box).paint);
	assert.deepEqual([fill, rule.colour, rule.width, rule.x], [{ rx: 12, ry: 12, colour: TINT }, 'rgba(0, 0, 0, 0.4)', 6, 3]);
});

test('the look: a box that holds something set behind it, or placed by a pseudo-element against a box outside, is left as it was', () => {
	const behind = cut({ look: { position: 'relative', zIndex: '0', ground: TINT }, more: ({ kid }) => kid({ position: 'relative', zIndex: '-1' }, [on(0, 612, 690)]) });
	assert.equal(places(behind), null, 'a child with z-index: -1 in a box that is a level of its own');
	const pseudo = cut({ more: ({ words, part }) => part(words(on(0, 612, 690)), '::before', { content: '""', position: 'absolute' }) });
	assert.equal(places(pseudo), null, 'a child\'s ::before, placed against a box outside: the mark would place it against this one');
});

test('boxPaint: corners stay round where a piece is shorter than two of them', () => {
	const page = cut({ foot: 530, look: { radius: '60px', ground: TINT }, wrap: ([first, , last]) => [place(first, on(0, 517, 530)), last] });
	const [short, whole] = layersOf(page.read().seen.boxes.get(page.box).paint);
	assert.equal(short.height, 30 + UNDER, 'a piece shorter than two corners of 60 px');
	assert.deepEqual([short.fill.rx, short.fill.ry, short.rule.rx, short.rule.ry], [23.5, 23.5, 23, 23], 'half its height (47 px)');
	assert.deepEqual([whole.fill.rx, whole.fill.ry], [60, 60]);
});
