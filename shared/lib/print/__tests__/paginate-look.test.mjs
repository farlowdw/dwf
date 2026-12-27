/**
 * paginate-look.test.mjs: when the measure looks for the boxes that print otherwise than they lay out in columns
 * (../measure/paginate.js > columnsUp; what it finds and marks is paginate-walk.test.mjs's), told by the order of what the
 * browser is asked and told while a set of columns is made.
 *
 * THE ORDER, AND WHAT GOES WRONG WITHOUT IT
 *   A set of columns begins with the probe: a style element that lays the page out as one plain column at the sheet's
 *   width. Every question about a style is answered from the layout that stands, and one asked while none does has the
 *   whole page laid out for the answer. So:
 *   the look is made with the probe still in, from the layout the probe's own questions made. Made after the probe has
 *     gone, it costs a layout of the page at the window's width that nothing else reads: nothing shows it but the time.
 *   Not before the page's width was read, and not before what sticks out of the sheet was brought in, which changes the
 *     page: the look is of the page as it is then.
 *   Where a piece of the page is turned to a landscape sheet, the probe hides the turned pieces while the page's width is
 *     read, and shows them at their own sheet's width while theirs is. The look comes after both, under the probe as on
 *     any page: a look at such a piece hidden would pass over it, and the sheet it asks for before itself would not be
 *     counted; and a look made once the probe had gone was a look at the page as wide as the window, where a box that
 *     the page's own rules show at the columns' width alone has no box (paginate.js > columnsUp).
 *   And the width under the probe is the columns': a page that stays wider than its sheets is laid out wider, and the
 *     probe is given that width before the look.
 *   The marks are written with the probe gone and the columns not yet in. Under the probe each is a change that the
 *     next question pays for; under the columns a box that was a scroll container stays one (paginate.js).
 *   And a look that fails leaves nothing behind: no style element, no mark, and of what was brought in only what the
 *     ledger can take back.
 *
 * HOW IT WORKS
 *   PAGES are pages of t4-walkStage.mjs with a box that scrolls (the look finds it and the walk marks it), one of them
 *   with something that sticks out, one with a turned piece, one with both. story(stage) is what the browser was asked and
 *   told, line by line: what, of which boxes, and which of the measure's style elements stood in the head just then.
 *
 * HOW TO CHANGE IT
 *   A new step of columnsUp shows as a new line of a story: say in WHY above what its place is for, then put the line into
 *   the stories. A question the step asks of the page is a line only if watched() is told to note it.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { standing } from '../measure/paginate.js';
import { settle } from '../measure/settle.js';
import { pageText } from './fakeDom.mjs';
import { own, SCROLLS, walkStage } from './t4-walkStage.mjs';

/** The lines of the stories, by what they say. `the walk` stands for the boxes a walk of that page looks at. */
const MARGINS = 'under neither: a question to the root';
const WIDTH = 'under the probe: the page\'s width is read';
const TURNED = 'under the probe: the turned piece\'s width is read';
const NEAR_EDGE = 'under the probe: a question to far-in';
const BROUGHT = 'under the probe: a change of far-in';
const LOOK = 'under the probe: a question to the walk';
const MARKS = 'under neither: a change of scrolls';
const MARKS_TURNED = 'under neither: a change of scrolls, unit, turned';
const COLUMNS = 'under the columns: laid out';

/**
 * What is told while the columns of each page are made, for the first time and once more. (The sheet's margins are asked
 * for once, before anything is changed: every set of columns the layout makes later takes that answer.)
 */
