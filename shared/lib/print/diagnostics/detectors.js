/**
 * diagnostics/detectors.js: what the engine can see is wrong by itself, so that a report names it
 * without anyone having to notice. Every detector is one small named function that returns issues,
 * each { code, severity, data }; the codes are SPEC 7.3's and the maintainer's guide lists them
 * (shared/lib/README.md). __tests__/detectors.test.mjs gives every detector a made-up measure or
 * made-up facts.
 *
 * WHEN EACH LOOKS
 *   afterEnter(ctx)            the settings and the browser: zoomed, paper-unpinned, approximate
 *   beforeCount(ctx)           what afterCount asks of the page as it is laid out, read before the
 *                              count (which may leave its layout up for the preview): { shown }
 *   afterCount(ctx, measured, seen)  the settle's own story, read from its result with no layout:
 *                              gap, empty-sheet, stranded-heading, orphan-label, overflow (a block past the
 *                              text area, or every sheet shrunk), settle-not-converged; and what
 *                              the count was made with: broken-picture, unsized, fonts-late
 *   inspect(view)              what only a look at the laid-out page can tell, done when a report
 *                              is made, so that a print never waits for it: shrunk, wrapped-code,
 *                              clipped, overflow (an element past the text area), slow
 *   The first two log what they find (ctx.log.issue); inspect() hands its issues to the report.
 *   An issue's data names its element (`el`, page.js names) and, where the measure says, its sheet
 *   (`sheet`) and its blocks (`blocks`, indexes into the measure's blocks).
 *
 * THE MEASURE AS READ HERE (SPEC 5.6)
 *   blocks[i] = { el, i, tag, sheet, x, y, w, h, spans, why }, x and w in px from the text area's
 *   left edge; `why` says why a block that opens a sheet starts there: 'flow', 'forced' (a break
 *   rule), 'keep' (held whole, or with the block before it), 'nofit' (it cannot break and did not
 *   fit the room left), 'hole' (it left a hole on the sheet before), 'landscape'. perSheet[n - 1] =
 *   { n, used, free, first, last, landscape }, with the indexes of the first and last block that
 *   have a part on sheet n. sheetEnding() tells from these why a sheet ends where it does.
 *
 * HOW TO CHANGE IT
 *   A new detector: one function that returns issues, called from the one of the three above that
 *   has what it needs; its code in the guide's table; its limit in LIMIT. A reader of the page
 *   (read*) stays apart from its judge, so that the judge has a test without a browser. A reader
 *   hands on the element itself as `el`; inspect() names only what was found (a name walks the
 *   page: naming every listing of a long page took most of a second).
 *   Logged by the core, never here: selector-drift, words-missing, failed:<piece>, not-ready,
 *   restore-mismatch, count-changed. fixed-box-left-out is the fixed form's, unread-directives is
 *   fit/directives.js's.
 */

import { failed } from '../fit/pictures.js';
import { NOTE_ROOM, readMargins, textArea } from '../measure/constants.js';
import { listMatches } from '../measure/paginate.js';
import { isOurs } from '../page.js';
import { eachFace } from '../paused.js';
import { SELECTORS } from '../selectors.js';
import { pathOf } from './format.js';

/** The limits the detectors hold the page to. */
export const LIMIT = Object.freeze({
	// A sheet that is not the last and is more than this share empty (SPEC 7.3: a quarter).
	gapShare: 0.25,
	// A sheet that holds no more than this many px holds nothing.
	emptyPx: 0.5,
	// Code and the text of a drawing under this size, in points (SPEC 7.3).
	smallestPt: 6.5,
	// A table or a picture drawn under this share of its size (SPEC 7.3).
	smallestScale: 0.7,
	// A line of a listing taller than this many of its shortest line has wrapped (the lab's proof).
	wrappedLine: 1.5,
	// Past an edge by more than this many px, and wider than widePx, is past it (the lab's proof).
	edgePx: 1,
	widePx: 4,
	// Every sheet drawn smaller than this, because something was wider than the sheet.
	shrink: 1.005,
	// The browser's zoom off 100% by more than this share.
	zoom: 0.05,
	// A box narrower than this, in px, is a control (a field, a handle), not content that can be cut.
	boxPx: 40,
	// The loading faces fonts-late names.
	fontsNamed: 5,
	// A step slower than this, in ms: twice what the lab measured (build-rules A11).
	slowMs: Object.freeze({ enter: 400, settle: 4400, restore: 100, ready: 12000 }),
	// How many texts of one drawing are read for their size.
	drawingTexts: 40,
});

/** A top-level heading. */
const HEADING = /^h[1-6]$/;

/** Running text: what a label line does not lead into (the prototype's print-poc.css:276). */
const RUNNING_TEXT = /^(?:p|h[1-6]|hr)$/;

/** The marks the engine sets at enter on a label line and on a paragraph that holds only a picture. */
const LEAD_MARK = 'data-pe-lead';
const NEXT_MARK = 'data-pe-next';
const FIGURE_MARK = 'data-pe-figure';

/** The mark on a text that a hole's repair let go of the block it was held to (measure/holes.js > releaseLead). */
const PARTED_MARK = 'data-pe-parted';

/** The share, in percent, a picture was drawn at to close a hole (the measure's mark). */
const FITTED_MARK = 'data-pe-fitted';

/** The mark a paper form sets on the page's element it prints in place of (forms/frame.js standIn, forms/mermaid.js). */
const HIDE_MARK = 'data-pe-hide';

/** The longest bold line that counts as a label (the prototype's print-poc.js:734-744). */
const LABEL_CHARS = 80;

/** Points per CSS pixel. */
const PT_PER_PX = 0.75;

