/**
 * landscapeRoom.test.mjs: the room a turned diagram or picture keeps on its landscape sheet (../measure/landscape.js,
 * the measure's room, --pe-land-room). When what prints is the diagram's twin and not its box, the box is left
 * out ([data-pe-hide], forms/mermaid.js) and has no rect, and the room is measured from the twin, under its own
 * margin. Measured from the box, the room came out as tall as if nothing stood above the drawing, and by print
 * (the diagrams fixture in the dark tone) the twin went whole to a second landscape sheet. The room is the sheet
 * less all that stands beside the drawing there, over it and under it, however tall the drawing is.
 * And what is told of turned pieces when a whole settle is made again from its notes (../measure/settle.js >
 * settleAgain, landscape.js > turnedAgain): which part of a diagram prints, and what stands on which landscape
 * sheet. Run with `npm run test:shared`, or on its own with
 * `node --test shared/lib/print/__tests__/landscapeRoom.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   The numbers here are made up; what a real browser lays out and prints is proved in the lab (the
 *   options step's driver, group J, the twin's check). A new thing that prints in a piece's place gets a case.
 *   A page that is settled whole is laid out by hand (t6-sheets.mjs): its `lay()` places what stands on it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARGINS_IN } from '../measure/constants.js';
import { BODY, UNIT, landscapeFrame, piecesOf, turnWide } from '../measure/landscape.js';
import { settle } from '../measure/settle.js';
import { assertSame, docsPage, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { laidView, on, PITCH, place, SHEET, sheetsApi } from './t6-sheets.mjs';
import { toldGuard } from './told.mjs';

/** The sample page with one diagram at its end: its box, and right after it the twin that prints in its place. */
function diagramPage(hidden) {
	return (win) => {
		const parts = docsPage(win);
		const doc = parts.doc;
		const box = h(doc, 'div', { class: 'docusaurus-mermaid-container' }, h(doc, 'svg', {}));
		if (hidden) box.setAttribute('data-pe-hide', '');
		const twin = h(doc, 'div', { class: 'pe-mermaid-twin' }, h(doc, 'svg', {}));
		parts.text.appendChild(box);
		parts.text.appendChild(twin);
		return { ...parts, box, twin };
	};
}

const rect = (top, height) => ({ left: 0, top, width: 300, height, right: 300, bottom: top + height, x: 0, y: top });

/** The room the diagram's unit keeps, with the twin's top `twinTop` px under the unit's body's top. */
function roomFor({ hidden, twinTop }) {
	const view = fakeView({ make: diagramPage(hidden) });
	const first = view.contextFor({ paper: 'letter' });
	turnWide(first, () => {});
	const diagram = piecesOf(first).find((piece) => piece.kind === 'diagram');
	assert.ok(diagram, 'the diagram is a piece that can be turned');
	first.ledger.restore();
	const ctx = view.contextFor({ paper: 'letter', turned: [diagram.name] });
	view.box.getClientRects = () => (hidden ? [] : [rect(0, 400)]);
	view.twin.getClientRects = () => (hidden ? [rect(twinTop, 400)] : []);
	for (const part of [view.box, view.twin]) part.firstElementChild.getClientRects = part.getClientRects;
	// (the heading and the line that go along take no room here: the twin's own top says how far down it stands)
	const heading = view.doc.getElementById('second-part');
	for (const above of [heading, heading.nextElementSibling]) above.getClientRects = () => [];
	let measured = 0;
	// (The room is written through the ledger once the measure is down: told.mjs fails the test otherwise.)
	const guard = toldGuard(ctx);
	turnWide(ctx, (name, look) => {
		guard.measured(name);
		measured += 1;
		const body = view.text.querySelector(`.${BODY}`);
		if (body) body.getClientRects = () => [rect(0, 639)];
		look({ H: 879, W: 663 });
	});
	guard.done();
	const unit = view.text.querySelector(`.${UNIT}`);
	assert.ok(unit, 'the diagram stands in a unit');
	assert.ok(unit.contains(view.twin), 'and its twin with it');
	const room = Number.parseFloat(String(unit.getAttribute('style') || '').replace(/.*--pe-land-room:\s*([\d.]+)px.*/s, '$1'));
	ctx.ledger.restore();
	return { room, measured };
}

