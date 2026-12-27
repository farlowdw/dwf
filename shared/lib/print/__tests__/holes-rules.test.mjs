/**
 * holes-rules.test.mjs: the rules of the hole repairs (../measure/holes.js), each promise of its header and of
 * its functions' comments on a page that lays itself out (t5-sheets.mjs): how far a picture may be drawn
 * smaller, what a squeeze gives and takes, what must stay with a block at a sheet's foot, when a listing or a
 * box is let break, in what order all this is tried, what it may cost, why a hole is left, and that a page
 * nothing helped is the page it was, to the letter. How often the page is looked at is holes.test.mjs; whole
 * made-up pages are holes-pages.test.mjs.
 *
 * TESTS MARKED todo
 *   Each says what a comment promises and the module does not do. It runs and fails, which does not fail the
 *   file; the reason names the line of holes.js (as of commit 483ccc2). When the module does it, the test
 *   passes: take the mark off then.
 *
 * HOW TO CHANGE IT
 *   A sheet is 1000 px, a line 20. ink() is what stands on the sheet before the block that moved: `ink(page,
 *   600)` leaves a hole of 0.4. A picture's need is (room - what stands with it - 12) / its height, and the
 *   numbers in the tests are worked out from that; at its smallest share a picture is tried where 3 px are
 *   left under it instead of the 12 (holes.js: FOOT_LEAST), and a squeeze where 1 px is (SQUEEZE_SLACK).
 *   page.tries reads, for each try, the marks on the page at that moment ('picture 74, spaces 75').
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { NEAR, SQUEEZE_MOST, closeHoles, drawSmaller, feetFor, leastOf, tailPicture, triesFor } from '../measure/holes.js';
import { LINE, sheets } from './t5-sheets.mjs';

/** A block of text exactly `height` px tall. */
const ink = (page, height, look = {}) => page.box('div', {}, { height, ...look }, 'Words.');

/** Text that stays whole, so many px tall. */
const solid = (page, height, look = {}) => page.box('div', { 'data-pe-solid': '' }, { height, ...look }, 'Text kept whole.');

/** A figure around a picture (and what else is given). */
const figure = (page, picture, look = {}, ...more) => page.box('figure', {}, look, picture, ...more);

/** `count` paragraphs of five lines (100 px), 20 px under each. */
const paragraphs = (page, count, lines = 5) => Array.from({ length: count }, () => page.words(lines, { below: 20 }));

/** Every inline style on the page: { element: { property: value } } as [name, property, value]. */
function stylesOf(page) {
	const found = [];
	for (const el of page.text.querySelectorAll('*')) {
		for (const part of el.style.cssText.split(';').map((one) => one.trim()).filter(Boolean)) {
			const at = part.indexOf(':');
			found.push([el, part.slice(0, at).trim(), part.slice(at + 1).trim()]);
		}
	}
	return found;
}

/** Runs the repairs and says whether they left the page exactly as it was. */
function runs(page, ...args) {
	const was = page.still();
	const report = page.run(...args);
	return { report, same: page.still() === was };
}

/* ------------------------------------------------------------------------------ how far a picture may go */

/** A hole as leastOf() reads it: a picture that sizes itself and whose detail allows anything. */
const asked = (empty, more = {}) => ({ near: false, empty, frame: null, least: 0.72, floor: 0, ...more });

test('leastOf: the picture of a short foot keeps nine tenths of its size, whatever its frame or its detail would allow', () => {
	for (const least of [undefined, null, 0, 0.51, 0.72]) {
		for (const floor of [undefined, null, 0, 0.3]) assert.equal(leastOf(asked(0.2, { near: true, least, floor })), 0.9);
	}
	assert.equal(leastOf(asked(0.2, { near: true, frame: {}, least: 0.95 })), 0.95, 'a frame that asks for more gets it');
});

test('leastOf: up to a hole of 30% of the sheet a picture keeps 0.72 of its size', () => {
	for (const empty of [0.25, 0.26, 0.29, 0.3]) assert.equal(leastOf(asked(empty)), 0.72);
	assert.equal(leastOf(asked(0.3, { least: undefined })), 0.72, 'a hole that names no least is held to the same');
});

test('leastOf: from 30% on the smallest share goes down evenly, to 0.6 at half a sheet and no further', () => {
	const expected = [[0.31, 0.714], [0.35, 0.69], [0.4, 0.66], [0.45, 0.63], [0.5, 0.6], [0.51, 0.6], [0.8, 0.6], [1, 0.6]];
	for (const [empty, least] of expected) assert.ok(Math.abs(leastOf(asked(empty)) - least) < 1e-9, `${empty}: ${leastOf(asked(empty))}, not ${least}`);
	let before = 0.72;
	for (let k = 25; k <= 100; k += 1) {
		const least = leastOf(asked(k / 100));
		assert.ok(least <= before + 1e-12 && least >= 0.6, `a larger hole never asks for a larger share: ${k}%`);
		before = least;
	}
});

test('leastOf: a picture never goes under the share at which its own detail stays legible, and one that is past it already keeps 0.72', () => {
	assert.equal(leastOf(asked(0.6, { floor: 0.65 })), 0.65);
	assert.ok(Math.abs(leastOf(asked(0.4, { floor: 0.65 })) - 0.66) < 1e-9, 'the hole allows less than the detail does');
	assert.equal(leastOf(asked(0.6, { floor: 0.6 })), 0.6);
	for (const floor of [0.72, 0.9, 1, 1.67]) assert.equal(leastOf(asked(0.6, { floor })), 0.72);
});

test('leastOf: a framed picture goes by the least of its frame alone, and where the detail was not read the hole lets nothing go further', () => {
	for (const least of [0.51, 0.72, 0.8]) assert.equal(leastOf(asked(0.9, { frame: {}, least })), least);
	for (const floor of [null, undefined]) assert.equal(leastOf(asked(0.9, { floor })), 0.72);
});

test('triesFor and feetFor: a light page has 28 tries and its short feet 14 of them, a heavy one fewer by what a try costs there', () => {
	// [elements, sheets]: nothing, a page of ten sheets, a deck of 140 sheets of cards, 67 and 82 sheets of formulas, more than any page has
	const pages = [[0, 0], [17000, 10], [27000, 140], [94000, 67], [160000, 82], [1e6, 100], [Infinity, 1]];
	assert.deepEqual(pages.map(([elements, sheets]) => triesFor(elements, sheets)), [28, 28, 16, 17, 13, 4, 4]);
	assert.deepEqual(pages.map(([elements, sheets]) => feetFor(elements, sheets)), [14, 14, 7, 7, 5, 2, 2]);
	assert.deepEqual([triesFor(5000), feetFor(5000)], [28, 14], 'asked without the sheets');
	for (const sheets of [1, 40, 140]) {
		let before = [28, 14];
		for (let elements = 0; elements < 400000; elements += 1000) {
			const [tries, feet] = [triesFor(elements, sheets), feetFor(elements, sheets)];
			assert.ok(Number.isInteger(tries) && tries <= before[0] && tries >= 4, `${elements} elements: ${tries}`);
			assert.ok(Number.isInteger(feet) && feet <= before[1] && feet >= 2 && feet < tries, `${elements} elements: ${feet} for the feet of ${tries}`);
			before = [tries, feet];
		}
	}
	for (let sheets = 1; sheets < 400; sheets += 7) assert.ok(triesFor(30000, sheets + 7) <= triesFor(30000, sheets), `${sheets} sheets`);
});

/* --------------------------------------------------------------------------- what is a hole, what a short foot */

/** What the first look sees: [share empty, short foot or not] for each sheet it lists. */
const firstLook = (page) => page.step().looks[0].map((one) => [one.empty, Boolean(one.near)]);

test('more than a quarter of a sheet empty is a hole, more than a tenth a short foot, and less is a foot like any other', () => {
	const seen = (foot) => {
		const page = sheets();
		page.write(ink(page, foot), solid(page, 950));
		const { before } = page.run();
		return [before, firstLook(page)];
	};
	assert.deepEqual(seen(749), [1, [[0.25, false]]]);
	assert.deepEqual(seen(750), [0, [[0.25, true]]]);
	assert.deepEqual(seen(899), [0, [[0.1, true]]]);
	assert.deepEqual(seen(900), [0, []]);
	assert.equal(NEAR, 0.1);
});

test('a short foot nothing closes is not listed, and a hole nothing closes is', () => {
	const page = sheets();
	// (sheet 1 ends 200 px short, sheet 2 700)
	page.write(ink(page, 800), solid(page, 300), solid(page, 900));
	const { report, same } = runs(page);
	assert.equal(report.before, 1);
	assert.deepEqual(report.left, [{ sheet: 2, empty: 0.7, kind: 'short text', need: null, el: '/div[3]', why: 'cannot-shrink', room: 700, lead: 0, short: 200 }]);
	assert.deepEqual(report.closed, []);
	assert.ok(same);
});

test('a box that goes on is stretched to the sheet\'s foot, and the hole in it is told from its ink', () => {
	const page = sheets();
	const picture = page.picture(800);
	const box = page.box('div', { class: 'theme-admonition', 'data-pe-tall': '' }, { padTop: 10, padBottom: 10 }, page.words(5, { below: 20 }), picture);
	page.write(ink(page, 100), box);
	assert.deepEqual(page.read(() => box.getClientRects().map((r) => r.height)), [900, 810], 'the box says the first sheet is full');
	const { report } = runs(page);
	// 1000 - 210 of ink = 790 of room; 20 above the picture, 10 of the box under it, 12 kept free.
	assert.deepEqual(report.closed.map(({ sheet, empty, need, scale }) => [sheet, empty, need, scale]), [[1, 0.79, 0.935, 0.94]]);
	assert.equal(page.count(), 1);
});

test('the last sheet is no hole, however little stands on it', () => {
	const page = sheets();
	page.write(ink(page, 950), ink(page, 100));
	assert.deepEqual(page.run(), { before: 0, closed: [], left: [] });
	const one = sheets();
	one.write(ink(one, 100));
	assert.deepEqual(one.run(), { before: 0, closed: [], left: [] });
});

test('only what draws is ink: the hidden twin of a formula, a style and a script are not', () => {
	const ends = (tag, attributes) => {
		const page = sheets();
		// (as tall as a whole sheet's text, and out of the flow, as the hidden twin is)
		page.write(ink(page, 500), page.box('p', {}, { height: 40 }, page.box(tag, attributes, { absolute: true, height: 480 }, 'x = 1')), solid(page, 600));
		return firstLook((page.run(), page));
	};
	assert.deepEqual(ends('span', { class: 'katex-mathml' }), [[0.5, false]]);
	assert.deepEqual(ends('style', {}), [[0.5, false]]);
	assert.deepEqual(ends('script', {}), [[0.5, false]]);
	assert.deepEqual(ends('span', { class: 'katex-html' }), [], 'what is seen counts: that sheet is full');
});

test('a rule, a formula, a canvas, a film and an embedded page are ink as a picture is; a drawing inside a drawing says nothing of its own', () => {
	const ends = (make) => {
		const page = sheets();
		page.write(ink(page, 500), make(page), solid(page, 600));
		return firstLook((page.run(), page));
	};
	for (const [tag, attributes] of [['hr', {}], ['span', { class: 'katex-display' }], ['canvas', {}], ['video', {}], ['iframe', {}], ['img', {}], ['svg', {}]]) {
		assert.deepEqual(ends((page) => page.box(tag, attributes, { above: 100, height: 200 })), [[0.2, true]], tag);
	}
	assert.deepEqual(ends((page) => page.box('div', {}, { above: 100, height: 200 })), [[0.5, false]], 'an empty box is none');
	assert.deepEqual(ends((page) => {
		const drawing = page.drawing(200);
		const inner = page.drawing(200);
		drawing.appendChild(inner);
		inner.getClientRects = () => [{ ...drawing.getBoundingClientRect(), height: 450, bottom: drawing.getBoundingClientRect().top + 450 }];
		return drawing;
	}), [[0.3, false]], 'what of it lies outside is not drawn');
});

test('what stands beside the text in its article is ink too, and so are words in no element of their own', () => {
	const page = sheets();
	page.write(ink(page, 500), solid(page, 600));
	page.run();
	assert.deepEqual(firstLook(page), [[0.5, false]]);
	const beside = page.box('div', {}, { absolute: true, height: 880 }, 'Beside the text.');
	page.text.parentElement.insertBefore(beside, page.text);
	page.run();
	assert.deepEqual(firstLook(page), [[0.12, true]]);
	beside.remove();
	// (The layout here knows no such words: where they stand is said to it. On a page of its own, before its
	// first look: an enter has one Range, made when it is first asked for.)
	const other = sheets();
	other.write(ink(other, 500), solid(other, 600));
	const loose = other.doc.createTextNode('Loose words.');
	other.text.appendChild(loose);
	const real = other.doc.createRange;
	other.doc.createRange = () => {
		const range = real();
		let one = null;
		return {
			selectNodeContents: (node) => range.selectNodeContents(one = node),
			getClientRects: () => (one === loose ? [{ ...other.text.children[0].getClientRects()[0], height: 700, bottom: other.text.children[0].getClientRects()[0].top + 700 }] : range.getClientRects()),
		};
	};
	other.run();
	assert.deepEqual(firstLook(other), [[0.3, false]]);
});

test('the text of a part is read only while its columns are not known to be full, last part first; all of it on a page wider than its sheets', () => {
	const reads = (cut) => {
		const page = sheets();
		// Four full sheets of five paragraphs each, and a fifth.
		const words = Array.from({ length: 25 }, () => page.words(10));
		page.write(words);
		page.api.cut = cut;
		const real = page.doc.createRange;
		const read = [];
		page.doc.createRange = () => {
			const range = real();
			return { ...range, selectNodeContents: (node) => { read.push(words.indexOf(node.parentElement)); range.selectNodeContents(node); } };
		};
		page.run();
		return read;
	};
	assert.deepEqual(reads(false), [24, 19, 14, 9, 4]);
	assert.deepEqual(reads(true), Array.from({ length: 25 }, (_, k) => 24 - k));
});