const PAGES = {
	'nothing sticks out, nothing is turned': { first: [MARGINS, WIDTH, LOOK, MARKS, COLUMNS], again: [WIDTH, LOOK, MARKS, COLUMNS] },
	// (what was brought in stays in: nothing sticks out of the page any more the second time)
	'something sticks out': { wide: true, first: [MARGINS, WIDTH, NEAR_EDGE, BROUGHT, WIDTH, LOOK, MARKS, COLUMNS], again: [WIDTH, LOOK, MARKS, COLUMNS] },
	'a piece is turned': { turned: true, first: [MARGINS, WIDTH, TURNED, LOOK, MARKS_TURNED, COLUMNS], again: [WIDTH, TURNED, LOOK, MARKS_TURNED, COLUMNS] },
	'a piece is turned and something sticks out': {
		turned: true, wide: true,
		first: [MARGINS, WIDTH, NEAR_EDGE, BROUGHT, WIDTH, TURNED, LOOK, MARKS_TURNED, COLUMNS], again: [WIDTH, TURNED, LOOK, MARKS_TURNED, COLUMNS],
	},
};

/** Every box of a page a walk of the whole page looks at. */
const everyBox = (stage) => stage.at('__docusaurus').querySelectorAll('*').map((element) => element.id);

/** The measure's style elements in the head (stage.up()) without the frame's two, which stand all the while. */
const under = (up) => (up.includes('probe') ? 'under the probe' : up.includes('columns') ? 'under the columns' : 'under neither');

/** A page of PAGES on a stage whose `seen` also notes when the widths are read and when a box's own style is written. */
function staged({ wide = false, turned = false }) {
	const stage = walkStage({ rules: [[own('data-scrolls'), SCROLLS]] });
	const { doc, box, put, at, seen, up } = stage;
	put(box('before'), box('holder', box('changed', box('changed-in')), box('next')), box('scrolls', { 'data-scrolls': '' }));
	if (turned) {
		put(box('unit', { class: 'pe-land', 'data-pe-land-i': '0' }, box('unit-body', { class: 'pe-land-body' }, box('turned', { 'data-scrolls': '' }))));
		// (css/print/_landscape.scss: a turned piece asks for a sheet before itself and after. And it is hidden while the probe hides it.)
		stage.rule('.pe-land', { breakBefore: 'page', breakAfter: 'page' });
		stage.rule((element) => element.id === 'unit' && doc.head.children.some((style) => /\.pe-land \{ display: none/.test(style.textContent)), { display: 'none' });
		Object.defineProperty(at('unit-body'), 'scrollWidth', { get() {
			seen.push({ what: 'unit', up: up() });
			return 900;
		} });
	}
	put(box('far', box('far-in')));
	const farIn = at('far-in');
	if (wide) {
		// (40 px of margin past the sheet's edge, until the margin is trimmed: bringin.js)
		farIn.getBoundingClientRect = () => ({ left: 0, right: 663, top: 0, bottom: 10, width: 663, height: 10 });
		stage.rule((element) => element === farIn && !farIn.style.getPropertyValue('margin-right'), { marginRight: '40px' });
	}
	Object.defineProperty(stage, 'wide', { get() {
		seen.push({ what: 'width', up: up() });
		return wide && !farIn.style.getPropertyValue('margin-right') ? 703 : 663;
	} });
	for (const element of doc.body.querySelectorAll('*')) {
		const { style } = element;
		const { setProperty } = Object.getPrototypeOf(style);
		style.setProperty = (...asked) => {
			seen.push({ what: 'written', of: element, up: up() });
			setProperty.apply(style, asked);
		};
	}
	return stage;
}

/** What the browser was asked and told since stage.clear(), up to the first layout of the columns; `walk`: the boxes a walk is to look at. */
function story(stage, walk = everyBox(stage)) {
	const lines = [];
	for (const { what, of, up } of stage.seen) {
		const last = lines.at(-1);
		if (last && last.what === what && last.up === up) last.of.push(of);
		else lines.push({ what, up, of: [of] });
		if (what === 'laid out' && up.includes('columns')) break;
	}
	const says = {
		width: () => 'the page\'s width is read',
		unit: () => 'the turned piece\'s width is read',
		'laid out': () => 'laid out',
		style: (ids) => `a question to ${ids.join() === walk.join() ? 'the walk' : ids.join(', ')}`,
		// (several properties of one box are one change of it)
		written: (ids) => `a change of ${Array.from(new Set(ids)).join(', ')}`,
	};
	const nameOf = (element) => (element === stage.html ? 'the root' : element && element.id);
	return lines.map(({ what, up, of }) => `${under(up)}: ${says[what](of.map(nameOf))}`);
}

test('the look is made under the probe, once the page is as wide as it will be, also where a piece is turned; and the marks come between the probe and the columns', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		stage.clear();
		const layout = standing(stage.ctx);
		assert.deepEqual(story(stage), page.first, name);
		layout.rest();
		layout.touch(null); // (a change nobody can name: the page is walked whole once more)
		stage.clear();
		layout.up();
		assert.deepEqual(story(stage), page.again, `${name}, once more`);
		layout.end();
	}
});

