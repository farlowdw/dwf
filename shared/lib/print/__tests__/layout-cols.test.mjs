/**
 * layout-cols.test.mjs: the column a place across the page is in, as a layout tells it to a reader who asks for many
 * boxes at once (../measure/paginate.js > layoutApi > cols()), and the two readers who ask so: the look for holes
 * (../measure/holes.js > lookAt) and the look for where a cut rule ends (../measure/breaks.js > ruleEnds).
 *
 * Every rect is told from the window's edge, and the columns of a layout stand beside each other on the page: so the
 * column of a box needs the place the window is scrolled to, and that is a question to the layout each time it is asked.
 * cols() asks it once and gives a function for one reading. Two things can go wrong with such a function, and both are
 * held here on layouts the measure makes itself:
 *   it can cost what it was made to save: the place asked for again at every box;
 *   it can be kept too long: used for a look after the window moved, or after the columns were made anew at another
 *   width, it puts boxes on sheets they are not on. Nobody may keep one: every look asks for its own.
 *
 * THE STAGE lays its boxes out by what the measure wrote: it takes the columns' width, height and gap from the style
 * element that stands in the head, so a box is told to be in "column 4, from the top to 0.38 of the sheet" and its rects
 * are what a browser would say of it under the layout that stands, wherever the window is. Whoever asks for the window's
 * place is counted.
 *
 * HOW TO CHANGE IT
 *   Another reader that takes cols() goes into looks() with what it must learn, by the page's own numbers. A layout with
 *   columns of another kind is one more entry of LAYOUTS.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { cutPaint, planBreaks, readBreaks } from '../measure/breaks.js';
import { closeHoles, NEAR } from '../measure/holes.js';
import { standing } from '../measure/paginate.js';
import { h } from './fakeDom.mjs';
import { laidView, repeatsHeads } from './t6-sheets.mjs';

/** Where the page's body begins, px from the page's left edge: the columns are reckoned from there. */
const BODY = 37;

/** How far down each sheet its lines go, as a part of the sheet: every one but the last leaves a hole, each its own. */
const FEET = [0.73, 0.65, 0.58, 0.49, 0.38, 0.27, 0.1];

/** The sheets (from 0) that the page's quotation stands on, with a rule down its side. */
const QUOTED = [3, 4, 5, 6];
const RULE = ['rgb(9, 90, 180)', '3px'];

/** Half the least gap there is between two columns (paginate.js > GAP): a box may stick out so far and is still its column's. */
const BESIDE = 48;

/** What the measure's walk of the boxes reads of a box that asks for nothing, over what laidView() knows. */
const STILL = { overflowX: 'visible', overflowY: 'visible', minWidth: 'auto', minHeight: 'auto', contentVisibility: 'visible', contain: 'none', whiteSpace: 'normal', marginLeft: '0px', marginRight: '0px' };

/**
 * A page on paper's columns: { ...view, ctx, frame(), wide(px), move(px), asked(), looks(layout), truth() }. `feet`: how far
 * down each sheet its lines go; `each`: in how many paragraphs; `turned`: a piece of the page is turned to a landscape
 * sheet, which makes the step from one column to the next the landscape sheet's.
 *   frame()   the columns that stand, by the style element the measure wrote: { W, H, pitch }, null without any
 *   wide(px)  from now on the page is this wide in one plain column
 *   move(px)  scrolls the window to the side
 *   asked()   how often the window's place was asked for since the last time this was asked
 *   looks(layout)   what the two readers say of the page under a layout: { empty: [[sheet, part of it]] of every sheet but
 *             the last, rules: the picture of the quotation's rule }; truth() is what they must say, by the page's own numbers
 */