test('a landscape sheet and the sheet before one are not looked at: the break is the unit\'s own', () => {
	const made = (attributes) => {
		const page = sheets();
		page.write(ink(page, 300), page.box('div', attributes, { height: 500, before: 'page' }, 'A wide table.'), ink(page, 300, { before: 'page' }), solid(page, 800), page.words(5));
		return page.run().left.map((one) => [one.sheet, one.why]);
	};
	assert.deepEqual(made({ class: 'pe-land', 'data-pe-gen': '' }), [[3, 'cannot-shrink']], 'the sheet after it is a sheet like any other');
	// (without the mark the same two sheets end before breaks the page asks for, and are no holes either)
	assert.deepEqual(made({ 'data-pe-gen': '' }), [[3, 'cannot-shrink']], 'the same page without the mark');
});

test('a sheet that ends before a break the page asked for is no hole, however empty: nothing is listed and nothing tried', () => {
	// (It was listed as a hole with no block. With each section on a new sheet every section's end then counted among the
	// holes left: closeHoles took a short foot's repair back for "a hole more" where a section's last sheet had only grown
	// emptier, and lastsheet.js weighed a sheet saved against it.)
	const page = sheets();
	page.write(ink(page, 300), page.box('h2', {}, { height: 40, before: 'page' }, 'A chapter'), page.words(20));
	const { report, same } = runs(page);
	assert.deepEqual(report, { before: 0, closed: [], left: [] });
	assert.deepEqual(page.calls, ['holes']);
	assert.ok(same);
	// (the same sheet without the break: the heading is no whole block, and the hole has none to name)
	const free = sheets();
	free.write(ink(free, 300), free.box('h2', {}, { height: 40, after: 'avoid' }, 'A chapter'), solid(free, 700), free.words(20));
	assert.deepEqual(free.run().left.map((one) => [one.sheet, one.empty]), [[1, 0.7]]);
});

test('the block that moved is the outermost one that stays whole, and its picture the one in it', () => {
	const page = sheets();
	const outer = page.box('details', { 'data-pe-whole': '' }, { padTop: 10, padBottom: 10 }, page.box('p', { 'data-pe-figure': '' }, {}, page.picture(450)));
	page.write(ink(page, 600), page.box('section', {}, {}, outer), page.words(20));
	const [hole] = (page.run(new Map(), { tries: 0, most: 0 }), page.step().looks[0]);
	assert.deepEqual([hole.el, hole.kind, hole.need], ['/details[1]', 'picture', 0.818]);
});

test('the title block, the colophon and a button\'s sign are no cause of a hole', () => {
	for (const make of [
		(page) => page.box('div', { class: 'pe-colophon' }, {}, page.drawing(300)),
		(page) => page.box('div', { class: 'pe-mast' }, {}, page.picture(300)),
		(page) => page.box('button', {}, {}, page.drawing(300)),
	]) {
		const page = sheets();
		page.write(ink(page, 740), make(page));
		assert.equal(page.count(), 2);
		assert.deepEqual(page.run().left.map((one) => one.why), ['no-block']);
	}
});

test('a block is the cause of the hole before its sheet however far down it starts, but for the last strip of the sheet', () => {
	// (LEAD_MOST, 0.95 of a sheet. It was half a sheet: a block under 501 px of text held to it was no cause, the hole told as
	// 'no-block' and nothing tried.)
	const cause = (above, lead, tall) => {
		const page = sheets();
		// (what stands above the block is held to it, and goes over with it)
		page.write(ink(page, above), ink(page, lead, { after: 'avoid' }), solid(page, tall));
		return page.run().left[0].why;
	};
	assert.equal(cause(400, 501, 200), 'cannot-shrink');
	assert.equal(cause(40, 950, 40), 'cannot-shrink');
	assert.equal(cause(40, 951, 40), 'no-block');
});

test('a whole block of no height prints nothing and is no cause of a hole: the first one after it that would not have fitted is', () => {
	// (Sheet 1 has 300 px left. 310 px of text held to what follows go over with it: under them nothing fits that room,
	// not even a block of no height, so it would be the first that did not, had it a place at all.)
	const cause = (...empty) => {
		const page = sheets();
		page.write(ink(page, 700), ink(page, 310, { after: 'avoid' }), ...empty.map((attributes) => page.box('div', attributes, { height: 0, after: 'avoid' })), solid(page, 500));
		assert.equal(page.count(), 2);
		const [{ el, kind, short }] = page.run().left;
		return { el, kind, short };
	};
	// (310 + 500 - 300)
	assert.deepEqual(cause(), { el: '/div[3]', kind: 'short text', short: 510 });
	assert.deepEqual(cause({ 'data-pe-solid': '' }), { el: '/div[4]', kind: 'short text', short: 510 });
	assert.deepEqual(cause({ 'data-pe-whole': '' }, { 'data-pe-solid': '' }), { el: '/div[5]', kind: 'short text', short: 510 });
	// (one px of height, and it is a block like any other)
	const page = sheets();
	page.write(ink(page, 700), ink(page, 310, { after: 'avoid' }), page.box('div', { 'data-pe-solid': '' }, { height: 1, after: 'avoid' }), solid(page, 500));
	assert.equal(page.run().left[0].el, '/div[3]');
});

test('a page whose first look fails is left alone and reports nothing', () => {
	const page = sheets();
	page.write(ink(page, 300), figure(page, page.picture(720)));
	page.fails = () => true;
	const { report, same } = runs(page);
	assert.deepEqual(report, { before: 0, closed: [], left: [] });
	assert.deepEqual(page.calls, ['holes']);
	assert.ok(same);
	assert.deepEqual(page.step().tried, []);
});

test('the report names the kind of block that moved', () => {
	const kindOf = (make) => {
		const page = sheets();
		page.write(ink(page, 600), make(page));
		return page.run(new Map(), { tries: 0, most: 0 }).left[0].kind;
	};
	const kinds = {
		picture: (page) => figure(page, page.picture(900)),
		formula: (page) => page.box('span', { class: 'katex-display' }, { height: 500 }, 'E = mc'),
		'short listing': (page) => page.listing(30),
		'box kept whole': (page) => page.box('div', { class: 'theme-admonition' }, { padTop: 10, padBottom: 10 }, page.words(24)),
		'table or whole box': (page) => page.box('blockquote', { 'data-pe-whole': '' }, {}, page.words(24)),
		'short text': (page) => solid(page, 500),
		figure: (page) => page.box('figure', {}, {}, page.words(24)),
	};
	for (const [kind, make] of Object.entries(kinds)) assert.equal(kindOf(make), kind);
});

test('the report holds facts and no elements', () => {
	const page = sheets();
	page.write(ink(page, 600), figure(page, page.picture(900)), figure(page, page.picture(450)), solid(page, 900));
	const { report } = runs(page);
	assert.ok(report.closed.length + report.left.length >= 2);
	assert.deepEqual(JSON.parse(JSON.stringify(report)), report);
	assert.deepEqual(JSON.parse(JSON.stringify(page.step())), page.step(), 'nor does the log');
});

/* -------------------------------------------------------------------------------- a picture drawn smaller */

test('a picture comes back with its heading and its caption, and twelve px stay free under them', () => {
	const page = sheets();
	const heading = page.box('h2', {}, { height: 40, above: 30, below: 10, after: 'avoid' }, 'A heading');
	const picture = page.picture(720);
	const caption = page.box('figcaption', {}, { lines: 1, above: 6 }, 'What it shows.');
	const block = figure(page, picture, {}, caption);
	page.write(ink(page, 300, { below: 20 }), heading, block, page.words(20));
	const { report } = runs(page);
	// 700 of room; the heading's 30 px above it (at the sheet's head they took no room), 50 of heading, 26 of caption, 12 free.
	assert.deepEqual(report.closed, [{ sheet: 1, empty: 0.7, kind: 'picture', need: 0.808, el: '/figure[1]', scale: 0.81 }]);
	assert.deepEqual(page.calls, ['holes', 'fit', 'holes']);
	assert.equal(page.where(heading).first, 1);
	assert.deepEqual(page.where(block), { first: 1, last: 1, top: 380, bottom: 987 });
	const drawn = Object.fromEntries(stylesOf(page).map(([, property, value]) => [property, value]));
	assert.deepEqual(drawn, { width: '484px !important', height: '581px !important', 'max-width': 'none !important', 'max-height': 'none !important' });
	assert.equal(picture.getAttribute('data-pe-fitted'), '81');
});

test('the space that would stand above what moved is reckoned with it, though at the head of a sheet it takes no room', () => {
	/** The px reckoned with a picture of 500 px that opens the second sheet, 600 px of ink before it. */
	const reckoned = (make) => {
		const page = sheets();
		page.write(make(page, page.picture(500)));
		page.run(new Map(), { tries: 0, most: 0 });
		return Math.round(400 - 12 - page.step().looks[0][0].need * 500);
	};
	assert.equal(reckoned((page, picture) => [ink(page, 600), figure(page, picture)]), 0);
	assert.equal(reckoned((page, picture) => [ink(page, 600), figure(page, picture, { above: 30 })]), 30, 'its own');
	assert.equal(reckoned((page, picture) => [ink(page, 600, { below: 24 }), figure(page, picture, { above: 10 })]), 24, 'the one under what stands before it, where it is the larger');
	assert.equal(reckoned((page, picture) => [ink(page, 600, { below: 24 }), page.box('section', { 'data-pe-whole': '' }, { above: 10 }, page.box('div', {}, {}, figure(page, picture, { above: 40 })))]), 40, 'a first child\'s, that runs out through boxes open above');
	assert.equal(reckoned((page, picture) => [ink(page, 600, { below: 24 }), page.box('blockquote', { 'data-pe-whole': '' }, { above: 10, padTop: 8 }, figure(page, picture, { above: 40 }))]), 24 + 8 + 40, 'inside a box closed above the 40 px stand in the layout already');
	assert.equal(reckoned((page, picture) => [ink(page, 600, { below: 24 }), page.box('div', { 'data-pe-hide': '' }, { none: true, below: 50 }, 'Not on paper.'), figure(page, picture)]), 24, 'what is not on paper stands before nothing');
	assert.equal(reckoned((page, picture) => [ink(page, 600), page.box('section', { 'data-pe-whole': '' }, {}, page.box('div', {}, { row: true }, page.box('div', {}, { above: 12 }, picture)))]), 12, 'things side by side keep their spaces in the layout');
	assert.equal(reckoned((page, picture) => [ink(page, 480), page.box('figure', { class: 'pe-doc', 'data-pe-gen': '' }, { above: 20, whole: false }, page.box('div', { class: 'pe-doc-card' }, { height: 100 }, 'A card.'), page.box('div', { class: 'pe-doc-page' }, { above: 15 }, picture))]), 15, 'inside a box of the edition\'s own that goes on');
});

test('a picture\'s own inline style is still there once it is drawn smaller, and is as it was when no share held it', () => {
	const style = 'border: 0; max-height: 40em; width: 100%';
	const page = sheets();
	const picture = page.picture(720, {}, { style });
	page.write(ink(page, 300), figure(page, picture));
	page.looks.get(picture).width = 600;
	// (the layout reads px only: the author's width is told to it through the look)
	picture.style.setProperty('width', '600px');
	const was = page.still();
	page.fails = (why) => why === 'fit';
	assert.equal(page.run().left[0].why, 'did-not-stay');
	assert.equal(page.still(), was);
	page.fails = null;
	assert.equal(page.run().closed.length, 1);
	assert.equal(picture.style.getPropertyValue('border'), '0');
	assert.equal(picture.style.getPropertyValue('width'), '573px');
	page.ctx.ledger.restore();
	assert.equal(page.still(), was);
});

test('a picture under sixty px, or a drawing with no view box, is no picture to draw smaller', () => {
	const left = (make) => {
		const page = sheets();
		page.write(ink(page, 600), make(page));
		const { report, same } = runs(page);
		assert.deepEqual(page.calls, ['holes']);
		assert.ok(same);
		return [report.left[0].kind, report.left[0].why, report.left[0].need];
	};
	assert.deepEqual(left((page) => figure(page, page.picture(59), {}, solid(page, 500))), ['figure', 'cannot-shrink', null]);
	assert.deepEqual(left((page) => figure(page, page.picture(60), {}, solid(page, 500))), ['picture', 'too-small', -1.867]);
	assert.deepEqual(left((page) => page.drawing(450, {}, { view: null })), ['svg', 'cannot-shrink', null]);
	assert.deepEqual(left((page) => page.drawing(450, {}, { view: [0, 0] })), ['svg', 'cannot-shrink', null]);
	const formula = (page) => page.box('span', { class: 'katex' }, {}, page.drawing(80));
	assert.deepEqual(left((page) => page.box('figure', {}, {}, page.box('div', {}, { height: 500 }, 'Words.'), formula(page))), ['figure', 'cannot-shrink', null], 'nor are the strokes of a formula in the text');
});

test('the picture of a short foot is drawn smaller down to nine tenths of its size and no further, by counted tries', () => {
	const shut = (height) => {
		const page = sheets();
		page.write(ink(page, 800), figure(page, page.picture(height)), page.words(20));
		const spent = { tries: 0 };
		const { report, same } = runs(page, new Map(), spent);
		assert.deepEqual([report.before, report.left], [0, []], 'a short foot is no hole');
		return [report.closed.map(({ near, need, scale }) => [near, need, scale]), spent.tries, same];
	};
	assert.deepEqual(shut(201), [[[true, 0.935, 0.94]], 1, false]);
	assert.deepEqual(shut(208), [[[true, 0.904, 0.9]], 1, false]);
	assert.deepEqual(shut(211), [[[true, 0.891, 0.9]], 1, false], 'at nine tenths it stands 10 px from the foot, where it keeps 12 at 0.891');
	assert.deepEqual(shut(219), [[[true, 0.858, 0.9]], 1, false], 'and 3 px are enough');
	assert.deepEqual(shut(220), [[], 0, true], 'at nine tenths it would stand closer than 3 px');
});

