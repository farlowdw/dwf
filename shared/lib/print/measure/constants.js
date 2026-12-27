/**
 * measure/constants.js: the numbers of the sheet: the paper, its margins, and the text area
 * between them, in CSS px. The measure, the frame (--pe-area), the @page rule of
 * furniture/running.js and the preview all read them here, so none of them can disagree.
 * Pure; __tests__/measure.test.mjs holds the measured areas against what sheetBox() gives.
 *
 * THE CONTRACT
 *   readMargins(win, html)   the three margins in inches, from the stylesheet's tokens
 *                            --pe-margin-top, -side and -bottom on <html> (they change with the
 *                            density); the prototype's 0.95, 0.8 and 0.9 where a token is missing
 *   sheetBox(options, margins)   { w, h, top, side, bottom }: the text area (whole px) and the
 *                            margins (px) that give it, for the paper and pinning in `options`
 *   textArea(options, margins)   { w, h }: the width the page is laid out at on paper and the
 *                            height of one sheet's text. Without margins: the regular ones.
 *   keepWholeRatio(margins)  the text area's height over its width, as the prototype reckoned it
 *   NOTE_ROOM                the px the left margin gives to margin notes (data-pe-notes)
 *
 * HOW THE AREAS WERE MEASURED (do it again when the pinned Chrome changes)
 *   A page whose @page rule is `size: <paper>; margin: <sheetBox's margins>` (the pinned forms;
 *   unpinned, the same margins and no size) is printed with headless Chrome's page.pdf (paper
 *   Letter 8.5 x 11 in or A4 8.27 x 11.69 in, preferCSSPageSize true when pinned, 0.4 in
 *   margins of its own, which the @page rule overrides) and read back with `pdftotext -bbox`:
 *   - height: a block of height h - 10 px, then a 10 px line "MARK"; the largest h, found by
 *     halving in steps of 1/64 px, that keeps MARK on the first sheet is the area's height;
 *   - width: an inline block of width x - 10 px, then a 10 px inline block holding MARK, white
 *     space normal: the largest x that keeps MARK on the first line is the width the page is
 *     laid out at.
 *   Both must equal sheetBox()'s w and h, for each paper, pinned and not, in both densities.
 *   Measured 2026-12-15 on Chrome 156.0.8078.74 (the pinned one) and 159.0.8154.58: the same
 *   numbers on both, MEASURED below.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:160-178   SHEET, PAPER_PX, AREA_SLACK, sheetBox
 *   print-poc.js:179       NOTE_ROOM
 *   print-poc.js:926       the keep-whole limit's ratio (measure/breaks.js multiplies it)
 *   paginate.js:112-124    the text areas, now from sheetBox for the margins in force
 *
 * HOW TO CHANGE IT
 *   A new paper is one entry in PAPER_PX, the same value in options.js (`paper`) and its @page
 *   size in furniture/running.js. Change a number only with the measure above to back it.
 */

/**
 * The paper as Chrome lays it out, in CSS px: Letter exactly; A4 unpinned as the proofs print it
 * (8.27 x 11.69 in, which Chrome takes in whole points, 596 x 842 pt); A4 pinned as the @page
 * rule then names it (210 x 297 mm).
 */
export const PAPER_PX = Object.freeze({
	letter: Object.freeze({ w: 816, h: 1056 }),
	a4: Object.freeze({ w: (596 * 4) / 3, h: (842 * 4) / 3 }),
	a4Pinned: Object.freeze({ w: (210 / 25.4) * 96, h: (297 / 25.4) * 96 }),
});

/** The margins in inches where the stylesheet gives none: the prototype's (print-poc.js:160). */
export const MARGINS_IN = Object.freeze({ top: 0.95, side: 0.8, bottom: 0.9 });

