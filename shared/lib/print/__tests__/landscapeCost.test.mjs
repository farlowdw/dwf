/**
 * landscapeCost.test.mjs: what goes along with a piece to its landscape sheet costs the piece neither a sheet nor its size
 * (../measure/landscape.js > fitRooms). A table, a listing or a formula that takes a landscape sheet less without the words
 * over it has them given back to the page before its sheet, wherever they then stand. A picture or a drawing has them
 * given back where they make it smaller by more than a tenth, or smaller than it is upright, and where the sheet before
 * has room for them: where they would have a sheet to themselves they stay, and where a later layout leaves them one they
 * go along again (landscapeFrame > reserve). A title is never left as the last thing before a landscape sheet; and where
 * nothing would be gained nothing is given back, and nothing more is measured.
 * Run with `npm run test:shared`, or on its own with `node --test shared/lib/print/__tests__/landscapeCost.test.mjs`.
 *
 * HOW IT WORKS
 *   turnedOn(blocks) turns the pieces of a made-up text (the ones made with `turn`) on a page laid out by hand, in real
 *   sizes: upright sheets of 663 by 879 px, landscape sheets of 903 by 639. It lays the page out afresh for every measure,
 *   as it then stands; a box asked for while no layout stands throws. The blocks: p(lines), h(level), label(), table(rows),
 *   listing(lines), formula(high), picture(w, h), drawing(w, h), rule(), left(): what each takes is said where it is made.
 *
 * HOW TO CHANGE IT
 *   What real pages do is proved by print in the lab. A new kind of block is a line in SPACES (what it has over and under
 *   it), its element in make() and what it takes on a sheet in layOut(). What goes along with a piece at all:
 *   landscape.test.mjs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY, UNIT, cutsOf, landscapeFrame, piecesOf, turnWide } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { paperView, comparable } from './t2-paper.mjs';
import { settle } from '../measure/settle.js';

// ---------------------------------------------------------------- where a piece is cut (cutsOf)

const rows = (n, more = {}) => Array.from({ length: n }, () => ({ height: 20, gap: 0, foot: 0, held: false, ...more }));

test('cutsOf: a piece is cut where its next part does not fit any more', () => {
	assert.deepEqual(cutsOf(rows(30), { first: 0, again: null, tall: 600 }), [0]);
	assert.deepEqual(cutsOf(rows(30), { first: 1, again: 0, tall: 600 }), [0, 29]);
	assert.deepEqual(cutsOf(rows(30), { first: 0.04, again: 0, tall: 600 }), [0], 'a layout\'s heights are no whole numbers');
	assert.deepEqual(cutsOf(rows(65), { first: 100, again: 40, tall: 600 }), [0, 25, 53], 'under a head that is said again on every sheet');
	assert.deepEqual(cutsOf(rows(30, { foot: 5 }), { first: 0, again: 0, tall: 600 }), [0, 29], 'the piece\'s own floor stands under every last row');
	assert.deepEqual(cutsOf([...rows(29), { height: 20, gap: 30, foot: 0, held: false }], { first: 0, again: 0, tall: 600 }), [0, 29], 'a space over a part');
	assert.deepEqual(cutsOf([...rows(30), ...rows(2, { gap: 30 })], { first: 0, again: 0, tall: 600 }), [0, 30], 'none at a sheet\'s head');
});

test('cutsOf: parts that are held together go over together; what is taller than a sheet cannot be said', () => {
	const tied = rows(30);
	for (const at of [27, 28]) tied[at] = { ...tied[at], held: true };
	assert.deepEqual(cutsOf(tied, { first: 10, again: 0, tall: 600 }), [0, 27]);
	assert.equal(cutsOf(rows(31, { held: true }), { first: 0, again: 0, tall: 600 }), null);
	assert.equal(cutsOf([{ height: 700, gap: 0, foot: 0, held: false }], { first: 0, again: 0, tall: 600 }), null);
	assert.equal(cutsOf(rows(31), { first: 0, again: null, tall: 600 }), null, 'nor the head of a sheet the layout does not have');
	assert.deepEqual(cutsOf([], { first: 0, again: 0, tall: 600 }), [0]);
});

// ---------------------------------------------------------------- a page laid out by hand

const UPRIGHT = Object.freeze({ w: 663, h: 879 });
const LAND = Object.freeze({ w: 903, h: 639 });
/** From one sheet's left edge to the next one's: the landscape column and the gap, on every sheet. */
const PITCH = LAND.w + 96;
const LINE = 20;
/** The tallest a picture prints upright (the stylesheet's figure cap), px. */
const CAP = 8.3 * 96;

/** What each kind of block has over and under it, px: as the stylesheet has it, near enough. */
const SPACES = Object.freeze({ p: [0, 12], heading: [28, 8], table: [-2.67, 16], listing: [12, 12], formula: [12, 12], picture: [12, 12], drawing: [12, 12], rule: [20, 20], left: [0, 0] });

