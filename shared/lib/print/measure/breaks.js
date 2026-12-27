/**
 * measure/breaks.js: the marks the settle's rounds set from a measure: a heading with what follows
 * it, a main heading that opens a sheet, a ruled box's rule ending where its text ends, a listing's
 * frame ending where its lines end, a box's frame ending where its blocks end, the last sheet saved
 * by a tighter colophon. Every mark goes through ctx.ledger. __tests__/breaks.test.mjs,
 * heads-edges.test.mjs, listing-frames.test.mjs, box-frames.test.mjs.
 * (What stays together by marks set at enter is measure/keeps.js, for text, and measure/boxes.js, for
 * boxes; the marks' names are in measure/marks.js.)
 *
 * THE CONTRACT
 *   The calls for settle.js, which runs the rounds:
 *     planBreaks(ctx)                    what one settle's rounds share (which headings, and how
 *                                        much room each was given so far)
 *     readBreaks(ctx, plan, api, still)  inside a measure's layout: which h2 opens a sheet, which
 *                                        headings are left alone at a sheet's foot, which ruled
 *                                        boxes break with blank paper under their last line, which
 *                                        lines open a sheet inside a table drawn in a listing
 *                                        (measure/heads.js), which rules end or open a sheet, which
 *                                        listings a sheet cuts with rows of blank under their last line,
 *                                        which boxes of the site's own with blank under their last block
 *     writeBreaks(ctx, plan, seen, still, later)   the marks from what was read: { changed, marks }.
 *     resumePlan(plan)                      the plan of a page that carries its marks already
 *     repaintCuts(ctx, later)               the pictures of cut rules that writeBreaks left for later, the
 *                                        marks of rules at a sheet's edge (later.edges) and the frames of
 *                                        cut listings (later.frames) and of cut boxes (later.boxes).
 *     onlyBoxColours(later)              true where the frames left for later differ from those that stand in
 *                                        nothing but what they are drawn with (another tone)
 *     laterPaint(from)                   the `later` one settle keeps: a Map box -> picture of its cut rule,
 *                                        with `edges`, `frames` and `boxes` (a copy of `from`'s where given)
 *     paintedBoxes(later)                the boxes whose own style repaintCuts() will write
 *                                        `changed` counts only what moves something; `marks` lists
 *                                        each mark set or taken off with its reason, for the log
 *     tightenEnd(ctx, measureOnce)       gives up space above the colophon where that saves the
 *                                        last sheet: true when the colophon is tightened. A round gives
 *                                        it back where the last sheet has the room after all (spareTight)
 *     afterHead(ctx, heading, api)       what a heading holds: the next thing that draws (readBreaks
 *                                        asks it inside the layout; exported for its test)
 *   A mark set from a measure changes only what the next measure sees.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:1323-1333   afterHead
 *   print-poc.js:1335-1361   inkCol
 *   print-poc.js:1163-1199   ruleEnds: where a tab panel's rule is cut by a sheet
 *   print-poc.js:1209-1300   the room asked below a heading, and the heading that opens a sheet
 *   print-poc.js:1492-1507   tightenEnd
 *
 * HOW TO CHANGE IT
 *   Each kind of mark is one function here with its limit as a named constant. The stylesheet's
 *   rules for the marks are in shared/css/print (_headings, _dropdowns-tabs, _furniture).
 */

import { isOurs } from '../page.js';
import { filteredWalker } from '../paused.js';
import { drawingClips, holdsItsInk, notDisplayed, standsAbove } from './above.js';
import { readHeads, writeHeads } from './heads.js';
import { edgeHolds, footBefore } from './holes.js';
import { NEAR } from '../furniture/neighbours.js';
import { MARKS } from './marks.js';
import { rangeOf } from './paginate.js';
import { SITE } from './siteBoxes.js';

export { MARKS };

/** How often one heading is given more room below it before it is left alone. */
const NEED_TRIES = 4;

/** Px: a need up to this is shared by every heading followed by the same kind of thing. */
const NEED_SHARED = 160;

/** Px: shared needs are rounded up to a multiple of this. */
const NEED_STEP = 32;

/** Px a heading's first line may sit below a sheet's top and still open it (it cannot be helped by a need). */
const AT_TOP = 30;

/** Px within which an h2 counts as at the top of its sheet. */
const OPENS = 2;

/**
 * How often, in one numbering, a tab panel may lose the mark of a sheet's end in the very round after the one
 * that gave it before it is given it no more: the mark itself then changes the answer (writeBreaks).
 */
const TAB_END_FLIPS = 2;

/** Px of blank paper under a ruled box's last line on a sheet that make its rule worth cutting there. */
const RULE_BLANK = 4;

/**
 * A cut listing's frame ends under its last line on a sheet where at least so many of its rows would stand
 * empty under that line. A listing cut where it happens to meet the sheet's foot has less than a row there, and
 * its frame runs to the foot as every cut box's does; a row or more is blank left by lines that moved on whole
 * (a result table's last rows, a run the cut rules hold together, a wrapped line: fit/code.js > cutPlan), and
 * the frame ran on beside it, empty, for up to five rows (seen by eight readers on ten sheets of 1,274).
 */
const FRAME_ROWS = 1;

/** Px a row's height may be off where the empty rows are counted (a line's box against the line pitch). */
const FRAME_SLACK = 0.5;

/**
 * BOX FRAMES. A box of the site's own (a card, a tinted box: measure/siteBoxes.js) that goes on to the next
 * sheet is closed at the foot of the one it leaves (css/print/_boxes.scss), and the browser draws that piece
 * down to the sheet's foot whatever stands in it: where a block of the box moved on whole (a picture too tall
 * for what was left of the sheet), the frame ran on empty under the last line and was closed at the foot, a
 * third of a sheet of framed blank that read as a picture gone missing. With at least this much blank under
 * its last block on a sheet (px), a box's frame is drawn as a picture instead, piece by piece, and the piece
 * on such a sheet ends under its last block as the box's own end does. Less than that is what any cut leaves:
 * the frame runs to the foot as before.
 */
const BOX_BLANK = 40;

/** How deep a box's containers are followed to its last block on a sheet (inkEnd). */
const BOX_DEPTH = 10;

/** The displays whose children stand under one another in the page's order: what inkEnd() follows. */
const STACKS = new Set(['block', 'list-item', 'flow-root']);

/**
 * How far below a frame's early end something the box shows on that sheet may reach before the frame is taken for
 * drawn across it (px): a letter's box against its line's, a code's padding in a line of text (overhangs).
 */
const BOX_SLACK = 4;

/** The stylesheet's names for what a listing's frame is drawn with (css/print/_code.scss): its rule, its fill, the rule's width. */
const FRAME_LINE = 'var(--pe-frame-line)';
const FRAME_GROUND = 'var(--pe-frame-ground)';
const FRAME_WIDTH = 'var(--pe-frame-w)';

/**
 * THE FOOT ALONE. A listing's code can fit a sheet where the rule under it does not, by less than the rule is
 * thick; where the lines stay together and the label above is held to them, the one place left to the browser to
 * cut is before the frame's foot (a block of the flow: css/print/_code.scss), and it takes that rather than
 * part the label from its listing. The listing then stood open at the foot of its sheet, as if it went on,
 * and the next sheet opened with 6 px of frame and nothing in it (the public window-functions page, everything
 * open, the site's face: sheets 34 and 67 of 71). The layout is the best there is, so only what is drawn changes:
 * the frame is closed on the sheet that shows the last line, with a rule across at its piece's end, and the
 * piece that shows no line gets no paint (framePaint, `over`). The mark's value says so to the stylesheet,
 * which then draws nothing with the foot's own box.
 */
const FRAME_OVER = 'over';

/** The size of the layer that closes a frame across: by it a picture that closes is told from one that does not (closesFrame). */
const FRAME_CLOSE = `100% ${FRAME_WIDTH}`;

/** True for a frame's picture that closes the frame before the listing's end (framePaint, `over`). */
function closesFrame(paint) {
	return typeof paint === 'string' && paint.includes(` / ${FRAME_CLOSE} `);
}

/**
 * Px below a sheet's edge where a cut rule starts again on the next sheet. Chrome's PDF draws the
 * rule's picture (a background on a box that breaks) as an image of 1 pt rows, so a restart right on
 * the edge shared a row with the sheet's foot and printed a 1 px piece of rule there, under the
 * blank stretch. 1.5 pt clear of the edge, as the edition keeps its other ink, it is on the next
 * sheet only; the rule there starts at most 2 pt below the sheet's first line's top.
 */
export const RULE_SEAM = 2;

/** The rules a sheet's edge takes the paint from: an author's rule, the references' block, whose title carries one, and the colophon's hair. */
const EDGE_RULES = 'hr, .pe-end, .pe-colophon';

/**
 * The colophon is tightened only when the last sheet is at most this full: what a last box held whole (a third of
 * a sheet at most: boxes.js), the heading that goes with it and the closing lines fill. (At 0.34 the end of a
 * page's last card, a quotation held whole, came with the closing lines to 41%: a fourth sheet for them, and the
 * third 39% empty, for want of the 11pt.)
 */
const TIGHT_FILL = 0.55;

/**
 * What tightening gives, in pt: the space above the colophon goes from 20pt to 9pt (the two margin-top rules
 * of .pe-colophon in shared/css/print/_furniture.scss; __tests__/breaks.test.mjs reads them and fails when
 * this number is no longer their difference).
 */
export const TIGHT_GIVE_PT = 11;

/** How far the room read at a sheet's foot may be off (px): a glyph's box against its line's. */
const ROOM_SLACK = 4;

/**
 * The colophon gets its space back where this share of the last sheet is free besides it: what still moves after
 * that (a picture given back a little of its size, a heading sent over) then does not cost the sheet again.
 */
const SPARE_ROOM = 0.1;

/**
 * What the last tightening of an enter changed (writeTight): ctx -> { colophon, gives, was: [[element, its own
 * margin, priority]] }. It stands where the colophon carries the mark: a roll-back takes the mark, not this.
 */
const TIGHTENED = new WeakMap();

/** How many pieces of text before the last sheet are looked at for the lowest one of the sheet before. */
const ROOM_TEXTS = 60;

/** The colophon (furniture/colophon.js). */
const COLOPHON = '.pe-colophon';

/** What draws without a letter: an element whose box is its ink (inkCol). */
const INK_BOX = 'img, svg, canvas, video, iframe, object, embed, hr, input, button, select, textarea';

/**
 * The names of a set's tabs, which the edition puts over each panel (forms/tabs.js): a label, no ink of the panel's.
 * A heading with nothing but them under it stands alone at a sheet's foot.
 */
const TAB_NAMES = '.pe-tabs-strip';

/** Tags that are no component of a site's own: a heading followed by one shares no need with others. */
const PLAIN_KIND = /^(P|UL|OL|PRE|TABLE|BLOCKQUOTE|H[1-6])$/;

/** A heading's tag. */
const HEADING_TAG = /^H[1-6]$/;

// ---------------------------------------------------------------- while settling

/**
 * What follows a heading: the next thing in the page that draws something. Nothing, when that is
 * the next section's own heading (same level or higher): two sections' headings are not held together.
 * Read inside a measure's layout (`api`): a sibling that draws nothing is passed over. An empty
 * anchor an author sets between a heading and its text was taken for what follows: it has no ink,
 * so the heading was never judged alone, and the browser's own keep (break-after) held the heading
 * to the anchor only, so the heading stayed at a sheet's foot with its text on the next sheet.
 * A heading the edition marked as having nothing under it (furniture/neighbours.js: what follows is left
 * out of the print, or is a heading of its own) holds nothing either.
 */
export function afterHead(ctx, heading, api) {
	if (heading.hasAttribute(NEAR.bare)) return null;
	const level = Number(heading.tagName.slice(1));
	for (let holder = heading; holder && holder !== ctx.text; holder = holder.parentElement) {
		for (let next = holder.nextElementSibling; next; next = next.nextElementSibling) {
			if (ctx.win.getComputedStyle(next).display === 'none' || drawsNothing(ctx, api, next)) continue;
			if (HEADING_TAG.test(next.tagName) && Number(next.tagName.slice(1)) <= level) return null;
			return next;
		}
	}
	return null;
}

/** True for an element that draws nothing where it stands: no box with an area, no letter and no picture in it. */
function drawsNothing(ctx, api, el) {
	if (Array.from(el.getClientRects()).some((r) => r.width > 0 && r.height > 0)) return false;
	return inkCol(ctx, api, el) === null;
}

/**
 * True for what bears `hidden` and is not on paper either. The attribute alone does not say it: a tab's panel bears it
 * until its tab is opened, and stands on paper with it where every tab prints. Passed over there, a set open on a late
 * tab began, for the heading over it, with the panel of that tab: the heading left a sheet that had room for it and the
 * first panels, and went over to the open one (up to nine tenths of the sheet blank).
 */
function isKeptBack(ctx, node) {
	if (!node.hasAttribute('hidden')) return false;
	const { display, contentVisibility } = ctx.win.getComputedStyle(node);
	return display === 'none' || contentVisibility === 'hidden';
}