test('a look made from the walk before has the same place', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		const layout = standing(stage.ctx);
		layout.touch([stage.at('changed')]);
		layout.rest();
		stage.clear();
		layout.up();
		assert.deepEqual(story(stage, ['changed', 'changed-in', 'next', 'holder']), page.again, name);
		layout.end();
	}
});

test('a turned piece is looked at as it prints: the sheets it asks for are marked, and what scrolls in it', () => {
	const stage = staged({ turned: true });
	const layout = standing(stage.ctx);
	const { style } = stage.at('unit');
	assert.deepEqual(['break-before', 'break-after'].map((name) => [style.getPropertyValue(name), style.getPropertyPriority(name)]), [['column', 'important'], ['column', 'important']]);
	assert.equal(stage.at('turned').style.getPropertyValue('overflow'), 'clip');
	layout.end();
});

/** What the probe says while the look asks its first question, and whether the columns' style is made by then: { probe, columns }. */
function atTheLook(stage) {
	const { doc, win } = stage;
	const made = [];
	const { createElement } = doc;
	doc.createElement = (tag) => {
		const element = createElement.call(doc, tag);
		made.push(element);
		return element;
	};
	const at = [];
	const { getComputedStyle } = win;
	win.getComputedStyle = (element, part) => {
		if (element.id === 'before') at.push({ probe: doc.head.children.filter((style) => style.textContent.startsWith('html {')).map((style) => style.textContent).join(''), columns: made.some((one) => one.hasAttribute('data-pe-measure')) });
		return getComputedStyle(element, part);
	};
	standing(stage.ctx).end();
	return at;
}

test('the look is made before the columns\' style is made, and under a probe that hides nothing: a turned piece stands at its own sheet\'s width', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const at = atTheLook(staged(page));
		assert.equal(at.length, 1, name);
		assert.equal(at[0].columns, false, name);
		assert.equal(/display: none/.test(at[0].probe), false, `${name}: nothing is hidden from the look`);
		assert.equal(/\.pe-land-body \{ width: \d/.test(at[0].probe), Boolean(page.turned), name);
	}
});

test('a page that stays wider than its sheets is looked at as wide as its columns will be', () => {
	// (the stage's sheet is 663 px wide; a body that reads 900 is shrunk from that, and so are its columns)
	const widthAt = (probe) => Number(/body \{[^}]*?width: ([\d.]+)px/.exec(probe)[1]);
	const plain = atTheLook(staged({}));
	assert.equal(widthAt(plain[0].probe), 663, 'a page that fits is looked at as wide as the sheet');
	const stage = staged({});
	Object.defineProperty(stage, 'wide', { get: () => 900 });
	const wide = atTheLook(stage);
	assert.equal(widthAt(wide[0].probe), 900, 'and one that does not, as wide as it is laid out: a box that its own rules show at that width alone is there to be looked at');
	// (and never wider than the browser shrinks a sheet from)
	const wider = staged({});
	Object.defineProperty(wider, 'wide', { get: () => 5000 });
	const most = widthAt(atTheLook(wider)[0].probe);
	assert.ok(most > 900 && most < 5000, `the most a sheet is shrunk from: ${most}`);
});