/** A paragraph: its lines on a landscape sheet, each `wide` px long, and how many it has upright where that is said (`up`). `held`: to what follows it. */
const p = (lines, { wide = 890, up = null, held = false, broken = false } = {}) => ({ kind: 'p', lines: Array.from({ length: lines }, () => wide), up, held, broken, size: 110 * lines });
/** A line that announces what follows it; a label over it. */
const line = (more = {}) => p(1, { held: true, wide: 400, ...more });
const label = () => ({ kind: 'p', lines: [200], held: true, title: true, size: 10 });
const head = (level = 3, high = 30) => ({ kind: 'heading', level, high });
const table = (count, { row = 20, tied = [], caption = 0, split = null } = {}) => ({ kind: 'table', rows: count, row, tied, caption, split });
const listing = (count) => ({ kind: 'listing', rows: count, row: 16, tied: [] });
const formula = (high) => ({ kind: 'formula', high });
const picture = (w, tall, { width = '' } = {}) => ({ kind: 'picture', own: [w, tall], width });
const drawing = (w, tall) => ({ kind: 'drawing', own: [w, tall] });
const rule = () => ({ kind: 'rule', high: 1.33 });
/** A block the screen shows and paper leaves out: it has no box in the layout. */
const left = () => ({ kind: 'left' });
const turn = (block) => ({ ...block, turn: true });

/** The element a block is made of. */
function make(doc, block) {
	if (block.kind === 'p') return h(doc, 'p', { ...(block.held ? { [MARKS.next]: '' } : {}), ...(block.title ? { [MARKS.lead]: '' } : {}) }, 'x'.repeat(block.size), ...(block.broken ? [h(doc, 'br', {})] : []));
	if (block.kind === 'heading') return h(doc, `h${block.level}`, { id: `part-${(make.count = (make.count || 0) + 1)}` }, 'A heading');
	if (block.kind === 'rule') return h(doc, 'hr', {});
	if (block.kind === 'left') return h(doc, 'div', {}, 'For the screen.');
	if (block.kind === 'table') {
		const made = h(doc, 'table', {}, h(doc, 'tbody', {}, ...Array.from({ length: block.rows }, () => h(doc, 'tr', {}, h(doc, 'td', {}, 'one')))));
		return block.caption ? h(doc, 'figure', {}, made, h(doc, 'figcaption', {}, 'What it says.')) : made;
	}
	if (block.kind === 'listing') return h(doc, 'div', { class: 'theme-code-block' }, h(doc, 'pre', {}, h(doc, 'code', {}, ...Array.from({ length: block.rows }, () => h(doc, 'span', { class: 'token-line' }, 'a line')))));
	if (block.kind === 'formula') return h(doc, 'span', { class: 'katex-display' }, h(doc, 'span', { class: 'katex' }, 'x = 1'));
	const [w, tall] = block.own;
	if (block.kind === 'picture') return Object.assign(h(doc, 'img', { src: '/plan.png', ...(block.width ? { width: block.width } : {}) }), { complete: true, naturalWidth: w, naturalHeight: tall });
	const svg = h(doc, 'svg', { viewBox: `0 0 ${w} ${tall}` });
	svg.style.setProperty('max-width', `${w}px`);
	return h(doc, 'div', { class: 'docusaurus-mermaid-container' }, svg);
}

const inUnit = (el) => Boolean(el.closest(`.${UNIT}`));
/** The room a unit's picture has: the nearest one said over it, as the stylesheet reads it. */
const roomOf = (unit) => [unit.firstElementChild, unit].map((el) => Number.parseFloat(el.style.getPropertyValue('--pe-land-room'))).find((room) => room > 0) || null;

/** How wide a picture or a drawing prints where it stands: by its own width, the column, and its height there. */
function drawnWide(el, { own: [w, tall], width = '' }) {
	const unit = el.closest(`.${UNIT}`);
	const column = unit ? LAND.w : UPRIGHT.w;
	const most = unit ? roomOf(unit) || 595 : CAP;
	const given = width.includes('%') ? (Number.parseFloat(width) / 100) * column : Number.parseFloat(width) || w;
	return Math.min(given, column, (most * w) / tall);
}

/** How many lines a paragraph has where it stands. */
function linesOf(el, { lines, up }) {
	return inUnit(el) ? lines.length : up || Math.ceil(lines.reduce((sum, one) => sum + one, 0) / (UPRIGHT.w * 0.95));
}

/**
 * Lays the text out as it stands: a Map from each element to its boxes. Upright blocks one under the other on sheets of
 * 879 px, each unit on landscape sheets of its own; what does not fit goes over, a table or a listing row by row. No
 * space at a sheet's head, but for the head of a landscape sheet, which keeps it (as Chrome does in the unit's body).
 */
