/**
 * fit/tables.js: tables, and boxes an author made to scroll sideways, fitted to the sheet. Anything
 * wider than the sheet makes Chrome print every sheet of the printout smaller.
 *   - A table is measured at the narrowest it can be with every word whole, in em of its own type.
 *     One that would not fit is marked, and the stylesheet shrinks its type to the column, down to
 *     a floor, from what of its width grows with the type (--pe-table-em) and what does not
 *     (--pe-table-fixed). When even the floor would not do, the cells that hold one very long
 *     unbroken run (a hash, a path) may break inside it. A heading row with nothing in it is no
 *     heading row, and a cell that spans down to the last row closes the table. Bare words beside a list in
 *     a cell are pointed out to the stylesheet, which cannot see them (markWords).
 *   - A row with nothing in it is no row (settleEmptyRows): at a table's end it is left out, between
 *     two groups it is the space that parts them. The cells of a table to be filled in by hand are
 *     empty on purpose (toFillIn): it is marked, takes the sheet's width (fit/columns.js) and keeps
 *     rows a pen can write in (the stylesheet). So are those of a board (isBoard), which keeps its ranks.
 *   - A box that scrolls sideways has nothing to scroll with on paper: it is opened, made a little
 *     smaller where that is enough, and otherwise its content wraps. Listings, tables, formulas
 *     and drawings have fitting of their own and are left to it.
 * What still sticks out while the sheets are measured is the measure's (bringIn).
 *
 * ORDER  After fit/lists.js and fit/pictures.js (a picture's marks change the width of the table
 *   that holds it) and before fit/maths.js, as in the prototype.
 *
 * TYPE SIZE AND DENSITY  Every width is measured on the page as it is set, with the density's own
 *   cell padding, so the fit follows the density. The limits are in em of the table's own type,
 *   and the column is as wide in Compact as in Regular (only the top and foot margins change).
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc-forms.js:790-838   heading rows, spanning cells, the fit of a wide table
 *   print-poc.js:519-530          guardBoxes, its second half: boxes that scroll sideways
 *
 * HOW TO CHANGE IT
 *   The limits are the constants below. What makes a table one to be filled in: toFillIn(); a board:
 *   isBoard(); what an empty cell is: filled() in measure/rows.js. Every decision is logged as the step
 *   `fit:tables`. A site switches this rule off with `forms: { tables: false }`.
 */

import { filled } from '../measure/rows.js';
import { isOurs } from '../page.js';

/** A table narrower than this many em of its own type never needs fitting. */
const TABLE_EM = 40;
/** A table wider than this many em does not fit even at the smallest type... */
const TABLE_TIGHT_EM = 70;
/** ...so a cell with an unbroken run longer than this many characters may break inside it. */
const LONG_RUN = 16;
/**
 * The two type sizes a fitted table is measured at, in px. Its narrowest width is not a plain
 * multiple of its type size (borders and the px padding of inline code do not shrink with it):
 * what grows with the type goes to --pe-table-em and what does not to --pe-table-fixed.
 */
const PROBE_PX = Object.freeze({ high: 12, low: 8 });
/** Slack on the growth per em, in em, and on the part that does not grow, in px. */
const EM_SLACK = 0.25;
const FIXED_SLACK = 1;
const PX_PER_PT = 96 / 72;

/**
 * The narrower paper's column (A4's) is reckoned as the prototype does: Letter's width less its side
 * margins (the stylesheet's --pe-margin-side, in inches; the same in both densities), less 3.5%.
 */
const LETTER_IN = 8.5;
const SIDE = Object.freeze({ property: '--pe-margin-side', fallback: 0.8 });
const NARROWER = 0.965;
/** An opened box is made smaller down to this share of its width; below it, its content wraps. */
const FIT_LEAST = 0.62;
/** The least room an opened box is given, in px. */
const ROOM_LEAST = 120;
/** A box scrolls when what it holds is wider by more than this, in px. */
const SCROLL_SLACK = 2;
/** A box narrower than this, in px, is not looked at. */
const BOX_LEAST = 40;

/** The width a block's content has, in px. */
export function roomOf(ctx, block) {
	const style = ctx.win.getComputedStyle(block);
	return block.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
}

