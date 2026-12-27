/**
 * landscapePaper.test.mjs: what is a piece that can stand on a landscape sheet is what PRINTS (../measure/landscape.js >
 * guess, correct, fitRooms): what a page hides on screen and shows on paper is one, what it keeps off paper is none and
 * gets no sheet, and whether one prints only a layout can say. What the screen shows is the first guess, and what a layout
 * said against it is the next settle's: so the units are made a second time once, not at every count. So it is with what
 * stands beside a piece: a box that prints nothing gets no sheet between two landscape ones, and parts no heading from its piece.
 * A picture for each colour mode, one that is shown on one side only, in the common cases: v2-land-again.test.mjs,
 * l2-land.test.mjs. What goes along with a piece: landscape.test.mjs, landscapeCost.test.mjs.
 * Run with `npm run test:shared`, or on its own with `node --test shared/lib/print/__tests__/landscapePaper.test.mjs`.
 *
 * HOW IT WORKS
 *   pageOf(blocks) is paperView() of t2-paper.mjs with blocks that show in some states of the page only: `shows(state)`
 *   says whether one does, state: { paper: a layout stands, so the print rules are in force; tone; unit: the block stands
 *   on a landscape sheet }. count(options) is one stay: the page entered, settled and left; what it gives is said there.
 *   `ruled` among its options: the print rules are in force all along, as they are where lastsheet.js settles once more.
 *   { picture: px high }, { wide: rows } are a picture and a table that the option takes: larger by a good deal there.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { UNIT, handOf, piecesOf, toggled, turnWide } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { comparable, paperView, stepsOf } from './t2-paper.mjs';

/** See HOW IT WORKS. */
function pageOf(blocks) {
	const view = paperView(blocks.map((block) => (block.picture ? { pic: block.picture, wide: 600, raster: 1900 } : block.wide ? { table: block.wide } : block)));
	const { doc, win, text } = view;
	const state = { tone: 'light', ruled: false };
	const rules = new Map();
	const paper = () => state.ruled || doc.body.getClientRects().length > 0;
	const shown = (el, onPaper = paper()) => !rules.has(el) || rules.get(el)({ ...state, paper: onPaper, unit: Boolean(el.closest(`.${UNIT}`)) });
	const styleOf = win.getComputedStyle;
	win.getComputedStyle = (el, ...rest) => (shown(el) ? styleOf(el, ...rest) : { ...styleOf(el, ...rest), display: 'none' });
	/** Has an element show where `shows` says so, on screen and in the layout. */
	const rule = (el, shows) => {
		rules.set(el, shows);
		const { getClientRects } = el;
		const own = el.style.getPropertyValue.bind(el.style);
		el.getClientRects = () => (shown(el, true) ? getClientRects.call(el) : []);
		el.checkVisibility = () => shown(el);
		// (what is hidden leaves its spaces, as the empty paragraph of a hidden picture does)
		el.style.getPropertyValue = (name) => (name === 'height' && !shown(el, true) ? '0.001px' : own(name));
	};
	blocks.forEach((block, at) => {
		const el = view.block(at);
		if (block.shows) rule(el, block.shows);
		if (!block.wide) return;
		// (what the edition writes on a table that is wider than its column and fits the landscape one)
		el.setAttribute('data-pe-fit', '');
		el.style.setProperty('--pe-table-em', '70');
	});
	/**
	 * One stay: { turned, names, by, wide, blank, onPaper, beside, sheets, land, empty, measures, layouts, again, press(name) }.
	 * `wide`, the pieces the options step hears of; `blank`, `onPaper`, `beside`, what the step says was guessed wrong; `land`, how
	 * many landscape sheets there are, and `empty`, how many of them have nothing on them; press(name), the reader's
	 * list after that piece's button, null where it has none.
	 */
	const count = ({ look = () => {}, without = [], ruled = false, ...options } = {}) => {
		Object.assign(state, { tone: options.tone || 'light', ruled });
		const rest = comparable(doc);
		const ctx = view.enter(options, { more: ({ ledger }) => without.forEach((at) => ledger.attr(view.block(at), 'data-pe-skip', '')) });
		const said = stepsOf(view, 'landscape').length;
		const { turned, sheets, perSheet, measures, layouts, again, converged } = settle(ctx, { standing: view.standing });
		assert.equal(converged, true);
		const pieces = piecesOf(ctx);
		const [step = {}] = stepsOf(view, 'landscape').slice(said);
		const lists = new Map(pieces.map((piece) => [piece.name, toggled(handOf(ctx), piece, ctx.options.wide)]));
		const land = perSheet.filter((sheet) => sheet.landscape);
		const got = {
			turned, sheets, measures, layouts, again: Boolean(again), names: pieces.map((piece) => piece.name), by: pieces.map((piece) => piece.by),
			wide: ctx.facts.landscape.wide, blank: step.blank || [], onPaper: step.onPaper || [], beside: step.beside || 0,
			land: land.length, empty: land.filter((sheet) => sheet.used < 1).length, press: (name) => lists.get(name) || null,
		};
		look(ctx, got);
		ctx.ledger.restore();
		state.ruled = false;
		assert.equal(comparable(doc), rest, 'the page is given back');
		return got;
	};
	return { view, text, count, rule };
}