function layOut(text, blockOf) {
	const at = new Map();
	let col = 0;
	let y = 0;
	let used = false;
	let tall = UPRIGHT.h;
	const over = () => {
		col += 1;
		y = 0;
		used = false;
	};
	const box = (top, height, width) => ({ left: col * PITCH, right: col * PITCH + width, top: top + 50, bottom: top + height + 50, width, height });
	const put = (el, boxes) => {
		at.set(el, [...(at.get(el) || []), ...boxes]);
	};
	const place = (el, block, isFirst) => {
		if (block.kind === 'left') return;
		const [above, below] = SPACES[block.kind];
		if (block.asks && used) over();
		const own = el.hasAttribute(MARKS.clear) || (el.firstElementChild && el.firstElementChild.hasAttribute(MARKS.clear)) ? 0 : above;
		// (an author's rule that opens a landscape sheet is not drawn there: print/_landscape.scss)
		if (block.kind === 'rule' && inUnit(el) && isFirst) return;
		const width = inUnit(el) ? LAND.w : UPRIGHT.w;
		// (two spaces are one, the larger; one below nothing is taken off it)
		const space = used ? Math.max(place.due, own, 0) + Math.min(own, 0) : isFirst && inUnit(el) ? own : 0;
		y += space;
		if (block.rows) {
			const piece = block.caption ? el.firstElementChild : el;
			const parts = piece.querySelectorAll(block.kind === 'table' ? 'tr' : '.token-line');
			let from = y;
			parts.forEach((part, k) => {
				let run = 1;
				while (block.tied.includes(k + run - 1)) run += 1;
				if (y + run * block.row > tall + 0.01 && used) {
					if (y > from) for (const holder of new Set([piece, el])) put(holder, [box(from, tall - from, width)]);
					over();
					from = 0;
				}
				// (a row cut inside: it stands on two sheets)
				put(part, block.split === k ? [box(y, block.row / 2, width), { ...box(0, block.row / 2, width), left: (col + 1) * PITCH }] : [box(y, block.row, width)]);
				y += block.row;
				used = true;
			});
			for (const holder of new Set([piece, el])) put(holder, [box(from, y - from, width)]);
			if (block.caption) {
				if (y + block.caption > tall) over();
				for (const holder of [el.children[1], el]) put(holder, [box(y, block.caption, width)]);
				y += block.caption;
			}
		} else {
			const wide = block.own ? drawnWide(el, block) : width;
			const high = block.own ? (wide * block.own[1]) / block.own[0] : block.kind === 'p' ? linesOf(el, block) * LINE : block.high;
			if (used && y + high > tall + 0.01) over();
			put(el, [box(y, high, block.own ? wide : width)]);
			if (block.kind === 'drawing') put(el.firstElementChild, [box(y, high, wide)]);
			y += high;
		}
		used = true;
		place.due = below;
	};
	place.due = 0;
	for (const el of Array.from(text.children)) {
		if (!el.classList.contains(UNIT)) {
			place(el, blockOf.get(el), false);
			continue;
		}
		if (used) over();
		tall = LAND.h;
		const first = col;
		const [body] = el.children;
		Array.from(body.children).forEach((child, k) => place(child, blockOf.get(child), k === 0));
		for (let n = first; n <= col; n += 1) for (const holder of [el, body]) put(holder, [{ ...box(0, LAND.h, LAND.w), left: n * PITCH }]);
		tall = UPRIGHT.h;
		over();
	}
	at.set(text, [box(0, 0.5, UPRIGHT.w)].map((one) => ({ ...one, left: 0 })));
	return at;
}

/**
 * The pieces of these blocks that are made with `turn`, turned: { units, back, tight, rooms, wide, measures, sheets }.
 * `units`: the places of the blocks each unit holds; `back`, `tight`: what the step says of the words that went back or
 * had no room, the pieces by their place; `rooms`: each unit's; `wide`: the width each turned piece prints at;
 * `sheets`: each block's sheet or sheets as the page then stands (`7` upright, `7L` landscape).
 * `stray(measure, at)`: changes the boxes of a measure before they are read, or answers false for one that fails.
 * `later`: what the settle does to the page afterwards, a step each, (blocks, ledger) => change them; after each the page is
 * laid out and the measure's hook asked, as paginate.js asks it. Then too: `along`, the places of the pieces whose words
 * went along again after all; `anew`, how many times a layout was made from nothing for it; `keeps`, what the hook wrote.
 */
