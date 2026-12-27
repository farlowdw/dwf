/**
 * forms/grid.js: the paper form of a data grid (anything that says role="grid"; in practice MUI's
 * DataGrid). The rows the page holds are printed as a plain table, which the table rules then set;
 * columns empty in every row are left out, and a column the grid aligns right stays right. A line
 * under the table says how many of the rows are printed when the grid has more, and the card says
 * that sorting, filtering and the rest stay online, with a QR code. The shape every paper form has
 * is written out in forms/frame.js.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:671-695   the table, the line for the rows left out, and the card
 *   The table it makes is then set by fit/tables.js. Word keys: cardGrid, cardGridUse,
 *   cardGridRows.
 *
 * HOW TO CHANGE IT
 *   How a grid's parts are found: mui in selectors.js. The look: .pe-grid in the stylesheet
 *   (_paper-forms.scss; the line about the rows: _tables.scss). Beside that line the card's QR code may
 *   stand (NOTED_GRID_PLACE in frame.js): the two are one box, .pe-grid-foot, and whatever else is put
 *   into it keeps clear of the code. To change when this form runs among the forms: `order`. A site
 *   switches it off with `forms: { grid: false }`.
 */

import { isOurs } from '../page.js';
import { GRID_PLACE, NOTED_GRID_PLACE, anchorUrl, boxOf, codeFact, make, online, standIn } from './frame.js';

/** The grid's headers, its rows of cells (rows without cells left out) and how many rows it has in all. */
function partsOf(grid, ctx) {
	const { mui, hooks } = ctx.sel;
	const heads = Array.from(grid.querySelectorAll(mui.gridHeader));
	const lines = Array.from(grid.querySelectorAll(mui.gridRow));
	const rows = lines.map((line) => Array.from(line.querySelectorAll(mui.gridCell))).filter((cells) => cells.length > 0);
	const headerLines = lines.filter((line) => line.querySelector(mui.gridHeader)).length;
	return { heads, rows, total: Number(grid.getAttribute(hooks.mui.rowCountAttribute)) - headerLines };
}

/** True when the grid aligns a column to the right, by the first row's cell (or the header). */
function alignsRight(ctx, cell) {
	const style = ctx.win.getComputedStyle(cell);
	return style.textAlign === 'right' || style.textAlign === 'end' || style.justifyContent === 'flex-end';
}

/** The grid's rows as a plain table: only the columns that hold anything. */
function tableOf(ctx, heads, rows) {
	const { doc } = ctx;
	const keep = heads.map((head, i) => head.textContent.trim() !== '' || rows.some((cells) => cells[i] && cells[i].textContent.trim() !== ''));
	const right = heads.map((head, i) => alignsRight(ctx, rows[0][i] || head));
	const cellsOf = (list, tag) => list.map((cell, i) => {
		if (!keep[i]) return null;
		const out = make(doc, tag, null, [cell.textContent.trim()]);
		if (right[i]) out.setAttribute('style', 'text-align:right');
		return out;
	});
	const head = make(doc, 'thead', null, [make(doc, 'tr', null, cellsOf(heads, 'th'))]);
	const body = make(doc, 'tbody', null, rows.map((cells) => make(doc, 'tr', null, cellsOf(cells, 'td'))));
	return make(doc, 'table', null, [head, body]);
}

/** The box a grid is taken off paper with: the component it stands in, and the wrappers that hold nothing else. */
const boxAround = (grid, ctx) => boxOf(ctx, grid.closest(ctx.sel.mui.dataGrid) || grid);

export default {
	id: 'grid',
	order: 110,

	find(ctx) {
		return Array.from(ctx.text.querySelectorAll(ctx.sel.mui.grid)).filter((grid) => !isOurs(grid) && !grid.closest('table, [data-pe-hide]'));
	},

	apply(grid, ctx) {
		const { heads, rows, total } = partsOf(grid, ctx);
		if (heads.length === 0 || rows.length === 0) return;
		const box = boxAround(grid, ctx);
		// (a <div>: the rules for the text's own paragraphs outweigh the note's, and as a <p> it stood at the foot of
		// the table's last rule, with no space over it, in type larger than the rows')
		const more = total > rows.length ? make(ctx.doc, 'div', 'pe-grid-more', [ctx.t('cardGridRows', { shown: rows.length, total })]) : null;
		const line = online(ctx, { label: ctx.t('cardGrid'), key: 'cardGridUse', target: anchorUrl(ctx, box), icon: 'table', place: more ? NOTED_GRID_PLACE : GRID_PLACE });
		// (one box for the note and the card, and for the card alone: the stylesheet makes one piece of it, which no sheet's
		// edge cuts and which takes the table's last row along)
		const foot = make(ctx.doc, 'div', 'pe-grid-foot', more ? [more, line] : [line]);
		standIn(ctx, box, make(ctx.doc, 'figure', 'pe-grid', [tableOf(ctx, heads, rows), foot]));
	},

	facts(grid, ctx) {
		const { heads, rows, total } = partsOf(grid, ctx);
		if (heads.length === 0 || rows.length === 0) return { what: 'left as it is', why: 'no rows on the page' };
		return { what: 'table', rows: rows.length, total, ...codeFact(ctx, anchorUrl(ctx, boxAround(grid, ctx))) };
	},
};