const LAND = { wide: 'landscape' };
/** Options that find the page out afresh and move nothing in these tests. */
const OTHER = ['s', 'm', 'l'].map((size) => ({ ...LAND, size }));

const onPaper = ({ paper }) => paper;
const onScreen = ({ paper }) => !paper;
const never = () => false;

/** The layouts and the measures of each of some counts. */
const costs = (counts) => counts.map(({ layouts, measures }) => [layouts, measures]);

test('the hidden picture of a pair costs a count nothing, the first one or a later one: the layout with the units in place says that it prints nothing', () => {
	const pair = pageOf([{ p: 4 }, { picture: 120 }, { picture: 120, shows: never }, { p: 3 }, { picture: 120 }, { p: 3 }]);
	const alone = pageOf([{ p: 4 }, { picture: 120 }, { p: 3 }, { picture: 120 }, { p: 3 }]);
	const [led, plain] = [pair, alone].map((page) => OTHER.map((options) => page.count(options)));
	assert.deepEqual(costs(led), costs(plain));
	assert.deepEqual(led.map(({ turned, wide, land, empty, blank, again }) => [turned, wide, land, empty, blank, again]), led.map(() => [['/img[1]', '/img[3]'], 2, 2, 0, [], false]));
});

test('a picture that shows on paper only is turned by the option: the units are made a second time once, and not at the next counts', () => {
	const page = pageOf([{ p: 4 }, { h2: 'one' }, { picture: 120, shows: onPaper }, { p: 3 }, { picture: 120 }, { p: 3 }]);
	const plain = pageOf([{ p: 4 }, { h2: 'one' }, { picture: 120 }, { p: 3 }, { picture: 120 }, { p: 3 }]);
	const [led, always] = [page, plain].map((one) => OTHER.map((options) => one.count(options)));
	assert.deepEqual(led.map(({ turned, onPaper: found, land, empty }) => [turned, found, land, empty]), [
		[['#one/img[1]', '#one/img[2]'], ['#one/img[1]'], 2, 0],
		[['#one/img[1]', '#one/img[2]'], [], 2, 0],
		[['#one/img[1]', '#one/img[2]'], [], 2, 0],
	]);
	const [first, ...next] = costs(always);
	assert.deepEqual(costs(led), [first.map((n) => n + 1), ...next]);
});

test('a picture a print rule keeps off paper gets no sheet: likewise once, and the heading over it stands where it stood', () => {
	const heading = [];
	const look = (ctx) => heading.push(ctx.text.querySelector('#one').parentElement === ctx.text);
	const page = pageOf([{ p: 4 }, { h2: 'one' }, { picture: 120, shows: onScreen }, { p: 3 }, { picture: 120 }, { p: 3 }]);
	const led = OTHER.map((options) => page.count({ ...options, look }));
	assert.deepEqual(led.map(({ turned, blank, land, empty, wide }) => [turned, blank, land, empty, wide]), [
		[['#one/img[2]'], ['#one/img[1]'], 1, 0, 1],
		[['#one/img[2]'], [], 1, 0, 1],
		[['#one/img[2]'], [], 1, 0, 1],
	]);
	assert.deepEqual(heading, [true, true, true]);
	const [first, second, third] = costs(led);
	assert.deepEqual([first[0] - second[0], second], [1, third]);
});