test('a short foot is left alone once the settle has had its tries', () => {
	const page = sheets();
	page.write(ink(page, 800), figure(page, page.picture(201)), page.words(20));
	const spent = { tries: 2, most: 2 };
	const { report, same } = runs(page, new Map(), spent);
	assert.deepEqual([page.calls, spent.tries, report, same], [['holes'], 2, { before: 0, closed: [], left: [] }, true]);
});

test('a hole\'s picture is not tried under 0.72 of its size where its own detail allows no more', () => {
	const shut = (height) => {
		const page = sheets();
		page.write(ink(page, 500), figure(page, page.picture(height)));
		return page.run();
	};
	// 500 of room, 12 kept free: 488 px. At its smallest share 3 px are enough: 497.
	assert.deepEqual(shut(677).closed.map((one) => one.scale), [0.72]);
	assert.deepEqual(shut(690).closed.map(({ need, scale }) => [need, scale]), [[0.707, 0.72]], 'it keeps 12 px only under 0.72: drawn at 0.72, with 4 px left');
	const { closed, left } = shut(691);
	assert.deepEqual([closed, left[0].need, left[0].why], [[], 0.706, 'too-small']);
});

/* ----------------------------------------------------------------------- what of a picture stays legible */

/**
 * A sheet `empty` of whose height is left before a picture that needs `need` of its size to come back:
 * what became of it, as [scale, why]. `make(page, height)` makes the picture.
 */
function goes(empty, need, make, look) {
	const page = sheets();
	const picture = make(page, Math.floor((empty * 1000 - 12) / need));
	page.write(ink(page, 1000 - Math.round(empty * 1000)), look ? look(page, picture) : figure(page, picture));
	const { report, same } = runs(page);
	assert.equal(same, report.closed.length === 0);
	const one = report.closed[0] || report.left[0];
	assert.ok(Math.abs(one.need - need) < 0.0015, `the page was made for a need of ${need}, not ${one.need}`);
	return one.why || one.scale;
}

test('a drawing without type goes as far as the hole lets it: lines and shapes read at any size', () => {
	const plain = (page, height) => page.drawing(height);
	assert.equal(goes(0.6, 0.62, plain), 0.62);
	assert.equal(goes(0.6, 0.595, plain), 0.6, 'at its smallest share it stands a little closer to the foot');
	assert.equal(goes(0.6, 0.59, plain), 'too-small');
	assert.equal(goes(0.4, 0.67, plain), 0.67);
	assert.equal(goes(0.4, 0.65, plain), 0.66, 'a hole of 0.4 lets it go to 0.66');
	assert.equal(goes(0.4, 0.64, plain), 'too-small');
	assert.equal(goes(0.3, 0.7, plain), 0.72, 'and one of 0.3 no further than 0.72');
	assert.equal(goes(0.3, 0.69, plain), 'too-small');
});

test('a drawing\'s smallest type stays seven px tall as drawn: its size times the drawing\'s own scale', () => {
	// Drawn at half its own size: type of 22 is 11 px tall, and goes to 7/11 = 0.636.
	const half = (...type) => (page, height) => page.drawing(height, {}, { view: [1200, height * 2], type });
	assert.equal(goes(0.6, 0.65, half(40, 22)), 0.65);
	assert.equal(goes(0.6, 0.62, half(40, 22)), 'too-small');
	assert.equal(goes(0.6, 0.62, half(40, 24)), 0.62, 'type of 24 is 12 px: down to 0.583');
	assert.equal(goes(0.6, 0.7, half(16)), 'too-small', 'type of 16 is 8 px: nothing under 0.72');
	assert.equal(goes(0.6, 0.73, half(6)), 0.73, 'type that is too small already takes nothing from what every picture may do');
});

test('a drawing\'s scale is the smaller of its two: it is drawn whole inside its box', () => {
	const viewed = (across, down) => (page, height) => page.drawing(height, {}, { view: [600 * across, height * down], type: [11] });
	assert.equal(goes(0.6, 0.65, viewed(1, 1)), 0.65);
	assert.equal(goes(0.6, 0.65, viewed(2, 1)), 'too-small');
	assert.equal(goes(0.6, 0.65, viewed(1, 2)), 'too-small');
});

test('the type of a drawing is looked for in its spans and in the text set inside it as a page is', () => {
	const drawn = (inside) => (page, height) => {
		const picture = page.drawing(height, {}, { type: [30] });
		picture.appendChild(inside(page));
		return picture;
	};
	const label = (page, type) => page.box('div', {}, { type }, 'Label');
	assert.equal(goes(0.6, 0.62, drawn((page) => page.box('text', {}, { type: 30 }, page.box('tspan', {}, { type: 11 }, 'small')))), 'too-small');
	assert.equal(goes(0.6, 0.62, drawn((page) => page.box('text', {}, { type: 30 }, page.box('tspan', {}, { type: 12 }, 'small')))), 0.62);
	assert.equal(goes(0.6, 0.62, drawn((page) => page.box('foreignObject', {}, {}, label(page, 11)))), 'too-small');
	assert.equal(goes(0.6, 0.62, drawn((page) => page.box('foreignObject', {}, {}, label(page, 12)))), 0.62);
});

test('of a drawing with very many labels the first three hundred are read', () => {
	const page = sheets();
	const type = Array.from({ length: 400 }, (_, k) => (k < 300 ? 20 : 3));
	const picture = page.drawing(948, {}, { type });
	page.write(ink(page, 400), figure(page, picture));
	const real = page.win.getComputedStyle;
	let read = 0;
	page.win.getComputedStyle = (el) => {
		if (el.localName === 'text') read += 1;
		return real(el);
	};
	assert.deepEqual(page.run().closed.map((one) => one.scale), [0.62]);
	assert.equal(read, 300);
});

test('a photograph keeps half of its own pixels across, and one that did not load keeps 0.72', () => {
	// Drawn 600 px across.
	const photo = (natural) => (page, height) => page.picture(height, {}, { natural });
	assert.equal(goes(0.6, 0.62, photo(600)), 0.62);
	assert.equal(goes(0.6, 0.66, photo(780)), 0.66, 'half of 780 px is 0.65 of what is drawn');
	assert.equal(goes(0.6, 0.63, photo(780)), 'too-small');
	assert.equal(goes(0.6, 0.7, photo(1200)), 'too-small', 'two pixels to one: half of them already');
	assert.equal(goes(0.6, 0.7, photo(0)), 'too-small');
	assert.equal(goes(0.6, 0.7, photo(undefined)), 'too-small');
	assert.equal(goes(0.6, 0.73, photo(0)), 0.73);
});

test('a picture\'s detail is read only for a hole of more than 30% whose picture needs less than 0.72', () => {
	const reads = (empty, need, look) => {
		let count = 0;
		goes(empty, need, (page, height) => {
			const picture = page.picture(height);
			Object.defineProperty(picture, 'naturalWidth', { get: () => (count += 1) && 1200 });
			return picture;
		}, look);
		return count;
	};
	assert.ok(reads(0.6, 0.71) > 0);
	assert.ok(reads(0.31, 0.71) > 0);
	assert.equal(reads(0.6, 0.72), 0, 'it needs no more than any picture may do');
	assert.equal(reads(0.3, 0.71), 0, 'the hole is too small to matter');
	const framed = (page, picture) => page.box('div', { 'data-pe-whole': '', 'data-pe-frame': '--h' }, {}, picture);
	assert.equal(reads(0.6, 0.71, framed), 0, 'a frame says its own least');
	const page = sheets();
	const picture = page.picture(400);
	Object.defineProperty(picture, 'naturalWidth', { get: () => assert.fail('read for a short foot') });
	page.write(ink(page, 800), figure(page, picture));
	assert.deepEqual(page.run(), { before: 0, closed: [], left: [] });
});

/* ------------------------------------------------------------------------- a picture sized by its frame */

/** A document's page on paper: its picture takes its height from the frame's property. `least`: the frame's own. */
const paper = (page, height, { least, attributes = {} } = {}) => {
	const vars = least === undefined ? {} : { vars: { '--pe-fit-min': String(least) } };
	return page.box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h', ...attributes }, vars, page.picture(height), page.box('span', {}, { height: 14, above: 6 }, 'Page 1'));
};

test('a framed picture is drawn smaller through its frame: the property and the mark go on the frame, and the picture is not touched', () => {
	const page = sheets();
	const frame = paper(page, 600, { least: 0.51 });
	page.write(ink(page, 600), frame);
	const { report } = runs(page);
	// 400 of room, 20 of the frame's own line, 12 free: 368 of 600.
	assert.deepEqual(report.closed.map(({ need, scale }) => [need, scale]), [[0.613, 0.61]]);
	assert.deepEqual(stylesOf(page).map(([el, property, value]) => [el === frame, property, value]), [[true, '--pe-doc-h', '367px']]);
	assert.equal(frame.getAttribute('data-pe-fitted'), '61');
	assert.equal(frame.children[0].hasAttribute('data-pe-fitted'), false);
	assert.deepEqual(page.where(frame), { first: 1, last: 1, top: 600, bottom: 987 });
});

test('a frame\'s own least holds at any hole, up or down, and one that says nothing usable is held to 0.72', () => {
	const why = (least, height = 600) => {
		const page = sheets();
		page.write(ink(page, 600), paper(page, height, { least }));
		const { closed, left } = page.run();
		return closed.length ? closed[0].scale : left[0].why;
	};
	assert.equal(why(0.6), 0.61);
	assert.equal(why(0.62), 0.62, 'at its least it stands 8 px from the foot');
	assert.equal(why(0.63), 'too-small');
	for (const said of [undefined, 0, -0.5, 1.5, 'none', '']) assert.equal(why(said), 'too-small', `--pe-fit-min: ${said}`);
	assert.equal(why(1, 390), 'too-small', 'a page that must stay as large as life');
	assert.equal(why(1.5, 390), 0.94, 'more than its whole size is no least');
	assert.equal(why(undefined, 390), 0.94);
});

test('a frame that names no property leaves its picture to size itself', () => {
	const page = sheets();
	const frame = paper(page, 450, { attributes: { 'data-pe-frame': '' } });
	page.write(ink(page, 600), frame);
	assert.deepEqual(page.run().closed.map((one) => one.scale), [0.82]);
	assert.equal(frame.hasAttribute('data-pe-fitted'), false);
	assert.equal(frame.children[0].getAttribute('data-pe-fitted'), '82');
});

