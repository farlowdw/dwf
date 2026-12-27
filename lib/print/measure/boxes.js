/**
 * measure/boxes.js: boxes that stay whole on a sheet. A box a reader sees as one thing (a note, a
 * dropdown, a tab panel, a quotation, a table, a framed text, a card or a frame of the site's own) stays
 * whole when it is short and may break when it is long; a listing stays whole up to a share of a sheet.
 * Every mark goes through ctx.ledger. __tests__/breaks.test.mjs (the marks that need no layout),
 * __tests__/siteBoxes.test.mjs (the site's own boxes).
 *
 * THE CONTRACT
 *   keepWhole   a piece for the registry (id 'boxes', in FURNITURE, order 35), where the prototype judged
 *               the boxes: after every form and fitting rule and the section numbers' notes, before the
 *               link notes, which make a box taller. A box up to KEEP_WHOLE of a sheet's height stays
 *               whole (data-pe-whole), a longer one may break (data-pe-tall): the kinds known by name and
 *               the boxes of a site's own components, which measure/siteBoxes.js finds, are judged alike, but
 *               for a table (TABLE_WHOLE). A listing up to LISTING_WHOLE stays whole (data-pe-short).
 *               First it checks that the column is the sheet's width (checkColumn: issue `column-width`).
 *               It also has measure/keeps.js read and mark the short pieces of text here, where the page is
 *               set as it will print: every height and every style is read before the first mark is written.
 *               Its facts: how many boxes were judged `whole` and `tall`, how many of them are the `site`'s
 *               own, how many pieces of text are `solid`.
 *               In a box that will be held whole it also marks the first block in flow where that is not the
 *               first child (data-pe-foremost, readForemost): see there for what went wrong without it.
 *   checkColumn(ctx)   the guard for a page set up at the wrong width: the issue's data, or null
 *   What a box held whole leaves empty at a sheet's foot is measure/holes.js's: a listing held whole
 *   that leaves a hole is let break there.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:922-935     boxes kept whole when short (data-pe-whole, data-pe-tall)
 *
 * HOW TO CHANGE IT
 *   Which kinds are known by name: knownKinds(), and of those which are judged: keptBoxes(); a data grid's
 *   figure besides: GRID_FIGURE. What else is a box: measure/siteBoxes.js. The limits: KEEP_WHOLE,
 *   TABLE_WHOLE, LISTING_WHOLE. The marks' names are in measure/marks.js; the stylesheet's rules for them
 *   are in shared/css/print (_admonitions, _boxes, _dropdowns-tabs, _tables, _code; a grid's: _paper-forms).
 */

import { isOurs } from '../page.js';
import { keepWholeRatio, readMargins, textArea } from './constants.js';
import { readSolid, writeSolid } from './keeps.js';
import { MARKS } from './marks.js';
import { heightOf, readSite, writeSite } from './siteBoxes.js';
import { HEAD, HOLD } from './tails.js';

/**
 * A box up to this share of a sheet's text height stays whole; a longer one may break. One limit for every kind
 * of box but a table. Measured on 97 pages of cards (2173 cards): held whole up to a quarter, 9 cards no taller
 * than a third of a sheet are still cut (1003 sheets); up to a third none is (1005 sheets); up to 0.4 five longer
 * ones stay whole too, on as many sheets. On 40 pages of note boxes and quotations a quarter and a third come to the
 * same but for one sheet (930 and 931, as many bad breaks); 0.4 costs two more sheets and more bad breaks.
 */
const KEEP_WHOLE = 1 / 3;

/**
 * A table up to this share stays whole. It is cut between two rows and prints its head again, so a cut costs a reader
 * less than in any other box: with the limit of the others, tables of 0.25 to 0.31 of a sheet left feet of 0.17 to
 * 0.29 empty on three pages, and cut they leave none.
 */
const TABLE_WHOLE = 0.25;