test('a table a print rule keeps off paper gets no sheet either, turned by the option or by hand; and one that shows on paper only has a button that turns it', () => {
	const off = pageOf([{ p: 4 }, { wide: 5, shows: onScreen }, { p: 3 }]);
	for (const options of [LAND, { turned: ['/table[1]'] }]) {
		const { turned, blank, land, wide } = off.count(options);
		assert.deepEqual([turned, land, wide], [[], 0, 0]);
		assert.deepEqual(blank, options === LAND ? ['/table[1]'] : [], 'the second count knows it from the first');
	}
	const only = pageOf([{ p: 4 }, { wide: 5, shows: onPaper }, { p: 3 }]);
	const plain = only.count();
	assert.deepEqual([plain.names, plain.wide, plain.land, plain.press('/table[1]')], [['/table[1]'], 1, 0, ['/table[1]']]);
	const pressed = only.count({ turned: ['/table[1]'] });
	assert.deepEqual([pressed.turned, pressed.by, pressed.land, pressed.press('/table[1]')], [['/table[1]'], ['reader'], 1, []]);
	const kept = only.count({ ...LAND, turned: ['!/table[1]'] });
	assert.deepEqual([kept.turned, kept.names, kept.land], [[], ['/table[1]'], 0]);
});

test('with nothing turned a page is looked at only for a wide piece the screen hides, in the layout the next step reads anyway', () => {
	const plain = pageOf([{ p: 4 }, { picture: 120 }, { p: 3 }]).count();
	const hidden = pageOf([{ p: 4 }, { picture: 120, shows: never }, { p: 3 }]).count();
	const shows = pageOf([{ p: 4 }, { picture: 120, shows: onPaper }, { p: 3 }]).count();
	assert.deepEqual([plain.wide, hidden.wide, shows.wide], [1, 0, 1], 'what the options step hears of');
	assert.deepEqual([plain.names, hidden.names, shows.names], [['/img[1]'], [], ['/img[1]']]);
	assert.deepEqual(costs([hidden, shows]), [plain, plain].map(({ layouts, measures }) => [layouts, measures + 1]));
	const page = pageOf([{ p: 4 }, { picture: 120 }, { wide: 5 }, { p: 3 }]);
	const ctx = page.view.enter();
	turnWide(ctx, () => assert.fail('no measure was wanted'));
	ctx.ledger.restore();
});

test('what the layout said is held against the layout at every count: another tone, a section left out and back, an element drawn anew', () => {
	const inLight = ({ paper, tone }) => paper && tone === 'light';
	const page = pageOf([{ p: 4 }, { picture: 120, shows: inLight }, { p: 3 }]);
	const told = (options) => {
		const { turned, land, empty, onPaper: found, blank } = page.count(options);
		return [turned.length, land, empty, found.length, blank.length];
	};
	assert.deepEqual(told({ ...LAND, tone: 'light' }), [1, 1, 0, 1, 0]);
	assert.deepEqual(told({ ...LAND, tone: 'dark' }), [0, 0, 0, 0, 1], 'it prints no more: no sheet is left blank');
	assert.deepEqual(told({ ...LAND, tone: 'dark', size: 's' }), [0, 0, 0, 0, 0]);
	assert.deepEqual(told({ ...LAND, tone: 'light', size: 's' }), [1, 1, 0, 1, 0]);
	assert.deepEqual(told({ ...LAND, tone: 'light', without: [1] }), [0, 0, 0, 0, 0], 'left out');
	assert.deepEqual(told({ ...LAND, tone: 'light', size: 'l' }), [1, 1, 0, 0, 0], 'and back');
	const old = page.view.block(1);
	const drawn = old.cloneNode(true);
	Object.assign(drawn, { complete: true, naturalWidth: 1900, naturalHeight: 1000 });
	page.text.insertBefore(drawn, old);
	page.text.removeChild(old);
	page.rule(drawn, inLight);
	assert.deepEqual(told({ ...LAND, tone: 'light', size: 'l' }), [1, 1, 0, 1, 0]);
});

test('of a pair neither tone costs a second round, however often the tones change', () => {
	const page = pageOf([{ p: 4 }, { picture: 120, shows: ({ tone }) => tone === 'light' }, { picture: 120, shows: ({ tone }) => tone === 'dark' }, { p: 3 }]);
	for (const [tone, size] of [['light', 'm'], ['dark', 'm'], ['light', 's'], ['dark', 's'], ['light', 'l'], ['dark', 'l']]) {
		const { turned, blank, onPaper: found, land, empty } = page.count({ ...LAND, tone, size });
		assert.deepEqual([turned, blank, found, land, empty], [[tone === 'light' ? '/img[1]' : '/img[2]'], [], [], 1, 0], tone);
	}
});