test('the page a frame holds goes no further for a large hole than the frame says', () => {
	const page = sheets();
	const drawing = page.drawing(880);
	page.write(ink(page, 400), page.box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h' }, {}, drawing));
	const { report, same } = runs(page);
	assert.deepEqual([report.left[0].need, report.left[0].why, same], [0.668, 'too-small', true], 'a drawing that sizes itself goes to 0.6 there');
});

/* ------------------------------------------------------------------------------------------ the squeeze */

test('a sheet is squeezed as much as the block misses by: only the spaces change, all at one share, and it says so', () => {
	const page = sheets();
	const words = paragraphs(page, 6);
	const block = solid(page, 295, { below: 20 });
	page.write(words, block, page.words(20));
	const spent = { tries: 0 };
	const { report } = runs(page, new Map(), spent);
	// It misses by 15 px; six spaces of 20: (120 - 15 - 1) / 120 = 0.867, tried 0.03 under that.
	assert.deepEqual(report.closed, [{ sheet: 1, empty: 0.3, kind: 'short text', need: null, el: '/div[1]', squeeze: 0.83 }]);
	assert.deepEqual(stylesOf(page).map(([el, property, value]) => [[...words, block].indexOf(el), property, value]), [0, 1, 2, 3, 4, 5, 6].map((k) => [k, 'margin-bottom', '16.6px !important']));
	assert.equal(block.getAttribute('data-pe-squeezed'), '83');
	assert.deepEqual([page.where(block).first, Math.round(page.where(block).bottom * 10) / 10], [1, 994.6]);
	assert.equal(spent.tries, 1);
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze', share: 0.83, of: 120, short: 15, stays: true }]);
});

test('the room under a tab panel that ends its sheet is squeezed by its own name, which the stylesheet reads whether the room stands as margin or as padding', () => {
	// holes.js > drawSpaces: with the block the squeeze brings back the next panel may come back too, and the mark
	// goes; a margin written on the panel then stood under the whole padding, and the hole told closed stood open.
	const page = sheets();
	const words = paragraphs(page, 6);
	words[2].setAttribute('data-pe-tab-end', '');
	const block = solid(page, 295, { below: 20 });
	page.write(words, block, page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.closed.map((one) => one.squeeze), [0.83]);
	assert.deepEqual(
		stylesOf(page).map(([el, property, value]) => [[...words, block].indexOf(el), property, value]),
		[0, 1, 2, 3, 4, 5, 6].map((k) => (k === 2 ? [k, '--pe-panel-room', '16.6px'] : [k, 'margin-bottom', '16.6px !important'])),
	);
	assert.deepEqual([page.where(block).first, Math.round(page.where(block).bottom * 10) / 10], [1, 994.6], 'and the block stands where it does with six margins');
});

test('the space below a heading gives as every other, and still lets the room a later round may give the heading be taken back', () => {
	const page = sheets();
	const words = paragraphs(page, 5);
	const heading = page.box('h3', {}, { height: 100, below: 20 }, 'A heading');
	page.write(words.slice(0, 4), heading, words[4], solid(page, 295), page.words(20));
	assert.deepEqual(page.run().closed.map((one) => one.squeeze), [0.83]);
	assert.equal(heading.style.getPropertyValue('margin-bottom'), 'calc(16.6px - var(--pe-need, 0px))', 'a plain length stood against the stylesheet, which gives the room back by this margin: 167 px of blank paper under a heading');
	assert.equal(heading.style.getPropertyPriority('margin-bottom'), 'important');
	assert.equal(words[0].style.getPropertyValue('margin-bottom'), '16.6px', 'nothing else is ever given room below it');
	const levels = readFileSync(new URL('../../../css/print/_headings.scss', import.meta.url), 'utf8').match(/^.*\[data-pe-need\] \{.*$/gm);
	assert.equal(levels.length, 4);
	for (const rule of levels) assert.match(rule, /padding-bottom: var\(--pe-need\); margin-bottom: calc\(var\(--pe-h\d-below\) - var\(--pe-need\)\) !important;/, 'the same sum as in the stylesheet, by the same name');
});

test('a block that misses by next to nothing takes next to nothing of the spaces', () => {
	const page = sheets();
	page.write(Array.from({ length: 14 }, () => page.words(1, { below: 20 })), solid(page, 442), page.words(20));
	// 2 px of 280: 0.98, tried 0.03 under that.
	assert.deepEqual(page.run().closed.map((one) => one.squeeze), [0.95]);
});

test('no space is drawn under three quarters of its size: a block that misses by more is not tried', () => {
	const shut = (miss) => {
		const page = sheets();
		page.write(paragraphs(page, 6), solid(page, 280 + miss));
		const spent = { tries: 0 };
		return [runs(page, new Map(), spent), page, spent.tries];
	};
	// Six spaces of 20 give 30 px at most, of which one is left over at the foot.
	const [{ report }, page, tries] = shut(29);
	assert.deepEqual([report.closed.map((one) => one.squeeze), tries], [[SQUEEZE_MOST], 1]);
	assert.ok(stylesOf(page).every(([, , value]) => value === '15px !important'));
	const [more, after, none] = shut(30);
	assert.deepEqual([more.report.left.map((one) => one.why), none, more.same], [['cannot-shrink'], 0, true]);
	assert.deepEqual(after.calls, ['holes']);
});

/** Six paragraphs 20 px apart and a block that misses by 15 px; the paragraphs are `more` px taller once a try has changed the page. */
function surprised(more) {
	const page = sheets();
	const words = paragraphs(page, 6);
	page.looks.get(words[5]).swells = more;
	const block = solid(page, 295);
	page.write(words, block, page.words(20));
	return { page, words, block };
}

test('a squeeze that fails is tried once more at three quarters, where its first share was well above that', () => {
	const { page, words, block } = surprised(8);
	const spent = { tries: 0 };
	const { report } = runs(page, new Map(), spent);
	// 0.83 gives 20.4 px of the 23 it now takes, 0.75 gives 30.
	assert.deepEqual(page.tries, ['spaces 83', 'spaces 75']);
	assert.deepEqual([report.closed.map((one) => one.squeeze), spent.tries], [[0.75], 2]);
	assert.deepEqual(page.where(block), { first: 1, last: 1, top: 698, bottom: 993 });
	assert.deepEqual(stylesOf(page).map(([el, property, value]) => [words.indexOf(el), property, value]), words.map((_, k) => [k, 'margin-bottom', '15px !important']), 'the first try left nothing behind');
});

test('a squeeze that holds at neither share leaves the page as it was, and one is not tried a second time when no try is left', () => {
	for (const [more, most, tries] of [[20, 14, ['spaces 83', 'spaces 75']], [8, 1, ['spaces 83']], [8, 0, []]]) {
		const { page } = surprised(more);
		const spent = { tries: 0, most };
		const { report, same } = runs(page, new Map(), spent);
		assert.deepEqual([page.tries, spent.tries, same, report.closed, report.left.map((one) => one.sheet)], [tries, tries.length, true, [], [1]]);
	}
});

test('a squeeze whose first share stood just above three quarters is not tried again there', () => {
	const page = sheets();
	const words = paragraphs(page, 6);
	page.looks.get(words[5]).swells = 10;
	page.write(words, solid(page, 302));
	const { same } = runs(page);
	assert.deepEqual([page.tries, same], [['spaces 77'], true]);
});

test('a squeeze leaves alone what is set as it is: the edition\'s own blocks, listings, pictures and tables inside, and what stands out of the flow', () => {
	const page = sheets();
	const inner = () => [page.words(1, { above: 8, below: 8 }), page.words(1, { above: 8, below: 8 })];
	const own = page.box('nav', { 'data-pe-gen': '' }, { below: 20 }, ...inner());
	const listing = page.box('div', { class: 'theme-code-block' }, { below: 20 }, ...inner());
	const table = page.box('table', {}, { below: 20 }, ...inner());
	const picture = figure(page, page.picture(100), { below: 20 }, page.words(1, { above: 8 }));
	const words = page.words(5, { below: 20 }, {});
	words.appendChild(page.box('strong', {}, { none: true, above: 5, below: 5 }, 'bold'));
	const badge = page.box('div', {}, { absolute: true, above: 9, below: 9 }, 'out of the flow');
	const outer = [own, listing, table, picture, words];
	page.write(badge, outer);
	const foot = page.where(words).bottom;
	const block = solid(page, 1000 - foot - 20 + 10);
	page.write(block, page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.closed.map((one) => typeof one.squeeze), ['number']);
	assert.deepEqual(stylesOf(page).map(([el, property]) => [outer.indexOf(el), property]), outer.map((_, k) => [k, 'margin-bottom']));
});

test('only what begins on the hole\'s sheet is drawn closer: a block that goes on from the sheet before keeps its spaces', () => {
	const page = sheets();
	const over = page.words(10, { above: 40, below: 20 });
	const words = paragraphs(page, 5);
	page.write(paragraphs(page, 7), over, words, solid(page, 335));
	assert.deepEqual(page.where(over), { first: 1, last: 2, top: 860, bottom: 60 });
	const { report } = runs(page);
	assert.deepEqual(report.closed.map(({ sheet }) => sheet), [2]);
	assert.equal(page.step().tried[0].of, 100, 'five spaces of 20 on the second sheet');
	assert.deepEqual(stylesOf(page).map(([el, property]) => [words.indexOf(el), property]), words.map((_, k) => [k, 'margin-bottom']));
});

/** Px of a page that are space between its blocks, down to the block that moved, from the layout itself: all on one endless sheet, with its spaces and without. `build(page)` returns that block. */
function trueSpaces(build) {
	const page = sheets({ high: 1e6 });
	const block = build(page);
	const full = page.where(block).bottom;
	for (const look of page.looks.values()) Object.assign(look, { above: 0, below: 0 });
	return full - page.where(block).bottom;
}

/** What a squeeze reckons the spaces at: `of` in the log. `before(page)` writes what stands on the sheets before. */
function reckonedSpaces(build, before = null) {
	const page = sheets();
	if (before) before(page);
	build(page);
	page.run();
	const { tried } = page.step();
	assert.ok(tried.length > 0 && tried[0].of > 0, 'the page was made for a squeeze');
	return tried[0].of;
}

const SHAPES = {
	'two spaces that meet, the larger of them': (page) => {
		const block = solid(page, 308, { above: 30 });
		page.write(page.words(10, { below: 20 }), page.words(10, { above: 34, below: 16 }), page.words(11, { above: 12, below: 10 }), block);
		return block;
	},
	'a first child\'s space that runs out above its box, over the box\'s own': (page) => {
		const block = solid(page, 290);
		page.write(page.words(10), page.box('div', {}, { above: 10 }, page.words(10, { above: 40, below: 20 }), page.words(9)), page.words(2, { above: 20, below: 20 }), block);
		return block;
	},
	'the spaces inside a box closed above and below': (page) => {
		const block = solid(page, 275);
		page.write(page.words(10, { below: 20 }), page.box('div', { 'data-pe-tall': '', class: 'theme-admonition' }, { padTop: 10, padBottom: 10, above: 14, below: 24 }, page.words(8, { above: 12, below: 20 }), page.words(10, { below: 18 })), page.words(2, { below: 20 }), block);
		return block;
	},
	'the spaces inside a box with nothing but a rule above and below': (page) => {
		const block = solid(page, 275);
		page.write(page.words(10, { below: 20 }), page.box('div', { 'data-pe-tall': '' }, { ruleTop: 2, ruleBottom: 2, above: 14, below: 24 }, page.words(9, { above: 12, below: 20 }), page.words(10, { below: 18 })), page.words(2, { below: 20 }), block);
		return block;
	},
	'two spaces that meet across something that is not on paper': (page) => {
		const block = solid(page, 290);
		const hidden = () => page.box('div', { 'data-pe-hide': '' }, { none: true }, 'Not on paper.');
		page.write(page.words(10, { below: 20 }), hidden(), page.words(10, { below: 20 }), hidden(), page.words(13, { below: 20 }), hidden(), block);
		return block;
	},
	'the spaces inside the block that moved': (page) => {
		const block = page.box('blockquote', { 'data-pe-whole': '' }, { padTop: 10, padBottom: 10, above: 20 }, page.words(5, { below: 20 }), page.words(5, { below: 20 }), page.words(3, { below: 20 }));
		page.write(page.words(16, { below: 20 }), page.words(16, { below: 20 }), block);
		return block;
	},
};

for (const [shape, build] of Object.entries(SHAPES)) {
	test(`a squeeze reckons the spaces as they collapse: ${shape}`, () => {
		assert.equal(reckonedSpaces(build), trueSpaces(build));
	});
}

test('the spaces one squeeze of a settle drew smaller give nothing to the next', () => {
	const page = sheets();
	const words = paragraphs(page, 7);
	const block = solid(page, 181);
	page.write(words, block, page.words(40));
	const gaveUp = new Map();
	const spent = { tries: 0 };
	assert.deepEqual(page.run(gaveUp, spent).closed.map((one) => one.squeeze), [0.81]);
	// The first paragraph grows by a line, as when a number is written into it: the block goes over again.
	page.looks.get(words[0]).lines += 1;
	assert.equal(page.where(block).first, 2);
	const { report, same } = runs(page, gaveUp, spent);
	assert.deepEqual([report.closed, page.calls, same], [[], ['holes'], true]);
	assert.equal(words[0].style.getPropertyValue('margin-bottom'), '16.2px');
});

/* ------------------------------------------------------- a picture and the sheet's spaces, both a little */

/** A sheet of six paragraphs (700 px of ink, 120 of spaces with the one above the figure), then a picture. */
function bothPage(height, { picture = (page) => page.picture(height), foot = null } = {}) {
	const page = sheets();
	const words = paragraphs(page, 6);
	const drawn = picture(page);
	page.write(words, foot || [], figure(page, drawn), page.words(20));
	return { page, words, picture: drawn };
}

test('a picture that misses its smallest share by little stays with the sheet\'s spaces at three quarters: one counted try, both reported', () => {
	const { page, words, picture } = bothPage(386);
	const spent = { tries: 0 };
	const { report } = runs(page, new Map(), spent);
	// It needs (300 - 20 - 12) / 386 = 0.694, and 0.718 with only 3 px under it: under 0.72 either way. The
	// spaces give 29 px, so 0.769, and the first share stands 0.03 under that.
	assert.deepEqual(report.closed, [{ sheet: 1, empty: 0.3, kind: 'picture', need: 0.694, el: '/figure[1]', scale: 0.73, squeeze: 0.75 }]);
	assert.deepEqual([page.calls, page.tries, spent.tries], [['holes', 'fit', 'holes'], ['spaces 75, picture 73'], 1]);
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'squeeze and fit', share: 0.75, scale: 0.73, of: 120, stays: true }]);
	assert.ok(words.every((one) => one.style.getPropertyValue('margin-bottom') === '15px'));
	assert.equal(picture.style.getPropertyValue('height'), '281px');
	assert.ok(words.every((one) => one.hasAttribute('data-pe-given')), 'the page says which spaces have given what they can');
});

test('where the spaces cannot give what the picture misses either, nothing is tried', () => {
	// 29 px from the spaces, and 3 px under the picture at its smallest share: 300 - 20 - 3 + 29 = 306 px for it.
	const enough = bothPage(402).page;
	assert.deepEqual(enough.run().closed.map(({ scale, squeeze }) => [scale, squeeze]), [[0.72, 0.75]]);
	const { page } = bothPage(440);
	const { report, same } = runs(page);
	assert.deepEqual([page.calls, report.left[0].why, same], [['holes'], 'too-small', true]);
	// (306 of 425 is 0.72, 306 of 426 is not)
	assert.deepEqual([bothPage(425), bothPage(426)].map((one) => one.page.run().closed.length), [1, 0]);
});

test('a picture tried with the spaces is drawn a little smaller, however much the spaces give', () => {
	const page = sheets();
	const picture = page.picture(150);
	const box = page.box('div', { class: 'theme-admonition' }, {}, picture, page.words(12, { above: 20 }));
	page.write(Array.from({ length: 13 }, () => page.words(1, { below: 20 })), ink(page, 118), box);
	page.fails = (why) => why === 'fit';
	const drawn = [];
	page.before = (why) => why === 'fit' && drawn.push(picture.style.getPropertyValue('height'));
	const { report, same } = runs(page);
	// It needs 0.6 (0.66 with 3 px under it) and the 69 px of the spaces are near half of it: more than its whole size. (The spaces alone come first.)
	assert.deepEqual([report.left[0].need, drawn[0], drawn.find(Boolean), same], [0.6, '', '149px', true]);
});

test('a picture held beside a frame as tall is not tried with the spaces either', () => {
	const frames = (page, ...heights) => page.box('figure', { class: 'pe-anim' }, {}, page.box('div', { class: 'pe-anim-frames' }, { row: true }, ...heights.map((height) => page.box('div', { class: 'pe-anim-frame' }, {}, page.picture(height)))));
	const tried = (...heights) => {
		const page = sheets();
		page.write(paragraphs(page, 6), frames(page, ...heights), page.words(20));
		page.run();
		return page.tries;
	};
	assert.deepEqual(tried(386, 200), ['spaces 75, picture 73']);
	assert.deepEqual(tried(386, 386), []);
});

/**
 * Twelve lines and a paragraph 20 px apart, and a picture that needs 0.68 of its size: 0.78 with the 62 px the
 * spaces give, so 0.75 is tried first. The paragraph is `more` px taller once a try has changed the page.
 */