function columnStage({ feet = FEET, each = 1, turned = false } = {}) {
	const view = laidView();
	repeatsHeads(view);
	const { doc, win, text } = view;
	let at = 0;
	let asked = 0;
	let width = 0;
	Object.defineProperty(win, 'scrollX', { get() { asked += 1; return at; }, set(x) { at = x; } });
	win.matchMedia = (list) => ({ matches: list === 'all' || list === 'screen' });
	doc.styleSheets = [];
	const plain = win.getComputedStyle;
	win.getComputedStyle = (element) => ({ ...STILL, ...plain(element) });

	/** The last value of a property in the rules for one selector, in px. */
	const said = (css, selector, property) => {
		const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter((rule) => rule[1].trim() === selector);
		const values = rules.flatMap((rule) => Array.from(rule[2].matchAll(new RegExp(`(?:^|[ ;])${property}: ([\\d.]+)px`, 'g')), (one) => Number(one[1])));
		return values.at(-1);
	};
	const frame = () => {
		const style = doc.head.querySelector('style[data-pe-measure]');
		if (!style) return null;
		const [W, H, gap] = ['column-width', 'height', 'column-gap'].map((property) => said(style.textContent, 'body', property));
		return { W, H, pitch: W + gap };
	};
	/** A piece in a column, from and to in parts of a sheet's height, as the browser tells it now. */
	const rectOf = ({ column, from, to, left = 0, width: part = 1 }) => {
		const { W, H, pitch } = frame();
		const x = BODY + column * pitch + left * W - at;
		return { left: x, right: x + part * W, width: part * W, top: from * H, bottom: to * H, height: (to - from) * H };
	};
	const stand = (node, ...pieces) => Object.defineProperty(node, 'rects', { configurable: true, get: () => (frame() ? pieces.map(rectOf) : []) });
	Object.defineProperty(doc.body, 'rects', { get: () => [{ left: BODY - at, right: BODY - at + 600, width: 600, top: 0, bottom: 800, height: 800 }] });
	Object.defineProperty(doc.body, 'scrollWidth', { get: () => (frame() ? feet.length * frame().pitch - (frame().pitch - frame().W) : width) });
	Object.defineProperty(doc.body, 'offsetHeight', { get: () => 0 });

	const words = (column, from, to) => {
		const element = h(doc, 'p', {}, 'Words.');
		stand(element, { column, from, to });
		stand(element.firstChild, { column, from, to });
		return element;
	};
	const quote = h(doc, 'blockquote');
	stand(quote, ...QUOTED.map((column) => ({ column, from: 0, to: column === QUOTED.at(-1) ? feet[column] : 1 })));
	view.css(quote, { borderLeftStyle: 'solid', borderLeftWidth: RULE[1], borderLeftColor: RULE[0] });
	text.textContent = '';
	feet.forEach((foot, column) => {
		const holder = QUOTED.includes(column) ? quote : text;
		for (let part = 0; part < each; part += 1) holder.appendChild(words(column, (foot * part) / each, (foot * (part + 1)) / each));
		if (column === QUOTED.at(-1)) text.appendChild(quote);
	});
	if (turned) {
		// (a piece on a sheet of its own size after everything else: only its rules count here)
		const unit = h(doc, 'div', { class: 'pe-land', 'data-pe-land-i': '0' }, h(doc, 'div', { class: 'pe-land-body' }));
		Object.assign(unit.firstChild, { scrollWidth: 600 });
		text.appendChild(unit);
	}
	const ctx = view.contextFor({ paper: 'letter' });

	const looks = (layout) => {
		closeHoles(ctx, (why, read) => (why === 'holes' ? layout.measure({ read }) : null), new Map(), { tries: 0, most: 0, feet: 0 });
		const [holes] = view.log.read().steps.filter((step) => step.name === 'holes').at(-1).data.looks;
		const { answer } = layout.measure({ read: (api) => readBreaks(ctx, planBreaks(ctx), api, true) });
		return { empty: holes.map(({ sheet, empty }) => [sheet, empty]), rules: answer.cuts.map(({ paint }) => paint) };
	};
	const truth = () => ({
		empty: feet.slice(0, -1).map((foot, column) => [column + 1, Math.round((1 - foot) * 100) / 100]).filter(([, empty]) => empty > NEAR),
		rules: [cutPaint(...RULE, quote.rects.map(({ top, height }, at) => ({ top, height, foot: feet[QUOTED[at]] * frame().H })))],
	});
	return Object.assign(view, {
		ctx,
		frame,
		looks,
		truth,
		wide: (px) => { width = px; },
		move: (px) => { at = px; },
		asked: () => {
			const times = asked;
			asked = 0;
			return times;
		},
	});
}

/** The layouts: the plain one, one the browser shrinks, one that stays wider than its sheets, one with a turned piece. */
const LAYOUTS = [
	['at the sheet\'s own width', {}, 600, { W: 663, pitch: 759 }],
	['shrunk to make a wide thing fit', {}, 900, { W: 900, pitch: 996 }],
	['wider than the largest shrink', {}, 2000, { W: 994.5, pitch: 1090.5 }],
	['with a piece turned to a landscape sheet', { turned: true }, 600, { W: 663 }],
];