/** The one overflow that shows what does not fit: hidden, clip, auto and scroll all cut it on paper. */
const SHOWS_OVERFLOW = /^(?:visible)?$/;

/** Elements that are ink themselves, whatever they hold: pictures, drawings, frames, controls. */
const GRAPHIC = /^(?:img|svg|canvas|video|iframe|object|embed|input|textarea|select|button)$/;

/** NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, and Node.TEXT_NODE (no globals in a module that also runs in Node). */
const SHOW_ELEMENTS_AND_TEXT = 0x1 | 0x4;
const TEXT_NODE = 3;

/** Rounds to tenths, or to hundredths for a share. */
const tenths = (number) => Math.round(number * 10) / 10;
const hundredths = (number) => Math.round(number * 100) / 100;

/** One issue. */
function issue(code, severity, data) {
	return { code, severity, data };
}

/** Logs every issue of a list. */
function logAll(ctx, issues) {
	for (const found of issues) ctx.log.issue(found.code, found.severity, found.data);
}

/** The name of a block, through `nameOf` when the block has its element. */
function nameOfBlock(block, nameOf) {
	return block && block.el && nameOf ? nameOf(block.el) : null;
}

/**
 * True for a block a paper form made in place of an element of the page (a Mermaid twin, a card,
 * an editor's listing): the reader's own content in its paper form, right after the element it
 * stands for, which is off paper.
 */
function isStandIn(block) {
	const before = block && block.el ? block.el.previousElementSibling : null;
	return Boolean(before && before.hasAttribute(HIDE_MARK) && !isOurs(before));
}

/** True for a block the engine made (its contents list, a spacer): no part of the reader's page. A stand-in is. */
function isEngineBlock(block) {
	return Boolean(block && ((block.el && isOurs(block.el)) || String(block.tag || '').startsWith('pe:'))) && !isStandIn(block);
}

/** The last block of the reader's own on sheet n, as an index, or -1. */
function lastOwnBlock(measured, n) {
	const sheet = measured.perSheet[n - 1];
	let at = sheet && Number.isInteger(sheet.last) ? sheet.last : -1;
	while (at >= 0 && isEngineBlock(measured.blocks[at])) at -= 1;
	return at;
}

/** The first block of the reader's own after block `at`, or null. */
function nextOwnBlock(measured, at) {
	let next = at + 1;
	while (measured.blocks[next] && isEngineBlock(measured.blocks[next])) next += 1;
	return measured.blocks[next] || null;
}

/** True when the measure has what the measure's detectors read. */
function measuredEnough(measured) {
	return Boolean(measured && Array.isArray(measured.blocks) && Array.isArray(measured.perSheet) && measured.perSheet.length > 0);
}

/** True when a block leads into the next one, which a print keeps it with: a heading, or a label. */
function leadsInto(block, next) {
	return Boolean(next) && (HEADING.test(block.tag) || isLabel(block, next));
}

/**
 * Why sheet n ends where it does: { why, next, chain }. `next` is the block that opens sheet n + 1
 * and `chain` the blocks that went over together: the opening one and, while a block leads into
 * the next (a heading, a label), the next one too. why is 'end' (the last sheet), 'split' (a block
 * runs on from sheet n), or the opening block's own why ('flow' when the sheet was full).
 */
export function sheetEnding(measured, n) {
	if (!measuredEnough(measured) || n >= measured.perSheet.length) return { why: 'end', next: null, chain: [] };
	const { blocks } = measured;
	const opening = blocks[measured.perSheet[n].first];
	if (!opening) return { why: null, next: null, chain: [] };
	if (opening.sheet < n + 1) return { why: 'split', next: opening.i, chain: [opening.i] };
	const chain = [opening.i];
	for (let at = opening; leadsInto(at, blocks[at.i + 1]) && blocks[at.i + 1].sheet === n + 1; at = blocks[at.i + 1]) chain.push(at.i + 1);
	return { why: opening.why || 'flow', next: opening.i, chain };
}

/**
 * True when sheet n ends where it does for a landscape sheet: the next sheet is one (its block's
 * why is 'landscape', or the measure marks the sheet), or sheet n is one and the portrait text
 * goes on after it (measure/landscape.js: the block after a unit has why 'landscape' too).
 */
function endsForLandscape(measured, sheet, ending) {
	const next = measured.perSheet[sheet.n];
	return ending.why === 'landscape' || Boolean(next && next.landscape) || Boolean(sheet.landscape);
}

/**
 * gap: a sheet more than a quarter empty that is not the last, with the chain of blocks that went
 * to the next sheet together. A gap made by a forced break (a section that starts a sheet) or by a
 * landscape sheet (the sheet before one ends early by design) is info.
 */
export function gaps(measured, nameOf) {
	if (!measuredEnough(measured) || !measured.textArea) return [];
	const found = [];
	for (const sheet of measured.perSheet.slice(0, -1)) {
		if (!(sheet.free > measured.textArea.h * LIMIT.gapShare)) continue;
		const ending = sheetEnding(measured, sheet.n);
		const chain = ending.chain.map((i) => nameOfBlock(measured.blocks[i], nameOf));
		found.push(issue('gap', ending.why === 'forced' || endsForLandscape(measured, sheet, ending) ? 'info' : 'warn', {
			sheet: sheet.n, blocks: ending.chain, el: chain[0] || null, chain, why: ending.why,
			free: Math.round(sheet.free), share: hundredths(sheet.free / measured.textArea.h),
		}));
	}
	return found;
}

/**
 * empty-sheet: a sheet on which nothing stands, and which is neither the last nor a landscape one. No page
 * asks for one: it is a box of no height that came to stand alone between the foot of a full sheet and a
 * block that opens a new one (seen of a page mark that had given its words away: forms/page-marks.js). Told
 * with the block that ends the sheet before it and the one that opens the sheet after it.
 */