test('a diagram whose twin prints keeps the room under the twin\'s own top, not the box\'s', () => {
	const flush = roomFor({ hidden: true, twinTop: 0 });
	assert.ok(flush.measured > 0, 'the room is measured');
	assert.ok(flush.room > 0, `a room is set (${flush.room})`);
	const under = roomFor({ hidden: true, twinTop: 14 });
	assert.equal(under.room, flush.room - 14, 'the twin 14 px down (its margin): the room 14 px less');
});

test('a diagram that prints its own box keeps the room under the box, as before', () => {
	const box = roomFor({ hidden: false, twinTop: 14 });
	const twin = roomFor({ hidden: true, twinTop: 0 });
	assert.equal(box.room, twin.room, 'the box at the body\'s top: the same room as a twin there');
});

/** A landscape sheet's text height on Letter, and the room the stylesheet gives a drawing that was not measured (6.2in), in px. */
const LAND = 639;
const UNMEASURED = 595;

/**
 * A picture `own` px tall turned by the reader, laid out as the stylesheet lays its unit out: no taller than the
 * unit's --pe-land-room says at that moment, `over` px of the unit above it (a heading, a line), `under` px below
 * it (a caption, room of its own); where the three are taller than a landscape sheet, it stands on the next one.
 * { room: what the unit says at last, tall: how tall the picture then prints }. `fails`: the measure gives nothing.
 */
function pictureRoom({ own, over = 0, under = 0, fails = false }) {
	const view = fakeView();
	const { doc, text } = view;
	const picture = h(doc, 'img', { src: '/tall.png', width: '1400', height: String(own) });
	const figure = h(doc, 'figure', {}, picture, h(doc, 'figcaption', {}, 'What it shows.'));
	const heading = h(doc, 'h2', { id: 'tall' }, 'A tall one');
	for (const block of [heading, figure]) text.appendChild(block);
	const before = pageText(doc);
	const ctx = view.contextFor({ paper: 'letter', turned: ['#tall/img[1]'] });
	const roomOf = () => Number.parseFloat(text.querySelector(`.${UNIT}`).style.getPropertyValue('--pe-land-room')) || null;
	const tallNow = () => Math.min(own, roomOf() || UNMEASURED);
	turnWide(ctx, (name, look) => {
		if (fails) return null;
		const tall = tallNow();
		const [sheet, top] = over + tall + under > LAND ? [1, 0] : [0, over];
		const at = (from, height) => ({ ...rect(from, height), left: sheet * 999 });
		text.querySelector(`.${BODY}`).getClientRects = () => [rect(0, LAND)];
		heading.getClientRects = () => [rect(0, over)];
		picture.getClientRects = () => [at(top, tall)];
		figure.getClientRects = () => [at(top, tall + under)];
		return look({ H: 879, W: 663 });
	});
	const got = { room: roomOf(), tall: tallNow() };
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page is given back');
	return got;
}

test('a picture taller than its landscape sheet is as tall as its heading and its caption leave room for: all three on one sheet', () => {
	// (measured at its own size it stood on the sheet after its heading's, where nothing is over it: its room came
	// out as that whole sheet's, and its heading had a landscape sheet to itself)
	assert.deepEqual(pictureRoom({ own: 1100, over: 86 }), { room: LAND - 86 - 16, tall: LAND - 86 - 16 });
	assert.deepEqual(pictureRoom({ own: 1100, over: 86, under: 74 }), { room: LAND - 86 - 74 - 16, tall: LAND - 86 - 74 - 16 });
	assert.deepEqual(pictureRoom({ own: 1100 }), { room: LAND - 16, tall: LAND - 16 });
	assert.deepEqual(pictureRoom({ own: 300, over: 86 }), { room: LAND - 86 - 16, tall: 300 }, 'one that has room enough prints at its own size');
	assert.deepEqual(pictureRoom({ own: 1100, over: 540 }), { room: 96, tall: 96 }, 'and an inch is the least');
});

