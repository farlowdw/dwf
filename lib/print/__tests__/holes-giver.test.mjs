/**
 * holes-giver.test.mjs: a picture above the block gives (../measure/holes.js, A PICTURE ABOVE THE BLOCK GIVES). A block that missed
 * its sheet and cannot be drawn smaller, or not enough, comes back where a picture that stands above it on that sheet is drawn smaller
 * by what the block misses by. Which picture that is, by how much, when it is tried and when not, what is left of it where it does not
 * help, what of its size it has again, and what whole pages make of it: smaller spaces are asked too, whether they do without it
 * (../measure/lastsheet.js > fewerHoles; its own reckoning, asked alone: lastsheet.test.mjs). The other repairs: holes-rules.test.mjs;
 * whole pages by lot: holes-pages.test.mjs.
 *
 * HOW IT WORKS
 *   The first part asks closeHoles() alone, on pages of t5-sheets.mjs: a sheet is 1000 px, a line 20, and nothing has a space around it
 *   that a test does not give it. Most pages are 700 px of text and pictures, then a block that misses the 300 px left: `short` px more
 *   than there are. The picture has to give that and one px (SQUEEZE_SLACK), so of 600 px it keeps (600 - short - 1) / 600, cut to a
 *   thousandth, and is drawn that high in whole px.
 *   seen(page) runs closeHoles() and says in short what came of it: `closed` by what, the `tries` of the log, `same`: whether the page is
 *   to the letter what it was, and `calls`: why each measure was asked ('holes' a look, 'fit' a try, 'grow' a picture asked for its size).
 *   The second part settles whole pages of t3-paper.mjs, as spaces-holes.test.mjs does (its header has the px): a Letter sheet holds 879,
 *   a line is 20, the space between two blocks 12, the closing lines take 66.67.
 *   A page where no picture can give is the same page with a block of one piece in the picture's stead (`bare`).
 *
 * TESTS MARKED todo
 *   Each says what a rule of the repair promises, or what the pages by lot asked for, and the module does not do. It runs and fails, which
 *   does not fail the file; its reason names the place. When the module does it, take the mark off.
 *
 * HOW TO CHANGE IT
 *   The limits are holes.js's own: FIT_MIN 0.72, PICTURE_LEAST 60 px, GROW_LEAST 0.08, FOOT_ROOM 12 px. A test that sits on one says the
 *   sum it sits on: reckon it anew where a limit is changed on purpose.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage, withoutGivers } from './t3-paper.mjs';
import { sheets } from './t5-sheets.mjs';

const FITTED = 'data-pe-fitted';

/** A block of text exactly `height` px tall. */
const ink = (page, height, look = {}) => page.box('div', {}, { height, ...look }, 'Words.');

/** Text that stays whole, so many px tall: a block with nothing in it that could be drawn smaller or let break. */
const solid = (page, height, look = {}) => page.box('div', { 'data-pe-solid': '' }, { height, ...look }, 'Text kept whole.');

/** A page of a document on paper: its picture takes its height from the frame's property. `least`: the smallest share the frame says. */
const framed = (page, height, least, attributes = {}) => page.box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h', ...attributes }, { vars: { '--pe-fit-min': String(least) } }, page.picture(height));

/** The frames of an animation side by side, a picture in each. */
const frames = (page, ...heights) => page.box('div', { class: 'pe-anim-frames' }, { row: true }, ...heights.map((height) => page.box('div', { class: 'pe-anim-frame' }, {}, page.picture(height))));

/** `count` paragraphs of five lines (100 px), 20 px under each. */
const paragraphs = (page, count) => Array.from({ length: count }, () => page.words(5, { below: 20 }));

/** A block held to what follows it while it carries the mark a text has that announces the next block. */
function tied(page, el) {
	el.setAttribute(MARKS.next, '');
	Object.defineProperty(page.looks.get(el), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(MARKS.next) ? 'avoid' : undefined) });
	return el;
}

/** What closed a hole, in one word. */
const how = (one) => ('gave' in one ? 'gave' : one.held ? 'held' : one.released ? 'released' : one.parted ? 'parted' : one.freed ? 'freed' : one.scale ? 'picture' : 'spaces');

/** Runs closeHoles() on a page and tells what came of it (see the header); `args` as closeHoles has them. */
function seen(page, ...args) {
	const was = page.still();
	const report = page.run(...args);
	return {
		report,
		closed: report.closed.map((one) => [one.sheet, how(one)]),
		gave: report.closed.filter((one) => 'gave' in one).map((one) => one.gave),
		gives: report.left.map((one) => one.gives),
		tries: page.step().tried.filter((one) => one.how === 'a picture above gives').map(({ scale, of, stays }) => [scale, of, stays]),
		calls: [...page.calls],
		same: page.still() === was,
	};
}

/** The pictures of a page of sheets, each at the height it is drawn. */
const heights = (page) => Array.from(page.text.querySelectorAll('img, svg')).map((pic) => Math.round((page.where(pic).bottom - page.where(pic).top) * 100) / 100);

/** What a hole that nothing closed and nothing was tried for says. */
const UNTOUCHED = { closed: [], gives: [undefined], tries: [], calls: ['holes'], same: true };
const untouched = ({ closed, gives, tries, calls, same }) => ({ closed, gives, tries, calls, same });

// ---------------------------------------------------------------- one page

test('a block of one piece that misses its sheet by 27 px comes back under a picture of 600 px drawn at 0.953 of its size: one try, the page is a sheet shorter, and the report and the log name the picture', () => {
	const page = sheets();
	const [picture, block] = [page.picture(600, { width: 500 }), solid(page, 327)];
	page.write(ink(page, 100), picture, block, page.words(40));
	// 700 px, and 327 for the 300 that are left. Sheet 2 is the block and 33 lines, 987 px; sheet 3 the last seven.
	assert.deepEqual([page.count(), page.feet()], [3, [0.3, 0.013]]);
	const spent = { tries: 0 };
	const { report, calls } = seen(page, new Map(), spent);
	// 28 px of 600: 572 / 600 = 0.95333. 0.953 of 600 are 571.8, drawn 571, and of its 500 px across 476.5, drawn 476: 100 + 571 + 327 = 998. The 40 lines are the second sheet.
	assert.deepEqual(report, { before: 1, closed: [{ sheet: 1, empty: 0.3, kind: 'short text', need: null, el: '/div[2]', gave: 0.95, by: '/img[1]' }], left: [] });
	assert.deepEqual([page.where(picture), page.where(block)], [{ first: 1, last: 1, top: 100, bottom: 671 }, { first: 1, last: 1, top: 671, bottom: 998 }]);
	assert.deepEqual([page.count(), page.feet()], [2, [0.002]]);
	assert.deepEqual(['width', 'height', 'max-width', 'max-height'].map((name) => [picture.style.getPropertyValue(name), picture.style.getPropertyPriority(name)]), [['476px', 'important'], ['571px', 'important'], ['none', 'important'], ['none', 'important']]);
	assert.equal(picture.getAttribute(FITTED), '95');
	assert.deepEqual(calls, ['holes', 'fit', 'holes'], 'the look, one layout, and the look after a repair that stands');
	assert.deepEqual([page.step().tried, page.step().after, spent.tries], [[{ sheet: 1, how: 'a picture above gives', pic: '/img[1]', scale: 0.953, of: 600, stays: true }], ['first', 'closed'], 1]);
});

test('a hole that is left says at what share a picture above it could give, and one with no such picture says nothing', () => {
	const left = (above) => {
		const page = sheets();
		page.write(ink(page, 100), above(page), solid(page, 327));
		page.fails = (why) => why === 'fit';
		return page.run().left;
	};
	const hole = { sheet: 1, empty: 0.3, kind: 'short text', need: null, el: '/div[2]', why: 'cannot-shrink', room: 300, lead: 0, short: 27 };
	assert.deepEqual(left((page) => page.picture(600)), [{ ...hole, gives: 0.953 }]);
	assert.deepEqual(left((page) => ink(page, 600)), [{ ...hole, el: '/div[3]' }]);
});

// ---------------------------------------------------------------- how much it gives

test('it gives what the block misses by and one px, to the px; its share is cut to a thousandth, never rounded up', () => {
	const gives = (short) => {
		const page = sheets();
		const block = solid(page, 300 + short);
		page.write(ink(page, 100), page.picture(600), block);
		const { tries: [[share]] } = seen(page);
		return [share, heights(page)[0], page.where(block).bottom];
	};
	// [short, the share, drawn, where the block ends]: 598 / 600 = 0.99667, 597 / 600 = 0.995, 594 / 600 = 0.99, 572 / 600 = 0.95333, 486 / 600 = 0.81, 432 / 600 = 0.72
	const table = [[1, 0.996, 597, 998], [2, 0.995, 597, 999], [5, 0.99, 594, 999], [27, 0.953, 571, 998], [113, 0.81, 486, 999], [167, 0.72, 432, 999]];
	assert.deepEqual(table.map(([short]) => gives(short)), table.map(([, ...rest]) => rest));
	for (let short = 1; short <= 167; short += 1) {
		const [share, drawn, foot] = gives(short);
		const thousandths = Math.round(share * 1000);
		// (in whole numbers: the most thousandths of 600 px that leave short + 1 of them)
		assert.ok(thousandths * 600 <= 1000 * (599 - short) && (thousandths + 1) * 600 > 1000 * (599 - short), `${short}: ${share}`);
		// (a share that comes to whole px may come out a hair under them, and is then drawn one px less: 0.82 of 600 are 491.99999999999994)
		const px = (thousandths * 600) / 1000;
		assert.ok(drawn === Math.floor(px) || drawn === px - 1, `${short}: ${drawn} px of ${px}`);
		assert.ok(foot <= 999 && foot > 997, `${short}: one px at least is left under the block, and less than three: ${foot}`);
	}
});

