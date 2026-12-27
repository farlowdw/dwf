/**
 * measure/landscape.js: a landscape sheet of its own for a piece too wide for the portrait page.
 * Two ways in: the option `wide: 'landscape'` turns every piece that is too wide (TOO_WIDE) and
 * gains from it (GAIN_LEAST), and the option `turned` (a list of element names, page.js) holds the
 * single pieces the reader turned in the preview. Both are off by default, and off means nothing:
 * no mark, no measure, the page counted as it always was. (But for a page with a piece too wide that
 * the screen hides: one measure, no layout more, says whether it prints, for the options step.)
 *
 * THE CONTRACT
 *   turnWide(ctx, measureOnce)   settle.js calls it first in every settle, on the page as enter left
 *     it. It finds the pieces that can be turned, decides which are, wraps each one in a unit of its
 *     own through ctx.ledger, measures (measureOnce('landscape', read)) whether each piece prints and
 *     the room the unit leaves it, once more where the screen had it wrong which pieces print, or
 *     whether a block beside one does, and where what went along with a piece was given back for what it
 *     cost, and returns { turned: [names] }. It writes ctx.facts.landscape = { namedPages,
 *     pieces, wide, turned } for the options step. Where ctx.caps.namedPages is false it does
 *     nothing and the pieces are fitted to the portrait column as before.
 *   piecesOf(ctx)   the pieces of the last settle, in order: [{ name, kind, n, el, unit, turned,
 *     by, byOption, scale, unwrap }] (the preview offers them); handOf(ctx) the reader's list that
 *     settle used, the pieces of a section left out among them. toggled(list, piece, wide) is that list
 *     after the reader turns one piece over.
 *   turnedOf(ctx) / turnedAgain(ctx, kept, remembered)   what turnWide left (the pieces, the list, the
 *     facts), to keep with a settle's notes and to set again where the page of that settle is made again
 *     without turnWide (settle.js > settleAgain; the first settle put back by lastsheet.js): the preview's
 *     buttons and the options step then read the page that stands, not the settle before it. askedOf(ctx)
 *     is the list a settle would be given, the option's or the session's: part of what a settle is kept by.
 *   landscapeArea(options, margins)   a landscape sheet's text area { w, h } in px: the paper turned,
 *     with the margins of the portrait sheet (the named page keeps them; proven by print, 8 cases).
 *   landscapeFrame(ctx, area, W, gap)   measure/paginate.js's hook: null when the page holds no
 *     unit (the measure is then exactly what it was), else what the measure adds (THE LAYOUT).
 *   landColumns(root, api)   the columns of a measure that hold a landscape sheet (holes.js).
 *
 * A UNIT
 *   <div class="pe-land" data-pe-gen data-pe-land="table" data-pe-land-i="0" data-pe-land-by="reader">
 *     <div class="pe-land-body" data-pe-gen>[headings] [short text] piece [the diagram's twin]</div>
 *   </div>
 *   The stylesheet (css/print/_landscape.scss) puts the unit on the named page pe-land, whose @page
 *   rule furniture/running.js writes, with a break before and after it: it sits alone on its sheets.
 *   The body is a container (container-type: inline-size), so the type of a fitted table, listing
 *   or formula follows the landscape width (a container that starts on the portrait sheet before
 *   would keep the portrait width: proven by print). What stands right above a piece and belongs to it goes
 *   along: its heading, with at most one short paragraph between, the headings right above that heading, and
 *   the text that is held to the piece, a label or a line that announces it (leadOf, CARRY_MOST): left
 *   behind, they would end the sheet before alone. Few words between two units go along with the second,
 *   whatever they say, and what prints nothing goes with one of the two (blocksFor): left there, they would
 *   have a sheet to themselves. What goes along costs the piece neither a landscape sheet nor its size: where
 *   the layout shows that it would, it is given back to the page before the unit, but for a title, which never
 *   ends a sheet (fitRooms, costOf, backOf). What went back for a picture's size goes along again where a later
 *   layout of the settle leaves it a sheet to itself (alongAgain).
 *   Only a piece that stands by itself in the text (a child of the text root, or the only content of one)
 *   is offered: a piece inside a box (an admonition, a tab, a dropdown) would split that box in three on
 *   paper, and a piece inside another piece goes with that one. And only a piece that prints: one of a
 *   section left out, or a picture the page keeps off paper, would get a sheet with nothing on it. Whether one
 *   prints only a layout can say, where the print rules are in force: what the screen shows is the first
 *   guess, and the layout with the units in place has the last word (guess, fitRooms, correct). So it has on the
 *   blocks beside a piece: a box that is shut on paper got a blank sheet between two units (besideOf).
 *
 * THE LAYOUT (what the measure adds while a unit is on the page)
 *   The measure lays the page out as columns, one per sheet. A unit's body is laid out at the
 *   landscape width and height as columns of its own, and the gap between the page's columns grows
 *   so that the step from one column to the next is the landscape column's: each column of a unit
 *   stands exactly where a sheet's column stands, and every reading by column (the sheet of a
 *   heading, a table's repeated head, a hole) holds for it. The unit then keeps as many of the
 *   page's columns as its body has (an empty block after the body, ::after, as tall as the columns
 *   it keeps: a padding would not do, as Chrome does not break a box's padding across columns but
 *   lets it run over one, so a unit of three sheets kept two and the text after it began on its
 *   third: by count, A4), so what follows starts on the next sheet.
 *   The portrait probe leaves the units out (a landscape piece is not wider than its sheet); a
 *   second reading at the landscape width brings in what sticks out of a landscape sheet, and what
 *   still does is the measure's shrink, as Chrome shrinks every sheet for it.
 *
 * HOW TO CHANGE IT
 *   What can be turned: KINDS. What the option takes: TOO_WIDE and GAIN_LEAST; how a piece's printed
 *   size is reckoned: scaleOf() and its helpers, from the same tokens and marks the stylesheet's
 *   fitting reads. What prints: draws() for the first guess, prints() for the layout's word; of a block
 *   beside a piece, isNothing() and besideOf(). What goes along: leadOf() and CARRY_MOST; what of it goes
 *   back, and when: backOf() and costOf(), and alongAgain() for what does not stay there. The memory of turned
 *   pieces: MEMORY. The look on paper: css/print/_landscape.scss; the preview: preview/pager.js (frames) and
 *   Preview.jsx.
 */

import { findByName, isOurs, MADE, nameOf } from '../page.js';
import { lengthPx, PAPER_PX, paperKey, productPx, readMargins, sheetBox, textArea } from './constants.js';
import { isTitleList } from './keeps.js';
import { MARKS } from './marks.js';

/**
 * What can be turned, in the order the preview names them, each with why it is offered: a piece
 * that cannot wrap its width the way text does, so that a narrow column makes all of it smaller.
 */
export const KINDS = Object.freeze([
	// A table's columns stand side by side: the stylesheet shrinks its type to the column.
	Object.freeze({ kind: 'table', select: () => 'table' }),
	// A diagram is drawn at one shape: a narrow column shrinks the whole drawing, labels and all.
	Object.freeze({ kind: 'diagram', select: (sel) => sel.mermaid.container }),
	// A picture likewise, held to the column's width.
	Object.freeze({ kind: 'picture', select: () => 'img' }),
	// A listing's lines must not wrap: its type shrinks to the longest one, or its lines wrap.
	Object.freeze({ kind: 'code', select: (sel) => sel.docusaurus.codeBlock }),
	// A display formula cannot wrap at all: it shrinks, or breaks at its relations.
	Object.freeze({ kind: 'formula', select: (sel) => sel.katex.display }),
]);

/**
 * The option takes a piece printed under this share of its own size on the portrait column: under
 * it the piece is plainly smaller than the text around it; over it a whole sheet would buy little.
 */
export const TOO_WIDE = 0.9;

/** ...and only when the landscape sheet prints it at least this much larger: a sheet and a turn of the paper are its price. */
export const GAIN_LEAST = 1.15;

/**
 * A formula broken into lines on the portrait column goes back to one line on a landscape sheet when
 * that line is at least this share of its own size: the portrait rule (fit/maths.js, 60 em) keeps a
 * formula on one line down to 10.7 px of its 14.9 px on the narrower paper's column.
 */
export const FORMULA_LINE_LEAST = 0.71;

/** The share of a landscape sheet's height a picture is reckoned to have before the room is measured. */
const ROOM_GUESS = 0.85;

/**
 * The most characters of the text that is held to a piece and goes along with it, its headings aside: four lines on a
 * landscape sheet, which is what ROOM_GUESS leaves for it. (Of the 796 pieces of the lab's pages 418 have such text,
 * and five have more than this.)
 */
export const CARRY_MOST = 480;

/** ...and of a paragraph that is not held to the piece, which goes along with the heading over it. */
export const FREE_MOST = 240;

/** Px kept free under a picture on its landscape sheet, so that it does not touch the foot. */
const FOOT_ROOM = 16;

/** Px: the least room a picture has on its landscape sheet, an inch; it stands at that until its room is measured (fitRooms). */
const ROOM_LEAST = 96;

/** A box wider than its sheet by more than this (px) makes Chrome shrink every sheet (paginate.js: WIDE_SLACK). */
const WIDE_SLACK = 0.5;

/** The mark that lets every cell of a table break inside a word (bringin.js, _tables.scss). */
const BREAK_CELLS = 'data-pe-break';

/** A line of code at least this many rows tall has wrapped (fit/code.js). */
const WRAPPED_ROWS = 1.6;

/** The kinds that are held to a height on their landscape sheet (fitRooms). */
const IS_DRAWN = /^(picture|diagram)$/;

/** The class names of a unit and its body, and the unit's marks. */
export const UNIT = 'pe-land';
export const BODY = 'pe-land-body';
const KIND_MARK = 'data-pe-land';
const INDEX_MARK = 'data-pe-land-i';
const BY_MARK = 'data-pe-land-by';
/** On a listing or a formula that a landscape sheet sets on one line (the stylesheet unwraps it). */
export const FIT_MARK = 'data-pe-land-fit';
/** On a block in a unit that a layout has found to print nothing (besideOf): the stylesheet has it ask for no sheet there. */
const NONE_MARK = 'data-pe-land-none';
/** The custom property that holds the room a picture has on its landscape sheet. */
const ROOM_PROPERTY = '--pe-land-room';
/**
 * On each picture in a unit: its shape, width by height, and the widest its page lets it be where that is not the
 * column (shapeOf). The stylesheet holds its width to the room by them, as it holds its height. A picture with a width
 * of its own kept that width whatever its height was held to: a drawing of 1074 by 643 px, given 800 wide, printed
 * 799 by 435 under two headings and two lines (docs/noteworthy-books/bctci/highlights).
 */
const SHAPE_PROPERTY = '--pe-land-shape';
const WIDEST_PROPERTY = '--pe-land-widest';

/** Where the pieces of the last settle and the reader's list it used are kept (the page view's cache), of what the screen misled (guess), and what was said of the blocks beside a piece (besideOf). */
const PIECES = 'landscape:pieces';
const HAND = 'landscape:hand';
const MISLED = 'landscape:misled';
const BESIDE = 'landscape:beside';

/**
 * The reader's turned pieces, remembered for the session by page: in sessionStorage under `key`,
 * { [permalink]: [names] }, for at most `pages` pages of at most `names` names each (the oldest page
 * goes first, and the oldest name: a list grows at its end, toggled()). A name whose piece the page has
 * no more is dropped without a word (handList).
 */
const MEMORY = Object.freeze({ key: 'pe-turned', pages: 40, names: 60 });

/** A piece kept portrait against the option: its name after this mark in the list. */
const KEEP_MARK = '!';

