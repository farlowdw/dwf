/**
 * measure/rows.js: where a table may be cut. Every row stays whole on its sheet and the heading row is
 * repeated on the next one (the stylesheet, css/print/_tables.scss); which row must not part from the row
 * under it, and which row is so tall that it may be cut inside, a stylesheet cannot say: it knows neither a
 * row's height nor what its cells hold. They are read here and marked, every mark through ctx.ledger.
 * __tests__/rows.test.mjs.
 *
 * THE CONTRACT
 *   tableRows   a piece for the registry (id 'rows', in FURNITURE, order 34): once the page is set as it will
 *               print, just before measure/boxes.js reads the page's boxes (one layout serves both). It reads
 *               every table's rows and writes one attribute, data-pe-row, of one or two words:
 *                 next   the row stays with the row under it
 *                 cut    the row may be cut between two of its lines
 *   judgeRows(rows, { head, sheet, form })   the same as a plain function: which rows get which word
 *   filled(ctx, cell)   true for a cell that holds something, for this file and for fit/tables.js, which leaves out
 *               rows with nothing in them and tells a table that is to be filled in by hand
 *
 * WHAT STAYS TOGETHER
 *   - A row that opens a group (its first cell is filled and the one under it is empty, or it has a cell
 *     that runs on into the rows below, or it is the first row of one of several bodies), a row that is only
 *     a label (nothing but its first cell is filled) over a full row, and a row of heading cells: with the row
 *     under it, as a heading with its text.
 *   - An empty row that ends the table: with the row above it. Not in a table that is to be filled in by hand
 *     (fit/tables.js): its empty rows are what it is for, each as high as a line of ruled paper, and forty of them held
 *     to the row above were one block of more than a sheet, with two thirds of a sheet empty before it. They are held
 *     as any other rows are, by the next rule: two at the least on each sheet.
 *   - A short first row with the second one, and a short last row with the one before it, so that no sheet
 *     holds a heading row and a single line under it. Only where little is lost by it: the rule used to hold for
 *     every first and last row, whatever the heights, and a table of nine rows was cut 232px above the foot
 *     of its sheet because its last two rows, 140 and 125px high, would not part; with a tall row second or
 *     last, two such pairs met and the whole table went over.
 *   What such rows leave empty at a sheet's foot is at most the height of all that stays together there: LAST_MOST,
 *   FIRST_MOST and GROUP_MOST bound that height, whatever each row's own is.
 *
 * HOW TO CHANGE IT
 *   The limits are the constants below. What counts as an empty cell: filled(). What cannot be cut: SOLID_PARTS.
 *   How many lines a cut leaves on each side is the stylesheet's (orphans and widows there; PIECE_EM is their
 *   height here). Every table marked is logged with its row numbers as a `break-marks` step, piece
 *   'rows'. A site switches this off with `forms: { rows: false }`: every row then stands for itself.
 */

import { rgb } from '../fit/colours.js';
import { readMargins, textArea } from './constants.js';

/** The attribute, on a row, and its two words. */
export const ROW_MARK = 'data-pe-row';
const NEXT = 'next';
const CUT = 'cut';

/**
 * A row up to this many em of the table's type high is short: one or two lines (a row of two is 3.5 to 4.1 em
 * with its padding, one of three 4.8 or more, in either density). Alone under a repeated heading row it is
 * a leftover; three lines and more are a row of text that can stand there.
 */
const SHORT_EM = 4.5;

/**
 * The most, as shares of a sheet's text height, that rows held together may take: all of it is left empty at
 * the foot of a sheet it does not fit on. The last two rows (one line alone under a repeated heading is a small
 * fault, a gap over an eighth of a sheet a greater one); the heading, the first and the second row (a table that
 * opens with one line at the foot of a sheet is the worse fault, a gap of a fifth looks like the end of the
 * text); a row that says little without the one under it.
 */
const LAST_MOST = 0.125;
const FIRST_MOST = 0.2;
const GROUP_MOST = 1 / 3;

/**
 * A row taller than this share of a sheet may be cut inside, as a box taller than it may (measure/boxes.js):
 * held whole it left up to its own height empty (a row of 30 lines: 327px). A shorter one never is: its
 * cells are read across, and a cut takes them apart.
 */
const CUT_LEAST = 0.25;

/**
 * What a row that may be cut needs at the least, in em of the table's type: ten lines at a sheet's foot, three at
 * the next one's head, with the cell's padding (the stylesheet's orphans and widows, _tables.scss).
 */
const PIECE_EM = Object.freeze({ foot: 15, head: 5 });

/**
 * A table up to this share of a sheet high is not read: measure/boxes.js keeps every box up to a quarter of a
 * sheet whole (a page of 242 tables has five taller ones). Were that limit ever lowered, this one goes with it.
 */
const WHOLE_MOST = 0.2;