/** The sheet (counted from 0) on which an element first draws anything: its first letter or its first picture. */
function inkCol(ctx, api, el) {
	const { doc, sel } = ctx;
	const range = rangeOf(ctx);
	const at = (node) => {
		if (node.nodeType === 3) {
			const i = node.nodeValue.search(/\S/);
			if (i < 0) return null;
			range.setStart(node, i);
			range.setEnd(node, i + 1);
			const r = Array.from(range.getClientRects()).filter((x) => x.height > 0)[0];
			return r ? api.colOfX(r.left) : null;
		}
		if (!node.matches(INK_BOX)) return null;
		const box = Array.from(node.getClientRects()).filter((x) => x.height > 0 && x.width > 0)[0];
		return box ? api.colOfX(box.left) : null;
	};
	const first = at(el);
	if (first !== null) return first;
	const silent = `${sel.katex.mathml}, style, script, template, ${TAB_NAMES}`;
	const walker = filteredWalker(doc, el, 1 | 4, (node) => (node.nodeType === 3 || !(node.matches(silent) || isKeptBack(ctx, node)) ? 1 : 2));
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const col = at(node);
		if (col !== null) return col;
	}
	return null;
}

/** The ruled boxes whose rule may be cut where a sheet ends: dropdowns, quotations and tab panels. */
function ruledBoxes(ctx) {
	const { sel } = ctx;
	return `${sel.docusaurus.details}, blockquote, ${sel.docusaurus.tabs} ${sel.docusaurus.tabPanel}`;
}

/**
 * Where a ruled box (a set of tab panels, a collapsed section printed open, a quote) runs on to the
 * next sheet, its rule is to end where its last line on the sheet ends. A box split between two
 * sheets is drawn to the foot of the first, rule and all, so when what comes next in it moves whole
 * to the next sheet, the rule ran on beside blank paper (up to a quarter of a sheet). Read inside
 * the layout: a tab panel whose next shown panel opens a later sheet goes into `ends`; a box that
 * breaks with blank paper under its last line goes into `cuts`, with its rule painted as a picture
 * that leaves those stretches out. A broken box's picture runs on from sheet to sheet as if the box
 * were whole, so the stretches are counted down the box's pieces.
 * A BOX THAT ENDS IN AN AUTHOR'S RULE (`---` as the last thing in a tab's panel, a dropdown, a quotation)
 * which a sheet's edge takes the paint from (`edges`, as readEdges() found them: it parts nothing there and
 * draws nothing). The rule keeps its box and its space, which are the box's own, and the box's bar ran on
 * beside them: 22 px beside blank paper under the last line where the rule ends a sheet, and where the rule
 * opens one, a stub of 17 px at the sheet's head with nothing beside it (17 and 3 panels of a long public page
 * printed open). Such a box is cut on its last piece too, and where it stands on one sheet: its bar ends
 * under its last line. Only the paint, so nothing moves. (With the rule's box taken out by the stylesheet
 * instead, tried, a panel ended higher and its sheet read emptier: on that page in large type, holes to close
 * that were none before, and the settle took 6.4 s for 2.5 s.)
 * The last THING in the box (closedBy): the rule may stand boxes further in, as in a dropdown the theme
 * draws, whose contents are two boxes in, or in a quotation that ends a quotation; with words after it the box
 * ends in those, and is no such box. And a box that ends in such a rule is no ink of a box it stands in: it
 * holds the rule's room in its own box, and the outer bar ran on beside that room (only what is in it is read).
 * And ANY author's rule that a sheet's edge takes the paint from is no ink of its box, wherever it stands in
 * it: where a box goes on to the next sheet after such a rule, its bar was drawn down to the rule's own foot
 * where the rule has a height of its own (the edition's stylesheet gives it none: made-up pages only).
 */
function ruleEnds(ctx, api, ends, cuts, colours = new Map(), edges = null) {
	const { win, sel, text: md } = ctx;
	const range = rangeOf(ctx);
	// (the column of a box, with the window's place read once: nothing in here moves the page)
	const col = typeof api.cols === 'function' ? api.cols() : api.colOfX;
	// (measure/above.js: a box that stands whole above the foot known in its column is not read; a page that
	// stays wider than its sheets is read whole)
	const held = api.cut ? null : holdsItsInk(ctx, api.loose);
	// (every box that ends in an author's rule which a sheet's edge takes the paint from, with that rule)
	const closed = closedBy(md, edges);
	for (const panel of Array.from(md.querySelectorAll(`${sel.docusaurus.tabs} ${sel.docusaurus.tabPanel}`))) {
		const rs = panel.getClientRects();
		let next = panel.nextElementSibling;
		while (next && !next.getClientRects().length) next = next.nextElementSibling;
		if (rs.length && next && next.matches(sel.docusaurus.tabPanel) && col(next.getClientRects()[0].left) > col(rs[rs.length - 1].left)) ends.push(panel);
	}
	for (const box of Array.from(md.querySelectorAll(ruledBoxes(ctx)))) {
		const rs = Array.from(box.getClientRects()).filter((r) => r.height > 0);
		// (the author's rule that ends the box and draws nothing at its sheet's edge: A BOX THAT ENDS IN AN AUTHOR'S RULE)
		const closing = closed.get(box) || null;
		if (rs.length < (closing ? 1 : 2) || isOurs(box)) continue;
		const cs = win.getComputedStyle(box);
		if (cs.borderLeftStyle !== 'solid' || !(Number.parseFloat(cs.borderLeftWidth) > 0)) continue;
		// the foot of what the box shows on each sheet: its lines, and every box in it that ends there
		// (a piece that runs on to the next sheet is itself drawn to the foot, so it does not count)
		const foot = rs.map((r) => r.top);
		// (the piece of the box on a sheet: the first one in that column)
		const sheets = rs.map((f) => col(f.left));
		const note = (r) => {
			const k = sheets.indexOf(col(r.left));
			if (k >= 0 && r.height > 0) foot[k] = Math.max(foot[k], r.bottom);
		};
		const room = (r) => {
			const c = col(r.left);
			if (col(r.right) !== c) return NaN;
			const k = sheets.indexOf(c);
			return k < 0 ? Infinity : foot[k] - r.bottom;
		};
		// (Every text and every box in it was read, a formula's and a listing's words among them: on a page of
		// formulas the rules were a fifth of a count. Its boxes are gone through last first, and one that stands
		// above the foot known on its sheet is passed over with all that is in it.)
		const read = (element) => {
			const kids = element.childNodes;
			for (let at = kids.length - 1; at >= 0; at -= 1) {
				const node = kids[at];
				if (node.nodeType === 3) {
					if (!/\S/.test(node.data)) continue;
					range.selectNodeContents(node);
					Array.from(range.getClientRects()).forEach(note);
					continue;
				}
				if (node.nodeType !== 1) continue;
				// (an author's rule that a sheet's edge takes the paint from draws nothing, wherever it stands in the box)
				if (edges && node.localName === 'hr' && edges.has(node)) continue;
				// (a box that ends in such a rule holds the rule's room in its own box: only what is in it is ink)
				if (closed.has(node)) {
					read(node);
					continue;
				}
				const all = node.getClientRects();
				// (what is not displayed draws nothing, and nothing in it does: measure/above.js > notDisplayed)
				if (!all.length && notDisplayed(win, node)) continue;
				const own = Array.from(all).filter((r) => r.height > 0);
				if (own.length) note(own[own.length - 1]);
				// (a drawing that clips what it draws is all in its own box, noted above: measure/above.js > drawingClips)
				if (node.localName === 'svg' && drawingClips(win, node)) continue;
				if (held && held(node) && standsAbove(node, all, room)) continue;
				read(node);
			}
		};
		read(box);
		// (the rule's own colour: a box already cut shows none. The mark is off for this one read and
		// back at once, as the prototype reads it; the ledger's record of it is untouched. Asked once in a
		// numbering and kept (`colours`, the plan's): with the mark off and on again the browser works the
		// box's style out anew, and no round of a numbering changes a rule's colour. On the heaviest page of
		// the public site that was 17 ms of a count, every box asked in every round.)
		let color = colours.get(box);
		if (color === undefined) {
			const was = box.hasAttribute(MARKS.cut);
			if (was) box.removeAttribute(MARKS.cut);
			color = win.getComputedStyle(box).borderLeftColor;
			if (was) box.setAttribute(MARKS.cut, '');
			colours.set(box, color);
		}
		const paint = cutPaint(color, cs.borderLeftWidth, rs.map((r, k) => ({ top: r.top, height: r.height, foot: foot[k] })), Boolean(closing));
		if (paint) cuts.push({ box, paint });
	}
}

/**
 * The boxes that end in an author's rule which a sheet's edge takes the paint from (`edges`): a Map from each
 * to that rule. The rule is the last thing in such a box: at every level from the rule up to the box nothing
 * comes after, no element and no words (ruleEnds > A BOX THAT ENDS IN AN AUTHOR'S RULE). A handful of rules on
 * a page at the most, each asked up its own boxes once.
 */
function closedBy(root, edges) {
	const closed = new Map();
	if (!edges) return closed;
	for (const rule of edges.keys()) {
		if (rule.localName !== 'hr') continue;
		for (let one = rule; one.parentElement && one !== root; one = one.parentElement) {
			let more = false;
			for (let next = one.nextSibling; next && !more; next = next.nextSibling) more = next.nodeType === 1 || (next.nodeType === 3 && /\S/.test(next.data));
			if (more) break;
			closed.set(one.parentElement, rule);
		}
	}
	return closed;
}

/**
 * The picture a cut rule is painted with: the rule's colour down the box, as if the box were whole,
 * with the blank stretch of each piece left out, from 1 px below the piece's last line to RULE_SEAM
 * past the piece's end. `pieces`: the box's piece on each sheet in order, { top, height, foot } in px
 * (foot: the bottom of the last line it shows there; a piece that shows nothing has its foot at its top, and
 * gets no paint at all). Null when no piece has blank paper to leave out. The last piece ends with the box
 * and is left whole, but for `last`: then it is cut like any other (ruleEnds > A BOX THAT ENDS IN AN AUTHOR'S
 * RULE), and a box of one piece can be. No layer is written without a
 * height: a size under nothing makes the whole picture unreadable to the browser, and as a cut box shows no
 * border of its own, its rule was then gone on every sheet.
 * One solid layer for each stretch that is painted, not one gradient with stops to transparent: Chrome's
 * PDF draws a layer of one colour as one filled rectangle with exact edges, and writes a gradient with
 * hard stops through a soft mask that smears every stop over three rows of the picture (1.4 px), which
 * left a pale band of the rule at the foot of the sheet before a cut (by test, 200 dpi).
 */
export function cutPaint(color, width, pieces, last = false) {
	let top = 0;
	let from = 0; // where the stretch being painted starts
	let cut = false;
	const layers = [];
	const layer = (start, end) => {
		if (end > start) layers.push(`linear-gradient(${color}, ${color}) 0 ${start}px / ${width} ${end - start}px no-repeat border-box`);
	};
	pieces.forEach((r, k) => {
		// (1pt below the last line, then blank to the piece's end; the last piece ends with the box, but for `last`)
		const closes = k === pieces.length - 1;
		if ((!closes || last) && r.top + r.height - r.foot > RULE_BLANK) {
			// (a piece that shows nothing is blank from its top: the paint ends where the piece before it does)
			layer(from, r.foot > r.top ? Math.round(top + r.foot - r.top + 1) : Math.floor(top));
			from = Math.ceil(top + r.height) + RULE_SEAM;
			cut = true;
		}
		top += r.height;
	});
	if (!cut) return null;
	// (after a last piece that is cut this is one px past the box's end, where nothing is drawn: there is always a layer)
	layer(from, Math.max(from + 1, Math.ceil(top)));
	return layers.join(', ');
}

/**
 * The listings a sheet cuts with rows of blank under their last line there, and the picture each one's frame
 * is drawn with: a Map listing -> picture (framePaint). Read inside the layout. A listing's lines stand in the
 * page's order, so the last line of each piece is found by halving, a handful of boxes a piece: a page of a
 * thousand listings is read as fast as one of ten, and one that no sheet cuts costs the one look at its pieces.
 * A line that is taken out (a blank line that became space above the next one: fit/code.js) has no box and is
 * stepped over.
 * The Map carries `stops` as well, for the boxes such a listing stands in (boxEnds): listing -> Map sheet -> the
 * y its frame ends at there, for each sheet on which it ends under lines of its own before the foot.
 */
function frameEnds(ctx, plan, api) {
	const frames = new Map();
	frames.stops = new Map();
	for (const listing of plan.listings) {
		const rs = Array.from(listing.getClientRects()).filter((r) => r.height > 0);
		if (rs.length < 2) continue;
		const lines = Array.from(listing.querySelectorAll(ctx.sel.prism.line));
		const boxes = new Map();
		let row = Infinity;
		const boxesOf = (i) => {
			if (!boxes.has(i)) {
				boxes.set(i, Array.from(lines[i].getClientRects()).filter((r) => r.height > 0));
				for (const r of boxes.get(i)) row = Math.min(row, r.height);
			}
			return boxes.get(i);
		};
		/** The last line that starts on sheet `col` or before it; -1 for none. */
		const lastOn = (col) => {
			let lo = 0;
			let hi = lines.length - 1;
			let found = -1;
			while (lo <= hi) {
				const mid = (lo + hi) >> 1;
				let at = mid;
				while (at >= lo && !boxesOf(at).length) at -= 1;
				if (at < lo) lo = mid + 1;
				else if (api.colOfX(boxesOf(at)[0].left) <= col) {
					found = at;
					lo = mid + 1;
				} else hi = at - 1;
			}
			return found;
		};
		let end = lines.length - 1;
		while (end >= 0 && !boxesOf(end).length) end -= 1;
		if (end < 0) continue;
		// (the pieces after the sheet of the last line show no line: the frame's foot alone went over, FRAME_OVER)
		const closing = boxesOf(end)[boxesOf(end).length - 1];
		let over = 0;
		while (over < rs.length - 1 && api.colOfX(rs[rs.length - 1 - over].left) > api.colOfX(closing.left)) over += 1;
		const tail = rs.length - 1 - over;
		// (how far the frame's foot stands under the listing's last line: so far under the last line of each sheet it ends)
		const under = Math.max(0, rs[tail].bottom - closing.bottom);
		const pieces = rs.map((r, k) => {
			if (k === tail) return { top: r.top, height: r.height, foot: r.bottom };
			if (k > tail) return { top: r.top, height: r.height, foot: r.top };
			const col = api.colOfX(r.left);
			const i = lastOn(col);
			// (nothing of it on this sheet: its foot is its top)
			if (i < 0) return { top: r.top, height: r.height, foot: r.top };
			const own = boxesOf(i);
			// (a line that runs on to the next sheet fills this one to its foot)
			if (api.colOfX(own[own.length - 1].left) > col) return { top: r.top, height: r.height, foot: r.bottom };
			const here = own.filter((x) => api.colOfX(x.left) === col);
			return { top: r.top, height: r.height, foot: here.length ? Math.max(...here.map((x) => x.bottom)) : r.top };
		});
		const paint = framePaint(pieces, { under, row, over });
		if (!paint) continue;
		frames.set(listing, paint);
		const early = new Map();
		frameStops(pieces.slice(0, tail + 1), { under, row }).forEach((stop, k) => {
			// (a piece that shows no line gets no paint at all: where a box around it ends there is not the listing's to say)
			if (stop !== null && pieces[k].foot > pieces[k].top) early.set(sheetOfBox(api, rs[k]), stop);
		});
		frames.stops.set(listing, early);
	}
	return frames;
}