/** What the diagram's twin is (forms/mermaid.js): it prints in place of the box, so it goes with it. */
const TWIN = '.pe-mermaid-twin';

/** What is not printed. */
const UNPRINTED = '[data-pe-hide], [data-pe-skip], [hidden]';

/** What the browser says again on every sheet a table or a listing runs onto: no row to cut it at (heads.js: a result set's head). */
const SAID_AGAIN = 'thead, tfoot, .pe-code-thead';

/** Px: two heights of a layout closer than this are the same one. */
const SAME = 0.05;

/** Px: a box no larger than this one way or the other, which cuts off what runs out of it, shows nothing of what it holds. */
const SHUT = 1;

/** The values of `overflow` by which a box cuts off what runs out of it, both ways. */
const CUTS = /^(hidden|clip|auto|scroll)( (hidden|clip|auto|scroll))?$/;

/** The share of a line of the portrait column that words fill, on the average, where they wrap. */
const LINE_FILLED = 0.95;

/** A heading, which may go along with the piece under it; one of the first level too (`# Part two`), but for the page's own title (ownTitle). */
const HEADING = /^h[1-6]$/;

/** A list, which may be a title (isTitle). */
const LIST = /^(ul|ol)$/;

/** What draws without a word: a picture of its own, a rule, what plays, or is pressed or filled in. */
const DRAWS = 'img, svg, canvas, video, audio, iframe, object, embed, input, button, select, textarea, meter, progress, hr';

/**
 * What the edition puts into a line and is words all the same: a place where the line may end (fit/line-ends.js), the
 * span that keeps a word with a hyphen, a piece of code, or a bracket and its formula on one line (fit/line-words.js,
 * fit/line-ends.js, fit/maths.js), the address printed after a link (forms/reference-list.js). Whoever puts another
 * such thing into running text names it here: or the line it stands in no longer goes along with its piece, and the
 * label of a picture has a sheet to itself before the landscape one (every label with a hyphen in its number did).
 * (The mark of a held word is fit/line-words.js's HELD, written out here: that file reads this one's neighbours, and a
 * name taken from it would be asked for before it is there. The test holds the two together.)
 */
const MADE_WORDS = 'wbr, [data-pe-nobr], .pe-nobr, .pe-url';

/**
 * What stands in a line and is no words: what draws without one, a table; and what the edition puts in, as the card for
 * a film, but for its own small pieces of a line of words (MADE_WORDS).
 */
const NO_WORDS = `${DRAWS}, table, [${MADE}]:not(${MADE_WORDS})`;

/** The values of a break that opens a new sheet, on the page (holes.js reads the same ones), and in a layout, where a sheet is a column. */
const ASKED = /^(page|always|left|right|recto|verso)$/;
const ASKED_LAID = /^(column|page|always|left|right|recto|verso)$/;

/** One pt in CSS px. */
const PT = 4 / 3;

/** Nothing gained: the piece prints at its own size either way. */
const WHOLE = Object.freeze({ portrait: 1, land: 1, unwrap: false });

// ---------------------------------------------------------------- sizes

/** The text area of a landscape sheet, in px: the paper turned, the portrait sheet's margins kept. */
export function landscapeArea(options, margins) {
	const paper = PAPER_PX[paperKey(options)];
	const box = sheetBox(options, margins);
	return { w: Math.ceil(paper.h - 2 * box.side), h: Math.ceil(paper.w - box.top - box.bottom) };
}

/** A formula's type as a share of the text's, where the stylesheet's own (--pe-math-size) cannot be read. */
const MATH_SIZE = 1.12;

/** A number held between two others. */
function clamp(least, value, most) {
	return Math.min(most, Math.max(least, value));
}

/**
 * A custom property of an element (the root's by default) in px, or `fallbackPt` where it cannot be read. A
 * token that lastsheet.js drew smaller comes as a product, `calc(9pt * 0.97)`, and is read as one: taken for
 * unreadable, the type was reckoned at 10pt whatever the text size, and a page settled with smaller spaces
 * turned a table the page before it had not.
 */
function tokenPx(ctx, name, fallbackPt, element) {
	try {
		const style = ctx.win.getComputedStyle(element || ctx.doc.documentElement);
		const px = productPx(String(style.getPropertyValue(name) || '').trim());
		if (px > 0) return px;
	} catch {
		// a page that cannot be read keeps the stylesheet's own value
	}
	return fallbackPt * PT;
}

/** A custom property of the root that is a bare number (a share, a factor), or `fallback` where it is not one. */
function tokenNumber(ctx, name, fallback) {
	try {
		const text = String(ctx.win.getComputedStyle(ctx.doc.documentElement).getPropertyValue(name) || '').trim();
		const value = /^[0-9]*\.?[0-9]+$/.test(text) ? Number(text) : NaN;
		if (value > 0) return value;
	} catch {
		// a page that cannot be read keeps the stylesheet's own value
	}
	return fallback;
}

/** A number held in an element's own custom property (the fitting writes them inline), or 0. */
function ownNumber(element, name) {
	const value = Number.parseFloat(element.style ? element.style.getPropertyValue(name) : '');
	return Number.isFinite(value) && value > 0 ? value : 0;
}

/** A fitted table's type on a column of each width, as a share of its own size (_tables.scss's clamp). */
function tableScale(ctx, table, widths) {
	const em = table.hasAttribute('data-pe-fit') ? ownNumber(table, '--pe-table-em') : 0;
	if (!em) return WHOLE;
	const fixed = lengthPx(table.style.getPropertyValue('--pe-table-fixed')) || 0;
	const own = 0.88 * tokenPx(ctx, '--pe-base', 10);
	const floor = tokenPx(ctx, '--pe-table-min', 6.4);
	const size = (w) => clamp(floor, (w - PT - fixed) / em, own);
	return { portrait: size(widths.portrait) / own, land: size(widths.land) / own, unwrap: false };
}

/** A listing's type likewise (_code.scss's clamp); a long one that wraps may fit on landscape unwrapped. */
function codeScale(ctx, block, widths) {
	const em = ctx.options.code === 'fit' ? ownNumber(block, '--pe-code-em') : 0;
	if (!em) return WHOLE;
	const own = tokenPx(ctx, '--pe-code-size', 8);
	const floor = tokenPx(ctx, '--pe-code-min', 6);
	const edge = tokenPx(ctx, '--pe-edge', 8, block);
	const line = (w) => (w - 10 * PT - edge) / em;
	const size = (w) => clamp(floor, line(w), own);
	if (!block.hasAttribute('data-pe-long')) return { portrait: size(widths.portrait) / own, land: size(widths.land) / own, unwrap: false };
	const wraps = tokenPx(ctx, '--pe-code-wrap', 7.2);
	const portrait = wraps / own;
	if (line(widths.land) >= wraps) return { portrait, land: Math.min(line(widths.land), own) / own, unwrap: true };
	return { portrait, land: portrait, unwrap: false };
}

/** A display formula's type likewise (_maths.scss's clamps); one broken into lines may go back to one. */
function formulaScale(ctx, display, widths) {
	const em = display.hasAttribute('data-pe-wide') ? ownNumber(display, '--pe-math-em') : 0;
	if (!em) return WHOLE;
	const own = tokenNumber(ctx, '--pe-math-size', MATH_SIZE) * tokenPx(ctx, '--pe-base', 10);
	const floor = tokenPx(ctx, '--pe-math-min', 6.6);
	const line = (w, wide) => (w - 2 * PT) / wide;
	const broken = display.hasAttribute('data-pe-wrap') || display.hasAttribute('data-pe-tight');
	if (!broken) return { portrait: clamp(floor, line(widths.portrait, em), own) / own, land: clamp(floor, line(widths.land, em), own) / own, unwrap: false };
	const piece = ownNumber(display, '--pe-math-piece-em') || em;
	const tight = display.hasAttribute('data-pe-tight');
	const pieceSize = (w) => (tight ? Math.min(line(w, piece), own) : clamp(floor, line(w, piece), own));
	const portrait = pieceSize(widths.portrait) / own;
	if (line(widths.land, em) >= FORMULA_LINE_LEAST * own) return { portrait, land: Math.min(line(widths.land, em), own) / own, unwrap: true };
	return { portrait, land: pieceSize(widths.land) / own, unwrap: false };
}