function turnedOn(blocks, { stray = null, later = [] } = {}) {
	const view = fakeView();
	const { doc, text, win, header } = view;
	for (const child of Array.from(text.children)) if (child !== header) text.removeChild(child);
	if (header && header.parentNode === text) text.removeChild(header);
	const made = blocks.map((block) => text.appendChild(make(doc, block)));
	const blockOf = new Map(made.map((el, k) => [el, blocks[k]]));
	let standing = null;
	const boxesOf = (el) => {
		if (!standing) throw new Error(`a box of <${el.localName}> was asked for while no layout stood`);
		return standing.get(el) || [];
	};
	const everything = () => [text, ...text.querySelectorAll('*')];
	win.getComputedStyle = (el) => {
		const block = blockOf.get(el);
		const [above, below] = block ? SPACES[block.kind] : [0, 0];
		const tied = el.localName === 'tr' && blockOf.get(el.closest('table')) ? blockOf.get(el.closest('table')).tied.includes(Array.from(el.parentNode.children).indexOf(el)) : false;
		return {
			display: 'block', breakBefore: block && block.asks ? 'page' : 'auto', breakAfter: tied ? 'avoid' : 'auto', maxWidth: 'none',
			marginTop: `${el.hasAttribute(MARKS.clear) ? 0 : above}px`, marginBottom: `${below}px`, lineHeight: el.classList.contains('token-line') ? '16px' : `${LINE}px`,
			getPropertyValue: () => '',
		};
	};
	doc.createRange = () => {
		let node = null;
		return {
			selectNodeContents: (one) => {
				node = one;
			},
			getClientRects: () => {
				const [box] = boxesOf(node);
				return (blockOf.get(node).lines || [300]).map((wide, k) => ({ left: box.left, right: box.left + wide, width: wide, top: box.top + k * LINE + 2, bottom: box.top + k * LINE + 18, height: 16 }));
			},
		};
	};
	let measures = 0;
	const measureOnce = (why, read) => {
		assert.equal(why, 'landscape');
		measures += 1;
		standing = layOut(text, blockOf);
		const goes = !stray || stray(measures, standing, made) !== false;
		for (const el of everything()) el.getClientRects = () => boxesOf(el);
		if (goes) read({ W: UPRIGHT.w, H: UPRIGHT.h, colOfX: (x) => Math.floor((x + 48) / PITCH) });
		standing = null;
		return goes ? {} : null;
	};
	const before = pageText(doc);
	const plain = view.contextFor({ paper: 'letter' });
	turnWide(plain, measureOnce);
	const nameOf = new Map(piecesOf(plain).map((piece) => [piece.el, piece.name]));
	plain.ledger.restore();
	assert.equal(measures, 0, 'nothing turned, nothing measured');
	const pieceOf = (el) => (nameOf.has(el) ? el : Array.from(el.querySelectorAll('*')).find((one) => nameOf.has(one)));
	const names = made.flatMap((el, k) => (blocks[k].turn ? [nameOf.get(pieceOf(el))] : []));
	const placeOf = (name) => made.findIndex((el) => pieceOf(el) && nameOf.get(pieceOf(el)) === name);
	const ctx = view.contextFor({ paper: 'letter', turned: names });
	assert.deepEqual(turnWide(ctx, measureOnce).turned, names);
	const { data } = view.log.read().steps.filter((step) => step.name === 'landscape').pop();
	const units = Array.from(text.querySelectorAll(`.${UNIT}`));
	const after = { anew: 0, keeps: '' };
	for (const step of later) {
		step(blocks, ctx.ledger);
		// (The columns are a style of the measure's own. A box is where it was when they last came in: a page changed
		// under them is laid out from what stood, and only columns that went away and came again are made from nothing.)
		const columns = doc.createElement('style');
		doc.head.appendChild(columns);
		standing = layOut(text, blockOf);
		let gone = false;
		const settled = () => {
			if (!gone || !columns.parentNode) return;
			gone = false;
			after.anew += 1;
			standing = layOut(text, blockOf);
		};
		Object.defineProperty(doc.body, 'offsetHeight', { configurable: true, get: () => ((gone = gone || !columns.parentNode), 0) });
		doc.body.getBoundingClientRect = () => ({ left: 0, top: 50 });
		for (const el of everything()) el.getClientRects = () => (settled(), boxesOf(el));
		for (const unit of units) Object.defineProperty(unit.firstElementChild, 'scrollWidth', { configurable: true, get: () => unit.firstElementChild.getClientRects().length * PITCH - 96 });
		landscapeFrame(ctx, UPRIGHT, UPRIGHT.w, 96).reserve(columns, UPRIGHT.h);
		assert.equal(columns.parentNode, doc.head, 'the columns stand');
		after.keeps = columns.textContent;
		columns.remove();
		standing = null;
	}
	const along = view.log.read().steps.filter((step) => step.name === 'landscape-along').flatMap((step) => step.data.names);
	const then = layOut(text, blockOf);
	const sheetsOf = (el) => [...new Set((then.get(el) || []).map((r) => `${Math.round(r.left / PITCH) + 1}${inUnit(el) ? 'L' : ''}`))].join('+');
	const got = {
		units: units.map((unit) => Array.from(unit.firstElementChild.children, (el) => made.indexOf(el))),
		back: (data.back || []).map((one) => [placeOf(one.name), one.for]),
		tight: (data.tight || []).map(placeOf),
		rooms: units.map(roomOf),
		wide: made.flatMap((el, k) => (blocks[k].turn && blocks[k].own ? [Math.round(drawnWide(el, blocks[k]))] : [])),
		measures,
		sheets: made.map(sheetsOf),
		parted: made.flatMap((el, k) => (el.hasAttribute(MARKS.parted) ? [k] : [])),
		clear: made.flatMap((el, k) => (el.hasAttribute(MARKS.clear) ? [k] : [])),
		along: along.map(placeOf),
		...after,
	};
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page comes back to the letter');
	return got;
}

// ---------------------------------------------------------------- a table, a listing, a formula: a sheet

test('a table that fills its landscape sheet has the line over it given back: the page has a landscape sheet less', () => {
	const got = turnedOn([p(4), line(), turn(table(31)), p(2)]);
	assert.deepEqual(got.units, [[2]]);
	assert.deepEqual(got.sheets, ['1', '1', '2L', '3']);
	assert.deepEqual([got.back, got.tight], [[[2, 'sheet']], []]);
	assert.deepEqual(got.parted, [1], 'the line ends its sheet on purpose');
	assert.deepEqual(got.clear, [2], 'and the table opens its own, marked as one that does');
	assert.equal(got.measures, 2, 'one measure more, as something was given back');
});