/**
 * A listing up to this share of a sheet's text height stays whole (data-pe-short, the mark fit/code.js
 * gives by lines): a result table of 17 lines under a title (0.339 of a Letter sheet at the full size)
 * was cut after its head and three rows, and what stood overleaf had no column heads. A longer one may
 * break, with six lines on each sheet (css/print/_code.scss). The space a listing held whole leaves at a
 * sheet's foot is at most its own height, and half of it on average.
 * A listing taller than a sheet's text area is cut wherever it stands, so it may begin with three lines where six
 * find no room: the places fit/code.js tells as its head's (data-pe-hold="head") are opened. Held, such a listing
 * went to the next sheet with the sentence that announces it for want of 5 px, was cut there all the same, and
 * left a fifth of the sheet before empty (a post of the public site: 7 sheets where 6 do). One that a sheet
 * holds keeps its six: it may still stand whole on the next sheet.
 */
const LISTING_WHOLE = 0.36;

/**
 * The tags the stylesheet asks for no break before, inside a box held whole (css/print/_boxes.scss, its last
 * rule: every one of them but a first child). Keep the two lists alike.
 */
const NO_BREAK_BEFORE = /^(p|li|ul|ol|dl|dt|dd|div|section|article|aside|header|footer|nav|form|figure|figcaption|blockquote|details|pre|table|thead|tbody|tfoot|tr|h[2-6]|hr)$/;

/** How deep the first blocks of a box are followed. */
const FOREMOST_DEEP = 12;

/** Px: the column keepWhole reads may be this far off the sheet's (a layout width is a whole px). */
const COLUMN_SLACK = 1;

/** Marks of other parts of the edition that this file reads. */
const LEFT_OUT = '[data-pe-hide], [data-pe-skip]';

/** What makes a figure no box of text: a picture in it. */
const FIGURE_HAS_PICTURE = 'img, svg, canvas, video, picture, iframe, object, embed';

/**
 * A data grid on paper (forms/grid.js): its rows as a table, and the line and the card under them. The only one of the
 * edition's own figures that is judged here, for it is a table: held whole, one taller than a sheet was cut wherever the
 * sheet ended. A short one stays whole by the stylesheet and gets no mark: a box marked whole may be let break for a hole
 * at a sheet's foot (measure/holes.js), and the one place to break this one would be between its rows and its card.
 */
const GRID_FIGURE = '.pe-grid';

/** What the last run found, by ctx: the piece's facts. */
const found = new WeakMap();

// ---------------------------------------------------------------- at enter: the registry's piece

/** A kind of box of the site's own, for the log: its tag and its first class. */
function kindOf(el) {
	const first = (el.getAttribute('class') || '').trim().split(/\s+/)[0];
	return first ? `${el.localName}.${first}` : el.localName;
}

/** The kinds of box known by name, as a selector: those a reader sees as one thing. */
function knownKinds(ctx) {
	const { sel } = ctx;
	return `${sel.docusaurus.admonition}, ${sel.docusaurus.details}, ${sel.docusaurus.tabPanel}, blockquote, table, ${sel.embeds.pseudocode}, figure`;
}

/** The boxes of those kinds that keepWhole judges. */
function keptBoxes(ctx, kinds) {
	// (An author's figure that holds no picture is text in a frame, an excerpt or a quotation: it is one
	// of these. A figure with a picture stays whole whatever its size; holes.js may draw it smaller.)
	return Array.from(ctx.text.querySelectorAll(kinds)).filter((box) => {
		if (box.closest(LEFT_OUT)) return false;
		return box.tagName !== 'FIGURE' || (!isOurs(box) && !box.querySelector(FIGURE_HAS_PICTURE));
	});
}

/**
 * The guard for a page set up at the wrong width: while the page is set up, the column keepWhole
 * reads must be as wide as the sheet's (the measure's textArea(), the whole px the frame sets as
 * --pe-area). When it is not (the article kept the window's width while the options step was open,
 * which css/print/_page.scss now prevents), every height read here is wrong and the sheets differ
 * from a direct print: logged as `column-width` with both widths. offsetWidth is a layout width, so a
 * transform does not matter; a column with no layout (0) is not judged. Returns the issue's data
 * or null.
 */
