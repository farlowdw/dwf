/**
 * l2-land.test.mjs: a second look at the pieces that are turned to a landscape sheet (../measure/landscape.js). What is
 * shown on paper and not on screen is a piece like any other; what goes along with a piece costs it neither its shape
 * nor its size nor a second sheet, leaves no title behind, and has no landscape sheet to itself.
 * What a style hides, and what goes along in the common cases: v2-land-again.test.mjs, landscape.test.mjs. The room of a
 * drawing: landscapeRoom.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/l2-land.test.mjs`.
 *
 * HOW IT WORKS
 *   wideView(blocks) is paperView() of t2-paper.mjs with blocks that are shown on one side only (`unseen`: 'on screen'
 *   or 'on paper'), and with a table wider than the column (`em`: its width in em of its own type).
 *   turnedPicture() is a picture on its landscape sheet laid out by hand, under the blocks that go along with it: they
 *   say how much room it has.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BODY, UNIT, handOf, piecesOf, toggled, turnWide } from '../measure/landscape.js';
import { settle } from '../measure/settle.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { paperView } from './t2-paper.mjs';

// ---------------------------------------------------------------- shown on paper only

/** A page of t2-paper.mjs with blocks the page's own styles show on one side only. */
function wideView(blocks) {
	const view = paperView(blocks.map((block) => (block.picture ? { pic: block.picture, wide: 600, raster: block.raster } : block)));
	const { doc, win } = view;
	const unseen = new Map();
	blocks.forEach((block, at) => {
		const el = view.block(at);
		if (block.unseen) unseen.set(el, block.unseen);
		if (!block.em) return;
		el.setAttribute('data-pe-fit', '');
		el.style.setProperty('--pe-table-em', String(block.em));
	});
	/** (Where a layout stands, the print rules are in force: the page is read as paper.) */
	const onPaper = () => doc.body.getClientRects().length > 0;
	const hides = (el) => unseen.get(el) === (onPaper() ? 'on paper' : 'on screen');
	const styleOf = win.getComputedStyle;
	win.getComputedStyle = (el, ...rest) => (hides(el) ? { ...styleOf(el, ...rest), display: 'none' } : styleOf(el, ...rest));
	for (const el of unseen.keys()) {
		const { getClientRects } = el;
		el.getClientRects = () => (unseen.get(el) === 'on paper' ? [] : getClientRects.call(el));
		el.checkVisibility = () => !hides(el);
	}
	return view;
}

/** One stay: the page counted under these options; { turned, pieces, sheets, press(name): the reader's list after that piece's button }. */
function stay(view, options) {
	const ctx = view.enter(options);
	const { turned, sheets } = settle(ctx, { standing: view.standing });
	const pieces = piecesOf(ctx);
	const list = (name) => {
		const piece = pieces.find((one) => one.name === name);
		return piece ? toggled(handOf(ctx), piece, ctx.options.wide) : null;
	};
	const got = { turned, sheets, names: pieces.map((piece) => piece.name), list };
	ctx.ledger.restore();
	return got;
}

const ON_PAPER = { picture: 120, raster: 1900, unseen: 'on screen' };
const TABLE_ON_PAPER = { table: 6, em: 160, unseen: 'on screen' };

test('a wide picture that is shown on paper only has a landscape sheet with the option, as before, and a button in the preview', () => {
	const view = wideView([{ p: 4 }, ON_PAPER, { p: 3 }]);
	const plain = stay(view, {});
	assert.deepEqual(plain.names, ['/img[1]'], 'offered');
	assert.deepEqual(plain.list('/img[1]'), ['/img[1]'], 'its button turns it');
	assert.deepEqual(stay(view, { wide: 'landscape' }).turned, ['/img[1]']);
});

test('a table that is shown on paper only stands on a landscape sheet when the reader turns it, as before', () => {
	const view = wideView([{ p: 4 }, TABLE_ON_PAPER, { p: 3 }]);
	const plain = stay(view, {});
	assert.deepEqual(plain.names, ['/table[1]'], 'offered');
	const list = plain.list('/table[1]');
	assert.deepEqual(list, ['/table[1]']);
	const pressed = stay(view, { turned: list });
	assert.deepEqual([pressed.turned, pressed.names], [['/table[1]'], ['/table[1]']]);
});

// ---------------------------------------------------------------- what goes along costs the piece nothing

/** A landscape sheet's text area on Letter, in px. */
const LAND = 639;
const LAND_WIDE = 903;
/** The upright column's width. */
const COLUMN = 663;

/**
 * A picture of `natural` px with a width of its own (`width`, in px, or none), turned by the reader, under the blocks
 * `above` ([block, its height in px with the space under it]): those that go along stand over it on its sheet.
 * Gives [width, height], the box it has there.
 */