/** True for what its author keeps on one line: a cell, or a part of one (white-space: nowrap, from a class, a style, or what is around it). */
export const isKept = (ctx, element) => /(?:^pre|nowrap)$/.test(ctx.win.getComputedStyle(element).whiteSpace || '');

/** Rounded to `places` decimals, for the log. */
function round(value, places) {
	const scale = 10 ** places;
	return Math.round(value * scale) / scale;
}

/**
 * The narrowest width of each of these tables in px with every word whole, at its own type size or at
 * `px`: read with all of them set to min-content for one reading, then given back. All in one go:
 * the page is laid out for each reading that follows a change, and one table after the other a page
 * of 242 (/docs/references/postgresql) took 110ms of every enter for it.
 */
function narrowest(ctx, tables, px) {
	const back = ctx.ledger.mark();
	try {
		for (const table of tables) {
			ctx.ledger.style(table, 'width', 'min-content', 'important');
			if (px) ctx.ledger.style(table, 'font-size', `${px}px`, 'important');
		}
		return tables.map((table) => table.getBoundingClientRect().width);
	} finally {
		ctx.ledger.rollback(back);
	}
}

/** A cell of a board holds no more signs than this (a piece, or a piece and a number). */
const SIGNS_MOST = 2;

/** A cell that spans rows down to the table's last row closes the table: it takes the closing rule. */
function markClosingCells(ctx, table) {
	for (const body of Array.from(table.tBodies)) {
		const rows = body.rows.length;
		for (const cell of body.querySelectorAll('td[rowspan], th[rowspan]')) {
			const row = cell.parentElement;
			if (row.parentElement === body && row.sectionRowIndex + (cell.rowSpan || 1) >= rows && row.sectionRowIndex < rows - 1) {
				ctx.ledger.attr(cell, 'data-pe-last', '');
			}
		}
	}
}

/** What stands as a block in a cell: a paragraph, a list, a listing. */
const blocksInCells = ({ docusaurus }) => ['p', 'ul', 'ol', 'pre', docusaurus.codeBlock].flatMap((block) => [`td > ${block}`, `th > ${block}`]).join(', ');

/**
 * The pieces of code in a table that are blocks of their own (a command on three lines, set so by its author): their lines
 * need a leading, which a piece of code in a line must not have (the stylesheet).
 */
const codeBlocks = (ctx, table) => Array.from(table.querySelectorAll(':not(pre) > code')).filter((code) => ctx.win.getComputedStyle(code).display !== 'inline');

/** True where bare words stand on one side of a block (`way`: previousSibling, nextSibling) that no element stands on. */
function hasWords(block, way) {
	for (let node = block[way]; node; node = node[way]) if (node.nodeType === 3 && node.nodeValue.trim()) return true;
	return false;
}

/**
 * Marks the first or the last block of a cell where bare words stand over or under it. What is first or last in a cell
 * has no space there (the stylesheet), and :first-child and :last-child see elements only: a line of words after a list
 * stood directly under its last item.
 */
function markWords(ctx, table) {
	for (const block of table.querySelectorAll(blocksInCells(ctx.sel))) {
		const sides = [
			!block.previousElementSibling && hasWords(block, 'previousSibling') && 'over',
			!block.nextElementSibling && hasWords(block, 'nextSibling') && 'under',
		].filter(Boolean);
		if (sides.length) ctx.ledger.attr(block, 'data-pe-words', sides.join(' '));
	}
}

/**
 * The cells that are swatches: nothing in them but a colour their author gave them. A cell's own colour is not printed
 * under words (the stylesheet), but there it is all the cell says. None where words of the table stand on such colours too:
 * printed on some of the cells only they would say something else (the squares of a chess board without its pieces).
 */
function swatches(table) {
	const coloured = Array.from(table.querySelectorAll("td[style*='background'], td[bgcolor]"));
	return coloured.some((cell) => cell.textContent.trim()) ? [] : coloured;
}

/** True for a row with nothing but heading cells: in a table written in JSX, without a <thead>, that is the heading row. */
const isHeading = (row) => row.cells.length > 0 && Array.from(row.cells).every((cell) => cell.localName === 'th');

