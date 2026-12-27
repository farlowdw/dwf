/**
 * fit/code.js: listings on paper. Each listing is told what the stylesheet needs to set it: its
 * language, for the legend on its frame (and a title that its fence gave in the language's place
 * gets the title bar it lost); whether it is short enough to keep whole, and in a longer one where
 * it may be cut; the width of its longest line in em, from which the stylesheet sets the type that
 * fits that line to the column (between a floor and the full size, by container query, so the same
 * marks serve Letter and A4); the one size the page's listings share; the digits of its last line
 * number; which lines hold a tab; whether its lines draw upright rules; and whether it is too long
 * for the floor even on the narrower paper, in which case it wraps at a size of its own (a drawing is
 * set smaller instead). Listings side by side (the shared CodeGrid, which has no class names) are
 * found by their structure, and a grid is stacked when side by side would set one of its listings
 * under 7pt (of 8) or wrap it. Lines that wrap after all get a hook on each continued row, and are
 * told where those rows hang.
 *
 * ORDER  After fit/directives.js, which takes lines out of a listing: a line left out (data-pe-hide)
 *   is no line here. Before the other fitting rules: fit/colours.js must find the grid cells marked.
 *   The paper forms run before it, so a code editor's listing is fitted with the rest.
 *
 * WHERE A LISTING IS CUT  cutPlan() says after which lines no cut may fall (data-pe-hold): six lines
 *   of text stay together at either end, and a cut near a blank line falls at it. (Of the places the
 *   last six lines close, those that three lines at the end would leave open are told as soft,
 *   data-pe-hold="soft": the settle opens one where the sheet would else end three rows or more
 *   above its foot, measure/tails.js. Of the places the first six close, those that three lines at
 *   the head would leave open are told too, data-pe-hold="head": a listing taller than a sheet is cut
 *   wherever it stands, and where its first six lines find no room at a sheet's foot it left the foot
 *   empty and was cut all the same, so measure/boxes.js opens them for such a listing.) A blank line
 *   between two lines of text is taken out and given back as space above the next one (--pe-above):
 *   a browser drops such a space at a sheet's edge, so a listing never goes on with an empty line,
 *   and one that is not cut looks as it did. A line is blank by its text, not by how it is made. A
 *   numbered listing keeps its blank lines, each has its number; so does a band of marked lines. No
 *   rule of the stylesheet counts the lines of a listing, so a line another part of the engine puts
 *   in (the head of a result table, said again where the table goes on: pe-code-head) moves nothing.
 *
 * ONE SIZE A PAGE  The listings that have the column to themselves are set at one size, what the
 *   neediest of them needs, but never under 7.5pt (--pe-code-page): pageSize(). Each at a size of its
 *   own made five on one page (8, 7.96, 7.88, 7.8 and 7.65pt). One that needs less than 7.5pt keeps
 *   its own way: smaller type, or wrapped lines when it is too long for any.
 *
 * WHERE A TURNED ROW HANGS  (hangOf) Few listings wrap (14 on the 541 pages of the sites, 41 lines), and most of
 *   their long lines end in a comment that stands beside the code, in a column its author keeps from line to
 *   line and goes on in by hand. So the rest of such a comment hangs under its own words, the hook under its
 *   sign, and the code stays by itself. Any other line hangs one step in from its own first letter. (All of them
 *   hung at the listing's left edge, left of all the code: seven tails of one to three words in one block read
 *   as litter.) The stylesheet sees to it that the last row is not one short word, and a line that misses its
 *   row by less than a twentieth gets it back from the type: nearEm().
 *
 * LISTINGS THAT DRAW  A result table with side rules, a tree of folders: the lines of such a listing stand no
 *   further apart than the sign is tall (data-pe-drawn, --pe-code-sign), or its upright rules break at every line
 *   (the 107 result tables of one page, 15px from line to line with a sign of 13.6). The sign may come from another
 *   face than the code, so it is measured, and its step with it: a table's level rules, made of signs alone, grew
 *   0.3% wider a sign than the rows, and the corners stood off the side rules. The signs of such a line are given the
 *   code's step (data-pe-level; --pe-code-step, --pe-code-level). No other listing's lines move.
 *   And a drawing is not wrapped. Code that wraps can be read, a table or a picture made of signs cannot: three
 *   result tables of 137 to 150 columns were torn into two rows a line, their rules too. A listing at least half of
 *   whose lines would be torn, each of them drawn (isDrawing), is set as large as the column holds it, down to
 *   DRAWING_LEAST (its own --pe-code-min). One that needs less still wraps.
 *
 * TYPE SIZE AND DENSITY  The full size and the floor are the stylesheet's tokens, read from the
 *   root as numbers: they follow the text size, and Compact raises Small's floor to 6pt, so the
 *   width past which a listing wraps (longEm) follows them. The vertical padding a listing's
 *   lines are measured against is read from the page, as Compact makes it smaller. The other
 *   numbers do not depend on either: a line count (the `keep` option), digits, and widths in em
 *   of the listing's own type.
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc.js:666-677   a grid of listings, found by its structure
 *   print-poc.js:846-892   language, short, tabs, legend ground, width, line numbers, long
 *   print-poc.js:893-906   stacking a grid
 *   print-poc.js:907-921   lines that wrap
 *   print-poc.js:291-299   untab;  print-poc.js:193 LONG_EM, now longEm()
 *
 * HOW TO CHANGE IT
 *   The numbers are the constants below, each with what it stands for; SIDE_PT, FRAME_PX, CHAR_EM,
 *   GUTTER_GAP, PAGE_LEAST, STEP and NEAR must agree with the stylesheet's listing rules (css/print/_code.scss).
 *   Everything is read before the first listing is marked (a mark makes the browser lay the page out
 *   again), but for the lines that wrap, which show only then. Every decision is logged as the step
 *   `fit:code`. A site switches this rule off with `forms: { code: false }`.
 */