function turnedPicture({ natural, width = null, above }) {
	const view = fakeView();
	const { doc, text } = view;
	const picture = h(doc, 'img', { src: '/plan.png', ...(width ? { width: `${width}px` } : {}) });
	Object.assign(picture, { complete: true, naturalWidth: natural[0], naturalHeight: natural[1] });
	const block = h(doc, 'div', { class: 'centred' }, picture);
	const over = new Map(above(doc));
	for (const one of [h(doc, 'p', {}, 'Words before them.'), ...over.keys(), block]) text.appendChild(one);
	const before = pageText(doc);
	const plain = view.contextFor({ paper: 'letter' });
	turnWide(plain, () => null);
	const { name } = piecesOf(plain).find((piece) => piece.el === picture);
	plain.ledger.restore();
	const ctx = view.contextFor({ paper: 'letter', turned: [name] });
	const roomOf = () => Number.parseFloat(text.querySelector(`.${UNIT}`).style.getPropertyValue('--pe-land-room')) || null;
	const box = (top, height) => ({ left: 0, top, width: 800, height, right: 800, bottom: top + height, x: 0, y: top });
	// (as the stylesheet draws it: no wider than the sheet, no taller than its room, and no wider than its shape lets it be in that
	// room where the stylesheet holds it to that; with no width given, in its own shape)
	const shape = () => (widthIsHeld() && Number.parseFloat(picture.style.getPropertyValue('--pe-land-shape'))) || Infinity;
	const drawnNow = () => {
		const wide = Math.min(width || natural[0], LAND_WIDE, (roomOf() || 595) * shape());
		const tall = Math.min(wide * (natural[1] / natural[0]), roomOf() || 595);
		return [width ? wide : tall * (natural[0] / natural[1]), tall];
	};
	turnWide(ctx, (what, look) => {
		text.querySelector(`.${BODY}`).getClientRects = () => [box(0, LAND)];
		let y = 0;
		for (const el of text.querySelector(`.${BODY}`).children) {
			const from = y;
			if (!over.has(el)) continue;
			y += over.get(el);
			el.getClientRects = () => [box(from, over.get(el))];
		}
		for (const el of [picture, block]) el.getClientRects = () => [box(y, drawnNow()[1])];
		return look({ H: 879, W: COLUMN });
	});
	const got = drawnNow();
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page is given back');
	return got;
}