export function emptySheets(measured, nameOf) {
	if (!measuredEnough(measured)) return [];
	const found = [];
	for (const sheet of measured.perSheet.slice(0, -1)) {
		if (sheet.landscape || sheet.used > LIMIT.emptyPx) continue;
		const before = lastOwnBlock(measured, sheet.n - 1);
		const next = measured.blocks[measured.perSheet[sheet.n].first];
		found.push(issue('empty-sheet', 'warn', {
			sheet: sheet.n,
			after: before >= 0 ? nameOfBlock(measured.blocks[before], nameOf) : null,
			el: next ? nameOfBlock(next, nameOf) : null,
			why: next ? next.why || 'flow' : null,
		}));
	}
	return found;
}

/** A heading block's level (2 for h2). */
function levelOf(block) {
	return Number(block.tag.slice(1));
}

/** True when a heading holds the block after it: anything but a heading of the same or a higher level (measure/breaks.js afterHead). */
function holds(heading, next) {
	return Boolean(next) && !(HEADING.test(next.tag) && levelOf(next) <= levelOf(heading));
}

/**
 * stranded-heading: a heading, or a run of headings, that ends a sheet while what it holds starts
 * the next. A heading followed by one of the same or a higher level holds nothing (a section with
 * no text), so it is not stranded; of a run, only the headings that lead into what follows are.
 */
export function strandedHeadings(measured, nameOf) {
	if (!measuredEnough(measured)) return [];
	const found = [];
	for (const sheet of measured.perSheet.slice(0, -1)) {
		const run = [];
		for (let at = lastOwnBlock(measured, sheet.n); at >= 0; at -= 1) {
			const block = measured.blocks[at];
			if (!block || !HEADING.test(block.tag) || block.sheet !== sheet.n) break;
			run.unshift(at);
		}
		const after = run.length > 0 ? nextOwnBlock(measured, run[run.length - 1]) : null;
		if (!after || after.sheet <= sheet.n || !holds(measured.blocks[run[run.length - 1]], after)) continue;
		let from = run.length - 1;
		while (from > 0 && holds(measured.blocks[run[from - 1]], measured.blocks[run[from]])) from -= 1;
		const stranded = run.slice(from);
		found.push(issue('stranded-heading', 'warn', { sheet: sheet.n, blocks: stranded, el: nameOfBlock(measured.blocks[stranded[0]], nameOf) }));
	}
	return found;
}

/** True for a paragraph that is nothing but a short bold label ("Output:"). */
function isLead(element) {
	const only = element.children.length === 1 ? element.firstElementChild : null;
	const text = element.textContent.trim();
	return Boolean(only) && /^(?:strong|b)$/.test(only.localName) && text !== '' && text.length <= LABEL_CHARS && text === only.textContent.trim();
}

/**
 * True when `block` is a line that announces `next`: one the engine marked as held to what follows it (a
 * label, a lead-in: measure/keeps.js tells them by their lines and frees every other paragraph on purpose),
 * a sentence before a picture, or one that ends with a colon before a box.
 */
function isLabel(block, next) {
	if (block.tag !== 'p') return false;
	if (block.el && (block.el.hasAttribute(LEAD_MARK) || block.el.hasAttribute(NEXT_MARK) || isLead(block.el))) return true;
	if (next.el && next.el.hasAttribute(FIGURE_MARK)) return true;
	return !RUNNING_TEXT.test(next.tag) && !isEngineBlock(next) && (!block.el || block.el.textContent.trim().endsWith(':'));
}

/** True when a block's last piece is on sheet n (it does not run on to the next). */
function endsOn(block, n) {
	return block.sheet + Math.max(1, block.spans || 1) - 1 === n;
}

/**
 * orphan-label: a label or a leading line that ends a sheet while what it announces starts the next. Not a
 * text the settle parted from its block on purpose (PARTED_MARK): there the other course was a hole.
 */
export function orphanLabels(measured, nameOf) {
	if (!measuredEnough(measured)) return [];
	const found = [];
	for (const sheet of measured.perSheet.slice(0, -1)) {
		const at = lastOwnBlock(measured, sheet.n);
		const label = measured.blocks[at];
		const next = at >= 0 ? nextOwnBlock(measured, at) : null;
		if (!label || !next || !endsOn(label, sheet.n) || next.sheet <= sheet.n || !isLabel(label, next)) continue;
		if (label.el && label.el.hasAttribute(PARTED_MARK)) continue;
		const under = measured.blocks[at + 1];
		if (under && under.sheet <= sheet.n && under.el && under.el.matches('.pe-asides')) continue;
		found.push(issue('orphan-label', 'warn', {
			sheet: sheet.n, blocks: [label.i, next.i], el: nameOfBlock(label, nameOf), next: nameOfBlock(next, nameOf),
		}));
	}
	return found;
}

/** The mark on <html> where the page asks for margin notes (measure/paginate.js NOTES_ATTRIBUTE). */
const NOTES_MARK = 'data-pe-notes';

/**
 * The px the sheet's left margin gives to margin notes, or 0: the measure lays such a page out that
 * much wider (measure/paginate.js) and the article takes it back as padding (css/print/_page.scss),
 * so its blocks start that far in from the column's left edge and end at the text area's right edge.
 */
export function noteRoom(doc) {
	const html = doc && doc.documentElement;
	return html && typeof html.hasAttribute === 'function' && html.hasAttribute(NOTES_MARK) ? NOTE_ROOM : 0;
}