/**
 * Where each piece of a cut listing's frame ends before its sheet's foot: for each of `pieces` (framePaint says
 * what they are) the y its frame ends at, `under` px below the last line the piece shows (the piece's top where
 * it shows none), or null where the piece is the last or has less than FRAME_ROWS rows of blank there. All null
 * where the row is not known.
 */
export function frameStops(pieces, { under = 0, row = 0 } = {}) {
	if (!(row > 0) || !Number.isFinite(row)) return pieces.map(() => null);
	const least = FRAME_ROWS * row - FRAME_SLACK;
	return pieces.map((r, k) => {
		const end = r.foot > r.top ? r.foot + under : r.top;
		return k < pieces.length - 1 && r.top + r.height - end >= least ? end : null;
	});
}

/**
 * The picture a cut listing's frame is drawn with where it must end before a sheet's foot: its fill and its
 * two side rules down the listing as if it were whole, stretch by stretch, each a solid layer (cutPaint says
 * why solid). A stretch ends `under` px below the last line a sheet shows (as far as the frame's own foot
 * stands under the listing's last line) and is open there, with no rule across, as every box a sheet cuts is;
 * the next starts RULE_SEAM past the sheet's edge. `pieces`: the listing's piece on each sheet in order,
 * { top, height, foot } in px (foot: the bottom of the last line it shows there; a piece that shows nothing has
 * its foot at its top and gets no paint). `row`: the height of one line. Null where no piece but the last has
 * FRAME_ROWS rows of blank under its last line, and where the row is not known.
 * `over`: so many pieces at the listing's end show none of its lines (FRAME_OVER: the frame's foot went over a
 * sheet's edge alone). The picture then ends with the piece before them, never a px past it, and is CLOSED
 * there: one more layer, the rule across, as thick as the side rules, at the last stretch's end (square
 * corners: a layer is a rectangle). The pieces that show no line get no paint. Such a listing always has a
 * picture, whether or not a sheet leaves rows of blank.
 * The colours are the stylesheet's own names, not values: under another tone or ink the picture stands as it
 * is. The rule across the listing's head and foot, and its round corners, are not in the picture: two boxes
 * of the stylesheet's draw them (css/print/_code.scss says why a picture cannot).
 */
export function framePaint(pieces, { under = 0, row = 0, over = 0 } = {}) {
	const shown = over > 0 ? pieces.slice(0, Math.max(1, pieces.length - over)) : pieces;
	const closed = shown.length < pieces.length;
	const stops = frameStops(shown, { under, row });
	if (!closed && stops.every((stop) => stop === null)) return null;
	let top = 0;
	let from = 0;
	const stretches = [];
	const stretch = (start, end) => {
		if (end > start) stretches.push([start, end]);
	};
	shown.forEach((r, k) => {
		if (stops[k] !== null) {
			stretch(from, r.foot > r.top ? Math.round(top + stops[k] - r.top) : Math.floor(top));
			from = Math.ceil(top + r.height) + RULE_SEAM;
		}
		top += r.height;
	});
	// (a frame that is closed ends inside its last piece: a px past it stood on the sheet that shows no line)
	stretch(from, Math.max(from + 1, closed ? Math.floor(top) : Math.ceil(top)));
	const layer = (color, x, width, [start, end]) => `linear-gradient(${color}, ${color}) ${x} ${start}px / ${width} ${end - start}px no-repeat border-box`;
	const last = stretches[stretches.length - 1];
	return [
		...stretches.flatMap((one) => [layer(FRAME_LINE, '0', FRAME_WIDTH, one), layer(FRAME_LINE, '100%', FRAME_WIDTH, one)]),
		...(closed ? [`linear-gradient(${FRAME_LINE}, ${FRAME_LINE}) 0 calc(${last[1]}px - ${FRAME_WIDTH}) / ${FRAME_CLOSE} no-repeat border-box`] : []),
		...stretches.map((one) => layer(FRAME_GROUND, '0', '100%', one)),
	].join(', ');
}

/**
 * Inside a layout: how far down sheet `col` the last thing that `box` shows there reaches (px as the layout has
 * them: the bottom of that block's own box, or of its last line of words); false where it shows nothing there;
 * null where that cannot be told for certain, or where what it shows runs on over the sheet's foot (the piece
 * is then as full as it gets).
 * Followed from the box inwards: its last child that starts on the sheet or before (lastShown); where that child
 * itself goes on to the next sheet, the child's own last child that does, and so on, as long as each is a
 * container of blocks that stand under one another in the page's order. Where the last thing is a line of words
 * (a paragraph that goes on, whose next lines went over with what they must stay with; words of a container's
 * own under its last block), the lines on the sheet say where it ends (linesEnd). Anything else is null, since a
 * frame closed too early would be drawn across what the box still shows: a child that floats, a table, children
 * side by side. A child out of the flow is stepped over, and so is a rule the sheet's foot takes the paint from
 * (`edges`, as readEdges() found them: it takes its room and draws nothing, and a frame ended under it stood a
 * rule's room too low).
 * What goes on to the next sheet and ends early on this one by the engine's own doing ends there for the box as
 * well. A box of the site's own inside the box: where its own frame is drawn to (`ends`: box -> Map sheet -> the
 * y its frame ends at early, as boxEnds() found it; so the inner boxes are read first). A listing: where its
 * frame ends under its last line (`early.frames`: listing -> Map sheet -> y, frameEnds). A quotation, a dropdown
 * or a tab panel whose bar ends under its last line (`early.bars`, ruleEnds) is followed like a container that
 * draws nothing. Without an early end each of them runs to the foot, as any other container with a rule or a
 * ground of its own does.
 * The answer is where the frame would stand closed over that block were the containers it stands in closed
 * there too: under the block comes what each container that goes on shows under its own last block at its own
 * end (tailOf: its padding, its rule, a margin it keeps inside), so the box ends on this sheet as it would end
 * had it ended here. (Read at the block alone, a card whose text stands in a padded part of its own was closed
 * right under the words.) What the box itself shows under its last block is the caller's to add.
 */
function inkEnd(ctx, api, box, col, ends, edges = null, early = NONE_EARLY) {
	let node = box;
	let around = ctx.win.getComputedStyle(box);
	let tails = 0;
	for (let depth = 0; depth < BOX_DEPTH; depth += 1) {
		if (!STACKS.has(around.display) || inColumns(around)) return null;
		const found = lastShown(ctx, api, node, col, edges);
		if (!found) return found;
		if (found === LINES) {
			const foot = linesEnd(ctx, api, node, col);
			return typeof foot === 'number' ? foot + tails : foot;
		}
		const { last, rects, style } = found;
		if (sheetOfBox(api, rects[rects.length - 1]) <= col) {
			let foot = -Infinity;
			for (const r of rects) if (sheetOfBox(api, r) === col) foot = Math.max(foot, r.bottom);
			return Number.isFinite(foot) ? foot + tails : false;
		}
		if (last.hasAttribute(SITE.box)) {
			const own = ends.get(last);
			return own && own.has(col) ? own.get(col) + tails : null;
		}
		if (last.matches(ctx.sel.docusaurus.codeBlock)) {
			// (a listing that goes on fills the sheet, unless its next lines went over together and its own frame ends under its last line here)
			const own = early.frames.get(last);
			return own && own.has(col) ? own.get(col) + tails : null;
		}
		// (a container with a rule or a ground of its own that goes on is drawn to the sheet's foot: a note in a card.
		// Not one whose bar the engine itself ends under its last line: it draws nothing below that)
		if (drawsOwn(style) && !barEnds(early, last, style)) return null;
		const tail = tailOf(ctx, api, last, edges);
		if (tail === null) return null;
		tails += tail;
		node = last;
		around = style;
	}
	return null;
}

/** lastShown()'s answer for a line of words: the last thing the node shows is no block of its own. */
const LINES = Object.freeze({ lines: true });

/** inkEnd()'s and sticksOut()'s `early` where nothing else is known to end early: no bars, no listings' frames. */
const NONE_EARLY = Object.freeze({ bars: new Set(), frames: new Map() });

/**
 * The sheet a box of the layout stands on, by its middle: a box that hangs out to the left of the text (a
 * negative margin) starts left of its sheet's column, and by its left edge it was taken for the sheet before.
 * (Of a box wider than the sheet, the middle of its first sheet's width: it runs out to the right.)
 */
function sheetOfBox(api, r) {
	return api.colOfX(r.left + Math.min(r.width || 0, api.W || Infinity) / 2);
}

/** True for a box whose children are set in columns of its own: they stand beside one another. */
function inColumns(cs) {
	return (cs.columnCount && cs.columnCount !== 'auto') || (cs.columnWidth && cs.columnWidth !== 'auto');
}

/** True where a box draws a rule on `side` ('Top', 'Right', 'Bottom', 'Left'). */
function ruled(cs, side) {
	const kind = cs[`border${side}Style`];
	return Boolean(kind) && kind !== 'none' && kind !== 'hidden' && (Number.parseFloat(cs[`border${side}Width`]) || 0) > 0 && !noColour(cs[`border${side}Color`]);
}

/** True where a box draws something round itself that no colour of its rule or ground takes off: a shadow, an outline. */
function drawsRound(cs) {
	if (cs.boxShadow && cs.boxShadow !== 'none') return true;
	return Boolean(cs.outlineStyle) && cs.outlineStyle !== 'none' && (Number.parseFloat(cs.outlineWidth) || 0) > 0;
}

/** True for a box that draws something of its own around or under what it holds: a rule, a ground, a shadow, an outline. */
function drawsOwn(cs) {
	if (!noColour(cs.backgroundColor)) return true;
	if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
	return drawsRound(cs) || ['Top', 'Right', 'Bottom', 'Left'].some((side) => ruled(cs, side));
}

/**
 * True for a ruled box whose bar this look ends under its last line on a sheet (`early.bars`: a quotation, a
 * dropdown or a tab panel that goes on with blank under its last line, ruleEnds) and that draws nothing else
 * which would run down to the foot. Its bar is then a picture that ends with its lines, and the mark that
 * carries the picture takes the box's own ground (css/print/_dropdowns-tabs.scss): under its last line there
 * is nothing. A rule across its head or foot or down its other side, a shadow and an outline stay, and run on.
 */
function barEnds(early, el, cs) {
	return early.bars.has(el) && !drawsRound(cs) && !['Top', 'Right', 'Bottom'].some((side) => ruled(cs, side));
}

/**
 * The last thing `node` shows in the page's order that starts on sheet `col` or before (any sheet where `col` is
 * Infinity). A child that takes a place in the flow as a block: { last, rects, style }. A line of words: LINES
 * (words of the node's own, or a child that stands in a line; how far down they reach is linesEnd's to say).
 * False where it shows nothing there; null where that cannot be told from its children's boxes (a child that
 * floats). Asked from the node's end backwards, so nothing above its last thing is looked at: words of the
 * node's own between its blocks stand above the block that follows them. A child without a box whose children
 * stand in its place (display: contents; the engine itself takes the box from the bare wrappers of a card with
 * a closing row, measure/siteBoxes.js, and before this no such card ever ended early) is asked as if they were
 * the node's own. A child out of the flow is stepped over, and so is a rule the sheet's foot takes the paint
 * from.
 */
function lastShown(ctx, api, node, col, edges) {
	for (let kid = node.lastChild; kid; kid = kid.previousSibling) {
		if (kid.nodeType === 3) {
			if (!/\S/.test(kid.nodeValue)) continue;
			const range = rangeOf(ctx);
			if (!range) return null;
			range.selectNodeContents(kid);
			const lines = Array.from(range.getClientRects());
			// (words nobody can say the line of: it cannot be told)
			if (!lines.length) return null;
			const first = lines.find((r) => r.height > 0);
			if (first && sheetOfBox(api, first) <= col) return LINES;
			continue;
		}
		if (kid.nodeType !== 1) continue;
		const rects = kid.getClientRects();
		if (!rects.length) {
			// (no box of its own: nothing to see, unless what is in it stands in its place)
			if (kid.firstChild && ctx.win.getComputedStyle(kid).display === 'contents') {
				const inside = lastShown(ctx, api, kid, col, edges);
				if (inside !== false) return inside;
			}
			continue;
		}
		if (sheetOfBox(api, rects[0]) > col) continue;
		if (edges && edges.get(kid) === 'foot') continue;
		const style = ctx.win.getComputedStyle(kid);
		if (style.position === 'absolute' || style.position === 'fixed') continue;
		if (style.float !== 'none' || style.display === 'contents') return null;
		if (String(style.display).startsWith('inline')) {
			// (an empty element in a line shows nothing and makes no line of its own: a line break, an anchor nobody sees)
			if (style.display === 'inline' && !Array.from(rects).some((r) => r.width > 0)) continue;
			return LINES;
		}
		return { last: kid, rects, style };
	}
	return false;
}