/** What has no lines to be cut between (a drawing inside a formula is a part of the formula). */
const SOLID_PARTS = 'img, video, canvas, iframe, object, embed, picture, pre, table';

/** What shows without a letter of text, by its tag alone. */
const DRAWN = `${SOLID_PARTS}, svg, audio, input, button, select, textarea, meter, progress, hr`;
const SIDES = Object.freeze(['Top', 'Right', 'Bottom', 'Left']);

/** True where a stylesheet writes a sign before or after an element's own content (`part`: ::before, ::after), or draws one there. */
function hasSign(ctx, element, part) {
	const style = ctx.win.getComputedStyle(element, part);
	const { content } = style;
	if (!content || content === 'none' || content === 'normal') return false;
	return !/^"\s*"$/.test(content) || (parseFloat(style.width) >= 1 && parseFloat(style.height) >= 1);
}

/** True for an element that shows something though it holds no letter: a sign of the stylesheet's, a ground, an edge. */
function shows(ctx, element, cell) {
	if (!element.getClientRects().length) return false;
	if (hasSign(ctx, element, '::before') || hasSign(ctx, element, '::after')) return true;
	const { width, height } = element.getBoundingClientRect();
	if (width < 1 || height < 1) return false;
	const style = ctx.win.getComputedStyle(element);
	const ground = rgb(style.backgroundColor);
	if ((ground && ground.a > 0) || (style.backgroundImage && style.backgroundImage !== 'none')) return true;
	// (a cell's own edges are the rules of the table)
	return element !== cell && SIDES.some((side) => parseFloat(style[`border${side}Width`]) > 0);
}

/**
 * What filled() has found out of the cells without a letter, by enter (its ctx): this file and fit/tables.js ask it of the
 * same ones, and an answer takes several questions to the page.
 */
const TOLD = new WeakMap();

/**
 * True for a cell in which a reader of the sheet sees something: a letter, a picture, a control, or what only the
 * stylesheet draws. White space alone is nothing, a no-break space and a break too.
 * A swatch is a tinted <span>, a tick an <i> with a sign of a font before it: neither has a letter, or a tag that tells it.
 * No list of names would find them, and an empty <span class> often draws nothing; so the page is asked what is there, an
 * element for an element, in the few cells that hold no text. (A box that is only high or wide shows nothing: it holds
 * room for a pen, or a column open.)
 */
export function filled(ctx, cell) {
	if (cell.textContent.trim() !== '' || cell.querySelector(DRAWN)) return true;
	if (!TOLD.has(ctx)) TOLD.set(ctx, new WeakMap());
	const told = TOLD.get(ctx);
	if (!told.has(cell)) told.set(cell, [cell, ...cell.querySelectorAll('*')].some((element) => shows(ctx, element, cell)));
	return told.get(cell);
}

/** True for a row of running text: nothing in it that has no lines to be cut between. */
function onlyLines(ctx, row) {
	if (row.querySelector(`${SOLID_PARTS}, ${ctx.sel.katex.display}`)) return false;
	return !Array.from(row.querySelectorAll('svg')).some((drawing) => !drawing.closest(ctx.sel.katex.inline));
}

/**
 * Which rows of a table hold to the row under them, and which may be cut inside.
 * rows: from the top, the heading rows left out, each { height (px), em (px of its type), cells: [filled], opens
 * (it opens a group by its markup), heading (all its cells are heading cells), lines (it holds running text only) };
 * head: the height of the heading rows that are repeated; sheet: a sheet's text height; form: the table is to be filled in
 * by hand. Returns { next, cut }: two lists of row numbers, from 0.
 */
export function judgeRows(rows, { head = 0, sheet, form = false }) {
	const end = rows.length - 1;
	const cut = rows.map((row) => Boolean(row.lines) && row.height > sheet * CUT_LEAST);
	const empty = rows.map((row) => !row.cells.some(Boolean));
	const next = rows.map(() => false);

	// What rows from..to take where they stay together: all of it, but of a row that may be cut only the lines it must show.
	const taken = (from, to) => {
		let sum = from === 0 ? head : 0;
		for (let i = from; i <= to; i += 1) {
			const { height, em } = rows[i];
			if (cut[i] && i === to) sum += Math.min(height, em * PIECE_EM.foot);
			else if (cut[i] && i === from) sum += Math.min(height, em * PIECE_EM.head);
			else sum += height;
		}
		return sum;
	};
	// Row `at` with the row under it, and all that holds to either already, where that takes no more than `most`.
	const hold = (at, most) => {
		if (at < 0 || at >= end || next[at]) return;
		let from = at;
		let to = at + 1;
		while (from > 0 && next[from - 1]) from -= 1;
		while (to < end && next[to]) to += 1;
		if (taken(from, to) <= sheet * most) next[at] = true;
	};

	// Empty rows that end the table stay with the last row that holds something, but for the lines of a form.
	let last = end;
	while (!form && last > 0 && empty[last]) {
		last -= 1;
		next[last] = true;
	}
	const holdsMore = (row) => row.cells.some((cell, at) => at > 0 && cell);
	for (let i = 0; i < last; i += 1) {
		const row = rows[i];
		const below = rows[i + 1];
		if (empty[i] || empty[i + 1]) continue;
		const label = row.cells[0] && !holdsMore(row) && holdsMore(below);
		const opens = row.opens || (row.heading && !below.heading) || (row.cells[0] && !below.cells[0]);
		if (label || opens) hold(i, GROUP_MOST);
	}
	const short = (row) => row.height <= row.em * SHORT_EM;
	if (last > 0 && short(rows[0])) hold(0, FIRST_MOST);
	if (last > 0 && short(rows[last])) hold(last - 1, LAST_MOST);

	const numbers = (list) => list.flatMap((yes, i) => (yes ? [i] : []));
	return { next: numbers(next), cut: numbers(cut) };
}