function twoShares(more, height = 600) {
	const page = sheets();
	const picture = page.picture(height);
	page.write(Array.from({ length: 12 }, () => page.words(1, { below: 20 })), page.words(4, { below: 20, swells: more }), figure(page, picture), page.words(20));
	return { page, picture };
}

test('where the first share does not hold, the picture and the spaces are tried once more at the smallest share', () => {
	const { page, picture } = twoShares(45);
	const spent = { tries: 0 };
	const { report } = runs(page, new Map(), spent);
	assert.deepEqual(page.tries, ['spaces 75, picture 75', 'spaces 75, picture 72']);
	assert.deepEqual(report.closed.map(({ need, scale, squeeze }) => [need, scale, squeeze]), [[0.68, 0.72, 0.75]]);
	assert.equal(spent.tries, 2);
	assert.equal(picture.style.getPropertyValue('height'), '432px');
});

test('where neither share holds, the page is as it was and the hole is left as too small', () => {
	const { page } = twoShares(60);
	const spent = { tries: 0 };
	const { report, same } = runs(page, new Map(), spent);
	assert.deepEqual([page.tries.length, spent.tries, report.closed, report.left.map((one) => one.why)], [2, 2, [], ['too-small']]);
	assert.ok(same, 'spaces and picture both');
	assert.equal(page.text.children[0].hasAttribute('data-pe-given'), false, 'and the spaces still have all to give');
});

test('a picture and the spaces are tried together only while tries are left, the second time too', () => {
	for (const [most, tries] of [[0, 0], [1, 1], [2, 2], [3, 2]]) {
		const { page } = twoShares(60);
		const spent = { tries: 0, most };
		const { same } = runs(page, new Map(), spent);
		assert.deepEqual([page.tries.length, spent.tries, same], [tries, tries, true]);
	}
});

test('a short foot is not closed by a picture and the spaces together', () => {
	const page = sheets();
	page.write(paragraphs(page, 7), figure(page, page.picture(195)), page.words(20));
	const { report, same } = runs(page);
	// It needs 0.759 and the spaces could give it 0.16 of its size more; they cannot do it alone.
	assert.deepEqual([page.step().looks[0][0].near, page.step().looks[0][0].need], [true, 0.759]);
	assert.deepEqual([page.calls, report, same], [['holes'], { before: 0, closed: [], left: [] }, true]);
});

test('a framed picture and the spaces: the frame\'s least holds, and the frame\'s property is what is written', () => {
	const page = sheets();
	const frame = paper(page, 500, { least: 0.58 });
	const words = paragraphs(page, 6);
	page.write(words, frame, page.words(20));
	const { report } = runs(page);
	// (300 - 20 - 20 - 12) / 500 = 0.496, or 0.514 with 3 px under it, and 29 px from the spaces: 0.572.
	assert.deepEqual([page.step().looks[0][0].need, report.closed], [0.496, []], '0.58 is out of reach');
	page.looks.get(frame).vars['--pe-fit-min'] = '0.53';
	assert.deepEqual(page.run().closed.map(({ scale, squeeze }) => [scale, squeeze]), [[0.53, 0.75]]);
	assert.equal(frame.style.getPropertyValue('--pe-doc-h'), '265px');
	assert.equal(frame.children[0].getAttribute('style'), null);
});

/* --------------------------------------------------------------- what must stay with a block at the foot */

test('the floors of the boxes a picture ends are reckoned with it: it comes back with them at the first try', () => {
	const page = sheets();
	const picture = page.picture(600);
	const line = page.box('p', { 'data-pe-figure': '' }, { descent: 6 }, picture);
	const inner = page.box('div', {}, { padBottom: 17 }, line);
	const outer = page.box('section', {}, { padBottom: 9, ruleBottom: 2 }, inner);
	page.write(ink(page, 500), outer, page.words(20));
	const { report } = runs(page);
	// 500 of room; 6 under the picture, 17 and 11 under what holds it, 12 free.
	assert.deepEqual(report.closed.map(({ need, scale }) => [need, scale]), [[0.757, 0.76]]);
	assert.deepEqual(page.calls, ['holes', 'fit', 'holes']);
	assert.deepEqual(page.where(outer), { first: 1, last: 1, top: 500, bottom: 988 });
});

test('every box a picture ends is reckoned with it, however many there are and whatever else is in them that is not on paper', () => {
	const page = sheets();
	const picture = page.picture(600);
	let outer = picture;
	for (let k = 0; k < 8; k += 1) outer = page.box('div', {}, { padBottom: 5 }, outer, page.box('p', { 'data-pe-hide': '' }, { none: true }, 'Not on paper.'));
	page.write(ink(page, 500), outer, page.words(20));
	const { report } = runs(page);
	assert.deepEqual([page.calls.length, report.closed.map(({ need }) => need)], [3, [0.747]]);
	assert.deepEqual(page.where(outer), { first: 1, last: 1, top: 500, bottom: 988 });
});

test('a picture that misses its sheet by a fraction of a px, with what is held to it, is the block that moved', () => {
	const page = sheets();
	const tags = page.box('div', {}, { height: 12.4, before: 'avoid' }, 'tags');
	page.write(ink(page, 500), figure(page, page.picture(487.8)), tags, page.words(20));
	assert.equal(page.where(tags).first, 2, '500.2 px, and a room of 500');
	assert.deepEqual(page.run().closed.map(({ need }) => need), [0.974]);
	assert.equal(page.where(tags).first, 1);
});

test('a small block held under a picture comes back with it, held by either of the two', () => {
	for (const held of [[{}, { before: 'avoid' }], [{ after: 'avoid' }, {}]]) {
		const page = sheets();
		const tags = page.box('div', {}, { height: 30, above: 10, ...held[1] }, 'tags');
		page.write(ink(page, 500), figure(page, page.picture(600), { below: 4, ...held[0] }), tags, page.words(20));
		const { report } = runs(page);
		// 30 of tags and the larger of the two spaces between them, 10.
		assert.deepEqual(report.closed.map(({ need }) => need), [0.747]);
		assert.deepEqual([page.where(tags).first, page.where(tags).bottom, page.calls.length], [1, 988, 3]);
	}
	const page = sheets();
	page.write(ink(page, 500), figure(page, page.picture(590), { below: 28 }), page.box('div', {}, { height: 30, above: 10, before: 'avoid' }, 'tags'), page.words(20));
	assert.deepEqual(page.run().closed.map(({ need }) => need), [0.729], 'the one under the picture, where it is the larger');
});

test('the colophon, which never stands alone, is reckoned with the last picture of a page', () => {
	const page = sheets();
	page.write(ink(page, 380), figure(page, page.picture(560), { below: 20 }), page.box('div', { class: 'pe-colophon' }, { height: 50, above: 26, before: 'avoid' }, 'The end.'));
	assert.equal(page.count(), 2);
	const { report } = runs(page);
	assert.deepEqual(report.closed.map(({ need, scale }) => [need, scale]), [[0.95, 0.95]]);
	assert.equal(page.count(), 1);
});

test('what is not held to a picture, or is large, does not count as hanging under it', () => {
	const need = (...after) => {
		const page = sheets();
		page.write(ink(page, 500), figure(page, page.picture(600), {}), ...after.map((make) => make(page)));
		page.run(new Map(), { tries: 0, most: 0 });
		return page.step().looks[0][0].need;
	};
	assert.equal(need((page) => page.words(1)), 0.813, 'a line of its own may go over alone');
	assert.equal(need((page) => page.box('div', {}, { height: 190, before: 'avoid' }, 'held')), 0.497, 'a held block of under a fifth of a sheet comes too');
	assert.equal(need((page) => page.box('div', {}, { height: 210, before: 'avoid' }, 'held')), 0.813, 'a larger one is no small block');
	assert.equal(need((page) => page.box('div', {}, { height: 30, before: 'avoid', after: 'avoid' }, 'one'), (page) => page.box('div', {}, { height: 40 }, 'two')), 0.697, 'and what is held to that in turn');
});

test('a share at which the picture stays and its box\'s floor goes over alone is not taken', () => {
	const page = sheets();
	const picture = page.picture(600);
	const box = page.box('div', {}, { padBottom: 17 }, picture);
	page.write(page.words(25, { swells: 20 }), box, page.words(20));
	const stood = [];
	page.before = (why) => why === 'fit' && stood.push([page.where(picture).first, page.where(box).last]);
	const { report } = runs(page);
	// The first share holds the picture alone, the smallest both, and so does the next to the first.
	assert.deepEqual(stood, [[1, 2], [1, 1], [1, 1]]);
	assert.deepEqual([page.tries[0], page.tries[2], report.closed.map((one) => one.scale)], ['picture 79', 'picture 76', [0.76]]);
	assert.deepEqual(page.where(box), { first: 1, last: 1, top: 520, bottom: 990 });
});

test('a picture that does not hold at its first share is drawn at the largest that does, by steps of 0.03, down to the smallest', () => {
	const ends = (more) => {
		const page = sheets();
		const picture = page.picture(610);
		page.write(page.words(20, { swells: more }), figure(page, picture), page.words(20));
		const { same } = runs(page);
		return [page.tries.length, picture.style.getPropertyValue('height'), picture.getAttribute('data-pe-fitted'), page.where(picture).first, same];
	};
	// 600 px of room, 588 of them for the picture at first; each step takes 18 more.
	assert.deepEqual(ends(0), [1, '588px', '96', 1, false]);
	assert.deepEqual(ends(14), [3, '569px', '93', 1, false], 'the first, the smallest, and the next to the first');
	assert.deepEqual(ends(40), [4, '551px', '90', 1, false]);
	assert.deepEqual(ends(156).slice(1), ['441px', '72', 1, false], 'none between holds it');
	assert.deepEqual(ends(170), [2, '', null, 2, true], 'nor does the smallest: two tries, and the picture is as it was');
});

/* --------------------------------------------------------------------------- a listing, a box let break */

test('a listing held whole that leaves a hole is let break, and its first lines then stand on the hole\'s sheet', () => {
	const page = sheets();
	const listing = page.listing(30, { above: 20 });
	page.write(ink(page, 600), listing, page.words(20));
	const spent = { tries: 0 };
	const { report } = runs(page, new Map(), spent);
	assert.deepEqual(report.closed, [{ sheet: 1, empty: 0.4, kind: 'short listing', need: null, el: '/div[2]', released: true }]);
	assert.equal(listing.hasAttribute('data-pe-short'), false);
	assert.deepEqual([page.where(listing).first, page.where(listing).last, spent.tries], [1, 2, 1]);
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'release', stays: true }]);
});

test('a listing of fewer than twelve lines is not let break: six stay together at each end', () => {
	const left = (lines) => {
		const page = sheets();
		page.write(ink(page, 745), page.listing(lines, { above: 20 }), page.words(20));
		const { report, same } = runs(page);
		return [page.tries, report.left.map((one) => one.why), same];
	};
	assert.deepEqual(left(12), [['listing let break'], [], false]);
	assert.deepEqual(left(11), [[], ['cannot-shrink'], true]);
});

test('a listing is let break only where the room takes what stands above it, its head and eight of its lines', () => {
	const tried = (heading) => {
		const page = sheets();
		page.write(ink(page, 700), page.box('h3', {}, { height: heading, after: 'avoid' }, 'Heading'), page.listing(20), page.words(20));
		return runs(page).same ? 0 : page.tries.length;
	};
	// 420 px for 20 lines: 168 for eight of them, of 300.
	assert.equal(tried(132), 1);
	assert.equal(tried(133), 0);
});

test('a listing that does not come back, or whose measure failed, is held whole again', () => {
	const page = sheets();
	const listing = page.listing(30);
	page.write(ink(page, 600), listing);
	page.fails = (why) => why === 'fit';
	const { report, same } = runs(page);
	assert.deepEqual([page.tries, report.left.map((one) => one.why), same], [['listing let break'], ['cannot-shrink'], true]);
	assert.equal(listing.getAttribute('data-pe-short'), '');
	// (280 px more above it once it may break: there is no room for its head and six lines)
	const other = sheets();
	other.write(other.words(30, { swells: 280 }), other.listing(30));
	assert.deepEqual([runs(other).same, other.tries], [true, ['listing let break']]);
});

/** A box held whole of so many paragraphs of 100 px, 20 px apart. */
const wholeBox = (page, count, look = {}) => page.box('blockquote', { 'data-pe-whole': '' }, { above: 20, ...look }, ...paragraphs(page, count));

test('a box held whole that leaves a hole is let break where it fills the sheet, and the marks say so', () => {
	const page = sheets();
	const box = wholeBox(page, 5);
	page.write(ink(page, 600), box, page.words(20));
	const spent = { tries: 0 };
	const { report } = runs(page, new Map(), spent);
	assert.deepEqual(report.closed, [{ sheet: 1, empty: 0.4, kind: 'table or whole box', need: null, el: '/blockquote[1]', released: true }]);
	assert.deepEqual([box.hasAttribute('data-pe-whole'), box.getAttribute('data-pe-tall')], [false, '']);
	assert.deepEqual([page.where(box).first, page.where(box).last, spent.tries], [1, 2, 1]);
	assert.deepEqual(page.step().tried, [{ sheet: 1, how: 'release-box', stays: true, left: 0.04 }]);
});

test('a note and a drop-down are let break as any box is', () => {
	for (const make of [
		(page) => page.box('div', { class: 'theme-admonition' }, { padTop: 10, padBottom: 10 }, ...paragraphs(page, 5)),
		(page) => page.box('details', { 'data-pe-whole': '' }, { padTop: 10, padBottom: 10 }, ...paragraphs(page, 5)),
	]) {
		const page = sheets();
		const box = make(page);
		page.write(ink(page, 600), box, page.words(20));
		assert.deepEqual(page.run().closed.map((one) => one.released), [true]);
		assert.deepEqual([box.hasAttribute('data-pe-whole'), box.getAttribute('data-pe-tall')], [false, '']);
	}
});