/**
 * overflow from the measure: every sheet shrunk for something too wide, and a block whose box goes
 * past the text area. A shrunk layout is laid out that much wider, so its blocks are held against
 * the text area at that width (the measure's blocks are in layout px). `room` is noteRoom(): the
 * column the blocks are measured in is that much wider than the text area.
 */
export function wideBlocks(measured, nameOf, room = 0) {
	if (!measured || !Array.isArray(measured.blocks) || !measured.textArea) return [];
	const found = [];
	const shrink = typeof measured.shrink === 'number' ? measured.shrink : 1;
	if (shrink > LIMIT.shrink) {
		found.push(issue('overflow', 'error', { shrink: hundredths(shrink), docWidth: tenths(measured.docWidth || 0) }));
	}
	const width = (measured.textArea.w + room) * Math.max(shrink, 1);
	for (const block of measured.blocks) {
		const by = block.x + block.w - width;
		if (!(by > LIMIT.edgePx && block.w > LIMIT.widePx)) continue;
		found.push(issue('overflow', 'warn', { sheet: block.sheet, blocks: [block.i], el: nameOfBlock(block, nameOf), by: tenths(by) }));
	}
	return found;
}

/** settle-not-converged: the settle stopped at its limit of rounds with two rounds still apart. */
export function notConverged(measured) {
	if (!measured || !(measured.rounds > 0) || measured.converged !== false) return [];
	return [issue('settle-not-converged', 'warn', { rounds: measured.rounds, sheets: measured.sheets })];
}

/** True for an element that takes up room on the page (a browser without layout counts all). */
function takesRoom(element) {
	return typeof element.getClientRects !== 'function' || element.getClientRects().length > 0;
}

/** The mark fit/pictures.js sets on a picture that failed to load, which it leaves out of the sheets (a sign or a small box stands in its place). */
const BROKEN_MARK = 'data-pe-broken';

/**
 * The sheet a picture left out of the sheets would have been on: that of the block that holds it,
 * else the last sheet of the block before it; null when no block is known.
 */
function sheetWhereLeft(image, measured) {
	const blocks = measured && Array.isArray(measured.blocks) ? measured.blocks : [];
	let sheet = null;
	for (const block of blocks) {
		if (!block || !block.el || !Number.isInteger(block.sheet)) continue;
		if (block.el === image || (typeof block.el.contains === 'function' && block.el.contains(image))) return block.sheet;
		const after = typeof block.el.compareDocumentPosition === 'function' ? block.el.compareDocumentPosition(image) : 0;
		if (!(after & 4)) break; // 4: the picture follows this block
		sheet = block.sheet + Math.max(1, block.spans || 1) - 1;
	}
	return sheet;
}

/**
 * True for a picture's address on another host than the page's (its host is not written: a report
 * holds paths only), so a report tells a missing file of the site from another site's picture that
 * did not come (the census's offline prints refused those); null when the window cannot tell.
 */