test('a share of 0.72 is given, a thousandth under it is not', () => {
	const gave = (tall, short) => {
		const page = sheets();
		const above = Math.max(0, 700 - tall);
		page.write(...(above ? [ink(page, above)] : []), page.picture(tall), solid(page, 1000 - above - tall + short));
		const { report, tries, same } = seen(page);
		assert.equal(same, report.closed.length === 0);
		return report.closed.length ? [tries[0][0], heights(page)[0]] : null;
	};
	// 432 / 600 = 0.72, 431 / 600 = 0.718
	assert.deepEqual([gave(600, 167), gave(600, 168)], [[0.72, 432], null]);
	// 526 / 730 = 0.72055 and is 0.72, of 730 px 525.6; 525 / 730 = 0.71918 and is 0.719
	assert.deepEqual([gave(730, 203), gave(730, 204)], [[0.72, 525], null]);
	// a picture of any height gives 28 px of each 100 and no more, one of them the slack
	for (let tall = 60; tall < 750; tall += 7) {
		const most = Math.floor((28 * tall) / 100) - 1;
		assert.ok(gave(tall, most), `${tall} px give ${most} and one`);
		assert.equal(gave(tall, most + 1), null, `${tall} px do not give ${most + 1} and one`);
	}
});

test('a drawing gives only while its smallest type stays 8.67 px tall, and one whose type is smaller already gives nothing; one without type goes to 0.72, a picture file too', () => {
	const gives = (type, short, { view = [600, 600], make = (page) => page.drawing(600, {}, { type, view }) } = {}) => {
		const page = sheets();
		page.write(ink(page, 100), make(page), solid(page, 300 + short));
		return seen(page).tries.map(([share]) => share);
	};
	// Type of 10 px may go to 0.867: of 600 px 79 leave 0.86833, 80 leave 0.86667. The larger type beside it says nothing.
	assert.deepEqual([gives([14, 10], 78), gives([14, 10], 79)], [[0.868], []]);
	// (0.867 itself is given: 53 of 400 px leave 0.8675, cut to that, and 54 leave 0.865)
	const lower = (page) => page.drawing(400, {}, { type: [10], view: [600, 400] });
	assert.deepEqual([gives([], 252, { make: lower }), gives([], 253, { make: lower })], [[0.867], []]);
	// (as tall as it is drawn: 20 on a drawing 1200 across that stands 600 wide is 10 px)
	assert.deepEqual([gives([20], 78, { view: [1200, 1200] }), gives([20], 79, { view: [1200, 1200] })], [[0.868], []]);
	// 9 px: 0.96333. 21 px leave 0.965, 22 leave 0.96333, cut to 0.963.
	assert.deepEqual([gives([9], 20), gives([9], 21)], [[0.965], []]);
	assert.deepEqual([gives([8.67], 1), gives([8], 1)], [[], []], 'not one px is asked of type that small');
	assert.deepEqual([gives([], 167), gives([], 168)], [[0.72], []]);
	// (what is written in a drawing that is a file nobody can read here: it gives as a photograph does)
	assert.deepEqual(gives([], 167, { make: (page) => page.picture(600, {}, { src: '/img/plan.svg' }) }), [0.72]);
	// (a frame answers for what is in it)
	assert.deepEqual(gives([], 27, { make: (page) => page.box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h' }, { vars: { '--pe-fit-min': '0.72' } }, page.drawing(600, {}, { type: [8] })) }), [0.953]);
	// a drawing that may not gives way to a smaller picture that may: 28 of 400 leave 0.93 of type of 9 px; of 200 px, 0.86
	const page = sheets();
	page.write(ink(page, 100), page.drawing(400, {}, { type: [9] }), page.picture(200), solid(page, 327));
	assert.deepEqual([seen(page).tries, heights(page)], [[[0.86, 200, true]], [400, 172]]);
});

test('the page\'s pictures are read once a look, and only for a hole whose block misses by no more than 0.28 of a sheet', () => {
	const reads = (...make) => {
		const page = sheets();
		page.write(...make.map((one) => one(page)));
		let count = 0;
		const real = page.text.querySelectorAll.bind(page.text);
		page.text.querySelectorAll = (selector) => {
			if (selector.startsWith('img, svg:not(')) count += 1;
			return real(selector);
		};
		const { calls, same } = seen(page);
		assert.deepEqual([calls, same], [['holes'], true], 'no picture can give so much: nothing is tried');
		return count;
	};
	const [text, picture] = [(page) => ink(page, 100), (page) => page.picture(600)];
	// 279 px and the slack are 0.28 of the sheet's 1000
	assert.equal(reads(text, picture, (page) => solid(page, 579)), 1);
	assert.equal(reads(text, picture, (page) => solid(page, 580)), 0);
	assert.equal(reads(text, picture, (page) => solid(page, 700), (page) => solid(page, 579)), 1, 'on sheet 2 one asks, on sheet 1 none');
	// (200 px short under 600, 100 under 200: 0.665 and 0.495)
	assert.equal(reads(text, picture, (page) => solid(page, 500), (page) => page.picture(200), (page) => solid(page, 400)), 1, 'two holes ask, and read what is read once');
	assert.equal(reads(picture, (page) => ink(page, 200), (page) => solid(page, 201)), 0, 'nor does a short foot read them');
});

// ---------------------------------------------------------------- the size its own style says

/** How large a picture is drawn, [its width, its height] in px of the sheet. */
const drawnAt = (page, picture) => page.read(() => {
	const { width, height } = picture.getBoundingClientRect();
	return [width, height];
});

/** 100 px, a picture of 600 by 500 with this look and these attributes, a block that misses the 300 px left by `short`, and text: [page, picture, block]. */
function oneAbove(look, attributes = {}, short = 27) {
	const page = sheets();
	const [picture, block] = [page.picture(600, { width: 500, ...look }, attributes), solid(page, 300 + short)];
	page.write(ink(page, 100), picture, block, page.words(40));
	return [page, picture, block];
}

/** A picture's own style, but for the two rules every repair writes. */
const written = (picture) => picture.style.cssText.replace('max-width: none !important; max-height: none !important;', '...');

test('a picture that stands in a zoom, or in a padding its sides leave out, is written in the px of its own style, and comes out on the sheet at the share it gives', () => {
	// Drawn at 0.8, 600 by 500 px of the sheet are 750 by 625 of its own: 0.953 of them are 714.75 and 595.6, and on the sheet 571.2 and 476. 100 + 571.2 + 327 = 998.2.
	// (Written in the px of the sheet it would stand 456.8 px high, and 117 would be empty under the block.)
	const [zoomed, one, under] = oneAbove({ zoom: 0.8 });
	assert.deepEqual(seen(zoomed).tries, [[0.953, 600, true]]);
	assert.deepEqual([written(one), one.getAttribute(FITTED)], ['width: 595px !important; height: 714px !important; ...', '95']);
	assert.deepEqual([drawnAt(zoomed, one), zoomed.where(under).bottom], [[476, 571.2], 998.2]);
	// With 10 px of padding all round, 580 by 480 are its own: 552 and 457, and 572 by 477 with the padding. 100 + 572 + 327 = 999.
	const [padded, other, block] = oneAbove({ pad: 10 });
	assert.deepEqual(seen(padded).tries, [[0.953, 600, true]]);
	assert.deepEqual([written(other), drawnAt(padded, other), padded.where(block).bottom], ['width: 457px !important; height: 552px !important; ...', [477, 572], 999]);
	// (less than a px between the two is the browser's rounding: the box says it as well)
	for (const [zoom, px] of [[600 / 600.9, '571px'], [600 / 601.1, '572px']]) {
		const [page, picture] = oneAbove({ zoom, width: 600 });
		seen(page);
		assert.equal(picture.style.getPropertyValue('height'), px, `a style of ${600 / zoom} px on a box of 600`);
	}
});

test('the least size a stylesheet holds a picture to gives way while it is drawn smaller, and only that; a try taken back takes that back too', () => {
	// (held to 590 px it would give 10 of the 27, held to 480 across it would stand in a box wider than it is)
	const cases = [[{}, ''], [{ width: 480 }, ' min-width: 0 !important;'], [{ height: 590 }, ' min-height: 0 !important;'], [{ width: 480, height: 590 }, ' min-width: 0 !important; min-height: 0 !important;']];
	for (const [least, more] of cases) {
		const [page, picture] = oneAbove({ least });
		assert.deepEqual(seen(page).tries, [[0.953, 600, true]]);
		assert.deepEqual([written(picture), drawnAt(page, picture)], [`width: 476px !important; height: 571px !important; ...${more}`, [476, 571]], JSON.stringify(least));
		const [failing] = oneAbove({ least }, { style: 'min-width: 30px' });
		failing.fails = (why) => why === 'fit';
		assert.equal(seen(failing).same, true, `${JSON.stringify(least)}: taken back`);
	}
	// its own style says a least size too, with a weight of its own: the same, and what it said is there again when the edition is left
	const [page, picture] = oneAbove({}, { style: 'min-width: 30px !important; width: 500px' });
	const was = page.still();
	assert.deepEqual([seen(page).closed, picture.style.getPropertyValue('min-width')], [[[1, 'gave']], '0']);
	page.ctx.ledger.restore();
	assert.equal(page.still(), was);
});

test('the block\'s own picture is written in the px of its own style as well, and its least size gives way', () => {
	// 288 of 327 px: 0.881 (0.88 in the report). In a zoom of 0.5 the picture is 654 by 1000 px of its own, and held to 900 of them across.
	const page = sheets();
	const picture = page.picture(327, { width: 500, zoom: 0.5, least: { width: 900 } });
	page.write(ink(page, 700), page.box('figure', {}, {}, picture), page.words(20));
	assert.deepEqual([seen(page).report.closed[0].scale, written(picture)], [0.88, 'width: 881px !important; height: 576px !important; ... min-width: 0 !important;']);
	assert.deepEqual(drawnAt(page, picture), [440.5, 288]);
});

// ---------------------------------------------------------------- which picture gives

test('the tallest picture of the sheet gives, wherever it stands on it, and no other changes', () => {
	for (const order of [[300, 150, 200], [150, 300, 200], [150, 200, 300]]) {
		const page = sheets();
		const pictures = order.map((height) => page.picture(height));
		page.write(ink(page, 50), pictures, solid(page, 327));
		// 272 / 300 = 0.90667; 0.906 of 300 are 271.8
		assert.deepEqual([seen(page).tries, heights(page)], [[[0.906, 300, true]], order.map((height) => (height === 300 ? 271 : height))]);
	}
	// a drawing as well as a picture file; of two as tall the upper one
	const drawn = (...above) => {
		const page = sheets();
		page.write(ink(page, 50), above.map((one) => one(page)), solid(page, 327));
		return [seen(page).tries, heights(page)];
	};
	assert.deepEqual(drawn((page) => page.picture(300), (page) => page.drawing(350)), [[[0.92, 350, true]], [300, 322]]);
	assert.deepEqual(drawn((page) => page.picture(325), (page) => page.picture(325)), [[[0.913, 325, true]], [296, 325]]);
});

test('a taller picture on another sheet does not give', () => {
	const page = sheets();
	// Sheet 1 is a picture of 900 px. Sheet 2 ends 0.3 empty before the block, which misses by 27: 372 / 400 = 0.93. Sheet 3 has one of 600 under the block.
	page.write(page.picture(900), ink(page, 300), page.picture(400), solid(page, 327), page.picture(600), page.words(20));
	assert.deepEqual(page.feet().slice(0, 2), [0.1, 0.3]);
	const { closed, tries, report } = seen(page);
	assert.deepEqual([closed, tries, heights(page)], [[[2, 'gave']], [[0.93, 400, true]], [900, 372, 600]]);
	assert.deepEqual([report.closed[0].by, page.step().tried[0].pic], ['/img[2]', '/img[2]'], 'the report and the log name the one that gave');
});

test('a framed picture gives through its frame, and no further than the frame says; one that may not gives way to a smaller one that may', () => {
	const above = (short, ...make) => {
		const page = sheets();
		page.write(...make.map((one) => one(page)), solid(page, 300 + short));
		return [page, seen(page)];
	};
	// 360 / 400 = 0.9, which the frame says; 359 / 400 = 0.8975, and 0.897 is less
	const [page, { tries }] = above(39, (one) => ink(one, 300), (one) => framed(one, 400, 0.9));
	const frame = page.text.children[1];
	assert.deepEqual([tries, heights(page)], [[[0.9, 400, true]], [360]]);
	assert.deepEqual([frame.getAttribute(FITTED), frame.style.cssText, frame.children[0].hasAttribute(FITTED), frame.children[0].style.cssText], ['90', '--pe-doc-h: 360px;', false, '']);
	assert.deepEqual(untouched(above(40, (one) => ink(one, 300), (one) => framed(one, 400, 0.9))[1]), UNTOUCHED);
	// 372 / 400 = 0.93 for a frame that says 0.95; of 200 px, 172 / 200 = 0.86
	const [other, { tries: tried }] = above(27, (one) => ink(one, 100), (one) => framed(one, 400, 0.95), (one) => one.picture(200));
	assert.deepEqual([tried, heights(other)], [[[0.86, 200, true]], [400, 172]]);
	// (one that says nothing keeps 0.72)
	assert.deepEqual([167, 168].map((short) => above(short, (one) => ink(one, 100), (one) => framed(one, 600, 'none'))[1].tries), [[[0.72, 600, true]], []]);
});

test('a frame that lets its picture go under 0.72 lets it give as far, to its own smallest share; a share of nothing is never asked, whatever the frame says', () => {
	const gives = (tall, least, short) => {
		const page = sheets();
		page.write(ink(page, 700 - tall), framed(page, tall, least), solid(page, 300 + short));
		return seen(page).tries.map(([share, , stays]) => [share, stays, heights(page)[0]]);
	};
	// 160 of 400 px: 0.6. 196 leave 0.51, which the frame says; 197 leave 0.5075, cut to 0.507.
	assert.deepEqual([159, 195, 196].map((short) => gives(400, 0.51, short)), [[[0.6, true, 240]], [[0.51, true, 204]], []]);
	// of 100 px in a frame that says 0.01: 98 px, 99 px; not all 100 of it, and no more than it has
	assert.deepEqual([97, 98, 99, 150].map((short) => gives(100, 0.01, short)), [[[0.02, true, 2]], [[0.01, true, 1]], [], []]);
});

test('of two pictures in one paragraph, one under the other, none gives where the other would then find room beside it; the lines a picture stands in are its paragraph\'s, whatever is round it in them', () => {
	/** Two pictures one under the other, 300 px by 320 across and 250 px by `across`, then a block that asks for `need` px: the share the taller is tried at, or null. */
	const tried = (across, need, { apart = false, row = false, over = false, around = null, inner = false, own = 'inline', display = 'inline', change = () => {} } = {}) => {
		const page = sheets();
		const [tall, low] = [page.picture(300, { width: 320, display: own }), page.picture(250, { width: across, display })];
		const pair = [around ? page.box(around, {}, {}, tall) : tall, inner ? page.box('div', {}, {}, low) : low];
		if (over) pair.reverse();
		page.write(ink(page, row ? 400 : 150), ...(apart ? pair.map((one) => page.box('p', {}, {}, one)) : [page.box('p', {}, { row }, ...pair)]), solid(page, 299 + need));
		change(low);
		const { tries, calls } = seen(page);
		assert.ok(tries.length === 1 ? tries[0][1] === 300 && tries[0][2] : calls.length === 1, 'the taller gives, or nothing is tried at all');
		return tries.length ? tries[0][0] : null;
	};
	// The paragraph is 600 px wide. 290 / 300 is 0.966: 309 px, and 300 beside them are more than 600. 272 / 300 is 0.906: 290, and the other comes up beside it. (Nor
	// does the lower one give: at 0.888 of its 300 px it leaves 334, and the taller is 320.)
	assert.deepEqual([tried(300, 10), tried(300, 28)], [0.966, null]);
	// to the px: at 0.9 it is 288 wide, and 312 are left
	assert.deepEqual([tried(312, 30), tried(313, 30)], [null, 0.9]);
	assert.equal(tried(300, 28, { over: true }), null, 'the one above it comes down beside it as well');
	for (const around of ['a', 'em', 'span']) assert.equal(tried(300, 28, { around }), null, `in <${around}>`);
	assert.equal(tried(300, 28, { display: 'inline-block' }), null);
	// where they stand in no lines together, or side by side already, it gives
	for (const [what, how2] of Object.entries({ 'each in a paragraph of its own': { apart: true }, 'the other one in a box of its own there': { inner: true }, 'the other one a block': { display: 'block' }, 'the taller one a block': { own: 'block' }, 'side by side': { row: true } })) assert.equal(tried(300, 28, how2), 0.906, what);
	// (one line's picture may reach a px into the next: they are one under the other all the same)
	const into = (px, side) => (low) => {
		const real = low.getBoundingClientRect;
		low.getBoundingClientRect = () => ({ ...real(), [side]: real()[side] + px });
	};
	assert.deepEqual([-1, -2].map((px) => tried(300, 28, { change: into(px, 'top') })), [null, 0.906]);
	assert.deepEqual([1, 2].map((px) => tried(300, 28, { over: true, change: into(px, 'bottom') })), [null, 0.906]);
});

test('a picture whose size its style does not say in px, or on a page whose styles cannot be read, gives as any and is written in the px of its box; one side that is another is enough for its own', () => {
	/** oneAbove() where the picture's style says `own`, or nothing can be read of any (null): what is written on it once it gave. */
	const gives = (look, own) => {
		const [page, picture] = oneAbove(look);
		const { getComputedStyle: read } = page.win;
		const says = (node) => (node === picture ? Object.create(read(node), Object.fromEntries(Object.entries(own).map(([name, value]) => [name, { value }]))) : read(node));
		page.ctx.win = Object.create(page.ctx.win, { getComputedStyle: { value: own ? says : undefined } });
		assert.deepEqual(seen(page).tries, [[0.953, 600, true]]);
		return written(picture);
	};
	// (in a zoom, where its style would say 625 by 750 px)
	for (const own of [null, { width: 'auto' }, { height: 'auto' }, { width: 'auto', height: '' }]) assert.equal(gives({ zoom: 0.8 }, own), 'width: 476px !important; height: 571px !important; ...', JSON.stringify(own));
	// 0.953 of 480 are 457.4, of 580 552.7: a padding at its sides alone, or above and below
	assert.equal(gives({}, { width: '480px' }), 'width: 457px !important; height: 571px !important; ...');
	assert.equal(gives({}, { height: '580px' }), 'width: 476px !important; height: 552px !important; ...');
});

test('no picture under sixty px gives, none a repair has drawn smaller already, none held beside a frame as tall, none of the edition\'s codes, none of a formula, no drawing without a view box or inside another, none outside the text', () => {
	const tried = (make) => {
		const page = sheets();
		const tall = (el) => page.read(() => el.getBoundingClientRect().height);
		const above = make(page);
		page.write(above);
		page.text.insertBefore(ink(page, 700 - tall(above)), above);
		page.write(solid(page, 310));
		return seen(page);
	};
	/** [what does not give, the same where it may]: 11 px of 60 are 0.816, of 120 px 0.908. */
	const pairs = {
		'under sixty px': [(page) => page.picture(59), (page) => page.picture(60)],
		'drawn smaller already': [(page) => page.picture(120, {}, { [FITTED]: '90' }), (page) => page.picture(120)],
		'its frame drawn smaller already': [(page) => framed(page, 120, 0.72, { [FITTED]: '90' }), (page) => framed(page, 120, 0.72)],
		'beside a frame as tall': [(page) => frames(page, 120, 120), (page) => frames(page, 60, 120)],
		'the code of a masthead': [(page) => page.box('div', { class: 'pe-mast-qr' }, {}, page.drawing(120)), (page) => page.box('div', { class: 'pe-mast' }, {}, page.drawing(120))],
		'the code of a page that is on line only': [(page) => page.box('div', { class: 'pe-online-qr' }, {}, page.drawing(120)), (page) => page.box('div', { class: 'pe-online' }, {}, page.drawing(120))],
		'a stroke of a formula': [(page) => page.box('p', {}, {}, page.box('span', { class: 'katex' }, {}, page.drawing(120))), (page) => page.box('p', {}, {}, page.box('span', {}, {}, page.drawing(120)))],
		'without a view box': [(page) => page.drawing(120, {}, { view: null }), (page) => page.drawing(120)],
		'inside another drawing': [(page) => page.box('svg', {}, {}, page.drawing(120)), (page) => page.box('div', {}, {}, page.drawing(120))],
	};
	for (const [what, [none, one]] of Object.entries(pairs)) {
		assert.deepEqual(untouched(tried(none)), UNTOUCHED, what);
		const { tries, closed } = tried(one);
		assert.deepEqual([tries.length, closed], [1, [[1, 'gave']]], `not ${what}`);
	}
	// (a picture beside the text, in its article: 650 px of it stand on the sheet)
	const page = sheets();
	page.text.parentElement.insertBefore(page.picture(650, { absolute: true }), page.text);
	page.write(ink(page, 700), solid(page, 310));
	assert.deepEqual(untouched(seen(page)), UNTOUCHED, 'outside the text');
});

test('of two frames side by side the taller gives', () => {
	const page = sheets();
	const row = frames(page, 200, 300);
	page.write(ink(page, 400), row, solid(page, 327));
	assert.deepEqual([seen(page).tries, heights(page), page.where(row).bottom], [[[0.906, 300, true]], [200, 271], 671]);
});

// ---------------------------------------------------------------- when it is tried

/** The marks on a page at each try, in turn: the pictures drawn smaller by their place among the page's, 'spaces', 'listing let break', 'box let break'. No try holds. */
function turns(page) {
	const list = [];
	page.fails = (why) => why === 'fit';
	page.before = (why) => {
		if (why === 'fit') list.push(Array.from(page.text.querySelectorAll('img')).flatMap((pic, k) => (pic.hasAttribute(FITTED) ? [`picture ${k + 1}`] : [])));
	};
	const { same } = seen(page);
	assert.ok(same, 'each try is taken back');
	return page.tries.map((marks, k) => [...(/spaces/.test(marks) ? ['spaces'] : []), ...list[k], ...(/let break/.test(marks) ? ['let break'] : [])].join(', '));
}

test('it is tried after the block\'s own picture and after the sheet\'s spaces, and before the block is let break; each on the page as it was', () => {
	/** Five paragraphs, a picture, then a note held whole with a picture and so many lines, that misses its sheet by 15 px; five spaces above it and one in it. */
	const withNote = (own, lines) => {
		const page = sheets();
		page.write(paragraphs(page, 5), page.picture(1015 - 600 - (own + 20 + lines * 20)), page.box('div', { class: 'theme-admonition' }, {}, page.picture(own), page.words(lines, { above: 20 })));
		return page;
	};
	// The note's own picture of 240 px can give the 15 px: at its first share and its smallest. Then the spaces, at two shares. Then the picture of 135 above, which has
	// 16 px to give (0.881). Then the note breaks.
	assert.deepEqual(turns(withNote(240, 1)), ['picture 2', 'picture 2', 'spaces', 'spaces', 'picture 1', 'let break']);
	// One of 62 px cannot: the spaces, then both together at two shares; the one above, of 133 px; the note.
	assert.deepEqual(turns(withNote(62, 10)), ['spaces', 'spaces', 'spaces, picture 2', 'spaces, picture 2', 'picture 1', 'let break']);
});

test('where the block\'s own picture closes the hole, or the spaces of the sheet do, no picture above it is touched', () => {
	const own = sheets();
	own.write(ink(own, 100), own.picture(600), own.box('figure', {}, {}, own.picture(327)));
	// (300 px less the 12 at the foot: 288 of 327)
	assert.deepEqual([seen(own).closed, own.tries, heights(own)[0]], [[[1, 'picture']], ['picture 88'], 600]);
	const spaces = sheets();
	spaces.write(paragraphs(spaces, 3), spaces.picture(340, { below: 20 }), solid(spaces, 290));
	// (three texts and their spaces are 360, the picture ends at 700 and has 20 under it: 10 px short of 80 of spaces)
	assert.deepEqual([seen(spaces).closed, spaces.tries, heights(spaces)], [[[1, 'spaces']], ['spaces 83'], [340]]);
	// but a note whose own picture of 67 px could give 18 of the 27: the one above gives
	const small = sheets();
	small.write(ink(small, 100), small.picture(600), small.box('div', { class: 'theme-admonition' }, {}, small.picture(67), small.words(13)));
	assert.deepEqual([seen(small).closed, small.tries, heights(small)], [[[1, 'gave']], ['picture 95'], [571, 67]]);
});

/** The label of a card and a heading, held to what follows them. */
const heading = (page, height) => page.box('h2', {}, { height, above: 30, below: 10, after: 'avoid' }, 'A heading');
const label = (page) => page.box('div', { 'data-pe-box-head': '' }, { height: 36, after: 'avoid' }, 'A label');

/** A list of four items of one line, held as _lists.scss holds them: the first to the second, the last but one to the last, unless data-pe-free says otherwise. */
function list(page) {
	const free = (li) => (li.getAttribute(MARKS.free) || '').split(/\s+/);
	const items = Array.from({ length: 4 }, () => page.box('li', {}, { lines: 1, below: 3 }, 'An item.'));
	for (const [k, name] of [[0, 'first'], [2, 'last']]) {
		Object.defineProperty(page.looks.get(items[k]), 'after', { configurable: true, enumerable: true, get: () => (free(items[k]).includes(name) ? undefined : 'avoid') });
	}
	return page.box('ul', {}, { below: 12 }, ...items);
}

/**
 * A run of tied blocks under 700 px: a heading, a label, a sentence and the first two items of a list, then a small block kept whole, `end` px high. With a heading of 100 px the run is
 * 30 + 100 + 10 + 36 + 40 + 12 + 20 + 3 + 20 = 271 px high; under it stand the other two items, 46, a space of 12 and the block, 60.
 */
const run = (page, height, end = 60) => [heading(page, height), label(page), tied(page, page.box('p', {}, { height: 40, below: 12 }, 'These are the steps:')), list(page), solid(page, end)];

/** What was tried on a page of sheets, in turn, each by its name in the log. */
const hows = (page) => page.step().tried.map((one) => one.how);

test('a run of tied blocks that the spaces of the sheet bring back costs the picture above it nothing', () => {
	// The run of 306 px misses by 6: its spaces, 30 + 10 + 12 + 3 = 55 px, give that at 0.84 (holes-run.test.mjs has the sum). The block under it is not the cause of the hole.
	const bare = sheets();
	bare.write(ink(bare, 700), run(bare, 135), bare.words(20));
	assert.deepEqual(seen(bare).report.closed.map(({ squeeze, run: whole }) => [squeeze, whole]), [[0.84, true]]);
	const page = sheets();
	page.write(ink(page, 100), page.picture(600), run(page, 135), page.words(20));
	const { closed, report } = seen(page);
	assert.deepEqual([closed, heights(page), hows(page)], [[[1, 'spaces']], [600], ['squeeze']]);
	assert.deepEqual(report.closed.map(({ squeeze, run: whole }) => [squeeze, whole]), [[0.84, true]]);
});

test('such a run is asked for its spaces once: before the picture above it, or, where no picture can give, after all that lets go', () => {
	/** The page of that run, `failing` of its tries made to fail, under a picture of 600 px or under text: what was tried, and what closed the hole. */
	const asked = (failing, above = (page) => page.picture(600), ...args) => {
		const page = sheets();
		page.write(ink(page, 100), above(page), run(page, 135), page.words(20));
		let n = 0;
		page.fails = (why) => why === 'fit' && (n += 1) <= failing;
		const { closed, same } = seen(page, ...args);
		return [hows(page), closed.map(([, by]) => by), same];
	};
	const spaces = ['squeeze', 'squeeze']; // (at what they are reckoned to give, and at the least)
	// The block at the end of the run misses by 124: 475 / 600 = 0.791, and the run stands with it.
	assert.deepEqual(asked(2), [[...spaces, 'a picture above gives'], ['gave'], false]);
	assert.deepEqual(asked(3), [[...spaces, 'a picture above gives', 'release-item'], ['freed'], false], 'not asked for them a second time');
	assert.deepEqual(asked(9), [[...spaces, 'a picture above gives', 'release-item'], [], true]);
	assert.deepEqual(asked(9, (page) => ink(page, 600)), [[...spaces, 'release-item'], [], true]);
	// (a settle that asks no picture above a block: the run has its turn as on a page that has none)
	assert.deepEqual(asked(0, undefined, new Map(), { tries: 0, givers: false }), [['squeeze'], ['spaces'], false]);
	// (a counted try as every other is: the last that is left, and none)
	assert.deepEqual([asked(9, undefined, new Map(), { tries: 2, most: 3 })[0], asked(9, undefined, new Map(), { tries: 3, most: 3 })[0]], [['squeeze'], []]);
	// (nor at the settle's next asking, while the hole reads the same: the four tries, and then none)
	const twice = sheets();
	twice.write(ink(twice, 100), twice.picture(600), run(twice, 135), twice.words(20));
	twice.fails = (why) => why === 'fit';
	const args = [new Map(), { tries: 0 }];
	assert.deepEqual([1, 2].map(() => seen(twice, ...args).calls), [['holes', 'fit', 'fit', 'fit', 'fit'], ['holes']]);
	// Not before what lets go where no picture is there to be spared. A quotation kept whole, 310 px, leads to a listing of 60: they miss the 300 px that are left by 70, which 300 px of spaces
	// give at 0.76. Asked for the listing they fail here; asked for the two as a run they hold, and the quotation may be let break as well.
	const led = (above, givers = true) => {
		const page = sheets();
		const quotation = page.box('blockquote', { 'data-pe-whole': '' }, { lines: 15, padTop: 5, padBottom: 5 }, 'Words, and then the code:');
		page.write(above(page, 300), Array.from({ length: 5 }, () => page.words(1, { below: 60 })), tied(page, quotation), page.listing(2), page.words(20));
		let n = 0;
		page.fails = (why) => why === 'fit' && (n += 1) === 1;
		return [seen(page, new Map(), { tries: 0, givers }).closed, hows(page), heights(page)];
	};
	assert.deepEqual(led((page, height) => page.picture(height)), [[[1, 'spaces']], ['squeeze', 'squeeze'], [300]]);
	assert.deepEqual(led((page, height) => page.picture(height), false), [[[1, 'held']], ['squeeze', 'release-held'], [300]]);
	assert.deepEqual(led(ink), [[[1, 'held']], ['squeeze', 'release-held'], []]);
	// (Not at all where the sheet's spaces have brought back the block at its end. Under a picture of 320 px and five lines with 62 px under each the run misses by 6 and the block, 20 px high, by
	// 84; of the 353 px of spaces a quarter is 88.)
	const page = sheets();
	page.write(page.picture(320), Array.from({ length: 5 }, () => page.words(1, { below: 62 })), run(page, 135, 20), page.words(20));
	assert.deepEqual([seen(page).report.closed.map(({ squeeze, run: whole }) => [squeeze, whole]), hows(page), heights(page)], [[[0.75, undefined]], ['squeeze'], [320]]);
});

test('a settle that is made without pictures above asks none of them, says what the one could give, and goes on with what comes after', () => {
	const without = () => [new Map(), { tries: 0, givers: false }];
	const page = sheets();
	page.write(ink(page, 100), page.picture(600), solid(page, 327));
	assert.deepEqual(untouched(seen(page, ...without())), { ...UNTOUCHED, gives: [0.953] });
	const listed = sheets();
	listed.write(ink(listed, 100), listed.picture(600), listed.listing(16), listed.words(20));
	assert.deepEqual([seen(listed, ...without()).closed, heights(listed)], [[[1, 'released']], [600]]);
	// (what the caller says stands for every asking of it, and for nothing else: true, or nothing said, is as before)
	const said = sheets();
	said.write(ink(said, 100), said.picture(600), solid(said, 327));
	assert.deepEqual(seen(said, new Map(), { tries: 0, givers: true }).closed, [[1, 'gave']]);
});

/** Every attribute of some blocks and of what is in them, styles too. */
const marksOf = (blocks) => blocks.flatMap((block) => [block, ...block.querySelectorAll('*')]).map((el) => el.attributes.map(({ name, value }) => `${name}=${value}`).sort().join(' '));

test('nothing is let break or let go where a picture above can give: not the listing, not the box, not a box held to the block, not the text before it, not an item of a list', () => {
	/** What stands under 700 px of the sheet, and [how the hole closes where no picture stands above, the picture's share, where the last of it ends]. */
	const pages = {
		// 16 lines and the padding, 340 px: 559 / 600 = 0.93167, 558 px
		'a listing': [(page) => [page.listing(16)], 'released', 0.931, 998],
		// three paragraphs and two spaces, 340 px
		'a box': [(page) => [page.box('blockquote', { 'data-pe-whole': '' }, {}, ...paragraphs(page, 3))], 'released', 0.931, 998],
		// a quotation of 310 px that leads to a listing of 80: 509 / 600 = 0.84833, 508 px
		'a box held to the block': [(page) => [tied(page, page.box('blockquote', { 'data-pe-whole': '' }, { lines: 15, padTop: 5, padBottom: 5 }, 'Words, and then the code:')), page.listing(3)], 'held', 0.848, 998],
		// 200 px of text that leads to 127 of a block
		'the text before the block': [(page) => [tied(page, page.box('p', {}, { height: 200 }, 'This leads on:')), solid(page, 127)], 'parted', 0.953, 998],
		// the run of 316 px misses by 16, and ends with the first item at 293; the block under it ends 434 px down: 465 / 600 = 0.775
		'an item of a list': [(page) => run(page, 145), 'freed', 0.775, 999],
	};
	for (const [what, [make, before, share, foot]] of Object.entries(pages)) {
		const bare = sheets();
		bare.write(ink(bare, 700), make(bare), bare.words(20));
		assert.deepEqual(seen(bare).closed, [[1, before]], `${what}: without a picture above it`);
		const page = sheets();
		const blocks = make(page);
		page.write(ink(page, 100), page.picture(600), blocks, page.words(20));
		const was = marksOf(blocks);
		const { closed, tries } = seen(page);
		assert.deepEqual([closed, tries], [[[1, 'gave']], [[share, 600, true]]], what);
		assert.deepEqual(marksOf(blocks), was, `${what}: nothing of it is marked otherwise`);
		assert.deepEqual([page.where(blocks[0]).first, page.where(blocks.at(-1)).last, page.where(blocks.at(-1)).bottom], [1, 1, foot], `${what}: all of it stands on the sheet`);
	}
});

test('where the block does not come back for it the page is as it was to the letter, and what comes next is still tried', () => {
	/** A row of two frames of 300 and 290 px: the taller drawn smaller, the row keeps 290. A block of 340 px under 700 misses by 40: 259 / 300 = 0.86333. */
	const inRow = (page, block) => page.write(ink(page, 400), frames(page, 300, 290), block);
	const alone = sheets();
	inRow(alone, solid(alone, 340));
	const { closed, tries, gives, calls, same } = seen(alone);
	assert.deepEqual({ closed, tries, gives, calls, same }, { closed: [], tries: [[0.863, 300, false]], gives: [0.863], calls: ['holes', 'fit'], same: true });
	assert.deepEqual(alone.ctx.ledger.size, 0, 'nothing is left in the ledger either');
	const listed = sheets();
	const listing = listed.listing(16);
	inRow(listed, listing);
	assert.deepEqual([seen(listed).closed, listed.tries, heights(listed), listing.hasAttribute('data-pe-short')], [[[1, 'released']], ['picture 86', 'listing let break'], [300, 290], false]);
	// a layout that fails, on a picture with a size of its own and on a frame that holds one: every style and every mark is given back
	for (const make of [(page) => page.picture(600, {}, { style: 'width: 500px; height: 600px; max-width: 90%' }), (page) => framed(page, 600, 0.72, { style: '--pe-doc-h: 600px' })]) {
		const page = sheets();
		page.write(ink(page, 100), make(page), solid(page, 327));
		page.fails = (why) => why === 'fit';
		const one = seen(page);
		assert.deepEqual([one.tries, one.calls, one.same, page.ctx.ledger.size], [[[0.953, 600, false]], ['holes', 'fit'], true, 0]);
	}
	// a change that cannot be taken back: the page is looked at afresh
	const stuck = sheets();
	stuck.write(ink(stuck, 100), stuck.picture(600), solid(stuck, 327));
	stuck.fails = (why) => why === 'fit';
	stuck.before = (why) => {
		if (why === 'fit') stuck.ctx.ledger.undo('a change of the test', () => { throw new Error('it cannot be undone'); });
	};
	stuck.run();
	assert.deepEqual([stuck.calls, stuck.step().after], [['holes', 'fit', 'holes'], ['first', 'changed']]);
});

test('it is not tried for a short foot, though one px would do', () => {
	const page = sheets();
	page.write(ink(page, 200), page.picture(600), solid(page, 201), page.words(20));
	assert.deepEqual(page.feet()[0], 0.2);
	const { report, tries, calls, same } = seen(page);
	assert.deepEqual([report, tries, calls, same], [{ before: 0, closed: [], left: [] }, [], ['holes'], true]);
});

test('it is not tried on a landscape sheet or on the sheet before one', () => {
	const unit = { class: 'pe-land', 'data-pe-gen': '' };
	const pages = {
		'the sheet before one': (page, attributes) => [ink(page, 100), page.picture(600), page.box('div', { 'data-pe-solid': '', ...attributes }, { height: 327 }, 'A wide table.'), page.words(20)],
		'a landscape sheet': (page, attributes) => [page.box('div', attributes, {}, ink(page, 100), page.picture(600)), solid(page, 327), page.words(20)],
	};
	for (const [what, make] of Object.entries(pages)) {
		const [turned, upright] = [unit, {}].map((attributes) => {
			const page = sheets();
			page.write(make(page, attributes));
			return seen(page);
		});
		assert.deepEqual([turned.report, turned.calls, turned.same], [{ before: 0, closed: [], left: [] }, ['holes'], true], what);
		assert.deepEqual(upright.closed, [[1, 'gave']], `${what}, were it none`);
	}
});

test('it is a counted try, whether it holds or not, and none is made where the settle\'s tries are spent', () => {
	const make = (holds) => {
		const page = sheets();
		page.write(ink(page, 100), page.picture(600), solid(page, 327));
		if (!holds) page.fails = (why) => why === 'fit';
		return page;
	};
	for (const holds of [true, false]) {
		const spent = { tries: 2, most: 3 };
		assert.equal(seen(make(holds), new Map(), spent).tries.length, 1);
		assert.equal(spent.tries, 3);
	}
	const spent = { tries: 3, most: 3 };
	const { report, calls, same, gives } = seen(make(true), new Map(), spent);
	assert.deepEqual([report.left.map((one) => one.why), gives, calls, same, spent.tries], [['no-tries'], [0.953], ['holes'], true, 3], 'the hole says that no try was left, and what could have given');
});

test('a hole it did not close is not asked again while it reads the same, and asked once it reads otherwise', () => {
	const page = sheets();
	const above = ink(page, 400);
	page.write(above, frames(page, 300, 290), solid(page, 340));
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	const first = seen(page, gaveUp, spent);
	const second = seen(page, gaveUp, spent);
	assert.deepEqual([first.calls, second.calls, second.tries, spent.tries, second.same], [['holes', 'fit'], ['holes'], [], 1, true]);
	assert.deepEqual(second.report.left, first.report.left, 'the hole is told as before');
	page.looks.get(above).height = 390;
	// (30 px short now: 269 / 300 = 0.89667, and 390 + 290 + 340 = 1020 all the same)
	assert.deepEqual(seen(page, gaveUp, spent).tries, [[0.896, 300, false]]);
});

// ---------------------------------------------------------------- the size it has again

test('a picture that gave has its size again where a repair before it has made room for that', () => {
	// Sheet 1 ends 0.2 empty before a picture of 205 px; sheet 2 is that picture and one of 500, and a block of 345 misses it by 50: 449 / 500 = 0.898, 449 px, and
	// 205 + 449 + 345 = 999. Then the short foot has its turn: the picture of 205 comes back to sheet 1 at 0.92, and on sheet 2 stand 500 + 345 = 845.
	const page = sheets();
	const [small, picture, block] = [page.picture(205), page.picture(500), solid(page, 345)];
	page.write(ink(page, 800), page.box('figure', {}, {}, small), picture, block, page.words(20));
	const { report, tries } = seen(page);
	assert.deepEqual(report.closed.map(({ sheet, gave, scale }) => [sheet, gave, scale]), [[2, 0.9, undefined], [1, undefined, 0.92]]);
	assert.deepEqual([tries, report.grown.map(({ sheet, from, to }) => [sheet, from, to])], [[[0.898, 500, true]], [[2, 0.9, 1]]]);
	assert.deepEqual([picture.hasAttribute(FITTED), picture.style.cssText, page.where(picture), page.where(block).bottom], [false, '', { first: 2, last: 2, top: 0, bottom: 500 }, 845]);
});

test('with its size a picture has what its own style said again, its least size with it, each with the weight it had', () => {
	// (the page of the test before)
	const page = sheets();
	const picture = page.picture(500, {}, { style: 'min-width: 300px !important; width: 600px; min-height: 0px; color: red' });
	page.write(ink(page, 800), page.box('figure', {}, {}, page.picture(205)), picture, solid(page, 345), page.words(20));
	const { report } = seen(page);
	assert.deepEqual([report.closed[0].gave, report.grown.map(({ to }) => to)], [0.9, [1]]);
	const said = Object.fromEntries(['min-width', 'width', 'height', 'max-width', 'max-height', 'min-height', 'color'].map((name) => [name, [picture.style.getPropertyValue(name), picture.style.getPropertyPriority(name)].join(' ').trim()]));
	assert.deepEqual(said, { 'min-width': '300px important', width: '600px', height: '', 'max-width': '', 'max-height': '', 'min-height': '0px', color: 'red' });
});

test('where the page later leaves room for a part of what it gave, the picture has that part again, and the block stays above the foot of its sheet', () => {
	// Sheet 1 ends 0.11 empty before a picture of 115 px. Sheet 2 is that one and one of 600, and a block of 445 misses it by 160: 439 / 600 = 0.73167, 438 px, and
	// 115 + 438 + 445 = 998. The short foot closes: the picture of 115 at 0.9 is on sheet 1. Then sheet 2 holds 438 + 445 = 883 px: down to 12 px above its foot there
	// are 105, and 543 / 438 of 0.73 are 0.905: 543 px, and the block ends at 988. (Of its 500 across it had 365, and has 452.)
	for (const [look, style, drawn, foot] of [
		[{ width: 500 }, 'width: 452px !important; height: 543px !important; ...', [452, 543], 988],
		// (in a zoom of 0.8 it is written in its own px here too, 750 of them: 548 and then 678, which are 542.4; and its least size stays away)
		[{ width: 500, zoom: 0.8, least: { width: 600 } }, 'min-width: 0 !important; width: 564px !important; height: 678px !important; ...', [451.2, 542.4], 987.4],
	]) {
		const page = sheets();
		const [picture, block] = [page.picture(600, look), solid(page, 445)];
		page.write(ink(page, 890), page.box('figure', {}, {}, page.picture(115)), picture, block, page.words(20));
		const { closed, tries, report } = seen(page);
		assert.deepEqual([closed, tries], [[[2, 'gave'], [1, 'picture']], [[0.731, 600, true]]]);
		assert.deepEqual([report.grown.length, report.grown[0].sheet, report.grown[0].el, report.grown[0].from], [1, 2, '/div[2]', 0.73]);
		assert.ok(Math.abs(report.grown[0].to - 0.905) < 0.0015, `${report.grown[0].to}`);
		assert.deepEqual([written(picture), drawnAt(page, picture).map((px) => Math.round(px * 10) / 10), page.where(block)], [style, drawn, { first: 2, last: 2, top: drawn[1], bottom: foot }]);
	}
});

test('the room for it is read under the block while the two stand on one sheet; once the block stands on another, or goes on over the edge, under the picture and what hangs under that', () => {
	/** A page where a picture of 600 px gave for `under`, asked again after the text above it is `height` px high: [what it has again, how high it stands, where it ends]. */
	const later = (under, height, holder = (page, picture) => picture) => {
		const page = sheets();
		const [above, picture] = [ink(page, 100), page.picture(600)];
		page.write(above, holder(page, picture), under(page), page.words(20));
		const args = [new Map(), { tries: 0 }];
		assert.deepEqual(seen(page, ...args).closed, [[1, 'gave']]);
		page.looks.get(above).height = height;
		const { report, calls } = seen(page, ...args);
		return [(report.grown || []).map(({ el, from, to }) => [el, from, to]), heights(page)[0], page.where(picture).bottom, calls.at(-1)];
	};
	// A block of 407 px: 492 / 600 = 0.82, 491 px, and 100 + 491 + 407 = 998. With 90 px of text there are 2 more under it: nothing worth a layout.
	assert.deepEqual(later((page) => solid(page, 407), 90), [[], 491, 581, 'holes']);
	// With 40 px 60 more: down to 12 px above the foot there are 50, and 541 / 491 of 0.82 are 0.903, 540 px; the block stands with it, 40 + 540 + 407 = 987.
	assert.deepEqual(later((page) => solid(page, 407), 40), [[['/div[2]', 0.82, 0.903]], 540, 580, 'grow']);
	// With 420 the block goes to the next sheet. Under the picture 1000 - 12 - 911 = 77 are free: 568 / 491 of 0.82 are 0.948, 567 px. (On the block's own sheet there would be
	// room for the whole of it: 1020 px down.)
	assert.deepEqual(later((page) => solid(page, 407), 420), [[['/img[1]', 0.82, 0.948]], 567, 987, 'grow']);
	// In a box that ends 30 px under it: 462 / 600 = 0.77, and 100 + 462 + 30 + 407 = 999. Under the same text 1000 - 12 - 912 = 76 are free: 538 / 462 of 0.77 are 0.896, 537 px, over the 30.
	const boxed = (page, picture) => page.box('figure', {}, { padBottom: 30 }, picture);
	assert.deepEqual(later((page) => solid(page, 407), 420, boxed), [[['/img[1]', 0.77, 0.896]], 537, 957, 'grow']);
	// A listing of 20 lines, 420 px, for which it gave 121 (0.798, 478 px): under 250 px of text it misses its sheet by 148, over a quarter of the sheet, and is let break, as the picture
	// has given. Its lines go on over the edge whatever the picture takes, and that has its own size again.
	assert.deepEqual(later((page) => page.listing(20), 250), [[['/img[1]', 0.8, 1]], 600, 850, 'grow']);
});

test('a picture of the block itself is asked for its size only while the block stands on one sheet: not where it goes on over the edge, and not where it has no box', () => {
	// A figure, a picture of 300 px over a line, misses the 300 px that are left by 20: (300 - 20 - 12) / 300 = 0.893, 267 px. Then the text above it is 200 px shorter.
	const later = (change) => {
		const page = sheets();
		const [above, picture, line] = [ink(page, 700), page.picture(300), page.words(1)];
		const block = page.box('figure', {}, {}, picture, line);
		page.write(above, block, page.words(20));
		const args = [new Map(), { tries: 0 }];
		assert.deepEqual(seen(page, ...args).report.closed.map(({ sheet, scale }) => [sheet, scale]), [[1, 0.89]]);
		page.looks.get(above).height = 500;
		change(page.looks.get(block), page.looks.get(line));
		const { report, calls } = seen(page, ...args);
		return [(report.grown || []).map(({ from, to }) => [from, to]), calls];
	};
	assert.deepEqual(later(() => {}), [[[0.89, 1]], ['holes', 'grow']]);
	assert.deepEqual(later((block, line) => { block.whole = false; line.lines = 30; }), [[], ['holes']], 'over the edge');
	assert.deepEqual(later((block) => { block.through = true; }), [[], ['holes']], 'without a box');
});

test('a picture that gave keeps its share where its own size would send the block away again, however often the page is asked', () => {
	const page = sheets();
	const [picture, block] = [page.picture(600), solid(page, 367)];
	page.write(ink(page, 100), picture, block, page.words(20));
	const [gaveUp, spent] = [new Map(), { tries: 0 }];
	// 68 of 600 px: 0.88667, 531 px, and 100 + 531 + 367 = 998
	assert.deepEqual(seen(page, gaveUp, spent).tries, [[0.886, 600, true]]);
	const stands = () => [picture.getAttribute(FITTED), page.where(picture), page.where(block)];
	const once = stands();
	assert.deepEqual(once, ['89', { first: 1, last: 1, top: 100, bottom: 631 }, { first: 1, last: 1, top: 631, bottom: 998 }]);
	for (let asking = 2; asking <= 4; asking += 1) {
		const { report, tries } = seen(page, gaveUp, spent);
		assert.deepEqual([report, tries, stands()], [{ before: 0, closed: [], left: [] }, [], once], `asking ${asking}`);
	}
});

test('a picture that gave is asked for its size again only where there is room under the block that came back', () => {
	const page = sheets();
	page.write(ink(page, 100), page.picture(600), solid(page, 367), page.words(20));
	// (2 px are left under the block, and 12 stay free: there is nothing to give back)
	assert.deepEqual(seen(page).calls, ['holes', 'fit', 'holes']);
});

// ---------------------------------------------------------------- what is asked of it and not done

test('a frame that may give more than 0.28 of the sheet is asked for as much', { todo: 'holes.js > lookAt: a picture above is looked for only where the block misses by no more than 0.28 of a sheet, the most that one of a whole sheet has to give at 0.72 (FIT_MIN). A frame is asked for its own smallest share, and may have more' }, () => {
	// 40 px, a frame of 700 px that lets its picture go to half its size, and a block that misses the 260 px left by 279: 420 / 700 = 0.6. By 290: 409 / 700 = 0.58429.
	const gives = (short) => {
		const page = sheets();
		page.write(ink(page, 40), framed(page, 700, 0.5), solid(page, 260 + short));
		return seen(page).tries;
	};
	assert.deepEqual(gives(279), [[0.6, 700, true]]);
	assert.deepEqual(gives(290), [[0.584, 700, true]]);
});

test('a picture whose padding its sides leave out gives what the block misses by, however wide the padding is', { todo: 'holes.js > ownSize, drawSmaller: the share is reckoned on the box, padding and all, and written on the sides without it, and the padding keeps its size. From 24 px of it on, here, that is more than the px to spare' }, () => {
	// 600 px with 50 of padding above and below are 500 of its own: 0.953 of them is 476, and 576 with the padding. 100 + 576 + 327 = 1003: 3 px too many, a try in vain, and the hole stays.
	for (const pad of [10, 23, 24, 50]) assert.deepEqual(seen(oneAbove({ pad })[0]).closed, [[1, 'gave']], `${pad} px`);
});

test('a listing that may break stays whole for a picture only where the page has no hole more for it', { todo: 'holes.js > closeHoles: the repair is judged by the hole\'s own sheet alone (giveRoom), as every hole\'s is. The header promises no more; the pages by lot asked: on 110 of 24960 the block comes back whole and a sheet after it, which its rest had filled, ends as a hole nothing helps, on as many sheets' }, () => {
	// A picture of 400 px and a listing of 30 lines, 620 px, that misses its sheet by 20. Let break, 24 of its lines stay, down to 890; the last six, 130 px, stand on sheet 2
	// over 35 lines of text, 830 px, and a block of 900 is sheet 3: no hole. With the picture at 0.947 the listing is whole, sheet 2 is the text alone, 700 px: a hole.
	const make = (above) => {
		const page = sheets();
		page.write(above(page), page.listing(30), page.words(35), solid(page, 900));
		return [page, seen(page)];
	};
	const [broken, before] = make((page) => ink(page, 400));
	assert.deepEqual([before.closed, before.report.left, broken.feet()], [[[1, 'released']], [], [0.11, 0.17]]);
	const [page, now] = make((one) => one.picture(400));
	assert.equal(page.count(), broken.count());
	assert.deepEqual(now.report.left.map((one) => [one.sheet, one.empty]), []);
});

// ---------------------------------------------------------------- whole pages

/** A page by its blocks: ['words', lines], ['picture', height], ['heading', its words and id], ['piece', height], and the closing lines. */
function pageOf(blocks, options) {
	const p = paper(options);
	for (const [kind, size] of blocks) {
		if (kind === 'picture') p.picture(size, { width: 300 });
		else if (kind === 'heading') p.heading(size, size);
		else p[kind](size);
	}
	p.colophon();
	return p;
}

/** The same blocks with a block of one piece in the stead of each picture. */
const bare = (blocks) => blocks.map(([kind, size]) => [kind === 'picture' ? 'piece' : kind, size]);

const two = (value) => Math.round(value * 100) / 100;

/** Settles a page: how it ends, what the steps 'last-sheet' and 'spaces' said of it (null: nothing), and the height of each of its pictures. */
function settled(p, deps = {}) {
	const from = p.log.read().steps.length;
	const result = settle(p.ctx, { measure: p.measure, ...deps });
	const { steps, issues } = p.log.read();
	assert.deepEqual([issues, result.exact, result.converged], [[], true, true]);
	const said = (name) => (steps.slice(from).find((step) => step.name === name) || { data: null }).data;
	const { used } = p.lay();
	return {
		result, used: used.map(two), spaces: result.spaces || 1, last: said('last-sheet'), step: said('spaces'),
		closed: result.holes.closed.map((one) => [one.sheet, how(one), ...('gave' in one ? [one.gave] : [])]), left: result.holes.left.map(({ sheet, empty }) => [sheet, empty]),
		heights: Array.from(p.doc.querySelectorAll('img')).map((picture) => p.sizeOf(picture).height),
	};
}
const ends = ({ used, spaces, closed, left, heights: tall }) => ({ used, spaces, closed, left, heights: tall });

/** The pages of this part, each reckoned at its test. */
const PAGES = {
	// the page the repair was made for: a diagram, then a heading and what it holds
	reference: [['words', 1], ['picture', 607], ['heading', 'one'], ['piece', 188], ['words', 40]],
	// only the spaces at 0.92 leave the picture as much to give as it may
	spaces: [['words', 1], ['picture', 600], ['piece', 404], ['words', 40]],
	// smaller spaces save the last sheet and open a hole, which the picture closes
	factor: [['words', 6], ['picture', 528], ['piece', 258], ['words', 28]],
	// a last sheet of three lines: the picture that has given gives no more, and one that has not does
	given: [['words', 1], ['picture', 600], ['piece', 241], ['words', 3]],
	other: [['picture', 312], ['picture', 308], ['piece', 262], ['words', 1]],
};

test('a diagram of 607 px, then a heading and a block that miss the sheet by 27 px: the diagram stands at 0.953 of its size, and the page has a sheet less, at its own spaces: smaller ones do not do without the diagram', () => {
	// 20 + 12 + 607 = 639 px: 240 are free, 0.273 of the sheet. The heading is 26.67 + 40.8 + 10.67, the block 188: 266.13.
	// Under them on the second sheet 31 of the 40 lines, 40.8 + 10.67 + 188 + 12 + 620; nine and the closing lines on a third.
	const without = settled(pageOf(bare(PAGES.reference)));
	assert.deepEqual(ends(without), { used: [639, 871.47, 246.67], spaces: 1, closed: [], left: [[1, 0.27]], heights: [] });
	assert.deepEqual(without.step.tried.map(({ holes }) => holes), [1, 1], 'smaller spaces do not close it');
	// 28 px of 607: 579 / 607 = 0.95387; 0.953 are 578.47. 20 + 12 + 578 + 78.13 + 188 = 876.13; 800 + 66.67 on the second.
	const page = pageOf(PAGES.reference);
	const now = settled(page);
	assert.deepEqual(ends(now), { used: [876.13, 866.67], spaces: 1, closed: [[1, 'gave', 0.95]], left: [], heights: [578] });
	// The diagram is no part of the block that missed the sheet, so the page is asked whether smaller spaces do without it. They do not, as on the page that has no picture: a
	// sheet more, and the hole. The page stays, and nothing of the two tries is left on it.
	const { why, ...step } = now.step;
	assert.deepEqual([step, now.last], [{ holes: 0, sheets: 2, tried: [{ factor: 0.92, sheets: 3, holes: 1 }, { factor: 0.85, sheets: 3, holes: 1 }], kept: false }, null]);
	assert.equal(page.html.style.cssText, '');
	// (the ground of the tests that settle a page without such a picture, t3-paper.mjs > withoutGivers: the diagram stands as it is, and the block goes)
	const alone = withoutGivers(() => settled(pageOf(PAGES.reference)));
	assert.deepEqual(ends(alone), { used: [639, 871.47, 246.67], spaces: 1, closed: [], left: [[1, 0.27]], heights: [607] });
});

test('smaller spaces are tried where the picture cannot give enough from the page\'s own, and the first from which it can are kept; once it has given, spaces are tried without it', () => {
	// A line, a picture of 600 px, the block. The picture may give 168 px, 432 are left. The block of b px misses its sheet by b + 12 - 247 = b - 235, and one more is asked:
	// 402 is the most. At 0.92 a line is 19.365 and a space 11.04, 248.6 px are free: b - 237 in whole px, so 404 is; at 0.85, 18.818, 10.2 and 249.98: b - 239, so 406 is.
	// Under the block that is left out stand 23 lines, 17 and the closing lines on a third sheet.
	// (402: the picture gives from the page's own spaces, and both factors are tried without it: the block misses its sheet by 162 px and more. 403, 404: it gives at 0.92, so 0.85 is
	// tried without it.)
	const table = [
		[402, 1, 2, [[0.92, 3, 1], [0.85, 3, 1]]],
		[403, 0.92, 2, [[0.92, 2, 0], [0.85, 3, 1]]],
		[404, 0.92, 2, [[0.92, 2, 0], [0.85, 3, 1]]],
		[405, 0.85, 2, [[0.92, 3, 1], [0.85, 2, 0]]],
		[406, 0.85, 2, [[0.92, 3, 1], [0.85, 2, 0]]],
		[407, 1, 3, [[0.92, 3, 1], [0.85, 3, 1]]],
	];
	for (const [height, spaces, count, tried] of table) {
		const now = settled(pageOf([['words', 1], ['picture', 600], ['piece', height], ['words', 40]]));
		const closed = count === 2;
		assert.deepEqual([now.spaces, now.used.length, now.closed, now.left, now.heights], [spaces, count, closed ? [[1, 'gave', 0.72]] : [], closed ? [] : [[1, 0.28]], [closed ? 432 : 600]], `${height} px`);
		assert.deepEqual(now.step && now.step.tried.map(({ factor, sheets: on, holes }) => [factor, on, holes]), tried, `${height} px`);
	}
});

test('a last sheet that smaller spaces save is not given up for the hole they open, where the picture closes that one', () => {
	// Six lines and a picture of 528 px: 660 px, a short foot (0.249) before a block of 258, which is asked for by its own picture alone and has none. Sheet 2 is the block and 26 of
	// the 28 lines, 790; the last two stand over the closing lines, 106.67. They want 17.67 px and 10 to spare, of which the closing lines give 14.67. The spaces at 0.85 save
	// the sheet with 34.9 px gained: 1 - 0.15 * 13 / 34.9 = 0.944, and 0.94 is tried: 258 + 11.28 + 28 * 19.523 + 52 = 867.9.
	// But from those spaces sheet 1 ends 117.14 + 11.28 + 528 = 656.42 px down: 0.253 of it is empty, a hole.
	const without = settled(pageOf(bare(PAGES.factor)));
	assert.deepEqual(ends(without), { used: [660, 790, 106.67], spaces: 1, closed: [], left: [], heights: [] });
	assert.deepEqual([without.last.saved, without.last.why], [false, 'it saves a sheet and leaves a hole']);
	// The block misses by 258 + 11.28 - 222.58 = 46.7: 48 of 528 px, 0.909, 479 px. 117.14 + 11.28 + 479 + 11.28 + 258 = 876.7, and 546.65 + 66.67 on the last sheet.
	const now = settled(pageOf(PAGES.factor));
	assert.deepEqual(ends(now), { used: [876.7, 613.31], spaces: 0.94, closed: [[1, 'gave', 0.91]], left: [], heights: [479] });
	assert.deepEqual([now.last.saved, now.last.factor, now.last.to], [true, 0.94, 2]);
	// (0.92 and 0.85 do no better without the picture: the block misses its sheet there by 47 px and more, for a hole again)
	assert.deepEqual([now.step.tried, now.step.kept], [[{ factor: 0.92, sheets: 2, holes: 1 }, { factor: 0.85, sheets: 2, holes: 1 }], false]);
});

test('a picture that gave for a hole gives nothing for the last sheet, whatever it could; another of its sheet does', () => {
	// A line, a picture of 600 px, a block of 241 that misses its sheet by 6, one px more than the two spaces can give: 593 / 600 = 0.98833, 592 px, and 877 px are used. Three lines
	// and the closing lines are left, 126.67: with the space above them, less 2 px free and 14.67 that the closing lines give, 122 and 4 to spare. The picture could give
	// them at 0.787, and has given. (That costs a sheet. Before a picture above a block was asked, the hole was closed from the spaces at 0.92, and then the picture
	// saved the last sheet: one sheet.)
	const now = settled(pageOf(PAGES.given));
	assert.deepEqual(ends(now), { used: [877, 126.67], spaces: 1, closed: [[1, 'gave', 0.99]], left: [], heights: [592] });
	assert.deepEqual([now.last.saved, now.last.why, 'tried' in now.last], [false, 'more than the sheets before could give', false]);
	// (Smaller spaces do without it, and have the picture whole again: 0.01 of its size, which is not worth other spaces.)
	assert.deepEqual([now.step.tried, now.step.kept], [[{ factor: 0.92, sheets: 2, holes: 0 }, { factor: 0.85, sheets: 2, holes: 0 }], false]);
	// The same sheet with a picture of 592 px from the start, that no hole has asked: 466 / 592 = 0.78716, 465 px, and 20 + 12 + 465 + 12 + 241 + 12 + 60 + 12 + 40 = 874.
	const fresh = settled(pageOf([['words', 1], ['picture', 592], ['piece', 241], ['words', 3]]));
	assert.deepEqual([ends(fresh), fresh.last.saved, fresh.last.scale], [{ used: [874], spaces: 1, closed: [], left: [], heights: [465] }, true, 0.787]);
	// Two pictures, 632 px with their space, and a block of 262 that misses by 27: the taller gives, 284 / 312 = 0.91026, 283 px. The last sheet is a line and the closing lines, 86.67: it asks for 86,
	// and has them of the other, 222 / 308 = 0.72078, 221 px: 283 + 12 + 221 + 12 + 262 + 12 + 20 + 12 + 40 = 874.
	const other = settled(pageOf(PAGES.other));
	assert.deepEqual([ends(other), other.last.saved, other.last.scale], [{ used: [874], spaces: 1, closed: [[1, 'gave', 0.91]], left: [], heights: [283, 221] }, true, 0.72]);
});

test('counted again from its notes a page is the same page, in this stay and in the next, and leaving gives it back to the letter', () => {
	for (const [name, blocks] of Object.entries(PAGES)) {
		const p = pageOf(blocks);
		const fresh = wholePage(p.doc);
		const first = settled(p);
		assert.ok(first.closed.some(([, by]) => by === 'gave'), `${name}: a picture gives on it`);
		const once = wholePage(p.doc);
		assert.notEqual(once, fresh);
		const same = (how2) => {
			const next = settled(p);
			assert.deepEqual([next.result.again, next.result.measures, next.last, next.step], [true, 2, null, null], `${name}, ${how2}: nothing is tried again`);
			assert.deepEqual([ends(next), wholePage(p.doc) === once], [ends(first), true], `${name}, ${how2}`);
		};
		same('in this stay');
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc) === fresh, true, `${name}: left`);
		p.ctx = p.view.contextFor({ paper: 'letter' });
		same('in the next');
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc) === fresh, true, `${name}: left once more`);
		// and settled afresh, by the way it takes when nothing is known of it, it is that page too
		p.ctx = p.view.contextFor({ paper: 'letter' });
		assert.deepEqual([ends(settled(p, { again: false })), wholePage(p.doc) === once], [ends(first), true], `${name}: afresh`);
	}
});

test('a picture that gives for a block costs its page no sheet that smaller spaces and the same picture would save', { todo: 'lastsheet.js > fewerHoles: a try is held against the page that stands by the sheets its steps leave. Only the page that is kept is asked about its last sheet (settle.js), which no try is that has as many sheets and pictures that lose as much. By lot 2 pages of 24960 have a sheet more for it than before a picture above gave' }, () => {
	// The page `given` above: two sheets, and the last sheet's own step may not ask the picture that gave. From spaces at 0.92 the two spaces close the hole, two sheets again; and the picture, which has
	// given nothing there, saves the last one.
	assert.equal(settled(pageOf(PAGES.given)).used.length, 1);
});