test('a box whose first piece would leave the sheet\'s foot emptier than 15% is held whole again', () => {
	const tried = (first) => {
		const page = sheets();
		// (its second piece, nine tenths of the next sheet, says nothing about this one)
		const box = page.box('blockquote', { 'data-pe-whole': '' }, {}, ink(page, first), solid(page, 895));
		page.write(ink(page, 749), box);
		const { report, same } = runs(page);
		return [page.tries, page.step().tried[0].left, report.closed.length, same];
	};
	assert.deepEqual(tried(101), [['box let break'], 0.15, 1, false]);
	assert.deepEqual(tried(100), [['box let break'], 0.15, 0, true], '0.151 of the sheet');
});

test('a box is let break only where the room under what stands above it takes a first piece of 96 px', () => {
	const tried = (heading) => {
		const page = sheets();
		page.write(ink(page, 740), page.box('h2', {}, { height: heading, after: 'avoid' }, 'Heading'), wholeBox(page, 4, { above: 0 }), page.words(20));
		page.run();
		return page.tries;
	};
	assert.deepEqual(tried(164), ['box let break']);
	assert.deepEqual(tried(165), []);
});

test('a table\'s row is never let break, nor is a formula, a figure or a card', () => {
	for (const make of [
		(page) => page.box('table', {}, {}, page.box('tr', { 'data-pe-whole': '' }, { height: 500 }, 'A row.')),
		(page) => page.box('span', { class: 'katex-display' }, { height: 500 }, 'E = mc'),
		(page) => page.box('figure', {}, {}, page.words(25)),
		(page) => page.box('div', { class: 'pe-card' }, { height: 500 }, 'A card.'),
	]) {
		const page = sheets();
		page.write(ink(page, 600), make(page));
		const { report, same } = runs(page);
		assert.deepEqual([page.calls, report.left.map((one) => one.why), same], [['holes'], ['cannot-shrink'], true]);
	}
});

test('nothing is let break for a short foot', () => {
	const page = sheets();
	page.write(ink(page, 760), page.listing(30), page.words(8), wholeBox(page, 5), page.words(20));
	const { report, same } = runs(page);
	assert.deepEqual([page.calls, report, same], [['holes'], { before: 0, closed: [], left: [] }, true]);
	assert.equal(page.step().looks[0].filter((one) => one.near).length, 2);
});

/* --------------------------------------------------------------------- the order, the costs, the reasons */

/** A note held whole, a picture of `height` and so many lines in it, that misses its sheet by 15 px; five spaces above it and one in it. */
function noteWithPicture(height, lines) {
	const page = sheets();
	const note = page.box('div', { class: 'theme-admonition' }, {}, page.picture(height), page.words(lines, { above: 20 }));
	page.write(paragraphs(page, 5), ink(page, 1015 - 600 - (height + 20 + lines * LINE)), note);
	return page;
}

test('what can bring a block back is tried in the header\'s order, each on the page as it was', () => {
	// (every measure of a try fails, so that all are seen; what each was, without its share)
	const tries = (page) => {
		page.fails = (why) => why === 'fit';
		assert.ok(runs(page).same);
		return page.tries.map((one) => one.replace(/ \d+/g, ''));
	};
	// The picture can give the 15 px: at its first share and its smallest. Then the spaces, then the box.
	assert.deepEqual(tries(noteWithPicture(240, 1)), ['picture', 'picture', 'spaces', 'spaces', 'box let break']);
	// One of 62 px cannot (15 px and the 3 under it are more than 0.28 of it): the spaces first, then both, then the box.
	assert.deepEqual(tries(noteWithPicture(62, 10)), ['spaces', 'spaces', 'spaces, picture', 'spaces, picture', 'box let break']);
	// One of 80 px can at its smallest share, and has that one share to try.
	assert.deepEqual(tries(noteWithPicture(80, 9)), ['picture', 'spaces', 'spaces', 'box let break']);
	const page = sheets();
	page.write(paragraphs(page, 6), page.listing(14, { padBottom: 5 }));
	assert.deepEqual(tries(page), ['spaces', 'spaces', 'listing let break']);
});

test('a hole left says why: too small, beside a frame as tall, did not stay, nothing to draw smaller, no block', () => {
	const frames = (page, ...heights) => page.box('figure', { class: 'pe-anim' }, {}, page.box('div', { class: 'pe-anim-frames' }, { row: true }, ...heights.map((height) => page.box('div', { class: 'pe-anim-frame' }, {}, page.picture(height)))));
	const reasons = {
		'too-small': (page) => figure(page, page.picture(990)),
		beside: (page) => frames(page, 720, 720),
		'did-not-stay': (page) => frames(page, 720, 719),
		'cannot-shrink': (page) => solid(page, 720),
		// (951 px of text held to a small block: the block starts in the last strip of its sheet, and is no cause)
		'no-block': (page) => [ink(page, 951, { after: 'avoid' }), solid(page, 40)],
	};
	for (const [why, make] of Object.entries(reasons)) {
		const page = sheets();
		page.write(ink(page, why === 'no-block' ? 40 : 300), make(page));
		const { report, same } = runs(page);
		assert.deepEqual([report.before, report.closed, report.left.map((one) => one.why), same], [1, [], [why], true]);
	}
	// (720 beside 719 is tried, and the row keeps its height. Of two reasons the size is the one told.)
	const both = sheets();
	both.write(ink(both, 300), frames(both, 990, 990));
	assert.deepEqual(both.run().left.map((one) => one.why), ['too-small']);
});

test('a frame is held only by a frame of its own row: not by one as tall in the next row, nor by one that opens the next sheet', () => {
	const closed = (foot, ...heights) => {
		const page = sheets();
		// (one frame to a row)
		const frames = page.box('div', { class: 'pe-anim-frames' }, {}, ...heights.map((height) => page.box('div', { class: 'pe-anim-frame' }, {}, page.picture(height))));
		page.write(ink(page, foot), frames, page.words(20));
		const at = page.read(() => frames.children.map((one) => [page.api.sheetOf(one), one.getBoundingClientRect().top - frames.children[0].getBoundingClientRect().top]));
		return [at, page.run().closed.map(({ sheet, scale }) => [sheet, scale])];
	};
	assert.deepEqual(closed(600, 450, 450), [[[2, 0], [2, 450]], [[1, 0.86]]]);
	assert.deepEqual(closed(500, 600, 600), [[[2, 0], [3, 0]], [[1, 0.81]]]);
});

test('frames too tall for the sheet, side by side, still come back when the spaces give what they miss by', () => {
	const page = sheets();
	const frame = () => page.box('div', { class: 'pe-anim-frame' }, {}, page.picture(290));
	const strip = page.box('figure', { class: 'pe-anim' }, {}, page.box('div', { class: 'pe-anim-frames' }, { row: true }, frame(), frame()));
	page.write(paragraphs(page, 6), strip, page.words(20));
	assert.deepEqual(page.run().closed.map(({ squeeze, scale }) => [squeeze, scale]), [[0.87, undefined]]);
	assert.deepEqual(page.tries, ['spaces 87'], 'the picture is not tried');
});

/** The pictures that are drawn smaller one after the other on a page where no try holds, as places among the page's blocks (the same one twice in a row is told once). */
function askedInTurn(page) {
	const asked = [];
	page.before = (why) => {
		if (why === 'fit') asked.push(page.text.children.indexOf(page.read(() => page.text.querySelectorAll('[data-pe-fitted]').at(-1)).parentElement));
	};
	page.fails = (why) => why === 'fit';
	page.run();
	return asked.filter((one, k) => one !== asked[k - 1]);
}

test('the holes come first, in the page\'s order, then the short feet', () => {
	const page = sheets();
	const block = (height) => figure(page, page.picture(height));
	// Sheets 1 and 3 end a little short (820 and 805 px of ink), each before a picture 5 px too tall for it; sheets 2 and 4 with a hole (585 and 500 px),
	// before pictures 65 and 60 px too tall: more than the picture above them could give (0.28 of 185 and of 200 px), so each hole asks its own picture alone.
	page.write(ink(page, 820), block(185), ink(page, 400), block(480), ink(page, 325), block(200), ink(page, 300), block(560));
	assert.ok(page.count() > 4);
	assert.deepEqual(askedInTurn(page), [3, 7, 1, 5]);
});

test('a hole asks its own picture before the one above it, and has asked both before the next hole; a short foot asks its own alone', () => {
	const page = sheets();
	const block = (height) => figure(page, page.picture(height));
	// The same sheets, but the pictures of the holes are 10 and 20 px too tall: 11 of 185 px and 21 of 200 can be had from the picture above.
	// (sheet 3 ends with 805 px of ink before a picture 5 px too tall, and the 425 px picture above that one is not asked for a short foot)
	page.write(ink(page, 820), block(185), ink(page, 400), block(425), ink(page, 380), block(200), ink(page, 300), block(520));
	assert.ok(page.count() > 4);
	assert.deepEqual(askedInTurn(page), [3, 1, 7, 5, 1, 5]);
	const tried = page.step().tried.filter((one) => one.how === 'a picture above gives');
	// floor((185 - 11) / 185 * 1000) = 940, floor((200 - 21) / 200 * 1000) = 895
	assert.deepEqual(tried.map(({ sheet, scale, of, stays }) => [sheet, scale, of, stays]), [[2, 0.94, 185, false], [4, 0.895, 200, false]]);
});

test('squeezes, short feet and releases are counted, and none is tried once the settle has had its tries; a hole\'s picture is not counted', () => {
	const kinds = {
		'a picture, the spaces, the box': () => noteWithPicture(240, 1),
		'the spaces, both, the box': () => noteWithPicture(62, 10),
		'a squeeze': () => surprised(8).page,
		'a listing': () => { const page = sheets(); page.write(ink(page, 600), page.listing(30)); return page; },
	};
	for (const [what, make] of Object.entries(kinds)) {
		for (let most = 0; most <= 6; most += 1) {
			const page = make();
			page.fails = (why) => why === 'fit';
			const spent = { tries: 0, most };
			const { same } = runs(page, new Map(), spent);
			const counted = page.tries.filter((one) => !/^picture/.test(one)).length;
			assert.equal(spent.tries, counted, `${what}, ${most} at most: each counted try is counted once`);
			assert.ok(spent.tries <= most, `${what}: ${spent.tries} tries of ${most}`);
			assert.equal(page.tries.length - counted, what.startsWith('a picture') ? 2 : 0, 'a hole\'s picture is tried whatever is left');
			assert.ok(same);
		}
	}
});

test('how many tries a settle has goes by the elements and the sheets of its page, and holds for the askings after', () => {
	const { page } = surprised(8);
	const spent = { tries: 0 };
	page.run(new Map(), spent);
	const elements = page.text.querySelectorAll('*').length;
	assert.deepEqual([spent.most, spent.feet, spent.elements], [triesFor(elements, page.count()), feetFor(elements, page.count()), elements]);
	assert.deepEqual([page.step().of, page.step().feet, page.step().tries], [28, 14, spent.tries]);
	const told = { tries: 3, most: 3 };
	page.run(new Map(), told);
	assert.deepEqual([told.most, told.tries, 'feet' in told], [3, 3, false], 'a number the caller gave stands, for holes and feet alike');
});

test('a block that did not come back is not tried again while its hole reads the same, whatever was tried', () => {
	const pages = [
		() => surprised(0).page,
		() => { const page = sheets(); page.write(ink(page, 600), page.listing(30)); return page; },
		() => { const page = sheets(); page.write(ink(page, 600), wholeBox(page, 5)); return page; },
		() => { const page = sheets(); page.write(paragraphs(page, 6), figure(page, page.picture(383))); return page; },
		() => { const page = sheets(); page.write(ink(page, 800), figure(page, page.picture(201))); return page; },
	];
	for (const make of pages) {
		const page = make();
		page.fails = (why) => why === 'fit';
		const gaveUp = new Map();
		const spent = { tries: 0 };
		const first = page.run(gaveUp, spent);
		assert.ok(page.tries.length > 0);
		const { tries } = spent;
		page.fails = null;
		const { report, same } = runs(page, gaveUp, spent);
		assert.deepEqual([page.calls, spent.tries, same], [['holes'], tries, true], 'it would come back now, and is not asked');
		assert.deepEqual(report.left, first.left, 'the hole is told as before');
		// (the same page asked by another settle)
		assert.equal(page.run(new Map(), { tries: 0 }).closed.length, 1);
	}
});

test('a hole that reads otherwise than when it was given up is tried, though the room is larger by one px', () => {
	for (const height of [588, 599]) {
		const page = sheets();
		const above = ink(page, 600);
		page.write(above, page.listing(30));
		page.fails = (why) => why === 'fit';
		const gaveUp = new Map();
		page.run(gaveUp, { tries: 0 });
		page.fails = null;
		page.looks.get(above).height = height;
		assert.deepEqual(page.run(gaveUp, { tries: 0 }).closed.map((one) => one.released), [true]);
	}
});

test('the holes of a long page are all listed, in the page\'s order, from one look', () => {
	const page = sheets();
	page.write(ink(page, 310), Array.from({ length: 21 }, () => solid(page, 700)));
	const { report, same } = runs(page);
	assert.equal(report.before, 21);
	assert.deepEqual(report.left.map((one) => one.sheet), Array.from({ length: 21 }, (_, k) => k + 1));
	assert.ok(report.left.every((one) => one.why === 'cannot-shrink'));
	assert.deepEqual([page.calls, same], [['holes'], true]);
});

test('a try that cannot be taken back whole is told: the page is looked at afresh', () => {
	const page = sheets();
	page.write(ink(page, 300), figure(page, page.picture(720)), ink(page, 100));
	// The first try comes with a change nobody can undo.
	page.before = (why, n) => {
		if (why === 'fit' && n === 2) page.ctx.ledger.undo('a change of the test', () => { throw new Error('it cannot be undone'); });
	};
	page.fails = (why) => why === 'fit';
	const { report } = runs(page);
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit', 'holes']);
	assert.deepEqual(report.left.map((one) => one.why), ['did-not-stay']);
});

