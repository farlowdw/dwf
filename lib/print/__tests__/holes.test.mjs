/**
 * holes.test.mjs: closeHoles() (../measure/holes.js) on a fake page whose boxes this file sets by hand:
 * how often it looks at the page, and that a look is read again only once the page was changed.
 *
 * The real thing is a layout, so what a hole is and whether a picture drawn smaller stays is proved on real
 * pages (the print proof). Here: the rounds.
 *
 * HOW TO CHANGE IT
 *   A page is `stage()`: sheets of 1000 by 1000, one column each; `place(element, column, top, height)`
 *   says where a box is drawn. The measure is `measureOnce`, which notes why it was asked. `run()` is
 *   closeHoles() under the watch of told.mjs: a change of the page between two measures that the ledger did
 *   not tell of fails the test (the count's kept layout rests on that word).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeHoles } from '../measure/holes.js';
import { fakeView } from './fakeView.mjs';
import { toldGuard } from './told.mjs';

const SHEET = 1000;

/** A page with its boxes placed by hand, and a measure that counts its calls. */
function stage() {
	const view = fakeView();
	const { doc, text } = view;
	const ctx = view.contextFor({});
	const boxes = new Map();
	const rect = (box) => (box ? [{ left: box.column * SHEET, top: box.top, bottom: box.top + box.height, width: 600, height: box.height }] : []);
	const place = (element, column, top, height) => {
		boxes.set(element, { column, top, height });
		element.getClientRects = () => rect(boxes.get(element));
		element.getBoundingClientRect = () => rect(boxes.get(element))[0] || { left: 0, top: 0, bottom: 0, width: 0, height: 0 };
	};
	// (Every element answers; one nobody placed has no box.)
	for (const element of [doc.body, ...doc.body.querySelectorAll('*')]) {
		element.getClientRects = () => [];
		element.getBoundingClientRect = () => ({ left: 0, top: 0, bottom: 0, width: 0, height: 0 });
	}
	doc.createRange = () => {
		let of = null;
		return {
			selectNodeContents(node) {
				of = node.parentElement;
			},
			getClientRects: () => (of && of.getClientRects ? of.getClientRects() : []),
		};
	};
	const add = (tag, attrs = {}, words = '') => {
		const element = doc.createElement(tag);
		for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
		if (words) element.appendChild(doc.createTextNode(words));
		element.getClientRects = () => [];
		element.getBoundingClientRect = () => ({ left: 0, top: 0, bottom: 0, width: 0, height: 0 });
		text.appendChild(element);
		return element;
	};
	const calls = [];
	const api = {
		H: SHEET,
		sheets: 2,
		colOfX: (x) => Math.floor(x / SHEET),
		sheetOf: (element) => (boxes.has(element) ? boxes.get(element).column + 1 : null),
	};
	let onFit = null;
	let onMeasure = null;
	const guard = toldGuard(ctx);
	const measureOnce = (why, read) => {
		guard.measured(why);
		calls.push(why);
		if (onMeasure) onMeasure(why);
		if (why === 'fit' && onFit) onFit();
		return { answer: read ? read(api) : undefined, sheets: api.sheets };
	};
	const run = (gaveUp) => {
		const report = gaveUp ? closeHoles(ctx, measureOnce, gaveUp) : closeHoles(ctx, measureOnce);
		guard.done();
		return report;
	};
	// (whenMeasured: the page is laid out as it stands at every measure, a look or a try.)
	return { ctx, add, place, calls, measureOnce, run, api, whenFitted: (fn) => (onFit = fn), whenMeasured: (fn) => (onMeasure = fn) };
}

test('a hole nothing can be done about is looked at once: the next round reads the same look', () => {
	const { ctx, add, place, calls, run } = stage();
	// Sheet 1 ends 300 down; a piece of text kept whole, with no picture in it, starts sheet 2 and is 800 tall.
	// (Short text, not a box: a box held whole may be let break, which is a try of its own.)
	place(add('p', {}, 'Words on the first sheet.'), 0, 0, 300);
	place(add('div', { 'data-pe-solid': '' }, 'Text kept whole.'), 1, 0, 800);
	const report = run();
	assert.deepEqual(calls, ['holes'], 'one look, not one for every round');
	assert.equal(report.before, 1);
	assert.deepEqual(report.closed, []);
	assert.equal(report.left.length, 1);
	assert.equal(report.left[0].why, 'cannot-shrink');
	assert.equal(report.left[0].sheet, 1);
	// (The report shows each look that was made: a turn that changes nothing reads the same look and adds none.)
	const step = ctx.log.read().steps.filter((one) => one.name === 'holes')[0];
	assert.equal(step.data.looks.length, 1);
});