/**
 * What a container shows under its last block at its own end, px: from that block's foot to the container's (its
 * padding and rule there, and the block's margin where the container keeps it inside). One that ends with a line
 * of words has its own padding and rule under that line, and nothing else. Null where that cannot be told: no
 * block, or one that ends on another sheet than the container.
 */
function tailOf(ctx, api, node, edges) {
	const own = node.getClientRects();
	const found = lastShown(ctx, api, node, Infinity, edges);
	if (!own.length || !found) return null;
	if (found === LINES) {
		const cs = ctx.win.getComputedStyle(node);
		return (Number.parseFloat(cs.paddingBottom) || 0) + (Number.parseFloat(cs.borderBottomWidth) || 0);
	}
	const end = own[own.length - 1];
	const foot = found.rects[found.rects.length - 1];
	if (sheetOfBox(api, foot) !== sheetOfBox(api, end)) return null;
	return Math.max(0, end.bottom - foot.bottom);
}

/**
 * Inside a layout: how far down sheet `col` the lines of words in `node` reach (px): its own words, the children
 * that stand in their lines and what those hold, a picture or a formula among them. A line ends where its box
 * does: a letter's box and half its leading under it, as far as a paragraph that ended with that line would
 * reach (read at the letters alone, such a frame stood two px higher than the frame of a paragraph that ends on
 * the sheet). A child in a line counts by its own box as well: what it shows without a letter of the page's (a
 * sign its style writes before it) and a padding of its own that hangs out of the line are in that. False where
 * no line of it stands on that sheet; null where that cannot be told: a child on the sheet that floats, a block
 * inside a child that stands in a line, words nobody can say the line of. The node's own blocks are not asked:
 * its last thing is a line (lastShown), and they stand above it.
 */
function linesEnd(ctx, api, node, col) {
	const range = rangeOf(ctx);
	if (!range) return null;
	let foot = -Infinity;
	const note = (r, lead = 0) => {
		if (r.height > 0 && sheetOfBox(api, r) === col) foot = Math.max(foot, r.bottom + lead);
	};
	/** Half of what a line of `style` is taller than a box in it of height `tall`: the room under that box in its line. */
	const leadOf = (style, tall) => {
		const leading = Number.parseFloat(style.lineHeight);
		return Number.isFinite(leading) ? Math.max(0, (leading - tall) / 2) : 0;
	};
	/** `own`: the holder's children stand in the node's own flow (the node itself, a wrapper without a box in it). */
	const walk = (holder, style, own) => {
		for (let kid = holder.firstChild; kid; kid = kid.nextSibling) {
			if (kid.nodeType === 3) {
				if (!/\S/.test(kid.nodeValue)) continue;
				range.selectNodeContents(kid);
				const lines = Array.from(range.getClientRects());
				if (!lines.length) return false;
				for (const r of lines) note(r, leadOf(style, r.height));
				continue;
			}
			if (kid.nodeType !== 1) continue;
			const rects = Array.from(kid.getClientRects());
			if (!rects.length) {
				const cs = ctx.win.getComputedStyle(kid);
				if (kid.firstChild && cs.display === 'contents' && !walk(kid, cs, own)) return false;
				continue;
			}
			if (!rects.some((r) => sheetOfBox(api, r) === col)) continue;
			const cs = ctx.win.getComputedStyle(kid);
			if (cs.position === 'absolute' || cs.position === 'fixed') continue;
			if (cs.float !== 'none') return false;
			if (kid.matches(INK_BOX) || /^inline-/.test(cs.display)) rects.forEach((r) => note(r));
			else if (cs.display === 'inline') {
				for (const r of rects) if (r.width > 0) note(r, leadOf(cs, r.height));
				if (!walk(kid, cs, false)) return false;
			} else if (!own) return false;
		}
		return true;
	};
	if (!walk(node, ctx.win.getComputedStyle(node), true)) return null;
	return Number.isFinite(foot) ? foot : false;
}

/**
 * True where something `box` shows on sheet `col` reaches below `stop` (px, as the layout has them), the y its
 * frame would end at there: the frame would be drawn across it, or it would stand outside. The page's order
 * says where the last block ends (inkEnd), not what is drawn lowest: a float before that block or in it, a part
 * taller than the block that holds it, a block the next one is drawn back over, a bar placed down the whole box
 * all reach further. Every element in the box is asked for its boxes on the sheet, but for the parts of a
 * formula, a drawing and a listing, which stand inside their own box. One that goes on to the next sheet says
 * nothing where it holds blocks under one another (its piece is drawn to the sheet's foot, its blocks are asked
 * themselves) and draws nothing of its own, unless it is a box of the site's own whose frame ends early there
 * (`ends`), a listing whose frame does (`early.frames`) or a ruled box whose bar ends under its last line
 * (`early.bars`; inkEnd says what `early` is); anything else that goes on is drawn to the foot. A rule the
 * sheet's foot takes the paint from and what is not seen (visibility) draw nothing.
 */
function sticksOut(ctx, api, box, col, stop, ends, edges, early = NONE_EARLY) {
	const whole = `${ctx.sel.katex.inline}, ${ctx.sel.docusaurus.codeBlock}, svg`;
	const below = (el) => {
		const rects = el.getClientRects();
		let low = false;
		for (const r of rects) if (r.height > 0 && r.width > 0 && sheetOfBox(api, r) === col && r.bottom > stop + BOX_SLACK) low = true;
		if (!low) return false;
		if (edges && edges.get(el) === 'foot') return false;
		const style = ctx.win.getComputedStyle(el);
		if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
		if (sheetOfBox(api, rects[rects.length - 1]) <= col) return true;
		if (style.position === 'absolute' || style.position === 'fixed' || style.float !== 'none' || !STACKS.has(style.display)) return true;
		const own = ends.get(el) || early.frames.get(el);
		if (own && own.has(col)) return own.get(col) > stop + BOX_SLACK;
		return drawsOwn(style) && !barEnds(early, el, style);
	};
	const inside = (holder) => {
		for (let kid = holder.firstElementChild; kid; kid = kid.nextElementSibling) {
			if (below(kid)) return true;
			if (kid.firstElementChild && !kid.matches(whole) && inside(kid)) return true;
		}
		return false;
	};
	return inside(box);
}

/**
 * True where a box is drawn at another size than it is laid out in: under a zoom of its own or of a box around
 * it (the edition's own for a box too wide for the sheet among them), or a transform. The layout's px are then
 * not the px its picture is written in, and the frames came out at the wrong size on every sheet. `first`: the
 * box's first piece as the layout shows it, which is as wide as the width the box's style has where nothing
 * draws it larger or smaller. (Not offsetWidth: of a box in pieces that is the width of all its pieces'
 * columns together, two sheets and the gap between them.) The zoom that <body> has to stand at paper's scale
 * on a denser screen is the page's own, with a transform that draws it back (measure/scale.js): a box's zoom
 * counts against it, and a rect is the layout's px there.
 */
function scaled(ctx, box, first) {
	const body = ctx.doc.body;
	const page = body && typeof body.currentCSSZoom === 'number' && body.currentCSSZoom > 0 ? body.currentCSSZoom : 1;
	if (typeof box.currentCSSZoom === 'number' && Math.abs(box.currentCSSZoom / page - 1) > 0.001) return true;
	const cs = ctx.win.getComputedStyle(box);
	const wide = pxOf(cs.width);
	if (Number.isNaN(wide)) return false;
	const around = cs.boxSizing === 'border-box' ? 0 : ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, name) => sum + (Number.parseFloat(cs[name]) || 0), 0);
	return Math.abs(first.width - (wide + around)) > 1;
}

/**
 * True where a box stands in a box that a sheet cuts with its rule and its padding repeated at the cut
 * (box-decoration-break: clone, as the stylesheet gives the site's boxes, the admonitions and others). There a
 * frame's picture cannot be placed: it is drawn by a part placed absolutely in the box, and in a box a sheet
 * cuts Chrome places such a part as if the box around it added nothing at the cut. The picture stood the outer
 * box's rule and padding too low on the first of two sheets, its head rule through the first line of words.
 * Such a box is left as it was, and so is the outer one where this one is the last it shows on a sheet (inkEnd).
 */
function cloneAround(ctx, box) {
	for (let around = box.parentElement; around && around !== ctx.doc.body; around = around.parentElement) {
		const cs = ctx.win.getComputedStyle(around);
		if ((cs.boxDecorationBreak || cs.webkitBoxDecorationBreak) !== 'clone') continue;
		const takes = ['borderTopWidth', 'paddingTop', 'borderBottomWidth', 'paddingBottom'].reduce((sum, name) => sum + (Number.parseFloat(cs[name]) || 0), 0);
		if (takes > 0) return true;
	}
	return false;
}

/** A length of the stylesheet's in px as a number; NaN where it is not one length in px. */
function pxOf(value) {
	return /^-?(?:\d+\.?\d*|\.\d+)px$/.test(String(value || '').trim()) ? Number.parseFloat(value) : Number.NaN;
}

/** True where a colour draws nothing. */
function noColour(colour) {
	return !colour || colour === 'transparent' || /^rgba\((?:[^,]*,){3}\s*0\s*\)$/.test(colour) || /\/\s*0\s*\)$/.test(colour);
}

/**
 * True where the mark would change what something in a box does. The mark places the box and makes it a layer
 * of its own (the picture lies under what the box holds). So: something placed against a box outside it
 * (position: absolute with no placed box between the two, asked where the box itself is not placed: `free`)
 * would be placed against the box from then on, somewhere else on the sheet; something drawn under its
 * surroundings (a z-index below 0) would be drawn under the box's picture from then on, and its words vanish
 * under the fill. A formula's own parts and a drawing's are placed inside themselves and are not asked. (A box
 * that holds its parts by other means, a transform, is taken for one that does not: the box is then left as it
 * was, which is never wrong.)
 */
function oddInside(ctx, box, free) {
	const own = `${ctx.sel.katex.inline}, svg`;
	const placedPart = (el) => ['::before', '::after'].some((part) => {
		const style = ctx.win.getComputedStyle(el, part);
		return Boolean(style) && style.position === 'absolute' && Boolean(style.content) && style.content !== 'none' && style.content !== 'normal';
	});
	const inside = (holder, held) => {
		for (let kid = holder.firstElementChild; kid; kid = kid.nextElementSibling) {
			if (kid.matches(own)) continue;
			const { position, zIndex } = ctx.win.getComputedStyle(kid);
			if (free && position === 'absolute' && !held) return true;
			if (Number.parseInt(zIndex, 10) < 0) return true;
			const holds = held || (Boolean(position) && position !== 'static');
			// (a part of its own that is placed, ::before or ::after, is placed against the same box as a child would be)
			if (free && !holds && placedPart(kid)) return true;
			if (kid.firstElementChild && inside(kid, holds)) return true;
		}
		return false;
	};
	return inside(box, false);
}

/**
 * What a box's frame is drawn with, as the mark keeps it: 'w|r|line|ground' (the rule's width and the corners'
 * radius in px, the rule's colour and the fill's, 'none' where there is none). Read off the box at every read,
 * for its colours are the site's and another tone gives it others (a page counted in the light tone and then
 * turned dark kept its light frames among the dark ones while the look was taken from the mark). A box that
 * carries the mark shows neither its rule nor its fill, so for the read it is told to show them
 * (MARKS.boxLooked: its colours alone change, nothing is laid out anew; a cut rule's colour is read the same
 * way); what else the mark changes was asked while the box carried none. Null where a picture cannot stand in
 * for the frame: sides that differ, a rule that is not solid, a ground that is a picture, a box that clips what
 * stands outside its padding or is placed by itself, a box that draws something of its own after its content
 * (the picture is drawn there), one in which something is placed against a box outside it, one that draws
 * nothing, or one that draws more than a rule and a fill, which the mark does not take off and which would run
 * on to the sheet's foot under the closed frame: a picture for a rule (border-image), an outline, a shadow, a
 * part of its own placed before its content (a bar down its side); a ground that does not reach under the
 * rule (background-clip), a box that keeps its paint inside itself (contain, content-visibility), a fieldset
 * (its rule is open at its legend), a box in which something is drawn under its surroundings (oddInside), a
 * box on which the mark does not do what it is for (UNMARKABLE). `looks`: what markedLooks() read for the
 * boxes that carry the mark.
 */
function boxLook(ctx, box, looks) {
	return looks.has(box) ? looks.get(box) : lookOf(ctx, box, false);
}

/**
 * The boxes on which the mark did not do what it is for: seen once a box carries it. The mark places the box
 * and takes the colour off its rule and its fill; a rule of the site's with !important, or the box's own style
 * with it, may keep either (and the edition itself keeps a box that sticks where it stands in the text:
 * MARKS.unfixed). Then the picture was laid against the page, round its head and a px wider than the sheet, or
 * was drawn beside the box's own frame. Such a box loses the mark at the next read and is not asked again as
 * long as the page stands.
 */