import { make } from '../forms/frame.js';
import { textArea } from '../measure/constants.js';
import { isOurs } from '../page.js';
import { contrast, cssRgb, sheetInk, under } from './colours.js';

/** The stylesheet's tokens read here, in pt, each with Medium's value for a page that lacks it. */
const SIZE = Object.freeze({ property: '--pe-code-size', fallback: 8 });
const FLOOR = Object.freeze({ property: '--pe-code-min', fallback: 6 });
const EDGE = Object.freeze({ property: '--pe-edge', fallback: 8 });
/** The size a listing too long for the floor wraps at (one in a stack: PAGE_LEAST of the full size). */
const WRAP = Object.freeze({ property: '--pe-code-wrap', fallback: 7.2 });
/** What the stylesheet's size rule keeps free beside the code, besides the edge, in pt. */
const SIDE_PT = 10;
/** A listing's frame stands inside its width: a rule of one px on either side. */
const FRAME_PX = 2;
/** A tab opens to the next multiple of this many columns, as the stylesheet's tab-size. */
const TAB_STOP = 8;
/** A character of the listing face is this wide, in em (the stylesheet's 1ch). */
const CHAR_EM = 0.6;
/** The gap between a line's number and its code, in characters (the stylesheet's gutter). */
const GUTTER_GAP = 1.6;
/** Added to a listing's width in em, so that rounding never makes its longest line wrap. */
const EM_SLACK = 0.02;
/** The type size of the ruler that measures the lines, in px: a width read at it, / RULER_PX, is in em. */
const RULER_PX = 100;
/** A legend's ground is written down only when it stands this far off the sheet: else it is the sheet. (The ink saver's rule asks for it: elsewhere the legend stands on the listing's own fill.) */
const LEGEND_APART = 1.01;
/**
 * A grid is stacked when side by side would set one of its listings under this share of the full size: 7 of
 * Medium's 8pt, 8.05 of Large's 9.2 (at 7pt flat a pair could stand beside listings a third larger).
 */