/** The columns a function puts places in: each column's own left edge, middle and right edge, and as far beside it as a box may stick out. */
function columnsBy(col, { W, pitch }, scroll) {
	return FEET.map((_, column) => {
		const from = BODY + column * pitch - scroll;
		return [-BESIDE + 0.25, 0, W / 2, W, W + BESIDE - 0.25].map((x) => col(from + x));
	});
}

test('cols() gives the column a place across the page is in, in every kind of layout and wherever the window stands', () => {
	const each = FEET.map((_, column) => Array.from({ length: 5 }, () => column));
	for (const [name, options, wide, is] of LAYOUTS) {
		const stage = columnStage(options);
		stage.wide(wide);
		for (const scroll of [0, 310, 5000]) {
			stage.move(scroll);
			const layout = standing(stage.ctx);
			const frame = stage.frame();
			assert.deepEqual({ ...frame, ...is }, frame, name);
			const { answer } = layout.measure({ read: (api) => ({ cols: columnsBy(api.cols(), frame, scroll), colOfX: columnsBy(api.colOfX, frame, scroll) }) });
			assert.deepEqual(answer, { cols: each, colOfX: each }, `${name}, scrolled ${scroll} px`);
			layout.end();
		}
	}
	// (the turned piece's columns stand further apart than the page's own would)
	const stage = columnStage({ turned: true });
	const layout = standing(stage.ctx);
	assert.ok(stage.frame().pitch > 759, `${stage.frame().pitch}`);
	layout.end();
});

test('the window\'s place is asked for when cols() is asked, once, and at no box after that', () => {
	const stage = columnStage();
	const layout = standing(stage.ctx);
	layout.measure({ read: (api) => {
		stage.asked();
		const col = api.cols();
		assert.equal(stage.asked(), 1);
		for (let x = 0; x < 5000; x += 5) col(x);
		assert.equal(stage.asked(), 0);
	} });
	layout.end();
});

test('each of the two readers asks for the window\'s place once, however many boxes it reads', () => {
	for (const each of [1, 60]) {
		// (sheets with no hole in them: what a look asks about a hole it found is another matter)
		const stage = columnStage({ each, feet: [...FEET.slice(1).fill(0.94), 0.1] });
		const layout = standing(stage.ctx);
		stage.asked();
		const seen = stage.looks(layout);
		assert.equal(stage.asked(), 2, `${each} paragraphs on a sheet`);
		assert.deepEqual(seen, stage.truth());
		assert.deepEqual([seen.empty.length, seen.rules.length], [0, 1]);
		layout.end();
	}
});

test('the window moved between two looks into one layout: each look reads the sheets by the place the window has then', () => {
	const stage = columnStage();
	const layout = standing(stage.ctx);
	const is = stage.truth();
	for (const scroll of [0, 759, 40, 2000]) {
		stage.move(scroll);
		assert.deepEqual(stage.looks(layout), is, `scrolled ${scroll} px`);
	}
	layout.end();
});

test('columns made anew at another width, or with the window at another place, are read by their own step and place', () => {
	const stage = columnStage();
	stage.wide(900);
	const layout = standing(stage.ctx);
	const steps = [];
	// (the wider step first: by it the fifth and the sixth column of the narrower one are one, to either reader)
	for (const [wide, scroll] of [[900, 0], [600, 0], [900, 1500], [900, 40], [600, 700]]) {
		layout.rest();
		stage.wide(wide);
		stage.move(scroll);
		layout.touch(null);
		layout.up();
		assert.deepEqual(stage.looks(layout), stage.truth(), `${wide} px wide, scrolled ${scroll} px`);
		steps.push(stage.frame().pitch);
	}
	assert.deepEqual(steps, [996, 759, 996, 996, 759]);
	layout.end();
});

test('columns that stayed up through a change are read by the place the window has then', () => {
	const stage = columnStage();
	const layout = standing(stage.ctx);
	const is = stage.truth();
	assert.deepEqual(stage.looks(layout), is);
	const first = stage.text.firstElementChild;
	layout.touch([first]);
	assert.equal(layout.stand([first]), true, 'the columns stay');
	stage.move(900);
	assert.deepEqual(stage.looks(layout), is);
	assert.equal(layout.stood(), 1);
	layout.end();
});
