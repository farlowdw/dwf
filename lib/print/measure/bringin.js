/**
 * measure/bringin.js: nothing may be wider than the sheet. When anything sticks out past the
 * right edge, even by a margin nobody sees, Chrome lays the whole document out wider and prints
 * EVERY sheet smaller to fit (measured on a page of the reference site: one full-width picture
 * with a 20px side margin, and all 37 sheets came out 3% smaller). The measure (paginate.js)
 * calls bringIn() while the page is laid out as on paper and something is wider than the text
 * area; what this brings in stays, through the ledger. What still sticks out afterwards (a box
 * that is itself too wide) is reported by the measure as its `shrink`, not hidden.
 *
 * THE CONTRACT
 *   bringIn(ctx, { W, docWidth, edge }): edge is the sheet's right edge in the viewport's px.
 *   - a formula as wide as the column whose stacked parts are 2px wider than what holds them (by
 *     KaTeX's design) is given that much less room;
 *   - a table still wider than the sheet at its smallest type may break inside a word in every
 *     cell (data-pe-break): ugly in a cell or two, far better than every sheet shrunk;
 *   - a picture that sticks out gives up its side margins' worth of width; any other box whose
 *     margin alone sticks out has the margin trimmed.
 *   It logs what it did as the step 'bring-in'.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:1090-1141   bringIn
 *
 * HOW TO CHANGE IT
 *   How far past the edge counts: EDGE_SLACK; how far a formula's parts may stick out and still
 *   be given room: KATEX_MOST; how near the edge a box must reach to be looked at: NEAR_EDGE.
 */

import { isOurs } from '../page.js';

/** A box whose right edge is past the sheet's by more than this (px) sticks out. */
const EDGE_SLACK = 0.5;

/** A formula's stacked parts past the edge by more than KATEX_LEAST and up to KATEX_MOST px are given room. */
const KATEX_LEAST = 0.3;
const KATEX_MOST = 3;

/** Boxes ending more than this (px) before the edge are not looked at. */
const NEAR_EDGE = 80;

/** At most this many boxes that still stick out are named in the log. */
const NAMED_MOST = 20;

/** What a picture is: it gives up its side margins instead of having one trimmed. */
const PICTURE = 'img, svg, video, canvas, iframe, object, embed, picture';

/** The attribute that lets every cell of a table break inside a word (shared/css/print/_tables.scss). */
const BREAK_CELLS = 'data-pe-break';

/** Brings in what sticks out past the sheet's right edge (see the contract). */
export function bringIn(ctx, info) {
	const { ledger, text: md, win, sel } = ctx;
	if (!md) return;
	const set = (el, name, value) => ledger.style(el, name, value, 'important');
	const done = { formulas: 0, tables: 0, pictures: 0, margins: 0, over: [] };
	// KaTeX's stacked parts are 2px wider than what holds them, by design: in a formula as wide as the
	// column they are 2px past the sheet's edge. Such a formula is given 2px less room.
	for (const display of Array.from(md.querySelectorAll(sel.katex.display))) {
		let most = 0;
		for (const part of Array.from(display.querySelectorAll(sel.katex.stackOuter))) {
			const r = part.getBoundingClientRect();
			if (r.width) most = Math.max(most, r.right - info.edge);
		}
		if (most > KATEX_LEAST && most <= KATEX_MOST) {
			set(display, 'box-sizing', 'border-box');
			set(display, 'padding-right', `${Math.ceil(most)}px`);
			done.formulas += 1;
		}
	}
	// A table still wider than the sheet at its smallest type (the fitting has done what it can with
	// whole words): every cell may now break inside a word.
	const loosened = [];
	for (const table of Array.from(md.querySelectorAll('table'))) {
		if (isOurs(table) || table.parentElement.closest('table')) continue;
		const r = table.getBoundingClientRect();
		if (!r.width || r.right <= info.edge + EDGE_SLACK) continue;
		for (const cell of Array.from(table.querySelectorAll('th, td'))) {
			if (!cell.hasAttribute(BREAK_CELLS)) ledger.attr(cell, BREAK_CELLS, '');
		}
		loosened.push(table);
		done.tables += 1;
	}
	const over = [];
	const drawing = `svg, ${sel.katex.inline}`;
	for (const el of Array.from(md.querySelectorAll('*'))) {
		if (isOurs(el) || (el.closest(drawing) && !el.matches('svg'))) continue;
		if (loosened.some((table) => table.contains(el))) continue;
		const r = el.getBoundingClientRect();
		if (!r.width || r.right < info.edge - NEAR_EDGE) continue;
		const cs = win.getComputedStyle(el);
		const mr = Number.parseFloat(cs.marginRight) || 0;
		if (r.right + Math.max(0, mr) > info.edge + EDGE_SLACK) over.push({ el, r, mr, ml: Number.parseFloat(cs.marginLeft) || 0 });
	}
	for (const x of over) {
		// the innermost one is the cause
		if (over.some((y) => y !== x && x.el.contains(y.el))) continue;
		if (x.el.matches(PICTURE)) {
			set(x.el, 'max-width', `calc(100% - ${Math.ceil(Math.max(0, x.ml) + Math.max(0, x.mr))}px)`);
			set(x.el, 'height', 'auto');
			done.pictures += 1;
		} else if (x.r.right <= info.edge + EDGE_SLACK) {
			set(x.el, 'margin-right', `${Math.max(0, Math.floor(info.edge - x.r.right))}px`);
			done.margins += 1;
		} else if (done.over.length < NAMED_MOST) {
			done.over.push(ctx.log.el(x.el));
		}
	}
	ctx.log.step('bring-in', 0, { width: info.W, docWidth: info.docWidth, ...done });
}