/**
 * What a row's cells hold, by column: true where a filled cell starts, false for an empty one, for a column a
 * cell spreads over, and for one a cell from a row above runs on into. `spans` counts, by column, the rows below
 * that a cell still runs on into; it is kept from row to row.
 */
function byColumn(ctx, cells, spans) {
	const held = [];
	const covered = () => {
		while (spans[held.length] > 0) {
			spans[held.length] -= 1;
			held.push(false);
		}
	};
	for (const cell of cells) {
		covered();
		const holds = filled(ctx, cell);
		for (let i = 0; i < (cell.colSpan || 1); i += 1) {
			spans[held.length] = (cell.rowSpan || 1) - 1;
			held.push(holds && i === 0);
		}
	}
	covered();
	return held;
}

/** A table's rows as judgeRows() takes them, with the rows themselves: read only. Null where there is nothing to judge. */
function readRows(ctx, table, sheet) {
	if (table.offsetHeight <= sheet * WHOLE_MOST) return null;
	const rows = [];
	const elements = [];
	let head = 0;
	for (const row of table.rows) {
		const section = row.parentElement;
		const height = row.offsetHeight;
		if (section.localName === 'thead') head += height;
		if (section.localName === 'thead' || section.localName === 'tfoot' || !(height > 0)) continue;
		elements.push(row);
		rows.push({ height, section });
	}
	if (!rows.length) return null;
	const em = Number.parseFloat(ctx.win.getComputedStyle(table).fontSize) || 12;
	const bodies = new Set(rows.map((row) => row.section)).size;
	let spans = [];
	rows.forEach((row, i) => {
		const cells = Array.from(elements[i].cells);
		const first = row.section !== (rows[i - 1] || {}).section;
		const below = rows[i + 1];
		if (first) spans = []; // (a cell runs on inside its own body only)
		row.em = em;
		row.cells = byColumn(ctx, cells, spans);
		row.opens = cells.some((cell) => cell.rowSpan > 1)
			|| (bodies > 1 && first && Boolean(below) && below.section === row.section);
		row.heading = cells.length > 0 && cells.every((cell) => cell.localName === 'th');
		row.lines = row.height > sheet * CUT_LEAST && onlyLines(ctx, elements[i]);
	});
	return { table, elements, rows, head, form: table.hasAttribute('data-pe-form') };
}

/** See the contract. Everything is read before the first mark is written (a mark makes the browser restyle the page). */
export const tableRows = {
	id: 'rows',
	order: 34,

	apply(ctx) {
		const tables = Array.from(ctx.text.querySelectorAll('table')).filter((table) => !table.parentElement.closest('table'));
		if (!tables.length) return;
		const sheet = textArea(ctx.options, readMargins(ctx.win, ctx.doc.documentElement)).h;
		const marks = [];
		for (const found of tables.map((table) => readRows(ctx, table, sheet))) {
			if (!found) continue;
			const said = judgeRows(found.rows, { head: found.head, sheet, form: found.form });
			if (said.next.length || said.cut.length) marks.push({ ...found, ...said });
		}
		for (const { elements, next, cut } of marks) {
			for (const i of new Set([...next, ...cut])) {
				ctx.ledger.attr(elements[i], ROW_MARK, [next.includes(i) && NEXT, cut.includes(i) && CUT].filter(Boolean).join(' '));
			}
		}
		// (rows are numbered from 1 in the log, as a reader counts them)
		const told = marks.map(({ table, next, cut }) => (
			{ el: ctx.log.el(table), next: next.map((i) => i + 1), cut: cut.map((i) => i + 1) }
		));
		if (told.length) ctx.log.step('break-marks', 0, { piece: 'rows', tables: told });
	},

	facts(ctx) {
		return {
			next: ctx.text.querySelectorAll(`[${ROW_MARK}~="${NEXT}"]`).length,
			cut: ctx.text.querySelectorAll(`[${ROW_MARK}~="${CUT}"]`).length,
		};
	},
};