/**
 * True for a board (a game's, a puzzle's): a sign or two in a cell and no words, not even over its columns, and a row with
 * nothing in it that is a rank of it, for where a sign stands is what the board says. Told by any of these: it has as many
 * ranks as files, three or more; a sign stands behind an empty cell; two empty ranks lie together, and signs in more than
 * the first column. A grid of signs that only runs short at its end is none. (`empty`: which rows have nothing in them.)
 */
function isBoard(ctx, head, rows, empty) {
	if (!empty.includes(true) || !empty.includes(false)) return false;
	const cells = [head, ...rows].flatMap((row) => (row ? Array.from(row.cells) : []));
	if (cells.some((cell) => Array.from(cell.textContent.trim()).length > SIGNS_MOST)) return false;
	if (rows.length > 2 && rows.every((row) => row.cells.length === rows.length)) return true;
	const held = rows.map((row) => Array.from(row.cells, (cell) => filled(ctx, cell)));
	if (held.some((row) => row.includes(false) && row.lastIndexOf(true) > row.indexOf(false))) return true;
	return empty.some((yes, i) => yes && empty[i + 1]) && held.some((row) => row.lastIndexOf(true) > 0);
}

/**
 * The columns of a table that a pen is to fill in, by number; null for a table that is not made for one. Told by what it
 * holds: under a heading row, each row has at the most one cell with anything in it (its label), and at least one column
 * with a heading has nothing in any row (a matrix: a question for each row, a project over each column; a list of points
 * with a column for the score). A list that still lacks something is none: its rows say more than their name. An empty list
 * for all columns: a table that ends with two empty rows or more has them to be written on, whatever is over them. (One is
 * what an editor leaves behind, as on three pages of the public site; and two between rows that hold something part two
 * groups.) On the five sites these are ten tables on four pages (four of them on /docs/noteworthy-books/bctci/highlights);
 * the only other column of the 711 with nothing in it stands over one empty row.
 */
function toFillIn(ctx, head, rows, empty) {
	if (empty.length > 1 && empty.slice(-2).every(Boolean)) return [];
	if (!head || empty.every(Boolean)) return null;
	// (a heading may stand over several columns)
	const named = Array.from(head.cells).flatMap((cell) => Array.from({ length: cell.colSpan || 1 }, () => filled(ctx, cell)));
	let blank = named.flatMap((yes, i) => (yes ? [i] : []));
	for (const row of rows) {
		const held = Array.from(row.cells).flatMap((cell, i) => (filled(ctx, cell) ? [i] : []));
		if (held.length > 1 || row.cells.length !== named.length) return null;
		blank = blank.filter((i) => !held.includes(i));
	}
	return blank.length ? blank : null;
}

/**
 * What a table's empty cells say of it, read only: { nohead, head, rows, empty, board, form }. nohead: its heading row
 * has nothing in it (a grid of symbols written as a Markdown table) and is no heading row. The rest is missing where no
 * row can be spared: under a foot, and where a cell runs on into the rows under it and counts them.
 */
function readEmpty(ctx, table) {
	const nohead = Boolean(table.tHead) && !Array.from(table.tHead.querySelectorAll('th, td')).some((cell) => filled(ctx, cell));
	if (table.tFoot || table.querySelector('[rowspan]')) return { nohead };
	const rows = Array.from(table.rows).filter((row) => row.parentElement !== table.tHead);
	const headed = table.tHead && !nohead ? table.tHead.rows : [];
	const head = headed[headed.length - 1] || (rows.length && !table.tHead && isHeading(rows[0]) ? rows.shift() : null);
	const empty = rows.map((row) => !row.textContent.trim() && !Array.from(row.cells).some((cell) => filled(ctx, cell)));
	const board = isBoard(ctx, head, rows, empty);
	return { nohead, head, rows, empty, board, form: board ? null : toFillIn(ctx, head, rows, empty) };
}

/**
 * The rows of a table with nothing in any cell. Printed as rows they were bands of 11px between two rules: under the
 * last row of a list (/docs/noteworthy-books/bctci/catalog) that is a doubled rule, and under a head that has no other
 * row yet (.../triggers) three rules on a heap, as of a table that failed to print. So at a table's two ends they are left
 * out, and the row that is then the last one closes it; the head, where it is all there is. Between two groups the space
 * stays, without a rule of its own. A table to be filled in is marked, and keeps all its rows; so does a board, each as
 * high as the others. One with nothing in it at all is left out, but for its caption.
 */