/** What the engine writes on a turned picture (`given`: its attributes, `file`: its file's size) for the stylesheet: { shape, widest }. */
function heldBy({ given = {}, file = [1074, 643], maxWidth = '100%' }) {
	const view = fakeView();
	const { doc, text, win } = view;
	const picture = h(doc, 'img', { src: '/plan.png', ...given });
	Object.assign(picture, { complete: true, naturalWidth: file[0], naturalHeight: file[1] });
	for (const block of [h(doc, 'h2', { id: 'plan' }, 'The plan'), h(doc, 'p', {}, picture)]) text.appendChild(block);
	const before = pageText(doc);
	win.getComputedStyle = (el) => ({ maxWidth: el === picture ? maxWidth : 'none', getPropertyValue: () => '' });
	const ctx = view.contextFor({ paper: 'letter', turned: ['#plan/img[1]'] });
	assert.deepEqual(turnWide(ctx, () => null).turned, ['#plan/img[1]']);
	const own = (name) => picture.style.getPropertyValue(name);
	const got = { shape: own('--pe-land-shape'), widest: own('--pe-land-widest') };
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page is given back');
	return got;
}

test('a turned picture says its shape, by which the stylesheet holds its width to the room as well as its height: a width of its own stays, its shape too', () => {
	// (docs/noteworthy-books/bctci/highlights, sheet 34 with the option: 1074 by 643 px, given 800 wide, printed 799 by 435)
	const file = String(Math.round((1074 / 643) * 1e5) / 1e5);
	assert.deepEqual(heldBy({ given: { width: '800px' } }), { shape: file, widest: '' });
	assert.deepEqual(heldBy({}), { shape: file, widest: '' }, 'one with no width given');
	assert.deepEqual(heldBy({ given: { width: '80%' } }), { shape: file, widest: '' }, 'one given a share of the column');
	// (the stylesheet has a picture's height follow its width, whatever its height attribute says)
	assert.deepEqual(heldBy({ given: { width: '800', height: '200' } }), { shape: file, widest: '' });
	assert.deepEqual(heldBy({ given: { style: 'width: 800px; height: 200px' } }), { shape: '4', widest: '' }, 'and the shape its author gave it by a style is its own');
	assert.deepEqual(heldBy({ file: [0, 0], given: { width: '800' } }), { shape: '', widest: '' }, 'a file that says no size');
});

test('a picture its page holds to a width by a rule or a style of its own is held to it on a landscape sheet too', () => {
	assert.equal(heldBy({ maxWidth: '420px' }).widest, '420px');
	assert.equal(heldBy({ maxWidth: '50%' }).widest, '50%');
	assert.equal(heldBy({ maxWidth: 'none' }).widest, '', 'a page that holds it to nothing: the sheet does');
});