test('where the words over a table cost it no sheet they go along with it, as measured once', () => {
	const fits = turnedOn([p(4), line(), turn(table(30)), p(2)]);
	assert.deepEqual([fits.units, fits.back, fits.measures], [[[1, 2]], [], 1], 'it fits under them');
	const either = turnedOn([p(4), line(), turn(table(40)), p(2)]);
	assert.deepEqual([either.units, either.back, either.measures, either.sheets[2]], [[[1, 2]], [], 1, '2L+3L'], 'two sheets with them, and two without');
	const three = turnedOn([p(4), line(), turn(table(62)), p(2)]);
	assert.deepEqual([three.units, three.back, three.sheets[2]], [[[2]], [[2, 'sheet']], '2L+3L'], 'three with them, and two without');
	assert.deepEqual([fits.parted, fits.clear, either.parted, either.clear], [[], [], [], []]);
});

test('a title is never left as the last thing before a landscape sheet: it stays with its piece, and what stands over it goes back', () => {
	const whole = turnedOn([p(4), head(), p(2, { held: true }), label(), turn(table(29)), p(2)]);
	assert.deepEqual([whole.units, whole.back, whole.sheets], [[[3, 4]], [[4, 'sheet']], ['1', '1', '1', '2L', '2L', '3']]);
	assert.deepEqual([whole.parted, whole.clear], [[2], []], 'the table stands under its label');
	const titles = turnedOn([p(4), head(2), head(3), label(), turn(table(31)), p(2)]);
	assert.deepEqual([titles.units, titles.back, titles.measures, titles.sheets[4]], [[[1, 2, 3, 4]], [], 1, '2L+3L'], 'of titles alone nothing can go back');
	const under = turnedOn([p(4), head(), line(), head(4), turn(table(31)), p(2)]);
	assert.deepEqual(under.units, [[3, 4]], 'a line over a second heading is not held to the piece');
});

test('where what stays with the piece still takes the sheet, nothing is given back', () => {
	const got = turnedOn([p(4), head(), p(2, { held: true }), label(), turn(table(31)), p(2)]);
	assert.deepEqual([got.units, got.back, got.tight, got.measures], [[[1, 2, 3, 4]], [], [], 1]);
	assert.deepEqual(got.sheets[4], '2L+3L');
});

test('the words over a table go back wherever they then stand: between two landscape sheets, and on a sheet of their own', () => {
	const between = turnedOn([p(4), turn(table(5)), p(2), turn(table(31)), p(2)]);
	assert.deepEqual([between.units, between.back, between.sheets], [[[1], [3]], [[3, 'sheet']], ['1', '2L', '3', '4L', '5']]);
	const full = turnedOn([p(43, { up: 43 }), line(), turn(table(31)), p(2)]);
	assert.deepEqual([full.units, full.back, full.sheets], [[[2]], [[2, 'sheet']], ['1', '2', '3L', '4']]);
});

test('a listing and a formula likewise, and a table with its caption', () => {
	const code = turnedOn([p(4), line(), turn(listing(39)), p(2)]);
	assert.deepEqual([code.units, code.back, code.sheets[2]], [[[2]], [[2, 'sheet']], '2L']);
	const sum = turnedOn([p(4), line(), turn(formula(620)), p(2)]);
	assert.deepEqual([sum.units, sum.back, sum.sheets[2]], [[[2]], [[2, 'sheet']], '2L']);
	const small = turnedOn([p(4), line(), turn(formula(500)), p(2)]);
	assert.deepEqual([small.units, small.back], [[[1, 2]], []]);
	const titled = turnedOn([p(4), line(), turn(table(30, { caption: 30 })), p(2)]);
	assert.deepEqual([titled.units, titled.back, titled.sheets[2]], [[[2]], [[2, 'sheet']], '2L'], 'the caption alone went over to a second sheet');
	assert.deepEqual(titled.clear, [], 'a table in a figure has its margin inside it');
});

test('rows that are held together go over together, with the words over them or without', () => {
	const tied = turnedOn([p(4), line(), turn(table(32, { row: 19.5, tied: [28, 29, 30] })), p(2)]);
	assert.deepEqual([tied.units, tied.back, tied.sheets[2]], [[[2]], [[2, 'sheet']], '2L']);
	const long = turnedOn([p(4), line(), turn(table(33, { row: 19.5, tied: [28, 29, 30, 31] })), p(2)]);
	assert.deepEqual([long.units, long.back, long.sheets[2]], [[[1, 2]], [], '2L+3L']);
});

test('where the reckoning does not find the cuts the layout has, nothing is said of it', () => {
	const cut = turnedOn([p(4), line(), turn(table(31, { split: 30 })), p(2)]);
	assert.deepEqual([cut.units, cut.back, cut.measures], [[[1, 2]], [], 1], 'a row that stands on two sheets');
	const early = turnedOn([p(4), line(), turn(table(31)), p(2)], {
		stray: (n, boxes, made) => {
			const last = Array.from(made[2].querySelectorAll('tr')).slice(20, 30);
			for (const row of last) boxes.set(row, boxes.get(row).map((r) => ({ ...r, left: r.left + PITCH })));
		},
	});
	assert.deepEqual([early.units, early.back, early.measures], [[[1, 2]], [], 1], 'one cut earlier than its rows ask for');
});