test('a settle made while the print rules are in force hears the paper\'s word from the page itself, and what is known of the screen stands', () => {
	const page = pageOf([{ p: 4 }, { picture: 120, shows: onPaper }, { p: 3 }, { picture: 120, shows: onScreen }, { p: 3 }]);
	const [first, ruled, last] = OTHER.map((options, at) => page.count({ ...options, ruled: at === 1 }));
	assert.deepEqual([first, ruled, last].map(({ turned, blank, onPaper: found }) => [turned, blank, found]), [
		[['/img[1]'], ['/img[2]'], ['/img[1]']],
		[['/img[1]'], [], []],
		[['/img[1]'], [], []],
	]);
});

test('where no layout answers, the screen\'s word stands, and nothing is kept of it', () => {
	const page = pageOf([{ p: 4 }, { picture: 120, shows: onPaper }, { picture: 120, shows: onScreen }, { p: 3 }]);
	const ctx = page.view.enter(LAND);
	assert.deepEqual(turnWide(ctx, () => null), { turned: ['/img[2]'] });
	ctx.ledger.restore();
	assert.deepEqual(page.count(LAND).turned, ['/img[1]']);
});

test('a picture that prints in the text and not on a landscape sheet stays in the text, and the settle comes to an end', () => {
	const page = pageOf([{ p: 4 }, { picture: 120, shows: ({ paper, unit }) => !(paper && unit) }, { p: 3 }]);
	for (const options of OTHER) {
		const { turned, land, blank } = page.count(options);
		assert.deepEqual([turned, land, blank], [[], 0, ['/img[1]']]);
	}
});

test('units that are made again are made on the page as it was: nothing of the first ones is left', () => {
	// (With the picture out of the way its heading goes along with the table, which opened its sheet before.)
	const marks = [];
	const look = (ctx) => marks.push([ctx.text.querySelector('table').hasAttribute(MARKS.clear), Array.from(ctx.text.querySelector(`.${UNIT}`).firstElementChild.children, (el) => el.localName)]);
	const page = pageOf([{ p: 4 }, { h2: 'one' }, { picture: 120, shows: onScreen }, { wide: 5 }, { p: 3 }]);
	const [first, second] = [page.count({ ...LAND, look }), page.count({ ...LAND, size: 's', look })];
	assert.deepEqual([first.blank, second.blank], [['#one/img[1]'], []]);
	assert.deepEqual(marks, [[false, ['h2', 'img', 'table']], [false, ['h2', 'img', 'table']]]);
});

test('a page with such a picture asked for again is made again from its notes where the screen shows what it showed', () => {
	const page = pageOf([{ p: 4 }, { picture: 120, shows: onScreen }, { p: 3 }, { picture: 120 }, { picture: 120, shows: never }, { p: 3 }]);
	const [first, second] = [page.count(LAND), page.count(LAND)];
	assert.deepEqual([first.again, second.again, second.turned, second.sheets], [false, true, ['/img[2]'], first.sheets]);
	// (one that shows on paper only nobody can vouch for without a layout)
	const only = pageOf([{ p: 4 }, { picture: 120, shows: onPaper }, { p: 3 }]);
	const [once, twice] = [only.count(LAND), only.count(LAND)];
	assert.deepEqual([once.again, twice.again, twice.turned, twice.onPaper], [false, false, ['/img[1]'], []]);
});

test('a picture nobody would see gets no sheet either: one of no opacity, and one in a box that is shut and cuts off what runs out of it', () => {
	const page = pageOf([{ p: 4 }, { picture: 120 }, { p: 3 }, { quote: [{ pic: 120, wide: 600, raster: 1900 }] }, { p: 3 }]);
	const { block, win } = page.view;
	const [clear, box] = [block(1), block(3)];
	assert.deepEqual(page.count(LAND).turned, ['/img[1]', '/img[2]']);
	clear.checkVisibility = (asked) => !(asked && asked.opacityProperty);
	const { getClientRects } = box;
	const styleOf = win.getComputedStyle;
	let overflow = 'hidden';
	let least = 0;
	box.getClientRects = () => getClientRects.call(box).map((r) => ({ ...r, bottom: r.top + least, height: least }));
	win.getComputedStyle = (el, ...rest) => (el === box ? { ...styleOf(el, ...rest), overflow } : styleOf(el, ...rest));
	const [first, ...more] = ['s', 'l'].flatMap((size) => ['regular', 'compact'].map((density) => ({ ...LAND, size, density })));
	const shut = page.count(first);
	assert.deepEqual([shut.turned, shut.blank, shut.land], [[], ['/img[2]'], 0]);
	least = 1;
	const small = page.count(more[0]);
	assert.deepEqual([small.turned, small.blank, small.again], [[], [], false], 'a box of one px, as for words that are only read out');
	overflow = 'visible';
	assert.deepEqual(page.count(more[1]).turned, ['/img[2]'], 'one that cuts nothing off shows it');
	[overflow, least] = ['hidden', 120];
	assert.deepEqual(page.count(more[2]).turned, ['/img[2]'], 'and so does an open one');
});