test('two holes nothing can be done about: still one look', () => {
	const { ctx, add, place, calls, run, api } = stage();
	api.sheets = 3;
	// Sheet 1 ends 600 down; a whole box of 500 starts sheet 2, and one of 700 starts sheet 3.
	place(add('p', {}, 'Words on the first sheet.'), 0, 0, 600);
	place(add('div', { 'data-pe-solid': '' }, 'Text kept whole.'), 1, 0, 500);
	place(add('div', { 'data-pe-solid': '' }, 'Another.'), 2, 0, 700);
	const report = run();
	assert.deepEqual(calls, ['holes']);
	assert.equal(report.before, 2);
	assert.deepEqual(
		report.left.map((hole) => [hole.sheet, hole.why]),
		[
			[1, 'cannot-shrink'],
			[2, 'cannot-shrink'],
		],
	);
});

test('once a picture was drawn smaller the page is looked at again', () => {
	const { ctx, add, place, calls, run, whenFitted } = stage();
	place(add('p', {}, 'Words on the first sheet.'), 0, 0, 300);
	const figure = add('figure', {});
	const picture = ctx.doc.createElement('img');
	figure.appendChild(picture);
	place(figure, 1, 0, 720);
	place(picture, 1, 0, 720);
	// The first try stays: from then on the figure is drawn on sheet 1.
	whenFitted(() => {
		place(figure, 0, 300, 680);
		place(picture, 0, 300, 680);
	});
	const report = run();
	assert.deepEqual(calls, ['holes', 'fit', 'holes'], 'a look, a try, and a fresh look at the changed page');
	assert.equal(report.closed.length, 1);
	assert.deepEqual(report.left, []);
	assert.equal(picture.getAttribute('data-pe-fitted') !== null, true);
});

/** A figure of 720 with its picture at the top of sheet 2, after 300 of words on sheet 1: it needs 0.956 of its size. */
function figureOnSheetTwo({ ctx, add, place }) {
	const words = add('p', {}, 'Words on the first sheet.');
	place(words, 0, 0, 300);
	const figure = add('figure', {});
	const picture = ctx.doc.createElement('img');
	figure.appendChild(picture);
	place(figure, 1, 0, 720);
	place(picture, 1, 0, 720);
	return { words, figure, picture };
}

/** The width the picture is drawn at now, in px (600 at its own size), and the scales that width was tried at. */
function drawnWidth(picture) {
	const width = picture.style.getPropertyValue('width');
	return width ? Number.parseInt(width, 10) : 600;
}

/** Lays the figure out at every measure: on sheet 1 when its picture is drawn at most `widest` px wide, else on sheet 2. */
function staysUnder(page, { figure, picture }, widest, widths = []) {
	page.whenMeasured((why) => {
		const width = drawnWidth(picture);
		if (why === 'fit') widths.push(width);
		const column = width <= widest ? 0 : 1;
		page.place(figure, column, column ? 0 : 300, 720);
		page.place(picture, column, column ? 0 : 300, 720);
	});
	return widths;
}

test('a picture that stays at no scale is given up after two tries, the largest and the smallest, and the look still stands', () => {
	const page = stage();
	const { picture } = figureOnSheetTwo(page);
	const widths = staysUnder(page, { figure: picture.parentElement, picture }, 0);
	const report = page.run();
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit'], 'two tries, and no fresh look at a page that is as it was');
	assert.deepEqual(widths, [573, 432], 'just under its need, then the smallest share it may be drawn at, 0.72');
	assert.deepEqual(report.closed, []);
	assert.equal(report.left[0].why, 'did-not-stay');
	assert.equal(picture.getAttribute('data-pe-fitted'), null, 'the tries were rolled back');
	assert.equal(picture.style.getPropertyValue('width'), '');
});