test('the probe says nothing of a box the look asks about: its rules are the root\'s, the body\'s and the marked dropdowns\' alone', () => {
	const stage = staged({ wide: true });
	const { doc, win } = stage;
	const probes = new Set();
	const asked = new Set();
	const { getComputedStyle } = win;
	win.getComputedStyle = (element, part) => {
		if (stage.up().includes('probe')) {
			asked.add(element.localName);
			for (const style of doc.head.children) if (style.textContent.startsWith('html {')) probes.add(style.textContent);
		}
		return getComputedStyle(element, part);
	};
	standing(stage.ctx).end();
	const selectors = Array.from(probes).flatMap((css) => Array.from(css.matchAll(/([^{}]+)\{[^{}]*\}/g), ([, selector]) => selector.trim()));
	assert.deepEqual(selectors, ['html', 'body', 'details[data-pe-closed]:not([open])::details-content']);
	assert.deepEqual([asked.has('div'), asked.has('html'), asked.has('body')], [true, false, false]);
});

test('what the look took is told as the walk\'s, on whichever side of the probe it was made', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		Object.assign(stage.cost, { width: 7, look: 0.5, layout: 11 });
		const layout = standing(stage.ctx);
		const { laid } = layout.measure({ read: () => null });
		// (what is brought in belongs to the probe: its question, and the width read once more)
		const probe = page.wide ? 7 + 0.5 + 7 : 7;
		assert.deepEqual(laid, { probe, walk: everyBox(stage).length * 0.5, columns: 11, whole: true }, name);
		layout.end();
	}
});

/** The look fails at a box: `scrolls`, which nothing asks about before the look does. */
function failing(stage) {
	const { getComputedStyle } = stage.win;
	stage.win.getComputedStyle = (element, part) => {
		if (element.id === 'scrolls') throw new Error('no style to be had');
		return getComputedStyle(element, part);
	};
	return () => {
		stage.win.getComputedStyle = getComputedStyle;
	};
}

test('a look that fails leaves no style element and no mark, and of what was brought in only what the ledger takes back: made for the first time and once more', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		for (const when of ['first', 'again']) {
			const stage = staged(page);
			const { doc, win, ctx, ledger } = stage;
			const asFound = pageText(doc);
			win.scrollY = 40;
			let make = () => standing(ctx);
			if (when === 'again') {
				const layout = standing(ctx);
				layout.rest();
				layout.touch(null);
				make = () => layout.up();
			}
			failing(stage);
			stage.clear();
			// (the reader's place is the one of before the first columns, wherever the window is by now)
			if (when === 'again') win.scrollY = 0;
			assert.throws(make, /no style to be had/, `${name}, ${when}`);
			assert.equal(stage.seen.some(({ what, up }) => what === 'laid out' && up.includes('columns')), false, 'it failed before the columns were in');
			assert.deepEqual([stage.up(), stage.marked(), win.scrollY], ['', page.wide ? ['far-in'] : [], 40], `${name}, ${when}`);
			assert.equal(ledger.size, page.wide ? 1 : 0, `${name}, ${when}`);
			ledger.restore();
			assert.equal(pageText(doc), asFound, `${name}, ${when}`);
		}
	}
});

test('a settle whose look fails answers with the estimate and leaves nothing of the measure\'s on the page; the next one counts as if nothing had been', () => {
	for (const [name, page] of Object.entries(PAGES)) {
		const stage = staged(page);
		const { doc, ctx, ledger, log } = stage;
		doc.createRange = () => ({ setStart() {}, setEnd() {}, selectNodeContents() {}, getClientRects: () => [] });
		const asFound = pageText(doc);
		const mend = failing(stage);
		assert.equal(settle(ctx).exact, false);
		mend();
		assert.deepEqual(log.read().issues.map(({ code, data }) => [code, data.message]), [['failed:measure', 'no style to be had']], name);
		// (what was brought in stays, as the page is still printed: it goes with the ledger)
		assert.deepEqual([stage.up(), stage.marked()], ['', page.wide ? ['far-in'] : []], name);
		const next = settle(ctx);
		assert.deepEqual([next.exact, next.sheets, stage.up(), log.read().issues.length], [true, 3, '', 1], name);
		ledger.restore();
		assert.equal(pageText(doc), asFound, name);
	}
});