function settleEmptyRows(ctx, table, { head, rows, empty, board, form }, entry) {
	if (!rows) return;
	const { ledger } = ctx;
	if (form) {
		ledger.attr(table, 'data-pe-form', form.join(' '));
		entry.form = form;
		return;
	}
	if (board) {
		const ranks = rows.filter((_, i) => empty[i]);
		for (const row of ranks) ledger.attr(row, 'data-pe-rank', '');
		entry.empty = { ranks: ranks.length };
		return;
	}
	const first = empty.indexOf(false);
	const last = empty.lastIndexOf(false);
	const closing = rows[last] || head;
	const ends = rows.filter((_, i) => empty[i] && (i < first || i > last));
	const gaps = rows.filter((_, i) => empty[i] && i > first && i < last);
	if (closing && (ends.length || !rows.length)) ledger.attr(closing, 'data-pe-last', '');
	const caption = Array.from(table.children).find((child) => child.localName === 'caption');
	if (!closing && caption && filled(ctx, caption)) ledger.attr(table, 'data-pe-titled', '');
	else if (!closing) ledger.attr(table, 'data-pe-hide', '');
	if (first > 0 && !head) ledger.attr(rows[first], 'data-pe-first', '');
	for (const row of ends) ledger.attr(row, 'data-pe-hide', '');
	for (const row of gaps) ledger.attr(row, 'data-pe-gap', '');
	if (ends.length || gaps.length) entry.empty = { out: ends.length, gaps: gaps.length };
}

/**
 * A table too wide to fit as it is: its type will shrink, and where even the floor is not enough,
 * cells with a long unbroken run may break. Measured as it will print (the fitted table's cell
 * padding is in em) and at two sizes. (Measured before the padding changed, a six-column table
 * came out 2.7px wider than the sheet, and Chrome shrank every sheet of that page by 0.5%.)
 */
function fitTable(ctx, table, em, entry) {
	const { ledger } = ctx;
	if (em > TABLE_TIGHT_EM) {
		entry.breaks = 0;
		for (const cell of table.querySelectorAll('td, th')) {
			const longest = cell.textContent.split(/\s+/).reduce((most, word) => Math.max(most, word.length), 0);
			if (longest <= LONG_RUN) continue;
			ledger.attr(cell, 'data-pe-break', '');
			entry.breaks += 1;
		}
	}
	// The container the type is fitted to is the table's parent, when that is a plain block.
	const parent = table.parentElement;
	const shape = ctx.win.getComputedStyle(parent).display;
	if (shape === 'block' || shape === 'list-item') ledger.attr(parent, 'data-pe-box', '');
	ledger.attr(table, 'data-pe-fit', '');
	const [high] = narrowest(ctx, [table], PROBE_PX.high);
	const [low] = narrowest(ctx, [table], PROBE_PX.low);
	const perEm = Math.max(0.01, (high - low) / (PROBE_PX.high - PROBE_PX.low));
	const fixed = Math.max(0, high - perEm * PROBE_PX.high);
	ledger.style(table, '--pe-table-em', (perEm + EM_SLACK).toFixed(2));
	ledger.style(table, '--pe-table-fixed', `${Math.ceil(fixed + FIXED_SLACK)}px`);
	entry.pt = round(parseFloat(ctx.win.getComputedStyle(table).fontSize) / PX_PER_PT, 1);
}

/**
 * Every table of the text that is not inside another one and is shown: marked, then measured, then fitted. Cells that are
 * kept on one line stay on it where the table still has room for that. One that would run out of its column for them wraps
 * as any other (a table of prose under such a class was 1321px wide, twice the sheet): its type is not made smaller for it.
 */