test('the stylesheet holds a picture on a landscape sheet to its room both ways, and leaves one whose shape is not known as wide as it was', () => {
	const css = readFileSync(new URL('../../../css/print/_landscape.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/\s+/g, ' ');
	const [, rule] = /html\[data-pe\] \.pe-land img \{([^}]*)\}/.exec(css) || [null, ''];
	// (the sheet's own 100% stands beside the page's word: a largest width of the page's that is wider than the sheet shrank the whole document)
	assert.match(rule, /max-width: min\(100%, var\(--pe-land-widest, 100%\), calc\(var\(--pe-land-room, 6\.2in\) \* var\(--pe-land-shape, 100\)\)\) !important/);
});

test('a picture whose room was not measured has the one the stylesheet gives it, not the least it is measured at', () => {
	assert.deepEqual(pictureRoom({ own: 1100, over: 86, fails: true }), { room: null, tall: UNMEASURED });
});

// ---------------------------------------------------------------- a settle made again from its notes

/** Places an element on a sheet, from `top` to `bottom` px down it, and the bare words in it with it. */
function set(element, sheet, top, bottom) {
	const rect = on(sheet, top, bottom);
	place(element, rect);
	for (const node of element.childNodes) if (node.nodeType === 3) place(node, rect);
}

/**
 * A page of these blocks that settle() counts: `lay()` places them as the page stands and gives how many sheets
 * there are. The measure answers as paginate.js does, its landscape sheets described by landscape.js's own hook.
 * `count(options, enter)` is one stay: a ctx, what enter writes (`enter(ledger)`), a settle, `look(ctx)`, and the
 * page given back; { result, seen }.
 */
function counted(blocks, lay, look) {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	for (const block of blocks(doc)) text.appendChild(block);
	const measure = (ctx, { read } = {}) => {
		const sheets = lay(text);
		const api = sheetsApi({ sheets });
		const detail = { blocks: [], perSheet: Array.from({ length: sheets }, (_, k) => ({ n: k + 1, used: 0, free: SHEET, landscape: false })), headings: new Map() };
		const frame = landscapeFrame(ctx, { w: 600, h: SHEET }, 600, PITCH - 600, MARGINS_IN);
		if (frame) frame.amend(detail, api);
		return { exact: true, paper: 'letter', textArea: { w: 600, h: SHEET }, sheets, ...detail, shrink: 1, ms: 0, answer: read ? read(api) : undefined };
	};
	const rest = pageText(doc);
	const count = (options, enter = () => {}, deps = {}) => {
		const ctx = view.contextFor({ paper: 'letter', holes: 'off', ...options });
		enter(ctx.ledger);
		const result = settle(ctx, { measure, ...deps });
		const seen = look(ctx, result);
		ctx.ledger.restore();
		assert.equal(pageText(doc), rest, 'the page is given back');
		assert.deepEqual(view.log.read().issues, []);
		return { again: result.again === true, seen };
	};
	return { ...view, count };
}

/** A page with one table, which the reader can turn: on the first sheet, or on a landscape sheet of its own, the second of three. */
function tablePage() {
	const TABLE = '#first/table[1]';
	const page = counted((doc) => [
		h(doc, 'p', {}, 'Words before it.'),
		h(doc, 'h2', { id: 'first' }, 'First'),
		h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one')))),
		h(doc, 'p', {}, 'Words after it.'),
	], (text) => {
		const [before, after] = [text.children[0], text.children[text.children.length - 1]];
		const [unit, heading, table] = [`.${UNIT}`, 'h2', 'table'].map((what) => text.querySelector(what));
		set(before, 0, 0, 20);
		if (!unit) {
			set(heading, 0, 40, 80);
			set(table, 0, 100, 340);
			set(after, 0, 360, 380);
			return 1;
		}
		for (const box of [unit, unit.firstElementChild]) set(box, 1, 0, 300);
		set(heading, 1, 0, 40);
		set(table, 1, 60, 300);
		set(after, 2, 0, 20);
		return 3;
	}, (ctx, { sheets, landscape, perSheet }) => ({ sheets, units: landscape ? landscape.units : [], names: perSheet.map((sheet) => sheet.name ?? null) }));
	return { ...page, TABLE, turn: (...names) => page.count({ turned: names }) };
}

test('a page counted twice in a row says the same of its landscape sheets: what stands on each, and who turned it', () => {
	const { turn, TABLE } = tablePage();
	const first = turn(TABLE);
	const units = [{ name: TABLE, kind: 'table', by: 'reader', first: 2, last: 2 }];
	assert.deepEqual(first, { again: false, seen: { sheets: 3, units, names: [null, TABLE, null] } });
	assert.deepEqual(turn(TABLE), { again: true, seen: first.seen });
	assert.deepEqual(turn(), { again: false, seen: { sheets: 1, units: [], names: [null] } });
	assert.deepEqual(turn(), { again: true, seen: { sheets: 1, units: [], names: [null] } });
});

test('a piece turned, turned back and turned once more is named on its sheet as the first time', () => {
	// (settle.js: "the result is the first settle's, with `again: true` and the measure of the page as it now stands")
	const { turn, TABLE } = tablePage();
	const first = turn(TABLE);
	turn();
	assert.deepEqual(turn(TABLE), { again: true, seen: first.seen });
});

test('a page whose remembered list names a piece that is gone is found out once, and made again from then on', () => {
	// (settle.js: a page with "the same pieces turned by the reader, whether the options name them or the session
	// remembers them [...] is not found out a second time")
	const { count, win, TABLE } = tablePage();
	win.sessionStorage.setItem('pe-turned', JSON.stringify({ '/docs/sample': [TABLE, '#gone/table[9]'] }));
	const stays = [count({}), count({}), count({})];
	assert.deepEqual(stays.map(({ seen }) => seen.names), Array(3).fill([null, TABLE, null]), 'the same page each time');
	assert.deepEqual(stays.map(({ again }) => again), [false, true, true]);
});

/** A page with two tables the reader can turn, each under a heading of its own; a turned one has a landscape sheet to itself. */
function twoTables() {
	const [ONE, TWO] = ['#one/table[1]', '#two/table[1]'];
	const table = (doc, words) => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, words))));
	const page = counted((doc) => [h(doc, 'h2', { id: 'one' }, 'One'), table(doc, 'a'), h(doc, 'h2', { id: 'two' }, 'Two'), table(doc, 'b'), h(doc, 'p', {}, 'Words after them.')], (text) => {
		let [sheet, y] = [0, 0];
		for (const one of text.children) {
			const turned = one.matches(`.${UNIT}`);
			if (turned && y) sheet += 1;
			if (turned) y = 0;
			const from = y;
			for (const inner of turned ? one.firstElementChild.children : [one]) {
				set(inner, sheet, y, y + 40);
				y += 60;
			}
			if (!turned) continue;
			for (const box of [one, one.firstElementChild]) set(box, sheet, from, y - 20);
			sheet += 1;
			y = 0;
		}
		return sheet + 1;
	}, (ctx, { sheets }) => ({ sheets, turned: piecesOf(ctx).filter((piece) => piece.turned).map((piece) => piece.name) }));
	return { ONE, TWO, turn: (...names) => page.count({ turned: names }) };
}

