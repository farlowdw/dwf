/**
 * listing-frames.test.mjs: a listing a sheet cuts with rows of blank under its last line there ends its
 * frame under that line (measure/breaks.js > frameEnds, framePaint, writeBreaks, repaintCuts; the rules of
 * css/print/_code.scss for the mark). A box a sheet cuts is drawn to the sheet's foot: where the lines that
 * stay together had moved on whole, the frame ran on beside blank paper, empty, for up to five rows. The page
 * is laid out by hand (t6-sheets.mjs); what the browser makes of the picture is for a real sheet.
 * And a listing whose code fits a sheet where the rule under it does not: the browser sends the frame's foot to
 * the next sheet alone, and the frame is closed on the sheet that shows the last line (`over`).
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { framePaint, laterPaint, MARKS, paintedBoxes, planBreaks, readBreaks, repaintCuts, RULE_SEAM, writeBreaks } from '../measure/breaks.js';
import { assertSame, pageText } from './fakeDom.mjs';
import { laidView, linesOf, listing, on, place, ROW, SHEET, sheetsApi } from './t6-sheets.mjs';

const STYLES = new URL('../../../css/print/', import.meta.url);
const style = (name) => readFileSync(new URL(name, STYLES), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** A frame's picture as numbers: the stretches its left rule, its right rule and its fill are painted over, each [from, to]. */
function stretchesOf(paint) {
	const out = { left: [], right: [], fill: [] };
	for (const layer of paint.split(/, (?=linear-gradient)/)) {
		const parts = /^linear-gradient\((.+)\) (0|100%) (-?[\d.]+)px \/ (\S+) (-?[\d.]+)px no-repeat border-box$/.exec(layer);
		assert.ok(parts, `one solid layer: ${layer}`);
		const [, colours, x, from, width, length] = parts;
		const colour = colours.slice(0, (colours.length - 2) / 2);
		assert.equal(colours, `${colour}, ${colour}`, 'from one colour to the same one: no stop in between');
		const span = [Number(from), Number(from) + Number(length)];
		assert.ok(span[1] > span[0], `a layer with a height: ${layer}`);
		if (width === '100%') {
			assert.equal(colour, 'var(--pe-frame-ground)');
			assert.equal(x, '0');
			out.fill.push(span);
		} else {
			assert.equal(colour, 'var(--pe-frame-line)');
			assert.equal(width, 'var(--pe-frame-w)');
			out[x === '0' ? 'left' : 'right'].push(span);
		}
	}
	assert.deepEqual(out.left, out.fill, 'the left rule stands beside the fill, stretch for stretch');
	assert.deepEqual(out.right, out.fill, 'and so does the right one');
	return out.fill;
}

