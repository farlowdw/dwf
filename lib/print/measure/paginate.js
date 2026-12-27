/**
 * measure/paginate.js: one measure of the edition: which sheet everything lands on, known before
 * anything is printed. The page is laid out as columns the size of the sheet's text area, with
 * the stylesheets' print rules switched on and their screen rules off; which column a block
 * lands in is the sheet it prints on. Then everything is put back, in one go, so nothing of it
 * is ever drawn. Proven against Chrome's own PDFs (column = sheet); in other engines the same
 * layout is an estimate, and `exact` says so. __tests__/measure.test.mjs covers the media lists.
 *
 * THE CONTRACT
 *   measure(ctx, { read, show }) returns
 *     exact                        true where the measure reproduces the engine's own breaks (and the
 *                                  layout could be made at paper's scale: scale.js)
 *     paper, textArea: { w, h }    the paper and its text area (constants.js, margins in force)
 *     sheets                       the count
 *     blocks: [{ el, i, tag, sheet, x, y, w, h, spans, why }]
 *                                  one per top-level block of the article, in order: the sheet it
 *                                  starts on, where (x, y: px inside that sheet's text area), its
 *                                  size (h summed over its pieces), how many sheets it spans and
 *                                  why it starts where it does: 'flow' (where the text took it),
 *                                  'forced' (a break rule), 'keep' (held whole or with its
 *                                  neighbour), 'nofit' (it cannot break and did not fit the room
 *                                  left), 'hole' (it left over HOLE of the sheet before it empty),
 *                                  'landscape' (it sits on a sheet of its own size)
 *     headings: Map(el -> sheet)   the sheet of each heading's first letter
 *     perSheet: [{ n, used, free, first, last, landscape }]
 *                                  how far down each sheet the blocks reach (px), the room left
 *                                  under them, the i of its first and last block
 *     shrink, docWidth             how much Chrome would shrink every sheet (1: not at all), and
 *                                  the widest box's width that says it
 *     heads                        who repeats a table's head in this layout: 'browser' (the engine
 *                                  itself, given its print rule: BROWSER_PRINT) or 'rows' (rows put in
 *                                  by script: repeatHeads)
 *     media                        how many media lists were read and switched
 *     answer                       what `read(api)` returned: read is called inside the layout
 *                                  with the api the prototype's paginate gave (W, H, pitch,
 *                                  originX, sheets, sheetOf, lastSheetOf, textSheetOf, colOfX, cols);
 *                                  a measure with a read leaves blocks, headings and perSheet empty
 *     ms
 *   With `show: true` the layout stays in place (for the preview) and the result also holds the
 *   api's W, H, pitch, originX and its four functions, `back` (what the preview multiplies its own transform
 *   of <body> by: scale.js) and `repeats: [{ row, table }]`, the rows put
 *   in where paper repeats a table's head (none in Chrome, which repeats the head itself in this layout,
 *   drawn and all: BROWSER_PRINT); unshow(ctx) takes the layout away, and so does the next
 *   measure, of either kind, before it starts. Their answers mean nothing once the layout is gone.
 *   standing(ctx) is a layout for several measures (settle.js): its columns can rest while the page
 *   changes and be made again, and its last state can be kept for the preview as `show` keeps one
 *   (keep(): the same added fields; unshowWhole(ctx) for a kept layout that nobody shows after all).
 *   This is the one module that makes and unmakes a layout of its own outside the ledger, inside a
 *   try/finally of its own. It measures at paper scale. It may throw: settle.js catches it. What
 *   it changes for good (bringin.js: what sticks out past the sheet's edge) goes through the ledger.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   paginate.js:19-297       all of it: the media lists, the probe, the unclip walk, the column
 *                            layout, the spacers for repeated table heads, the answers
 *   print-poc.js:1142-1154   the wrapper: the scroll kept, a block that must not count switched off
 *   New: blocks, headings and perSheet, read from the same layout.
 *
 * HOW TO CHANGE IT
 *   The gap between columns: GAP. What the walk leaves alone: the selectors in unclipWalk(). The
 *   reasons a block starts a sheet: whyOf(). Keep the returned shape: settle.js, the preview and
 *   the diagnostics read it. A new field is added here and named in the maintainer's guide.
 */

import { isOurs, MADE } from '../page.js';
import { filteredWalker } from '../paused.js';
import { drawingKeeps, inkLeaves, looseOf } from './above.js';
import { bringIn } from './bringin.js';
import { lengthPx, NOTE_ROOM, readMargins, textArea } from './constants.js';
import { landscapeFrame } from './landscape.js';
import { dialogRule, paperScale, scaleRules } from './scale.js';

/** Px between two columns: wider than anything that sticks out of a column, so no column reads another's box. */
const GAP = 96;

/**
 * Chrome shrinks a page at most this much to make its widest box fit, and cuts off what is wider still. Measured
 * in Chrome 156 on Letter and A4: a page needing 1.55 and one needing over 2 were both drawn at 1.5000 of their
 * size (the heading's type in the PDF). It was 2 here until then, and such a page was counted a sheet or more short.
 */
const MOST_SHRINK = 1.5;

/** A box wider than the sheet by more than this (px) makes Chrome shrink every sheet. */
const WIDE_SLACK = 0.5;

/** How much of a sheet must be left empty under the blocks for the next block to have left a hole there. */
export const HOLE = 0.25;

/** Room (px) under the blocks of a sheet up to which a block that starts the next one is simply where the text took it. */
const FLOW_ROOM = 40;

/** CSSRule.MEDIA_RULE and CSSRule.IMPORT_RULE. */
const MEDIA_RULE = 4;
const IMPORT_RULE = 3;

/** The values of break-before and break-after that start a new sheet. */
const PAGE_BREAK = /^(page|left|right|recto|verso)$/;

/** Where the page asks for margin notes: the left margin gives up NOTE_ROOM (furniture/running.js sets it). */
const NOTES_ATTRIBUTE = 'data-pe-notes';

/** A style element of the edition that must be off while the measure runs (the Firefox dark sheet). */
const OFF_WHILE_MEASURING = 'style[data-pe-measure-off]';

/** The two attributes of the measure's own style elements and spacer rows. */
const MEASURE_STYLE = 'data-pe-measure';
const MEASURE_CLONE = 'data-pe-measure-clone';

/** Where the layout of a measure with `show` is kept until unshow(). */
const SHOWN = 'measure:shown';

/** On a dropdown that is closed on paper and holds nothing laid out, for the length of a layout (markClosed). */
const CLOSED = 'data-pe-closed';

/** What says a browser has the content box of a dropdown as a pseudo-element. */
const CLOSED_PART = 'selector(::details-content)';

/** A marked dropdown's content box: the containment the browser's lock gives it, without the lock. */
const CLOSED_RULE = ` details[${CLOSED}]:not([open])::details-content { content-visibility: visible !important; contain: strict !important; }`;

/**
 * Chrome's own print rules, which no script can switch on. They are one rule: on paper a table's head and
 * foot may not break (every element's computed style on screen against the print medium, Chrome 156:
 * break-inside goes from auto to avoid on thead and tfoot, and nothing else differs). That rule is what makes
 * Chrome repeat a head, and a foot, on every sheet a table runs onto: a head that may not break and is at
 * most a quarter of the sheet tall is repeated, in columns exactly as on paper (15 kinds of table against
 * their PDFs: heads of one and two rows, a foot, heads a pixel under and over the quarter, rows that may
 * break, three tables on a page; then every page of the lab's proof). So the measure gives the
 * rule and the browser repeats the heads itself: until then a row as tall as the head was put in by script
 * wherever a table ran into the next column (repeatHeads), one layout of the whole page for each, which was
 * two thirds of a measure on a page of 76 sheets, repeated a head taller than the quarter, which paper does
 * not, and knew nothing of a foot.
 * Given at the weight the browser's rules have, as near as a page's style can: a layer of its own in the
 * first style of <head>, the lowest there is, so that any rule of the page's on the same property wins.
 * A page's own rule on a head, by test against PDFs: `auto` (no repeat on paper), a head shown as a row
 * group, `revert-layer` and rules under @media print count as paper prints them; `avoid-page` too (the
 * scroll-box walk turns it into `avoid`). Two do not: `revert` on that property or on `all` goes back to
 * the browser's rules, which on screen have no such rule (paper repeats, the count does not), and
 * `avoid-column` keeps a head whole here that paper may break (the count repeats, paper does not).
 */
const BROWSER_PRINT = '@layer pe-browser-print { :where(thead, tfoot) { break-inside: avoid; } }';

/**
 * What the measure lays out without: the hidden copy of each formula (its MathML: 1 px, clipped, out of the
 * flow, there for screen readers). On a page of formulas it is more than a quarter of the elements, and every
 * layout and every pass over the styles pays for it: a count of 82 sheets of formulas took 1.93 s with it
 * and 1.60 s without, every block and every sheet where it was to the tenth of a px (four pages of formulas
 * compared line by line). The rule is the measure's alone: paper keeps the copy, so a PDF holds what it held.
 */
const unseenParts = (ctx) => `${ctx.sel.katex.mathml} { display: none !important; }`;

/** Elements that are never a block of the text. */
const NO_BLOCK = /^(script|style|link|template)$/;

/** Text in these is not a block's first letter (paginate.js:257). */
function hiddenTextSelector(sel) {
	return `${sel.katex.mathml}, style, script, ${sel.docusaurus.hashLink}, ${sel.html.hiddenText}:not(${sel.katex.html} *)`;
}

// ---------------------------------------------------------------- the media lists on paper

/** Does one media feature hold on paper of this size? null when it cannot be told (paginate.js:29-47). */
function featureMatches(feature, env) {
	const f = feature.trim().replace(/^\(|\)$/g, '').trim();
	let match = /^(min-|max-)?(width|height)\s*:\s*(.+)$/.exec(f);
	if (match) {
		const size = match[2] === 'width' ? env.w : env.h;
		const px = lengthPx(match[3]);
		if (px === null) return null;
		if (match[1] === 'min-') return size >= px;
		if (match[1] === 'max-') return size <= px;
		return Math.abs(size - px) < 0.01;
	}
	match = /^(width|height)\s*(<=|>=|<|>)\s*(.+)$/.exec(f);
	if (match) {
		const size = match[1] === 'width' ? env.w : env.h;
		const px = lengthPx(match[3]);
		if (px === null) return null;
		return { '<=': size <= px, '>=': size >= px, '<': size < px, '>': size > px }[match[2]];
	}
	match = /^orientation\s*:\s*(\w+)$/.exec(f);
	if (match) return (env.h >= env.w ? 'portrait' : 'landscape') === match[1];
	if (!env.matchMedia) return null;
	try {
		return env.matchMedia(`(${f})`).matches;
	} catch {
		return null;
	}
}

/** Does one media query hold on paper? An unknown feature counts as false and is listed in env.unknown. */
function queryMatches(query, env) {
	let q = query.trim().toLowerCase();
	if (!q) return true;
	let not = false;
	if (/^not\s+/.test(q)) {
		not = true;
		q = q.replace(/^not\s+/, '');
	}
	q = q.replace(/^only\s+/, '');
	let ok = true;
	for (const raw of q.split(/\s+and\s+/)) {
		const part = raw.trim();
		if (!part) continue;
		if (part[0] !== '(') {
			if (!(part === 'print' || part === 'all')) ok = false;
			continue;
		}
		let answer = featureMatches(part, env);
		if (answer === null) {
			if (!env.unknown.includes(part)) env.unknown.push(part);
			answer = false;
		}
		if (!answer) ok = false;
	}
	return not ? !ok : ok;
}

/**
 * Does a media list hold on paper of env's size (env: { w, h, unknown, matchMedia })? Chrome
 * evaluates print media at the page area; em and rem count as 16 px.
 */
export function listMatches(text, env) {
	if (!text || text === 'all') return true;
	return text.split(',').some((query) => queryMatches(query, env));
}