test('two pieces turned in the other order are the same page, which is not found out a second time', () => {
	// (settle.js: "the same pieces turned by the reader"; the layout does not ask which was turned first)
	const { ONE, TWO, turn } = twoTables();
	const seen = { sheets: 3, turned: [ONE, TWO] };
	assert.deepEqual(turn(ONE, TWO), { again: false, seen });
	assert.deepEqual(turn(TWO), { again: false, seen: { sheets: 3, turned: [TWO] } });
	assert.deepEqual(turn(TWO, ONE), { again: true, seen });
});

/**
 * A page with one diagram and its twin for the other tone, both of one size. `count('dark')` writes what
 * forms/mermaid.js writes where the edition's tone is not the site's: the twin shown, the box taken off paper.
 * `seen` says which of the two the piece says it prints, and how many boxes that one has.
 */
function twinPage() {
	const page = counted((doc) => [
		h(doc, 'p', {}, 'Words before it.'),
		h(doc, 'div', { class: 'docusaurus-mermaid-container' }, h(doc, 'svg', {})),
		h(doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'dark', 'aria-hidden': 'true', hidden: '' }, h(doc, 'svg', {})),
		h(doc, 'p', {}, 'Words after it.'),
	], (text) => {
		const [words, box, twin, after] = text.children;
		set(words, 0, 0, 20);
		for (const one of [box, twin]) for (const node of [one, one.firstElementChild]) place(node, ...(one.hasAttribute('hidden') || one.hasAttribute('data-pe-hide') ? [] : [on(0, 40, 340)]));
		set(after, 0, 360, 380);
		return 1;
	}, (ctx) => {
		const [piece] = piecesOf(ctx);
		assert.equal(piece.kind, 'diagram');
		assertSame(piece.extra, [piece.el.nextElementSibling]);
		return { prints: piece.printed === piece.el ? 'the box' : piece.printed === piece.extra[0] ? 'the twin' : 'neither', boxes: piece.printed.getClientRects().length };
	});
	const [, box, twin] = page.text.children;
	const turnOver = (ledger) => {
		ledger.attr(twin, 'hidden', null);
		ledger.attr(twin, 'aria-hidden', null);
		ledger.attr(box, 'data-pe-hide', '');
	};
	return (tone, deps) => page.count({ tone }, tone === 'dark' ? turnOver : undefined, deps);
}

test('of a diagram the part that prints is told: its box in the site\'s tone, its twin in the other', () => {
	const count = twinPage();
	assert.deepEqual(count('light', { again: false }), { again: false, seen: { prints: 'the box', boxes: 1 } });
	assert.deepEqual(count('dark', { again: false }), { again: false, seen: { prints: 'the twin', boxes: 1 } });
	assert.deepEqual(twinPage()('dark'), { again: false, seen: { prints: 'the twin', boxes: 1 } });
});

test('the same where the page is made again for the other tone from the notes of the first', () => {
	// (landscape.js: "the preview's buttons and the options step then read the page that stands, not the settle before it")
	const got = [['light', 'dark'], ['dark', 'light']].map(([first, then]) => {
		const count = twinPage();
		count(first);
		return count(then);
	});
	assert.deepEqual(got, [{ again: true, seen: { prints: 'the twin', boxes: 1 } }, { again: true, seen: { prints: 'the box', boxes: 1 } }]);
});