test('the layout has the last word: where the table takes as many sheets all the same, its words are taken along again', () => {
	const got = turnedOn([p(4), line(), turn(table(31)), p(2)], {
		stray: (n, boxes, made) => {
			if (n === 2) boxes.set(made[2], [...boxes.get(made[2]), { ...boxes.get(made[2])[0], left: 9 * PITCH }]);
		},
	});
	assert.deepEqual([got.units, got.back, got.measures], [[[1, 2]], [], 2]);
	assert.deepEqual([got.parted, got.clear], [[], []], 'and no mark of it is left');
	const failed = turnedOn([p(4), line(), turn(table(31)), p(2)], { stray: (n) => n < 2 });
	assert.deepEqual([failed.units, failed.back], [[[1, 2]], []], 'nor is anything given back that no layout has seen');
});

// ---------------------------------------------------------------- a picture, a drawing: its size

/** A heading and a paragraph of four lines, held to the picture under them, which then stands 176 px down its sheet. */
const over = () => [head(2, 48), p(4, { held: true })];

test('a picture has the words over it given back where they make it smaller by more than a tenth: it has its whole sheet again', () => {
	const got = turnedOn([p(4), ...over(), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([got.units, got.back, got.tight], [[[3]], [[3, 'size']], []]);
	assert.deepEqual(got.sheets, ['1', '1', '1', '2L', '3']);
	assert.deepEqual([got.rooms, got.measures], [[611], 2], 'its room is measured again, as it then stands');
	assert.deepEqual(got.wide, [893]);
	assert.deepEqual(got.parted, [2]);
});

test('a drawing likewise; and a picture with a width of its own, in px or as a share of the column', () => {
	assert.deepEqual(turnedOn([p(4), ...over(), turn(drawing(1900, 1300)), p(2)]).back, [[3, 'size']]);
	assert.deepEqual(turnedOn([p(4), ...over(), turn(picture(1900, 1300, { width: '500px' })), p(2)]).back, [], 'it prints 500 px wide with them and without');
	assert.deepEqual(turnedOn([p(4), ...over(), turn(picture(1900, 1300, { width: '800' })), p(2)]).back, [[3, 'size']]);
	assert.deepEqual(turnedOn([p(4), ...over(), turn(picture(1900, 1300, { width: '90%' })), p(2)]).back, [[3, 'size']]);
	assert.deepEqual(turnedOn([p(4), ...over(), turn(picture(1900, 1300, { width: '60%' })), p(2)]).back, []);
});

test('a picture that loses less stays with its words, as measured once', () => {
	const got = turnedOn([p(4), line(), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([got.units, got.back, got.tight, got.measures], [[[1, 2]], [], [], 1]);
	assert.deepEqual([got.rooms, got.wide], [[591], [864]], 'alone it would print 893 px wide');
	const flat = turnedOn([p(4), ...over(), turn(picture(1900, 600)), p(2)]);
	assert.deepEqual([flat.units, flat.back, flat.wide], [[[1, 2, 3]], [], [903]], 'one that is as wide as the sheet with them');
});

test('nor is a picture smaller than upright for its words, though it loses less than a tenth', () => {
	// (alone it prints 672 px wide, upright 663, under one line 650)
	const got = turnedOn([p(4), line(), turn(picture(1540, 1400)), p(2)]);
	assert.deepEqual([got.units, got.back, got.wide], [[[2]], [[2, 'size']], [672]]);
	const wider = turnedOn([p(4), line(), turn(picture(1600, 1400)), p(2)]);
	assert.deepEqual([wider.units, wider.back, wider.wide], [[[1, 2]], [], [675]]);
});

test('a tall picture is larger upright whatever stands on its landscape sheet: it keeps the line over it, and loses no more than a tenth to any words', () => {
	// (alone it prints 382 px wide, upright 498, under one line 369)
	const got = turnedOn([p(4), line(), turn(picture(1000, 1600)), p(2)]);
	assert.deepEqual([got.units, got.back, got.wide, got.measures], [[[1, 2]], [], [369], 1]);
	const more = turnedOn([p(4), ...over(), turn(picture(1000, 1600)), p(2)]);
	assert.deepEqual([more.units, more.back, more.wide], [[[3]], [[3, 'size']], [382]]);
});

test('where the sheet before has no room for the words they stay, and the picture gives way: they would have a sheet to themselves', () => {
	const full = turnedOn([p(43, { up: 43 }), ...over(), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([full.units, full.back, full.tight, full.measures], [[[1, 2, 3]], [], [3], 1]);
	assert.deepEqual(full.sheets, ['1', '2L', '2L', '2L', '3']);
	// (Upright the paragraph has six lines for its four: with their spaces the words are 204 px tall there. Under 33 lines
	// the sheet has 219 px left, under 32 it has 239: room for them, and a line to spare.)
	assert.deepEqual(turnedOn([p(33, { up: 33 }), ...over(), turn(picture(1900, 1300)), p(2)]).tight, [3], 'with less than a line to spare');
	assert.deepEqual(turnedOn([p(32, { up: 32 }), ...over(), turn(picture(1900, 1300)), p(2)]).back, [[3, 'size']]);
	assert.deepEqual(turnedOn([p(43, { up: 43 }), left(), ...over(), turn(picture(1900, 1300)), p(2)]).tight, [4], 'under what stands last there, not under a block that paper leaves out');
	const broken = (up) => turnedOn([p(up, { up }), head(2, 48), p(4, { held: true, wide: 640, up: 4, broken: true }), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([broken(34).back, broken(35).tight], [[[3, 'size']], [3]], 'lines an author broke stay as many as they are');
});

test('between two landscape sheets the words of a picture stay with it, and under a break the page asks for', () => {
	const between = turnedOn([p(4), turn(table(5)), ...over(), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([between.units, between.back, between.tight], [[[1], [2, 3, 4]], [], [4]]);
	const asked = turnedOn([p(4), { ...head(2, 48), asks: true }, p(4, { held: true }), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([asked.units, asked.back, asked.tight], [[[1, 2, 3]], [], [3]]);
});

test('at the head of the text the words stand under the page\'s title, where there is room', () => {
	const got = turnedOn([...over(), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([got.units, got.back, got.sheets], [[[2]], [[2, 'size']], ['1', '1', '2L', '3']]);
});

test('a rule over the words is drawn again before the landscape sheet, and is reckoned with', () => {
	const at = (lines) => turnedOn([p(lines, { up: lines }), rule(), p(4, { held: true }), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([at(20).units, at(20).back], [[[3]], [[3, 'size']]]);
	// (The rule and its spaces are 41 px, the words 132 with theirs, a line to spare 20: 34 lines leave 199, 35 leave 179.)
	assert.deepEqual([at(35).tight, at(34).back], [[3], [[3, 'size']]]);
});

test('where a title that stays still makes the picture smaller, nothing is given back', () => {
	const got = turnedOn([p(4), ...over(), label(), label(), label(), turn(picture(1900, 1300)), p(2)]);
	assert.deepEqual([got.units, got.back, got.tight, got.measures], [[[1, 2, 3, 4, 5, 6]], [], [], 1]);
});

test('words that stand on a sheet of their own after all are taken along again, and the picture has the room it had', () => {
	const alone = turnedOn([p(4), ...over(), turn(picture(1900, 1300)), p(2)], {
		stray: (n, boxes, made) => {
			if (n !== 2) return;
			boxes.set(made[0], boxes.get(made[0]).map((r) => ({ ...r, left: r.left - PITCH })));
		},
	});
	assert.deepEqual([alone.units, alone.back, alone.rooms, alone.measures], [[[1, 2, 3]], [], [447], 2]);
	const first = turnedOn([...over(), turn(picture(1900, 1300)), p(2)], {
		stray: (n, boxes, made) => {
			if (n === 2) boxes.set(made[1], boxes.get(made[1]).map((r) => ({ ...r, left: r.left + PITCH })));
		},
	});
	assert.deepEqual([first.units, first.back, first.rooms], [[[0, 1, 2]], [], [447]], 'at the head of the text likewise, where they go over from the sheet of the title');
	const failed = turnedOn([p(4), ...over(), turn(picture(1900, 1300)), p(2)], { stray: (n) => n < 2 });
	assert.deepEqual([failed.units, failed.back, failed.rooms], [[[1, 2, 3]], [], [447]], 'and where the second measure fails');
});

test('one unit gives its words back, another keeps them: each is read for itself, in one measure more for all of them', () => {
	const got = turnedOn([p(8), line(), turn(table(31)), p(8), line(), turn(table(30)), p(8), ...over(), turn(picture(1900, 1300)), p(8), line(), turn(picture(1900, 1300)), p(8)]);
	assert.deepEqual(got.units, [[2], [4, 5], [9], [11, 12]]);
	assert.deepEqual([got.back, got.tight, got.measures], [[[2, 'sheet'], [9, 'size']], [], 2]);
	assert.deepEqual(got.rooms, [null, null, 611, 591]);
});

// ---------------------------------------------------------------- a later layout

/** The block at a place, so many lines tall upright from now on: what the settle does after the landscape sheets are made moves the text (a hole closed on the sheets before). */
const grows = (place, up) => (blocks) => {
	blocks[place].up = up;
};
/** Four lines, a heading and a paragraph held to a picture, the picture, and two lines: the heading and the paragraph go back before it. */
const wentBack = () => [p(4, { up: 4 }), ...over(), turn(picture(1900, 1300)), p(2)];

test('words that went back before a picture go along with it again where a later layout leaves them a sheet to themselves', () => {
	const got = turnedOn(wentBack(), { later: [grows(0, 43)] });
	assert.deepEqual([got.back, got.along], [[[3, 'size']], [3]]);
	assert.deepEqual([got.units, got.sheets], [[[1, 2, 3]], ['1', '2L', '2L', '2L', '3']], 'in their order, over the picture: no sheet has a heading and a paragraph alone');
	assert.deepEqual([got.rooms, got.parted], [[447], []], 'the picture has the room it was measured to have under them, and nothing ends a sheet on purpose');
	assert.deepEqual([got.anew, got.keeps], [1, ''], 'the layout is made from nothing, once, before anybody reads it; the unit has one sheet in it');
	const more = turnedOn(wentBack(), { later: [grows(0, 43), grows(4, 5), grows(0, 4)] });
	assert.deepEqual([more.along, more.anew, more.units, more.rooms], [[3], 1, [[1, 2, 3]], [447]], 'and the layouts after that have nothing to do, though there is room for them again');
});

test('likewise where only their last lines go over', () => {
	// (under 33 lines the 204 px of the words end 15 px over the foot, under 34 the paragraph does not fit)
	const got = turnedOn(wentBack(), { later: [grows(0, 34)] });
	assert.deepEqual([got.along, got.sheets], [[3], ['1', '2L', '2L', '2L', '3']]);
});

test('where the text over them moves and they still have room they stay, and no layout is made for it', () => {
	const got = turnedOn(wentBack(), { later: [grows(0, 33), grows(0, 12)] });
	assert.deepEqual([got.along, got.units, got.sheets, got.rooms, got.parted], [[], [[3]], ['1', '1', '1', '2L', '3'], [611], [2]]);
	assert.equal(got.anew, 0);
	const after = turnedOn([table(60), ...over(), turn(picture(1900, 1300)), p(2)], { later: [() => {}] });
	assert.deepEqual([after.back, after.along, after.sheets], [[[3, 'size']], [], ['1+2', '2', '2', '3L', '4']], 'nor under a table that began a sheet before');
	const under = turnedOn([p(4, { up: 4 }), left(), ...over(), turn(picture(1900, 1300)), p(2)], { later: [grows(0, 12), grows(0, 43)] });
	assert.deepEqual([under.back, under.along, under.anew, under.units], [[[4, 'size']], [4], 1, [[2, 3, 4]]], 'under a block that paper leaves out they are where the one over it is');
});

test('the words of a table that takes a sheet less without them stay before it wherever they stand', () => {
	const got = turnedOn([p(4, { up: 4 }), line(), turn(table(31)), p(2)], { later: [grows(0, 44)] });
	assert.deepEqual([got.back, got.along, got.units, got.sheets, got.anew], [[[2, 'sheet']], [], [[2]], ['1', '2', '3L', '4'], 0]);
});

test('nor do words come along again that took a landscape sheet of their own: upright they have one to themselves likewise', () => {
	// (a heading of 460 px and the paragraph leave the picture 27 px of a landscape sheet, less than it may have)
	const high = [p(4, { up: 4 }), head(2, 460), p(4, { held: true }), turn(picture(1900, 1300)), p(2)];
	const got = turnedOn(high, { later: [grows(0, 43)] });
	assert.deepEqual([got.back, got.along, got.units, got.sheets], [[[3, 'size']], [], [[3]], ['1', '2', '2', '3L', '4']]);
});

test('each picture is looked at for itself, in one layout', () => {
	const got = turnedOn([...wentBack().slice(0, 4), p(4, { up: 4 }), ...over(), turn(picture(1900, 1300)), p(4, { up: 4 }), ...over(), turn(picture(1900, 1300)), p(2)], { later: [(blocks) => [0, 8].forEach((k) => (blocks[k].up = 43))] });
	assert.deepEqual([got.along, got.units, got.anew], [[3, 11], [[1, 2, 3], [7], [9, 10, 11]], 1]);
	assert.deepEqual(got.rooms, [447, 611, 447]);
});

test('a step of the settle that is taken back takes them back before the picture too', () => {
	let mark = null;
	const got = turnedOn(wentBack(), {
		later: [
			(blocks, ledger) => {
				mark = ledger.mark();
				blocks[0].up = 43;
			},
			(blocks, ledger) => {
				ledger.rollback(mark);
				blocks[0].up = 20;
			},
		],
	});
	assert.deepEqual([got.along, got.units, got.sheets, got.rooms, got.parted], [[3], [[3]], ['1', '1', '1', '2L', '3'], [611], [2]]);
});

// ---------------------------------------------------------------- a settle

test('a settle made again from its notes has the words where the first one left them', () => {
	const view = paperView([{ p: 4 }, { p: 1 }, { table: 20 }, { p: 3 }]); // (a sheet of these tests holds 20 rows)
	const settled = () => {
		const ctx = view.enter({ turned: ['/table[1]'] }, { more: ({ ledger }) => ledger.attr(view.block(1), MARKS.next, '') });
		const result = settle(ctx, { standing: view.standing });
		const unit = view.text.querySelector(`.${UNIT}`);
		const got = { again: Boolean(result.again), sheets: result.sheets, page: comparable(view.doc), holds: Array.from(unit.querySelector(`.${BODY}`).children, (el) => el.localName).join(' '), turned: piecesOf(ctx).map((piece) => piece.unit === unit) };
		ctx.ledger.restore();
		return got;
	};
	const [first, second] = [settled(), settled()];
	assert.deepEqual([first.again, first.sheets, first.holds, first.turned], [false, 3, 'table', [true]]);
	assert.equal(second.again, true);
	assert.equal(second.page, first.page);
	assert.deepEqual([second.sheets, second.holds, second.turned], [3, 'table', [true]]);
});