/** Switches every media list of the page to its answer on paper and returns { undo, counts } (paginate.js:72-110). */
function flipMedia(doc, env) {
	const undo = [];
	const counts = { sheets: 0, blocked: 0, rules: 0, changed: 0 };
	const now = (text) => (env.matchMedia(text).matches ? 'all' : 'not all');
	const flipList = (list) => {
		const text = list.mediaText;
		if (!text || text === 'all') return;
		counts.rules += 1;
		const want = listMatches(text, env) ? 'all' : 'not all';
		if (want === now(text)) return;
		counts.changed += 1;
		list.mediaText = want;
		undo.push(() => {
			list.mediaText = text;
		});
	};
	const walk = (rules) => {
		for (const rule of Array.from(rules)) {
			if (rule.media && rule.type === MEDIA_RULE) flipList(rule.media);
			if (rule.type === IMPORT_RULE && rule.styleSheet) {
				if (rule.media) flipList(rule.media);
				try {
					walk(rule.styleSheet.cssRules);
				} catch {
					counts.blocked += 1;
				}
			}
			if (rule.cssRules) walk(rule.cssRules);
		}
	};
	const back = () => {
		while (undo.length) undo.pop()();
	};
	try {
		flipSheets();
	} catch (error) {
		// (a list that could not be asked about or turned: those turned before it get their own words back)
		try {
			back();
		} catch {
			// each was tried as far as it went
		}
		throw error;
	}
	return { undo: back, counts };

	/** Every style sheet of the page, its own list and those of its rules. */
	function flipSheets() {
		for (const sheet of Array.from(doc.styleSheets)) flipSheet(sheet);
	}

	/** One style sheet. */
	function flipSheet(sheet) {
		counts.sheets += 1;
		if (sheet.media && sheet.media.mediaText) {
			const owner = sheet.ownerNode;
			const text = sheet.media.mediaText;
			const want = listMatches(text, env) ? 'all' : 'not all';
			if (now(text) !== want) {
				counts.changed += 1;
				if (owner && owner.hasAttribute && owner.hasAttribute('media')) {
					owner.setAttribute('media', want);
					undo.push(() => owner.setAttribute('media', text));
				} else {
					sheet.media.mediaText = want;
					undo.push(() => {
						sheet.media.mediaText = text;
					});
				}
			}
		}
		let rules;
		try {
			rules = sheet.cssRules;
		} catch {
			counts.blocked += 1;
			return;
		}
		walk(rules);
	}
}

// ---------------------------------------------------------------- the layout

/** A style element of the measure's own, not in the head yet. */
function measureStyle(doc, css, own) {
	const style = doc.createElement('style');
	style.setAttribute(MADE, '');
	if (own) style.setAttribute(MEASURE_STYLE, '');
	style.textContent = css;
	return style;
}

/** A box's own containment with what content-visibility: auto adds to it while its content is laid out. */
export function withContainment(own) {
	const parts = new Set(['layout', 'style', 'paint']);
	for (const part of String(own || '').split(/\s+/)) {
		if (part === 'strict' || part === 'size') parts.add('size');
		else if (part === 'inline-size') parts.add('inline-size');
	}
	return Array.from(parts).join(' ');
}

/** Where the walk starts: the site's root element, or the body. */
function walkRoot(ctx) {
	return ctx.doc.querySelector(ctx.sel.docusaurus.appRoot) || ctx.doc.body;
}

const SVG = 'http://www.w3.org/2000/svg';

/**
 * WHAT A WALK NOTES BESIDE: by what it found (the array unclipFind() or unclipAgain() gave), the boxes whose ink
 * may leave the boxes that hold them, [[box, 'out' | 'line']] (above.js > inkLeaves says which, and why the
 * readers must know). The walk has every box's style in hand, so the question costs eight more values of it
 * (offsets, margins, transforms, display: 4 to 7% of a count when it was measured, 88 ms of 1,160 on a public
 * page of 5,365 boxes, where the factor of the spaces has the whole page walked six times) and
 * no walk of its own; and a walk made from the one before asks only where the page changed, as for what it
 * finds. The notes are kept beside `found` and never in it: what is in `found` is changed by unclipWalk(), and
 * a walk that finds anything is a reason to make the columns afresh (refresh) or to call the layout unsound
 * (audit). A note changes nothing and is a reason for neither.
 *   What is not seen: a rule that reaches from a changed box to a far one and takes that one out of its place.
 * A walk made from the one before looks near the change only, and audit(), which walks the whole page for what
 * unclipWalk() changes, does not ask this question (it would pay for it a second time at every count). No
 * rule of the edition reaches so.
 */
const NOTES = new WeakMap();

/**
 * By what a walk found (as NOTES): the boxes it met that are not displayed, a Set. Nothing in such a box was
 * looked at (unclipFind > WHAT HAS NO BOX IS NOT ENTERED), so a walk made from this one asks each of them again
 * whether it is displayed now, whatever may have made it so, and looks at it with everything in it then.
 */
const HIDDEN = new WeakMap();

/**
 * A drawing the walk met and did not enter: noted where it is a drawing's outermost box, outside the parts no
 * walk enters (`out`), and lets what it draws out of its own box.
 */
function drawingLook(ctx, node, notes, out) {
	if (node.localName !== 'svg' || node.namespaceURI !== SVG) return;
	const up = node.parentElement;
	if (up && (up.closest('svg') || up.closest(out))) return;
	if (!drawingKeeps(ctx.win, node)) notes.push([node, 'out']);
}

/**
 * What unclipWalk() changes, found: [[box, what, a, b]] for `root`'s boxes (`self`: the root's own too; the
 * drawings, the formulas and the lines of listings are not entered). `skip(box)`: a box that is not looked
 * at (its own boxes are). `budget`: { left }, how many boxes may be looked at; null when there are more.
 * `noting`: what the walk notes beside is noted (NOTES); false for a walk that only asks whether anything is found.
 *
 * WHAT HAS NO BOX IS NOT ENTERED. An element the page does not display (display: none) has no box, and neither
 * has anything in it, whatever its own style says: nothing there breaks, clips, or lets ink out, and what
 * unclipWalk() would set on it changes no layout. The walk asks such an element its one question and goes on
 * after everything in it. (It went through all of it: a tab's panels that are not shown, the site's menus.
 * On the public page of exercises 5,550 of the 7,245 elements a walk looked at stood in something not
 * displayed, on the page of window functions 2,073 of 5,854; and a menu placed by position inside the hidden
 * navbar was noted as ink that leaves its box.) What comes to be displayed later is looked at then: at the
 * width the columns have, which is the width every look is made at (columnsUp). The boxes passed over are
 * kept with what the walk found (HIDDEN), and a walk made from this one asks each of them whether it is
 * displayed now and looks at it with everything in it where it is (unclipAgain), whether the ledger named it
 * or a rule that reaches it from another box did.
 */
function unclipFind(ctx, root, self, skip = null, budget = null, noting = true) {
	const { doc, sel } = ctx;
	const out = `${sel.katex.inline}, ${sel.prism.line}, ${sel.katex.display}`;
	const found = [];
	const notes = noting ? [] : null;
	if (notes) NOTES.set(found, notes);
	const hidden = new Set();
	HIDDEN.set(found, hidden);
	const rejects = (node) => node.namespaceURI === SVG || node.matches(out);
	// (what is not entered: a drawing among it is asked the one question a drawing is asked)
	const passes = (node) => {
		if (!rejects(node)) return false;
		if (notes && (!skip || !skip(node))) drawingLook(ctx, node, notes, out);
		return true;
	};
	// (`budget`: { left }, the boxes that may still be looked at; null once it is spent, as the answer is then.
	// The answer: false where the budget is spent, NO_BOX for a box that is not displayed, else true.)
	const look = (node) => {
		if (budget) {
			budget.left -= 1;
			if (budget.left < 0) return false;
		}
		if (unclipLook(ctx, node, found, notes) !== NO_BOX) return true;
		hidden.add(node);
		return NO_BOX;
	};
	if (self) {
		if (passes(root)) return found;
		if (!skip || !skip(root)) {
			const seen = look(root);
			if (seen === false) return null;
			if (seen === NO_BOX) return found;
		}
	}
	// (Each box is looked at where the walker asks whether to enter it, which it asks of every box once: the
	// answer for one that is not displayed is the answer for a formula, "neither it nor what is in it". Once
	// the budget is spent nothing more is entered.)
	let spent = false;
	const enter = (node) => {
		if (spent || passes(node)) return 2;
		if (skip && skip(node)) return 1;
		const seen = look(node);
		if (seen === false) spent = true;
		return seen === true ? 1 : 2;
	};
	// (filteredWalker: the browser is handed no filter it may refuse to call, paused.js)
	const walker = filteredWalker(doc, root, 1, enter);
	while (!spent && walker.nextNode());
	return spent ? null : found;
}

/** unclipLook()'s word for a box that is not displayed: nothing in it has a box either. */
const NO_BOX = 'none';

/**
 * One box looked at: what unclipWalk() changes of it, onto `found`; and what the walk notes beside, onto `notes`.
 * Returns NO_BOX for a box that is not displayed, of which nothing is asked.
 */
function unclipLook(ctx, node, found, notes = null) {
	const cs = ctx.win.getComputedStyle(node);
	if (cs.display === 'none') return NO_BOX;
	if (notes) {
		const how = inkLeaves(node.localName, cs);
		if (how) notes.push([node, how]);
	}
	if (PAGE_BREAK.test(cs.breakBefore)) found.push([node, 'break-before']);
	if (PAGE_BREAK.test(cs.breakAfter)) found.push([node, 'break-after']);
	if (cs.breakInside === 'avoid-page') found.push([node, 'break-inside']);
	if (cs.contentVisibility === 'auto') found.push([node, 'content-visibility', cs.contain]);
	const ox = cs.overflowX;
	const oy = cs.overflowY;
	if ((ox === 'visible' && oy === 'visible') || (ox === 'clip' && oy === 'clip') || (ox === 'clip' && oy === 'visible') || (ox === 'visible' && oy === 'clip')) return null;
	found.push([node, cs.display, cs.minWidth, cs.minHeight]);
	return null;
}

/** A walk made from the last one looks again at no more boxes than this: more, and the page is walked whole. */
const WALK_AGAIN_MOST = 3000;

/** A change of more nodes than this never meets the columns standing (layUp > stand): they rest, as for any change once. */
const STAND_MOST = 64;

/**
 * What a walk of the whole page would find, from what the last one found (`before`) and what the ledger
 * has changed since (`changed`: { boxes, texts, after, alone }, as touch() below notes them). Looked at again:
 *   each changed box with everything in it, and the box that stands after it now with everything in it (a
 *     rule for what follows a marked box);
 *   the box that stood after it when the change was made, with everything in it (the changed box may have
 *     gone since, and that rule with it);
 *   the box that holds it, or held it then, alone (a rule for what has a marked box);
 *   for a text that changed, came or went, the box that holds it and the one that held it then, alone: a
 *     text has no box of its own, and no rule but the one for an empty box can tell that it is there.
 * Everything else is as it was found. null where that cannot be trusted or is no cheaper: a change of the
 * page's root or outside the walk (touch() says so of what it sees; here, of what has come into the page
 * since), or more than WALK_AGAIN_MOST boxes to look at.
 * (What a rule far from the changed box does to another box is not seen here: the settle asks audit() once
 * at its end, which is.)
 * `noted`: what the walk before noted beside (NOTES), carried on in the same way: the notes of what is looked
 * at again are made again, the others stand.
 * `dark`: the boxes the walk before met that were not displayed (HIDDEN), with nothing in them looked at. One
 * that is displayed now is looked at with everything in it, as a changed box is; the others are carried on. And
 * a changed box that stands in one of them, or in any box not displayed, is not looked at: a whole walk would
 * not come to it. So what is found is what a walk of the whole page finds, for every change the ledger names
 * and for every box that comes into sight, whatever brought it there.
 *   A PART NO WALK ENTERS IS NOT KEPT AMONG THEM. A walk of the whole page asks a drawing, a formula or a
 * listing's line nothing but a drawing's one question, and never whether it is displayed; so such a part, and
 * a box inside one, is none of the boxes passed over, displayed or not, named by the ledger or not. (The line
 * of a listing that the edition hides, a directive's, is named by the ledger and is not displayed: it was kept
 * here and asked again at every later walk, where a walk of the whole page keeps no such box. Six of the
 * 882 walks made from the last one on the pages of the five sites differed from a whole walk so, in that list
 * alone.)
 *   What is not seen: a box that goes OUT of sight by a rule that reaches it from another box. What was found in
 * it stands, and its marks with it, on boxes that are not laid out: they change nothing, and audit() finds
 * nothing to change either. But for one mark: a box that scrolls and is laid out as a block is given a display
 * of the walk's own (unclipWalk), which outranks the rule that hides it, so that box stays in the columns and
 * is not on paper. (Shown on made-up pages only. On the pages of the five sites 17,332 boxes held with a
 * display of their own were asked in the columns, and none was displayed by its mark alone.)
 */
