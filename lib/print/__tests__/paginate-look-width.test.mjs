/**
 * paginate-look-width.test.mjs: how wide the page is laid out while the measure looks for the boxes that print
 * otherwise than they lay out in columns (../measure/paginate.js > columnsUp, the comment that begins "The look is a
 * question about styles"; ../measure/landscape.js > at()). When the look comes is paginate-look.test.mjs's.
 *
 * WHY THE WIDTH COUNTS
 *   A site's own rule can display a box between two widths of its container alone (a container query). A box that is
 *   not displayed as the look passes is passed over "with everything in it", so a look made at another width than the
 *   columns' misses what stands in such a box: the page breaks in it are not counted, and the page prints on more
 *   sheets than were told. So the probe, under which the look is made, is as wide as the columns will be:
 *     the sheet's width where the page fits its sheets;
 *     the width the page is shrunk from where it stays wider, and never more than a sheet is shrunk from;
 *     and with the turned pieces at their own sheet's width, shrunk with the page.
 *   What that costs is one layout more for a page that stays wider, and none for any other: the probe is written again
 *   there alone.
 *
 * HOW IT WORKS
 *   A page of t4-walkStage.mjs with rules that ask how wide the text is laid out just then (textWidth, turnedWidth: read
 *   from the measure's own style elements in the head, else the window's). In each box that such a rule shows stands
 *   one that asks for a sheet before itself: marked, it was met. The sheet is Letter: 663 px of text upright, 903 turned.
 *
 * HOW TO CHANGE IT
 *   A new kind of page that is laid out at a width of its own is one more entry of PAGES, with the widths worked out by
 *   hand and what it costs in layouts.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { standing } from '../measure/paginate.js';
import { own, walkStage } from './t4-walkStage.mjs';

/** How wide the window lays the page out where no style of the measure's says otherwise. */
const WINDOW = 1280;

/** The text of a Letter sheet, upright and turned, and the most a sheet is shrunk from (paginate.js > MOST_SHRINK), in px. */
const SHEET = 663;
const TURNED = 903;
const MOST = 1.5 * SHEET;

/**
 * The pages: `sticks`, how wide the widest box of the upright text is; `turned`, how wide the widest thing in the turned
 * piece is, where there is one. Worked out by hand: `text`, the width of the upright columns, and `body`, of the
 * turned piece's; `writes`, how often the probe is written while it stands; `layouts`, how many a set of columns costs.
 *   Upright: the probe with the page's width read under it, and the columns. A turned piece costs one more: hidden while
 * the page's own width is read, shown at its sheet's width for its own. (It was two more: the look came after the
 * probe, and had the page laid out at the window's width for it.) A page that stays wider costs one more: the probe again.
 */
const PAGES = {
	'the page fits its sheets': { sticks: 663, text: 663, writes: 0, layouts: 2 },
	'half a px past the sheet is no page that is wider': { sticks: 663.5, text: 663, writes: 0, layouts: 2 },
	'the page stays wider than its sheets': { sticks: 900, text: 900, writes: 1, layouts: 3 },
	'the page is wider than a sheet is shrunk from': { sticks: 5000, text: 994.5, writes: 1, layouts: 3 },
	'a piece is turned': { sticks: 663, turned: 903, text: 663, body: 903, writes: 1, layouts: 3 },
	'a piece is turned and the page stays wider': { sticks: 795.6, turned: 903, text: 795.6, body: 1083.6, writes: 2, layouts: 4 },
	'a piece is turned and the page is wider than a sheet is shrunk from': { sticks: 5000, turned: 903, text: 994.5, body: 1354.5, writes: 2, layouts: 4 },
	// (1354.5 of 903 is half as much again: the page is shrunk as far for its turned piece as for a box of 994.5 px upright)
	'a turned piece stays wider than its own sheet': { sticks: 663, turned: 1354.5, text: 994.5, body: 1354.5, writes: 2, layouts: 4 },
};