export function checkColumn(ctx) {
	const width = ctx.text.offsetWidth;
	if (!(width > 0)) return null;
	const column = textArea(ctx.options, readMargins(ctx.win, ctx.doc.documentElement)).w;
	if (Math.abs(width - column) <= COLUMN_SLACK) return null;
	const data = { width, column };
	ctx.log.issue('column-width', 'warn', data);
	return data;
}

/**
 * The first blocks in flow of the boxes that will be held whole, where they are not first children. Read only.
 *
 * Inside a box held whole the stylesheet asks every block but a FIRST CHILD for no break before it (see
 * _boxes.scss for why). What a box's first block in flow asks runs out to the box itself, and a first block in
 * flow need not be a first child: the columns the edition gives a table stand before its first row (a
 * `colgroup`, which takes no part in the flow), and so may anything a page or the edition takes off paper, an
 * absolute badge or a float. Then the row asked for no break before it, the table with it, and every such table
 * was tied to the block before: on a reference page of 150 small tables one behind the other the browser found
 * no place to break for six tables on end, went back to the last free one and left 68% of a sheet empty, 42% of
 * another (41 sheets for 39). The stylesheet lets a block that follows a `colgroup` go by itself; what else may
 * stand first without being in the flow only the layout knows, so those blocks are found here, down the chain
 * of first blocks (the wish runs out through each of them), and marked.
 *
 * One style is read for each level of each box, before the first mark is written. Words or an inline box that
 * come first end the chain: lines stand there, and no block's wish runs out past a line.
 */
function readForemost(ctx, boxes) {
	const { win, sel } = ctx;
	const found = [];
	const outOfFlow = (el, cs) => /^(colgroup|col)$/.test(el.localName) || cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed' || (Boolean(cs.float) && cs.float !== 'none');
	for (const box of boxes) {
		let at = box;
		for (let depth = 0; depth < FOREMOST_DEEP; depth += 1) {
			let first = null;
			let cs = null;
			let passed = false;
			for (const node of Array.from(at.childNodes)) {
				if (node.nodeType === 3 && /\S/.test(node.nodeValue || '')) break;
				if (node.nodeType !== 1) continue;
				cs = win.getComputedStyle(node);
				if (outOfFlow(node, cs)) {
					passed = true;
					continue;
				}
				first = node;
				break;
			}
			if (!first || /^inline/.test(cs.display)) break;
			// (an element without a box of its own asks nothing: its children are the box's)
			if (passed && cs.display !== 'contents' && (NO_BREAK_BEFORE.test(first.localName) || first.matches(sel.katex.display))) found.push(first);
			at = first;
		}
	}
	return found;
}

/**
 * Boxes. A short one stays whole on its sheet; a long one may break across two, since held whole
 * it would leave a hole at the foot of the sheet before it. Heights are compared as shares of the
 * column's width, so a zoom does not matter. Runs once the page is set as it will print: every
 * paper form and fitting rule has done its work (see the contract for its place). Short pieces of
 * running text are marked here too (solidTexts): they are told by their height as well.
 */