function unclipAgain(ctx, before, changed, noted = NOTES.get(before) || null, dark = HIDDEN.get(before) || null) {
	const { win } = ctx;
	const start = walkRoot(ctx);
	const roots = new Set();
	const alone = new Set(changed.alone);
	for (const el of changed.boxes) {
		if (!el.isConnected) continue;
		if (el === start || !start.contains(el)) return null;
		roots.add(el);
		if (el.nextElementSibling) roots.add(el.nextElementSibling);
		if (el.parentElement) alone.add(el.parentElement);
	}
	for (const el of changed.after) {
		if (!el.isConnected) continue;
		if (el === start || !start.contains(el)) return null;
		roots.add(el);
	}
	for (const text of changed.texts) {
		const el = text.parentElement;
		if (!el || !el.isConnected) continue;
		if (el === start || !start.contains(el)) return null;
		alone.add(el);
	}
	// (More changed boxes than may be looked at: the page is walked whole, and nothing more is asked of them.)
	if (roots.size > WALK_AGAIN_MOST) return null;
	// The boxes the walk before passed over because they were not displayed. One that stands in what is looked
	// at again is met again there. Each of the others is asked whether it is displayed now: where it is, it is
	// looked at with everything in it; where it is not, it stands as it was.
	const hidden = new Set();
	const inChanged = (el) => {
		for (let up = el; up && up !== start; up = up.parentElement) if (roots.has(up)) return true;
		return false;
	};
	if (dark) {
		const shown = [];
		for (const el of dark) {
			if (!el.isConnected || el === start || !start.contains(el) || inChanged(el)) continue;
			if (win.getComputedStyle(el).display === 'none') hidden.add(el);
			else shown.push(el);
		}
		for (const el of shown) roots.add(el);
		if (roots.size > WALK_AGAIN_MOST) return null;
	}
	/**
	 * The box not displayed that `el` stands in, or is; null where it is laid out, or would be were it not for
	 * its own way of being displayed. A walk of the whole page does not come to what stands in such a box, so
	 * neither is it looked at here, named by the ledger or not; the box is kept among those passed over.
	 */
	const laidOut = (el) => (typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getClientRects().length > 0);
	const darkOf = (el) => {
		if (hidden.has(el)) return el;
		for (let up = el.parentElement; up && up !== start; up = up.parentElement) if (hidden.has(up)) return up;
		if (laidOut(el)) return null;
		// (no box: it is not displayed itself, or something that holds it is not, or it is one of the few boxes
		// that have none while what is in them is laid out: display: contents, the content of a closed dropdown)
		if (win.getComputedStyle(el).display === 'none') return el;
		for (let up = el.parentElement; up && up !== start; up = up.parentElement) if (win.getComputedStyle(up).display === 'none') return up;
		return null;
	};
	// (a root inside another root is looked at with it: asked of what holds each, not of every other root)
	const within = (el) => {
		for (let up = el.parentElement; up && up !== start; up = up.parentElement) if (roots.has(up)) return true;
		return false;
	};
	const tops = Array.from(roots).filter((root) => !within(root));
	const topSet = new Set(tops);
	const inRoots = (node) => {
		for (let up = node; up && up !== start; up = up.parentElement) if (topSet.has(up)) return true;
		return false;
	};
	// (a box of the drawings, of a formula or of a listing's line, and whatever stands in one, is never
	// looked at, as in a whole walk, which does not enter them)
	const out = `${ctx.sel.katex.inline}, ${ctx.sel.prism.line}, ${ctx.sel.katex.display}`;
	const passed = (el) => el.namespaceURI === 'http://www.w3.org/2000/svg' || Boolean(el.closest(out)) || Boolean(el.closest('svg'));
	const single = Array.from(alone).filter((el) => el.isConnected && el !== start && start.contains(el) && !inRoots(el));
	const singles = new Set(single);
	const stands = ([node]) => node.isConnected && !singles.has(node) && !inRoots(node);
	const found = before.filter(stands);
	const notes = noted ? noted.filter(stands) : [];
	NOTES.set(found, notes);
	HIDDEN.set(found, hidden);
	// (the boxes looked at are counted as they are looked at, those looked at alone among them)
	const budget = { left: WALK_AGAIN_MOST - single.length };
	if (budget.left < 0) return null;
	for (const root of tops) {
		const top = darkOf(root);
		// (what stands in a box that is not displayed is not looked at; the box is one of those passed over,
		// unless it is of a part no walk enters)
		if (top && top !== root) {
			if (!passed(top)) hidden.add(top);
			continue;
		}
		if (passed(root)) {
			// (a drawing is asked its one question again, displayed or not, as a walk of the whole page asks it;
			// nothing in one is looked at, and it is none of the boxes passed over: A PART NO WALK ENTERS)
			drawingLook(ctx, root, notes, out);
			continue;
		}
		if (top) {
			hidden.add(top);
			continue;
		}
		const more = unclipFind(ctx, root, true, null, budget);
		if (!more) return null;
		for (const one of more) found.push(one);
		for (const one of NOTES.get(more)) notes.push(one);
		for (const one of HIDDEN.get(more)) hidden.add(one);
	}
	for (const el of single) {
		const top = darkOf(el);
		if (top && top !== el) {
			if (!passed(top)) hidden.add(top);
		} else if (passed(el)) drawingLook(ctx, el, notes, out);
		else if (top) hidden.add(top);
		else if (unclipLook(ctx, el, found, notes) === NO_BOX) hidden.add(el);
	}
	return found;
}

/** A box's own style attribute as it was before something was set on it here (`before`: its text, null where it had none). */
function putBackStyle(el, before) {
	if (before !== null) {
		el.setAttribute('style', before);
		return;
	}
	// (Chrome writes the attribute of a property set through el.style lazily: removed before
	// that write, it comes back as style="" at the next read. Read first, then remove.)
	void el.getAttribute('style');
	el.removeAttribute('style');
}

/**
 * The boxes that would print differently from how they lay out in columns, and their undo
 * (paginate.js:168-201). A page break is not a column break: in the measure it becomes one, and a box
 * a page's own rule keeps whole on paper only (break-inside: avoid-page) is kept whole in a column (a
 * table's head with that rule is repeated on paper: 17 sheets, counted 14 without this). A box whose
 * content the browser lays out only near the window (content-visibility: auto) prints whole: here it is
 * laid out whole too (off the window's edge it was an empty box: 15 sheets, counted 6; what is wider
 * than the sheet inside such a box is still not seen by the width probe, which comes before this walk). A box
 * that scrolls or clips (overflow auto, scroll, hidden) is one piece in columns, but in print
 * Chrome lets it break across sheets: in the measure it clips instead (overflow: clip breaks like
 * any box) and keeps what a scroll container does to layout, its own formatting context and no
 * automatic minimum size. Returns { undo, amend, held, pageBreaks, unclipped, forcedBefore, forcedAfter }.
 *
 * `found` is what unclipFind() found: of the whole page, or of the page as walked before with the boxes the
 * ledger has changed since looked at again (unclipAgain). The walk reads eight styles of every box, which on
 * a long page took longer than the layout it prepares (27 ms of a layout's 47 on a page of 17 600 boxes, at
 * every layout of a settle), and the settle's own changes almost never touch what it finds.
 *
 * amend(boxes, write) is for a change of a box's own style that must be made while the layout stands (the
 * count's last layout, kept for the preview: settle.js writes the pictures of cut rules then). Each of
 * `boxes` this walk holds gets its own style attribute back, `write()` makes the change through the ledger
 * (which so records the page's attribute, never the layout's), and the walk's properties are set again on
 * the attribute as it then is, which is what undo() puts back. Nothing is laid out in between, and the
 * properties come back as they were: only what `write` changed is new.
 */
function unclipWalk(ctx, found = unclipFind(ctx, walkRoot(ctx), false)) {
	/** By box: its own style attribute (null: none) and the properties set on it here, in order. */
	const held = new Map();
	const forcedBefore = new Set();
	const forcedAfter = new Set();
	let pageBreaks = 0;
	let unclipped = 0;
	const set = (el, property, value) => {
		let one = held.get(el);
		if (!one) {
			one = { before: el.getAttribute('style'), sets: [] };
			held.set(el, one);
		}
		one.sets.push([property, value]);
		el.style.setProperty(property, value, 'important');
	};
	const putBack = putBackStyle;
	const undo = () => {
		const boxes = Array.from(held.keys()).reverse();
		let failure = null;
		for (const el of boxes) {
			try {
				putBack(el, held.get(el).before);
			} catch (error) {
				if (!failure) failure = error;
			}
			held.delete(el);
		}
		if (failure) throw failure;
	};
	try {
		for (const [el, what, minWidth, minHeight] of found) {
			if (what === 'break-before' || what === 'break-after') {
				set(el, what, 'column');
				(what === 'break-before' ? forcedBefore : forcedAfter).add(el);
				pageBreaks += 1;
				continue;
			}
			if (what === 'break-inside') {
				set(el, what, 'avoid');
				continue;
			}
			if (what === 'content-visibility') {
				// (Laid out, it still contains layout, style and paint, as it does on paper: its margins stay
				// inside it. `minWidth` is the box's own containment here.)
				set(el, what, 'visible');
				set(el, 'contain', withContainment(minWidth));
				continue;
			}
			set(el, 'overflow', 'clip');
			if (what === 'block') set(el, 'display', 'flow-root');
			if (minWidth === 'auto') set(el, 'min-width', '0px');
			if (minHeight === 'auto') set(el, 'min-height', '0px');
			unclipped += 1;
		}
	} catch (error) {
		// (a mark that could not be set: the boxes marked before it get their own style back, as nobody
		// else knows of them yet)
		try {
			undo();
		} catch {
			// every box was tried
		}
		throw error;
	}
	return {
		undo,
		held,
		amend: (boxes, write) => {
			const mine = Array.from(new Set(boxes)).filter((el) => held.has(el));
			for (const el of mine) putBack(el, held.get(el).before);
			try {
				write();
			} finally {
				for (const el of mine) {
					const one = held.get(el);
					one.before = el.getAttribute('style');
					for (const [property, value] of one.sets) el.style.setProperty(property, value, 'important');
				}
			}
		},
		pageBreaks,
		unclipped,
		forcedBefore,
		forcedAfter,
	};
}

/**
 * Print repeats a table's heading row at the top of every sheet the table runs onto. Chrome does so in
 * columns too, given its own print rule (BROWSER_PRINT), and this is not called there. For an engine whose
 * count is an estimate: where a table runs into the next column, a row as tall as its heading is put in
 * before the first row there (paginate.js:217-248). Returns the rows put in.
 */
function repeatHeads(ctx, colOfX) {
	const { doc, win, sel } = ctx;
	const spacers = [];
	const tables = Array.from(doc.querySelectorAll(`${sel.docusaurus.appRoot} table`)).filter(
		(table) => table.tHead && table.tHead.rows.length && win.getComputedStyle(table.tHead).display === 'table-header-group' && table.getClientRects().length,
	);
	for (const table of tables) {
		const head = table.tHead.getBoundingClientRect().height;
		const cols = Array.from(table.tHead.rows[0].cells).reduce((n, cell) => n + cell.colSpan, 0);
		const rows = Array.from(table.querySelectorAll(':scope > tbody > tr'));
		let previous = null;
		for (const row of rows) {
			let r = row.getClientRects()[0];
			if (!r) continue;
			let col = colOfX(r.left);
			if (previous !== null && col > previous) {
				const tr = doc.createElement('tr');
				tr.setAttribute(MADE, '');
				tr.setAttribute(MEASURE_CLONE, '');
				tr.style.cssText = 'break-before: column; break-after: avoid;';
				tr.innerHTML = `<td colspan="${cols}" style="height:${head}px;padding:0;border:0;margin:0;line-height:0;font-size:0;background:none;"></td>`;
				row.before(tr);
				spacers.push(tr);
				// laid out again with the spacer in
				r = row.getClientRects()[0];
				col = colOfX(r.left);
			}
			previous = col;
		}
	}
	return spacers;
}

/** The boxes of an element that are drawn: those with a height or a width. */
function rects(el) {
	return Array.from(el.getClientRects()).filter((r) => r.height > 0 || r.width > 0);
}

/** The Range of each enter, by its ctx (rangeOf): gone with the ctx once the page is given back. */
const RANGES = new WeakMap();

/**
 * The Range the measuring pieces read words with: one for each enter, made when it is first asked for. null in a
 * document that has none.
 * A Range is live. From its making until the browser collects it, some time after the last script let go of it,
 * the browser keeps its two ends right: every node that is put in or taken out anywhere on the page goes past
 * every Range there is. A new one for each question (on which sheet is this heading's first letter, where does
 * this paragraph's ink begin) left some 5000 behind one count of a page of 524 cards, and the next change of an
 * option there, which takes the edition off and puts it on again, took 540 ms instead of 330.
 * So it is lent for one reading only: set it, copy what it says (Array.from(range.getClientRects())), and ask
 * nothing else in between; and never hand it on, since the next question sets it elsewhere.
 */
export function rangeOf(ctx) {
	if (typeof ctx.doc.createRange !== 'function') return null;
	if (!RANGES.has(ctx)) RANGES.set(ctx, ctx.doc.createRange());
	return RANGES.get(ctx);
}

