/**
 * fit/maths.js: formulas on paper. A display formula that could be too wide for the column is
 * measured in em of its own type, and the stylesheet sets its type to the column from that
 * (between a floor and its own size, by container query, so the same marks serve Letter and A4).
 * One that would need type smaller than WRAP_EM allows is broken into lines at its own breaks
 * instead, when it has more than one piece; a single piece too wide even at the floor goes below
 * it (tight). A formula whose ink starts left of its own box (\mathllap, a negative kern, a
 * subscript centred under a narrow sum) gets that overhang as a margin on its left, so a line
 * that opens with it does not lose the overhang to the edge of the printable area. Formulas in
 * table cells are the table's to fit. An opening bracket or quotation mark that touches a formula
 * is held to it, so that no line ends in one.
 *
 * ORDER  After fit/tables.js, as in the prototype: a table's type is set before a formula is read.
 *
 * TYPE SIZE AND DENSITY  Every width is measured in em of the formula's own type, which density
 *   does not change; the floor is the stylesheet's (--pe-math-min, the same in both densities).
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc-forms.js:731-782   display formulas, then overhangs; the limits at its top (WIDE_EM ...)
 *
 * THE LINE'S ENDS AT A FORMULA  A formula is drawn as boxes, and a browser breaks a line before and after a
 *   box whatever stands next to it. What follows a formula (a comma, a full stop, a closing bracket) is kept
 *   with it by the stylesheet alone, which sets the last box as text. What opens before one is kept here: the
 *   first box carries the line's height and may itself begin with a box (a fraction, a root), so the opening
 *   marks go into a span that does not break (.pe-nobr) instead, and only where a formula follows such a mark:
 *   on 29 pages 168 of 24,206 formulas follow a character at once, and 3 of those characters ended a line.
 *
 * HOW TO CHANGE IT
 *   The limits are the constants below; the sizes they lead to are the stylesheet's
 *   (css/print/_maths.scss). Every decision is logged as the step `fit:maths`. A site switches
 *   this rule off with `forms: { maths: false }`.
 */

import { isOurs } from '../page.js';