export const keepWhole = {
	id: 'boxes',
	order: 35,

	apply(ctx) {
		checkColumn(ctx);
		const across = ctx.text.getBoundingClientRect().width || 1;
		const margins = readMargins(ctx.win, ctx.doc.documentElement);
		const sheet = keepWholeRatio(margins);
		// (the sheet's text area on the paper in force, as a share of the column's width: what a listing is taller than)
		const area = textArea(ctx.options, margins);
		const tall = area.h / area.w;
		const limitOf = (box) => sheet * (box.localName === 'table' ? TABLE_WHOLE : KEEP_WHOLE);
		const kinds = knownKinds(ctx);
		const kept = keptBoxes(ctx, kinds);
		const shares = kept.map((box) => heightOf(ctx, box) / across);
		const grids = Array.from(ctx.text.querySelectorAll(GRID_FIGURE)).filter((box) => !box.closest(LEFT_OUT)).map((box) => ({ box, share: heightOf(ctx, box) / across }));
		// (read before the first mark is written: a mark asks the browser for the page's styles again)
		const listings = Array.from(ctx.text.querySelectorAll(ctx.sel.docusaurus.codeBlock)).filter((block) => !block.hasAttribute(MARKS.short));
		const lengths = listings.map((block) => block.getBoundingClientRect().height / across);
		// (the places a listing taller than a sheet opens at its head: see LISTING_WHOLE)
		const heads = listings.map((block, at) => (lengths[at] > tall ? Array.from(block.querySelectorAll(`[${HOLD}="${HEAD}"]`)) : []));
		const solid = readSolid(ctx, across, sheet);
		const site = readSite(ctx, across, (el) => el.matches(kinds));
		// (what will be held whole, known before the marks say so: its first blocks are read with the other styles)
		const foremost = readForemost(ctx, [...kept.filter((box, at) => shares[at] > 0 && shares[at] <= limitOf(box)), ...site.boxes.filter(({ el, share }) => share <= limitOf(el)).map(({ el }) => el)]);
		const marks = [];
		const counts = { whole: 0, tall: 0, solid: solid.length };
		/** Marks a box whole or free to break, and says which. */
		const judge = (box, share) => {
			const whole = share <= limitOf(box);
			ctx.ledger.attr(box, whole ? MARKS.whole : MARKS.tall, '');
			counts[whole ? 'whole' : 'tall'] += 1;
			return whole;
		};
		shares.forEach((share, at) => {
			if (!(share > 0)) return;
			const whole = judge(kept[at], share);
			marks.push({ el: ctx.log.el(kept[at]), mark: whole ? MARKS.whole : MARKS.tall, why: `${share.toFixed(3)} of the column's width ${whole ? 'is within' : 'is over'} ${limitOf(kept[at]).toFixed(3)}` });
		});
		for (const { box, share } of grids.filter((grid) => grid.share > limitOf(grid.box))) {
			judge(box, share);
			marks.push({ el: ctx.log.el(box), mark: MARKS.tall, why: `${share.toFixed(3)} of the column's width is over ${limitOf(box).toFixed(3)}` });
		}
		const most = sheet * LISTING_WHOLE;
		lengths.forEach((share, at) => {
			if (!(share > 0) || share > most) return;
			ctx.ledger.attr(listings[at], MARKS.short, '');
			marks.push({ el: ctx.log.el(listings[at]), mark: MARKS.short, why: `${share.toFixed(3)} of the column's width is within ${most.toFixed(3)}` });
		});
		heads.forEach((lines, at) => {
			if (!lines.length) return;
			for (const line of lines) ctx.ledger.attr(line, HOLD, null);
			marks.push({ el: ctx.log.el(listings[at]), mark: HOLD, why: `${lengths[at].toFixed(3)} of the column's width is over a sheet's ${tall.toFixed(3)}: ${lines.length} place${lines.length > 1 ? 's' : ''} at its head opened` });
		});
		if (marks.length) ctx.log.step('break-marks', 0, { piece: 'boxes', marks });
		writeSolid(ctx, solid);
		// The boxes of the site's own components: a deck has a thousand cards, so they are logged by kind.
		const own = new Map();
		for (const { el, drawn, share } of site.boxes) {
			const kind = kindOf(el);
			if (!own.has(kind)) own.set(kind, { kind, drawn, whole: 0, tall: 0 });
			own.get(kind)[judge(el, share) ? 'whole' : 'tall'] += 1;
		}
		const inside = writeSite(ctx, site);
		for (const el of foremost) ctx.ledger.attr(el, MARKS.foremost, '');
		if (foremost.length) ctx.log.step('break-marks', 0, { piece: 'foremost', [MARKS.foremost]: foremost.length });
		if (Object.keys(inside).length) ctx.log.step('break-marks', 0, { piece: 'site-boxes', limit: Number((sheet * KEEP_WHOLE).toFixed(3)), kinds: Array.from(own.values()), marks: inside });
		found.set(ctx, { ...counts, site: site.boxes.length });
	},

	facts: (ctx) => found.get(ctx) || null,
};