/** The stylesheet's tokens for the margins, on <html> (shared/css/print/_tokens.scss). */
export const MARGIN_TOKENS = Object.freeze({ top: '--pe-margin-top', side: '--pe-margin-side', bottom: '--pe-margin-bottom' });

/**
 * The text area is a whole number of px, a hair under it: Chrome lays the page area out at the
 * next whole px but clips at its real edge, so a margin of exactly 0.8 in cut the last 0.6 px of
 * every right-hand rule; a hair over a whole px would be laid out a px wider.
 */
export const AREA_SLACK = 0.02;

/** Chrome's layout unit: a margin is rounded up to it, as Chrome would round it down. */
const LAYOUT_UNIT = 64;

/** The px the left margin gives to margin notes, on a page that has them (0.5 in). */
export const NOTE_ROOM = 48;

/** The sheet the prototype reckoned the keep-whole limit on, in inches: Letter, whatever the paper. */
const KEEP_SHEET_IN = Object.freeze({ w: 8.5, h: 11 });

/**
 * CSS px in one of each absolute unit (q: a quarter of a millimetre, which CSS writes Q); em and rem count as
 * 16 px, as the measure counts them. The names in small letters: a unit is read in either.
 */
const PX_PER = Object.freeze({ px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, pt: 4 / 3, pc: 16, em: 16, rem: 16 });

/**
 * A number as CSS writes one, and a length: the number and its unit. Each part takes characters that the part
 * after it does not, so a text that fits neither is found out in the time it takes to read it, however long it
 * is. (With white space asked for on both sides of a unit that may be missing, 32000 spaces before a letter took
 * 0.7 s, every way to share them out being tried.)
 */