/** A display formula narrower than this many em of its own type always fits the column. */
const WIDE_EM = 20;
/** Wider than this, a formula of more than one piece is broken into lines... */
const WRAP_EM = 60;
/** ...and a piece wider than this goes below the floor (the stylesheet's tight size). */
const TIGHT_EM = 71;
/** Added to a measured width, in em, so that rounding never makes a formula wider than its room. */
const EM_SLACK = 0.3;
/** An overhang under this share of an em is a glyph's own side room (an accent, a dot): no margin. */
const HANG_LEAST = 0.25;
/** Added to an overhang, in em. */
const HANG_SLACK = 0.05;
/** The type size of a formula whose size cannot be read, in px. */
const SIZE_FALLBACK = 16;
/** A mark that opens what follows it: a bracket, a quotation mark (a straight one opens where a formula touches it). */
const OPENING = /[\p{Ps}\p{Pi}"'¿¡]/u;

/** The type size of an element in px. */
function sizeOf(ctx, element) {
	return parseFloat(ctx.win.getComputedStyle(element).fontSize) || SIZE_FALLBACK;
}

/** Rounded to `places` decimals, for the log. */
function round(value, places) {
	const scale = 10 ** places;
	return Math.round(value * scale) / scale;
}

/**
 * What the log keeps of one formula. Its name is made when the log is read and not here: a name counts the
 * elements before its own in their section, and naming the 244 display formulas of a page of 82 sheets took a
 * twentieth of an enter, for a report that few ask for.
 */
function entryOf(ctx, formula, facts) {
	return {
		get el() {
			return ctx.log.el(formula);
		},
		...facts,
	};
}

/**
 * One display formula as it stands, read only: its width in em (its lines' pieces from the leftmost to the
 * rightmost, and room for its equation tag on both sides), its widest piece in em and how many pieces it has;
 * null when it draws nothing.
 */
function readDisplay(ctx, display) {
	const { katex } = ctx.sel;
	const formula = display.querySelector(`:scope > ${katex.inline}`);
	const drawn = formula && formula.querySelector(katex.html);
	if (!drawn) return null;
	const size = sizeOf(ctx, formula);
	let left = Infinity;
	let right = -Infinity;
	let piece = 0;
	let pieces = 0;
	for (const base of drawn.querySelectorAll(`:scope > ${katex.base}`)) {
		const box = base.getBoundingClientRect();
		if (!box.width) continue;
		left = Math.min(left, box.left);
		right = Math.max(right, box.right);
		piece = Math.max(piece, box.width);
		pieces += 1;
	}
	if (right <= left) return null;
	const tag = drawn.querySelector(`:scope > ${katex.tag}`);
	const em = (right - left + (tag ? 2 * (tag.getBoundingClientRect().width + size) : 0)) / size;
	return { display, em, pieceEm: piece / size + EM_SLACK, pieces };
}

/** The marks of one display formula that was read: its entry for the log, and its marks when it could be too wide. */
function markDisplay(ctx, { display, em, pieceEm, pieces }) {
	const entry = entryOf(ctx, display, { em: round(em, 2) });
	if (em < WIDE_EM) return entry;
	const { ledger } = ctx;
	ledger.attr(display, 'data-pe-wide', '');
	ledger.style(display, '--pe-math-em', (em + EM_SLACK).toFixed(2));
	entry.wide = true;
	if (em > WRAP_EM && pieces > 1) {
		ledger.attr(display, 'data-pe-wrap', '');
		ledger.style(display, '--pe-math-piece-em', pieceEm.toFixed(2));
		entry.wrap = true;
		if (pieceEm > TIGHT_EM) {
			ledger.attr(display, 'data-pe-tight', '');
			entry.tight = true;
		}
	} else if (em > TIGHT_EM) {
		ledger.attr(display, 'data-pe-tight', '');
		ledger.style(display, '--pe-math-piece-em', (em + EM_SLACK).toFixed(2));
		entry.tight = true;
	}
	return entry;
}

/**
 * How far one formula's ink starts left of its own box, as the margin it would get (in em of its own type,
 * as text), read only; null when that is no more than HANG_LEAST em.
 */
function readHang(ctx, formula) {
	const box = formula.getBoundingClientRect();
	let ink = Infinity;
	for (const part of formula.querySelectorAll(`${ctx.sel.katex.html} *`)) {
		if (part.childElementCount || !/\S/.test(part.textContent)) continue;
		for (const line of part.getClientRects()) if (line.width) ink = Math.min(ink, line.left);
	}
	const size = sizeOf(ctx, formula);
	const hang = box.left - ink;
	if (!(hang > HANG_LEAST * size)) return null;
	return (hang / size + HANG_SLACK).toFixed(3);
}

/**
 * One formula whose ink starts left of its own box by more than HANG_LEAST em: the overhang
 * becomes a margin on its left, in em of its own type. Only on the left: nothing grows past the
 * column, so Chrome has no reason to shrink the sheets.
 */
function markHang(ctx, formula, value) {
	ctx.ledger.attr(formula, 'data-pe-hang', '');
	ctx.ledger.style(formula, '--pe-math-hang', value);
	return entryOf(ctx, formula, { hang: Number(value) });
}

/**
 * The opening marks right before a formula, read only: { formula, before, at }, with the text node they end
 * and the place of the first of them; null where there are none. They are left as they are in a heading, which
 * the contents list and the running title read without what the engine put into it, and in a table cell, whose
 * table was fitted to the sheet before (a mark that no longer parts makes a column wider).
 */
function readOpening(ctx, formula) {
	const before = formula.previousSibling;
	if (!before || before.nodeType !== 3) return null;
	const text = before.nodeValue;
	let at = text.length;
	while (at > 0 && OPENING.test(text[at - 1])) at -= 1;
	return at < text.length && !formula.closest(`${ctx.sel.html.headings}, td, th`) ? { formula, before, at } : null;
}

/** The opening marks that were read, put into a span that does not break and does not part from the formula. */
function holdOpening(ctx, { formula, before, at }) {
	const text = before.nodeValue;
	const held = ctx.doc.createElement('span');
	held.setAttribute('class', 'pe-nobr');
	held.appendChild(ctx.doc.createTextNode(text.slice(at)));
	ctx.ledger.text(before, text.slice(0, at));
	ctx.ledger.insert(held, formula.parentNode, formula);
}

/** The block of the text an element stands in (a child of the text root), or the element itself above none. */
function blockOf(ctx, element) {
	let block = element;
	while (block.parentElement && block.parentElement !== ctx.text) block = block.parentElement;
	return block;
}

/**
 * The overhangs, each formula judged with the margins of the formulas before it in place, as one formula
 * after the other would be, but with one layout for each round and not one for each margin.
 *
 * A margin moves what follows it in its own block of the text (a paragraph's lines break elsewhere, a table's
 * columns take other widths) and nothing in any other block, whose width is the column's. So the formulas are
 * taken block by block: a round reads, in every block still open, the formulas after the last one marked, and
 * marks the first of them that hangs; a block where none hangs is done. Most pages take two rounds.
 */
function hangAll(ctx, formulas) {
	const blocks = new Map();
	for (const formula of formulas) {
		const block = blockOf(ctx, formula);
		if (!blocks.has(block)) blocks.set(block, { formulas: [], from: 0 });
		blocks.get(block).formulas.push(formula);
	}
	const found = new Map(); // formula -> its entry for the log
	let open = Array.from(blocks.values());
	while (open.length > 0) {
		// (every read of the round comes before its first write)
		const firsts = [];
		for (const block of open) {
			let first = null;
			for (let at = block.from; at < block.formulas.length && !first; at += 1) {
				const formula = block.formulas[at];
				if (formula.getClientRects().length === 0) continue;
				const value = readHang(ctx, formula);
				if (value !== null) first = { block, at, formula, value };
			}
			if (first) firsts.push(first);
		}
		for (const { block, at, formula, value } of firsts) {
			found.set(formula, markHang(ctx, formula, value));
			block.from = at + 1;
		}
		open = firsts.map((first) => first.block).filter((block) => block.from < block.formulas.length);
	}
	// (the log lists them in the page's order, as it always did)
	return formulas.filter((formula) => found.has(formula)).map((formula) => found.get(formula));
}

export default {
	id: 'maths',
	order: 50,

	/**
	 * Reads first, then writes. A mark changes a formula's type size, and the next question about any box
	 * then has the browser lay the page out again: asked and marked one formula after the other, a page of
	 * 80 sheets of formulas was laid out 32 times in here. No formula's width depends on another's marks (a
	 * display formula does not wrap until it is marked, and its pieces are measured in em of its own type),
	 * so every display formula is read before the first is marked, and the opening marks are held with those
	 * marks; the overhangs are read after that, since a marked display formula's type is smaller and a held
	 * mark can move a formula to the next line (hangAll says how they keep their order).
	 */
	apply(ctx) {
		const started = ctx.win.performance.now();
		const { katex } = ctx.sel;
		const read = [];
		for (const display of ctx.text.querySelectorAll(katex.display)) {
			if (isOurs(display) || display.closest('td, th')) continue;
			const one = readDisplay(ctx, display);
			if (one) read.push(one);
		}
		const formulas = Array.from(ctx.text.querySelectorAll(katex.inline)).filter((formula) => !isOurs(formula));
		const openings = formulas.map((formula) => readOpening(ctx, formula)).filter(Boolean);
		const displays = read.map((one) => markDisplay(ctx, one));
		for (const opening of openings) holdOpening(ctx, opening);
		const hangs = hangAll(ctx, formulas);
		ctx.log.step('fit:maths', ctx.win.performance.now() - started, { displays, hangs, held: openings.length });
	},
};