test('a picture that stays only when drawn smaller than its need: the largest scale between that holds it', () => {
	const page = stage();
	const { picture } = figureOnSheetTwo(page);
	// It stays from 0.90 of its size down (540 px of 600).
	const widths = staysUnder(page, { figure: picture.parentElement, picture }, 540);
	const report = page.run();
	assert.deepEqual(widths, [573, 432, 555, 537], 'the first, the smallest, then those between, largest first');
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit', 'fit', 'fit', 'holes'], 'and a fresh look at the changed page');
	assert.deepEqual(report.closed.map((hole) => hole.scale), [0.9]);
	assert.deepEqual(report.left, []);
	assert.equal(picture.getAttribute('data-pe-fitted'), '90');
});

test('a picture that stays at the smallest scale alone is left drawn there', () => {
	const page = stage();
	const { picture } = figureOnSheetTwo(page);
	const widths = staysUnder(page, { figure: picture.parentElement, picture }, 432);
	const report = page.run();
	assert.deepEqual(widths, [573, 432, 555, 537, 519, 501, 483, 465, 447], 'as many tries as there are scales');
	assert.equal(page.calls[page.calls.length - 1], 'holes', 'the page was changed: a fresh look');
	assert.deepEqual(report.closed.map((hole) => hole.scale), [0.72]);
	assert.equal(picture.style.getPropertyValue('width'), '432px');
	assert.equal(picture.getAttribute('data-pe-fitted'), '72');
});

test('a picture given up is not tried again in the same settle while its hole reads the same', () => {
	const page = stage();
	const { words, figure, picture } = figureOnSheetTwo(page);
	staysUnder(page, { figure, picture }, 0);
	const gaveUp = new Map();
	page.run(gaveUp);
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit']);
	page.calls.length = 0;
	const again = page.run(gaveUp);
	assert.deepEqual(page.calls, ['holes'], 'the second asking looks and tries nothing');
	assert.deepEqual(again.left.map((hole) => hole.why), ['did-not-stay']);
	// The same picture with other room is another question: it is tried.
	page.place(words, 0, 0, 290);
	page.calls.length = 0;
	page.run(gaveUp);
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit']);
	// And without the caller's memory every asking tries.
	page.calls.length = 0;
	page.run();
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit']);
});

/**
 * An animation's frames on paper at the top of sheet 2, after 300 of words on sheet 1: two frames in one row,
 * the first `first` px tall and the second `second`, each all picture.
 */
function framesOnSheetTwo({ ctx, add, place }, first, second) {
	place(add('p', {}, 'Words on the first sheet.'), 0, 0, 300);
	const figure = add('figure', { class: 'pe-anim' });
	const frames = ctx.doc.createElement('div');
	frames.setAttribute('class', 'pe-anim-frames');
	figure.appendChild(frames);
	const pictures = [first, second].map((height) => {
		const frame = ctx.doc.createElement('div');
		frame.setAttribute('class', 'pe-anim-frame');
		const picture = ctx.doc.createElement('img');
		frame.appendChild(picture);
		frames.appendChild(frame);
		place(frame, 1, 10, height);
		place(picture, 1, 10, height);
		return picture;
	});
	place(frames, 1, 10, Math.max(first, second));
	place(figure, 1, 0, 720);
	return { figure, pictures };
}

test('a frame of an animation beside one as tall is not tried: drawn smaller alone it leaves its row as tall as it was', () => {
	const page = stage();
	const { pictures } = framesOnSheetTwo(page, 700, 700);
	const report = page.run();
	assert.deepEqual(page.calls, ['holes'], 'one look and no try');
	assert.deepEqual(report.left.map((hole) => [hole.kind, hole.why]), [['picture', 'beside']]);
	assert.deepEqual(report.closed, []);
	assert.equal(pictures[0].style.getPropertyValue('width'), '', 'the page was never changed');
});

test('a frame taller than the others of its row, by however little, is tried as any picture is', () => {
	const page = stage();
	framesOnSheetTwo(page, 700, 699.5);
	const report = page.run();
	assert.deepEqual(page.calls, ['holes', 'fit', 'fit'], 'the largest scale and the smallest');
	assert.deepEqual(report.left.map((hole) => hole.why), ['did-not-stay']);
});