/** The api of one layout, as the prototype's paginate gave it to its callers (paginate.js:250-278). */
function layoutApi(ctx, frame) {
	const { doc, win, sel } = ctx;
	// (`loose`: the boxes that are not trusted to hold what is in them, for the readers that pass over: above.js > looseOf)
	const { W, H, originX, gap = GAP, cut = false, shrink = 1, loose = null } = frame;
	const pitch = W + gap;
	const colOfX = (x) => Math.floor((x + win.scrollX - originX + GAP / 2) / pitch);
	/**
	 * colOfX for one reading: the window's place is read once, when this is asked, and not for every box. (The
	 * place is a question to the layout each time it is asked: a reader that asks the column of every box of a
	 * long page spent a twelfth of a count on it, by profile.) For a reader that changes nothing while it reads.
	 */
	const cols = () => {
		const scroll = win.scrollX;
		return (x) => Math.floor((x + scroll - originX + GAP / 2) / pitch);
	};
	const sheetOf = (el) => {
		const r = rects(el)[0];
		return r ? colOfX(r.left) + 1 : null;
	};
	const lastSheetOf = (el) => {
		const rs = rects(el);
		return rs.length ? colOfX(rs[rs.length - 1].left) + 1 : null;
	};
	const hidden = hiddenTextSelector(sel);
	const firstText = (el) => {
		const walker = filteredWalker(doc, el, 4, (node) => {
			if (!/\S/.test(node.nodeValue)) return 2;
			const parent = node.parentElement;
			if (!parent || parent.closest(hidden)) return 2;
			if (!parent.getClientRects().length) return 2;
			return 1;
		});
		return walker.nextNode();
	};
	const textSheetOf = (el) => {
		const node = firstText(el);
		if (!node) return sheetOf(el);
		const at = node.nodeValue.search(/\S/);
		const range = rangeOf(ctx);
		range.setStart(node, at);
		range.setEnd(node, at + 1);
		const r = Array.from(range.getClientRects()).filter((x) => x.height > 0)[0];
		return r ? colOfX(r.left) + 1 : sheetOf(el);
	};
	// How many columns hold anything: the right edge of the last thing laid out.
	let sheets = Math.max(1, Math.round((doc.body.scrollWidth + GAP) / pitch));
	// (On a page that stays wider than its sheets after Chrome's largest shrink, what sticks out of the last
	// columns reaches past them, and paper cuts it off without a sheet more: a table 2.6 sheets wide on the
	// tenth and last sheet was counted an eleventh. There the last column is the last one a child of the
	// body has a box in.)
	if (cut) {
		let last = 0;
		for (const child of doc.body.children) last = Math.max(last, lastSheetOf(child) || 0);
		if (last >= 1) sheets = Math.min(sheets, last);
	}
	return { W, H, pitch, originX, sheets, cut, shrink, loose, sheetOf, lastSheetOf, textSheetOf, colOfX, cols };
}

// ---------------------------------------------------------------- the break the browser keeps

/**
 * THE BREAK THE BROWSER KEEPS
 *   Columns that stay up through a change (layUp > THE COLUMNS THAT STAY) are laid out by the browser from
 *   the layout before, and for a box nothing changed in Chrome takes the pieces it had from its cache. One
 *   kind of piece depends on what FOLLOWS the box. A paragraph that must stay with the picture under it
 *   (break-after: avoid) is broken early where the picture does not fit on its sheet: its last two lines go
 *   over with the picture. Draw the picture smaller, so that it fits under the whole paragraph, and a layout
 *   made from nothing puts both on the first sheet; the layout that stands kept the paragraph broken and the
 *   picture on the next sheet. (Measured on a lecture page of 14 sheets: a smaller picture "did not close"
 *   the hole before it three times where columns made afresh closed all three, a sheet fewer; the same on
 *   ten more pages of that site.)
 *   Nothing else in a box that did not change depends on what follows it: what stands before a change is
 *   laid out before it, and the browser looks back only so, for a better place to break, within the one
 *   column it is filling.
 *   So before columns that stayed are read, the page is read backwards from every node the ledger named
 *   (the node's earlier siblings, then those of the box that holds it, and so on up): past everything that
 *   begins on the column of what follows it, to the first thing that does not. One that ends before that
 *   column: a column's edge lies between two boxes there, nothing is broken, and nothing is done. One that
 *   runs over that edge: the innermost box broken there is marked for layout, by a property changed on it
 *   and put back with one read of its style between (the style is worked out twice), and the browser's next
 *   layout makes that box anew: whole where it now fits, broken as before where it does not.
 *   THE MARK is a property whose other value leaves every box where it stands, because the page may be laid
 *   out with it in force. (One kind of box does not keep its place under it: a plain block of the text with
 *   neither class nor style has its space under it from a rule that asks for a block without a style
 *   attribute (css/print/_type.scss), and the mark is one. Such a block is a child of the text itself and
 *   stands in no box a container query asks about, so nothing lays the page out while it is marked. Laid out
 *   with the mark in force by test, it alone changed its height or its sheet, of 4,039 marked boxes.)
 *   The read of a style is all that is asked for; but for a box inside one that a
 *   container query may ask about, the browser lays the page out before it answers, and under the edition
 *   every listing is such a box (its type is sized by its own width; so are a wide formula and a landscape
 *   sheet). The mark was `break-inside` once, set to `avoid`. A listing cut at a sheet's edge was then laid
 *   out as one that may not be cut: it went over whole, the paragraph before it was broken early to go with
 *   it, and the browser kept that break when the value was back, which is the very thing this look back is
 *   there to undo. A round of the numbering read that layout, and its rules were painted for a page that no
 *   longer stood (one of 120 other orders of a long page's blocks; on the page itself one of 267 boxes at a
 *   sheet's edge moved it so, with everything opened).
 *   So the mark is, for a box that holds boxes only, a greatest height no box reaches (`max-height`, where
 *   the box has none of its own): its own pieces are made again, its children's still hold. For one that
 *   holds something set in lines, and for a box with a greatest height of its own, it is how a last line is
 *   set (`text-align-last`): that one is inherited, so it reaches the nameless boxes the browser makes around
 *   such lines, and it moves words sideways at most, never a line or a box. No transition takes either up
 *   from the value it had (none to a length, one keyword to another).
 *   All the boxes of one look are marked together: every question about a style comes before the first
 *   change, and the page is laid out for them once, not once for each. (One at a time, and with a mark that
 *   moved a listing, the settle's last check sent a page of 179 sheets through a second settle: 13 s where 4 do.)
 *   Three things the look back must know of lines (each seen on made-up pages by an independent check, where
 *   a repair that columns made afresh had closed "did not stay", and a click gave another count than a fresh
 *   start, 9 times in 800):
 *     a line break says nothing: at the end of words that are broken over the edge Chrome gives the <br> the
 *       box of their FIRST piece, on the sheet before, and the look took that for an edge between two boxes.
 *       It is passed over, and the words before it answer;
 *     an edge between two things set in the SAME line flow (words that end on the sheet before, and the
 *       picture of their paragraph on this one) lies between two lines of one box: that box is broken there,
 *       and it is the one laid out anew;
 *     a box that stands inside a box the ledger named is left to the browser, which lays the named box out
 *       for its change: a listing just let part was found broken at the edge, as it should be, its `code`
 *       marked, and the browser, which had cut it right, sent it over whole again (as the mark of that time
 *       did to a listing: THE MARK, above).
 *   A look back that finds no answer within LOOK_BACK_MOST things gives none (null), and the caller makes
 *   the columns afresh, as for any change it cannot vouch for.
 */
const LOOK_BACK_MOST = 96;
const OUT_OF_FLOW = /^(absolute|fixed)$/;

/** The columns a node's boxes stand on: { first, last }, null where it has none. `node`: an element or a text. */
function columnsOf(ctx, api, node) {
	let boxes;
	if (node.nodeType === 1) boxes = rects(node);
	else {
		const range = rangeOf(ctx);
		range.selectNodeContents(node);
		boxes = Array.from(range.getClientRects()).filter((r) => r.height > 0);
	}
	if (!boxes.length) return null;
	return { first: api.colOfX(boxes[0].left), last: api.colOfX(boxes[boxes.length - 1].left) };
}

/**
 * The element children of a box from its last one back, with the children of a child that only holds its
 * children's boxes (`display: contents`) in that child's place, as deep as that goes: they stand for it, as
 * they do in the look back (brokenBefore > judge).
 */
function* childrenBack(ctx, box) {
	for (let child = box.lastElementChild; child; child = child.previousElementSibling) {
		if (child.lastElementChild && !rects(child).length && ctx.win.getComputedStyle(child).display === 'contents') yield* childrenBack(ctx, child);
		else yield child;
	}
}

/**
 * The innermost box under `box` that is broken over the edge before column `col`: `box` itself where none
 * of its children is. A child set in the line is the answer itself: marked, it has the lines it stands in
 * made again. A child that only holds its children's boxes is looked through (childrenBack). (Passed over
 * as a box that draws nothing, a card of a private site that keeps its answer in two such boxes was marked
 * itself, and the list broken inside it kept a break it no longer needed: a try for the closing lines read
 * three sheets where the page made afresh has two, was taken back, and one sheet's spaces were squeezed for
 * a hole that the page made afresh does not have.)
 */
function innermostBroken(ctx, api, box, col) {
	let at = box;
	for (let depth = 0; depth < 64; depth += 1) {
		let next = null;
		for (const child of childrenBack(ctx, at)) {
			const on = columnsOf(ctx, api, child);
			if (!on) continue;
			if (on.last < col) break;
			if (on.first < col) {
				next = child;
				break;
			}
		}
		if (!next) return at;
		at = next;
		if (/^inline/.test(ctx.win.getComputedStyle(next).display)) return at;
	}
	return at;
}

/** True where a box holds something set in lines itself: text of its own, or a child set in the line. */
function holdsLines(ctx, el) {
	for (let node = el.firstChild; node; node = node.nextSibling) {
		if (node.nodeType === 3 && /\S/.test(node.nodeValue)) return true;
		if (node.nodeType === 1 && /^inline/.test(ctx.win.getComputedStyle(node).display)) return true;
	}
	return false;
}

/** True for a thing set in a line, a text or an element: what a box lays out in lines of its own. */
const inLine = (ctx, node) => Boolean(node) && (node.nodeType === 3 || (node.nodeType === 1 && /^inline/.test(ctx.win.getComputedStyle(node).display)));

/**
 * True where a thing and what follows it in its box are set in the same lines (white space, line breaks and
 * comments between them aside): an edge of a sheet between the two lies between two lines of that box.
 */
function sameLines(ctx, thing) {
	if (!thing.parentElement || !inLine(ctx, thing)) return false;
	let next = thing.nextSibling;
	while (next && (next.nodeType === 3 ? !/\S/.test(next.nodeValue) : next.nodeType !== 1 || next.localName === 'br')) next = next.nextSibling;
	return inLine(ctx, next);
}

/** A height no box reaches (the browser counts in 64ths of a px, up to twice this): as a greatest height it changes none. */
const NO_LIMIT = '16777216px';

/** Marks boxes for layout, all in one go, and leaves them as they were (THE BREAK THE BROWSER KEEPS > THE MARK). */
function layAnew(ctx, boxes) {
	const { win } = ctx;
	// (every question before the first change: a question between two changes is one more layout of the page)
	const marks = boxes.map((el) => {
		const cs = win.getComputedStyle(el);
		const [property, value] = !holdsLines(ctx, el) && cs.maxHeight === 'none' ? ['max-height', NO_LIMIT] : ['text-align-last', cs.textAlignLast === 'start' ? 'end' : 'start'];
		return { el, before: el.getAttribute('style'), property, value };
	});
	for (const { el, property, value } of marks) el.style.setProperty(property, value, 'important');
	// (the styles are worked out with the changes in them, and the boxes are marked. No layout is asked for, but
	// inside a box a container query may ask about the browser makes one: with values that move nothing. THE MARK)
	for (const { el } of marks) void win.getComputedStyle(el).direction;
	for (const { el, before } of marks) putBackStyle(el, before);
}

/**
 * The box to lay out anew for one place the ledger named (THE BREAK THE BROWSER KEEPS): an element;
 * undefined where nothing before the place is broken at the edge of its column; null where the look back
 * found no answer. `node`: the node that changed, or with `inside` a box whose end is the place (a node
 * taken out of it stood there). `passed`: by thing, the column an earlier look of this refresh went past
 * it with (the way back from it is the same then, and that look has the answer).
 */
function brokenBefore(ctx, api, node, passed, inside = false) {
	const root = ctx.doc.body;
	const own = inside ? null : columnsOf(ctx, api, node);
	let col = own ? own.first : null;
	let looked = 0;
	/** 'on': go on back; 'none': nothing is broken; an element: lay it out anew; null: no answer. */
	const judge = (thing) => {
		if (thing.nodeType === 3) {
			if (!/\S/.test(thing.nodeValue)) return 'on';
		} else if (thing.nodeType !== 1 || thing.localName === 'br') return 'on';
		if (col !== null && passed.get(thing) === col) return 'none';
		looked += 1;
		if (looked > LOOK_BACK_MOST) return null;
		const on = columnsOf(ctx, api, thing);
		if (!on) {
			// (a box that only holds its children's boxes, `display: contents`: they stand for it)
			if (thing.nodeType !== 1 || !thing.lastChild || ctx.win.getComputedStyle(thing).display !== 'contents') return 'on';
			for (let child = thing.lastChild; child; child = child.previousSibling) {
				const says = judge(child);
				if (says !== 'on') return says;
			}
			return 'on';
		}
		if (thing.nodeType === 1 && OUT_OF_FLOW.test(ctx.win.getComputedStyle(thing).position)) return 'on';
		if (col === null) col = on.last;
		if (on.last < col) return sameLines(ctx, thing) ? thing.parentElement : 'none';
		if (on.first < col) return thing.nodeType === 1 ? innermostBroken(ctx, api, thing, col) : thing.parentElement;
		passed.set(thing, col);
		return 'on';
	};
	for (let at = node, first = true; at && at !== root; at = at.parentNode, first = false) {
		for (let prev = first && inside ? at.lastChild : at.previousSibling; prev; prev = prev.previousSibling) {
			const says = judge(prev);
			if (says !== 'on') return says === 'none' ? undefined : says;
		}
	}
	return undefined;
}