/** True where the stylesheet holds a picture in a unit to the width it has in that room by its own shape. */
function widthIsHeld() {
	const css = readFileSync(new URL('../../../css/print/_landscape.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const rules = css.split('}').filter((rule) => /\.pe-land(-body)?[^,{]*\bimg\b/.test(rule.split('{')[0]));
	return rules.some((rule) => /max-width:[^;]*var\(--pe-land-room[^;]*var\(--pe-land-shape[^;]*!important/.test(rule));
}

const HELD = { 'data-pe-next': '' };
/** What stands over the plan of a real page (docs/noteworthy-books/bctci/highlights, sheet 34): two headings, a line, a label. */
const OVER_THE_PLAN = (doc) => [
	[h(doc, 'h2', { id: 'eighteen' }, 'Chapter 18'), 80],
	[h(doc, 'h3', { id: 'begin' }, 'How do I begin?'), 38],
	[h(doc, 'p', HELD, 'The whole search is laid out below. Different schedules are shown:'), 37],
	[h(doc, 'p', { ...HELD, 'data-pe-lead': '' }, h(doc, 'strong', {}, 'Not working and have six months:')), 32],
];

test('a picture with a width of its own keeps its shape on a landscape sheet, whatever room what goes along leaves it', () => {
	const natural = [1074, 643];
	const [wide, tall] = turnedPicture({ natural, width: 800, above: OVER_THE_PLAN });
	const off = Math.abs((wide / tall) / (natural[0] / natural[1]) - 1);
	assert.ok(off < 0.001, `drawn ${wide} by ${Math.round(tall)} px, ${Math.round(off * 100)}% out of its shape`);
	assert.ok(wide < 800, 'the room is less than its width asks for');
});

test('a picture is no smaller on its landscape sheet than upright: what goes along leaves it at least the size it had', () => {
	const [wide] = turnedPicture({
		natural: [1900, 1300],
		// (as tall as Chrome laid them out)
		above: (doc) => [
			[h(doc, 'h2', { id: 'v' }, 'One'), 78],
			[h(doc, 'h3', { id: 'w' }, 'Two'), 37],
			[h(doc, 'h4', { id: 'x' }, 'Three'), 36],
			[h(doc, 'p', HELD, 'Some words that say what the picture shows and why. '.repeat(9)), 98],
		],
	});
	assert.ok(wide >= COLUMN, `${Math.round(wide)} px wide, upright ${COLUMN}`);
});

// ---------------------------------------------------------------- what stays behind

test('a title of the first level in the text is not left alone at the foot of the sheet before: its line stays with it, or both go along', () => {
	const view = fakeView();
	const { doc, text } = view;
	text.textContent = '';
	const table = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one'))));
	const title = h(doc, 'h1', { id: 'two' }, 'Part two');
	const line = h(doc, 'p', HELD, 'What the table says, column by column:');
	for (const one of [h(doc, 'p', {}, 'Words before.'), h(doc, 'p', {}, 'More words before.'), title, line, table, h(doc, 'p', {}, 'Words after.')]) text.appendChild(one);
	const plain = view.contextFor({ paper: 'letter' });
	turnWide(plain, () => null);
	const [{ name }] = piecesOf(plain);
	plain.ledger.restore();
	const ctx = view.contextFor({ paper: 'letter', turned: [name] });
	turnWide(ctx, () => null);
	const unit = text.querySelector(`.${UNIT}`);
	assert.equal(unit.contains(title), unit.contains(line), 'the title and its line stand on one sheet');
	ctx.ledger.restore();
});

test('a table that fills its landscape sheet takes no second one for the line above it: the line can end the sheet before', () => {
	const landscapeSheets = (above) => {
		const view = wideView([{ p: 4 }, ...above, { table: 20 }, { p: 3 }]); // (a sheet of these tests holds 20 rows)
		const held = above.map((block, at) => view.block(1 + at));
		const ctx = view.enter({ turned: ['/table[1]'] }, { more: ({ ledger }) => held.forEach((el) => ledger.attr(el, 'data-pe-next', '')) });
		const { turned, perSheet } = settle(ctx, { standing: view.standing });
		assert.deepEqual(turned, ['/table[1]']);
		ctx.ledger.restore();
		return perSheet.filter((sheet) => sheet.landscape).length;
	};
	assert.equal(landscapeSheets([]), 1, 'the table alone');
	assert.equal(landscapeSheets([{ p: 1 }]), 1, 'with a line that announces it');
});

test('with each section on a new sheet the last words of a section do not go along with a piece of the next one: they had a landscape sheet to themselves', () => {
	const view = fakeView();
	const { doc, text, win } = view;
	text.textContent = '';
	// (what print/_headings.scss says of a main heading with that option)
	win.getComputedStyle = (el) => ({ display: 'block', breakBefore: el.localName === 'h2' ? 'page' : 'auto', breakAfter: 'auto', getPropertyValue: () => '' });
	const table = (words) => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, words))));
	const words = h(doc, 'p', {}, 'So much for the first part.');
	const second = h(doc, 'h2', { id: 'two' }, 'Second part');
	for (const one of [h(doc, 'p', {}, 'Words before.'), h(doc, 'h2', { id: 'one' }, 'First part'), table('a'), words, second, table('b'), h(doc, 'p', {}, 'Words after.')]) text.appendChild(one);
	const ctx = view.contextFor({ paper: 'letter', breaks: 'section', turned: ['#one/table[1]', '#two/table[1]'] });
	turnWide(ctx, () => null);
	const units = Array.from(text.querySelectorAll(`.${UNIT}`));
	assert.equal(units.length, 2);
	assert.equal(units[1].contains(second), true, 'the heading goes with its table');
	assert.equal(units[1].contains(words), false, 'the words before that heading, which opens a sheet, do not');
	ctx.ledger.restore();
});

// ---------------------------------------------------------------- the reader's list

test('of a long list of turned pieces the session remembers the newest: those of a section left out do not cost the reader the one just turned', () => {
	const view = fakeView();
	const { doc, text } = view;
	text.textContent = '';
	const table = () => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one'))));
	const many = Array.from({ length: 60 }, () => table());
	const last = table();
	for (const one of [h(doc, 'p', {}, 'Words before.'), h(doc, 'h2', { id: 'one' }, 'First part'), ...many, h(doc, 'h2', { id: 'two' }, 'Second part'), h(doc, 'p', {}, 'Words.'), last]) text.appendChild(one);
	const turnedNow = (options) => {
		const ctx = view.contextFor({ paper: 'letter', ...options });
		for (const one of many) ctx.ledger.attr(one, 'data-pe-skip', ''); // (the first section is left out)
		turnWide(ctx, () => null);
		const pieces = piecesOf(ctx);
		const got = { list: handOf(ctx), last: pieces.find((piece) => piece.el === last), wide: ctx.options.wide };
		ctx.ledger.restore();
		return got;
	};
	const all = many.map((_, at) => `#one/table[${at + 1}]`);
	const open = turnedNow({ turned: all });
	assert.equal(open.last.turned, false);
	const pressed = turnedNow({ turned: toggled(open.list, open.last, open.wide) });
	assert.equal(pressed.last.turned, true, 'its button turns it');
	assert.equal(turnedNow({}).last.turned, true, 'and it is turned when the page is opened again');
});