function fromOutside(address, win) {
	const location = win && win.location;
	if (!location || !/^[a-z][\w+.-]*:\/\//i.test(address)) return location ? false : null;
	const host = address.replace(/^[a-z][\w+.-]*:\/\//i, '').replace(/[/?#].*$/, '');
	return host !== location.host;
}

/**
 * broken-picture: a picture of the text that failed to load, told by the rule that leaves it out of
 * the sheets (fit/pictures.js failed(): a drawing's file counts as any other's). One it has left out
 * is marked, so it counts though it takes no room: `left` true, the sheet it would have been on, and
 * `outside` true for a file of another host (the faults fixture's picture was in no issue, only in
 * the console).
 * unsized: one that has not loaded when the sheets are counted and has no size of its own, so it
 * changes size after the count.
 */
export function pictures(ctx, measured = null, seen = null) {
	const found = [];
	// (`seen`: beforeCount()'s answers, read with the page as on screen; whatever it does not hold is asked now.)
	const isShown = (element) => (seen && seen.shown && seen.shown.has(element) ? seen.shown.get(element) : takesRoom(element));
	for (const image of ctx.text.querySelectorAll('img')) {
		const address = image.currentSrc || image.getAttribute('src') || '';
		if (!address || isOurs(image)) continue;
		if (image.hasAttribute(BROKEN_MARK)) {
			// One inside a part that is itself off the sheets (a closed part, a hidden tab) was not to be printed.
			if (image.parentElement && !isShown(image.parentElement)) continue;
			const sheet = sheetWhereLeft(image, measured);
			const outside = fromOutside(address, ctx.win);
			found.push(issue('broken-picture', 'warn', { el: ctx.log.el(image), src: pathOf(address), left: true, ...(outside ? { outside } : {}), ...(sheet !== null ? { sheet } : {}) }));
			continue;
		}
		if (!isShown(image)) continue;
		const broken = failed(ctx, image);
		const unsized = !image.complete && !image.hasAttribute('width') && !image.hasAttribute('height');
		// (Named only when found: this runs after every count, and a name walks the page.)
		const outside = broken ? fromOutside(address, ctx.win) : null;
		if (broken || unsized) found.push(issue(broken ? 'broken-picture' : 'unsized', 'warn', { el: ctx.log.el(image), src: pathOf(address), ...(outside ? { outside } : {}) }));
	}
	return found;
}

/**
 * fonts-late: faces of the page were still loading when the sheets were counted (a print rule can
 * call for a face the screen never used), with how many and the first few. The set's own status
 * is not enough: it also says 'loading' while a change of style waits to be laid out, as right
 * after a measure.
 */
export function fontsLate(ctx) {
	const loading = loadingFaces(ctx.doc);
	return loading && loading.length > 0 ? [issue('fonts-late', 'warn', { faces: loading.length, loading: loading.slice(0, LIMIT.fontsNamed) })] : [];
}

/**
 * The faces of the page that are loading, each as "family weight style", or null where the
 * browser cannot list them. A face the set holds and no rule has asked for yet ('unloaded', as
 * one is while Chrome swaps a face of the same rule) is not loading.
 */
export function loadingFaces(doc) {
	const fonts = doc && doc.fonts;
	if (!fonts || typeof fonts.forEach !== 'function') return null;
	const loading = [];
	eachFace(fonts, (face) => {
		if (face.status === 'loading') loading.push(`${face.family.replace(/["']/g, '')} ${face.weight} ${face.style}`);
	});
	return loading;
}

/** The window's outer width against its inner one, or null where the window has none. */
export function windowRatio(win) {
	return win.outerWidth > 0 && win.innerWidth > 0 ? hundredths(win.outerWidth / win.innerWidth) : null;
}

/**
 * The browser's zoom as a share (1 at 100%), or null where the window cannot tell. The outer width
 * against the inner one says it, unless a side panel (developer tools) or a headless window makes
 * them differ: a ratio off 1 counts only where a pixel ratio that is no whole number confirms it.
 */
export function zoomOf(win) {
	const ratio = windowRatio(win);
	if (ratio === null) return null;
	return Math.abs(ratio - 1) <= LIMIT.zoom || !Number.isInteger(win.devicePixelRatio) ? ratio : null;
}

/** zoomed: the browser's zoom is not 100%, so the screen's lines may not break as the paper's do. */
export function zoomed(ctx) {
	const zoom = zoomOf(ctx.win);
	return zoom !== null && Math.abs(zoom - 1) > LIMIT.zoom ? [issue('zoomed', 'info', { zoom, dpr: ctx.win.devicePixelRatio })] : [];
}

/** paper-unpinned: the edition does not name its paper, so the dialog's paper decides the sheets. */
export function paperUnpinned(ctx) {
	return ctx.options.pin === 'off' ? [issue('paper-unpinned', 'warn', { paper: ctx.options.paper })] : [];
}

/** approximate: a browser whose sheets the engine cannot count exactly (not Chromium). */
export function approximate(ctx) {
	return ctx.caps.exactCount ? [] : [issue('approximate', 'info', { engine: ctx.caps.engine })];
}

/** Looks the entered edition over (lifecycle.js, end of enter). */
export function afterEnter(ctx) {
	logAll(ctx, [...zoomed(ctx), ...paperUnpinned(ctx), ...approximate(ctx)]);
}

/**
 * What afterCount() asks of the page as it is laid out, read before the count (lifecycle.js): the count may
 * leave its own layout up for the preview, under the print rules, and these answers are the screen's, as
 * they always were. { shown: Map(element -> whether it takes up room) } for what pictures() will ask about:
 * a picture that failed to load or has no size yet, and the parent of one already left out of the sheets.
 * A page with no such picture is not asked anything.
 */
export function beforeCount(ctx) {
	const shown = new Map();
	if (!ctx.text) return { shown };
	for (const image of ctx.text.querySelectorAll('img')) {
		const address = image.currentSrc || image.getAttribute('src') || '';
		if (!address || isOurs(image)) continue;
		if (image.hasAttribute(BROKEN_MARK)) {
			if (image.parentElement) shown.set(image.parentElement, takesRoom(image.parentElement));
			continue;
		}
		const broken = failed(ctx, image);
		const unsized = !image.complete && !image.hasAttribute('width') && !image.hasAttribute('height');
		if (broken || unsized) shown.set(image, takesRoom(image));
	}
	return { shown };
}

/** Looks a settle's result over (lifecycle.js, after every count; `seen`: beforeCount()'s answers). */
export function afterCount(ctx, measured, seen = null) {
	const nameOf = (element) => ctx.log.el(element);
	logAll(ctx, [
		...gaps(measured, nameOf), ...emptySheets(measured, nameOf), ...strandedHeadings(measured, nameOf), ...orphanLabels(measured, nameOf),
		...wideBlocks(measured, nameOf, noteRoom(ctx.doc)), ...notConverged(measured), ...pictures(ctx, measured, seen), ...fontsLate(ctx),
	]);
}

/* ------------------------------------------------------------------ when a report is made */

/** The smallest positive number of a list, or null. */
function smallest(numbers) {
	const positive = numbers.filter((number) => number > 0);
	return positive.length > 0 ? Math.min(...positive) : null;
}

/** shrunk, wrapped-code: a listing's type size, and how many of its lines wrapped. */
export function listingIssues(facts, options) {
	const found = [];
	if (facts.pt > 0 && facts.pt < LIMIT.smallestPt) found.push(issue('shrunk', 'warn', { el: facts.el, kind: 'code', pt: tenths(facts.pt) }));
	// (A line with no height is left out on paper: a directive, or a blank line given back as space.)
	const drawn = facts.heights.filter((height) => height > 0);
	const line = smallest(drawn);
	const wrapped = drawn.filter((height) => height > line * LIMIT.wrappedLine).length;
	if (wrapped > 0) {
		found.push(issue('wrapped-code', options.code === 'wrap' ? 'info' : 'warn', { el: facts.el, lines: drawn.length, wrapped, pt: tenths(facts.pt) }));
	}
	return found;
}

/** shrunk: a table drawn under its share of the text's size, or a drawing whose smallest text is too small. */
export function scaleIssues(facts) {
	if (facts.kind === 'drawing') {
		return facts.pt > 0 && facts.pt < LIMIT.smallestPt ? [issue('shrunk', 'warn', { el: facts.el, kind: 'drawing', pt: tenths(facts.pt) })] : [];
	}
	return facts.scale > 0 && facts.scale < LIMIT.smallestScale ? [issue('shrunk', 'warn', { el: facts.el, kind: facts.kind, scale: hundredths(facts.scale) })] : [];
}

/**
 * clipped: a box that hides its overflow while ink inside it (text, a picture, a box) runs past its
 * inside edge. `across` and `down` are how far, in px. A box that is hidden on purpose (a text for
 * screen readers), laid over the page (a handle, a scroll bar) or too narrow to be content is left
 * alone.
 */
export function clippedIssues(facts) {
	if (facts.hidden || facts.position === 'absolute' || facts.position === 'fixed' || facts.clientWidth < LIMIT.boxPx) return [];
	const hides = (value) => !SHOWS_OVERFLOW.test(value || '');
	const across = hides(facts.overflowX) ? facts.across : 0;
	const down = hides(facts.overflowY) ? facts.down : 0;
	if (!(across > LIMIT.edgePx || down > LIMIT.edgePx)) return [];
	return [issue('clipped', 'warn', { el: facts.el, by: [Math.max(0, Math.round(across)), Math.max(0, Math.round(down))], overflow: [facts.overflowX, facts.overflowY] })];
}

/** overflow: an element whose right edge is past the text area, and that is not inside a box that clips it. */
export function wideIssues(facts) {
	return facts.by > LIMIT.edgePx && facts.w > LIMIT.widePx && !facts.inClip ? [issue('overflow', 'warn', { el: facts.el, by: tenths(facts.by) })] : [];
}

/** slow: a step of the last enter, or of the page view's preparing, slower than its limit. */
export function slowSteps(steps, run) {
	return steps.filter((step) => (step.run === run || step.run === 0) && LIMIT.slowMs[step.name] !== undefined && step.ms > LIMIT.slowMs[step.name])
		.map((step) => issue('slow', 'info', { step: step.name, ms: step.ms, limit: LIMIT.slowMs[step.name] }));
}

/** The size the browser draws an element at, against its layout size (1 unless something scales it). */
export function drawnScale(element) {
	const width = element.offsetWidth;
	return width > 0 ? element.getBoundingClientRect().width / width : 1;
}

/** The size of an element's type in points, with every CSS zoom from it up to `top` applied. */
export function typePt(element, top, win) {
	let zoom = 1;
	for (let node = element; node && node !== top; node = node.parentElement) zoom *= Number.parseFloat(win.getComputedStyle(node).zoom) || 1;
	return Number.parseFloat(win.getComputedStyle(element).fontSize) * zoom * PT_PER_PX;
}

/** A listing's facts: its type size and the drawn height of each of its lines. */
export function readListing(block, view) {
	const pre = block.querySelector('pre');
	if (!pre) return null;
	const lines = Array.from(pre.querySelectorAll(SELECTORS.prism.line), (line) => line.getBoundingClientRect().height);
	return { el: block, pt: typePt(pre, view.text, view.win), heights: lines };
}

/** A table's facts: the size of its type against the text's. */
export function readTable(table, view, textPt) {
	const cell = table.querySelector('td, th');
	return { el: table, kind: 'table', scale: cell && textPt > 0 ? typePt(cell, view.text, view.win) / textPt : null };
}

/** A drawing's facts: the drawn size, in points, of the smallest of its first texts. */
export function readDrawing(svg, view, textScale) {
	const { mermaid } = SELECTORS;
	const box = svg.viewBox && svg.viewBox.baseVal;
	const own = box && box.width > 0 ? box.width : svg.width && svg.width.baseVal ? svg.width.baseVal.value : 0;
	const drawn = svg.getBoundingClientRect().width / (textScale || 1);
	const scale = own > 0 && drawn > 0 ? drawn / own : 1;
	const texts = Array.from(svg.querySelectorAll(`${mermaid.textLabel}, ${mermaid.htmlLabel} span`)).slice(0, LIMIT.drawingTexts);
	const sizes = texts.filter((text) => text.textContent.trim() !== '').map((text) => Number.parseFloat(view.win.getComputedStyle(text).fontSize) * scale * PT_PER_PX);
	return { el: svg, kind: 'drawing', pt: smallest(sizes) };
}

/** True when an element draws something of its own: a background or a border. */
function paints(element, win) {
	const style = win.getComputedStyle(element);
	const shown = (colour) => colour && colour !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(colour);
	return shown(style.backgroundColor) || style.backgroundImage !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].some((side) => Number.parseFloat(style[`border${side}Width`]) > 0);
}

/** GRAPHIC as a selector. */
const GRAPHIC_SELECTOR = 'img, svg, canvas, video, iframe, object, embed, input, textarea, select, button';

/** True when an element holds text or a graphic of its own. */
function holdsInk(element) {
	return element.textContent.trim() !== '' || element.querySelector(GRAPHIC_SELECTOR) !== null;
}

/**
 * True when what `element` draws is seen: its own visibility is 'visible' and neither it nor a box
 * around it, up to `box`, is drawn at opacity 0 (`styleOf` gives an element's computed style). An
 * outlined text field's notch (MUI: fieldset > legend > span) keeps its label's letters there at
 * opacity 0, to hold the room, in a legend whose line runs past its foot: no ink is cut.
 */
export function inkSeen(element, box, styleOf) {
	if (!element) return true;
	if (styleOf(element).visibility !== 'visible') return false;
	for (let node = element; node; node = node.parentElement) {
		if (Number.parseFloat(styleOf(node).opacity) === 0) return false;
		if (node === box) break;
	}
	return true;
}

/** CSSRule.STYLE_RULE and CSSRule.MEDIA_RULE (no globals in a module that also runs in Node). */
const STYLE_RULE = 1;
const MEDIA_RULE = 4;

/**
 * The page's style rules that hold on paper and not on screen: those inside a media rule (or a
 * sheet) whose list matches print at the paper's size (measure/paginate.js listMatches; env as the
 * measure's) and does not match the window. inspect() looks at the page in screen media, so a box
 * that such a rule frees (an index folded on screen that unfolds in print) is judged with them.
 */
export function paperOnlyRules(doc, env) {
	const found = [];
	const onPaperOnly = (list, outer) => {
		const text = list ? list.mediaText : '';
		if (!text || text === 'all') return outer;
		if (!listMatches(text, env)) return null;
		return outer || !env.matchMedia(text).matches;
	};
	const walk = (rules, outer) => {
		for (const rule of Array.from(rules || [])) {
			if (rule.type === STYLE_RULE) {
				if (outer) found.push(rule);
				continue;
			}
			const inner = rule.type === MEDIA_RULE ? onPaperOnly(rule.media, outer) : outer;
			if (inner === null) continue;
			try {
				if (rule.cssRules) walk(rule.cssRules, inner);
			} catch {
				// a sheet of another origin: not readable
			}
		}
	};
	for (const sheet of Array.from(doc.styleSheets || [])) {
		const outer = onPaperOnly(sheet.media, false);
		if (outer === null) continue;
		try {
			walk(sheet.cssRules, outer);
		} catch {
			// a sheet of another origin: not readable
		}
	}
	return found;
}

/**
 * True when rules of paper's own free a box in every direction it cuts (`cut`: { across, down }):
 * one shows the overflow there (overflow-x, overflow-y: visible), or lifts the max-width or
 * max-height that is the box's size on screen (`sizes`: its computed width, maxWidth, height,
 * maxHeight). `declared`: [{ overflowX, overflowY, maxWidth, maxHeight }], one per rule that matches.
 */
export function freedOnPaper(cut, declared, sizes) {
	const frees = (overflow, max, size, limit) => declared.some((rule) => rule[overflow] === 'visible' || (rule[max] === 'none' && Boolean(size) && size === limit));
	return (!cut.across || frees('overflowX', 'maxWidth', sizes.width, sizes.maxWidth)) && (!cut.down || frees('overflowY', 'maxHeight', sizes.height, sizes.maxHeight));
}

/**
 * How far ink runs past a box's inside edges (`inside`: { left, top, right, bottom }), as
 * [across, down] in px, from the pieces of ink inside it: { rect, kind, holds }. kind is 'text' (a
 * line of text), 'graphic' (a picture, a drawing, a control) or 'box' (an element that draws a
 * background or a border); `holds` is true for a box that holds text or a graphic of its own.
 * Such a box is measured by what it holds, not by its edge: its edge runs to its line's height,
 * below the letters (a Mermaid label's background ran 6 to 12 px under its frame, every letter
 * inside). An empty box that paints (a bar, a swatch) is ink itself.
 */
export function inkPast(inside, pieces) {
	let across = 0;
	let down = 0;
	for (const { rect, kind, holds } of pieces) {
		if ((rect.width === 0 && rect.height === 0) || (kind === 'box' && holds)) continue;
		across = Math.max(across, rect.right - inside.right, inside.left - rect.left);
		down = Math.max(down, rect.bottom - inside.bottom, inside.top - rect.top);
	}
	return [across, down];
}

/**
 * The pieces of ink inside a box that reach past its inside edges, and those edges: { inside,
 * pieces } for inkPast(). Ink is text, pictures and drawings, and a box that draws a background
 * or a border; an empty box that draws nothing (the room a paragraph keeps below it, a cell
 * stretched by it) is not, and nor is what is not seen (inkSeen).
 */
function inkPieces(element, win) {
	const doc = element.ownerDocument;
	const box = element.getBoundingClientRect();
	const left = box.left + element.clientLeft;
	const top = box.top + element.clientTop;
	const inside = { left, top, right: left + element.clientWidth, bottom: top + element.clientHeight };
	const past = (rect) => rect.right - inside.right > LIMIT.edgePx || inside.left - rect.left > LIMIT.edgePx || rect.bottom - inside.bottom > LIMIT.edgePx || inside.top - rect.top > LIMIT.edgePx;
	const seen = (node) => inkSeen(node, element, (one) => win.getComputedStyle(one));
	const pieces = [];
	const range = doc.createRange();
	const walker = doc.createTreeWalker(element, SHOW_ELEMENTS_AND_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (node.nodeType === TEXT_NODE) {
			if (node.data.trim() === '') continue;
			range.selectNodeContents(node);
			const rects = Array.from(range.getClientRects()).filter(past);
			if (rects.length > 0 && seen(node.parentElement)) for (const rect of rects) pieces.push({ rect, kind: 'text' });
		} else if (GRAPHIC.test(node.localName)) {
			const rect = node.getBoundingClientRect();
			if (past(rect) && seen(node)) pieces.push({ rect, kind: 'graphic' });
		} else {
			const rect = node.getBoundingClientRect();
			if (past(rect) && paints(node, win) && seen(node)) pieces.push({ rect, kind: 'box', holds: holdsInk(node) });
		}
	}
	return { inside, pieces };
}

/**
 * A box's facts for clipped, or null for one that holds no more than it shows. The parts of a
 * formula are KaTeX's (only its display box counts), and the engine's own boxes are no part of
 * the page.
 */
export function readBox(element, view) {
	const more = element.scrollWidth - element.clientWidth > LIMIT.edgePx || element.scrollHeight - element.clientHeight > LIMIT.edgePx;
	if ((element.clientWidth === 0 && element.clientHeight === 0) || !more) return null;
	if (isOurs(element) || element.closest(SELECTORS.katex.inline)) return null;
	const style = view.win.getComputedStyle(element);
	const { inside, pieces } = inkPieces(element, view.win);
	const [across, down] = inkPast(inside, pieces);
	return {
		el: element, across, down, clientWidth: element.clientWidth, overflowX: style.overflowX, overflowY: style.overflowY,
		position: style.position, hidden: style.clipPath !== 'none' || style.clip !== 'auto' || element.clientWidth <= 1 || element.clientHeight <= 1,
	};
}

/** True when a box between the element and the text root hides overflow. */
function insideClip(element, view) {
	for (let node = element.parentElement; node && node !== view.text; node = node.parentElement) {
		const style = view.win.getComputedStyle(node);
		if (!SHOWS_OVERFLOW.test(style.overflowX)) return true;
	}
	return false;
}

/**
 * The elements whose ink is past the text area's right edge, with how far, in layout px. A box
 * that shows its overflow draws what it holds past its own edge too (a formula wider than its
 * line), so its ink reaches as far as its scroll width.
 */
export function readWide(view, textScale) {
	const right = view.text.getBoundingClientRect().right;
	const { katex } = SELECTORS;
	const found = [];
	for (const element of view.text.querySelectorAll(`table, img, svg, pre, canvas, iframe, video, ${katex.display}`)) {
		const box = element.getBoundingClientRect();
		const width = element.offsetWidth || 0;
		const shows = width > 0 && SHOWS_OVERFLOW.test(view.win.getComputedStyle(element).overflowX);
		const inkRight = shows ? Math.max(box.right, box.left + element.scrollWidth * (box.width / width)) : box.right;
		const by = (inkRight - right) / textScale;
		if (by > LIMIT.edgePx) found.push({ el: element, by, w: (inkRight - box.left) / textScale, inClip: insideClip(element, view) });
	}
	return found;
}

/** fn(), or `fallback` when it throws (a reader of the page's style sheets never stops a report). */
function attemptRead(fn, fallback) {
	try {
		return fn();
	} catch {
		return fallback;
	}
}

/** The size media lists are held to on paper, as the measure's (measure/paginate.js). */
function paperEnv(view) {
	const doc = view.doc || view.text.ownerDocument;
	const area = textArea(view.options || {}, readMargins(view.win, doc.documentElement));
	return { w: area.w + noteRoom(doc), h: area.h, unknown: [], matchMedia: (text) => view.win.matchMedia(text) };
}

/** The directions a clipped issue cuts in. */
function cutOf(found) {
	const [across, down] = found.data.by;
	return { across: across > 0, down: down > 0 };
}

/** What the paper's own rules that match an element declare of its overflow and its largest size. */
function declaredFor(element, rules) {
	const matches = (rule) => attemptRead(() => element.matches(rule.selectorText), false);
	return rules.filter(matches).map(({ style }) => ({ overflowX: style.overflowX, overflowY: style.overflowY, maxWidth: style.maxWidth, maxHeight: style.maxHeight }));
}

/** An element's computed sizes, for freedOnPaper(). */
function sizesOf(element, win) {
	const { width, maxWidth, height, maxHeight } = win.getComputedStyle(element);
	return { width, maxWidth, height, maxHeight };
}

/**
 * What a look at the page tells, when a report is made: a list of issues. `view` is { win, doc,
 * text, options, log, nameOf }; the edition must be on, so the page is laid out as on paper.
 */
export function inspect(view) {
	const { win, text, options } = view;
	const textScale = drawnScale(text) || 1;
	const textPt = typePt(text, text.parentElement, win);
	const found = [];
	for (const block of text.querySelectorAll(SELECTORS.docusaurus.codeBlock)) {
		const facts = readListing(block, view);
		if (facts) found.push(...listingIssues(facts, options));
	}
	for (const table of text.querySelectorAll('table')) if (!isOurs(table)) found.push(...scaleIssues(readTable(table, view, textPt)));
	for (const svg of text.querySelectorAll('svg')) {
		if (svg.querySelector(SELECTORS.mermaid.textLabel) || svg.querySelector(SELECTORS.mermaid.htmlLabel)) found.push(...scaleIssues(readDrawing(svg, view, textScale)));
	}
	for (const image of text.querySelectorAll(`[${FITTED_MARK}]`)) {
		found.push(...scaleIssues({ el: image, kind: 'picture', scale: Number(image.getAttribute(FITTED_MARK)) / 100 }));
	}
	// Only the outermost box that cuts: what is inside it is cut with it. A box that cuts here, in
	// screen media, is held to the rules that hold on paper only (read once, when one cuts).
	const cutting = [];
	let paper = null;
	for (const element of text.querySelectorAll('*')) {
		if (cutting.some((box) => box.contains(element))) continue;
		const facts = readBox(element, view);
		let issues = facts ? clippedIssues(facts) : [];
		if (issues.length > 0) {
			if (paper === null) paper = attemptRead(() => paperOnlyRules(view.doc || text.ownerDocument, paperEnv(view)), []);
			if (freedOnPaper(cutOf(issues[0]), declaredFor(element, paper), sizesOf(element, win))) issues = [];
		}
		if (issues.length > 0) cutting.push(element);
		found.push(...issues);
	}
	for (const facts of readWide(view, textScale)) found.push(...wideIssues(facts));
	const read = view.log.read();
	found.push(...slowSteps(read.steps, read.run));
	// The readers hand on elements; only what was found is named, since a name costs a walk of the page.
	return found.map((one) => (one.data.el && one.data.el.nodeType === 1 ? { ...one, data: { ...one.data, el: view.nameOf(one.data.el) } } : one));
}