/** A drawing's own size in px, from Mermaid's inline max-width and its view box; null when unknown. */
function drawingSize(svg) {
	if (!svg) return null;
	const box = String(svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
	const boxW = box.length === 4 && box[2] > 0 ? box[2] : 0;
	const boxH = box.length === 4 && box[3] > 0 ? box[3] : 0;
	const w = lengthPx(svg.style ? svg.style.maxWidth : '') || boxW;
	if (!(w > 0) || !boxW || !boxH) return null;
	return { w, h: (boxH * w) / boxW };
}

/**
 * A picture's own size in px: the width its author gave it (its style or its width attribute: it prints at that
 * width where the column has room, whatever size it was made at; by print, a picture of 800 px given 550 printed
 * 550 wide on both sheets), else its size as loaded; null when unknown, or when the width is a share of the
 * column (the picture grows with the column, so it is never too wide for it).
 */
function pictureSize(img) {
	const given = (img.style && img.style.width) || img.getAttribute('width') || '';
	if (given.includes('%')) return null;
	const naturalW = img.naturalWidth || 0;
	const naturalH = img.naturalHeight || 0;
	const w = lengthPx(given) || naturalW;
	const givenH = lengthPx((img.style && img.style.height) || img.getAttribute('height') || '');
	const h = givenH || (naturalW > 0 && naturalH > 0 ? (w * naturalH) / naturalW : 0);
	return w > 0 && h > 0 ? { w, h } : null;
}

/**
 * What holds a picture in shape on its landscape sheet: { img, shape, widest }, or null where its size is not known.
 * `shape` is its file's: the stylesheet has a picture's height follow its width, whatever a height attribute says. One
 * whose author gave it both in a style has the shape they make. `widest` is what the page holds its width to by a rule
 * or a style of its own, null for the column (the stylesheet's rule would beat both).
 */
function shapeOf(ctx, img) {
	const styled = (side) => lengthPx(img.style ? img.style.getPropertyValue(side) : '');
	const [w, h] = [styled('width') || lengthPx(img.getAttribute('width')), styled('height')];
	const shape = w && h ? w / h : img.naturalWidth / img.naturalHeight;
	if (!(shape > 0 && shape < Infinity)) return null;
	let widest = '';
	try {
		widest = ctx.win.getComputedStyle(img).maxWidth || '';
	} catch {
		// a page that cannot be read holds it to the column, as the stylesheet does
	}
	return { img, shape: round(shape, 5), widest: /^(none|100%)?$/.test(widest) ? null : widest };
}

/** A picture or a drawing held to a column's width and to a height (the figure cap, or the landscape room). */
function figureScale(ctx, size, widths, heights) {
	if (!size) return WHOLE;
	return { portrait: Math.min(1, widths.portrait / size.w, heights.portrait / size.h), land: Math.min(1, widths.land / size.w, heights.land / size.h), unwrap: false };
}

/** How large a piece prints on the portrait column and on a landscape sheet, as shares of its own size. */
function scaleOf(ctx, piece, frame) {
	const { el, kind } = piece;
	const heights = { portrait: tokenPx(ctx, '--pe-figure-cap', 8.3 * 72), land: frame.land.h * ROOM_GUESS };
	if (kind === 'table') return tableScale(ctx, el, frame.widths);
	if (kind === 'code') return codeScale(ctx, el, frame.widths);
	if (kind === 'formula') return formulaScale(ctx, el, frame.widths);
	if (kind === 'picture') return figureScale(ctx, pictureSize(el), frame.widths, heights);
	return figureScale(ctx, drawingSize(piece.printed.querySelector('svg')), frame.widths, heights);
}

// ---------------------------------------------------------------- the pieces

/** The element children of a node, as a list. */
function childrenOf(node) {
	return Array.from(node.children || []);
}

/** The child of the text root that holds an element, or null when it is not inside the text root. */
function topOf(element, text) {
	let node = element;
	while (node && node.parentElement !== text) node = node.parentElement;
	return node || null;
}

/** The text of an element, outside the captions of a figure. */
function textOutside(element, inner) {
	let text = '';
	const walk = (node) => {
		for (const child of Array.from(node.childNodes)) {
			if (child === inner) continue;
			if (child.nodeType === 3) text += child.nodeValue;
			else if (child.nodeType === 1 && !/^(figcaption|caption|style|script)$/.test(child.localName)) walk(child);
		}
	};
	walk(element);
	return text.trim();
}

/**
 * True for an element that draws, as the page stands. A page hides things by styles of its own, which no mark of
 * the edition says: of two pictures made for the two colour modes one is never displayed, and one of no opacity is
 * not seen. The styles are asked, never a box: no layout stands where the pieces are looked for, and a box would have
 * the whole page laid out.
 */
function draws(element) {
	return typeof element.checkVisibility !== 'function' || element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
}

/** The elements of which the screen said the wrong thing, each with what it said (true: shown). Kept with the page view. */
function misledBy(ctx) {
	if (!ctx.cache.has(MISLED)) ctx.cache.set(MISLED, new WeakMap());
	return ctx.cache.get(MISLED);
}

/**
 * True for an element the page gives no box at all: a style leaves the element out, or one above it. Of a piece a layout
 * has spoken of, against what the screen shows, the layout's word is taken (guess): a picture that is kept off paper parted
 * its heading from the table under it.
 */
function hasNoBox(ctx, element) {
	const misled = misledBy(ctx).get(element);
	if (misled !== undefined && misled === draws(element)) return misled;
	if (typeof element.checkVisibility !== 'function' || element.checkVisibility()) return false;
	// (`display: contents` gives an element no box of its own, and what stands in it prints)
	return ctx.win.getComputedStyle(element).display !== 'contents';
}

/** What layouts have said of the blocks beside a piece, where it was not what the page's styles say (besideOf): whether each prints nothing. Kept with the page view. */
function saidOf(ctx) {
	if (!ctx.cache.has(BESIDE)) ctx.cache.set(BESIDE, new WeakMap());
	return ctx.cache.get(BESIDE);
}

/**
 * True for a block that prints nothing where it stands: it has no box (a section left out, a line break left out,
 * the picture made for the other colour mode), or it has one with nothing in it. That is what the text's keeps
 * marked so (keeps.js: an anchor, an empty paragraph, a page break written into the text), and the paragraph of a
 * picture that is left out, a block all the same. The page's styles say so, as the screen has them; where a layout has
 * said otherwise (besideOf), its word is taken.
 */
function isNothing(ctx, block) {
	if (block.hasAttribute(MARKS.empty)) return true;
	const said = saidOf(ctx).get(block);
	if (said !== undefined) return said;
	if (hasNoBox(ctx, block)) return true;
	return block.hasAttribute(MARKS.figure) && Array.from(block.querySelectorAll('*')).every((el) => Boolean(el.firstElementChild) || hasNoBox(ctx, el));
}

/**
 * True for a block that parts nothing where it stands above a piece that is turned: one that prints nothing, or an
 * author's rule (the landscape sheet parts there; as the last thing before one, a rule had no ink before either:
 * breaks.js > readEdges).
 */
function partsNothing(ctx, block) {
	return block.localName === 'hr' || isNothing(ctx, block);
}

/**
 * True where a block asks for a new sheet before itself (`side`: 'breakBefore') or after itself ('breakAfter'): by its own
 * style, or by that of the first or the last thing in it, which the browser takes for the block's own. The style is the
 * page's as it stands on screen, where a break of the edition's own shows too (a main heading, with each section on a new
 * sheet); a break the page asks for in a print rule alone shows itself only in a layout (`asked`: ASKED_LAID there).
 */
function asksFor(ctx, block, side, asked = ASKED) {
	if (typeof ctx.win.getComputedStyle !== 'function') return false;
	for (let el = block; el; el = side === 'breakBefore' ? el.firstElementChild : el.lastElementChild) {
		const style = ctx.win.getComputedStyle(el);
		if (/^(none|inline)/.test(style.display)) return false;
		if (asked.test(style[side])) return true;
	}
	return false;
}

/**
 * What stands right above an element, past what parts nothing: { above, parted }. `above` is a block, or null at the head
 * of the text; `parted`: the page asks for a new sheet between the two. A page break an author wrote right over the piece
 * itself (`piece`), as an empty block, parts nothing: it is the one the landscape sheet has anyway, goes into the unit
 * and asks for no other there (print/_landscape.scss). A heading over such a break had a whole sheet to itself.
 */
function blockAbove(ctx, element, { taken }, piece = false) {
	let parted = asksFor(ctx, element, 'breakBefore');
	let above = element.previousElementSibling;
	for (; above && !isOurs(above) && !taken.has(above) && partsNothing(ctx, above); above = above.previousElementSibling) {
		if (piece && above.hasAttribute(MARKS.empty)) continue;
		parted = parted || asksFor(ctx, above, 'breakAfter') || asksFor(ctx, above, 'breakBefore');
	}
	return { above, parted: parted || Boolean(above && asksFor(ctx, above, 'breakAfter')) };
}

/**
 * The page's own title where it stands in its text as a heading, null where a title header holds it: the first heading of
 * the first level on a page without such a header (furniture/title.js makes none then: that one is the title the page
 * shows).
 */
function ownTitle(ctx) {
	return ctx.header ? null : ctx.text.querySelector(ctx.sel.docusaurus.anyTitle);
}

/** True where a block, or none, stands at the head of the text: nothing over it but the page's title and what the engine puts in there. */
function isAtHead(ctx, block) {
	const title = ownTitle(ctx);
	let el = block;
	while (el && (isOurs(el) || el.localName === 'header' || el === title || partsNothing(ctx, el))) el = el.previousElementSibling;
	return !el;
}

/** True for a title that is no heading: a bold label, a run-in title, a title set as a list (keeps.js). It never ends a sheet. */
function isTitle(ctx, block) {
	return block.hasAttribute(MARKS.lead) || (LIST.test(block.localName) && isTitleList(ctx, block));
}

/**
 * True for a paragraph or a title that is all words: nothing in it draws but text (NO_WORDS). The signs a formula draws
 * are part of its text, and what prints nothing where it stands is not there. (A paragraph is taken for few words by its
 * characters: one that held a player or a canvas went along with a picture and left it a room of 139 px.)
 */
function isWords(ctx, block) {
	if (block.localName !== 'p' && !isTitle(ctx, block)) return false;
	const drawsNothing = (el) => Boolean(el.closest(UNPRINTED)) || hasNoBox(ctx, el);
	return Array.from(block.querySelectorAll(NO_WORDS)).every((el) => el.closest(ctx.sel.katex.inline) || drawsNothing(el));
}

/** The characters of a block that print. (A formula stands in the page twice, once for a screen reader: a line with two of them was taken for three.) */
function sizeOf(ctx, block) {
	const unseen = Array.from(block.querySelectorAll(ctx.sel.katex.mathml)).reduce((sum, el) => sum + el.textContent.length, 0);
	return block.textContent.trim().length - unseen;
}

/**
 * What goes along with a piece from before it, in order. Of the words right above it (at most CARRY_MOST characters,
 * and the headings among them) those that are held to it: a line that announces it, a label over the piece or over
 * that line (keeps.js), and the heading right above, with the headings and the labels that stand right above that one. A
 * short paragraph that is not held to the piece goes along with the heading over it. Left behind, the upper of two
 * headings stood alone on the sheet before; so did a line that found the sheet before full (three sheets of 22 on a
 * page of diagrams, each named by a line above it): it is held to its piece, but the break before the landscape
 * sheet is asked for, and parts them all the same.
 * Between two landscape sheets all the words that stand there go, held or not, up to the two limits together: they
 * would have a sheet to themselves. (Where they are more, what is not held stays, and is more than a line or two.)
 * Nothing goes along across a break the page asks for. The words over it have ended their sheet already, and in a unit
 * the break would open a sheet too: with each section on a new sheet the last line of a section stood alone on a sheet
 * turned sideways, between two landscape sheets. Those words have a sheet to themselves either way, and stay upright.
 * `others`: { tops, taken }, the blocks that are pieces, each with its piece, and the blocks of the units before this one.
 */
function leadOf(ctx, top, others) {
	const { tops, taken } = others;
	const own = ownTitle(ctx);
	const isHeading = (el) => Boolean(el) && el !== own && HEADING.test(el.localName);
	const isHeld = (el) => isTitle(ctx, el) || el.hasAttribute(MARKS.next);
	const canGo = (el) => Boolean(el) && !isOurs(el) && !taken.has(el) && !tops.has(el) && (isHeading(el) || isWords(ctx, el));
	const words = [];
	let size = 0;
	let { above: beyond, parted } = blockAbove(ctx, top, others, true);
	for (; !parted && canGo(beyond); { above: beyond, parted } = blockAbove(ctx, beyond, others)) {
		if (!isHeading(beyond)) size += sizeOf(ctx, beyond);
		if (size > CARRY_MOST + FREE_MOST) break;
		words.unshift(beyond);
	}
	if (beyond && taken.has(beyond)) return words;
	// (What stands over a break is on another sheet: no title over these words.)
	const over = parted ? null : beyond;
	let from = words.length;
	const [head, near] = words.slice(-2);
	if (near && isHeading(head) && !isHeading(near) && !isHeld(near) && sizeOf(ctx, near) <= FREE_MOST) from -= 1;
	for (let held = 0; from && !isHeading(words[from - 1]) && isHeld(words[from - 1]); from -= 1) {
		held += sizeOf(ctx, words[from - 1]);
		if (held > CARRY_MOST) break;
	}
	for (let headed = false; from && (isHeading(words[from - 1]) || (headed && isTitle(ctx, words[from - 1]))); from -= 1) headed = true;
	const leads = (el) => Boolean(el) && (isHeading(el) || isTitle(ctx, el));
	// (No line is taken from under a title that cannot go; and what opens the text stays under the page's own title,
	// which would have the first sheet to itself.)
	while (from < words.length && !isHeading(words[from]) && leads(words[from - 1] || over)) from += 1;
	if (!from && !parted && isAtHead(ctx, over)) while (from < words.length && !leads(words[from])) from += 1;
	return words.slice(from);
}

/** Takes apart the units that stand on the page, as those of a settle that was not rolled back, through the ledger. */
function unwrapLeft(ctx) {
	for (const unit of childrenOf(ctx.text).filter((el) => el.classList.contains(UNIT))) {
		const body = unit.firstElementChild;
		for (const child of body ? Array.from(body.childNodes) : []) ctx.ledger.move(child, unit.parentNode, unit);
		ctx.ledger.remove(unit);
	}
}

/**
 * The part of a piece that prints: the page's own element, or the twin that prints in its place (a diagram
 * under the tone the site is not shown in: the form hides the page's own, forms/mermaid.js). Asked each time
 * the pieces are told, since a tone is changed without the page being found out afresh.
 */
function printedOf(piece) {
	const twin = Array.isArray(piece.extra) && piece.extra.length ? piece.extra[0] : null;
	return twin && piece.el.hasAttribute('data-pe-hide') ? twin : piece.el;
}

/**
 * Whether a piece prints, as far as can be told without a layout. The page shows and hides things by styles of its own:
 * of two pictures made for the two colour modes one is never shown, and as wide as the other it got a landscape sheet
 * with nothing on it. What the screen shows is the first guess, and it can be wrong both ways: a print rule keeps off
 * paper what the screen shows, and shows on paper alone what the screen hides (such a picture was no piece at all: the
 * option passed over it, and the button of such a table did nothing). The layout has the last word (fitRooms), in every
 * settle that finds the page out. Where it spoke against the screen before, and the screen says the same as it did then,
 * the guess is the layout's word: the units are not made for the wrong pieces, and all made again, at every count.
 */
function guess(ctx, piece) {
	piece.shown = draws(piece.printed);
	return misledBy(ctx).get(piece.printed) === piece.shown ? !piece.shown : piece.shown;
}

/**
 * Takes the layout's word for whether a piece prints, against the guess, and keeps it for the next settle's guess where
 * the screen was wrong. Nothing has to end that memory: a guess is held against the layout each time it is made. It is
 * out of date once the piece shows on screen where it did not, or the other way round (another tone, a dropdown opened, a
 * section brought back), once the page has drawn its element anew, and once a layout finds that it no longer holds
 * (another tone or another option that a print rule goes by): that settle makes its units a second time, and the next
 * one knows.
 */
function correct(ctx, piece) {
	piece.prints = !piece.prints;
	if (piece.prints === piece.shown) misledBy(ctx).delete(piece.printed);
	else misledBy(ctx).set(piece.printed, piece.shown);
}

/**
 * Every piece of the text that can be turned, in reading order, with its name and its number among
 * the pieces of its kind; the decision of the option is made here (byOption), the reader's later.
 * `prints`: whether it prints, as far as can be told here (guess). `asked`: the names of the reader's list.
 */
function findPieces(ctx, frame, asked) {
	const { text, sel } = ctx;
	const selectors = KINDS.map((entry) => entry.select(sel));
	const anyPiece = selectors.join(', ');
	const counted = {};
	const found = [];
	for (const element of Array.from(text.querySelectorAll(anyPiece))) {
		const entry = KINDS.find((one, at) => element.matches(selectors[at]));
		if (!entry || isOurs(element)) continue;
		counted[entry.kind] = (counted[entry.kind] || 0) + 1;
		const piece = { kind: entry.kind, n: counted[entry.kind], el: element };
		// inside another piece
		const holder = element.parentElement ? element.parentElement.closest(anyPiece) : null;
		if (holder && text.contains(holder)) continue;
		// Nothing that does not print is a piece: it would get a landscape sheet with nothing on it. The question
		// is put to the part that prints, not to the page's own element. A diagram's box is marked hidden under
		// the tone its twin prints in, and a section that is left out carries its mark on the box and on the twin
		// alike: let in by its own mark alone, the box of a section left out was taken for one whose twin prints
		// (a page of one sheet came as four, two of them landscape and empty).
		const twin = entry.kind === 'diagram' && element.nextElementSibling && element.nextElementSibling.matches(TWIN) ? element.nextElementSibling : null;
		const notes = (twin || element).nextElementSibling;
		piece.extra = [twin, notes && notes.matches('.pe-asides') ? notes : null].filter(Boolean);
		piece.printed = printedOf(piece);
		if (piece.printed.closest(UNPRINTED)) continue;
		const top = topOf(element, text);
		if (!top || top.classList.contains(UNIT)) continue;
		if (top !== element && (top.querySelectorAll(anyPiece).length !== 1 || textOutside(top, element) !== '')) continue;
		piece.top = top;
		found.push(piece);
	}
	// (Named before anything moves: a heading that goes into a unit would change the names after it.)
	for (const piece of found) {
		piece.name = nameOf(piece.el, text);
		const scale = scaleOf(ctx, piece, frame);
		piece.scale = { portrait: round(scale.portrait, 3), land: round(scale.land, 3) };
		piece.unwrap = scale.unwrap;
		piece.byOption = scale.unwrap || (scale.portrait < TOO_WIDE && scale.land >= scale.portrait * GAIN_LEAST);
		piece.turned = false;
		piece.by = null;
		piece.unit = null;
		// (Only a piece that would be turned, or be counted among the wide ones, is asked: the pieces are looked for
		// at every count, and a page can have hundreds.)
		piece.prints = !(piece.byOption || asked.includes(piece.name)) || guess(ctx, piece);
	}
	return found;
}

/** Rounded to `places` decimals, for the log. */
function round(value, places) {
	const scale = 10 ** places;
	return Math.round(value * scale) / scale;
}

// ---------------------------------------------------------------- the reader's list and its memory

/** The memory as stored, or {} (storage refused, or nothing stored). */
function readMemory(win) {
	try {
		const stored = JSON.parse(win.sessionStorage.getItem(MEMORY.key) || '{}');
		return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
	} catch {
		return {};
	}
}

/**
 * Remembers a page's list, the newest of its names (an empty list forgets the page); a storage that refuses is let be.
 * (The names of a section left out stay in the list. With sixty of them there the first sixty were remembered, and the
 * piece the reader had just turned stood upright when the page was opened again.)
 */
function remember(win, page, list) {
	try {
		const memory = readMemory(win);
		delete memory[page];
		if (list.length) memory[page] = list.slice(-MEMORY.names);
		const pages = Object.keys(memory);
		for (const old of pages.slice(0, Math.max(0, pages.length - MEMORY.pages))) delete memory[old];
		win.sessionStorage.setItem(MEMORY.key, JSON.stringify(memory));
	} catch {
		// nothing is remembered where the browser keeps nothing
	}
}

/** The names of a list as strings, each once. */
function namesIn(list) {
	return Array.isArray(list) ? [...new Set(list.filter((item) => typeof item === 'string' && item !== ''))] : [];
}

/** The page's name in the memory, or '' for a page without one. */
function pageOf(ctx) {
	return ctx.page && ctx.page.permalink ? String(ctx.page.permalink) : '';
}

/**
 * The names a settle of this page is given: the option's list when it holds one, else the one remembered
 * for the page in this session. (settle.js keeps a settle by it: a page opened again without a list of its
 * own is the page with the session's pieces turned, not the page of its first opening.)
 */
export function askedOf(ctx) {
	if (Array.isArray(ctx.options && ctx.options.turned)) return namesIn(ctx.options.turned);
	const page = pageOf(ctx);
	return namesIn(page && ctx.win ? readMemory(ctx.win)[page] : null);
}

/** True for a name whose element stands in the text and is of a kind that can be turned, whether it is a piece now or not. */
function standsInText(ctx, name) {
	const element = findByName(name, ctx.text);
	return Boolean(element) && ctx.text.contains(element) && !isOurs(element) && KINDS.some((entry) => element.matches(entry.select(ctx.sel)));
}

/**
 * The reader's list for this settle: the option's when it holds one (and then remembered for the
 * page), else the one remembered for the page. A name whose element is gone from the page is dropped (noted
 * in the log). One whose element stands and is no piece now stays in the list and turns nothing: its section
 * is left out for a while, or it is the picture of the other colour mode. The preview's button starts from this
 * list: dropped here, such a piece was forgotten the moment another one was turned, and stood upright when its
 * section came back, though nobody had turned it back.
 */
function handList(ctx, pieces) {
	const page = pageOf(ctx);
	const given = Array.isArray(ctx.options.turned);
	const asked = askedOf(ctx);
	const names = new Set(pieces.map((piece) => piece.name));
	// (A piece's name is nameOf()'s, the inverse of page.js's findByName. What is left out keeps its place in the
	// count a name is made of, so the names of a page are the same whatever is left out of it. The page is only
	// asked for a name that finds no piece: each such question walks a section.)
	const kept = asked.filter((item) => {
		const name = item.startsWith(KEEP_MARK) ? item.slice(KEEP_MARK.length) : item;
		return names.has(name) || standsInText(ctx, name);
	});
	if (kept.length !== asked.length) ctx.log.note('landscape', `${asked.length - kept.length} turned name(s) no longer found, dropped`);
	if (page && (given || kept.length !== asked.length)) remember(ctx.win, page, kept);
	return kept;
}

/**
 * The reader's list after turning one piece over: the piece's own entries taken out, then the one
 * entry that gives the other side, if the option alone would not give it. Pure.
 */
export function toggled(list, piece, wide) {
	const name = piece.name;
	const out = namesIn(list).filter((item) => item !== name && item !== `${KEEP_MARK}${name}`);
	const byOption = wide === 'landscape' && Boolean(piece.byOption);
	const wanted = !piece.turned;
	if (wanted && !byOption) out.push(name);
	if (!wanted && byOption) out.push(`${KEEP_MARK}${name}`);
	return out;
}

/** The pieces of the last settle on this page (none before one). */
export function piecesOf(ctx) {
	const pieces = ctx && ctx.cache ? ctx.cache.get(PIECES) : null;
	return Array.isArray(pieces) ? pieces : [];
}

/** The reader's list the last settle used on this page. */
export function handOf(ctx) {
	const hand = ctx && ctx.cache ? ctx.cache.get(HAND) : null;
	return Array.isArray(hand) ? hand : [];
}

/** What turnWide left for the preview and the options step: { pieces, hand, facts } (see THE CONTRACT). */
export function turnedOf(ctx) {
	return { pieces: piecesOf(ctx), hand: handOf(ctx), facts: ctx && ctx.facts ? ctx.facts.landscape : undefined };
}

/**
 * True while every piece of what turnedOf() gave stands in the page: the element it names, the one that
 * prints for it and its twin; and while those that were turned, or are wide, still draw. (A table the page has
 * drawn anew since, as large as before, is another element: told of again by the one that is gone, the preview
 * had no turn button for it. And of two pictures for the two colour modes, as large as each other, the other one
 * prints when the tone changes: the sheets are the same to the letter, the piece is not. settle.js then finds the
 * page out afresh. So it does each time where a wide piece shows on paper only: without a layout nobody can say that it
 * still prints.)
 */
export function piecesStand(kept) {
	const pieces = kept && Array.isArray(kept.pieces) ? kept.pieces : [];
	const stands = (piece) => [piece.el, piece.printed, ...(Array.isArray(piece.extra) ? piece.extra : [])].every((el) => !el || el.isConnected !== false);
	return pieces.every((piece) => stands(piece) && (!(piece.turned || piece.byOption) || draws(printedOf(piece))));
}

/**
 * Sets what turnedOf() gave again: the page then stands as the settle it was taken from left it, and turnWide
 * did not run. Each piece is told with the part that prints as the page stands now (printedOf: the settle may
 * have been made under the other tone). `remembered`: the reader's list is remembered for the session as
 * turnWide remembers one the options give (a settle made again from its notes is a settle like any other to
 * the reader). settle.js calls it before it measures the page made again (the measure names the landscape
 * sheets by the pieces: landscapeFrame > amend), and once more with `remembered` when the page stands.
 */
export function turnedAgain(ctx, kept, remembered = false) {
	if (!kept || !ctx.cache) return;
	// (only a piece with a twin has two parts to choose from: every other is left as it is)
	for (const piece of Array.isArray(kept.pieces) ? kept.pieces : []) if (piece.el && Array.isArray(piece.extra) && piece.extra.length) piece.printed = printedOf(piece);
	ctx.cache.set(PIECES, kept.pieces);
	ctx.cache.set(HAND, kept.hand);
	if (kept.facts) tellFacts(ctx, kept.facts);
	const page = pageOf(ctx);
	if (remembered && page && ctx.win && Array.isArray(ctx.options && ctx.options.turned)) remember(ctx.win, page, kept.hand);
}

/** Puts back what turnedOf() gave before a turnedAgain() that came to nothing: pieces, list and facts as they were. */
export function turnedBack(ctx, was) {
	if (!was || !ctx.cache) return;
	ctx.cache.set(PIECES, was.pieces);
	ctx.cache.set(HAND, was.hand);
	tellFacts(ctx, was.facts);
}

// ---------------------------------------------------------------- turning

/**
 * What goes into a piece's unit: { blocks, lead, silent, opens }. `blocks`, in order: what goes along (`lead`: leadOf), the piece,
 * its twin, and the blocks that part nothing right above and among them, with those right below that print nothing. Left
 * between two units, such a block stood between two breaks that are asked for: the browser gave it a sheet of its own,
 * a blank one (an anchor, an empty paragraph, that of a picture made for the other colour mode; and a rule, which
 * has no ink at a sheet's edge). One below that has a name, or something in it, belongs to the text after it, as
 * what a link to that text finds. `opens`: the piece is the first thing its sheet prints. `silent`: the blocks taken along
 * because they print nothing, as the page's styles have it, which the layout is asked about (besideOf).
 * `others`: as leadOf() has them.
 */
function blocksFor(ctx, piece, others) {
	const { tops, taken } = others;
	const isFree = (el) => Boolean(el) && !isOurs(el) && !taken.has(el) && !(tops.has(el) && tops.get(el).turned);
	const isPlace = (el) => el.hasAttribute(MARKS.empty) && Boolean(el.id || el.getAttribute('name') || el.firstElementChild);
	const lead = leadOf(ctx, piece.top, others);
	// (what the edition leaves out, a whole section sometimes, goes along only where it stands among blocks that do)
	let [first = piece.top] = lead;
	for (let el = first.previousElementSibling; isFree(el) && partsNothing(ctx, el); el = el.previousElementSibling) if (!el.matches(UNPRINTED)) first = el;
	const twin = piece.extra[piece.extra.length - 1];
	const end = twin && twin.parentNode === piece.top.parentNode ? twin : piece.top;
	let last = end;
	for (let el = last.nextElementSibling; isFree(el) && isNothing(ctx, el) && !isPlace(el); el = el.nextElementSibling) if (!el.matches(UNPRINTED)) last = el;
	const blocks = [first];
	while (blocks[blocks.length - 1] !== last) blocks.push(blocks[blocks.length - 1].nextElementSibling);
	const own = blocks.slice(blocks.indexOf(piece.top), blocks.indexOf(end) + 1);
	const silent = blocks.filter((el) => !lead.includes(el) && !own.includes(el) && el.localName !== 'hr' && !el.hasAttribute(MARKS.empty));
	return { blocks, lead, silent, opens: !lead.length && piece.top === piece.el };
}

/**
 * What of a unit can stand before it again, where it costs the piece (fitRooms): { back, over, alone }. `back`: the unit's
 * blocks from the first down to the last of the lead that may end a sheet, a paragraph or a line. A heading or a title
 * never does (keeps.js): those between that one and the piece stay with the piece, and where the lead holds nothing else
 * nothing can go back. `over`: the block they would stand under, null for the head of the text. `alone`: they would have
 * a sheet to themselves, between two landscape sheets, or under a break the page asks for.
 */
function backOf(ctx, { blocks, lead }, others) {
	const last = lead.filter((el) => !HEADING.test(el.localName) && !isTitle(ctx, el)).pop();
	if (!last) return { back: [], over: null, alone: false };
	const { above, parted } = blockAbove(ctx, lead[0], others);
	return { back: blocks.slice(0, blocks.indexOf(last) + 1), over: above, alone: parted || others.taken.has(above) };
}

/** Wraps one piece, with what goes along (blocksFor), in a unit of its own, through the ledger. `shapes`: its pictures (shapeOf). */
function wrap(ctx, piece, at, { blocks, silent, opens, shapes }) {
	const { doc, ledger } = ctx;
	const unit = doc.createElement('div');
	unit.setAttribute('class', UNIT);
	unit.setAttribute(KIND_MARK, piece.kind);
	unit.setAttribute(INDEX_MARK, String(at));
	unit.setAttribute(BY_MARK, piece.by);
	if (IS_DRAWN.test(piece.kind)) unit.style.setProperty(ROOM_PROPERTY, `${ROOM_LEAST}px`);
	const body = doc.createElement('div');
	body.setAttribute('class', BODY);
	body.setAttribute(MADE, '');
	unit.appendChild(body);
	ledger.insert(unit, blocks[0].parentNode, blocks[0]);
	for (const node of blocks) ledger.move(node, body);
	for (const block of silent) if (saidOf(ctx).get(block)) ledger.attr(block, NONE_MARK, '');
	for (const { img, shape, widest } of shapes) {
		ledger.style(img, SHAPE_PROPERTY, shape);
		if (widest) ledger.style(img, WIDEST_PROPERTY, widest);
	}
	if (piece.unwrap && (piece.kind === 'code' || piece.kind === 'formula')) ledger.attr(piece.el, FIT_MARK, '');
	// (A table with nothing over it opens its sheet with its margin kept, and its rule on the edge: heads.js says why.
	// The settle's rounds would find it and mark it; marked here, they have one layout less to make.)
	if (opens && piece.kind === 'table') ledger.attr(piece.el, MARKS.clear, '');
	piece.unit = unit;
}

/** The first box of an element that has a size, or null. */
function firstRect(element) {
	for (const r of Array.from(element.getClientRects())) if (r.width > 0 || r.height > 0) return r;
	return null;
}

/** True for an element, or a range, with a box that takes up room both ways. */
function hasBox(element) {
	return Array.from(element.getClientRects()).some((r) => r.width > 0 && r.height > 0);
}

/** An element's computed style; an empty one from a browser that gives none. */
function styleOf(ctx, element) {
	return typeof ctx.win.getComputedStyle === 'function' ? ctx.win.getComputedStyle(element) : {};
}

/** A length of an element's computed style in px, 0 where it says none (auto, normal). */
function styled(ctx, element, name) {
	return Number.parseFloat(styleOf(ctx, element)[name]) || 0;
}

/**
 * A unit's sheets in the layout that stands: { tall, boxes }. `tall`: their text height, in px of the layout.
 * `boxes(element)`: the boxes of an element that have a size, each { at, top, bottom }: the sheet it is on, 0 for the
 * unit's first and -1 for the one before it, and how far from that sheet's head it starts and ends.
 */
function sheetsOf(unit, api) {
	// (The body begins where its unit does: a layout that has a box for the unit alone tells the same by it.)
	const frame = firstRect(unit.firstElementChild) || firstRect(unit);
	const columnOf = (r) => (typeof api.colOfX === 'function' ? api.colOfX(r.left) : 0);
	const boxes = (element) => Array.from(typeof element.getClientRects === 'function' ? element.getClientRects() : [])
		.filter((r) => r.width > 0 || r.height > 0)
		.map((r) => ({ at: columnOf(r) - columnOf(frame), top: r.top - frame.top, bottom: r.bottom - frame.top }));
	return { tall: frame.height, boxes };
}

/**
 * The room a picture or a drawing has on its landscape sheet, `tall` px high, beside what stands over and under it there.
 * (From the drawing that prints: a diagram's twin when its box is left out, forms/mermaid.js. The box has no rect then,
 * and the twin stands under its own margin: by print, the diagrams fixture in the dark tone, a room measured from the
 * box was that much too tall and the twin went whole to a second landscape sheet, the first left with its head and foot
 * only.)
 */
function roomOf(piece, tall) {
	const drawn = firstRect(piece.printed.querySelector('svg') || piece.printed) || firstRect(piece.printed);
	const body = piece.unit.firstElementChild;
	const from = firstRect(body);
	const foot = Math.max(...childrenOf(body).flatMap((el) => Array.from(el.getClientRects(), (r) => r.bottom)));
	const beside = from && drawn ? Math.max(0, drawn.top - from.top) + Math.max(0, foot - drawn.bottom) : 0;
	return Math.max(ROOM_LEAST, Math.floor(tall - beside - FOOT_ROOM));
}

/** The lines of a turned listing that wrap there and have no hook (fit/code.js), or have one and do not wrap: [{ line, wraps }]. */
function hooksOf(ctx, piece) {
	return Array.from(piece.el.querySelectorAll(ctx.sel.prism.line)).flatMap((line) => {
		const row = styled(ctx, line, 'lineHeight');
		if (!row || !firstRect(line)) return [];
		const height = Array.from(line.getClientRects()).reduce((sum, one) => sum + one.height, 0);
		const wraps = height > row * WRAPPED_ROWS;
		return wraps === line.hasAttribute('data-pe-wraps') ? [] : [{ line, wraps }];
	});
}

// ---------------------------------------------------------------- what goes along, held against what it costs

/**
 * Where a piece is cut from one sheet to the next: where the next run of its parts (a table's rows, a listing's lines)
 * does not fit any more, as the browser cuts it. `parts`, in order, each { height, gap, foot, held }: its px, the space
 * over it where it opens no sheet, what its sheet must have room for under it, and whether it stays with the next one.
 * `first`: how far down its sheet the first part stands; `again`: one that opens a later sheet, under the head said again
 * there, null where nobody knows; `tall`: a sheet's height. Gives the places of the parts that open a sheet, 0 first, or
 * null where that cannot be said (a run taller than a sheet is cut somewhere all the same). Pure.
 */
export function cutsOf(parts, { first, again, tall }) {
	const cuts = [0];
	let y = first;
	let opens = true;
	for (let from = 0; from < parts.length;) {
		let to = from;
		while (to < parts.length - 1 && parts[to].held) to += 1;
		const run = parts.slice(from, to + 1).reduce((sum, part, k) => sum + part.height + (k ? part.gap : 0), 0);
		const end = y + (opens ? 0 : parts[from].gap) + run;
		if (end + parts[to].foot <= tall + SAME) {
			y = end;
			opens = false;
			from = to + 1;
		} else {
			if (opens || again === null) return null;
			cuts.push(from);
			y = again;
			opens = true;
		}
	}
	return cuts;
}

/** What a unit's sheet opens with once the blocks that can go back are gone: the first of the others that prints there. */
function opensThen({ blocks, back }, { boxes }) {
	return blocks.slice(back.length).find((el) => boxes(el).length > 0);
}

/** The parts a table, a listing or a formula is cut between ({ own }), and what stands under it in a block of their own, a caption ({ under }). */
function partsOf(ctx, { kind, el, top }) {
	let own = [el];
	if (kind === 'table') own = Array.from(el.querySelectorAll('tr')).filter((row) => row.closest('table') === el);
	if (kind === 'code') own = Array.from(el.querySelectorAll(ctx.sel.prism.line));
	const under = [];
	for (let node = el; node !== top; node = node.parentElement) {
		for (let next = node.nextElementSibling; next; next = next.nextElementSibling) under.push(next);
	}
	return { own: own.filter((part) => !part.closest(SAID_AGAIN)), under };
}

/**
 * True where a table, a listing or a formula takes a landscape sheet less without the blocks that can go back. Reckoned
 * from the one layout that stands: its parts are as tall without them, and are cut where the next ones do not fit
 * (cutsOf). Where the reckoning does not find the very cuts the layout has, something else decides them there, and
 * nothing is said. (Asked of every table, listing and formula of the five sites, 2894 of them, each under four heights of
 * words, it said a sheet less where the browser laid out one less, and nowhere else.)
 */
function savesSheet(ctx, content, { tall, boxes }) {
	const { piece } = content;
	const { own, under } = partsOf(ctx, piece);
	const placed = [...own, ...under].map((el) => ({ el, at: boxes(el) })).filter(({ at }) => at.length > 0);
	if (!placed.length || placed.some(({ at }) => at.length > 1)) return false;
	const lastOwn = placed.filter(({ el }) => own.includes(el)).pop();
	const foot = lastOwn ? Math.max(0, boxes(piece.el).pop().bottom - lastOwn.at[0].bottom) : 0;
	const parts = placed.map(({ el, at: [box] }, k) => {
		const before = k > 0 && placed[k - 1].at[0].at === box.at ? placed[k - 1].at[0] : null;
		const next = placed[k + 1];
		return {
			box,
			height: box.bottom - box.top,
			// (one that opens a sheet has lost its space there)
			gap: before ? box.top - before.bottom : Math.max(0, styled(ctx, el, 'marginTop')),
			foot: own.includes(el) ? foot : 0,
			held: styleOf(ctx, el).breakAfter === 'avoid' || Boolean(next && styleOf(ctx, next.el).breakBefore === 'avoid'),
		};
	});
	const laid = parts.flatMap(({ box }, k) => (k === 0 || box.at > parts[k - 1].box.at ? [k] : []));
	const first = parts[0].box;
	const again = laid.length > 1 ? parts[laid[1]].box.top : null;
	const found = cutsOf(parts, { first: first.top, again, tall });
	if (!found || found.join() !== laid.join()) return false;
	const opener = opensThen(content, { boxes });
	const [opens] = opener ? boxes(opener) : [];
	if (!opens || opens.at !== first.at) return false;
	const up = opens.top - (takesNoMargin(content, opener) ? 0 : styled(ctx, opener, 'marginTop'));
	const then = cutsOf(parts, { first: first.top - up, again, tall });
	return Boolean(then) && then.length < first.at + laid.length;
}

/** True for a table that opens its landscape sheet: it is marked as one there, and has no margin over it (wrap says why). */
function takesNoMargin({ piece }, opener) {
	return piece.kind === 'table' && opener === piece.el;
}

/** A width as a page writes it (`480px`, `60%` of the column), in px; 0 for none, or one that says neither. */
function widthIn(text, column) {
	return (text.includes('%') ? (Number.parseFloat(text) / 100) * column : lengthPx(text)) || 0;
}

/** How wide a picture or a drawing prints on a column with so much room for its height, in px; 0 where its size is not known. */
function printedWidth(piece, column, room) {
	if (piece.kind === 'picture') {
		const { el } = piece;
		const own = widthIn((el.style && el.style.width) || el.getAttribute('width') || '', column) || el.naturalWidth || 0;
		const widest = widthIn(el.style.getPropertyValue(WIDEST_PROPERTY), column) || column;
		return Math.min(own, widest, column, room * ownNumber(el, SHAPE_PROPERTY));
	}
	const size = drawingSize(piece.printed.querySelector('svg'));
	return size ? Math.min(size.w, column, (room * size.w) / size.h) : 0;
}

/**
 * True where a picture or a drawing is worth more without the blocks that can go back: with them it prints smaller by more
 * than a tenth than alone on its sheet (TOO_WIDE, the engine's measure of what a reader sees), or smaller than upright,
 * and without them neither. (To a px: a room is a whole number of them. A tall one that is larger upright whatever stands
 * on its landscape sheet is held to the tenth alone: its reader turned it all the same, and a line over it costs it little.)
 */
function savesSize(ctx, content, { boxes }, room, frame) {
	const { piece, blocks } = content;
	const opener = opensThen(content, { boxes });
	const alone = blocks.slice(blocks.indexOf(piece.top)).find((el) => boxes(el).length > 0);
	if (!opener || !alone) return false;
	const [[opens], [own]] = [boxes(opener), boxes(alone)];
	if (opens.at !== own.at) return false;
	const without = (el, box) => printedWidth(piece, frame.land.w, room + Math.max(0, box.top - styled(ctx, el, 'marginTop')));
	const upright = printedWidth(piece, frame.portrait.w, tokenPx(ctx, '--pe-figure-cap', 8.3 * 72));
	const best = without(alone, own);
	const least = Math.max(TOO_WIDE * best, upright <= best ? upright : 0) - 1;
	// (one that went over to a second landscape sheet left the words the first to themselves)
	const now = own.at > 0 ? 0 : printedWidth(piece, frame.land.w, room);
	return now < least && without(opener, opens) >= least;
}

/** How many times as many lines a block of words has on the portrait column as on its landscape sheet, by how far its lines run there. */
function moreLines(ctx, block, column) {
	const box = firstRect(block);
	const high = styled(ctx, block, 'lineHeight') || box.height;
	const words = ctx.doc.createRange();
	words.selectNodeContents(block);
	const lines = new Map();
	for (const r of Array.from(words.getClientRects())) {
		const at = Math.floor((r.top + r.height / 2 - box.top) / high);
		if (r.width > 0) lines.set(at, Math.max(lines.get(at) || 0, r.right - box.left));
	}
	const run = Array.from(lines.values());
	const all = run.reduce((sum, wide) => sum + wide, 0);
	// (a line an author broke stands for itself)
	const broken = block.querySelector('br') || all <= column;
	const then = broken ? run.reduce((sum, wide) => sum + Math.ceil(wide / column), 0) : Math.ceil(all / (column * LINE_FILLED));
	return Math.max(1, then / Math.max(1, run.length));
}

/** What the words before a unit stand under in the layout: `from`, or the nearest block above it that has a box; null at the head of the text. */
function lastOver(from, boxes) {
	let last = from;
	while (last && !boxes(last).length) last = last.previousElementSibling;
	return last;
}

/**
 * True where the blocks that can go back find room on the sheet before the unit, under what stands last there. How tall
 * they are on it is reckoned from how they stand in the unit: each has as many more lines as its words need at the
 * column's width (moreLines), the space between two of them is what it is, and over the first the larger of its own and
 * that of the block before; an author's rule over them, which a landscape sheet does not show, is there again. And a
 * line to spare, as the sheets before can still move. (Where the layout does not say how far down that sheet the last
 * block ends, there is room.)
 */
function fitsBefore(ctx, { back, over, alone }, { boxes }, tall, column) {
	if (alone) return false;
	const last = lastOver(over, boxes);
	if (last && last.classList.contains(UNIT)) return false;
	const [under] = last ? boxes(last).slice(-1).map((box) => box.bottom) : boxes(ctx.text).slice(0, 1).map((box) => box.top);
	if (under === undefined) return true;
	let height = 0;
	let spare = 0;
	let before = null;
	for (const el of back) {
		const [box] = boxes(el);
		const [above, below] = [styled(ctx, el, 'marginTop'), styled(ctx, el, 'marginBottom')];
		if (!box && el.localName === 'hr') height += above + below + PT;
		if (!box) continue;
		height += before ? Math.max(0, box.top - before.bottom) : Math.max(above, last ? styled(ctx, last, 'marginBottom') : 0);
		height += (box.bottom - box.top) * moreLines(ctx, el, column);
		spare = styled(ctx, el, 'lineHeight') || box.bottom - box.top;
		before = box;
	}
	return under + height + spare <= tall;
}

/**
 * What the blocks that can go back (backOf) cost their piece: 'sheet', a landscape sheet more; 'size', a picture or a
 * drawing printed smaller than it need be; 'tight', the same, with no room for them before the unit: they stay, as
 * they would have a sheet to themselves there; null, nothing, or nothing that would be gained without them.
 */
function costOf(ctx, content, { room, takes }, api, frame) {
	const sheets = sheetsOf(content.piece.unit, api);
	if (!IS_DRAWN.test(content.piece.kind)) return takes > 1 && savesSheet(ctx, content, sheets) ? 'sheet' : null;
	if (!savesSize(ctx, content, sheets, room, frame)) return null;
	return fitsBefore(ctx, content, sheets, api.H, frame.portrait.w) ? 'size' : 'tight';
}

/**
 * Puts the blocks that can go back before their unit again, in the page's order. The last of them ends its sheet on
 * purpose, and is marked so (marks.js): the diagnostics would tell of a line left behind there.
 */
function giveBack(ctx, { piece, lead, back }) {
	for (const node of back) ctx.ledger.move(node, piece.unit.parentNode, piece.unit);
	const [end, held] = [back[back.length - 1], lead[lead.length - 1]];
	ctx.ledger.attr(end, MARKS.parted, '');
	// (a table that opens its sheet now is marked as one there: see wrap)
	if (end === held && takesNoMargin({ piece }, piece.top)) ctx.ledger.attr(piece.el, MARKS.clear, '');
}

/** True where the words that went back before a unit do not end on the sheet of what stands over them: all of them, or their last lines, have one to themselves. */
function standApart(ctx, unit, back, api) {
	const { boxes } = sheetsOf(unit, api);
	const last = lastOver(back[0].previousElementSibling, boxes);
	const [under] = last ? boxes(last).slice(-1) : boxes(ctx.text);
	const [end] = back.flatMap(boxes).slice(-1);
	return Boolean(under && end) && end.at !== under.at;
}

/**
 * The words that went back for the size of their picture, held against every layout after that (landscapeFrame > reserve).
 * They went where the sheet before had room for them, and the settle goes on from there: it closes the holes of the
 * sheets before, the text moves up, and in the end that sheet may be full. (docs/noteworthy-books/bctci/highlights, on A4 in
 * the large type: with seven holes closed two headings and a line had a sheet to themselves, the very fault that words
 * go along for, and the page had a sheet more.) Where a layout leaves them one, all of them or their last lines, they go
 * along with their picture after all, and it has the room it was measured to have under them: the size gives way, as it does
 * where there was no room from the first. There they stay, whatever room a later layout has for them, or they would come and
 * go; but a step of the settle that is taken back takes this back with it.
 * `colOfX`: the column of the layout that a place across the page is in. Gives the names of those pieces.
 */
function alongAgain(ctx, units, colOfX) {
	const isBefore = ({ unit, went }) => went.back.every((block) => block.parentNode === unit.parentNode);
	const going = piecesOf(ctx).filter((piece) => piece.went && units.includes(piece.unit) && isBefore(piece) && standApart(ctx, piece.unit, piece.went.back, { colOfX }));
	for (const { unit, went } of going) {
		const body = unit.firstElementChild;
		const [first] = body.childNodes;
		for (const block of went.back) ctx.ledger.move(block, body, first);
		ctx.ledger.attr(went.back[went.back.length - 1], MARKS.parted, null);
		// (On the body: the unit asks for a new sheet, so the measure holds its style attribute while the layout stands, and
		// writes it back as it was: paginate.js > unclipWalk.)
		ctx.ledger.style(body, ROOM_PROPERTY, `${went.room}px`);
	}
	return going.map(({ name }) => name);
}

// ---------------------------------------------------------------- the measure with the units in place

/**
 * True for a box in the layout that shows nothing of what it holds: one of no height (a dropdown of the page's own, shut),
 * or as small as those for the words that only a screen reader is told, with what runs out of it cut off.
 */
function isShut(ctx, box) {
	if (!CUTS.test(styleOf(ctx, box).overflow)) return false;
	const rects = Array.from(box.getClientRects());
	return rects.length > 0 && rects.every((r) => r.width <= SHUT || r.height <= SHUT);
}

/**
 * True for a piece that prints, in the layout that stands: there the print rules are in force and boxes stand, so what
 * a site keeps off paper by a print rule of its own, draws at no size, or holds in a box that is shut, shows itself as it
 * prints. (Such a picture is as wide as any other: the option gave it a landscape sheet with the line over it alone on it.)
 */
function prints(ctx, piece) {
	if (!draws(piece.printed) || !hasBox(piece.printed)) return false;
	for (let box = piece.printed.parentElement; box && box !== ctx.text; box = box.parentElement) if (isShut(ctx, box)) return false;
	return true;
}

/**
 * True where something of an element, or of a text, shows in the layout that stands: a word, or what draws without one. A box
 * that is shut shows nothing of what it holds; and room alone is nothing: the paragraph of a picture that is left out keeps
 * its padding.
 */
function shows(ctx, node) {
	if (node.nodeType === 3) {
		if (!/\S/.test(node.nodeValue)) return false;
		const words = ctx.doc.createRange();
		words.selectNodeContents(node);
		return hasBox(words);
	}
	if (node.nodeType !== 1 || hasNoBox(ctx, node) || isShut(ctx, node)) return false;
	return node.matches(DRAWS) ? hasBox(node) : Array.from(node.childNodes).some((child) => shows(ctx, child));
}

/**
 * True for a block of the text that shows nothing in the layout that stands, whatever the screen shows of it: the page's
 * styles leave it out there, it is a box that is shut, or one that takes no room and of which nothing shows. (One that takes
 * room is let be: a style may draw there what no element says, or the author wants the room.)
 */
function showsNothing(ctx, block) {
	if (hasNoBox(ctx, block)) return true;
	if (typeof block.getClientRects !== 'function') return false;
	return isShut(ctx, block) || (block.getClientRects().length > 0 && !hasBox(block) && !shows(ctx, block));
}

/**
 * The blocks beside a piece of which the page's styles said the wrong thing, as the layout that stands has them: [block,
 * whether it prints nothing] each. A block taken along for nothing that does print (`silent`): words for the paper alone. And
 * one left in the text that prints nothing, a box that is shut, or one a print rule takes all out of, where that tells on
 * paper: where it has a sheet to itself, a blank one, as between two landscape sheets (and so had a page break an author
 * wrote at the end of the text, after the last of them); and over a piece, where it parts the heading from it, or the line
 * that announces it. (Not where it asks for a new sheet between the two: nothing goes along across that.)
 */
function besideOf(ctx, { piece, silent }, api) {
	const { unit } = piece;
	const { boxes } = sheetsOf(unit, api);
	/** What shows nothing on one side of the unit, in the page's order, and what stands past it. */
	const quiet = (step) => {
		const blocks = [];
		let past = unit[step];
		for (; past && !isOurs(past) && (past.localName === 'hr' || showsNothing(ctx, past)); past = past[step]) if (past.localName !== 'hr' && !past.matches(UNPRINTED)) blocks.push(past);
		return { blocks: step === 'nextElementSibling' ? blocks : blocks.reverse(), past };
	};
	const isAlone = (blocks, above, below) => {
		const on = blocks.flatMap(boxes).map(({ at }) => at);
		const [ends] = above ? boxes(above).slice(-1) : [];
		const [starts] = below ? boxes(below) : [];
		return on.length > 0 && !(ends && ends.at >= on[0]) && !(starts && starts.at <= on[on.length - 1]);
	};
	const leads = (el) => Boolean(el) && !isOurs(el) && (HEADING.test(el.localName) || isTitle(ctx, el) || el.hasAttribute(MARKS.next));
	const asks = (el) => asksFor(ctx, el, 'breakBefore', ASKED_LAID) || asksFor(ctx, el, 'breakAfter', ASKED_LAID);
	const [over, under] = [quiet('previousElementSibling'), quiet('nextElementSibling')];
	const parts = leads(over.past) && !over.blocks.some(asks);
	return [
		...silent.filter((el) => shows(ctx, el)).map((el) => [el, false]),
		...(parts || isAlone(over.blocks, over.past, unit) ? over.blocks : []).map((el) => [el, true]),
		...(isAlone(under.blocks, unit, under.past) ? under.blocks : []).map((el) => [el, true]),
	];
}

/**
 * What the layout that stands says of a unit: { blank: true } where its piece prints nothing; else how many sheets it
 * `takes`, the `room` of a picture or a drawing, and the `hooks` of a listing.
 */
function readUnit(ctx, { piece }, api, frame) {
	if (!prints(ctx, piece)) return { blank: true };
	const { boxes } = sheetsOf(piece.unit, api);
	const [end] = [piece.top, piece.printed].flatMap(boxes).sort((a, b) => b.at - a.at);
	// (In px of the layout, which is the print's: a shrunk sheet is laid out wider and taller.)
	const tall = (frame.land.h * api.H) / frame.portrait.h;
	return { takes: end.at + 1, room: IS_DRAWN.test(piece.kind) ? roomOf(piece, tall) : null, hooks: piece.kind === 'code' ? hooksOf(ctx, piece) : [] };
}

/**
 * One measure with the units in place: whether each piece prints, as was guessed (guess), and whether what stands beside
 * it prints nothing, as the page's styles have it (besideOf); the room each picture and drawing has on its landscape sheet
 * beside what stands over and under it there (its cap); and which lines of each turned listing wrap there (their hooks,
 * fit/code.js). Written through the ledger once the measure is down. Where a guess was wrong nothing is written: the units
 * are made again.
 * The pictures stand at the least room in this measure (wrap): so all of a unit is on its first sheet. At its own
 * size a tall picture went over to a second landscape sheet, its heading alone on the first; the room was then
 * measured there, as that of an empty sheet, and there it stayed. (By print: a heading over a picture of 1400 by
 * 1100 px, two landscape sheets for one; with a caption under it, a third for the caption.)
 *
 * WHAT GOES ALONG COSTS THE PIECE NOTHING. The words that go along (leadOf) are there so that they do not end the sheet
 * before alone, and the landscape sheet is there for the piece. The same measure says what they cost it (costOf), and
 * where they cost it a sheet or its size they go back before the unit, as far as a title does not end that sheet
 * (backOf). A line over a table that fills its landscape sheet pushed three rows over to a second one
 * (docs/references/katex); headings and a paragraph over a picture left it smaller than it was upright. A table's words go
 * back wherever they then stand: taking them along saves no sheet, and whole the table is worth more. A picture's stay
 * where they would have a sheet to themselves, since that is what they were taken along for.
 * Only where some went back is the page measured once more: the pictures have more room then, and a layout has the last
 * word on what was reckoned. Where they gained nothing after all, they are taken along again. (And so has every layout the
 * settle makes after that, on the words of a picture: alongAgain.)
 *
 * `contents`: what each unit holds (turnAll). `hidden`: the pieces that are taken not to print. `learnt`: the blocks beside
 * the pieces of which this settle has heard that they print nothing (turnWide). Gives { wrong, beside, back, tight }: the
 * pieces of both that were guessed wrong; the blocks that were, with what they are (besideOf); what went back ([{ name,
 * for: 'sheet' or 'size' }]); and the names of the pictures whose words had no room before them.
 */
function fitRooms(ctx, contents, hidden, learnt, measureOnce) {
	const found = { wrong: [], beside: [], back: [], tight: [] };
	if (!contents.length && !hidden.length) return found;
	const margins = readMargins(ctx.win, ctx.doc.documentElement);
	const frame = { portrait: textArea(ctx.options, margins), land: landscapeArea(ctx.options, margins) };
	const look = (list, read) => {
		const seen = new Map();
		measureOnce('landscape', (api) => list.forEach((content) => seen.set(content, read(content, api))));
		return seen;
	};
	const seen = look([...contents, ...hidden.map((piece) => ({ piece, out: true }))], (content, api) => {
		if (content.out) return { wrong: prints(ctx, content.piece) };
		const one = readUnit(ctx, content, api, frame);
		return { ...one, wrong: one.blank, beside: one.blank ? [] : besideOf(ctx, content, api), cost: !one.blank && content.back.length ? costOf(ctx, content, one, api, frame) : null };
	});
	const said = (content) => seen.get(content) || {};
	found.wrong = Array.from(seen.keys()).filter((content) => said(content).wrong).map(({ piece }) => piece);
	// (One that was known to print nothing and stands in the text all the same could not go along: the units would be made
	// again at every count for it. And one of which this was heard in this settle, and that shows on a landscape sheet,
	// stays in the text: it would go in and out for ever.)
	const isKnown = (block) => block.hasAttribute(MARKS.empty) || saidOf(ctx).get(block) || learnt.has(block);
	found.beside = contents.flatMap((content) => said(content).beside || []).filter(([block, nothing]) => !(nothing && isKnown(block)));
	if (found.wrong.length || found.beside.length) return found;
	found.tight = contents.filter((content) => said(content).cost === 'tight').map(({ piece }) => piece.name);
	const given = contents.filter((content) => /^(sheet|size)$/.test(said(content).cost));
	// (one that was not measured has the room the stylesheet gives it)
	const setRoom = ({ piece }, room) => IS_DRAWN.test(piece.kind) && ctx.ledger.style(piece.unit, ROOM_PROPERTY, room ? `${room}px` : null);
	for (const content of contents) if (!given.includes(content)) setRoom(content, said(content).room);
	for (const { line, wraps } of contents.flatMap((content) => said(content).hooks || [])) ctx.ledger.attr(line, 'data-pe-wraps', wraps ? '' : null);
	if (!given.length) return found;
	const mark = ctx.ledger.mark();
	for (const content of given) giveBack(ctx, content);
	const again = look(given, (content, api) => ({ ...readUnit(ctx, content, api, frame), apart: standApart(ctx, content.piece.unit, content.back, api) }));
	const gains = (content) => {
		const [was, now] = [said(content), again.get(content)];
		if (!now || (was.cost === 'size' && now.apart)) return false;
		return now.takes < was.takes || now.room > was.room;
	};
	const gained = given.filter(gains);
	if (gained.length < given.length) {
		ctx.ledger.rollback(mark);
		for (const content of gained) giveBack(ctx, content);
	}
	for (const content of given) setRoom(content, (gained.includes(content) ? again : seen).get(content).room);
	found.back = gained.map((content) => ({ name: content.piece.name, for: said(content).cost }));
	// (What a later layout needs to take the words of a picture along again: alongAgain. Not where they took a landscape
	// sheet of their own there: they have a sheet to themselves either way then, and upright is where they belong.)
	for (const content of gained) {
		const { cost, room, takes } = said(content);
		if (cost === 'size' && takes === again.get(content).takes) content.piece.went = { back: content.back, room };
	}
	return found;
}

/** Puts each piece that is turned on sheets of its own and gives it its room; returns what fitRooms() found. `hidden`, `learnt`: as there. */
function turnAll(ctx, pieces, hidden, learnt, measureOnce) {
	const chosen = pieces.filter((piece) => piece.turned);
	// (What goes along is read for all of them before the first is moved: it asks the page's styles, and every move
	// would have them reckoned again. In the page's order, so that what stands between two goes with one of them only.)
	const others = { tops: new Map(pieces.map((piece) => [piece.top, piece])), taken: new Set() };
	const contents = chosen.map((piece) => {
		const what = blocksFor(ctx, piece, others);
		const back = backOf(ctx, what, others);
		for (const block of what.blocks) others.taken.add(block);
		const pictures = what.blocks.flatMap((block) => (block.localName === 'img' ? [block] : Array.from(block.querySelectorAll('img'))));
		return { piece, ...what, ...back, shapes: pictures.map((img) => shapeOf(ctx, img)).filter(Boolean) };
	});
	contents.forEach((content, at) => wrap(ctx, content.piece, at, content));
	return fitRooms(ctx, contents, hidden, learnt, measureOnce);
}

/** Sets the facts the options step reads; a page view without facts is let be. */
function tellFacts(ctx, facts) {
	try {
		if (ctx.facts) ctx.facts.landscape = Object.isFrozen(facts) ? facts : Object.freeze(facts);
	} catch {
		// facts that cannot be written are not this module's to fix
	}
}

/** See THE CONTRACT. Never throws on a page it cannot read; settle.js catches the rest. */
export function turnWide(ctx, measureOnce) {
	const started = ctx.win.performance.now();
	const namedPages = Boolean(ctx.caps && ctx.caps.namedPages);
	if (!namedPages || !ctx.text || !ctx.ledger) {
		if (ctx.cache) {
			ctx.cache.set(PIECES, []);
			ctx.cache.set(HAND, []);
		}
		tellFacts(ctx, { namedPages, pieces: 0, wide: 0, turned: [] });
		return { turned: [] };
	}
	unwrapLeft(ctx);
	// (the settle's own reading where it has one: asked of the page again, after a change, the answer cost a layout)
	const margins = measureOnce && typeof measureOnce.margins === 'function' ? measureOnce.margins() : readMargins(ctx.win, ctx.doc.documentElement);
	const portrait = textArea(ctx.options, margins);
	const land = landscapeArea(ctx.options, margins);
	const all = findPieces(ctx, { land, widths: { portrait: portrait.w, land: land.w } }, askedOf(ctx));
	const hand = handList(ctx, all);
	ctx.cache.set(HAND, hand);
	const option = ctx.options.wide === 'landscape';
	let pieces = [];
	const turned = () => pieces.filter((piece) => piece.turned);
	/** The pieces, as far as is known which print; which of them are turned, and by whom; and what the options step reads of them. */
	const tell = () => {
		for (const piece of all) {
			const asked = hand.includes(piece.name);
			const kept = hand.includes(`${KEEP_MARK}${piece.name}`);
			piece.turned = piece.prints && !kept && (asked || (option && piece.byOption));
			piece.by = piece.turned ? (asked ? 'reader' : 'option') : null;
			piece.unit = null;
			piece.went = null;
		}
		pieces = all.filter((piece) => piece.prints);
		ctx.cache.set(PIECES, pieces);
		tellFacts(ctx, { namedPages, pieces: pieces.length, wide: pieces.filter((piece) => piece.byOption).length, turned: turned().map((piece) => piece.name) });
	};
	// What prints nothing is no piece, and nothing is told of it; what prints is one, whatever the screen shows. Where the
	// layout says that a guess was wrong the units are all made again: the heading that went along with a piece that prints
	// nothing goes with the piece under it, if there is one. (One that prints nothing on its landscape sheet stays out of this
	// settle, whatever a rule of the page has it do in the text: it would go in and out for ever.) So they are where it says
	// so of a block beside a piece, and what it said is kept likewise: each settle holds it against its own layout.
	const start = ctx.ledger.mark();
	const [blank, onPaper, beside, learnt] = [[], [], new Set(), new Set()];
	const turnGuessed = () => {
		tell();
		return turnAll(ctx, pieces, all.filter((piece) => !piece.prints && !blank.includes(piece)), learnt, measureOnce);
	};
	let found = turnGuessed();
	while (found.wrong.length || found.beside.length) {
		ctx.ledger.rollback(start);
		for (const piece of found.wrong) {
			correct(ctx, piece);
			(piece.prints ? onPaper : blank).push(piece);
		}
		for (const [block, nothing] of found.beside) {
			saidOf(ctx).set(block, nothing);
			beside.add(block);
			if (nothing) learnt.add(block);
		}
		found = turnGuessed();
	}
	if (option || hand.length) {
		ctx.log.step('landscape', ctx.win.performance.now() - started, {
			pieces: pieces.length,
			turned: turned().map((piece) => ({ name: piece.name, kind: piece.kind, by: piece.by, scale: piece.scale, unwrap: piece.unwrap || undefined })),
			// (what was guessed wrong: what the screen shows and paper does not, and what paper shows and the screen does not;
			// and of how many blocks beside a piece)
			...(blank.length ? { blank: blank.map((piece) => piece.name) } : {}),
			...(onPaper.length ? { onPaper: onPaper.map((piece) => piece.name) } : {}),
			...(beside.size ? { beside: beside.size } : {}),
			// (the words that did not go along after all, and those that did for want of room before their picture: fitRooms)
			...(found.back.length ? { back: found.back } : {}),
			...(found.tight.length ? { tight: found.tight } : {}),
		});
	}
	return { turned: turned().map((piece) => piece.name) };
}

// ---------------------------------------------------------------- the measure's hook

/** The units on the page now, in order. */
function unitsOf(ctx) {
	return ctx.text ? Array.from(ctx.text.querySelectorAll(`.${UNIT}`)).filter((unit) => unit.firstElementChild) : [];
}

/**
 * What the measure adds while units are on the page (THE LAYOUT), or null when there is none.
 * `area` is the portrait text area, `W` the portrait column as the measure takes it (margin notes'
 * room included), `gap` the measure's own gap between columns, `margins` the margins the measure read
 * (read here when not given). The measure calls, in its order:
 * hide (the probe's rule), overflow(probe) (the reading at the landscape width), at(W) (the probe's rule
 * for the units where the page stays wider than its sheets: the look is made under it), gapFor(W)
 * and rules(W) (once the shrink is known), reserve(style, H) (after the layout is up) and
 * amend(detail, api) (after it is read). Everything it adds is in the measure's own style elements,
 * which the measure takes away; what it changes of the page (overflow, reserve) goes through the ledger,
 * like bringin.js's changes: before anybody reads the layout, so that every reader has the page as it prints.
 */
export function landscapeFrame(ctx, area, W, gap, margins = null) {
	const units = unitsOf(ctx);
	if (!units.length) return null;
	// (`margins`: the measure's own reading, made before it turned the print rules on.)
	const land = landscapeArea(ctx.options, margins || readMargins(ctx.win, ctx.doc.documentElement));
	const across = new Map();
	let scale = 1;
	const sized = () => ({ w: land.w * scale, h: land.h * scale });
	return {
		area: land,
		hide: `.${UNIT} { display: none !important; }`,

		/**
		 * Reads each unit at the landscape width, the page's print rules in force (the probe), and lets
		 * every cell of a table still wider than the landscape sheet break inside a word, as bringin.js
		 * does on the portrait column (it leaves the engine's own nodes alone, and a unit is one). Gives
		 * the width that says the shrink of what still sticks out (in the portrait column's terms), or 0.
		 */
		overflow(probe) {
			probe.textContent = `${probe.textContent.split(this.hide).join('')} .${BODY} { width: ${land.w}px !important; }`;
			let widest = 0;
			let loosened = 0;
			for (const unit of units) {
				const body = unit.firstElementChild;
				let over = body.scrollWidth;
				if (over > land.w + WIDE_SLACK) {
					const edge = body.getBoundingClientRect().left + land.w + WIDE_SLACK;
					for (const table of Array.from(body.querySelectorAll('table'))) {
						if (table.parentElement.closest('table') || table.getBoundingClientRect().right <= edge) continue;
						for (const cell of Array.from(table.querySelectorAll('th, td'))) if (!cell.hasAttribute(BREAK_CELLS)) ctx.ledger.attr(cell, BREAK_CELLS, '');
						loosened += 1;
					}
					over = body.scrollWidth;
				}
				widest = Math.max(widest, over);
			}
			if (loosened || widest > land.w + WIDE_SLACK) ctx.log.step('landscape-bring-in', 0, { width: land.w, widest: round(widest, 1), tables: loosened });
			return widest > land.w + WIDE_SLACK ? (W * widest) / land.w : 0;
		},

		/** The probe's rule for the units once the shrink is known: each body as wide as its sheet will be, as overflow() left it for a page that is not shrunk. */
		at(scaledW) {
			return ` .${BODY} { width: ${(land.w * scaledW) / W}px !important; }`;
		},

		/** The gap between the page's columns that makes their step the landscape column's. */
		gapFor(scaledW) {
			scale = scaledW / W;
			return sized().w + gap - scaledW;
		},

		/** The rules of the layout: the page's gap, and each unit's body as columns of the landscape sheet. */
		rules(scaledW) {
			const between = this.gapFor(scaledW);
			const { w, h } = sized();
			return (
				` body { column-gap: ${between}px !important; }` +
				` .${BODY} { box-sizing: content-box !important; width: ${w}px !important; height: ${h}px !important; min-height: 0 !important; max-height: none !important;` +
				` margin: 0 !important; padding: 0 !important; border: 0 !important; column-width: ${w}px !important; column-gap: ${gap}px !important; column-fill: auto !important;` +
				` column-rule: none !important; overflow: visible !important; }`
			);
		},

		/**
		 * Takes along with a picture the words that went back before it and have a sheet to themselves in this layout
		 * (alongAgain), and keeps for each unit as many of the page's columns as its body has; H is the page's column height.
		 */
		reserve(style, H) {
			const { w } = sized();
			const along = alongAgain(ctx, units, (x) => Math.floor((x - ctx.doc.body.getBoundingClientRect().left + gap / 2) / (w + gap)));
			if (along.length) {
				// (The columns go and come again, as they do for every change while a unit is on the page: what the browser lays out
				// from columns that stood may keep a break of theirs.)
				const head = style.parentNode;
				style.remove();
				void ctx.doc.body.offsetHeight;
				head.appendChild(style);
				ctx.log.step('landscape-along', 0, { names: along });
			}
			const keep = [];
			for (const unit of units) {
				const count = Math.max(1, Math.round((unit.firstElementChild.scrollWidth + gap) / (w + gap)));
				across.set(unit, count);
				if (count > 1) keep.push(` html[data-pe] .${UNIT}[${INDEX_MARK}="${unit.getAttribute(INDEX_MARK)}"]::after { content: '' !important; display: block !important; height: ${(count - 1) * H}px !important; }`);
			}
			if (keep.length) style.textContent += keep.join('');
		},

		/** What the layout says of the landscape sheets: perSheet's marks, the block after each unit, the result's `landscape`. */
		amend(detail, api) {
			const top = ctx.doc.body.getBoundingClientRect().top;
			const { h } = sized();
			const pieces = piecesOf(ctx);
			const sheets = [];
			const list = [];
			for (const unit of units) {
				const r = firstRect(unit);
				if (!r) continue;
				const first = api.colOfX(r.left) + 1;
				const count = across.get(unit) || 1;
				const piece = pieces.find((one) => one.unit === unit) || null;
				const name = piece ? piece.name : '';
				const by = unit.getAttribute(BY_MARK) || null;
				list.push({ name, kind: unit.getAttribute(KIND_MARK), by, first, last: first + count - 1 });
				const used = {};
				for (const child of childrenOf(unit.firstElementChild)) {
					for (const one of Array.from(child.getClientRects())) {
						if (!one.height) continue;
						const n = api.colOfX(one.left) + 1;
						used[n] = Math.max(used[n] || 0, Math.min(h, one.bottom - top));
					}
				}
				for (let n = first; n < first + count; n += 1) {
					sheets.push(n);
					const page = detail.perSheet[n - 1];
					if (!page) continue;
					page.landscape = true;
					page.used = round(used[n] || 0, 1);
					page.free = round(h - page.used, 1);
					page.turn = by;
					page.name = name;
				}
			}
			detail.blocks.forEach((block, at) => {
				const before = detail.blocks[at - 1];
				if (before && before.el.classList.contains(UNIT) && block.why === 'forced' && block.sheet > before.sheet) block.why = 'landscape';
			});
			detail.landscape = { w: land.w, h: land.h, scale, sheets, units: list };
		},
	};
}

/** The columns (0 for the first sheet) of a measure's layout that hold a landscape sheet. */
export function landColumns(root, api) {
	const columns = new Set();
	if (!root || !api) return columns;
	for (const unit of Array.from(root.querySelectorAll(`.${UNIT}`))) {
		for (const r of Array.from(unit.getClientRects())) if (r.width > 0 || r.height > 0) columns.add(api.colOfX(r.left));
	}
	return columns;
}