/**
 * Looks back from all the ledger has named since the columns were last read (`since`: layUp's note) and
 * marks for layout what the browser would keep broken (THE BREAK THE BROWSER KEEPS). Returns how many boxes
 * it marked; null where a look back found no answer.
 */
export function relayBroken(ctx, api, since) {
	const marked = new Set();
	const passed = new Map();
	const look = (node, inside) => {
		if (!node || node.isConnected === false) return true;
		const box = brokenBefore(ctx, api, node, passed, inside);
		if (box === null) return false;
		if (box) marked.add(box);
		return true;
	};
	// (the nodes themselves; what followed each when it was named, which stands where a node taken out
	// stood; and the end of what held each, for a node taken out that was the last in it)
	for (const node of since.boxes) if (!look(node, false)) return null;
	for (const node of since.texts) if (!look(node, false)) return null;
	for (const node of since.after) if (!look(node, false)) return null;
	for (const node of since.alone) if (!look(node, true)) return null;
	// (not a box inside one the ledger named: the browser lays that one out for its change)
	const boxes = Array.from(marked).filter((box) => {
		for (let at = box.parentNode; at; at = at.parentNode) if (since.boxes.has(at)) return false;
		return true;
	});
	if (boxes.length > 0) layAnew(ctx, boxes);
	return boxes.length;
}

/*
 * THE FLOOR THE BROWSER KEEPS
 *   A second kind of piece that Chrome takes from its cache as it was depends on WHERE the box stands. The
 *   space under the last block of a box, where it is that block's margin, is cut off at a sheet's foot: a
 *   box whose last line just fits ends at the foot with less space under it than it has elsewhere, and is
 *   that much lower (measure/siteBoxes.js > The floor rests on it). Let a change before it move such a box to
 *   where it has room: a layout made from nothing gives it the whole space; the layout that stands takes the
 *   box as it was cut, since it fits.
 *   (Measured on five chapters of 66 to 94 sheets with every closed part opened: one or two boxes of each
 *   stood 1.5 to 7.8 px lower than in columns made afresh, a card of the site's own in four of them and a
 *   block that starts a flow of its own inside a dropdown in the fifth, where a quote under it then fitted on
 *   its sheet that does not. The settle's last check saw it each time and settled the page again with nothing
 *   standing: 2.4 to 4.2 s for the count where 1.0 to 1.9 s would do.)
 *   So before columns that stayed are read, the boxes that can hold such a space are looked at, two reads
 *   each: one that ends higher than its last block, that block's space and its own lower edge say, and does
 *   not end at the columns' foot, is marked for layout as a box broken early is (layAnew), and the browser's
 *   next layout gives it the space it has room for.
 *   WHICH BOXES  A block box that holds blocks and stops the space under its last one from passing through
 *     it: it has a lower padding or border, or clips or scrolls what it holds, or starts a flow of its own
 *     (flow-root). A plain block lets that space through to the box that holds it, and is not asked itself;
 *     the space is the largest of the lower margins down the last blocks, as far as they pass it on.
 *   AT THE FOOT  A box that is cut where it should be ends at the foot less the lower edges of the boxes that
 *     hold it, which are drawn there on each sheet. Any holder's edge is counted, drawn on each sheet or not:
 *     a box that stands that near the foot by chance is left as it is.
 *   WHAT THE LIST SAYS of a box (its last block, the space, the edges) is read once for the columns' life;
 *     before a box is marked it is read again, since a change may have altered it. A box that still looks
 *     cut right after it was laid out anew is not one of these where it stands: it is left alone while it
 *     reads as it did then (where its last piece stands and ends, where its last block ends, the space and
 *     the edges: floorReads), and asked again once it reads otherwise. (Left alone for good, a card's box
 *     that had not heard the mark early in a settle kept a floor up to 7 px too high where it stood later;
 *     everything after it moved, the page that had stayed up was not the page made afresh, and the whole
 *     page was settled a second time: nine of 4,312 page states, all of pages with formulas and everything
 *     open, about three times the time each.)
 *   Not every such box is found (one that holds its blocks in a row or a grid, one near the foot by chance): the
 *   settle's last check stands as it did (settle.js > STAYING UP).
 */
const FLOOR_HOLDERS = 'div, section, details, blockquote, li, dd, figure, aside';
/** A last child with one of these names is set in a line (a display formula aside): the box holds no floor. */
const FLOOR_IN_LINE = /^(?:a|abbr|b|br|button|cite|code|em|i|img|input|kbd|label|mark|math|q|s|small|span|strong|sub|sup|svg|time|u|var|wbr)$/;
const FLOOR_LEAST = 0.3; // px: less than this cut off is no cut
const FLOOR_DEEP = 6; // how many last blocks down the space is followed
const FLOOR_ROUNDS = 2;
const lengthOf = (value) => parseFloat(value) || 0;
const lowerEdge = (style) => lengthOf(style.paddingBottom) + lengthOf(style.borderBottomWidth);
const passesSpace = (style) => lowerEdge(style) === 0 && /^(?:block|list-item)$/.test(style.display) && /^(?:visible|clip)$/.test(style.overflowY || 'visible');
const spaceUnder = (style) => (/^inline/.test(style.display) ? 0 : Math.max(0, lengthOf(style.marginBottom)));
const lastPiece = (el) => {
	const pieces = el.getClientRects();
	return pieces.length ? pieces[pieces.length - 1] : null;
};

/** The last child of a box that stands in its flow: none that is hidden, placed apart or floated. */
function lastInFlow(ctx, el) {
	for (let at = el.lastElementChild; at; at = at.previousElementSibling) {
		const style = ctx.win.getComputedStyle(at);
		if (style.display === 'none' || OUT_OF_FLOW.test(style.position) || (style.cssFloat || 'none') !== 'none') continue;
		return at;
	}
	return null;
}

/**
 * What the list says of one box: { box, last, under, room }, or null where it holds no space that could be
 * cut off (THE FLOOR THE BROWSER KEEPS > WHICH BOXES). `edges`: the lower edges of holders already read.
 */
function floorOf(ctx, box, edges = new Map()) {
	const { win } = ctx;
	const own = win.getComputedStyle(box);
	if (!/^(?:block|list-item|flow-root)$/.test(own.display) || passesSpace(own)) return null;
	const last = lastInFlow(ctx, box);
	if (!last) return null;
	let space = spaceUnder(win.getComputedStyle(last));
	for (let at = last, deep = 0; deep < FLOOR_DEEP; deep += 1) {
		if (!passesSpace(win.getComputedStyle(at))) break;
		const next = lastInFlow(ctx, at);
		if (!next) break;
		space = Math.max(space, spaceUnder(win.getComputedStyle(next)));
		at = next;
	}
	if (space < FLOOR_LEAST) return null;
	let room = 0;
	for (let up = box.parentElement; up && up !== ctx.text && up !== ctx.doc.body; up = up.parentElement) {
		if (!edges.has(up)) edges.set(up, lowerEdge(win.getComputedStyle(up)));
		room += edges.get(up);
	}
	return { box, last, under: space + lowerEdge(own), room };
}

/** The boxes of the text that can hold a floor, in the page's order (THE FLOOR THE BROWSER KEEPS). */
export function listFloors(ctx) {
	const list = [];
	const edges = new Map();
	for (const box of Array.from((ctx.text || ctx.doc.body).querySelectorAll(FLOOR_HOLDERS))) {
		const last = box.lastElementChild;
		if (!last) continue;
		if (FLOOR_IN_LINE.test(last.localName) && !/(?:^|\s)katex-display(?:\s|$)/.test(typeof last.className === 'string' ? last.className : '')) continue;
		const one = floorOf(ctx, box, edges);
		if (one) list.push(one);
	}
	return list;
}

/** True where a box of the list stands cut although it has room (`foot`: where the columns end, in its px). */
function cutWithRoom(one, foot) {
	const box = lastPiece(one.box);
	const last = lastPiece(one.last);
	if (!box || !last) return false;
	return last.bottom + one.under - box.bottom > FLOOR_LEAST && foot - box.bottom > one.room + 2 * FLOOR_LEAST;
}

/** How a box of the list reads where it stands, as text: where its last piece is, and what cutWithRoom judges it by. */
function floorReads(one, foot) {
	const box = lastPiece(one.box);
	const last = lastPiece(one.last);
	if (!box || !last) return '';
	return [box.left, box.top, box.bottom, last.bottom, one.under, one.room, foot].map((px) => Math.round(px * 100) / 100).join(' ');
}

/**
 * Looks at the boxes of `kept` ({ list, deaf }: layUp's, made by listFloors at its first look) and marks
 * for layout the ones the browser took from its cache cut, although they have room where they stand now
 * (THE FLOOR THE BROWSER KEEPS). `foot`: where the columns end. Returns how many it marked. `deaf`: the boxes
 * that did not hear the mark, each with how it read then (box -> floorReads): left alone while they read so.
 */
export function relayFloors(ctx, foot, kept) {
	const tried = new Set();
	let anew = 0;
	for (let round = 0; round < FLOOR_ROUNDS; round += 1) {
		let marked = 0;
		for (let k = 0; k < kept.list.length; k += 1) {
			let one = kept.list[k];
			if (!one || one.box.isConnected === false || !cutWithRoom(one, foot)) continue;
			if (kept.deaf.get(one.box) === floorReads(one, foot)) continue;
			one = floorOf(ctx, one.box);
			kept.list[k] = one;
			if (!one || !cutWithRoom(one, foot)) continue;
			if (tried.has(one.box)) {
				kept.deaf.set(one.box, floorReads(one, foot));
				continue;
			}
			tried.add(one.box);
			layAnew(ctx, [one.box]);
			marked += 1;
		}
		if (marked === 0) break;
		anew += marked;
	}
	return anew;
}

// ---------------------------------------------------------------- what the layout says

/** The top-level blocks of the article, in order: a post's header and title block, then the text's children. */
function topBlocks(ctx) {
	const { root, text } = ctx;
	const list = [];
	if (text !== root) {
		for (const child of Array.from(root.children)) {
			if (child === text) break;
			list.push(child);
		}
	}
	list.push(...Array.from(text.children));
	return list.filter((el) => !NO_BLOCK.test(el.localName));
}

/** The first element at the top of `el` and the last at its foot, down the first and last children. */
function edgeChain(el, first) {
	const chain = [];
	for (let node = el; node; node = first ? node.firstElementChild : node.lastElementChild) chain.push(node);
	return chain;
}

/**
 * Why a block starts where it does. Only a block at the top of a sheet after the first has a
 * reason other than 'flow': a break rule, or the room it left on the sheet before.
 */
function whyOf(ctx, block, before, prevFree, H, breaks) {
	const cs = ctx.win.getComputedStyle(block.el);
	if (cs.page && cs.page !== 'auto') return 'landscape';
	if (block.sheet === 1 || block.y > 1) return 'flow';
	if (edgeChain(block.el, true).some((el) => breaks.forcedBefore.has(el))) return 'forced';
	if (before && edgeChain(before.el, false).some((el) => breaks.forcedAfter.has(el))) return 'forced';
	if (prevFree > HOLE * H) return 'hole';
	if (prevFree <= FLOW_ROOM) return 'flow';
	const held = cs.breakInside === 'avoid' || cs.breakInside === 'avoid-page' || cs.breakInside === 'avoid-column';
	const withNext = before && /^avoid/.test(ctx.win.getComputedStyle(before.el).breakAfter);
	if (held || withNext || /^avoid/.test(cs.breakBefore)) return 'keep';
	return 'nofit';
}