const UNMARKABLE = new WeakSet();

/** True where the mark does on a box that carries it what it is for: the box is placed, and draws no rule and no ground of its own. */
function markTook(ctx, box) {
	const cs = ctx.win.getComputedStyle(box);
	return cs.position !== 'static' && ['Top', 'Right', 'Bottom', 'Left'].every((side) => noColour(cs[`border${side}Color`])) && noColour(cs.backgroundColor);
}

/**
 * Proves the mark on the boxes that were just given it (`fresh`), all of them together, and answers those that
 * gave it back. The mark hides a box's own frame and places its picture by the box; where the page's own
 * styles outweigh it (colours said `!important` in the box's own style attribute, a rule of the site's that
 * says `position: static !important`) the box would print its own frame AND the picture, or the picture would
 * be placed by something further out, as large as the page. That cannot be seen before the mark is written,
 * and after a settle's last round nothing looks again: so it is looked at here. Such a box gives the mark
 * back at once and is never asked again (UNMARKABLE): the browser draws it as it always did. All reads come
 * before the first write: one calculation of the page's styles for them all, and none where nothing is new.
 * A box around one of them gives its picture back with it (`freed`): its frame was closed under the frame the
 * inner box no longer has, which the browser now draws down to the foot, out of the outer one. The next read
 * tells that box anew. Answers { lost, freed }.
 */
function proveMarks(ctx, fresh) {
	const lost = fresh.filter((box) => box.hasAttribute(MARKS.boxed) && !markTook(ctx, box));
	const freed = [];
	for (const box of lost) {
		UNMARKABLE.add(box);
		writeBox(ctx, box, null);
	}
	for (const box of lost) {
		for (let outer = box.parentElement; outer && outer !== ctx.text; outer = outer.parentElement) {
			if (!outer.hasAttribute(MARKS.boxed)) continue;
			writeBox(ctx, outer, null);
			freed.push(outer);
		}
	}
	return { lost, freed };
}

/**
 * The looks of the boxes that carry the mark, a Map box -> look or null, read for all of them together: the
 * mark is checked on each (UNMARKABLE), then all are told to show their own colours, all are read, and all are
 * told to hide them again. Read box by box, each cost two calculations of the page's styles at every count.
 */
function markedLooks(ctx, boxes) {
	const looks = new Map();
	const marked = boxes.filter((box) => box.hasAttribute(MARKS.boxed));
	if (!marked.length) return looks;
	for (const box of marked) if (!markTook(ctx, box)) UNMARKABLE.add(box);
	const asked = marked.filter((box) => !UNMARKABLE.has(box));
	for (const box of asked) box.setAttribute(MARKS.boxLooked, '');
	try {
		for (const box of marked) looks.set(box, UNMARKABLE.has(box) ? null : lookOf(ctx, box, true));
	} finally {
		for (const box of asked) box.removeAttribute(MARKS.boxLooked);
	}
	return looks;
}

/** boxLook()'s read: `marked` for a box that carries the mark (placed by it, with its picture after its content). */
function lookOf(ctx, box, marked) {
	const cs = ctx.win.getComputedStyle(box);
	if (!marked) {
		if (UNMARKABLE.has(box) || box.hasAttribute(MARKS.unfixed)) return null;
		if (cs.position !== 'static' && cs.position !== 'relative') return null;
		const after = ctx.win.getComputedStyle(box, '::after').content;
		if (after && after !== 'none' && after !== 'normal') return null;
		if (oddInside(ctx, box, cs.position === 'static')) return null;
	}
	if (box.localName === 'fieldset') return null;
	if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') return null;
	// (a box that keeps its paint inside its padding would cut the picture's rule off: the picture stands out by the rule)
	if (/\b(?:paint|strict|content)\b/.test(cs.contain || '') || (cs.contentVisibility && cs.contentVisibility !== 'visible')) return null;
	if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
	if (cs.backgroundClip && cs.backgroundClip !== 'border-box' && !noColour(cs.backgroundColor)) return null;
	if (cs.borderImageSource && cs.borderImageSource !== 'none') return null;
	if (cs.outlineStyle && cs.outlineStyle !== 'none' && (Number.parseFloat(cs.outlineWidth) || 0) > 0) return null;
	if (cs.boxShadow && cs.boxShadow !== 'none') return null;
	const before = ctx.win.getComputedStyle(box, '::before');
	if (before && before.content && before.content !== 'none' && before.content !== 'normal' && (before.position === 'absolute' || before.position === 'fixed')) return null;
	const sides = ['Top', 'Right', 'Bottom', 'Left'].map((side) => {
		const drawn = cs[`border${side}Style`] !== 'none' && cs[`border${side}Style`] !== 'hidden';
		return { width: drawn ? pxOf(cs[`border${side}Width`]) : 0, style: cs[`border${side}Style`], colour: cs[`border${side}Color`] };
	});
	const [first] = sides;
	if (!sides.every((side) => Math.abs(side.width - first.width) < 0.01)) return null;
	if (first.width > 0 && !sides.every((side) => side.style === 'solid' && side.colour === first.colour)) return null;
	const radii = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((corner) => pxOf(cs[`border${corner}Radius`]));
	if (!radii.every((radius) => radius === radii[0])) return null;
	const line = first.width > 0 && !noColour(first.colour) ? first.colour : 'none';
	const ground = noColour(cs.backgroundColor) ? 'none' : cs.backgroundColor;
	if (line === 'none' && ground === 'none') return null;
	const round = (value) => Math.round(value * 100) / 100;
	// (the rule's width stands also where the rule draws nothing: it takes its room, and the fill lies under it)
	return [round(first.width), round(radii[0]), line, ground].join('|');
}

/**
 * The picture a cut box's frame is drawn with: one frame for each of its pieces, down the box as if it were
 * whole. `pieces`: the box's piece on each sheet in order, { height, ends }: how tall the piece is and how far
 * down it its frame goes (px; `ends` is `height` where the piece is full, and a piece whose frame has no height
 * gets none). `look`: 'w|r|line|ground', as boxLook() gives it. Each frame is a picture of its own that takes
 * its size from where it is drawn (its corners are not stretched with it), placed at the piece's place: the
 * browser puts each on the sheet its piece stands on, as lines of a path, not as dots. In it, as a box draws
 * itself: the fill, a rounded rectangle out to the frame's outer edge (a box's ground lies under its rule too,
 * so a rule that takes room and draws nothing, or lets the ground through, shows the fill), and over it the
 * rule, a rounded rectangle drawn along the rule's middle. Either is left out where there is none. A frame
 * lower than two of its corners gets corners of half its height, round as a box's own are then (a picture's
 * corners would be cut in their height alone, and stand flat); one narrower than two of them (`width`, where a
 * piece says how wide it is) corners of half its width: a box that says 9999px for round ends was drawn as an
 * oval on a sheet it fills.
 */