test('called with a page and a measure alone, it keeps its own count and memory', () => {
	const page = sheets();
	page.write(ink(page, 600), wholeBox(page, 5), page.words(20));
	const measure = (why, fn) => page.read((api) => ({ answer: fn ? fn(api) : undefined }));
	assert.deepEqual(closeHoles(page.ctx, measure).closed.map((one) => one.released), [true]);
	assert.deepEqual([page.step().of, page.step().feet], [28, 14]);
});

test('each asking logs its looks, what it tried and what came of it, and gives the caller\'s counter back without the notes', () => {
	const page = sheets();
	page.write(ink(page, 600), wholeBox(page, 5), page.words(20));
	const spent = { tries: 0 };
	page.run(new Map(), spent);
	const step = page.step();
	assert.deepEqual(Object.keys(step).sort(), ['after', 'closed', 'feet', 'left', 'looks', 'of', 'tried', 'tries']);
	assert.equal(step.looks.length, page.calls.filter((why) => why === 'holes').length);
	assert.deepEqual(step.after, ['first', 'closed'], 'what each look was taken after');
	assert.deepEqual([step.closed.length, step.left.length, step.tries, step.of, step.feet], [1, 0, 1, 28, 14]);
	assert.equal('log' in spent, false);
});

/* ------------------------------------------------------------------------------ the picture before the end */

/** tailPicture() on the page as it stands, in a layout. */
const tail = (page, need) => page.read((api) => tailPicture(page.ctx, api, need));

/** A page of two sheets: what `blocks` holds on the first, 100 px of text on the second. */
function twoSheets(...blocks) {
	const page = sheets();
	page.write(...blocks.map((make) => make(page)), ink(page, 100, { before: 'page' }));
	return page;
}

test('tailPicture: the tallest picture of the sheet before the last that may give what is needed, at the scale that gives it', () => {
	const page = twoSheets((one) => figure(one, one.picture(200)), (one) => one.drawing(400), (one) => figure(one, one.picture(300)));
	const [, drawing] = page.text.children;
	const found = tail(page, 50);
	assert.deepEqual(found, { pic: drawing, frame: null, width: 600, height: 400, least: 0.72, scale: 0.875, end: true });
	drawSmaller(page.ctx, found, found.scale);
	assert.equal(page.where(drawing).bottom - page.where(drawing).top, 350);
	page.ctx.ledger.restore();
	for (const need of [1, 7, 33.3, 61.7, 111]) {
		const { scale, height } = tail(page, need);
		assert.ok(height - Math.floor(height * scale) >= need, `${need} px are given in full`);
	}
	assert.equal(tail(page, 112).scale, 0.72, 'as far as 0.72 of its size');
	assert.equal(tail(page, 113), null, 'and no further, whichever picture');
});

test('tailPicture: a tall picture that may not go as far as needed gives way to a smaller one that may', () => {
	const page = twoSheets((one) => paper(one, 400, { least: 0.95 }), (one) => figure(one, one.picture(200)), (one) => paper(one, 180, { least: 0.51 }));
	const [first, second, third] = page.text.children;
	assert.equal(tail(page, 20).frame, first, 'its frame lets it give 20 px');
	assert.equal(tail(page, 21).pic, second.children[0]);
	const small = tail(page, 60);
	assert.deepEqual([small.frame, small.pic, small.least, small.scale], [third, third.children[0], 0.51, 0.666]);
	assert.equal(tail(page, 89), null);
});

test('tailPicture: none that was drawn smaller already, none a frame beside it holds, none under sixty px, no drawing without a view box', () => {
	const beside = (one, ...heights) => one.box('div', { class: 'pe-anim-frames' }, { row: true }, ...heights.map((height) => one.box('div', { class: 'pe-anim-frame' }, {}, one.picture(height))));
	assert.equal(tail(twoSheets((one) => figure(one, one.picture(400, {}, { 'data-pe-fitted': '90' }))), 10), null);
	assert.equal(tail(twoSheets((one) => paper(one, 400, { attributes: { 'data-pe-fitted': '90' } })), 10), null);
	assert.equal(tail(twoSheets((one) => beside(one, 400, 400)), 10), null);
	assert.equal(tail(twoSheets((one) => beside(one, 300, 400)), 10).height, 400, 'the taller of the two is not held');
	assert.equal(tail(twoSheets((one) => one.picture(59)), 1), null);
	assert.equal(tail(twoSheets((one) => one.picture(60)), 1).height, 60);
	assert.equal(tail(twoSheets((one) => one.drawing(400, {}, { view: null })), 10), null);
	assert.equal(tail(twoSheets((one) => one.box('span', { class: 'katex' }, {}, one.drawing(400))), 10), null, 'a formula\'s own strokes');
	const nested = twoSheets((one) => { const drawing = one.drawing(400); drawing.appendChild(one.drawing(500)); return drawing; });
	const [outer] = nested.text.children;
	outer.children[0].getBoundingClientRect = () => ({ ...outer.getBoundingClientRect(), height: 500 });
	assert.equal(tail(nested, 10).pic, outer, 'a drawing inside a drawing is part of it, however tall it says it is');
});

test('tailPicture: only the sheet before the last counts, and nothing is found where nothing is needed or there is no sheet before', () => {
	const page = sheets();
	page.write(figure(page, page.picture(500)), ink(page, 100, { before: 'page' }), figure(page, page.picture(300)), figure(page, page.picture(200), { before: 'page' }));
	assert.equal(tail(page, 10).height, 300);
	for (const need of [0, -5, Number.NaN]) assert.equal(tail(page, need), null);
	const one = sheets();
	one.write(figure(one, one.picture(300)));
	assert.equal(tail(one, 10), null);
});