/** The width that the measure's styles in the head give what `selector` names, in px, the last word winning; null where none does. */
function given(doc, selector) {
	let width = null;
	for (const { textContent } of doc.head.children) {
		for (const [, declared] of textContent.matchAll(new RegExp(`(?:^|[\\s}])${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'g'))) {
			const found = /(?:^|[\s;])width: ([\d.]+)px !important/.exec(declared);
			if (found) width = Number(found[1]);
		}
	}
	return width;
}

/** How wide the upright text is laid out now, and a turned piece's: its body has a width of its own, or the text's. */
const textWidth = (doc) => given(doc, 'body') ?? WINDOW;
const turnedWidth = (doc) => given(doc, '.pe-land-body') ?? textWidth(doc);

/** Within a hundredth of a px: the widths are products. */
const near = (a, b) => Math.abs(a - b) < 0.01;

/**
 * A page of PAGES on a stage. In the upright text and, where a piece is turned, in it: a box displayed at the columns'
 * width alone ("upright", "across"), one displayed at the window's alone ("upright-screen", "across-screen") and one at
 * the sheet's own ("upright-sheet"), each with a box in it that asks for a sheet before itself (its name and "-in").
 * `stage.sticks` may be changed; `stage.asked` is called whenever a width is read.
 */
function staged({ sticks, turned, text, body }) {
	const stage = walkStage({ rules: [[own('data-before'), { breakBefore: 'page' }]] });
	const { doc, box, put, at, rule } = stage;
	const shownAt = (id, width, wanted) => {
		rule((element) => element.id === id && !near(width(doc), wanted), { display: 'none' });
		return box(id, box(`${id}-in`, { 'data-before': '' }));
	};
	put(box('first'), shownAt('upright', textWidth, text), shownAt('upright-screen', textWidth, WINDOW), shownAt('upright-sheet', textWidth, SHEET));
	if (turned) {
		put(box('unit', { class: 'pe-land', 'data-pe-land-i': '0' }, box('unit-body', { class: 'pe-land-body' }, shownAt('across', turnedWidth, body), shownAt('across-screen', turnedWidth, WINDOW))));
		rule((element) => element.id === 'unit' && doc.head.children.some((style) => style.textContent.includes('.pe-land { display: none')), { display: 'none' });
		Object.defineProperty(at('unit-body'), 'scrollWidth', { get() {
			stage.asked();
			return turned;
		} });
	}
	put(box('last', box('last-in')));
	Object.assign(stage, { sticks, asked() {} });
	Object.defineProperty(stage, 'wide', { get() {
		stage.asked();
		return stage.sticks;
	} });
	return stage;
}

/** Calls `read` when the first box of the text is looked at while the probe stands: once for each look. */
function whenLooked(stage, read) {
	const { win } = stage;
	const { getComputedStyle } = win;
	win.getComputedStyle = (element, part) => {
		if (element.id === 'first' && stage.up().includes('probe')) read();
		return getComputedStyle(element, part);
	};
}

/** The boxes of a page that a look at the columns' own width finds. */
const wanted = ({ turned, text }) => ['upright-in', ...(text === SHEET ? ['upright-sheet-in'] : []), ...(turned ? ['across-in'] : [])];

test('what the page\'s own rules display at the columns\' width alone is looked at and marked, and what they display at the window\'s or the sheet\'s alone is passed over: the look is made as wide as the columns are', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		const { doc, ctx } = stage;
		const looks = [];
		whenLooked(stage, () => looks.push([textWidth(doc), page.turned ? turnedWidth(doc) : null]));
		const layout = standing(ctx);
		assert.deepEqual(stage.marked(), wanted(page), name);
		assert.ok(near(textWidth(doc), page.text), `${name}: the columns are ${page.text} px wide (${textWidth(doc)})`);
		if (page.turned) assert.ok(near(turnedWidth(doc), page.body), `${name}: the turned columns ${page.body} (${turnedWidth(doc)})`);
		assert.equal(looks.length, 1, name);
		assert.ok(near(looks[0][0], page.text), `${name}: looked at as wide as that (${looks[0][0]})`);
		if (page.turned) assert.ok(near(looks[0][1], page.body), `${name}: the turned piece too (${looks[0][1]})`);

		// (once more, from the walk before: as wide, and a walk of the whole page under the columns has nothing to add)
		layout.touch([stage.at('last')]);
		layout.rest();
		layout.up();
		assert.deepEqual(stage.marked(), wanted(page), `${name}, once more`);
		assert.equal(layout.measure({ read: () => null }).laid.whole, false, 'made from the walk before');
		assert.equal(layout.audit(), true, name);
		layout.end();
		assert.deepEqual(stage.marked(), [], name);
	}
});

/** What the measure's styles in the head declare for `tag`, each with its value; the body's width left out. */
function declared(doc, tag) {
	const said = {};
	for (const { textContent } of doc.head.children) {
		for (const [, body] of textContent.matchAll(new RegExp(`(?:^|[\\s}])${tag} \\{([^}]*)\\}`, 'g'))) {
			for (const [, name, value] of body.matchAll(/([\w-]+): ([^;]+);/g)) said[name] = value;
		}
	}
	delete said.width;
	return said;
}

test('the probe takes off the body what the columns take off it, its margin, its padding, its border and a box sized with them, each time it is written: the width is the text\'s own under both', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		const { doc, ctx } = stage;
		let probe = null;
		whenLooked(stage, () => { probe = { html: declared(doc, 'html'), body: declared(doc, 'body') }; });
		const layout = standing(ctx);
		assert.deepEqual(probe.body, { 'box-sizing': 'content-box !important', margin: '0 !important', padding: '0 !important', border: '0 !important', overflow: 'visible !important' }, name);
		assert.deepEqual(probe.html, { overflow: 'visible !important' }, `${name}: and nothing is said of the page's own height`);
		for (const tag of ['html', 'body']) {
			const columns = declared(doc, tag);
			for (const [property, value] of Object.entries(probe[tag])) assert.equal(columns[property], value, `${name}: ${tag} ${property}`);
		}
		layout.end();
	}
});