// ---------------------------------------------------------------- what stands beside a piece

/** A page as pageOf() makes it, in which the box at `at` holds a small picture that shows where `shows` says so, and cuts off what runs out of it; `look`, more of its style. */
function withBox(blocks, at, shows, look = {}) {
	const page = pageOf(blocks);
	const { block, win } = page.view;
	const box = block(at);
	const styleOf = win.getComputedStyle;
	win.getComputedStyle = (el, ...rest) => (el === box ? { ...styleOf(el, ...rest), overflow: 'hidden', ...look } : styleOf(el, ...rest));
	page.rule(box.querySelector('img'), shows);
	return page;
}

const BOX = { quote: [{ pic: 60, wide: 300, raster: 300 }] };
/** What the first unit of the page holds, by name. */
const unitOf = (ctx) => Array.from(ctx.text.querySelector(`.${UNIT}`).firstElementChild.children, (el) => el.localName);

test('a box that shows nothing on paper gets no sheet of its own between two landscape sheets: the layout says so once, and the next counts know it', () => {
	const page = withBox([{ p: 4 }, { picture: 120 }, BOX, { picture: 120 }, { p: 3 }], 2, onScreen);
	const plain = pageOf([{ p: 4 }, { picture: 120 }, { picture: 120 }, { p: 3 }]);
	const marked = [];
	const look = (ctx) => marked.push(Array.from(ctx.text.querySelectorAll('[data-pe-land-none]'), (el) => el.localName).join());
	const led = OTHER.map((options) => page.count({ ...options, look }));
	const always = OTHER.map((options) => plain.count(options));
	assert.deepEqual(led.map(({ sheets, land }) => [sheets, land]), always.map(({ sheets, land }) => [sheets, land]));
	assert.deepEqual(led.map(({ beside }) => beside), [1, 0, 0]);
	assert.deepEqual(marked, ['blockquote', 'blockquote', 'blockquote'], 'the stylesheet has it ask for no sheet where it stands now');
	const [first, ...next] = costs(always);
	assert.deepEqual(costs(led), [first.map((n) => n + 1), ...next]);
});

test('a paragraph that keeps its room round the picture of the other colour mode goes along with a piece as it did: room alone is nothing that shows', () => {
	const page = withBox([{ p: 4 }, { picture: 120 }, BOX, { picture: 120 }, { p: 3 }], 2, never, { overflow: 'visible' });
	const box = page.view.block(2);
	box.setAttribute(MARKS.figure, '');
	const { getClientRects } = box;
	box.getClientRects = () => getClientRects.call(box).map((r) => ({ ...r, bottom: r.top + 16, height: 16 }));
	const plain = pageOf([{ p: 4 }, { picture: 120 }, { picture: 120 }, { p: 3 }]);
	const [led, always] = [page, plain].map((one) => OTHER.map((options) => one.count(options)));
	assert.deepEqual(led.map(({ sheets, beside }) => [sheets, beside]), always.map(({ sheets }) => [sheets, 0]));
	assert.deepEqual(costs(led), costs(always));
});

test('a box that shows nothing gets none at the end of the text either, after the last landscape sheet, where it would have it to itself; over the end of the page it has not', () => {
	const last = [{ p: 4 }, { picture: 120 }, BOX];
	const [alone, over] = [last, [...last, { end: true }]].map((blocks) => withBox(blocks, 2, onScreen).count(LAND));
	assert.deepEqual([alone.sheets, alone.beside], [2, 1]);
	assert.deepEqual([over.sheets, over.beside], [3, 0]);
});