test('tailPicture: a picture that stands in a zoom or a padding, or that is held to a least size, is found with the size its own style gives it, and is drawn at its share of that; any other, and a framed one, without', () => {
	const found = (look, holder = (one, picture) => figure(one, picture)) => {
		const page = twoSheets((one) => holder(one, one.picture(400, { width: 500, ...look })));
		return [page, tail(page, 50)];
	};
	const zoomed = { zoom: 0.8, least: { width: 480 } };
	assert.equal('own' in found({})[1], false);
	assert.equal('own' in found(zoomed, (one, picture) => one.box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h' }, { vars: { '--pe-fit-min': '0.51' } }, picture))[1], false, 'a frame says the height of its picture itself');
	// 350 of 400 px of the sheet, 0.875. In a zoom of 0.8 the picture is 625 by 500 px of its own: 546 and 437 of them are 436.8 by 349.6 on the sheet. With a padding of 10
	// px 480 by 380 are its own: 420 and 332, 440 by 352 with it. (Where it is held to a least size alone, its own size is its box.)
	const cases = [
		[{ zoom: 0.8 }, { width: 625, height: 500, floors: [] }, [546, 437], [436.8, 349.6]],
		[{ pad: 10 }, { width: 480, height: 380, floors: [] }, [420, 332], [440, 352]],
		[{ least: { width: 480, height: 390 } }, { width: 500, height: 400, floors: ['min-width', 'min-height'] }, [437, 350], [437, 350]],
		[zoomed, { width: 625, height: 500, floors: ['min-width'] }, [546, 437], [436.8, 349.6]],
	];
	for (const [look, own, [wide, tall], [across, down]] of cases) {
		const [page, one] = found(look);
		const about = JSON.stringify(look);
		assert.deepEqual([one.own, one.width, one.height, one.scale], [own, 500, 400, 0.875], about);
		const was = page.still();
		const mark = page.ctx.ledger.mark();
		drawSmaller(page.ctx, one, one.scale);
		assert.equal(one.pic.style.cssText, [`width: ${wide}px`, `height: ${tall}px`, 'max-width: none', 'max-height: none', ...own.floors.map((name) => `${name}: 0`), ''].join(' !important; ').trim(), about);
		const { width, height } = page.read(() => one.pic.getBoundingClientRect());
		assert.deepEqual([width, height].map((px) => Math.round(px * 10) / 10), [across, down], about);
		assert.deepEqual([page.ctx.ledger.rollback(mark).failed, page.still() === was], [[], true], `${about}: taken back`);
	}
});

test('drawSmaller: what it writes is taken back by the ledger, on a picture and on a frame', () => {
	const page = twoSheets((one) => figure(one, one.picture(333, { width: 501 }, { style: 'height: 333px' })), (one) => paper(one, 400, { least: 0.51 }));
	const [{ children: [picture] }, frame] = page.text.children;
	const was = page.still();
	const mark = page.ctx.ledger.mark();
	drawSmaller(page.ctx, { pic: picture, frame: null, width: 501, height: 333 }, 0.8);
	assert.deepEqual([picture.style.getPropertyValue('width'), picture.style.getPropertyValue('height'), picture.getAttribute('data-pe-fitted')], ['400px', '266px', '80']);
	drawSmaller(page.ctx, { pic: frame.children[0], frame, width: 600, height: 400 }, 0.555);
	assert.deepEqual([frame.style.getPropertyValue('--pe-doc-h'), frame.getAttribute('data-pe-fitted')], ['222px', '56']);
	assert.deepEqual(page.ctx.ledger.rollback(mark).failed, []);
	assert.equal(page.still(), was);
});

/* ------------------------------------------- what the comments promise and the module does not do (see the top) */

/** A note as the edition prints it: its heading with the icon of its kind (11 px), then what it holds; closed above and below. */
const note = (page, look, icon, ...inside) => page.box('div', { class: 'theme-admonition' }, { padTop: 9, padBottom: 9, ...look }, page.box('div', { class: 'admonitionHeading_x' }, { row: true, below: 6 }, ...(icon ? [page.drawing(11, {}, { view: [14, 16] })] : []), page.words(1)), ...inside);

test('a picture that misses its sheet by less than the floor of the box above it is the block that moved, and is drawn that little smaller', () => {
	const page = sheets();
	const above = note(page, { below: 13 }, true, page.words(8));
	const picture = page.picture(0);
	const block = figure(page, picture, { below: 13 });
	page.write(ink(page, 100, { below: 13 }), above, block, page.words(20));
	const foot = page.where(above).bottom + 13;
	page.looks.get(picture).height = 1000 - foot + 4;
	assert.equal(page.where(block).first, 2, 'it misses by 4 px');
	const { report } = runs(page);
	assert.deepEqual(report.left.map((one) => [one.empty, one.why]), [], 'two thirds of a sheet are left empty for 4 px');
	assert.equal(page.where(block).first, 1);
});

test('a hole is put down to the block that opens the next sheet, not to one further down it', () => {
	const page = sheets();
	const above = page.box('p', { 'data-pe-figure': '' }, { descent: 6, below: 13 }, page.picture(620));
	const first = figure(page, page.picture(364), { below: 13 });
	const second = figure(page, page.picture(300), { below: 13 });
	page.write(above, first, second, page.words(20));
	assert.deepEqual([page.where(first).first, page.where(first).bottom], [2, 364], 'it misses by 3 px: the 6 px under the picture above');
	page.run(new Map(), { tries: 0, most: 0 });
	assert.deepEqual(page.step().looks[0].map((one) => one.el), ['/figure[1]']);
});

test('the sheet before a section that opens its own sheet has no hole, however empty: nothing is listed or tried, whatever stands under the heading', () => {
	const page = sheets();
	const section = (make) => [page.box('h2', {}, { height: 40, below: 10, after: 'avoid', before: 'page' }, 'A section'), make, page.words(8)];
	page.write(ink(page, 600), section(figure(page, page.picture(440))), section(wholeBox(page, 4)), section(page.listing(24)));
	const spent = { tries: 0 };
	const { report, same } = runs(page, new Map(), spent);
	assert.deepEqual([report.closed, same], [[], true], 'none can come back over the break');
	assert.deepEqual([page.calls, spent.tries], [['holes'], 0]);
	assert.deepEqual([page.feet().filter((empty) => empty > 0.25).length, report.before, report.left], [3, 0, []], 'three sheets end early, as they were told to');
});

test('every hole that stands at the end is listed, or was closed', () => {
	const page = sheets();
	const above = page.box('p', { 'data-pe-figure': '' }, { descent: 6, below: 13 }, page.picture(620));
	const first = figure(page, page.picture(364), { below: 13 });
	const second = figure(page, page.picture(640), { below: 13 });
	page.write(above, first, second, page.words(5));
	// (Sheet 2 is closed with the second picture. Sheet 1, 38% empty, is then put down to that same picture.)
	const { report } = runs(page);
	const standing = page.feet().map((empty, k) => (empty > 0.25 ? k + 1 : 0)).filter(Boolean);
	assert.deepEqual(report.left.map((one) => one.sheet), standing);
});

test('a picture is given up only when it does not stay at the smallest share it may be drawn at', () => {
	const page = sheets();
	const picture = page.picture(800);
	page.write(page.words(20, { swells: 20 }), figure(page, picture), page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.left, []);
	assert.equal(picture.style.getPropertyValue('height'), '576px', '0.72 of its size: it ends at 996');
});

test('a picture and the spaces that do not hold at their first share are tried at the smallest, however little is between', () => {
	const { page } = twoShares(38, 620);
	const { report } = runs(page);
	assert.deepEqual(page.tries, ['spaces 75, picture 73', 'spaces 75, picture 72']);
	assert.deepEqual(report.closed.map((one) => one.scale), [0.72]);
});

/**
 * A picture `height` px tall, closed by one asking; then the words above it are a line longer, as a settle's
 * numbers and marks make them, the picture goes over, and the same settle asks again (settle.js:391). Returns
 * the share of its own size it is then drawn at.
 */
function askedTwice(height) {
	const page = sheets();
	const above = page.words(17);
	const picture = page.picture(height);
	page.write(above, figure(page, picture), page.words(20));
	const gaveUp = new Map();
	const spent = { tries: 0 };
	assert.equal(page.run(gaveUp, spent).closed.length, 1);
	page.looks.get(above).lines += 1;
	assert.equal(page.where(picture).first, 2);
	const { closed, grown } = page.run(gaveUp, spent);
	// (a picture with no height written on it has its own)
	return { closed, grown, picture, share: (Number.parseFloat(picture.style.getPropertyValue('height')) || height) / height };
}

test('a picture is never drawn under 0.72 of its size, by two askings of one settle either', () => {
	const { share } = askedTwice(890);
	assert.ok(share >= 0.72 - 0.002, `it is drawn at ${share.toFixed(3)} of its size`);
});

test('a picture drawn smaller for a sheet it then leaves all the same has its own size again on the next', () => {
	// (At 73% it stood on sheet 1; a line more above it and it goes over, where it would need 71%, less than it may have: the hole
	// stays. It stood on sheet 2 at 73% of its size for a hole that was not closed.)
	const { closed, grown, picture, share } = askedTwice(890);
	assert.deepEqual([closed, grown, share, picture.hasAttribute('data-pe-fitted')], [[], [{ sheet: 2, el: '/figure[1]', from: 0.73, to: 1 }], 1, false]);
});

test('the mark of a picture drawn smaller, and the report, tell the share of its own size', () => {
	const { closed, picture, share } = askedTwice(700);
	assert.equal(closed.length, 1);
	assert.equal(picture.getAttribute('data-pe-fitted'), String(Math.round(share * 100)));
	assert.equal(closed[0].scale, Math.round(share * 100) / 100);
});

test('no space is drawn under three quarters of its size, by a later asking either', () => {
	const page = sheets();
	const words = paragraphs(page, 7);
	page.write(words, solid(page, 180), page.words(40));
	assert.equal(page.run(new Map(), { tries: 0 }).closed.length, 1);
	page.looks.get(words[0]).lines += 1;
	page.run(new Map(), { tries: 0 });
	const space = Number.parseFloat(words[0].style.getPropertyValue('margin-bottom'));
	assert.ok(space >= 15, `a space of 20 px is drawn at ${space}`);
});

test('the tries never exceed what the settle has: the picture of a short foot asks before its second one', () => {
	const page = sheets();
	page.write(page.words(38, { swells: 14 }), figure(page, page.picture(245)), page.words(20));
	const spent = { tries: 0, most: 1 };
	page.run(new Map(), spent);
	assert.deepEqual(page.step().looks[0].map((one) => [one.near, one.need]), [[true, 0.931]]);
	assert.ok(spent.tries <= spent.most, `${spent.tries} tries of ${spent.most}`);
});

test('a block that holds a picture has a picture to draw smaller, whatever small drawing comes before it', () => {
	const made = (icon) => {
		const page = sheets();
		page.write(ink(page, 600), note(page, {}, icon, page.picture(380)), page.words(20));
		const { closed, left } = page.run();
		return [...closed, ...left].map(({ kind, why, scale }) => [kind, why, scale]);
	};
	assert.deepEqual(made(false), [['picture', undefined, 0.91]], 'the note without its icon');
	assert.deepEqual(made(true), [['picture', undefined, 0.91]], 'the same note with it');
});

test('text that runs on after a picture in one paragraph may break: it does not hang under the picture', () => {
	const page = sheets();
	const picture = page.picture(500);
	page.write(page.words(26), page.box('p', {}, { tail: 15 }, picture, 'Words that go on.'), page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.left.map(({ need, why }) => [need, why]), [], 'the picture stands on the first sheet at nine tenths of its size, with a line under it, and the words go on');
	assert.equal(page.where(picture).first, 1);
});

test('a line break after the picture is white space there: the words after it still go on, and do not hang under the picture', () => {
	const page = sheets();
	const picture = page.picture(500);
	page.write(page.words(26), page.box('p', {}, { tail: 15 }, picture, page.box('br', {}, { height: 0 }), 'Words that go on.'), page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.left.map(({ need, why }) => [need, why]), [], 'as without the line break: the picture stays at nine tenths of its size and the words go on');
	assert.equal(page.where(picture).first, 1);
});

test('the holes left are those that stand when the asking ends', () => {
	const page = sheets();
	const last = solid(page, 500);
	// Sheet 1 is 20 px short of a block of 180; sheet 2 then ends with a hole before a block of 500.
	page.write(paragraphs(page, 7), solid(page, 180, { below: 20 }), page.words(20, { below: 20 }), last, page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.closed.map(({ sheet, near }) => [sheet, near]), [[1, true]]);
	assert.deepEqual([page.feet().filter((empty) => empty > 0.25), page.where(last).first], [[], 2]);
	assert.deepEqual(report.left, []);
});

test('every hole nothing helps is listed, on a page of very many of them too', () => {
	const page = sheets();
	page.write(ink(page, 310), Array.from({ length: 42 }, () => solid(page, 700)));
	const { report } = runs(page);
	assert.equal(report.before, 42);
	assert.equal(report.left.length, 42);
});

test('the space above what opens a sheet is the space under what stands before it, though it be a last child\'s', () => {
	const page = sheets();
	const picture = page.picture(590);
	page.write(page.box('div', {}, {}, page.words(10, { below: 20 }), page.words(9, { below: 20 })), figure(page, picture), page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.left.map((one) => [one.empty, one.why]), [], 'it misses by 10 px');
	assert.equal(page.where(picture).first, 1);
});

test('the space above what opens a sheet inside a note is reckoned, though the note\'s padding stands again above it there', () => {
	const page = sheets();
	const picture = page.picture(470);
	const box = page.box('div', { class: 'theme-admonition', 'data-pe-tall': '' }, { padTop: 10, padBottom: 10, copied: true }, page.words(10, { below: 20 }), figure(page, picture, { below: 20 }), page.words(10));
	page.write(ink(page, 300), box, page.words(20));
	assert.deepEqual([page.where(picture).first, page.where(picture).top], [2, 10]);
	const { report } = runs(page);
	assert.deepEqual(report.left.map((one) => [one.empty, one.why]), [], 'it misses by 10 px: 530 of ink and space, 470, and the note\'s padding under it');
	assert.equal(page.where(picture).first, 1);
});

/** An empty anchor, as an author puts one before a block to link to it: a box of no size, no room taken. (The layout here gives it a line's height, at the top of what holds it.) */
const anchor = (page) => page.box('a', { id: 'here' }, { absolute: true });

test('an element that takes no room between two blocks does not hide the space between them', () => {
	const page = sheets();
	const picture = page.picture(590);
	page.write(page.words(10, { below: 20 }), page.words(9, { below: 20 }), anchor(page), figure(page, picture), page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.left.map((one) => [one.empty, one.why]), [], 'it misses by 10 px');
	assert.equal(page.where(picture).first, 1);
});

test('the floor of a box is reckoned with the picture that ends it, though something that takes no room stands after the picture', () => {
	const page = sheets();
	const box = page.box('div', {}, { padBottom: 17 }, page.picture(600), anchor(page));
	page.write(ink(page, 500), box);
	page.run();
	assert.deepEqual([page.where(box).last, page.count()], [1, 1]);
});

const SHAPES_MISSED = {
	'the space above what opens the sheet, which takes no room there': [
		(page) => {
			const block = solid(page, 290, { above: 20 });
			page.write(page.box('h2', {}, { height: 40, above: 40, below: 20 }, 'Heading'), page.words(10, { below: 20 }), page.words(10, { below: 20 }), page.words(10), block);
			return block;
		},
		'it is counted (holes.js:356): the share is too gentle by that much, and the first try fails',
		(page) => page.write(ink(page, 990)),
	],
	'a first child\'s space that meets the space under the block before its box': [
		(page) => {
			const block = solid(page, 290);
			page.write(page.words(10, { below: 20 }), page.box('div', {}, {}, page.words(10, { above: 40, below: 20 }), page.words(9)), page.words(2, { above: 20, below: 20 }), block);
			return block;
		},
		'both are counted (holes.js:354 and 358)',
	],
	'a first child\'s space that runs out through two boxes': [
		(page) => {
			const block = solid(page, 290);
			page.write(page.words(10), page.box('div', {}, { above: 10 }, page.box('section', {}, {}, page.words(10, { above: 40, below: 20 }), page.words(9))), page.words(2, { above: 20, below: 20 }), block);
			return block;
		},
		'it is held against its own box only (holes.js:358): the outer box\'s space is counted besides',
	],
	'a last child\'s space that runs out below its box': [
		(page) => {
			const block = solid(page, 295);
			page.write(page.words(10, { below: 20 }), page.box('div', {}, {}, page.words(10, { below: 20 }), page.words(9, { below: 30 })), page.words(2, { below: 20 }), block);
			return block;
		},
		'it is not counted (holes.js:352-365): the spaces are said to give less than they do',
	],
	'a last child\'s space inside a box closed below, with a hidden element after it': [
		(page) => {
			const block = solid(page, 280);
			page.write(page.words(10, { below: 20 }), page.box('div', { 'data-pe-tall': '' }, { padBottom: 10, below: 20 }, page.words(10, { below: 20 }), page.words(9, { below: 20 }), page.box('div', { 'data-pe-hide': '' }, { none: true }, 'Not on paper.')), page.words(2, { below: 20 }), block);
			return block;
		},
		'it is not counted (holes.js:365 asks for no element after it, not for none with a box, as the loops above do)',
	],
};

for (const [shape, [build, reason, before]] of Object.entries(SHAPES_MISSED)) {
	test(`a squeeze reckons the spaces as they collapse: ${shape}`, () => {
		assert.equal(reckonedSpaces(build, before), trueSpaces(build));
	});
}

test('a block that the spaces can bring back at three quarters is brought back', () => {
	const page = sheets();
	const block = solid(page, 277, { above: 20 });
	page.write(ink(page, 990), page.box('h2', {}, { height: 40, above: 48, below: 20 }, 'Heading'), Array.from({ length: 7 }, () => page.words(4, { below: 20 })), block);
	assert.deepEqual([page.where(block).first, page.feet()[1]], [3, 0.26]);
	// Eight spaces of 20 under the heading: 40 px at three quarters. It misses by 37, and three are left over.
	page.run();
	assert.equal(page.where(block).first, 2);
});

/** A table with a head of 30 px, which stands again on each sheet the table goes on to, and rows so many px tall (or as given). */
const table = (page, ...rows) => page.box('table', {}, { again: 30 },
	page.box('thead', {}, {}, page.box('tr', {}, { height: 30 }, 'Head')),
	page.box('tbody', {}, {}, ...rows.map((row) => (typeof row === 'number' ? page.box('tr', {}, { height: row }, 'A row.') : row))));

test('a row that opens a sheet is reckoned without the table head that stands again above it: on the sheet it comes back to the table has its head', () => {
	const page = sheets();
	const block = table(page, 100, 100, 300, 100, 100);
	const row = block.children[1].children[2];
	page.write(paragraphs(page, 4), block, page.words(20));
	assert.deepEqual([page.where(row).first, page.where(row).top], [2, 30], 'it stands under the head there');
	const { report } = runs(page);
	// 480 px of paragraphs, 230 of table: the row misses by 10, and the four spaces give 17.
	assert.deepEqual(report.left.map(({ sheet, why }) => [sheet, why]), []);
	assert.equal(page.where(row).first, 1);
	const drawn = sheets();
	const cell = drawn.box('tr', {}, {}, drawn.picture(500));
	drawn.write(ink(drawn, 370), table(drawn, 100, 100, cell, 100, 100), drawn.words(20));
	drawn.run(new Map(), { tries: 0, most: 0 });
	// 400 px of room and 12 free: 388 of 500.
	assert.deepEqual(drawn.step().looks[0].map((one) => one.need), [0.776]);
});

test('a figure of text that may break is not the block that moved: the listing that opens it is', () => {
	const page = sheets();
	const listing = page.listing(14);
	const text = page.box('figure', { 'data-pe-tall': '' }, { above: 20 }, listing, page.words(6, { above: 10 }));
	page.write(ink(page, 700), text, page.words(20));
	const { report } = runs(page);
	assert.deepEqual(report.left.map(({ kind, why }) => [kind, why]), []);
	assert.deepEqual([page.where(listing).first, report.closed[0].released], [1, true]);
});

test('a document\'s figure may break between its card and its pages: the card alone is what moved', () => {
	const page = sheets();
	const card = page.box('div', { class: 'pe-doc-card' }, { height: 105 }, 'A card.');
	const sheet = () => page.box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h' }, { above: 14 }, page.picture(780));
	page.write(Array.from({ length: 8 }, () => page.words(5, { below: 14 })), page.box('figure', { class: 'pe-doc', 'data-pe-gen': '' }, { above: 14, below: 14, whole: false }, card, sheet(), sheet()));
	page.run();
	assert.equal(page.where(card).first, 1, 'it misses by 17 px, and the sheet has 112 px of spaces');
});

test('a hole that was left because no try remained does not say that nothing could have helped', () => {
	const why = (most) => {
		const page = sheets();
		page.write(paragraphs(page, 6), solid(page, 295));
		return page.run(new Map(), { tries: 0, most }).left.map((one) => one.why);
	};
	assert.deepEqual(why(1), [], 'one try closes it');
	assert.notDeepEqual(why(0), ['cannot-shrink']);
});

test('a drawing kept in a file of its own keeps 0.72: nothing is known of its type', () => {
	assert.equal(goes(0.6, 0.62, (page, height) => page.picture(height, {}, { natural: 600, src: '/img/flow.svg' })), 'too-small');
});

test('the report gives the scale of a picture in hundredths, however the picture was brought back', () => {
	const page = sheets();
	page.write(paragraphs(page, 5), ink(page, 40, { below: 20 }), figure(page, page.drawing(505)));
	const [{ scale, squeeze }] = page.run().closed;
	assert.equal(squeeze, 0.75);
	assert.equal(scale, Math.round(scale * 100) / 100);
});

test('tailPicture: a QR code of the edition\'s own is no picture to draw smaller', () => {
	const page = twoSheets((one) => one.box('div', { class: 'pe-card', 'data-pe-gen': '' }, {}, one.box('div', { class: 'pe-online' }, { padTop: 9, padBottom: 9 }, one.box('div', { class: 'pe-online-qr' }, {}, one.drawing(83, { width: 83 }, { view: [33, 33] })))));
	assert.equal(tail(page, 20) === null, true, 'the code of a card is taken');
});