function fitTables(ctx) {
	const tables = Array.from(ctx.text.querySelectorAll('table')).filter((table) => (
		!isOurs(table) && !table.parentElement.closest('table') && table.getClientRects().length > 0
	));
	const rooms = tables.map((table) => roomOf(ctx, table.parentElement));
	// (Each step for all of them before the next: the page may be asked for the box of what a cell holds, and after a mark it
	// would be laid out again for each.)
	const code = tables.flatMap((table) => codeBlocks(ctx, table));
	for (const cell of tables.flatMap(swatches)) ctx.ledger.attr(cell, 'data-pe-swatch', '');
	for (const block of code) ctx.ledger.attr(block, 'data-pe-block', '');
	const told = tables.map((table) => readEmpty(ctx, table));
	const done = tables.map((table, k) => {
		const entry = { el: ctx.log.el(table) };
		if (told[k].nohead) {
			ctx.ledger.attr(table, 'data-pe-nohead', '');
			entry.nohead = true;
		}
		markClosingCells(ctx, table);
		markWords(ctx, table);
		settleEmptyRows(ctx, table, told[k], entry);
		return entry;
	});
	const sizes = tables.map((table) => parseFloat(ctx.win.getComputedStyle(table).fontSize) || 12);
	narrowest(ctx, tables).forEach((least, k) => {
		const table = tables[k];
		let width = least;
		if (width > rooms[k] && Array.from(table.querySelectorAll('td, th')).some((cell) => isKept(ctx, cell))) {
			ctx.ledger.attr(table, 'data-pe-rewrap', '');
			done[k].rewrap = true;
			[width] = narrowest(ctx, [table]);
		}
		const em = width / sizes[k];
		done[k].em = round(em, 2);
		if (em < TABLE_EM) return;
		done[k].fit = true;
		fitTable(ctx, table, em, done[k]);
	});
	return done;
}

/** What has fitting of its own, or is not printed: a box inside one is not opened here. */
function fittedElsewhere(sel) {
	const { docusaurus, katex, mui, pdfViewer, shared } = sel;
	return [
		'table', 'pre', 'code', 'svg', katex.inline, katex.display, docusaurus.codeBlock, docusaurus.tabList,
		'[data-pe-hide]', '[data-pe-skip]', mui.dataGridPart, pdfViewer.viewer, shared.editor,
	].join(', ');
}

/**
 * Every element under `root` in the page's order, without those `shut` says yes to and without anything
 * inside them.
 */
function* notInside(root, shut) {
	let node = root.firstElementChild;
	while (node) {
		const closed = shut(node);
		if (!closed) yield node;
		let next = closed ? null : node.firstElementChild;
		for (let at = node; !next && at && at !== root; at = at.parentElement) next = at.nextElementSibling;
		node = next;
	}
}

/**
 * Boxes that scroll sideways: opened, and made smaller by --pe-fit when a little is enough (the
 * stylesheet zooms them), else their content made to wrap. The test is against the narrower
 * paper's column, whatever the paper.
 *
 * What has fitting of its own is not looked into (fittedElsewhere): a table, a listing, a formula, a
 * drawing. Nothing inside one is ever opened here, and on a page of formulas they hold nine elements in
 * ten: asked for its width one by one, every element of such a page took a tenth of a second.
 */
function unscroll(ctx) {
	const done = [];
	const skip = fittedElsewhere(ctx.sel);
	if (ctx.text.closest(skip)) return done;
	const column = ctx.text.clientWidth;
	const side = parseFloat(ctx.win.getComputedStyle(ctx.doc.documentElement).getPropertyValue(SIDE.property)) || SIDE.fallback;
	const narrower = (LETTER_IN - 2 * side) * 96 * NARROWER;
	for (const box of notInside(ctx.text, (node) => node.matches(skip))) {
		if (box.scrollWidth <= box.clientWidth + SCROLL_SLACK || box.clientWidth < BOX_LEAST) continue;
		if (isOurs(box)) continue;
		const flow = ctx.win.getComputedStyle(box).overflowX;
		if (flow !== 'auto' && flow !== 'scroll') continue;
		const room = Math.max(ROOM_LEAST, narrower - (column - box.clientWidth));
		const fit = room / box.scrollWidth;
		const way = fit >= FIT_LEAST ? 'fit' : 'wrap';
		ctx.ledger.attr(box, 'data-pe-unscroll', way);
		if (way === 'fit' && fit < 1) ctx.ledger.style(box, '--pe-fit', fit.toFixed(3));
		done.push({ el: ctx.log.el(box), unscroll: way, fit: round(fit, 3) });
	}
	return done;
}

export default {
	id: 'tables',
	order: 40,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const tables = fitTables(ctx);
		const boxes = unscroll(ctx);
		ctx.log.step('fit:tables', ctx.win.performance.now() - started, { tables, boxes });
	},
};