/** Blocks, sheets and headings, read from the layout in place (see the contract). */
function describe(ctx, api, breaks) {
	const { doc } = ctx;
	const top = doc.body.getBoundingClientRect().top;
	const columnLeft = (sheet) => api.originX - ctx.win.scrollX + (sheet - 1) * api.pitch;
	const round = (v) => Math.round(v * 10) / 10;
	const perSheet = Array.from({ length: api.sheets }, (_, k) => ({ n: k + 1, used: 0, free: api.H, first: null, last: null, landscape: false }));
	const blocks = [];
	for (const el of topBlocks(ctx)) {
		const pieces = rects(el);
		if (!pieces.length) continue;
		const sheet = api.colOfX(pieces[0].left) + 1;
		const last = api.colOfX(pieces[pieces.length - 1].left) + 1;
		const block = {
			el,
			i: blocks.length,
			tag: el.localName,
			sheet,
			x: round(pieces[0].left - columnLeft(sheet)),
			y: round(pieces[0].top - top),
			w: round(Math.max(...pieces.map((r) => r.width))),
			h: round(pieces.reduce((sum, r) => sum + r.height, 0)),
			spans: last - sheet + 1,
			why: 'flow',
		};
		for (const r of pieces) {
			const page = perSheet[api.colOfX(r.left)];
			if (!page) continue;
			page.used = Math.max(page.used, Math.min(api.H, r.bottom - top));
			if (page.first === null) page.first = block.i;
			page.last = block.i;
		}
		blocks.push(block);
	}
	for (const page of perSheet) {
		page.used = round(page.used);
		page.free = round(api.H - page.used);
	}
	blocks.forEach((block, k) => {
		const prev = perSheet[block.sheet - 2];
		block.why = whyOf(ctx, block, blocks[k - 1], prev ? prev.free : 0, api.H, breaks);
		if (block.why === 'landscape') for (let n = block.sheet; n < block.sheet + block.spans; n += 1) if (perSheet[n - 1]) perSheet[n - 1].landscape = true;
	});
	const headings = new Map();
	for (const heading of Array.from(ctx.root.querySelectorAll(ctx.sel.html.headings))) {
		if (isOurs(heading) || !heading.getClientRects().length) continue;
		headings.set(heading, api.textSheetOf(heading));
	}
	return { blocks, perSheet, headings };
}

// ---------------------------------------------------------------- one measure

/**
 * Runs every undo of a layout, each on its own: one that fails must not leave the others in the page. The
 * first failure is thrown once all were tried.
 */
function undoAll(steps) {
	let failure = null;
	for (const step of steps) {
		try {
			step();
		} catch (error) {
			if (!failure) failure = error;
		}
	}
	if (failure) throw failure;
}

/** Whether a window's engine repeats a table's head in columns, asked once (headsRepeat). */
const HEADS_REPEAT = new WeakMap();

/**
 * True where this engine repeats a table's head in columns by itself, asked of the engine, once a window: a
 * small table in two columns off the screen, its head not to be broken, as the browser's print rule makes
 * it, and a sixth of the column tall (a head over a quarter is not repeated). Where heads are repeated, the
 * first row of the second column starts under a head. Chrome 156 does. An
 * engine that does not, one this cannot be asked of, and one without cascade layers (BROWSER_PRINT is given
 * in one) keep the rows put in by script (repeatHeads).
 */
export function headsRepeat(ctx) {
	const { win, doc } = ctx;
	if (HEADS_REPEAT.has(win)) return HEADS_REPEAT.get(win);
	let answer = false;
	let box = null;
	try {
		if (typeof win.CSSLayerBlockRule !== 'undefined' && doc.body) {
			const cell = 'height:20px!important;padding:0!important;border:0!important;font:10px/20px monospace!important;';
			const row = `<tr style="display:table-row!important;border:0!important;"><td style="display:table-cell!important;${cell}">x</td></tr>`;
			box = doc.createElement('div');
			box.setAttribute(MADE, '');
			box.setAttribute('aria-hidden', 'true');
			box.setAttribute(
				'style',
				'position:absolute!important;left:-9999px!important;top:0!important;width:440px!important;height:120px!important;margin:0!important;padding:0!important;border:0!important;' +
				'column-width:200px!important;column-count:auto!important;column-gap:40px!important;column-fill:auto!important;visibility:hidden!important;contain:layout style!important;overflow:visible!important;',
			);
			box.innerHTML =
				'<table style="display:table!important;overflow:visible!important;border-collapse:collapse!important;border-spacing:0!important;margin:0!important;border:0!important;width:100px!important;">' +
				`<thead style="display:table-header-group!important;break-inside:avoid!important;"><tr style="display:table-row!important;border:0!important;"><th style="display:table-cell!important;${cell}">h</th></tr></thead>` +
				`<tbody style="display:table-row-group!important;">${row.repeat(8)}</tbody></table>`;
			doc.body.appendChild(box);
			const left = box.getBoundingClientRect().left;
			const top = box.getBoundingClientRect().top;
			const head = box.querySelector('th').getClientRects()[0];
			// (The first body row that stands in the second column: under a head, or at the column's top.)
			const second = Array.from(box.querySelectorAll('tbody tr'))
				.map((one) => one.getClientRects()[0])
				.find((rect) => rect && rect.left - left > 120);
			answer = Boolean(head && head.height > 0 && second && second.top - top >= head.height / 2);
		}
	} catch {
		answer = false;
	} finally {
		if (box && box.parentNode) box.parentNode.removeChild(box);
	}
	HEADS_REPEAT.set(win, answer);
	return answer;
}

/** Takes a layout kept by `show` away; nothing when there is none. */
export function unshow(ctx) {
	const live = ctx.cache.get(SHOWN);
	if (!live) return;
	ctx.cache.delete(SHOWN);
	live.undo();
}

/**
 * Takes a kept layout away as a measure that ends does: the page laid out for the screen again and its scroll
 * put back. For a layout that was kept for the preview and that nobody shows after all (lifecycle.js).
 */
export function unshowWhole(ctx) {
	const live = ctx.cache.get(SHOWN);
	if (!live) return;
	try {
		unshow(ctx);
	} finally {
		const { win, doc } = ctx;
		void doc.body.offsetHeight;
		const [x, y] = Array.isArray(live.scroll) ? live.scroll : [win.scrollX, win.scrollY];
		if (win.scrollX !== x || win.scrollY !== y) win.scrollTo(x, y);
	}
}

/** Switches off, for the measure, the edition's style elements that must not count; returns their undo. */
function quietStyles(doc) {
	const quiet = Array.from(doc.querySelectorAll(OFF_WHILE_MEASURING)).filter((style) => !style.disabled);
	for (const style of quiet) style.disabled = true;
	return () => {
		for (const style of quiet) style.disabled = false;
	};
}

/**
 * Marks the dropdowns that are closed on paper and hold nothing that is laid out: no `open` attribute, their
 * content kept out of layout by the browser (::details-content under content-visibility: hidden), and every
 * child but the summary display:none (the theme's own collapsed box). CLOSED_RULE, in the measure's style
 * elements, gives a marked dropdown's content box the same containment without the lock.
 *
 * Why. A rect asked of a node inside a locked part makes the browser lay that part out for the one answer,
 * and inside the measure's columns nothing limits a layout to a part: every column is laid out again (10 to
 * 20 ms a time on a page of 76 sheets, by test). The measure's readers walk the whole text several times, so
 * 14 closed dropdowns cost a count 1.6 of its 3.5 seconds, for answers that were all "no boxes". The marked
 * box lays out as the locked one does: an empty box under size, layout, style and paint containment. A
 * dropdown that holds anything else (a child that is laid out, text of its own) is left as it is, and so is
 * every dropdown in a browser without ::details-content: there the count is slower, never different.
 * Read with the print rules in force (the "open" option opens dropdowns by a print rule, with no attribute).
 * Returns the undo.
 */
export function markClosed(ctx) {
	const { doc, win } = ctx;
	const found = [];
	let known = false;
	try {
		known = Boolean(win.CSS && win.CSS.supports(CLOSED_PART));
	} catch {
		known = false;
	}
	if (known) {
		for (const details of Array.from(doc.querySelectorAll('details:not([open])'))) {
			if (win.getComputedStyle(details, '::details-content').contentVisibility !== 'hidden') continue;
			let summary = null;
			let empty = true;
			// (White space between the children makes no box where it collapses; where it is kept, it would.)
			const collapses = /^(normal|nowrap)$/.test(win.getComputedStyle(details).whiteSpace);
			for (const child of Array.from(details.childNodes)) {
				if (child.nodeType === 3) {
					if (child.nodeValue && (!collapses || /\S/.test(child.nodeValue))) empty = false;
				} else if (child.nodeType === 1) {
					if (!summary && child.localName === 'summary') summary = child;
					else if (win.getComputedStyle(child).display !== 'none') empty = false;
				}
				if (!empty) break;
			}
			if (!empty) continue;
			found.push(details);
		}
	}
	// (Every dropdown is read before the first is marked: a read that throws leaves no mark behind, and no
	// mark comes between two reads, which would have the styles reckoned again for each.)
	const marked = [];
	const undo = () => {
		for (const details of marked.splice(0)) details.removeAttribute(CLOSED);
	};
	try {
		for (const details of found) {
			details.setAttribute(CLOSED, '');
			marked.push(details);
		}
	} catch (error) {
		undo();
		throw error;
	}
	return undo;
}

/** The style sheets of the page now, each with how many rules it holds (-1: not to be read). */
function sheetsNow(doc) {
	return Array.from(doc.styleSheets, (sheet) => {
		let rules = -1;
		try {
			rules = sheet.cssRules.length;
		} catch {
			rules = -1;
		}
		return { sheet, rules, off: Boolean(sheet.disabled) };
	});
}

/** True when the page's style sheets are those of `before` (sheetsNow): the same ones, as long, switched as they were. */
function sameSheets(doc, before) {
	const now = sheetsNow(doc);
	return now.length === before.length && now.every((one, at) => one.sheet === before[at].sheet && one.rules === before[at].rules && one.off === before[at].off);
}

/**
 * The measure's layout, standing: the page laid out as columns, with what a measure reads it by. Returns
 * { read(fn), touch(nodes), audit(), rest(), up(), resting(), keep(boxes, write), settleScroll(), end() }:
 *   read(fn)   one measure's result (see the contract) for one reader: `fn(api)` gives `answer`; with no fn
 *              the result describes every block. It may be called again and again while the page does not
 *              change: each reader sees the layout a measure of its own would have made.
 *   rest()     takes the columns away BEFORE the page changes and leaves the frame up (see below); nothing
 *              is laid out. up() makes the columns again, afresh, for the page as it then is; read() does
 *              so by itself. resting() says whether the columns are down.
 *   keep()     leaves the layout for the preview (the cache's SHOWN entry) and returns what `show` adds.
 *              keep(boxes, write) first lets `write()` change the own style of `boxes` through the ledger,
 *              under the layout (unclipWalk's amend).
 *   end()      takes the layout away and puts the page back, once.
 * Throws when the layout cannot be made; the page is put back first.
 *
 * A FRAME AND COLUMNS
 *   The frame is what a layout needs that the settle's own changes do not touch: the edition's style
 *   elements that must not count switched off, every media list turned to its answer on paper, the
 *   browser's print rule for table heads. The columns are the rest: the dropdowns marked closed, the scroll
 *   boxes clipped, the body as columns, the head rows. The settle changes the page between two readings (a
 *   break mark, a sheet number) and then reads again. Each time the whole layout went down and up: the print
 *   rules off and on (two style passes over the page), the page laid out for the screen in between (a
 *   layout nobody reads), and laid out once more under the print rules before the probe. On a chapter of 82
 *   sheets of formulas that was about half of a count. Now only the columns go down (rest) and come up (up),
 *   through the probe each time: the probe lays the page out as one plain column, so the columns that follow
 *   are made afresh, never changed in place (Chrome's layout of columns changed in place gave 77 sheets for
 *   76, by test). The page is not laid out, and its scroll not touched, while the columns are down: nothing
 *   may read it then (settle.js changes it and reads only through a measure).
 *   If a style sheet came, went or changed while the columns were down (sameSheets), the frame is no longer
 *   the page's: it is taken down and put up whole, as every layout was before.
 *
 * THE ORDER, AND WHY
 *   The fitted tables, listings and formulas take their type from their box's width (container units), and
 *   in such a document Chrome lays the whole page out to answer any question about a style while the page
 *   has changed. So the first question (markClosed's) is asked only when the probe is in: the layout it
 *   forces is then the plain column, which the width is read from anyway. Asked before, it forced a layout
 *   of the page at the window's width that nothing read. The browser's print rule goes in before that
 *   question too: put in after it, its cascade layer had every style reckoned a second time.
 */