export function boxPaint(pieces, look) {
	const [w, r, line, ground] = String(look).split('|');
	const width = Number.parseFloat(w) || 0;
	const radius = Math.max(0, Number.parseFloat(r) || 0);
	const round = (value) => Math.round(value * 100) / 100;
	const half = round(width / 2);
	const images = new Map(); // the corners' radius -> the picture
	const imageOf = (corners) => {
		if (!images.has(corners)) {
			const inner = round(Math.max(0, corners - width / 2));
			const fill = ground && ground !== 'none' ? `<rect width='100%' height='100%' rx='${corners}' ry='${corners}' fill='${ground}'/>` : '';
			const rule = width > 0 && line && line !== 'none' ? `<rect x='${half}' y='${half}' rx='${inner}' ry='${inner}' style='width:calc(100% - ${round(width)}px);height:calc(100% - ${round(width)}px)' fill='none' stroke='${line}' stroke-width='${round(width)}'/>` : '';
			images.set(corners, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg'>${fill}${rule}</svg>`)}")`);
		}
		return images.get(corners);
	};
	const layers = [];
	let top = 0;
	for (const piece of pieces) {
		const tall = Math.min(piece.ends, piece.height);
		const wide = piece.width > 0 ? piece.width : Infinity;
		if (piece.ends > 0) layers.push(`${imageOf(round(Math.min(radius, tall / 2, wide / 2)))} 0 ${round(top)}px / 100% ${round(tall)}px no-repeat`);
		top += piece.height;
	}
	return layers.join(', ');
}

/**
 * The boxes of the site's own that a sheet cuts with blank under their last block there (BOX FRAMES), and what
 * each one's frame is drawn with: a Map box -> { look, paint, inset }. Read inside the layout. A box that no
 * sheet cuts costs the one look at its pieces; a cut one a handful of boxes and styles a piece. The boxes are
 * read from the page's end, a box inside a box before the box around it: the outer one's frame ends under the
 * inner one's (inkEnd). `edges`: the rules a sheet's edge takes the paint from, as readEdges() found them.
 * `early`: what else this look ends before a sheet's foot, { bars, frames } (inkEnd says what they are). A
 * box is left as it was where the frame's early end would be drawn across something it shows (sticksOut) and
 * where it stands in a box that repeats its rule and padding at the cut (cloneAround).
 */
function boxEnds(ctx, plan, api, edges = null, early = NONE_EARLY) {
	const frames = new Map();
	const ends = new Map();
	const boxes = plan.boxes || [];
	const looks = markedLooks(ctx, boxes);
	for (let at = boxes.length - 1; at >= 0; at -= 1) {
		const box = boxes[at];
		const rs = Array.from(box.getClientRects()).filter((r) => r.height > 0);
		if (rs.length < 2) continue;
		// (two pieces on one sheet: the box stands in columns of the page's own, and its pieces are no sheets' pieces)
		if (rs.some((r, k) => k > 0 && sheetOfBox(api, r) <= sheetOfBox(api, rs[k - 1]))) continue;
		// (how far the frame's foot stands under the box's last block: so far under the last block of each sheet it ends)
		let under = null;
		let known = true;
		const stops = new Map(); // column -> the y the piece's frame ends at, where that is early
		const pieces = rs.map((r, k) => {
			const whole = { height: r.height, ends: r.height, width: r.width };
			if (k === rs.length - 1 || !known) return whole;
			const col = sheetOfBox(api, r);
			const foot = inkEnd(ctx, api, box, col, ends, edges, early);
			if (typeof foot !== 'number') return whole;
			if (under === null) {
				const end = rs[rs.length - 1];
				const ink = inkEnd(ctx, api, box, sheetOfBox(api, end), ends, edges, early);
				under = typeof ink === 'number' ? Math.max(0, end.bottom - ink) : -1;
			}
			if (under < 0) {
				known = false;
				return whole;
			}
			const stop = Math.min(r.bottom, foot + under);
			if (r.bottom - stop < BOX_BLANK) return whole;
			if (sticksOut(ctx, api, box, col, stop, ends, edges, early)) {
				known = false;
				return whole;
			}
			stops.set(col, stop);
			return { height: r.height, ends: Math.max(0, stop - r.top), width: r.width };
		});
		if (!stops.size || !known) continue;
		if (cloneAround(ctx, box) || scaled(ctx, box, rs[0])) continue;
		const look = boxLook(ctx, box, looks);
		if (!look) continue;
		ends.set(box, stops);
		frames.set(box, { look, paint: boxPaint(pieces, look), inset: `${Number.parseFloat(look) || 0}px` });
	}
	return frames;
}

/** Sets a box's frame picture, its inset and its mark, or takes all three off (`frame` null), through the ledger. Moves nothing. */
function writeBox(ctx, box, frame) {
	const { ledger } = ctx;
	if (frame === null) {
		if (box.hasAttribute(MARKS.boxed)) ledger.attr(box, MARKS.boxed, null);
		if (box.style.getPropertyValue(MARKS.boxProperty)) ledger.style(box, MARKS.boxProperty, null);
		if (box.style.getPropertyValue(MARKS.boxWidth)) ledger.style(box, MARKS.boxWidth, null);
		return;
	}
	// (the picture first: a box that carries the mark shows no frame but its picture)
	if (box.style.getPropertyValue(MARKS.boxProperty) !== frame.paint) ledger.style(box, MARKS.boxProperty, frame.paint);
	if (box.style.getPropertyValue(MARKS.boxWidth) !== frame.inset) ledger.style(box, MARKS.boxWidth, frame.inset);
	if (box.getAttribute(MARKS.boxed) !== frame.look) ledger.attr(box, MARKS.boxed, frame.look);
}

/** True where a box shows the frame `frame` already (null: where it shows its own). */
function boxStands(box, frame) {
	if (frame === null) return !box.hasAttribute(MARKS.boxed);
	return box.getAttribute(MARKS.boxed) === frame.look && box.style.getPropertyValue(MARKS.boxProperty) === frame.paint;
}

/** Why a listing's frame is a picture, or is one no longer (`paint` null): the words of its note. */
function frameWhy(paint) {
	if (paint === null) return 'no rows of blank under its last line on a sheet any more';
	return closesFrame(paint) ? 'the foot of its frame went over a sheet\'s edge alone' : 'a sheet cuts it with rows of blank under its last line';
}

/** Sets a listing's frame picture and its mark, or takes both off (`paint` null), through the ledger. Moves nothing. */
function writeFrame(ctx, listing, paint) {
	const { ledger } = ctx;
	if (paint === null) {
		if (listing.hasAttribute(MARKS.framed)) ledger.attr(listing, MARKS.framed, null);
		if (listing.style.getPropertyValue(MARKS.frameProperty)) ledger.style(listing, MARKS.frameProperty, null);
		return;
	}
	// (the picture first: a listing that carries the mark shows no frame but its picture)
	if (listing.style.getPropertyValue(MARKS.frameProperty) !== paint) ledger.style(listing, MARKS.frameProperty, paint);
	// (the mark's value goes with the picture: a frame that the picture closes has nothing left for the foot's own box to draw)
	const value = closesFrame(paint) ? FRAME_OVER : '';
	if (listing.getAttribute(MARKS.framed) !== value) ledger.attr(listing, MARKS.framed, value);
}

/**
 * What one settle keeps for repaintCuts(): a Map box -> the picture of its cut rule, with `edges` (rule ->
 * 'head', 'foot' or null), `frames` (listing -> its frame's picture, or null to take it off) and `boxes` (a
 * box of the site's own -> { look, paint, inset }, or null to take its picture off). A copy of `from`'s where
 * one is given.
 */
export function laterPaint(from = null) {
	const later = new Map(from || []);
	later.edges = new Map((from && from.edges) || []);
	later.frames = new Map((from && from.frames) || []);
	later.boxes = new Map((from && from.boxes) || []);
	return later;
}

/** A box's frame picture without what it is drawn with: where each piece's frame stands and how tall it is. */
const boxShape = (paint) => String(paint || '').replace(/url\("[^"]*"\)/g, 'url()');

/**
 * True where every frame writeBreaks() left for later (`later.boxes`) is the frame that stands on its box but
 * for what it is drawn with: what a page shows when it is laid out as before under another tone or ink.
 */
export function onlyBoxColours(later) {
	for (const [box, frame] of (later && later.boxes) || []) {
		if (!frame || !box.hasAttribute(MARKS.boxed)) return false;
		if (boxShape(frame.paint) !== boxShape(box.style.getPropertyValue(MARKS.boxProperty))) return false;
		if (frame.inset !== box.style.getPropertyValue(MARKS.boxWidth)) return false;
	}
	return true;
}

/** The boxes whose own style repaintCuts() will write: the layout that is kept for the preview is told of them first. */
export function paintedBoxes(later) {
	return Array.from(later.keys())
		.concat(later.frames ? Array.from(later.frames.keys()) : [])
		.concat(later.boxes ? Array.from(later.boxes.keys()) : []);
}

/** A cut rule's picture without its colour: the stretches alone, as text. Two pictures of one shape differ in colour only. */
export function cutShape(paint) {
	return String(paint || '').replace(/linear-gradient\(.*?\) 0 /g, '0 ');
}

/**
 * True where every picture writeBreaks() left for later (`later`: box -> picture) is the picture that stands
 * on its box but for the colour: what a page shows when it is laid out as before under another tone.
 */
export function onlyColours(later) {
	for (const [box, paint] of later) if (cutShape(paint) !== cutShape(box.style.getPropertyValue(MARKS.cutProperty))) return false;
	return true;
}

/**
 * The nearest thing before (`back`) or after an element, in the page's order, that has a box: { node, boxes }, an
 * element or a text of words that stand bare in a box, and its boxes in this layout. null for none inside the text.
 */
function drawnBeside(ctx, el, back) {
	for (let holder = el; holder && holder !== ctx.text; holder = holder.parentElement) {
		for (let node = back ? holder.previousSibling : holder.nextSibling; node; node = back ? node.previousSibling : node.nextSibling) {
			let of = node.nodeType === 1 ? node : null;
			if (node.nodeType === 3 && /\S/.test(node.nodeValue)) {
				of = rangeOf(ctx);
				if (of) of.selectNodeContents(node);
			}
			const boxes = of ? Array.from(of.getClientRects()) : [];
			if (boxes.some((r) => r.width > 0 && r.height > 0)) return { node, boxes };
		}
	}
	return null;
}

/**
 * A rule that ends a sheet, or opens one. An author's rule between two parts of a page is kept with
 * neither: when the part after it moves to the next sheet the rule stays behind as the last thing on its
 * sheet, a line over nothing; when it moves along it opens the sheet right under the running head's rule
 * and the two read as a doubled line. So does the rule over the references where they open a sheet. Read
 * inside a layout: a Map from each such rule to 'foot' or 'head'. Only the rule's paint is taken (the
 * stylesheet's [data-pe-edge] rules), so the mark moves nothing: it is written with the cut rules'
 * pictures, when the settle has read all it reads.
 */
function readEdges(ctx, plan, api) {
	const edges = new Map();
	for (const rule of plan.rules) {
		// (The references' rule is drawn by their label, not by the section: the section's own box can start,
		// empty, at the foot of the sheet before the one its label opens. See css/print/_furniture.scss.)
		const drawer = rule.localName === 'hr' || rule.matches(COLOPHON) ? rule : rule.firstElementChild || rule;
		const rects = drawer.getClientRects();
		if (!rects.length) continue;
		const col = api.colOfX(rects[0].left);
		const before = drawnBeside(ctx, rule, true);
		if (before && api.colOfX(before.boxes[before.boxes.length - 1].left) < col) {
			edges.set(rule, 'head');
			continue;
		}
		if (rule.localName !== 'hr') continue;
		const after = drawnBeside(ctx, rule, false);
		if (!after) continue;
		// (where what follows first draws something: a box that starts at this sheet's foot with nothing in it
		// leaves the rule the last thing on its sheet all the same)
		const ink = after.node.nodeType === 1 ? inkCol(ctx, api, after.node) : null;
		if ((ink === null ? api.colOfX(after.boxes[0].left) : ink) > col) edges.set(rule, 'foot');
	}
	return edges;
}

/**
 * What one settle's rounds share. A main section's heading carries a rule above it; where the
 * heading opens a sheet, the running head's rule is right above and the two read as a doubled
 * line: there the heading drops its own (data-pe-top; only the rule's colour goes, so the mark
 * moves nothing). A heading alone at the foot of a sheet is given a need for more room below it
 * (--pe-need) and moves over with its section; each heading's need grows only, so the rounds end.
 * Headings followed by the same kind of thing (a component of the site's own, told by its tag and
 * first class) share what one of them was found to need, up to NEED_SHARED.
 */
export function planBreaks(ctx) {
	const exact = Boolean(ctx.caps.exactCount);
	const headings = (selector) => Array.from(ctx.text.querySelectorAll(selector)).filter((h) => !isOurs(h));
	const heads = !exact || ctx.options.breaks === 'section' ? [] : headings('h2');
	const keepable = !exact ? [] : headings('h2, h3, h4, h5, h6');
	return {
		exact,
		heads,
		keepable,
		// (the listings, for the heads of the tables drawn in them: measure/heads.js)
		listings: exact ? Array.from(ctx.text.querySelectorAll(ctx.sel.docusaurus.codeBlock)) : [],
		// (the boxes of the site's own, for the frames of those a sheet cuts: boxEnds)
		boxes: exact ? Array.from(ctx.text.querySelectorAll(`[${SITE.box}]`)) : [],
		tables: new Map(),
		// (the rules that may end or open a sheet: readEdges)
		rules: exact ? Array.from(ctx.text.querySelectorAll(EDGE_RULES)) : [],
		tries: keepable.map(() => 0),
		wanted: keepable.map(() => 0),
		needOf: keepable.map(() => 0),
		nextOf: null,
		kindOf: null,
		shared: {},
		// (the tab panels given the mark of a sheet's end in this numbering, each with the round that gave it last
		// and how often it lost the mark in the very round after one: writeBreaks. `round`: its rounds so far.)
		ends: new Map(),
		round: 0,
		// (the colour of each cut rule, asked once in this numbering: ruleEnds)
		colours: new Map(),
	};
}

/**
 * A plan for a page that carries its marks already (a settle made again from its notes, settle.js): the room
 * each heading was given is read from the page, so that a round asks for no room a heading has. Returns the plan.
 */
export function resumePlan(plan) {
	plan.needOf = plan.keepable.map((h) => Number.parseFloat(h.style.getPropertyValue(MARKS.needProperty)) || 0);
	return plan;
}

/** Reads, inside a measure's layout, what writeBreaks() needs: { opens, alone, ends, cuts, edges, heads } (heads: not in a still round). */
export function readBreaks(ctx, plan, api, still) {
	const seen = { opens: [], alone: [], ends: [], cuts: [] };
	// (On a page the browser shrinks to make something too wide fit, a sheet's height is known to a part of a px
	// only. A frame's picture is placed by the sum of its box's pieces: there a piece's head rule landed at the
	// foot of the sheet before and was missing on its own. Such a page keeps the frames the browser draws.)
	const framed = plan.exact && !(api.shrink > 1);
	// (the rules at a sheet's edge first: a box that ends in one has its own bar cut above it, ruleEnds)
	if (plan.exact) seen.edges = readEdges(ctx, plan, api);
	if (plan.exact) ruleEnds(ctx, api, seen.ends, seen.cuts, plan.colours, seen.edges);
	if (plan.exact) seen.frames = framed ? frameEnds(ctx, plan, api) : new Map();
	// (a box ends where what stands last in it ends: so the bars and the listings' frames that end early are read before the boxes)
	if (plan.exact) seen.boxes = framed ? boxEnds(ctx, plan, api, seen.edges, { bars: new Set(seen.cuts.map((cut) => cut.box)), frames: seen.frames.stops }) : new Map();
	if (plan.exact) seen.spare = spareTight(ctx, api);
	const top = ctx.doc.body.getBoundingClientRect().top;
	plan.heads.forEach((h, i) => {
		const r = h.getClientRects()[0];
		seen.opens[i] = Boolean(r && api.colOfX(r.left) > 0 && Math.abs(r.top - top) < OPENS);
	});
	if (still) return seen;
	if (plan.exact) seen.heads = readHeads(ctx, plan, api);
	if (!plan.nextOf) {
		plan.nextOf = plan.keepable.map((h) => afterHead(ctx, h, api));
		plan.kindOf = plan.nextOf.map((n) => (n && n.classList.length && !PLAIN_KIND.test(n.tagName) ? `${n.tagName}.${n.classList[0]}` : null));
	}
	const range = rangeOf(ctx);
	plan.keepable.forEach((h, i) => {
		const next = plan.nextOf[i];
		if (!next || h.hasAttribute(MARKS.needNo) || !h.getClientRects().length) return;
		// the heading's own lines (its box reaches further down once it has a need)
		range.selectNodeContents(h);
		const lines = Array.from(range.getClientRects()).filter((r) => r.height > 0);
		if (!lines.length) return;
		const col = api.colOfX(lines[lines.length - 1].left);
		const inkAt = inkCol(ctx, api, next);
		if (inkAt === null || inkAt <= col) return;
		const bottom = lines.reduce((most, r) => (api.colOfX(r.left) === col ? Math.max(most, r.bottom) : most), 0);
		seen.alone.push({ i, h, room: api.H - (bottom - top), atTop: api.colOfX(lines[0].left) === col && lines[0].top - top < AT_TOP });
	});
	return seen;
}

/**
 * Sets the marks from what readBreaks() saw: { changed, marks: [{ el, mark, why }] } (see the contract).
 * `later` (a Map the caller keeps for one settle, or null) takes the pictures of cut rules that only want
 * making afresh: box -> picture, the latest one. The caller writes them with repaintCuts() when it has read
 * all it reads.
 */
export function writeBreaks(ctx, plan, seen, still, later = null) {
	const { ledger, sel, text: md } = ctx;
	const marks = [];
	const note = (el, mark, why, value) => marks.push({ el: ctx.log.el(el), mark, why, ...(value === undefined ? {} : { value }) });
	let changed = 0;
	// (The panel's space below is the same room as a margin and as a padding for what follows it in the text. The
	// panel's own box is not the same: it ends with its last line or the room further down, and its rule with it;
	// and a panel that is kept whole is that much shorter at a sheet's foot. What this round read of the rules was
	// read of the box as it was, so a mark put on or taken off is a change and the page is read once more. It was
	// counted as none: the rules of a page were then painted for the panels as they had been, 12 px off.
	// Where the mark itself is what changes the answer (the panel kept whole fits its sheet without the room and
	// not with it), it went on and off round after round. Such a panel is told by that: it loses the mark in the
	// very round after the one that gave it, and where that happens TAB_END_FLIPS times in one numbering it is not
	// given the mark again in it; it keeps its room as padding, and its rule runs that far past its last line.
	// (Any loss of the mark barred a panel before, and a panel can lose it once only because the page still
	// moves in a numbering's first rounds: it then ended its sheet when all was done and stood unmarked, its
	// rule 3 mm past its last line, and the notes of such a settle held a mark less than another numbering
	// would set.)
	const round = (plan.round = (plan.round || 0) + 1);
	const ends = plan.ends || (plan.ends = new Map());
	for (const panel of Array.from(md.querySelectorAll(`${sel.docusaurus.tabs} ${sel.docusaurus.tabPanel}`))) {
		const end = seen.ends.includes(panel);
		const was = ends.get(panel);
		if (end && !panel.hasAttribute(MARKS.tabEnd)) {
			if (was && was.flips >= TAB_END_FLIPS) continue;
			ends.set(panel, { given: round, flips: was ? was.flips : 0 });
			ledger.attr(panel, MARKS.tabEnd, '');
			note(panel, MARKS.tabEnd, 'the next panel opens a later sheet');
			changed += 1;
		} else if (!end && panel.hasAttribute(MARKS.tabEnd)) {
			ledger.attr(panel, MARKS.tabEnd, null);
			if (was && was.given === round - 1) was.flips += 1;
			note(panel, `-${MARKS.tabEnd}`, 'the next panel no longer opens a later sheet');
			changed += 1;
		}
	}
	for (const box of Array.from(md.querySelectorAll(`[${MARKS.cut}]`))) {
		if (seen.cuts.some((c) => c.box === box)) continue;
		if (later) later.delete(box);
		ledger.attr(box, MARKS.cut, null);
		// (its picture with it, as writeFrame and writeBox do. Left behind it is drawn by nothing, but it holds a
		// colour, and the page made again under another tone was not the page that tone's own first count gives.)
		ledger.style(box, MARKS.cutProperty, null);
		note(box, `-${MARKS.cut}`, 'no blank paper under its last line any more');
	}
	for (const { box, paint } of seen.cuts) {
		const painted = box.style.getPropertyValue(MARKS.cutProperty) === paint;
		// (A box that is cut already and only wants the picture of its rule made afresh, as what stands above
		// it moved: that write moves nothing and nothing the settle reads sees it, but like every change it
		// takes away the layout that stands. Left for `later`, it is written when the settle has read all it
		// reads (repaintCuts): written here in a round that changed nothing else, the holes, the last sheet
		// and the description were read from one layout more, a fifth of a count on 76 sheets.)
		if (later && box.hasAttribute(MARKS.cut)) {
			if (painted) later.delete(box);
			else later.set(box, paint);
		} else if (!painted) {
			ledger.style(box, MARKS.cutProperty, paint);
		}
		if (!box.hasAttribute(MARKS.cut)) {
			ledger.attr(box, MARKS.cut, '');
			note(box, MARKS.cut, 'it breaks with blank paper under its last line');
		}
	}
	// (a rule at a sheet's edge loses its paint only: left for `later` like the cut rules' pictures)
	if (seen.edges) {
		for (const rule of plan.rules) {
			const want = seen.edges.get(rule) || null;
			const has = rule.getAttribute(MARKS.edge);
			if (later && later.edges) {
				if (want === has) later.edges.delete(rule);
				else later.edges.set(rule, want);
			} else if (want !== has) {
				ledger.attr(rule, MARKS.edge, want);
				note(rule, want ? MARKS.edge : `-${MARKS.edge}`, want ? `it stands at its sheet's ${want}` : 'it no longer stands at a sheet\'s edge', want || undefined);
			}
		}
	}
	// (a cut listing's frame is paint too: its picture and its mark are left for `later` like the others,
	// whole, as nothing the settle reads sees them; without `later` they are written in the round)
	if (seen.frames) {
		const due = later && later.frames ? later.frames : null;
		const set = (listing, paint) => {
			const stands = paint === null ? !listing.hasAttribute(MARKS.framed) : listing.hasAttribute(MARKS.framed) && listing.style.getPropertyValue(MARKS.frameProperty) === paint;
			if (!due) {
				if (!stands) {
					writeFrame(ctx, listing, paint);
					note(listing, paint === null ? `-${MARKS.framed}` : MARKS.framed, frameWhy(paint));
				}
			} else if (stands) due.delete(listing);
			else due.set(listing, paint);
		};
		for (const listing of plan.listings) {
			if (seen.frames.has(listing)) set(listing, seen.frames.get(listing));
			else if (listing.hasAttribute(MARKS.framed) || (due && due.has(listing))) set(listing, null);
		}
	}
	// (a cut box's frame likewise: its picture, its inset and its mark, whole)
	if (seen.boxes) {
		const due = later && later.boxes ? later.boxes : null;
		const fresh = [];
		const set = (box, frame) => {
			const stands = boxStands(box, frame);
			if (!due) {
				if (!stands) {
					if (frame !== null && !box.hasAttribute(MARKS.boxed)) fresh.push(box);
					writeBox(ctx, box, frame);
					note(box, frame === null ? `-${MARKS.boxed}` : MARKS.boxed, frame === null ? 'no blank under its last block on a sheet any more' : 'a sheet cuts it with blank under its last block');
				}
			} else if (stands) due.delete(box);
			else due.set(box, frame);
		};
		for (const box of plan.boxes || []) {
			if (seen.boxes.has(box)) set(box, seen.boxes.get(box));
			else if (box.hasAttribute(MARKS.boxed) || (due && due.has(box))) set(box, null);
		}
		const proved = proveMarks(ctx, fresh);
		for (const box of proved.lost) note(box, `-${MARKS.boxed}`, 'the page\'s own styles outweigh the mark');
		for (const box of proved.freed) note(box, `-${MARKS.boxed}`, 'a box in it gave its mark back');
	}
	// (the colophon moves on its own sheet, with nothing under it: no round more for it)
	if (seen.spare) {
		loosen(ctx, seen.spare);
		note(seen.spare.colophon, `-${MARKS.tight}`, 'its sheet has the room for its space after all');
	}
	// (the heads of tables drawn in listings: each group put in or taken away moves what follows)
	if (seen.heads) changed += writeHeads(ctx, seen.heads, note);
	for (const x of seen.alone) {
		if (x.atTop || plan.tries[x.i] >= NEED_TRIES) {
			ledger.attr(x.h, MARKS.needNo, '');
			note(x.h, MARKS.needNo, x.atTop ? 'it opens its sheet: no room below it can help' : `given more room ${NEED_TRIES} times`);
			continue;
		}
		plan.tries[x.i] += 1;
		const need = Math.ceil(x.room + 2);
		plan.wanted[x.i] = Math.max(plan.wanted[x.i], need);
		// (shared needs go up in steps, so a page of cards settles in two or three rounds, not one per card height)
		const kind = plan.kindOf[x.i];
		if (kind && need <= NEED_SHARED) plan.shared[kind] = Math.max(plan.shared[kind] || 0, Math.min(NEED_SHARED, Math.ceil(need / NEED_STEP) * NEED_STEP));
	}
	if (seen.alone.length) {
		plan.keepable.forEach((h, i) => {
			if (h.hasAttribute(MARKS.needNo)) return;
			const want = Math.max(plan.wanted[i], (plan.kindOf[i] && plan.shared[plan.kindOf[i]]) || 0);
			if (want <= plan.needOf[i]) return;
			plan.needOf[i] = want;
			ledger.style(h, MARKS.needProperty, `${want}px`);
			if (!h.hasAttribute(MARKS.need)) ledger.attr(h, MARKS.need, '');
			note(h, MARKS.need, plan.wanted[i] >= want ? 'left alone at the foot of its sheet' : 'shares the room its kind needs', want);
			changed += 1;
		});
	}
	if (!still) {
		plan.heads.forEach((h, i) => {
			const marked = h.hasAttribute(MARKS.top);
			if (seen.opens[i] && !marked && !h.hasAttribute(MARKS.topNo)) {
				ledger.attr(h, MARKS.top, '');
				note(h, MARKS.top, 'it opens a sheet under the running head');
				changed += 1;
			} else if (!seen.opens[i] && marked) {
				ledger.attr(h, MARKS.top, null);
				ledger.attr(h, MARKS.topNo, '');
				note(h, MARKS.topNo, 'it no longer opens a sheet');
				changed += 1;
			}
		});
	}
	return { changed, marks };
}

/**
 * Writes the pictures of cut rules that writeBreaks() left for later, the frames of cut listings
 * (`later.frames`) and of cut boxes (`later.boxes`) and the marks of the rules that stand at a sheet's edge
 * (`later.edges`), where the caller keeps them, and empties them all.
 */
export function repaintCuts(ctx, later) {
	for (const [box, paint] of later) {
		if (box.hasAttribute(MARKS.cut) && box.style.getPropertyValue(MARKS.cutProperty) !== paint) ctx.ledger.style(box, MARKS.cutProperty, paint);
	}
	later.clear();
	const marks = [];
	if (later.frames) {
		for (const [listing, paint] of later.frames) {
			const had = listing.hasAttribute(MARKS.framed);
			writeFrame(ctx, listing, paint);
			if (had !== (paint !== null)) marks.push({ el: ctx.log.el(listing), mark: paint === null ? `-${MARKS.framed}` : MARKS.framed, why: frameWhy(paint) });
		}
		later.frames.clear();
	}
	const fresh = [];
	if (later.boxes) {
		for (const [box, frame] of later.boxes) {
			const had = box.hasAttribute(MARKS.boxed);
			if (!had && frame !== null) fresh.push(box);
			writeBox(ctx, box, frame);
			if (had !== (frame !== null)) marks.push({ el: ctx.log.el(box), mark: frame === null ? `-${MARKS.boxed}` : MARKS.boxed, why: frame === null ? 'no blank under its last block on a sheet any more' : 'a sheet cuts it with blank under its last block' });
		}
		later.boxes.clear();
	}
	if (later.edges) {
		for (const [rule, want] of later.edges) {
			if (rule.getAttribute(MARKS.edge) === want) continue;
			ctx.ledger.attr(rule, MARKS.edge, want);
			marks.push({ el: ctx.log.el(rule), mark: want ? MARKS.edge : `-${MARKS.edge}`, why: want ? `it stands at its sheet's ${want}` : 'it no longer stands at a sheet\'s edge' });
		}
		later.edges.clear();
	}
	// (last, when everything is written: one look at the page's styles for all the boxes that are newly marked)
	const proved = proveMarks(ctx, fresh);
	for (const box of proved.lost) marks.push({ el: ctx.log.el(box), mark: `-${MARKS.boxed}`, why: 'the page\'s own styles outweigh the mark' });
	for (const box of proved.freed) marks.push({ el: ctx.log.el(box), mark: `-${MARKS.boxed}`, why: 'a box in it gave its mark back' });
	if (marks.length) ctx.log.step('break-marks', 0, { marks });
}

/** How many headings carry each mark now: { tops, kept, alone }. */
export function breakCounts(plan) {
	return {
		tops: plan.heads.filter((h) => h.hasAttribute(MARKS.top)).length,
		kept: plan.keepable.filter((h) => h.hasAttribute(MARKS.need)).length,
		alone: plan.keepable.filter((h) => h.hasAttribute(MARKS.needNo)).length,
	};
}

/**
 * The text nodes before `el` in the page, the nearest first, as far back as `root`'s first.
 */
function* textsBefore(el, root) {
	let node = el;
	while (node && node !== root) {
		let previous = node.previousSibling;
		while (!previous) {
			node = node.parentNode;
			if (!node || node === root) return;
			previous = node.previousSibling;
		}
		node = previous;
		while (node.childNodes && node.childNodes.length) node = node.childNodes[node.childNodes.length - 1];
		if (node.nodeType === 3) yield node;
	}
}

/** The last piece of a box, where it ends, or null for one that has no box. */
function lastPiece(el) {
	const pieces = el.getClientRects();
	return pieces.length ? pieces[pieces.length - 1] : null;
}

/**
 * The box in the flow that an element is laid into, where it is set by position (absolute, fixed) or stands in a
 * box that is: the parent of the outermost such box in the page's text. null for what runs with the text.
 */
function laidInto(ctx, el) {
	const { win, text, root } = ctx;
	if (typeof win.getComputedStyle !== 'function') return null;
	let into = null;
	for (let box = el; box && box !== text && box !== root; box = box.parentElement) {
		const { position } = win.getComputedStyle(box);
		if (position === 'absolute' || position === 'fixed') into = box.parentElement;
	}
	return into;
}

/**
 * The room left at the foot of the sheet before the last one, in px, read from the layout that stands: the
 * sheet's height less the lowest of the last pieces of text on it (of a text that runs over the edge onto
 * the last sheet, its last line before the edge: such a sheet is full to its foot) and of what draws there
 * without a letter (INK_BOX, where it has a width and a height: a picture that ends the sheet took its whole
 * height for room, and what was asked for to save the last sheet was a few px where a hundred were wanted).
 * Ink is read, not boxes: a box that goes on over the sheet's edge reaches down to the edge whatever it holds. A
 * box's padding under its last line is not seen, nor the height of a picture without a width, so the room read is
 * at least the room there is (lastsheet.js takes the box's floor off: holes.js > footBefore), and tightenEnd tries
 * where this cannot tell. (Less can be read where ink hangs below its place in the flow: a float that ends lower
 * than the text beside it counts as low as it reaches.) null where nothing can be read (nothing drawn before the
 * last sheet, a document without ranges, ink only on sheets further back).
 * What is set by position takes no room from what follows; the box in the flow that it is laid into does, down to
 * its own floor (laidInto). So its ink counts, but no further down than that box ends, and only where the box ends
 * on this sheet: a film laid over a box that its padding keeps open, a root's sign laid into its formula. (On 6 of
 * the 2851 sheets of 308 pages such a sign was the lowest ink, up to 1 px under the letters, each as low as the
 * box it is laid into. A badge laid over the foot of a sheet, into the text itself, takes nothing: read like the
 * rest, it left 20 px where 800 were free.)
 * `colophon`: the node the texts are read back from, without its own (the colophon here; the text's last node
 * for lastsheet.js). `own`: that node is a text of the page's own and is read with the others (lastsheet.js on a
 * page without a colophon: its last text may itself run on over the edge, and its lines on the sheet before are
 * the lowest ink there. Left out, the room read was 267 px where 35 stood free, and the whole page was drawn
 * tighter where a picture a few px smaller saved the sheet).
 * `sheet`: the column that stands for the last sheet, where it is not the page's last: the last sheet of a part
 * of the page that ends behind a break (lastsheet.js; `colophon` is then the block behind that break, and what
 * draws without a letter is asked from that block back).
 */
export function roomBefore(ctx, api, colophon, top, own = false, sheet = api.sheets - 1) {
	const range = rangeOf(ctx);
	if (!range) return null;
	const lastSheet = sheet;
	let lowest = null;
	let seen = 0;
	const texts = function* texts() {
		if (own && colophon && colophon.nodeType === 3) yield colophon;
		yield* textsBefore(colophon, ctx.root || ctx.doc.body);
	};
	/** Ink of `el` on the sheet before the last. (How it is set is asked only of ink that would be the lowest: a style for every box around it.) */
	const note = (el, ink) => {
		if (lowest !== null && ink.bottom <= lowest) return;
		const into = laidInto(ctx, el);
		const floor = into ? lastPiece(into) : ink;
		if (!floor || api.colOfX(floor.left) !== lastSheet - 1) return;
		const bottom = Math.min(ink.bottom, floor.bottom);
		lowest = lowest === null ? bottom : Math.max(lowest, bottom);
	};
	/** True where ink of `el` further back says that the page is read back that far: what is set by position may stand anywhere, so the box it is laid into is asked. */
	const isBack = (el) => {
		const into = laidInto(ctx, el);
		const floor = into && lastPiece(into);
		return !into || Boolean(floor && api.colOfX(floor.left) < lastSheet - 1);
	};
	for (const node of texts()) {
		if (!/\S/.test(node.nodeValue)) continue;
		range.selectNodeContents(node);
		const rects = Array.from(range.getClientRects()).filter((r) => r.height > 0);
		if (!rects.length) continue;
		// (its last piece before the last sheet: found from the end, as the pieces stand in the page's order)
		let k = rects.length - 1;
		let column = api.colOfX(rects[k].left);
		while (column >= lastSheet && k > 0) {
			k -= 1;
			column = api.colOfX(rects[k].left);
		}
		if (column >= lastSheet) continue;
		if (column < lastSheet - 1) {
			if (isBack(node.parentNode)) break;
			continue;
		}
		note(node.parentNode, rects[k]);
		seen += 1;
		if (seen >= ROOM_TEXTS) break;
	}
	// (What draws without a letter, from the page's end back to the first of it that ends on a sheet further back:
	// so the pictures of the last two sheets are asked, however many the page has. Of two columns side by side the
	// second may end further back, and what the first has on this sheet is then not seen, as with the texts: more
	// room is told than there is, or none can be, and at worst a try is made in vain.)
	const within = ctx.text || ctx.root;
	const drawn = within && typeof within.querySelectorAll === 'function' ? within.querySelectorAll(INK_BOX) : [];
	// (for a part's end: from the last of them that stands before the block behind the break, found by halving)
	let from = drawn.length - 1;
	if (sheet < api.sheets - 1 && colophon && typeof colophon.compareDocumentPosition === 'function') {
		let low = 0;
		let high = drawn.length;
		while (low < high) {
			const mid = (low + high) >> 1;
			if (colophon.compareDocumentPosition(drawn[mid]) & 2) low = mid + 1;
			else high = mid;
		}
		from = low - 1;
	}
	for (let at = from; at >= 0; at -= 1) {
		const rects = Array.from(drawn[at].getClientRects()).filter((r) => r.width > 0 && r.height > 0);
		if (!rects.length) continue;
		for (const r of rects) if (api.colOfX(r.left) === lastSheet - 1) note(drawn[at], r);
		if (api.colOfX(rects[rects.length - 1].left) < lastSheet - 1 && isBack(drawn[at])) break;
	}
	return lowest === null ? null : Math.max(0, api.H - (lowest - top));
}

/**
 * The last thing that takes its place in the flow, from `node` back through the nodes before it in the same box:
 * an element, or a text of bare words. Passed over: white space, an element without a box, and one that is set by
 * position (absolute, fixed) or floated, past which the flow runs on. null where there is none.
 */
function lastInFlow(win, node) {
	for (let at = node; at; at = at.previousSibling) {
		if (at.nodeType === 3 && /\S/.test(at.nodeValue)) return at;
		if (at.nodeType !== 1 || !at.getClientRects().length) continue;
		const { position, float } = win.getComputedStyle(at);
		if (position !== 'absolute' && position !== 'fixed' && (!float || float === 'none')) return at;
	}
	return null;
}

/**
 * True where another child of a grid or a flexible box stands beside its last one. It may hold the row open when
 * the last one gives its space up, and of two cards drawn as tall as their row the last would be the taller one.
 */
function hasBeside(win, box, last) {
	const other = lastInFlow(win, last.previousSibling);
	if (!other || other.nodeType !== 1) return Boolean(other);
	const [around, before, end] = [box, other, last].map(lastPiece);
	// (one that ended on the sheet before stands left of the box's last piece, and holds nothing open here)
	return before.left >= around.left && before.bottom > end.top + 1;
}

/** True for a box laid out as a flow of its own, by its computed style: the space below its last block stays in it. */
function ownFlow(cs) {
	return /^(?:grid|flex|flow-root|table)/.test(cs.display) || /layout|paint|content/.test(cs.contain) || /inline-size/.test(cs.containerType);
}

/**
 * What ends right above the colophon with a space below it that can go, from the block before the colophon
 * inwards: [{ el, space, flow }]: that block and, through boxes that are open below (no padding, no border), the
 * last blocks in them, at most four deep. Read inside a layout.
 * `flow` says what shares the space. At 0 the colophon does: of two spaces that meet only the larger counts, so
 * one no larger than the tight colophon's own stays. A box laid out as a flow of its own (a grid or a flexible
 * box, what stands right in one, a flow root, a table's cell, a contained box) keeps the space below its last
 * block in, on top of its own and of the colophon's: `flow` counts on from there inwards, nothing meets that
 * space, and one of any size can go.
 * Not among them, as it does not end there: a block with bare words or a line of text after it, one with another
 * beside it in its row, and what stands in columns (how they share out what is left is not known here).
 */
function spaceBelow(ctx, colophon) {
	const { win } = ctx;
	if (typeof win.getComputedStyle !== 'function') return [];
	const px = (value) => Number.parseFloat(value) || 0;
	const tight = ((20 - TIGHT_GIVE_PT) * 96) / 72;
	const found = [];
	let flow = 0;
	let inRow = false; // `el` stands right in a grid or a flexible box
	let el = lastInFlow(win, colophon.previousSibling);
	for (let depth = 0; el && el.nodeType === 1 && depth < 4; depth += 1) {
		const cs = win.getComputedStyle(el);
		if (/^inline/.test(cs.display)) break;
		const space = px(cs.marginBottom);
		if (space > (flow ? 0 : tight)) found.push({ el, space, flow });
		if (px(cs.paddingBottom) + px(cs.borderBottomWidth) > 0 || px(cs.columnCount) + px(cs.columnWidth) > 0) break;
		const last = lastInFlow(win, el.childNodes[el.childNodes.length - 1]);
		const row = /^(?:grid|flex)$/.test(cs.display);
		if (!last || last.nodeType !== 1 || (row && hasBeside(win, el, last))) break;
		if (inRow || ownFlow(cs)) flow += 1;
		inRow = row;
		el = last;
	}
	return found;
}

/**
 * What tightening the colophon changes and gives, read inside a layout: { colophon, below, gives }. `below` is
 * what ends right above it with a space below that can go (spaceBelow), `gives` what the page's end comes up by
 * once it is gone, px. That is the colophon's 11pt, or more where a larger space is shared with it: all of that
 * goes but the tight colophon's own (reckoned with the 11pt alone, a sheet that the larger space would have saved
 * was not tried). And on top of it the largest space of each flow further in, whole: with 24 px below the last
 * block Chrome brought the end up by 14.66 px where the block stood in a plain box, by 38.66 px in a grid, a
 * flexible box or a flow root (measured in columns, as the count lays a page out).
 */
function tightOf(ctx, colophon) {
	const found = spaceBelow(ctx, colophon);
	const tight = ((20 - TIGHT_GIVE_PT) * 96) / 72;
	const largest = []; // of each flow, from the colophon's own inwards
	for (const { space, flow } of found) largest[flow] = Math.max(largest[flow] || 0, space);
	const [shared = 0, ...inside] = largest;
	const gives = inside.reduce((sum, space = 0) => sum + space, Math.max((TIGHT_GIVE_PT * 96) / 72, shared - tight));
	return { colophon, below: found.map(({ el }) => el), gives };
}

/**
 * Inside a layout: what tightening the colophon would change and give (tightOf), or null where there is
 * nothing to tighten: no colophon, one that is tight already, or one that does not stand on the last sheet.
 * For lastsheet.js, whose tries are made with the colophon tight, as a settle would leave it.
 */
export function readTight(ctx, api) {
	const colophon = ctx.text ? ctx.text.querySelector(COLOPHON) : null;
	if (!colophon || colophon.hasAttribute(MARKS.tight)) return null;
	const r = colophon.getClientRects()[0];
	if (!r || api.colOfX(r.left) !== api.sheets - 1) return null;
	return tightOf(ctx, colophon);
}

/** True where the colophon stands tight now. (A round gives the space back, a rollback takes the mark off: the page says it, not what a step once took.) */
export function isTight(ctx) {
	const colophon = ctx.text ? ctx.text.querySelector(COLOPHON) : null;
	return Boolean(colophon && colophon.hasAttribute(MARKS.tight));
}

/** Tightens the colophon through the ledger: its mark, and no space below what ends right above it. */
export function writeTight(ctx, tight) {
	const was = tight.below.map((el) => [el, el.style.getPropertyValue('margin-bottom'), el.style.getPropertyPriority('margin-bottom')]);
	TIGHTENED.set(ctx, { ...tight, was });
	ctx.ledger.attr(tight.colophon, MARKS.tight, '');
	for (const el of tight.below) ctx.ledger.style(el, 'margin-bottom', '0', 'important');
}

/**
 * Inside a layout: what tightening changed, where the last sheet has the room for all of it after all; else null.
 * The colophon is tightened before the holes are closed, and a picture drawn smaller further up can bring the
 * page's end up by a third of a sheet: the closing lines then sat 9pt under the last card, over half a sheet of
 * blank paper, for a sheet that the repair had saved without them.
 */
function spareTight(ctx, api) {
	const tight = TIGHTENED.get(ctx);
	if (!tight || !tight.colophon.hasAttribute(MARKS.tight)) return null;
	const r = tight.colophon.getClientRects()[0];
	if (!r || api.colOfX(r.left) !== api.sheets - 1) return null;
	const free = api.H - (r.bottom - ctx.doc.body.getBoundingClientRect().top);
	return free - tight.gives >= api.H * SPARE_ROOM ? tight : null;
}

/** Gives the space above the colophon back: its mark goes, and the margins above it are what they were. */
function loosen(ctx, { colophon, was }) {
	ctx.ledger.attr(colophon, MARKS.tight, null);
	for (const [el, margin, priority] of was) ctx.ledger.style(el, 'margin-bottom', margin || null, priority);
}

/**
 * The last sheet. The colophon never stands alone: it takes the block before it along, and a label
 * line before that. When that run misses the foot of a sheet by a few points, all of it opens a new
 * sheet that holds little else. The space above the colophon is the one place that can give: where
 * giving up to 11pt of it saves the sheet, it does (data-pe-tight). Asked only when the last sheet is no
 * fuller than TIGHT_FILL, and tried only when the sheet before has the room for what the last one
 * holds (roomBefore). `measureOnce(why, read)` is settle.js's measure; null when it failed.
 * The space above the colophon is shared with the space below what stands before it (two margins, the
 * larger one counts): after a box of a site's own with 24 px below it the colophon's 11pt gave 2.7 px.
 * So the space below what ends right above the colophon is given up with it (spaceBelow), and comes back
 * with it when the try saves nothing. No try is made where the last sheet cannot come back at all: behind a
 * break the page asks for, or a landscape sheet (holes.js > edgeHolds).
 */
export function tightenEnd(ctx, measureOnce) {
	const colophon = ctx.text.querySelector(COLOPHON);
	if (!colophon) return false;
	if (colophon.hasAttribute(MARKS.tight)) return true;
	let fill = null;
	let held = 0; // how far down the last sheet its last thing, the colophon, reaches (px)
	let room = null;
	let again = 0; // of that, what a box over the edge draws a second time (px)
	let tight = null; // what tightening changes and gives (tightOf)
	const before = measureOnce('tighten', (api) => {
		const r = colophon.getClientRects()[0];
		if (!r || api.colOfX(r.left) !== api.sheets - 1) return;
		const top = ctx.doc.body.getBoundingClientRect().top;
		held = r.bottom - top;
		fill = held / api.H;
		if (api.sheets >= 2 && fill <= TIGHT_FILL && !edgeHolds(ctx, api, api.sheets - 1)) {
			room = roomBefore(ctx, api, colophon, top);
			again = Math.min(footBefore(ctx, api, api.sheets - 1, top).again.head, held);
			tight = tightOf(ctx, colophon);
		}
	});
	if (!before || before.sheets < 2 || fill === null || fill > TIGHT_FILL || !tight) return false;
	// (Everything on the last sheet has to find room at the foot of the sheet before, less what tightening
	// gives. Where it cannot, the try is not made: it cost two layouts of the whole page, the try and the
	// page laid out again without it, and a settle asks twice. On a page of 60 sheets of mathematics that
	// was 3.5 s of a count of 8 s, by test.)
	if (room !== null && room + tight.gives + ROOM_SLACK < held - again) return false;
	const mark = ctx.ledger.mark();
	writeTight(ctx, tight);
	const after = measureOnce('tighten');
	if (after && after.sheets < before.sheets) {
		ctx.log.step('break-marks', 0, { marks: [{ el: ctx.log.el(colophon), mark: MARKS.tight, why: `saves sheet ${before.sheets}` }] });
		return true;
	}
	ctx.ledger.rollback(mark);
	return false;
}