const NUMBER = /[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?/;
const UNIT = Object.keys(PX_PER).join('|');
const LENGTH = new RegExp(`^(${NUMBER.source})\\s*(${UNIT})?$`, 'i');

/**
 * The pieces a product is written in, one after another, whatever white space stands between them: a bracket that
 * opens (a calc()'s, or a plain one inside it), a number with its unit, and any other character by itself: a
 * star, a bracket's end, and all that has no place in a product.
 */
const PIECES = new RegExp(`(?:calc)?\\(|(${NUMBER.source})\\s*(${UNIT})?|\\S`, 'gi');

/** How deep a product's brackets may go: the stylesheet's own and the one lastsheet.js puts around it are two. */
const BRACKETS_MOST = 4;

/** Margins read from the stylesheet are kept to this many decimals of an inch, so 0.95in stays 0.95. */
const INCH_DIGITS = 1e9;

/** The text areas measured in printed PDFs (see the header), by paper and density, in CSS px. */
export const MEASURED = Object.freeze({
	letter: Object.freeze({ regular: Object.freeze({ w: 663, h: 879 }), compact: Object.freeze({ w: 663, h: 908 }) }),
	a4: Object.freeze({ regular: Object.freeze({ w: 642, h: 946 }), compact: Object.freeze({ w: 642, h: 974 }) }),
	a4Pinned: Object.freeze({ regular: Object.freeze({ w: 641, h: 945 }), compact: Object.freeze({ w: 641, h: 974 }) }),
});

/** Which paper Chrome lays out for these options: 'letter', 'a4' or 'a4Pinned'. Letter is the same pinned or not. */
export function paperKey(options) {
	if (options.paper !== 'a4') return 'letter';
	return options.pin === 'on' ? 'a4Pinned' : 'a4';
}

/**
 * A CSS length as px, or null when it is not one: '0.95in' gives 91.2. Read as CSS writes one (capitals, a sign,
 * an exponent), and a little beyond it, as the sizes of pictures come here too, which HTML writes: a number
 * without a unit counts as px, white space may stand before the unit, and a point may stand after the last digit.
 */
export function lengthPx(text) {
	const match = LENGTH.exec(String(text || '').trim());
	if (!match) return null;
	const px = Number(match[1]) * PX_PER[(match[2] || 'px').toLowerCase()];
	return Number.isFinite(px) ? px : null;
}

/**
 * A token's value in px where it is one length, or one length times numbers: `calc(9pt * 0.97)` is what
 * measure/lastsheet.js makes of a token it draws smaller, and what a reader of that token is then handed (a
 * custom property comes as it was written, line breaks and all). However the product is written: a number may
 * stand before the length, there may be several, and brackets in brackets, BRACKETS_MOST deep. Numbers alone
 * count as px, as in lengthPx. null for anything else: a sum, a quotient, two lengths, a fifth bracket, a word.
 * (No number is better than a wrong one: who asks has the stylesheet's own size to fall back to.) The text is
 * read once, piece by piece, so that none takes long.
 */
export function productPx(text) {
	const given = String(text || '').trim();
	if (!/^calc\(/i.test(given)) return lengthPx(given);
	let open = 0; // the brackets that stand open
	let factor = false; // true right after a factor, where only a star or a bracket's end can stand; they can nowhere else
	let length = null; // the one length, px
	let times = 1; // the numbers
	for (const [piece, number, unit] of given.matchAll(PIECES)) {
		if (number) {
			if (factor || (unit && length !== null)) return null;
			if (unit) length = Number(number) * PX_PER[unit.toLowerCase()];
			else times *= Number(number);
			factor = true;
		} else if (piece.endsWith('(')) {
			open += 1;
			if (factor || open > BRACKETS_MOST) return null;
		} else {
			if (!factor || !open || (piece !== '*' && piece !== ')')) return null;
			if (piece === ')') open -= 1;
			else factor = false;
		}
	}
	const px = (length === null ? 1 : length) * times;
	return open === 0 && Number.isFinite(px) ? px : null;
}

/** The three margins in inches: the stylesheet's tokens on `html` where they are set, the defaults elsewhere. */
export function readMargins(win, html) {
	const style = html && win && win.getComputedStyle ? win.getComputedStyle(html) : null;
	const margins = {};
	for (const [side, token] of Object.entries(MARGIN_TOKENS)) {
		const px = style ? lengthPx(style.getPropertyValue(token)) : null;
		margins[side] = px > 0 ? Math.round((px / 96) * INCH_DIGITS) / INCH_DIGITS : MARGINS_IN[side];
	}
	return margins;
}

/** A length rounded up to Chrome's layout unit (1/64 px). */
function toUnit(px) {
	return Math.ceil(px * LAYOUT_UNIT) / LAYOUT_UNIT;
}

/**
 * The text area (whole px) and the margins that give it (px), for the paper in `options` and
 * margins in inches. Each margin is rounded up to Chrome's layout unit, which Chrome would round
 * down, widening the area: a margin of 76.343 px gave a page area of 642.016 px on A4, laid out
 * at 643 (measured).
 */
export function sheetBox(options, margins = MARGINS_IN) {
	const paper = PAPER_PX[paperKey(options)];
	const w = Math.ceil(paper.w - 2 * margins.side * 96);
	const h = Math.ceil(paper.h - (margins.top + margins.bottom) * 96);
	const top = toUnit(margins.top * 96);
	return { w, h, top, side: toUnit((paper.w - w + AREA_SLACK) / 2), bottom: toUnit(paper.h - top - h + AREA_SLACK) };
}

/** The text area for a set of options and margins in inches: { w, h } in CSS px. */
export function textArea(options, margins = MARGINS_IN) {
	const { w, h } = sheetBox(options, margins);
	return { w, h };
}

/**
 * The text area's height over its width, on the sheet the prototype reckoned it on (Letter, with
 * the margins in force): a box up to KEEP_WHOLE of this, as a share of the column's width, is short.
 */
export function keepWholeRatio(margins = MARGINS_IN) {
	return (KEEP_SHEET_IN.h - margins.top - margins.bottom) / (KEEP_SHEET_IN.w - 2 * margins.side);
}