function layUp(ctx, { whole = false, stand: mayStand = true } = {}) {
	const { win, doc } = ctx;
	const html = doc.documentElement;
	let started = win.performance.now();
	// (A layout kept for the preview is taken away first, whatever this measure is for: a count on top
	// of it would read the columns as one wide box. The preview shows its sheets again afterwards.)
	unshow(ctx);
	const scroll = [win.scrollX, win.scrollY];
	// (The margins are read once, here, with the page as on screen: the columns made again later, under
	// the print rules, take these.)
	const margins = readMargins(win, html);
	const area = textArea(ctx.options, margins);
	const base = { W: area.w + (html.hasAttribute(NOTES_ATTRIBUTE) ? NOTE_ROOM : 0), H: area.h };
	const env = { w: base.W, h: base.H, unknown: [], matchMedia: (text) => win.matchMedia(text) };
	// (Paper's scale against this screen's, read here too, before anything changes: where the two differ the
	// body is laid out under a zoom that makes them one, and drawn back to its size (scale.js).)
	const paper = paperScale(ctx);
	const scaled = scaleRules(paper);
	const unscaled = dialogRule(paper);
	// (Everything below changes the page: a style switched off, media lists switched, closed dropdowns
	// marked, the body laid out as columns, scroll boxes clipped, spacer rows. end() undoes all of it, and
	// a throw while the layout is made ends it at once, so the page is never left in the measuring state.)
	let loud = null;
	let flip = null;
	let browser = null;
	let unseen = null; // the rule that keeps the formulas' hidden copies out of the measure's layouts (unseenParts)
	let sheets = null; // the page's style sheets as the frame found them (sheetsNow)
	let cols = null; // the columns that stand: { closed, style, unclip, spacers, land, W, H, shrink, docWidth, api }
	let making = null; // ...and the ones being made, for a throw: { closed, probe, style, unclip, spacers }
	let first = true;
	let up = true;
	// (The walk of the boxes that print otherwise than they lay out, made from the walk before where the
	// page changed little in between: unclipAgain. `whole`: every walk is of the whole page.)
	let walked = null; // what the last walk found
	let loose = null; // the boxes not trusted to hold what is in them, of the notes that stand (WHAT A WALK NOTES BESIDE)
	let noted = []; // ...and those notes: the last walk's, with what a look at the standing columns made again
	/** What the ledger has named since the last walk: the boxes and the texts, what stood after each box then, what held each then. */
	const noChange = () => ({ boxes: new Set(), texts: new Set(), after: new Set(), alone: new Set() });
	let changed = noChange();
	// (THE COLUMNS THAT STAY, below: what the ledger has named since the last look at the columns as they stand)
	let since = noChange();
	let stale = false; // the page changed under the columns that stand: the next reader looks first (refresh)
	let stood = 0; // how many times these columns have stayed up through a change, vouched for or not yet
	let floors = null; // the boxes that can hold a floor, and the ones left alone: { list, deaf } (THE FLOOR THE BROWSER KEEPS)
	let rootOfWalk = null; // the walk's root, asked once a layout
	/** True for a node of the page that the walk does not reach: its root, or anything outside it. */
	const beyondWalk = (el) => {
		if (!el.isConnected) return false;
		if (!rootOfWalk) rootOfWalk = walkRoot(ctx);
		return el === rootOfWalk || !rootOfWalk.contains(el);
	};
	let unknown = false; // ...or a change it could not name
	let rescaled = false; // the root's spaces were written at a factor since the columns were made (touch > A LOOK'S SPACES)
	let partial = false; // the walk that stands was made from the one before: audit() has work
	let laid = null; // how long the columns that stand took: { probe, walk, columns, whole }; { stood, look } after a change they stayed up through
	const tenth = (ms) => Math.round(ms * 10) / 10;
	// (Where the count is exact and the engine repeats a table's head in columns, it does so itself here,
	// given its own print rule; anywhere else rows stand in for the heads.)
	const ownHeads = Boolean(ctx.caps.exactCount) && headsRepeat(ctx);
	const settleScroll = () => {
		if (win.scrollX !== scroll[0] || win.scrollY !== scroll[1]) win.scrollTo(scroll[0], scroll[1]);
	};
	const frameUp = () => {
		loud = quietStyles(doc);
		flip = flipMedia(doc, env);
		unseen = measureStyle(doc, unseenParts(ctx), false);
		doc.head.appendChild(unseen);
		if (ownHeads) {
			browser = measureStyle(doc, BROWSER_PRINT, false);
			doc.head.insertBefore(browser, doc.head.firstChild);
		}
		sheets = sheetsNow(doc);
	};
	/** The frame's parts away, each tried (the caller gathers what they throw). */
	const frameDown = () => [
		() => {
			if (browser) browser.remove();
			browser = null;
		},
		() => {
			if (unseen) unseen.remove();
			unseen = null;
		},
		() => {
			if (flip) flip.undo();
			flip = null;
		},
		() => {
			if (loud) loud();
			loud = null;
		},
	];
	/** One set of columns away (those that stand, or those a throw left half made). */
	const columnsDown = (one) => [
		() => one.probe && one.probe.remove(),
		() => one.spacers.forEach((row) => row.remove()),
		() => one.unclip && one.unclip.undo(),
		() => one.style && one.style.remove(),
		() => one.closed && one.closed(),
	];
	const columnsUp = () => {
		const one = { closed: null, probe: null, style: null, unclip: null, spacers: [] };
		making = one;
		const t0 = win.performance.now();
		const size = ctx.ledger ? ctx.ledger.size : 0;
		let { W, H } = base;
		const land = landscapeFrame(ctx, area, W, GAP, margins); // a landscape sheet's hooks (landscape.js), null without one
		// Chrome shrinks every sheet when anything is wider than the sheet: it lays the document out
		// again at the width of its widest box (at most MOST_SHRINK times the sheet's) and scales the sheets down.
		// That width is read first, in one plain column at the sheet's width, the print rules in force.
		/** The probe's rules: the page as one plain column of this width. */
		const plain = (width) => `html { overflow: visible !important; } body { box-sizing: content-box !important; width: ${width}px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; overflow: visible !important;${scaled} }${unscaled}${CLOSED_RULE}`;
		one.probe = measureStyle(doc, plain(W), false);
		if (land) one.probe.textContent += land.hide;
		doc.head.appendChild(one.probe);
		// (The first question about a style: asked with the probe in. See THE ORDER, AND WHY.)
		one.closed = markClosed(ctx);
		let docWidth = doc.body.scrollWidth;
		// Something sticks out past the sheet's edge: it is brought in (it is laid out as on paper now).
		if (docWidth > W + WIDE_SLACK) {
			bringIn(ctx, { W, docWidth, edge: doc.body.getBoundingClientRect().left + W });
			docWidth = doc.body.scrollWidth;
		}
		if (land) docWidth = Math.max(docWidth, land.overflow(one.probe));
		// (What was brought in just now changed the page under this very layout: the walk is whole then.)
		const brought = ctx.ledger ? ctx.ledger.size !== size : false;
		/** The walk's look: from the walk before where the page changed little in between, else of the whole page. */
		const look = () => {
			const again = !whole && walked && !unknown && !brought ? unclipAgain(ctx, walked, changed) : null;
			partial = Boolean(again);
			return again || unclipFind(ctx, walkRoot(ctx), false);
		};
		// (The look is a question about styles, and it is asked with the probe still in: the layout the probe's own
		// questions made answers it. Asked after the probe had gone, it had the browser lay the page out once more
		// at the window's width, a layout that nothing read (THE ORDER, AND WHY). The probe's rules are html's and
		// the body's own, and neither is looked at; what they change for the boxes that are is the width the page
		// is laid out at, and that is to be the width the columns will have: a clip, a place, or a box itself that
		// a container query gives is then the one the sheets have, where the window's width gave the screen's (a
		// made-up page so built was counted at 16 sheets and printed at 14). So a page that stays wider than its
		// sheets has the probe at the width it is shrunk from before the look, which costs such a page a layout;
		// and where a sheet is turned the look is made under the probe too, which shows the turned pieces at their
		// own sheet's width by then (landscape.js > overflow, at). Made at the sheet's width for a page laid out
		// wider, and at the window's where a sheet is turned, the look passed over a box that a container query
		// displays at the columns' width alone, with everything in it: a made-up page of 11 sheets was counted at
		// 10. No page of the sites has such a box.)
		const wider = docWidth > W + WIDE_SLACK ? Math.min(docWidth / W, MOST_SHRINK) : 1;
		if (wider !== 1) one.probe.textContent = `${plain(W * wider)}${land ? land.at(W * wider) : ''}`;
		const t0look = win.performance.now();
		const found = look();
		const looked = win.performance.now() - t0look;
		one.probe.remove();
		one.probe = null;
		const t1 = win.performance.now() - looked;
		let shrink = 1;
		let cut = false; // the page stays wider than its sheets after the largest shrink: paper cuts it off
		if (docWidth > W + WIDE_SLACK) {
			shrink = Math.min(docWidth / W, MOST_SHRINK);
			cut = docWidth > W * MOST_SHRINK + WIDE_SLACK;
			W *= shrink;
			H *= shrink;
		}
		// The sheet's text area as a column box. html keeps the page area's height, as on paper (percent heights).
		one.style = measureStyle(
			doc,
			`html { height: ${H}px !important; overflow: visible !important; scroll-behavior: auto !important; }` +
				`body { box-sizing: content-box !important; width: ${W}px !important; height: ${H}px !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important;` +
				` column-width: ${W}px !important; column-gap: ${GAP}px !important; column-fill: auto !important; column-rule: none !important; overflow: visible !important;${scaled} }` +
				unscaled +
				CLOSED_RULE,
			true,
		);
		if (land) one.style.textContent += land.rules(W);
		walked = found;
		noted = NOTES.get(found) || [];
		loose = looseOf(noted);
		changed = noChange();
		since = noChange();
		stale = false;
		stood = 0;
		unknown = false;
		rescaled = false;
		one.unclip = unclipWalk(ctx, found);
		const t2 = win.performance.now();
		// (The column box comes in only now. Unclipped in the same update that turned the body into
		// columns, a box that was a scroll container until then was still laid out as one, and the same
		// page laid out afresh gave other breaks: 35 sheets counted on a 34-sheet page.)
		doc.head.appendChild(one.style);
		const originX = doc.body.getBoundingClientRect().left + win.scrollX;
		void doc.body.offsetHeight;
		laid = { probe: tenth(t1 - t0), walk: tenth(t2 - t1), columns: tenth(win.performance.now() - t2), whole: !partial };
		const gap = land ? land.gapFor(W) : GAP;
		const colOfX = (x) => Math.floor((x + win.scrollX - originX + GAP / 2) / (W + gap));
		one.spacers = ownHeads ? [] : repeatHeads(ctx, colOfX);
		if (land) land.reserve(one.style, H);
		Object.assign(one, { land, W, H, shrink, docWidth, originX, api: layoutApi(ctx, { W, H, originX, gap, cut, shrink, loose }) });
		making = null;
		cols = one;
	};
	const end = () => {
		if (!up) return;
		up = false;
		const going = [cols, making].filter(Boolean);
		cols = null;
		making = null;
		undoAll([
			...going.flatMap(columnsDown),
			...frameDown(),
			() => {
				void doc.body.offsetHeight;
				settleScroll();
			},
		]);
	};
	const rest = () => {
		if (!up || !cols) return;
		const going = cols;
		cols = null;
		stale = false;
		undoAll(columnsDown(going));
	};
	const again = () => {
		if (!up) throw new Error('the layout has ended');
		if (cols) return;
		started = win.performance.now();
		first = true;
		try {
			if (!sameSheets(doc, sheets)) {
				// (The page's style sheets changed while the columns were down: the frame is put up whole, the
				// page laid out for the screen in between and its scroll put back, as every layout once was.
				// A new sheet can change any box, so the page is walked whole too.)
				unknown = true;
				undoAll([
					...frameDown(),
					() => {
						void doc.body.offsetHeight;
						settleScroll();
					},
				]);
				frameUp();
			}
			columnsUp();
		} catch (error) {
			try {
				end();
			} catch {
				// every part was tried (undoAll)
			}
			throw error;
		}
	};
	/**
	 * THE COLUMNS THAT STAY
	 *   Taking the columns down for every change and making them again lays the whole page out twice (the
	 *   plain column, then the columns): 170 to 200 ms on a page of 81 sheets of formulas, once for every hole
	 *   closed and once for the numbers, where the change itself moves a picture's edge or a few spaces. The
	 *   browser lays such a change out from the layout that stands in 8 to 18 ms. So at the ledger's word the
	 *   caller asks stand(nodes) (after touch(), which notes the nodes for the next walk), and the columns
	 *   stay when all of this holds:
	 *     the ledger names the nodes, no more than STAND_MOST, all of them inside the walk;
	 *     none is a box the walk holds: such a box carries the walk's own properties in its style attribute,
	 *       and a change of that attribute made now would be remembered with them (amend() is for that);
	 *     no sheet is turned (a landscape frame has rules of its own for every layout), no row stands in for
	 *       a table's head, and nothing was wider than the sheet when the columns were made.
	 *   The next reader then looks first (refresh): the boxes the ledger named are looked at under the walk's
	 *   marks, as audit() looks at the whole page. One that a walk would now change (a mark that forces a
	 *   page break, a box that now scrolls) is not laid out here as it prints: the columns go and are made
	 *   afresh, as after any change. Otherwise only what this layout itself keeps is asked anew: how many
	 *   sheets there are.
	 *   WHAT IS NOT SEEN while the columns stay: something the change made wider than the sheet (the probe is
	 *   not asked), a box the walk holds that the page's rules would now leave alone, and a box that was not
	 *   displayed and is now by a rule that reaches it from another box (one the ledger names is asked). And the layout is
	 *   the browser's from the one before, not one made from nothing. So the caller ends on a layout made
	 *   afresh: stood() says whether the columns that stand have stayed up through a change, and settle.js
	 *   then describes the page, rests the layout, describes it again and takes any difference for a reason
	 *   to settle the page once more with nothing standing (`stand: false`).
	 */
	const stand = (nodes) => {
		if (!mayStand || !up || !cols || !nodes || unknown) return false;
		// (the root's spaces at another factor change every box's place: the columns are made from nothing, A LOOK'S SPACES)
		if (rescaled) return false;
		if (cols.land || cols.spacers.length > 0 || cols.shrink !== 1) return false;
		if (nodes.length > STAND_MOST) return false;
		for (const node of nodes) if (node && node.nodeType === 1 && cols.unclip.held.has(node)) return false;
		stale = true;
		stood += 1;
		return true;
	};
	/** The columns that stayed up through a change, before they are read again (THE COLUMNS THAT STAY). */
	const refresh = () => {
		stale = false;
		started = win.performance.now();
		// (Of the boxes that were not displayed, this look asks the ones the ledger named. One that a rule reaching
		// from another box has displayed since is met by the next walk, which asks each of them: unclipAgain.)
		const near = unknown ? null : unclipAgain(ctx, [], since, noted);
		if (!near || near.length > 0) {
			rest();
			again();
			if (laid) laid.fell = true;
			return;
		}
		// (the notes stand as the change left them: what it touched was asked again just now)
		noted = NOTES.get(near) || [];
		loose = looseOf(noted);
		const { W, H, originX } = cols;
		const frame = { W, H, originX, gap: GAP, cut: false, loose };
		let api = layoutApi(ctx, frame);
		// (what the browser would keep broken from the layout before is marked for layout first: THE BREAK
		// THE BROWSER KEEPS. A look back that fails or finds no answer: the columns are made afresh.)
		let anew = null;
		try {
			anew = relayBroken(ctx, api, since);
		} catch {
			anew = null;
		}
		if (anew === null) {
			rest();
			again();
			if (laid) laid.fell = true;
			return;
		}
		if (anew > 0) api = layoutApi(ctx, frame); // the sheets are counted on the layout made after the marks
		// (then what the browser took from its cache with its floor cut off although it has room now: THE
		// FLOOR THE BROWSER KEEPS. A look that fails marks nothing: the settle's last check stands as it did.)
		let floored = 0;
		try {
			if (!floors) floors = { list: listFloors(ctx), deaf: new Map() };
			floored = relayFloors(ctx, doc.body.getBoundingClientRect().top + H, floors);
		} catch {
			floored = 0;
		}
		if (floored > 0) api = layoutApi(ctx, frame);
		since = noChange();
		cols.api = api;
		first = true;
		laid = { stood: true, look: tenth(win.performance.now() - started), ...(anew > 0 ? { anew } : {}), ...(floored > 0 ? { floored } : {}) };
	};
	try {
		frameUp();
		columnsUp();
		return {
			read(fn) {
				if (!cols) again();
				else if (stale) refresh();
				const { api, unclip, land, shrink, docWidth } = cols;
				// (The first reader's time is the layout's too, as one measure's always was.)
				const from = first ? started : win.performance.now();
				const made = first ? laid : null; // the first reader of these columns is told what they took
				first = false;
				const answer = fn ? fn(api) : undefined;
				// (A measure with a read is one of the settle's rounds, which want their answer only: describing
				// every block took longer than the measure itself on a long page.)
				const detail = fn ? { blocks: [], headings: new Map(), perSheet: [] } : describe(ctx, api, unclip);
				if (land) land.amend(detail, api);
				return {
					exact: Boolean(ctx.caps.exactCount) && paper.sure,
					paper: ctx.options.paper,
					textArea: area,
					sheets: api.sheets,
					...detail,
					shrink,
					docWidth,
					heads: ownHeads ? 'browser' : 'rows',
					media: { ...flip.counts, unknown: env.unknown.slice() },
					answer,
					ms: Math.round((win.performance.now() - from) * 10) / 10,
					...(made ? { laid: made } : {}),
				};
			},
			/**
			 * The ledger's word of the nodes about to change (null: it cannot say which): for the next walk.
			 *
			 * A LOOK'S SPACES (`scaled`). A change of the page's root is a change the walk cannot follow: a rule may
			 * reach from the root to any box, so the page is walked whole after it. One change of the root is known
			 * better. To see how the page would end with its spaces smaller, the last-sheet step writes the spaces'
			 * tokens on the root at a factor, lays the page out once, reads its end and takes them back, up to eight
			 * times a count (lastsheet.js > endAt; of 1,146 page states that are asked none on 88, one on 306, two on 329, three on 117 and four on 304), and each of those layouts walked the whole page again: 16 ms a
			 * walk on the public page of window functions and 31 ms on the PostgreSQL reference with the machine
			 * busy, four walks a count, 62 and 125 ms of counts of 1071 and 1167 ms. What the walk asks of a box is
			 * whether it breaks, clips, scrolls or contains, how it is displayed, whether it has a minimum, and
			 * whether its ink may leave it (above.js > inkLeaves): words, and the signs of a few lengths. A length
			 * times a factor between 0.85 and 1 keeps its word and its sign. So where the caller says that the
			 * root's change is its spaces at a factor (`scaled`: settle.js > measurer > scaled), the walk that
			 * stands is kept for every box, and what the ledger names beside the root is looked at again as ever.
			 * The columns never stay through such a change (stand): every box's place moves with it.
			 *   What could prove it wrong is a rule that turns a length into a word: a container query in a
			 * font's units, or a style query on a token; a container query in px whose container's own width goes
			 * with the type or the spaces (a padding in em, or on a token); and a length reckoned as a token less a
			 * constant, whose sign can turn as the token shrinks (the print styles have such lengths for the space
			 * above and below a block only, and the walk asks about the margins at a box's sides). No rule of the
			 * edition is one; of the sites' own rules one is (a private site's, for a narrow box). Nothing rests
			 * on it either way: such a layout only says at which factor to settle the page afresh, and that settle
			 * starts from the root's change told plainly, with a walk of the whole page, and is believed for what
			 * it gives itself (lastsheet.js).
			 *   Only the root element itself is spoken for, and only while the caller says so: a change of anything
			 * else outside the walk, a change the ledger cannot name, and the same tokens written or taken back at
			 * any other time have the page walked whole, as they did.
			 */
			touch(nodes, scaled = false) {
				if (!nodes) {
					unknown = true;
					return;
				}
				// (noted twice: for the next walk, and for the next look at the columns if they stay up)
				const note = (kind, node) => {
					changed[kind].add(node);
					since[kind].add(node);
				};
				for (const node of nodes) {
					if (!node || unknown) continue;
					// (What holds a node now is noted now: the node may be out of the page by the time of the
					// walk, taken out or rolled back, or stand elsewhere.)
					const holder = node.parentElement;
					if (node.nodeType !== 1) {
						note('texts', node);
						if (!holder) continue;
						if (beyondWalk(holder)) unknown = true;
						else note('alone', holder);
						continue;
					}
					if (beyondWalk(node)) {
						// (the root's spaces at a factor, by the caller's word: A LOOK'S SPACES)
						if (scaled === true && node === doc.documentElement) rescaled = true;
						else unknown = true;
						continue;
					}
					note('boxes', node);
					if (holder) note('alone', holder);
					if (node.nextElementSibling) note('after', node.nextElementSibling);
				}
			},
			stand,
			/** How many changes the columns that stand have stayed up through (0: they were made afresh and nothing has changed since). */
			stood: () => (up && cols ? stood : 0),
			/**
			 * True when the walk that stands found what a walk of the whole page finds: asked once, when the
			 * settle has read all it reads. (It speaks for the walk, not for columns that stayed up through a change:
			 * what a rule reaching from another box brought into sight while they stood is met by the next walk, and
			 * the settle's closing layout is made afresh with one.) A walk made from the one before looks only near
			 * what changed; a rule
			 * that reaches from a changed box to one far from it is seen here, by one whole walk that reads and
			 * changes nothing: under the walk's marks no box may still be one a walk would change. That holds
			 * for a box the walk does not hold, for one it holds for something else (a box held for its page
			 * break that now scrolls as well), and for one that scrolls and would now be given a display or a
			 * minimum the walk left to the page. What it cannot see: a box the walk holds that the page's rules
			 * would now leave alone; the walk's own marks stand over what the page says of it. (No rule of the
			 * edition reaches so; a site's own could, from a box the settle changes to a far box that scrolls,
			 * and that box would then be measured clipped as before.)
			 */
			audit() {
				if (up && cols && stale) refresh();
				if (!up || !cols || !partial) return true;
				// (the rows the measure put in itself to stand for a table's repeated head are none of the page's)
				const own = cols.spacers.length ? new Set(cols.spacers) : null;
				const mine = own ? (node) => own.has(node) || (node.parentElement !== null && own.has(node.parentElement)) : null;
				if (unclipFind(ctx, walkRoot(ctx), false, mine, null, false).length > 0) return false;
				// (A box held because it scrolls: what the walk gave it went by its display and its minimums as
				// they were. Where the walk left one of them to the page, it can be read: one that would now
				// be given something more is no longer as a whole walk would have it.)
				for (const [el, what, minWidth, minHeight] of walked) {
					if (what === 'break-before' || what === 'break-after' || what === 'break-inside' || what === 'content-visibility') continue;
					const cs = win.getComputedStyle(el);
					if ((what !== 'block' && cs.display === 'block') || (minWidth !== 'auto' && cs.minWidth === 'auto') || (minHeight !== 'auto' && cs.minHeight === 'auto')) return false;
				}
				return true;
			},
			rest,
			up: again,
			resting: () => up && !cols,
			keep(boxes = null, write = null) {
				if (!up || !cols) throw new Error('no layout stands to be kept');
				if (stale) refresh();
				if (write) cols.unclip.amend(boxes || [], write);
				const shown = cols;
				const { api } = shown;
				const more = {
					W: shown.W,
					H: shown.H,
					pitch: api.pitch,
					back: paper.back,
					originX: shown.originX,
					sheetOf: api.sheetOf,
					lastSheetOf: api.lastSheetOf,
					textSheetOf: api.textSheetOf,
					colOfX: api.colOfX,
					loose: api.loose,
					repeats: shown.spacers.map((row) => ({ row, table: row.closest('table') })),
				};
				ctx.cache.set(SHOWN, { undo: () => undoAll([...columnsDown(shown), ...frameDown()]), scroll: scroll.slice() });
				up = false; // the preview's from here on: unshow() takes it away, end() no longer does
				cols = null;
				return more;
			},
			settleScroll,
			end,
		};
	} catch (error) {
		// (The failure that stopped the layout is the one to report, whatever its taking away adds.)
		try {
			end();
		} catch {
			// every part was tried (undoAll)
		}
		throw error;
	}
}