const STACK_LEAST = 0.875;
/** How near a size may come to that and still count as reaching it, in pt. */
const STACK_SLACK = 0.01;
/** A listing is read line by line only when it is at least this many rows taller than its lines alone. */
const SOME_WRAP_ROWS = 0.6;
/** A line at least this many rows tall has wrapped. */
const WRAPPED_ROWS = 1.6;
/** A listing that wraps is set at this share of its size at the least, to give a line that just misses its row the row. */
const NEAR = 0.95;
/** How far the turned rows of a line stand in from its first letter, in columns: the stylesheet's --pe-hang. The hook stands there. */
const STEP = 2;
/** Turned rows hang where at least this many columns are left to them: room for four words or so. */
const HANG_ROOM = 24;
/** The kind the highlighter gives the words of a comment, as a class (forms/editor.js gives it to an editor's too). */
const COMMENT = '.comment';
/** The sign a comment opens with and the space after it: its words begin behind them. */
const COMMENT_SIGN = /^\s*(?:#+|\/\/+|\/?\*+|--+|<!--+|;+|%+)?\s*/;
/** A title as Docusaurus reads it among the words of a fence; and in a listing's class, where the fence begins with it. */
const TITLE = /^title=(["'])(.*?)\1/;
const TITLE_WORD = 'title=';
/** The box-drawing signs that stand upright: a table's side rules, corners and joints, the branches of a tree (U+2500 to U+257F without the level ones). */
const UPRIGHT = /[\u2502\u2503\u2506\u2507\u250a-\u254b\u254e\u254f\u2551-\u2573]/;
/** The signs that stand over each other in a table: those, and the ones of a keyboard. */
const UPRIGHT_ANY = new RegExp(`${UPRIGHT.source}|[|+]`);
/** A line belongs to a table when the line above or below it holds upright signs in the same columns, this many at least (one is common in code: `| 'a'` under `| 'b'`). */
const DRAWN_SHARED = 2;
/** And a line belongs to a picture when letters and digits are less than this share of its signs. (Of the lines too long for their listing on the five sites, those of code and text hold 62% at the least, those of the one picture 14% at the most.) */
const DRAWN_LETTERS = 0.25;
/** A listing is a drawing when at least this share of its lines would be torn, and all of those are drawn: code under a long drawn rule is none. */
const DRAWING_SHARE = 0.5;
/**
 * The least a drawing is set in, in pt, for every text size: six tenths of a listing's full size, as far as
 * measure/holes.js makes any picture smaller (FIT_FLOOR). The code's face is large for its size: its small letters
 * stand then as tall as those of a newspaper's tables of prices, set in 5.5pt.
 */
const DRAWING_LEAST = 4.8;
/** The sign that is measured for all of them, the size it is measured at, in px, and what it is taken for where nothing can be measured, in em. */
const SIDE_RULE = '\u2502';
const SIGN_PX = 1000;
const SIGN = Object.freeze({ height: 1.2, width: CHAR_EM });
/** A line of box-drawing signs and nothing else, as a table's level rules; and how much their step may differ from the code's, as a share. */
const LEVEL_LINE = /^\s*[\u2500-\u257f][\s\u2500-\u257f]*$/;
const STEP_SLACK = 0.0005;
/** How many steps up from a listing React's record of its fence is looked for. It is the fifth; three more allow for a site's own wrappers. */
const RECORD_STEPS = 8;
/** A ruler: one line of code at RULER_PX, out of sight, in the face the stylesheet sets listings in. */
const RULER_STYLE = `position:absolute;left:-99999px;top:0;visibility:hidden;white-space:pre;font:400 ${RULER_PX}px/1 var(--pe-mono, monospace);font-variant-ligatures:none;`;

/**
 * Lines of text that stay together at either end of a listing that is cut. Three left stubs: the head
 * of a result table and two rows at a sheet's foot, three closing brackets at the next one's head.
 */
const ENDS = 6;
/**
 * A cut near a blank line falls at it: the lines between two blank ones are not cut before RUN_HEAD of
 * them, nor with fewer than RUN_FOOT left over. So a sheet that would end one or two lines into them ends at
 * the blank line above, and their last line never goes on alone. At most three places in a row are closed that
 * way: a sheet gives up three lines and the blank one at the worst, and a fifth of a line on average (reckoned
 * on 369 listings of the sites, for every room at a sheet's foot). With four instead of three it is a third of
 * a line for next to no fewer such cuts, and one page more came out a sheet longer.
 */
const RUN_HEAD = 3;
const RUN_FOOT = 2;
/**
 * Where a sheet would end three rows or more above its foot for the last ENDS lines of a listing, the settle may
 * cut them down to this many (measure/tails.js opens one of the places told as soft). Six lines carried over for
 * want of one row left five rows of white; with lines that wrap and blank ones between them it was ten rows, a
 * sixth of a sheet.
 * And the first ENDS lines of a listing taller than a sheet may be this many (measure/boxes.js opens the places
 * told as head): it is cut whatever comes, and for want of five px under the sentence that announces it and its
 * first six lines, a listing of 64 lines left a fifth of a sheet empty and its page a sheet longer.
 */
const ENDS_LEAST = 3;
/**
 * Of the lines such a cut carries over, this many say something: they hold a letter or a digit. (Three closing
 * brackets at a sheet's head are the stub ENDS was made six for.)
 */
const TAIL_WORDS = 2;
/**
 * The smallest size the page's listings may share, as a share of the full one (7.5 of Medium's 8pt): where one
 * needs less, the others go down to this and no further. (With the others at 8pt beside one at 7.04 the two read
 * as two kinds of listing.)
 */
const PAGE_LEAST = 0.9375;

/** A length in pt as CSS px. */
function px(pt) {
	return (pt * 96) / 72;
}

/** A line of code with its tabs opened to the stops the browser uses. */
export function untab(text) {
	if (!text.includes('\t')) return text;
	let out = '';
	for (const char of text) {
		if (char !== '\t') {
			out += char;
			continue;
		}
		do out += ' ';
		while (out.length % TAB_STOP);
	}
	return out;
}

/** A line's text, without its end. */
function textOf(line) {
	return line.textContent.replace(/\n$/, '');
}

/** The room a listing's line numbers take before the code, in em. */
function gutterEm(digits) {
	return digits ? (digits + GUTTER_GAP) * CHAR_EM : 0;
}

/**
 * The widest a listing may be, in em, before it wraps instead of shrinking: the width at which
 * its type at the floor still fits the narrower paper's column, less what the size rule keeps
 * free. With the stylesheet's tokens: 82, 77 and 68 em for Small, Medium and Large (the
 * prototype's LONG_EM), and 77 for Small in Compact, whose floor is 6pt.
 */
export function longEm(floorPt, columnPx, edgePt) {
	return Math.floor((columnPx - px(SIDE_PT) - px(edgePt)) / px(floorPt));
}

/**
 * Where a listing may be cut. `filled` says of each line, in order, whether there is text in it,
 * `stays(at)` whether a blank one must stay a line (it has a number, or it is part of a band), and `slight(at)`
 * whether a line of text says nothing by itself (no letter and no digit: a bracket that closes). Gives
 *   blanks  the places of the blank lines to take out
 *   above   a Map from the place of the line after them to how many they are: the space above it
 *   held    the places of the lines no cut may fall after
 *   soft    those of them that the settle may open (ENDS_LEAST): closed by the listing's last ENDS lines alone
 *   head    those of them that open in a listing taller than a sheet (ENDS_LEAST): closed by its first ENDS lines alone
 * A place between two lines of text is closed by the listing's ends (ENDS) or by the blank lines near it
 * (RUN_HEAD, RUN_FOOT); where the second would leave no place at all, only the first counts. One line alone
 * between two blank ones stays with the lines under it where they are two or more: it is their label, or the
 * line that opens them (a sheet ended on "[At a large company]", and on the tag that opens a tab).
 */
export function cutPlan(filled, stays = () => false, slight = () => false) {
	const texts = filled.flatMap((has, at) => (has ? [at] : []));
	const plan = { blanks: [], above: new Map(), held: [], soft: [], head: [] };
	const last = texts.length - 1;
	if (last < 0) return plan;

	// What stands between line of text k and the next: how many blank lines. A run ends where some do.
	const between = texts.map((at, k) => (k < last ? texts[k + 1] - at - 1 : 0));
	between.forEach((blanks, k) => {
		const places = Array.from({ length: blanks }, (_, n) => texts[k] + 1 + n);
		if (blanks === 0 || places.some((at) => stays(at))) return;
		plan.blanks.push(...places);
		plan.above.set(texts[k + 1], blanks);
	});

	const runEnds = [];
	for (let k = last; k >= 0; k -= 1) runEnds[k] = k === last || between[k] > 0 ? k : runEnds[k + 1];
	// How many of the lines of text from k on say something.
	const words = [];
	for (let k = last; k >= 0; k -= 1) words[k] = (k < last ? words[k + 1] : 0) + (slight(texts[k]) ? 0 : 1);
	// How many of the lines of text up to k say something.
	const said = [];
	for (let k = 0; k <= last; k += 1) said[k] = (k > 0 ? said[k - 1] : 0) + (slight(texts[k]) ? 0 : 1);
	const byEnds = new Set();
	const byRuns = new Set();
	const closes = new Set(); // what the blank lines close, the ends aside
	let runStart = 0;
	for (let k = 0; k < last; k += 1) {
		if (k > 0 && between[k - 1] > 0) runStart = k;
		const inRun = between[k] === 0 && (k + 1 - runStart < RUN_HEAD || runEnds[k] - k < RUN_FOOT);
		const alone = between[k] > 0 && k === runStart && runEnds[k + 1] > k + 1;
		if (inRun || alone) closes.add(k);
		if (k + 1 < ENDS || last - k < ENDS) byEnds.add(k);
		else if (inRun || alone) byRuns.add(k);
	}
	const runsCount = byEnds.size + byRuns.size < last;
	// A place the last ENDS lines close, which ENDS_LEAST lines would not, nor the blank lines, and with words behind it.
	// (None in a listing that has no place for a cut at all: under twice ENDS lines of text.)
	const loose = (k) => last + 1 >= 2 * ENDS && last - k < ENDS && k + 1 >= ENDS && last - k >= ENDS_LEAST && !(runsCount && closes.has(k)) && words[k + 1] >= TAIL_WORDS;
	// The same at the head: a place the first ENDS lines close, which ENDS_LEAST lines would not, nor the blank lines,
	// and with words before it. (With twice ENDS lines of text or more it is never one the last ENDS lines close.)
	const early = (k) => last + 1 >= 2 * ENDS && k + 1 < ENDS && k + 1 >= ENDS_LEAST && !(runsCount && closes.has(k)) && said[k] >= TAIL_WORDS;

	// (Never the listing's last line: "avoid" there would pass to the listing and glue it to what follows.)
	const out = new Set(plan.blanks);
	let k = -1;
	for (let at = 0; at < filled.length - 1; at += 1) {
		if (filled[at]) k += 1;
		if (out.has(at)) continue;
		if (!(k < 0 || k === last || byEnds.has(k) || (runsCount && byRuns.has(k)))) continue;
		plan.held.push(at);
		// (the place that opens is the last one before the next line of text: a blank line that stays, stays with the line over it)
		let next = at + 1;
		while (next < filled.length && out.has(next)) next += 1;
		if (!(k >= 0 && k < last) || !(next >= filled.length || filled[next])) continue;
		if (loose(k)) plan.soft.push(at);
		else if (early(k)) plan.head.push(at);
	}
	return plan;
}

/**
 * The one size, in pt, for the listings that have the column to themselves, from the size each needs for
 * its longest line: the smallest one needed, but never under PAGE_LEAST of the `full` size. null when all of
 * them fit at the full size. (Cut off after two decimals, so it is never over the smallest.)
 */
export function pageSize(needs, full) {
	const smallest = Math.min(...needs, full);
	return smallest < full ? Math.max(Math.floor(smallest * 100 + 1e-6) / 100, full * PAGE_LEAST) : null;
}

/** A token of the stylesheet on the root, as a number of pt. */
function rootPt(ctx, { property, fallback }) {
	return parseFloat(ctx.win.getComputedStyle(ctx.doc.documentElement).getPropertyValue(property)) || fallback;
}

/** The scale the article is drawn at: boxes are read in the page's px, styles in the article's own. */
function zoomOf(ctx) {
	return Number(ctx.win.getComputedStyle(ctx.root).zoom) || 1;
}

/**
 * Listings side by side: a grid whose cells hold listings and nothing else, as [{ grid, cells }]. A cell
 * keeps the screen's code ground of the reader's colour mode; marked, it loses it on paper (the
 * stylesheet) and fit/colours.js does not take it for an author's coloured box.
 */
function markGrids(ctx) {
	const { docusaurus } = ctx.sel;
	const found = new Map();
	for (const block of ctx.text.querySelectorAll(docusaurus.codeBlock)) {
		const cell = block.parentElement;
		const grid = cell && cell.parentElement;
		if (!grid || cell === ctx.text || grid === ctx.text.parentElement || isOurs(cell) || cell.hasAttribute('data-pe-codecell')) continue;
		if (ctx.win.getComputedStyle(grid).display !== 'grid') continue;
		if (!Array.from(cell.children).every((child) => child.matches(docusaurus.codeBlock))) continue;
		ctx.ledger.attr(cell, 'data-pe-codecell', '');
		if (!found.has(grid)) {
			ctx.ledger.attr(grid, 'data-pe-codegrid', '');
			found.set(grid, { grid, cells: [] });
		}
		found.get(grid).cells.push(cell);
	}
	return Array.from(found.values());
}

/** In how many columns two lines of text (their tabs opened) both hold an upright sign: one that `upright` knows. */
function shared(text, other, upright) {
	if (!upright.test(text) || !upright.test(other)) return 0;
	const below = Array.from(other);
	return Array.from(text).filter((sign, column) => upright.test(sign) && upright.test(below[column] || '')).length;
}

/** Whether lines of text draw with box-drawing signs: two that follow each other hold an upright one in the same column. */
function draws(texts) {
	return texts.some((text, at) => at > 0 && shared(text, texts[at - 1], UPRIGHT) > 0);
}

/**
 * Whether a line is part of a drawing: the rule or the row of a table, or a line of a picture made of signs.
 * A row of a table: it shares upright signs with the line above or below it, in a listing that has a rule line
 * (`ruled`); without one, the fields of a log (`time | LEVEL | place`) and sums written under each other were taken
 * for a table and set in 5 pt. A picture: few letters and digits, in a listing that names no language (`lang`
 * null); in one that does, lines of brackets, quotes and commas are data.
 */
function isDrawn(texts, at, ruled, lang) {
	const ink = texts[at].replace(/\s/g, '');
	const letters = (ink.match(/[\p{L}\p{N}]/gu) || []).length;
	return (!lang && letters < ink.length * DRAWN_LETTERS) || (ruled && [at - 1, at + 1].some((other) => shared(texts[at], texts[other] || '', UPRIGHT_ANY) >= DRAWN_SHARED));
}

/** Whether a listing is a drawing that rows of so many columns would tear. */
function isDrawing({ texts, filled, lang }, columns) {
	const torn = texts.flatMap((text, at) => (text.trimEnd().length > columns ? [at] : []));
	const ruled = texts.some((text) => !/[\p{L}\p{N}]/u.test(text) && shared(text, text, UPRIGHT_ANY) >= DRAWN_SHARED);
	return torn.length > 1 && torn.length >= filled.filter(Boolean).length * DRAWING_SHARE && torn.every((at) => isDrawn(texts, at, ruled, lang));
}

/**
 * How an upright sign is drawn, in em of a listing's type: its height, and its width, the step to the next sign. The
 * page's code face need not hold it, and then the next face of its list that does draws it: 1.274 em by 0.602 in
 * Menlo, and another face on another machine. So it is measured, in the faces the listing is set in.
 */
function signOf(ctx, block) {
	try {
		const pen = ctx.doc.createElement('canvas').getContext('2d');
		pen.font = `${SIGN_PX}px ${ctx.win.getComputedStyle(block.querySelector('pre code')).fontFamily}`;
		const { width, actualBoundingBoxAscent, actualBoundingBoxDescent } = pen.measureText(SIDE_RULE);
		const height = actualBoundingBoxAscent + actualBoundingBoxDescent;
		if (height > 0 && width > 0) return { height: height / SIGN_PX, width: width / SIGN_PX };
	} catch {
		// A page without a canvas: a height that is safe in the code faces of the common systems.
	}
	return SIGN;
}

/**
 * The title of a listing whose fence begins with it and names no language, or ''. Docusaurus takes a fence's first
 * word for the language, whatever it is: the listing gets no title bar, its class holds the title up to the first
 * space (language-title="House) and the rest is nowhere on the page, only in React's own record of what the listing
 * was given. That record is private to React: whatever is not as expected gives '' (as in forms/video.js).
 */
function titleLost(ctx, block) {
	const { docusaurus, undrawn } = ctx.sel.hooks;
	const name = (block.getAttribute('class') || '').split(/\s+/).find((one) => one.startsWith(docusaurus.codeLanguagePrefix + TITLE_WORD));
	if (!name) return '';
	let fence = name.slice(docusaurus.codeLanguagePrefix.length);
	try {
		const key = Object.keys(block).find((one) => undrawn.reactRecords.some((start) => one.startsWith(start)));
		let record = key ? block[key] : null;
		for (let step = 0; record && step <= RECORD_STEPS; step += 1) {
			if (record.memoizedProps && typeof record.memoizedProps.metastring === 'string') {
				fence += ` ${record.memoizedProps.metastring}`;
				break;
			}
			record = record.return;
		}
	} catch {
		// A React that keeps its records another way: a title of one word is whole in the class, any other is lost.
	}
	return (TITLE.exec(fence) || [])[2] || '';
}

/**
 * What each listing holds, read before anything is marked: its lines (those that print) and their texts with the
 * tabs opened, which of them hold text, its language (a fence's first word when it is a name: `c++`, `js{1,3}`,
 * and not `title="..."`), a title it lost, the signs it draws with, legend ground and digits, the grid it stands
 * in, and where it may be cut.
 */
function readListings(ctx, grids) {
	const { docusaurus, prism, hooks } = ctx.sel;
	const named = new RegExp(`(?:^|\\s)${hooks.docusaurus.codeLanguagePrefix}([\\w+#.-]+)(?=[\\s{,:]|$)`);
	const kinds = hooks.wiring.magicComments.map(({ className }) => `.${className}`).join();
	const gridOf = new Map(grids.flatMap((one) => one.cells.map((cell) => [cell, one])));
	const records = [];
	let sheet = null;
	let sign = null;
	for (const block of ctx.text.querySelectorAll(docusaurus.codeBlock)) {
		const lines = Array.from(block.querySelectorAll(prism.line)).filter((line) => !line.hasAttribute('data-pe-hide'));
		const title = block.querySelector(docusaurus.codeBlockTitle);
		// (A title bar alone, that of an editor with no code in it, names its language as the others do.)
		if (lines.length === 0 && !title) continue;
		const language = (named.exec(block.className) || [])[1];
		const record = { block, lines, texts: [], filled: [], slight: [], lang: null, tabbed: [], longest: '', second: '', legend: null, digits: 0, grid: gridOf.get(block.parentElement) || null };
		if (language && !hooks.docusaurus.codeLanguagesUnnamed.includes(language)) record.lang = language;
		if (!language && !title) record.title = titleLost(ctx, block);
		for (const line of lines) {
			const raw = textOf(line);
			record.filled.push(/\S/.test(raw));
			record.slight.push(!/[\p{L}\p{N}]/u.test(raw));
			// A line with a tab hangs by one whole tab stop, so that its first tab is as wide as the others.
			if (raw.includes('\t')) record.tabbed.push(line);
			const text = untab(raw);
			record.texts.push(text);
			if (text.length > record.longest.length) {
				record.second = record.longest;
				record.longest = text;
			} else if (text.length > record.second.length) {
				record.second = text;
			}
		}
		if (draws(record.texts)) {
			sign = sign || signOf(ctx, block);
			record.sign = sign;
			record.levels = Math.abs(CHAR_EM / sign.width - 1) > STEP_SLACK ? lines.filter((_, at) => LEVEL_LINE.test(record.texts[at])) : [];
		}
		// The legend sits on the frame: its ground is whatever the listing stands on (a tinted box, or the sheet).
		if (record.lang && block.parentElement && !title) {
			sheet = sheet || sheetInk(ctx);
			const below = under(ctx, block.parentElement, sheet);
			if (contrast(below, sheet) > LEGEND_APART) record.legend = cssRgb(below);
		}
		// The gutter is as wide as the LAST number: a listing may start at any number (showLineNumbers=998).
		if (block.querySelector(docusaurus.codeLineNumber)) {
			const counter = block.querySelector('code');
			const from = hooks.docusaurus.lineCountStyle.exec(counter ? counter.getAttribute('style') || '' : '');
			record.digits = String((from ? Number(from[1]) : 0) + lines.length).length;
		}
		// Kept whole when it has no more lines of text than `keep`. (A listing kept whole that has the lines for a
		// cut, blank ones counted, has its plan all the same: the settle may let one break that leaves a hole.)
		record.whole = record.filled.filter(Boolean).length <= Number(ctx.options.keep);
		if (!record.whole || lines.length >= 2 * ENDS) record.plan = cutPlan(record.filled, (at) => record.digits > 0 || lines[at].matches(kinds), (at) => record.slight[at]);
		records.push(record);
	}
	return records;
}

/** Whether an element is on the sheets: not in a tab that is not chosen, nor in a dropdown left closed. */
function isShown(element) {
	return typeof element.checkVisibility !== 'function' || element.checkVisibility();
}

/**
 * Each listing's widths, in one reading: `em`, its longest line's in em of its own type, the gutter of its
 * numbers with it (from its longest line and the next, set at RULER_PX by rulers that are in the page for this
 * reading only); and in px `width`, the listing's own (0 for one that does not print), `edge`, the space before
 * its code, and the `full` width of each grid.
 */
function measureWidths(ctx, records, grids) {
	const zoom = zoomOf(ctx);
	const holder = ctx.doc.createElement('div');
	const rulers = records.map((record) => [record.longest, record.second].map((text) => {
		const ruler = ctx.doc.createElement('span');
		ruler.setAttribute('style', RULER_STYLE);
		ruler.appendChild(ctx.doc.createTextNode(text));
		return holder.appendChild(ruler);
	}));
	const width = (element) => element.getBoundingClientRect().width;
	const back = ctx.ledger.mark();
	try {
		ctx.ledger.insert(holder, ctx.doc.body);
		records.forEach((record, at) => {
			const code = record.block.querySelector('pre code');
			record.em = Math.max(...rulers[at].map(width)) / RULER_PX + gutterEm(record.digits);
			record.width = isShown(record.block) ? width(record.block) / zoom : 0;
			record.edge = (code && parseFloat(ctx.win.getComputedStyle(code).paddingLeft)) || px(EDGE.fallback);
		});
		for (const one of grids) one.full = width(one.grid) / zoom;
	} finally {
		ctx.ledger.rollback(back);
	}
}

/** What a listing's frame and its sides leave of a width for its code, in px. */
function roomFor(record, width) {
	return width - FRAME_PX - px(SIDE_PT) - record.edge;
}

/** The size, in pt, at which a listing's longest line just fits a width in px: the stylesheet's rule before its limits. */
function fitting(record, width) {
	return ((roomFor(record, width) / (record.em + EM_SLACK)) * 72) / 96;
}

/**
 * A grid of listings is stacked, one under the other at the column's full width, when side by side
 * would set one of its listings under STACK_LEAST, or when one is too long for any width and wraps. (A pair
 * left side by side at 6 and 7.2pt wrapped into ten more rows and was cut.) A stacked listing is set at
 * PAGE_LEAST of the full size at least and wraps what does not fit, so that a pair is not set small.
 */
function stackGrids(ctx, records, grids, full) {
	const least = full * STACK_LEAST - STACK_SLACK;
	return grids.map((one) => {
		const small = records.filter((record) => record.grid === one && (record.long || (record.width > 0 && fitting(record, record.width) < least)));
		one.stacked = small.length > 0;
		if (one.stacked) ctx.ledger.attr(one.grid, 'data-pe-stack', '');
		return { el: ctx.log.el(one.grid), stacked: one.stacked, small: small.length };
	});
}

/**
 * The size the page's listings share, or null: pageSize() of what each needs (record.need, in pt; null
 * for one that does not print) in the width it is laid out in (record.laid, in px). Those side by side do
 * not count, as their half column says nothing of the others, but the size holds for them all the same.
 */
function sharedSize(ctx, records, full) {
	for (const record of records) {
		record.laid = record.grid && record.grid.stacked ? record.grid.full : record.width;
		record.need = record.laid > 0 ? fitting(record, record.laid) : null;
	}
	if (ctx.options.code !== 'fit') return null;
	return pageSize(records.filter((record) => record.need !== null && (!record.grid || record.grid.stacked)).map((record) => record.need), full);
}

/**
 * For a listing that wraps at `size` pt: the width in em of its longest line that would fit at NEAR of that size, or 0
 * where no line is so near. The stylesheet sets the listing's type to fit that line, so a line that misses its row by a
 * few letters is not turned for them; one that is longer is turned either way. (Reckoned by letters, not by rulers:
 * a line with letters of another width is turned, as it was. Blanks at a line's end ask for no room: they hang.)
 */
function nearEm(record, size) {
	const fits = (pt) => roomFor(record, record.laid) / px(pt) - EM_SLACK;
	const ems = record.texts.map((text) => text.trimEnd().length * CHAR_EM + gutterEm(record.digits));
	return Math.max(0, ...ems.filter((em) => em > fits(size) && em <= fits(size * NEAR)));
}

/**
 * Which listings wrap, and what those with a line that is near are told. One in a stack wraps where it needs less than
 * PAGE_LEAST of the `full` size; any other was found too long by its width in em (record.long is set by then). A
 * drawing that DRAWING_LEAST holds on both papers does not wrap: it is given that as its floor (record.least).
 * `narrower` is how much less wide a column of A4 is than the one of the paper in force, in px.
 */
function readWrapping(ctx, records, full, narrower) {
	if (ctx.options.code !== 'fit') return;
	const wrap = rootPt(ctx, WRAP);
	for (const record of records) {
		const stacked = Boolean(record.grid && record.grid.stacked);
		if (stacked && record.need !== null && record.need < full * PAGE_LEAST) record.long = true;
		if (!record.long || !(record.laid > 0)) continue;
		const size = stacked ? full * PAGE_LEAST : wrap;
		const columns = (roomFor(record, record.laid) / px(size) - gutterEm(record.digits)) / CHAR_EM;
		if (isDrawing(record, columns) && fitting(record, record.laid - narrower) >= DRAWING_LEAST) {
			record.long = false;
			record.least = DRAWING_LEAST;
		} else {
			record.near = nearEm(record, size);
		}
	}
}

/** Marks one listing, in the prototype's order, then its lines. `size` is what the page's listings share, or null. */
function markListing(ctx, record, size) {
	const { ledger } = ctx;
	const { block, lines, plan } = record;
	if (record.lang) ledger.attr(block, 'data-pe-lang', record.lang);
	if (record.title) ledger.insert(make(ctx.doc, 'div', ctx.sel.hooks.docusaurus.codeBlockTitleClass, [record.title]), block, block.firstChild);
	if (record.whole) ledger.attr(block, 'data-pe-short', '');
	for (const line of record.tabbed) ledger.attr(line, 'data-pe-tabs', '');
	if (record.sign) {
		ledger.attr(block, 'data-pe-drawn', '');
		ledger.style(block, '--pe-code-sign', String(Number(record.sign.height.toFixed(3))));
		// (Signs that step wider than the code are set that much closer: exact, where a smaller size is not, as Chrome
		// cuts a size off after a hundredth of a px and 143 signs ended half a px beside the rows. Narrower ones are
		// set larger: spaced out, their rule would be dashed.)
		const over = record.sign.width - CHAR_EM;
		if (record.levels.length && over > 0) ledger.style(block, '--pe-code-step', `${(-over).toFixed(5)}em`);
		else if (record.levels.length) ledger.style(block, '--pe-code-level', (CHAR_EM / record.sign.width).toFixed(4));
		for (const line of record.levels) ledger.attr(line, 'data-pe-level', '');
	}
	if (record.legend) ledger.style(block, '--pe-legend-bg', record.legend);
	if (record.digits) {
		ledger.attr(block, 'data-pe-numbered', '');
		ledger.style(block, '--pe-digits', String(record.digits));
	}
	ledger.style(block, '--pe-code-em', (record.em + EM_SLACK).toFixed(3));
	if (record.least) ledger.style(block, '--pe-code-min', `${record.least}pt`);
	// Too long for the floor on the narrower of the two papers, or for a stack: this listing wraps instead.
	if (record.long) ledger.attr(block, 'data-pe-long', '');
	else if (size !== null && record.need > size) ledger.style(block, '--pe-code-page', `${size}pt`);
	if (record.near) ledger.style(block, '--pe-near-em', (record.near + EM_SLACK).toFixed(3));
	if (!plan) return;
	for (const at of plan.blanks) ledger.attr(lines[at], 'data-pe-hide', 'blank');
	for (const [at, blanks] of plan.above) ledger.style(lines[at], '--pe-above', `${blanks}lh`);
	const soft = new Set(plan.soft);
	const head = new Set(plan.head);
	for (const at of plan.held) ledger.attr(lines[at], 'data-pe-hold', soft.has(at) ? 'soft' : head.has(at) ? 'head' : '');
}

/**
 * Where the turned rows of a line hang, in columns from the line's own edge: under the words of the comment that
 * ends it (`note`, their place, or null), else STEP in from its first letter. `text` is the line with its tabs opened,
 * `columns` what a row holds. A place is passed over that would leave the rows less than HANG_ROOM, or less than the
 * longest word that hangs there (a word no row holds is cut wherever it stands), or that would take more than twice
 * the rows the last place takes (a long comment far to the right, in a strip of three or four words a row); the last
 * place is STEP by itself.
 * A line with a tab hangs by whole tab stops (`stop`): the browser counts its stops from the edge its rows hang from,
 * and the first tab stays as wide as the others.
 */
export function hangOf(text, note, columns, stop = 1) {
	const place = (at) => Math.ceil(Math.max(at, STEP) / stop) * stop;
	const last = place(STEP);
	const indent = /^\s*/.exec(text)[0].length;
	const rows = (hang) => 1 + Math.ceil((text.trimEnd().length - columns) / Math.max(1, columns - hang));
	for (const [at, from] of note === null ? [[indent + STEP, indent]] : [[note, note], [indent + STEP, indent]]) {
		const word = Math.max(...text.slice(from).split(/\s+/).map((one) => one.length));
		if (rows(place(at)) > 2 * rows(last)) continue;
		if (columns - place(at) >= Math.max(HANG_ROOM, word <= columns - last ? word : 0)) return place(at);
	}
	return last;
}

/** The place, in columns, of the words of the comment that ends a line, or null: the highlighter says what a comment is. */
function noteOf(ctx, line, raw) {
	const words = Array.from(line.querySelectorAll(ctx.sel.prism.word)).reverse();
	const other = words.findIndex((word) => !word.matches(COMMENT) && /\S/.test(word.textContent));
	const last = other < 0 ? words : words.slice(0, other);
	const comment = last.reverse().map((word) => word.textContent).join('').trim();
	const code = raw.trimEnd();
	if (!comment || !last.some((word) => word.matches(COMMENT)) || !code.endsWith(comment)) return null;
	return untab(code.slice(0, code.length - comment.length) + COMMENT_SIGN.exec(comment)[0]).length;
}

/**
 * Lines of code that wrap carry a hook on each continued row, and are told where those rows hang. Read once every
 * mark above is in place, with the article at the width of the sheet's column; only listings taller than their
 * lines alone are read line by line. Also reads the size each listing is set at, for the log.
 */
function markWraps(ctx, records) {
	const style = (element) => ctx.win.getComputedStyle(element);
	const zoom = zoomOf(ctx);
	for (const record of records) {
		const { block, lines } = record;
		const code = block.querySelector('pre code');
		if (!code || lines.length === 0) continue;
		const own = style(code);
		record.pt = Math.round(((parseFloat(own.fontSize) * 72) / 96) * 10) / 10;
		const row = parseFloat(style(lines[0]).lineHeight) * zoom;
		const padding = ((parseFloat(own.paddingTop) || 0) + (parseFloat(own.paddingBottom) || 0)) * zoom;
		const box = code.getBoundingClientRect();
		if (!(row > 0) || box.height < (lines.length + SOME_WRAP_ROWS) * row + padding) continue;
		const heights = lines.map((line) => line.getBoundingClientRect().height);
		const wrapped = lines.filter((_, at) => heights[at] > row * WRAPPED_ROWS);
		const sides = (parseFloat(own.paddingLeft) || 0) + (parseFloat(own.paddingRight) || 0);
		const columns = ((box.width / zoom - sides) / parseFloat(own.fontSize) - gutterEm(record.digits)) / CHAR_EM;
		for (const line of wrapped) {
			ctx.ledger.attr(line, 'data-pe-wraps', '');
			const raw = textOf(line);
			const stop = raw.includes('\t') ? TAB_STOP : 1;
			const hang = hangOf(untab(raw), noteOf(ctx, line, raw), columns, stop);
			// (the stylesheet hangs a row by STEP, or by one tab stop, without being told)
			if (hang !== Math.max(STEP, stop)) ctx.ledger.style(line, '--pe-hang', `${hang}ch`);
		}
		record.wrapped = wrapped.length;
	}
}

/** One listing's decisions, as the log keeps them: only what is so. */
function logged(ctx, record) {
	const entry = { el: ctx.log.el(record.block), lines: record.lines.length, em: Number((record.em + EM_SLACK).toFixed(3)), pt: record.pt };
	if (record.title) entry.title = true;
	if (record.whole) entry.whole = true;
	if (record.long) entry.long = true;
	if (record.least) entry.least = record.least;
	if (record.near) entry.near = Number((record.near + EM_SLACK).toFixed(3));
	if (record.digits) entry.digits = record.digits;
	if (record.tabbed.length) entry.tabs = record.tabbed.length;
	if (record.plan && record.plan.blanks.length) entry.blanks = record.plan.blanks.length;
	if (record.wrapped) entry.wrapped = record.wrapped;
	if (record.sign) entry.sign = [record.sign.width, record.sign.height].map((em) => Number(em.toFixed(4)));
	if (record.legend) entry.legend = record.legend;
	return entry;
}

export default {
	id: 'code',
	order: 10,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const found = markGrids(ctx);
		const records = readListings(ctx, found);
		if (records.length) measureWidths(ctx, records, found);
		const narrow = textArea({ ...ctx.options, paper: 'a4' }).w;
		const limit = longEm(rootPt(ctx, FLOOR), narrow, rootPt(ctx, EDGE));
		for (const record of records) record.long = record.em > limit;
		const full = rootPt(ctx, SIZE);
		const grids = stackGrids(ctx, records, found, full);
		const size = sharedSize(ctx, records, full);
		readWrapping(ctx, records, full, textArea(ctx.options).w - narrow);
		for (const record of records) markListing(ctx, record, size);
		markWraps(ctx, records);
		const listings = records.map((record) => logged(ctx, record));
		ctx.log.step('fit:code', ctx.win.performance.now() - started, { longEm: limit, size: size || full, listings, grids });
	},
};