test('the shrink that says the width is the one the sheets are told to have', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const layout = standing(staged(page).ctx);
		const { shrink } = layout.measure({ read: () => null });
		assert.ok(near(shrink * SHEET, page.text), `${name}: ${shrink}`);
		if (page.turned) assert.ok(near(shrink * TURNED, page.body), name);
		assert.ok(shrink * SHEET <= MOST + 0.01);
		layout.end();
	}
});

test('a page that comes to stay wider between two layouts: what its new width displays is looked at, although no change names it', () => {
	const stage = staged({ ...PAGES['the page stays wider than its sheets'], sticks: 663 });
	const { ctx, at } = stage;
	const layout = standing(ctx);
	assert.deepEqual(stage.marked(), ['upright-sheet-in'], 'as wide as its sheet, the box for 900 px is not displayed');
	stage.sticks = 900;
	layout.touch([at('last')]);
	layout.rest();
	layout.up();
	assert.equal(layout.measure({ read: () => null }).laid.whole, false);
	assert.ok(stage.marked().includes('upright-in'));
	assert.equal(layout.audit(), true);
	layout.end();
});

/** What the browser is made to do from now on: `writes`, how often a probe that stands is written; `layouts`, how often it has to lay the page out for an answer. */
function watched(stage) {
	const { doc, seen, at } = stage;
	const did = { writes: 0, layouts: 0 };
	const { createElement } = doc;
	doc.createElement = (tag) => {
		const element = createElement.call(doc, tag);
		if (tag !== 'style') return element;
		let kind = element;
		while (!Object.hasOwn(kind, 'textContent')) kind = Object.getPrototypeOf(kind);
		const text = Object.getOwnPropertyDescriptor(kind, 'textContent');
		Object.defineProperty(element, 'textContent', {
			get: () => text.get.call(element),
			set: (value) => {
				if (element.isConnected && !element.hasAttribute('data-pe-measure')) did.writes += 1;
				text.set.call(element, value);
			},
		});
		return element;
	};
	// (A question about a style, a size or a place is answered from the layout that stands; one asked after a style
	// element or the page changed has the page laid out for it. A style element written again counts, whatever it says.)
	let stood = null;
	stage.asked = () => {
		const now = [did.writes, ...doc.head.children.map((style) => style.textContent), stage.body()].join('\n');
		if (now !== stood) did.layouts += 1;
		stood = now;
	};
	const first = (object, name) => {
		const answer = object[name];
		object[name] = function question(...rest) {
			stage.asked();
			return answer.apply(this, rest);
		};
	};
	// (the stage notes every style asked for and every layout asked for by hand)
	first(seen, 'push');
	first(doc.body, 'getBoundingClientRect');
	for (const name of ['getBoundingClientRect', 'getClientRects']) first(Object.getPrototypeOf(at('text')), name);
	return did;
}

test('the probe is written again only where the page is laid out at another width, and a set of columns costs the layouts that needs', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		const layout = standing(stage.ctx);
		layout.rest();
		layout.touch(null);
		const did = watched(stage);
		layout.up();
		assert.deepEqual(did, { writes: page.writes, layouts: page.layouts }, name);
		layout.end();
	}
});