/** One measure (see the contract). Throws when the layout cannot be made or read; the page is put back first. */
export function measure(ctx, { read, show = false } = {}) {
	const started = ctx.win.performance.now();
	const layout = layUp(ctx);
	let kept = false;
	try {
		const result = layout.read(read);
		if (show) {
			Object.assign(result, layout.keep());
			kept = true;
			result.ms = Math.round((ctx.win.performance.now() - started) * 10) / 10;
		}
		return result;
	} finally {
		if (kept) layout.settleScroll();
		else layout.end();
	}
}

/**
 * A layout for more than one measure: { measure({ read }), touch(nodes), stand(nodes), stood(), audit(), rest(),
 * up(), resting(), keep(boxes, write), settleScroll(), end() } (layUp says what each does; `options.whole`:
 * every walk of the boxes is of the whole page; `options.stand: false`: the columns never stay up through a
 * change, layUp > THE COLUMNS THAT STAY). settle.js reads the page several times between two
 * changes of it (the last sheet, the holes, the numbers that stand, the description): each of those is one
 * measure's result, all from one layout. The caller rests it BEFORE the page changes (settle.js is told by
 * the ledger): its columns go, and the next measure makes them again for the page as it then is; or, where
 * stand(nodes) answers true, the columns stay and the next measure reads them as the browser has laid the
 * change out. The caller ends it when it is done, or keeps it for the preview; a throw from a reader leaves
 * it standing for the caller to end.
 */
export function standing(ctx, options = {}) {
	const layout = layUp(ctx, options);
	return {
		measure({ read } = {}) {
			return layout.read(read);
		},
		touch: layout.touch,
		stand: layout.stand,
		stood: layout.stood,
		audit: layout.audit,
		rest: layout.rest,
		up: layout.up,
		resting: layout.resting,
		keep: layout.keep,
		settleScroll: layout.settleScroll,
		end: layout.end,
	};
}