test('one that cannot go along is asked about once, not at every count: a named place before it belongs to what follows', () => {
	const pages = [onScreen, () => true].map((shows) => {
		const page = withBox([{ p: 4 }, { picture: 120 }, { p: 1 }, BOX], 3, shows);
		const place = page.view.block(2);
		while (place.childNodes.length) place.removeChild(place.childNodes[0]);
		place.setAttribute(MARKS.empty, '');
		place.setAttribute('id', 'place');
		const { getClientRects } = place;
		place.getClientRects = () => getClientRects.call(place).map((r) => ({ ...r, bottom: r.top, height: 0 }));
		return page;
	});
	const [led, always] = pages.map((page) => OTHER.map((options) => page.count(options)));
	assert.deepEqual(led.map(({ sheets, beside }) => [sheets, beside]), [[3, 1], [3, 0], [3, 0]]);
	const [first, ...next] = costs(always);
	assert.deepEqual(costs(led), [first.map((n) => n + 1), ...next]);
});

test('a box a print rule takes off the page does not part a heading from its table', () => {
	const units = [];
	const look = (ctx) => units.push(unitOf(ctx));
	const page = pageOf([{ p: 4 }, { h2: 'one' }, { quote: [{ p: 3 }], shows: onScreen }, { wide: 5 }, { p: 3 }]);
	const [first, second] = [page.count({ ...LAND, look }), page.count({ ...LAND, size: 's', look })];
	assert.deepEqual(units, [['h2', 'blockquote', 'table'], ['h2', 'blockquote', 'table']]);
	assert.deepEqual([first.beside, second.beside], [1, 0]);
	// (nothing goes along across a break the page asks for, one of a box that is shut too: in a layout a sheet is a column)
	const parted = withBox([{ p: 4 }, { h2: 'one' }, BOX, { wide: 5 }, { p: 3 }], 2, onScreen, { breakAfter: 'column' });
	assert.equal(parted.count({ ...LAND, look }).beside, 0);
	assert.deepEqual(units.at(-1), ['table']);
});

test('and one that shows on paper only does: the heading stays with it, as on a page that shows it everywhere', () => {
	const units = [];
	const look = (ctx) => units.push(unitOf(ctx));
	const [only, always] = [onPaper, () => true].map((shows) => pageOf([{ p: 4 }, { h2: 'one' }, { quote: [{ p: 3 }], shows }, { wide: 5 }, { p: 3 }]));
	const [led, plain] = [only, always].map((page) => OTHER.map((options) => page.count({ ...options, look })));
	assert.deepEqual(units, Array.from({ length: 6 }, () => ['table']));
	assert.deepEqual(led.map(({ sheets, beside }) => [sheets, beside]), plain.map(({ sheets }, at) => [sheets, at ? 0 : 1]));
});

test('that too is held against the layout at every count: a box that opens stands in the text again', () => {
	const where = [];
	const page = withBox([{ p: 4 }, { picture: 120 }, BOX, { picture: 120 }, { p: 3 }], 2, ({ paper, tone }) => !paper || tone === 'dark');
	const look = (ctx) => where.push(page.view.block(2).parentElement === ctx.text);
	const told = [['light', 's'], ['dark', 'm'], ['dark', 'l'], ['light', 'm'], ['light', 'l']].map(([tone, size]) => page.count({ ...LAND, tone, size, look }));
	assert.deepEqual(where, [false, true, true, false, false]);
	assert.deepEqual(told.map(({ sheets, beside }) => [sheets, beside]), [[4, 1], [5, 1], [5, 0], [4, 1], [4, 0]]);
});

test('a box that opens on a landscape sheet and is shut in the text stays in the text, and the settle comes to an end', () => {
	const page = withBox([{ p: 4 }, { picture: 120 }, BOX, { picture: 120 }, { p: 3 }], 2, ({ paper, unit }) => !paper || unit);
	const look = (ctx) => assert.equal(page.view.block(2).parentElement, ctx.text);
	for (const options of OTHER) assert.equal(page.count({ ...options, look }).sheets, 5);
});

test('nothing is made again for a box that changes nothing: under a line that is not held to the piece, or in the running text', () => {
	const page = withBox([{ p: 4 }, BOX, { wide: 5 }, { p: 3 }, { p: 3 }], 1, onScreen);
	const plain = withBox([{ p: 4 }, BOX, { wide: 5 }, { p: 3 }, { p: 3 }], 1, () => true);
	const [led, always] = [page, plain].map((one) => OTHER.map((options) => one.count(options)));
	assert.deepEqual(led.map(({ beside }) => beside), [0, 0, 0]);
	assert.deepEqual(costs(led), costs(always));
});