test('framePaint: the frame ends under the last line of a sheet where a row or more would stand empty, and starts again past the edge', () => {
	// from 100 px down sheet 1 to its foot (879), the last line there ending at 780; then 500 px on sheet 2
	const pieces = [{ top: 100, height: 779, foot: 780 }, { top: 0, height: 500, foot: 500 }];
	const paint = framePaint(pieces, { under: 9, row: 20 });
	assert.deepEqual(stretchesOf(paint), [[0, 689], [779 + RULE_SEAM, 1279]], '9 px under the last line, as under the listing\'s own last line');
	// the rules are layers before the fill: a later layer lies under an earlier one
	assert.ok(paint.indexOf('var(--pe-frame-ground)') > paint.lastIndexOf('var(--pe-frame-line)'));
	// no colour is written: the picture stands under another tone as it is
	assert.equal(/rgb|#[0-9a-f]{3}/i.test(paint), false);
});

test('framePaint: less than a row of blank, a listing on one sheet, or a row nobody knows: no picture, the frame runs to the foot as before', () => {
	const under = 9;
	const cutAt = (blank) => framePaint([{ top: 0, height: 879, foot: 879 - under - blank }, { top: 0, height: 200, foot: 200 }], { under, row: 20 });
	assert.equal(cutAt(0), null);
	assert.equal(cutAt(12), null, 'what a cut at the sheet\'s foot leaves is under a row');
	assert.equal(cutAt(19), null);
	assert.deepEqual(stretchesOf(cutAt(20)), [[0, 859], [879 + RULE_SEAM, 1079]], 'a row: a line moved on');
	assert.deepEqual(stretchesOf(cutAt(100)), [[0, 779], [879 + RULE_SEAM, 1079]]);
	assert.equal(framePaint([{ top: 0, height: 300, foot: 100 }], { under, row: 20 }), null, 'a listing on one sheet is never cut');
	assert.equal(framePaint([{ top: 0, height: 879, foot: 500 }, { top: 0, height: 200, foot: 200 }], { under }), null);
	assert.equal(framePaint([{ top: 0, height: 879, foot: 500 }, { top: 0, height: 200, foot: 200 }], { under, row: Infinity }), null);
});

test('framePaint: a sheet that shows nothing of the listing gets no paint, and every layer has a height', () => {
	const pieces = [{ top: 600, height: 300, foot: 750 }, { top: 0, height: 900, foot: 0 }, { top: 0, height: 120, foot: 120 }];
	assert.deepEqual(stretchesOf(framePaint(pieces, { under: 10, row: 20 })), [[0, 160], [1200 + RULE_SEAM, 1320]]);
	// nothing on the first sheet either: the picture starts on the second
	const late = [{ top: 880, height: 20, foot: 880 }, { top: 0, height: 900, foot: 700 }, { top: 0, height: 120, foot: 120 }];
	assert.deepEqual(stretchesOf(framePaint(late, { under: 10, row: 20 })), [[20 + RULE_SEAM, 730], [920 + RULE_SEAM, 1040]]);
});

test('framePaint: pieces of fractional height: a stretch never starts within RULE_SEAM of a sheet\'s edge', () => {
	const pieces = [{ top: 100.4, height: 778.6, foot: 600.2 }, { top: 0, height: 879.3, foot: 700 }, { top: 0, height: 300, foot: 300 }];
	const stretches = stretchesOf(framePaint(pieces, { under: 8.5, row: 15.5 }));
	assert.equal(stretches.length, 3);
	let edge = 0;
	stretches.slice(1).forEach(([from], k) => {
		edge += pieces[k].height;
		assert.ok(from - edge >= RULE_SEAM, `the stretch from ${from} starts ${from - edge} px past the edge at ${edge}`);
		assert.ok(from - edge < RULE_SEAM + 1);
	});
	for (const [from, to] of stretches) assert.ok(Number.isInteger(from) && Number.isInteger(to), 'whole pixels, as Chrome snaps a rule');
});

// ---------------------------------------------------------------- the foot alone on the next sheet

/**
 * A picture that closes its frame (framePaint, `over`) as numbers: { stretches, close }, `close` the y its rule
 * across ends at. The rule is one layer, of the side rules' colour and as thick as they are, over the fill.
 */
function closedOf(paint) {
	const layers = paint.split(/, (?=linear-gradient)/);
	const across = layers.filter((layer) => layer.includes(' / 100% var(--pe-frame-w) '));
	assert.equal(across.length, 1, 'one rule across');
	const parts = /^linear-gradient\(var\(--pe-frame-line\), var\(--pe-frame-line\)\) 0 calc\((-?[\d.]+)px - var\(--pe-frame-w\)\) \/ 100% var\(--pe-frame-w\) no-repeat border-box$/.exec(across[0]);
	assert.ok(parts, `the rule across: ${across[0]}`);
	const at = layers.indexOf(across[0]);
	assert.ok(layers.slice(0, at).every((layer) => !layer.includes('var(--pe-frame-ground)')), 'the rules lie over the fill: no fill before the rule across');
	assert.ok(layers.slice(at + 1).every((layer) => layer.includes('var(--pe-frame-ground)')), 'and nothing but fill after it');
	return { stretches: stretchesOf(layers.filter((layer) => layer !== across[0]).join(', ')), close: Number(parts[1]) };
}

test('framePaint: the foot alone on the next sheet: the frame ends inside the piece that shows the last line, closed by a rule across, and the piece after it gets no paint', () => {
	// (as read from a real sheet: every line on one piece of 227.6875 px that ends at the sheet's foot, 5 px of padding under the last line, and 6.328125 px of foot on the next sheet)
	const pieces = [{ top: 680.3125, height: 227.6875, foot: 908 }, { top: 0, height: 6.328125, foot: 0 }];
	const { stretches, close } = closedOf(framePaint(pieces, { under: 5.140625, row: 12, over: 1 }));
	assert.deepEqual(stretches, [[0, 227]], 'never a px past the piece: 227.6875 is cut down, not rounded up onto the next sheet');
	assert.equal(close, 227, 'the rule across ends where the side rules do');
	// (told nothing of the foot, such a listing has no picture: there is no row of blank on any sheet)
	assert.equal(framePaint(pieces, { under: 5.140625, row: 12 }), null);
	assert.equal(framePaint(pieces, { under: 5.140625, row: 12, over: 0 }), null);
	// a listing over two sheets with its foot on a third: the first sheet ends early as ever, the second is closed
	const long = [{ top: 300, height: 600, foot: 810 }, { top: 0, height: 900.5, foot: 895 }, { top: 0, height: 6.25, foot: 0 }];
	const two = closedOf(framePaint(long, { under: 5, row: 20, over: 1 }));
	assert.deepEqual(two.stretches, [[0, 515], [600 + RULE_SEAM, 1500]]);
	assert.equal(two.close, 1500);
	// whole pixels: no stretch ends at 1500.5 or 1501
	assert.deepEqual(closedOf(framePaint([{ top: 0, height: 899.99, foot: 890 }, { top: 0, height: 6, foot: 0 }], { under: 5, row: 20, over: 1 })).stretches, [[0, 899]]);
	// two pieces that show no line (the foot on one sheet, the listing's end on the next): neither is painted
	const three = closedOf(framePaint([{ top: 0, height: 500, foot: 490 }, { top: 0, height: 4, foot: 0 }, { top: 0, height: 3, foot: 0 }], { under: 5, row: 20, over: 2 }));
	assert.deepEqual([three.stretches, three.close], [[[0, 500]], 500]);
	// a row nobody knows: the frame is closed all the same, it asks for no row
	assert.deepEqual(closedOf(framePaint(pieces, { under: 5, over: 1 })).stretches, [[0, 227]]);
	// (a frame that is not closed ends with its listing, rounded up as ever: the box cuts what is past it)
	assert.deepEqual(stretchesOf(framePaint([{ top: 0, height: 899.5, foot: 500 }, { top: 0, height: 100.25, foot: 100.25 }], { under: 5, row: 20 })), [[0, 505], [900 + RULE_SEAM, 1000]]);
	// (`over` can never take every piece: a listing shows its last line somewhere)
	assert.equal(framePaint([{ top: 0, height: 300, foot: 100 }], { under: 5, row: 20, over: 1 }), null);
});

// ---------------------------------------------------------------- read from a page, written through the ledger

/** How far the frame's foot stands under the last line of the listings laid out here. */
const UNDER = 10;

/**
 * A page with one listing over three sheets: `first` lines on the first sheet from 300 px down it, `second` on
 * the second from its top, `third` on the third; its box runs to the foot of every sheet but the last, as a cut
 * box does, and ends UNDER px under its last line.
 */
function cutListing({ first = 25, second = 44, third = 5 } = {}) {
	const view = laidView();
	view.text.textContent = '';
	const block = listing(view.doc, Array.from({ length: first + second + third }, (_, i) => `line ${i + 1}`));
	view.text.appendChild(block);
	const lay = ({ first: a = first, second: b = second, third: c = third } = {}) => {
		const lines = linesOf(block);
		assert.equal(a + b + c, lines.length);
		lines.forEach((line, i) => {
			const r = i < a ? on(0, 310 + i * ROW, 310 + (i + 1) * ROW) : i < a + b ? on(1, UNDER + (i - a) * ROW, UNDER + (i - a + 1) * ROW) : on(2, UNDER + (i - a - b) * ROW, UNDER + (i - a - b + 1) * ROW);
			place(line, r);
		});
		const boxes = [on(0, 300, SHEET), on(1, 0, SHEET), on(2, 0, UNDER + c * ROW + UNDER)];
		for (let box = lines[0].parentElement; box; box = box === block ? null : box.parentElement) place(box, ...boxes);
	};
	lay();
	const ctx = view.contextFor({ paper: 'letter', holes: 'off', toc: 'off' });
	return { ...view, ctx, block, lay, before: pageText(view.doc) };
}

const read = (ctx, plan = planBreaks(ctx)) => ({ plan, seen: readBreaks(ctx, plan, sheetsApi(), false) });

test('a listing whose lines end early on a sheet is read with the stretches of its frame; one cut at the foot is not', () => {
	// 25 lines end 810 px down the first sheet (90 px of blank), 44 fill the second to 890 (10 px), 5 stand on the third
	const { ctx, block, lay } = cutListing();
	const { seen } = read(ctx);
	assert.deepEqual([seen.frames.size, seen.frames.has(block)], [1, true]);
	assert.deepEqual(stretchesOf(seen.frames.get(block)), [[0, 810 + UNDER - 300], [600 + RULE_SEAM, 600 + 900 + 2 * UNDER + 5 * ROW]]);
	// every sheet filled to within a row: no picture at all
	lay({ first: 29, second: 44, third: 1 });
	assert.equal(read(ctx).seen.frames.size, 0);
	// the second sheet ends early as well: three stretches
	lay({ first: 25, second: 40, third: 9 });
	assert.deepEqual(stretchesOf(read(ctx).seen.frames.get(block)), [[0, 520], [602, 600 + UNDER + 40 * ROW + UNDER], [1502, 1500 + 2 * UNDER + 9 * ROW]]);
});

test('lines that are taken out have no box and are stepped over; a line that runs on to the next sheet fills its sheet', () => {
	const { ctx, block, lay } = cutListing();
	const lines = linesOf(block);
	// (blank lines that became space above the next line: fit/code.js)
	for (const i of [0, 12, 13, 24, 36, 37, 46, 60]) place(lines[i]);
	// the last line with a box on the first sheet is now the 24th, ending 790 px down
	assert.deepEqual(stretchesOf(read(ctx).seen.frames.get(block)), [[0, 790 + UNDER - 300], [602, 1620]]);
	// a line of three rows, two on the first sheet and one on the second
	lay({ first: 25, second: 44, third: 5 });
	place(lines[24], on(0, 790, 830), on(1, UNDER, UNDER + ROW));
	assert.equal(read(ctx).seen.frames.size, 0, 'the sheet is full: the frame runs to its foot');
	// a listing with no line that has a box is left alone
	for (const line of lines) place(line);
	assert.equal(read(ctx).seen.frames.size, 0);
});

test('the picture and the mark are left for later whole, written once, and taken off when the blank is gone; the page comes back to the letter', () => {
	const { ctx, block, lay, doc, before } = cutListing();
	const plan = planBreaks(ctx);
	const later = laterPaint();
	let told = 0;
	const unwatch = ctx.ledger.watch(() => {
		told += 1;
	});
	const round = () => writeBreaks(ctx, plan, readBreaks(ctx, plan, sheetsApi(), false), false, later);
	const first = round();
	assert.equal(first.changed, 0, 'paint moves nothing');
	assert.equal(told, 0, 'nothing is written in the round: the layout that stands stays');
	assert.equal(block.hasAttribute(MARKS.framed), false);
	assert.deepEqual(paintedBoxes(later), [block], 'the layout kept for the preview is told whose style is written');
	repaintCuts(ctx, later);
	assert.equal(block.getAttribute(MARKS.framed), '');
	assert.deepEqual(stretchesOf(block.style.getPropertyValue(MARKS.frameProperty)), [[0, 520], [602, 1620]]);
	assert.equal(later.frames.size, 0);
	const steps = ctx.log.read().steps.filter((step) => step.name === 'break-marks');
	assert.deepEqual(steps[steps.length - 1].data.marks.map((mark) => mark.mark), [MARKS.framed]);
	// the same page read again: nothing is due (a count made again from its notes must find it so)
	told = 0;
	round();
	assert.equal(later.frames.size, 0);
	repaintCuts(ctx, later);
	assert.equal(told, 0);
	// the lines move: another picture is due, and written over the first
	lay({ first: 20, second: 44, third: 10 });
	round();
	assert.equal(later.frames.size, 1);
	assert.deepEqual(stretchesOf(block.style.getPropertyValue(MARKS.frameProperty)), [[0, 520], [602, 1620]], 'not yet');
	repaintCuts(ctx, later);
	assert.deepEqual(stretchesOf(block.style.getPropertyValue(MARKS.frameProperty)), [[0, 420], [602, 1720]]);
	// the blank is gone: mark and picture go
	lay({ first: 29, second: 44, third: 1 });
	round();
	assert.deepEqual(Array.from(later.frames), [[block, null]]);
	repaintCuts(ctx, later);
	assert.equal(block.hasAttribute(MARKS.framed), false);
	assert.equal(block.style.getPropertyValue(MARKS.frameProperty), '');
	// a picture that was due and is no longer wanted before it was written is forgotten
	lay();
	round();
	lay({ first: 29, second: 44, third: 1 });
	round();
	assert.equal(later.frames.size, 0);
	unwatch();
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('without `later` the frame is written in the round and told with its reason, and taken off the same way', () => {
	const { ctx, block, lay, doc, before } = cutListing();
	const plan = planBreaks(ctx);
	const round = () => writeBreaks(ctx, plan, readBreaks(ctx, plan, sheetsApi(), false), false);
	const first = round();
	assert.equal(block.getAttribute(MARKS.framed), '');
	assert.deepEqual(first.marks.map((mark) => mark.mark), [MARKS.framed]);
	assert.equal(first.changed, 0);
	assert.deepEqual(round().marks, [], 'it stands');
	lay({ first: 29, second: 44, third: 1 });
	assert.deepEqual(round().marks.map((mark) => mark.mark), [`-${MARKS.framed}`]);
	assert.equal(block.hasAttribute(MARKS.framed), false);
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('the foot alone: a listing whose last piece shows none of its lines is read with a picture that closes its frame, and marked so', () => {
	// 29 lines to 890 px down the first sheet, 44 to 890 on the second, and 20 px of the listing with no line on the third
	const { ctx, block, lay, doc, before } = cutListing({ first: 29, second: 44, third: 0 });
	const { seen } = read(ctx);
	assert.deepEqual([seen.frames.size, seen.frames.has(block)], [1, true], 'no sheet leaves a row of blank, and it has a picture all the same');
	assert.deepEqual(closedOf(seen.frames.get(block)), { stretches: [[0, 1500]], close: 1500 });
	assert.deepEqual(Array.from(seen.frames.stops.get(block)), [], 'its frame ends early on no sheet: a box around it is told nothing');
	// the first sheet ends early too (25 lines to 810): its stretch ends under its last line, open, and the box around is told where
	{
		const other = cutListing({ first: 25, second: 44, third: 0 });
		const early = read(other.ctx).seen;
		assert.deepEqual(closedOf(early.frames.get(other.block)), { stretches: [[0, 810 + UNDER - 300], [600 + RULE_SEAM, 1500]], close: 1500 });
		assert.deepEqual(Array.from(early.frames.stops.get(other.block)), [[0, 810 + UNDER]], 'and nothing is said of the sheet that shows no line');
	}

	// written: the picture, and the mark with the value the stylesheet reads
	const plan = planBreaks(ctx);
	const later = laterPaint();
	const round = () => writeBreaks(ctx, plan, readBreaks(ctx, plan, sheetsApi(), false), false, later);
	assert.equal(round().changed, 0, 'paint moves nothing');
	repaintCuts(ctx, later);
	assert.equal(block.getAttribute(MARKS.framed), 'over');
	assert.deepEqual(closedOf(block.style.getPropertyValue(MARKS.frameProperty)).close, 1500);
	const steps = ctx.log.read().steps.filter((step) => step.name === 'break-marks');
	assert.deepEqual(steps[steps.length - 1].data.marks.map((mark) => [mark.mark, mark.why]), [[MARKS.framed, 'the foot of its frame went over a sheet\'s edge alone']]);
	// read again as it stands: nothing is due
	let told = 0;
	const unwatch = ctx.ledger.watch(() => {
		told += 1;
	});
	round();
	assert.equal(later.frames.size, 0);
	repaintCuts(ctx, later);
	assert.equal(told, 0);
	// the listing's end comes back under lines of its own: the picture is an open one again and the mark says so
	const noted = () => ctx.log.read().steps.filter((step) => step.name === 'break-marks').length;
	const stood = noted();
	lay({ first: 25, second: 43, third: 5 });
	round();
	repaintCuts(ctx, later);
	assert.equal(block.getAttribute(MARKS.framed), '', 'the foot\'s own box draws again');
	assert.deepEqual(stretchesOf(block.style.getPropertyValue(MARKS.frameProperty)), [[0, 520], [602, 600 + UNDER + 43 * ROW + UNDER], [1502, 1500 + 2 * UNDER + 5 * ROW]]);
	assert.equal(noted(), stood, 'the mark stood already and stands: only its value changed, and no mark is told');
	// and over once more; then the listing on one sheet, where it has no picture at all
	lay({ first: 29, second: 44, third: 0 });
	round();
	repaintCuts(ctx, later);
	assert.equal(block.getAttribute(MARKS.framed), 'over');
	linesOf(block).forEach((line, i) => place(line, on(1, UNDER + i * 10, UNDER + (i + 1) * 10)));
	for (let box = linesOf(block)[0].parentElement; box; box = box === block ? null : box.parentElement) place(box, on(1, 0, 2 * UNDER + 730));
	round();
	assert.deepEqual([later.frames.size, later.frames.get(block)], [1, null]);
	repaintCuts(ctx, later);
	assert.equal(block.hasAttribute(MARKS.framed), false);
	assert.equal(block.style.getPropertyValue(MARKS.frameProperty), '');
	unwatch();
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('the foot alone, written in the round: told with its own reason, and the value follows the picture both ways', () => {
	const { ctx, block, lay, doc, before } = cutListing({ first: 29, second: 44, third: 0 });
	const plan = planBreaks(ctx);
	const round = () => writeBreaks(ctx, plan, readBreaks(ctx, plan, sheetsApi(), false), false);
	const first = round();
	assert.equal(block.getAttribute(MARKS.framed), 'over');
	assert.deepEqual(first.marks.map((mark) => [mark.mark, mark.why]), [[MARKS.framed, 'the foot of its frame went over a sheet\'s edge alone']]);
	assert.deepEqual(round().marks, [], 'it stands');
	// (a listing that carried the open picture and now needs the closed one: the value is written with the picture)
	lay({ first: 25, second: 43, third: 5 });
	round();
	assert.equal(block.getAttribute(MARKS.framed), '');
	lay({ first: 29, second: 44, third: 0 });
	round();
	assert.equal(block.getAttribute(MARKS.framed), 'over');
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('laterPaint: one settle\'s deferred paint is copied whole for a run that may be taken back', () => {
	const run = laterPaint();
	const [a, b, c] = [{}, {}, {}];
	run.set(a, 'rule');
	run.edges.set(b, 'head');
	run.frames.set(c, 'frame');
	const copy = laterPaint(run);
	copy.delete(a);
	copy.edges.clear();
	copy.frames.set(c, null);
	assert.deepEqual([run.size, run.edges.get(b), run.frames.get(c)], [1, 'head', 'frame'], 'the run it was copied from still stands');
	assert.deepEqual(paintedBoxes(run), [a, c]);
});

// ---------------------------------------------------------------- the stylesheet

/** Every rule of a stylesheet's text: { selectors, body }. */
function rulesOf(css) {
	return Array.from(css.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, head, body]) => ({ selectors: head.trim().split(/,\s*(?![^()]*\))/).map((one) => one.trim()), body }));
}

test('the stylesheet: a marked listing shows no frame of its own but its picture, and its head and foot rules are two boxes over it', () => {
	const css = style('_code.scss');
	const rules = rulesOf(css);
	const bodyOf = (selector) => rules.filter((rule) => rule.selectors.includes(selector)).map((rule) => rule.body).join('\n');
	const base = bodyOf('html[data-pe] .theme-code-block');
	for (const name of ['--pe-frame-line', '--pe-frame-ground', '--pe-frame-w', '--pe-frame-r']) assert.match(base, new RegExp(`${name}:`), `the frame rule gives ${name}`);
	assert.match(base, /background: var\(--pe-frame-ground\) !important/);
	assert.match(base, /border: var\(--pe-frame-w\) solid var\(--pe-frame-line\) !important/);
	assert.match(base, /border-radius: var\(--pe-frame-r\) !important/);
	// the mark: stronger than any rule that could give a listing a border colour of its own
	const marked = bodyOf(`html[data-pe] .theme-code-block[${MARKS.framed}]:not(#pe-a)`);
	assert.match(marked, /border-color: transparent !important/);
	assert.match(marked, new RegExp(`background: var\\(${MARKS.frameProperty}\\) !important`));
	assert.match(marked, /z-index: 0/, 'the listing is the ground its two boxes stand on: they lie over its picture and under its lines');
	const caps = bodyOf(`html[data-pe] .theme-code-block[${MARKS.framed}] > div:first-child::before`);
	assert.match(caps, /z-index: -1/);
	assert.match(caps, /border: var\(--pe-frame-w\) solid var\(--pe-frame-line\)/);
	assert.match(caps, /border-bottom: 0/);
	assert.match(caps, /position: absolute/, 'the head rule is placed from the listing\'s first part');
	assert.match(caps, /top: calc\(-1 \* var\(--pe-frame-w\)\)/);
	assert.match(caps, /left: calc\(-1 \* var\(--pe-frame-w\)\)[^]*right: calc\(-1 \* var\(--pe-frame-w\)\)/);
	// the foot rule is a block of the text's flow, never placed absolutely: in a box a sheet cuts that stands in
	// a box which repeats its rule and padding at the cut (a card), what is placed absolutely from the foot
	// stands that rule and padding too high, through the last line of code
	// THE FOOT'S BLOCK STANDS IN EVERY LISTING, and is drawn in a marked one. The mark is written when the engine has
	// read all it reads, so it may change paint alone; a block that must stay with the code over it moves the page
	// (with it the browser kept a listing's last rows on a sheet, without it they went over). So where the block
	// stands, how tall it is and what it must stay with are said for a listing, marked or not.
	const block = bodyOf('html[data-pe] .theme-code-block > div:last-child::after');
	assert.match(block, /content: ''/);
	assert.doesNotMatch(block, /position: absolute/, 'the foot rule is not placed absolutely');
	assert.doesNotMatch(block, /(?:^|[;\s])bottom\s*:/, 'nor from the foot');
	assert.match(block, /display: block/);
	assert.match(block, /position: relative/);
	assert.match(block, /top: var\(--pe-frame-w\)/, 'set down onto the frame\'s line without a change to the layout');
	assert.match(block, /box-sizing: border-box/);
	assert.match(block, /height: calc\(var\(--pe-frame-r\) \+ 1pt\)/);
	assert.match(block, /margin: calc\(-1 \* \(var\(--pe-frame-r\) \+ 1pt\)\) calc\(-1 \* var\(--pe-frame-w\)\) 0;/, 'drawn back by its own height, so the listing is no taller, and out to the frame\'s sides');
	assert.match(block, /break-before: avoid/, 'never alone on the next sheet');
	assert.match(block, /break-inside: avoid/);
	assert.doesNotMatch(block, /(?:^|[;\s])(border(?:-[a-z]+)*|background(?:-[a-z]+)*|outline(?:-[a-z]+)*|box-shadow|z-index)\s*:/, 'an unmarked listing\'s block draws nothing');
	// (what the mark adds to it: paint, and nothing that could move a line)
	const foot = bodyOf(`html[data-pe] .theme-code-block[${MARKS.framed}] > div:last-child::after`);
	assert.match(foot, /z-index: -1/);
	assert.match(foot, /border: var\(--pe-frame-w\) solid var\(--pe-frame-line\)/);
	assert.match(foot, /border-top: 0/);
	assert.match(foot, /box-sizing: border-box/, 'its rule is drawn inside its height');
	const MOVES = /(?:^|[;\s])(display|position|top|bottom|left|right|margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|width|break-[a-z]+|float|font(?:-[a-z]+)?|line-height)\s*:/g;
	assert.deepEqual(Array.from(foot.matchAll(MOVES), ([, name]) => name), [], 'the mark gives the block nothing that places it');
	assert.deepEqual(Array.from(foot.matchAll(/(?:^|[;\s])height:\s*([^;]+);/g), ([, value]) => value), ['calc(var(--pe-frame-r) + 1pt)'], 'and the height it has anyway');
	// THE FOOT ALONE: where the engine's picture closes the frame on the sheet before, the block draws nothing. The
	// rule stands after the mark's own (as strong, and later) and gives the block no more than a colour.
	const alone = `html[data-pe] .theme-code-block[${MARKS.framed}='over'] > div:last-child::after`;
	assert.equal(bodyOf(alone).trim(), 'border-color: transparent;');
	assert.ok(css.indexOf(alone) > css.lastIndexOf(`html[data-pe] .theme-code-block[${MARKS.framed}] > div:last-child::after`), 'after the rule that draws the block');
	// placed from parts without a border: a box a sheet cuts reckons `top` from its border's outer edge
	assert.match(bodyOf(`html[data-pe] .theme-code-block[${MARKS.framed}] > div`), /position: relative/);
	// the label keeps its place over the head rule
	assert.match(bodyOf(`html[data-pe] .theme-code-block[${MARKS.framed}][data-pe-lang]::before`), /z-index: 1/);
});

test('the stylesheet: no rule but the frame\'s own gives a listing a border colour or a ground: one that stands elsewhere sets the frame\'s names', () => {
	const own = /^html\[data-pe\][^ ]* (?:.* )?\.theme-code-block(?:\[[^\]]+\]|:not\(#pe-a\))*$/;
	const found = [];
	for (const file of readdirSync(STYLES).filter((name) => name.endsWith('.scss'))) {
		for (const rule of rulesOf(style(file))) {
			if (!rule.selectors.some((selector) => own.test(selector))) continue;
			if (/--pe-frame-line:\s*var\(--pe-hair\)/.test(rule.body) || rule.selectors.some((selector) => selector.includes(`[${MARKS.framed}]`))) continue;
			if (/(?:^|[;\s])(?:border-color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?-color)\s*:/.test(rule.body)) found.push(`${file}: ${rule.selectors.join(', ')}`);
		}
	}
	assert.deepEqual(found, []);
	// (dark tone, a listing inside a tinted box: the next step of hairline, by name; the ink saver: no fill, by name)
	assert.match(style('_code.scss'), /html\[data-pe\]\[data-pe-tone='dark'\] \.theme-admonition \.theme-code-block \{ --pe-frame-line: var\(--pe-hair-2\); \}/);
	assert.match(style('_code.scss'), /html\[data-pe\]\[data-pe-ink='gray'\] \.theme-code-block \{ --pe-frame-ground: transparent; \}/);
});
