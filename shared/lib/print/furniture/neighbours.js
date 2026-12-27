/**
 * furniture/neighbours.js: what prints next to what. On the page, things that do not print stand
 * between two blocks: the print button, the screen's own contents list, a comments widget, an
 * empty anchor, a line break set as a spacer. A rule of the stylesheet that asks for the element
 * before or after (`table + .pe-end`, `hr:has(+ h2)`) fails there. So the question is asked here,
 * once, of the page as it is laid out for paper, and the answers are marks: the stylesheet asks
 * for a mark, never for a neighbour. What an author set twice for the eye on screen (a rule above
 * a heading that has its own, a spacer between two blocks that have their own space) is left out
 * by the same look. __tests__/neighbours.test.mjs.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * TWO PIECES, ONE LOOK
 *   seeNeighbours (id 'printed', order 34.5) reads and changes nothing: the page is set up as it
 *   prints by then, and measure/boxes.js reads its own heights right after (order 35), from the
 *   same layout. markNeighbours (id 'neighbours', order 36) writes the marks once those are read.
 *   In one piece the browser would lay the page out once more in between: 22 ms on a page of 523 cards,
 *   where the look itself takes 11 and the marks 1 (on a page of 160 000 elements 11 and under 1).
 *
 * THE MARKS
 *   data-pe-off      on an author's rule or line break that is left out on paper (css/print/_page.scss):
 *                    a rule above a main heading, which says by itself that a section starts; above
 *                    another rule; under the title block's rule. A line break between two blocks.
 *   data-pe-after    on a heading, what prints directly before it:
 *                      "title"  the title block (a main heading only). The title block says so as well, by
 *                               itself (furniture/title.js): it holds where this piece does not run
 *                      "nothing"  it is the first thing on a page without a title block (a main heading only)
 *                      "bare"   a heading of its level with nothing under it
 *                      "head"   the heading of the section it is in (a heading with nothing under it only)
 *   data-pe-before   on a heading, "bare": both it and the heading of its level right under it have
 *                    nothing under them
 *   data-pe-bare     on a heading with nothing under it: the next thing that prints is a heading of
 *                    its level or a higher one, or the text ends
 *   data-pe-unseen   on a heading whose ::before draws nothing (an anchor's offset for the screen)
 *   data-pe-spaces   on a part of a heading whose own white space would be dropped where a line of it wraps
 *                    (the site sets it): a PDF's bookmarks are made from the lines as set
 *   data-pe-closes   on the text, "table": a table is the last thing it prints
 *   The rules that read them are in css/print/_headings.scss, and in _furniture.scss for the last.
 *   The width of a section's number is read and written with them (furniture/numbering.js).
 *
 * WHAT PRINTS
 *   A piece of text with a letter in it, and an element with a box of some width and height: what
 *   is hidden, an empty anchor and a line break have none. Nor has what stands beside the text and
 *   not in it (a book's page number set in the margin). A rule prints; so does a box with nothing
 *   in it yet (a player that waits for its film). Looked at on all 248 pages of four sites: nothing
 *   with words in it was passed over. An element with `display: contents` would be: none has it.
 *
 * HOW TO CHANGE IT
 *   Another fact about a neighbour: read it in readNeighbours(), write its mark in
 *   writeNeighbours(), name it above and in NEAR. Never read in writeNeighbours(). To change when the
 *   pieces run: `order`, one on each side of measure/boxes.js's. A site switches the marks off with
 *   `forms: { neighbours: false }`.
 */

import { isOurs } from '../page.js';
import { hangNumbers, readNumbers } from './numbering.js';
import { openingHeading } from './title.js';

/** The marks (THE MARKS above). */
export const NEAR = Object.freeze({
	off: 'data-pe-off',
	after: 'data-pe-after',
	before: 'data-pe-before',
	bare: 'data-pe-bare',
	unseen: 'data-pe-unseen',
	spaces: 'data-pe-spaces',
	closes: 'data-pe-closes',
});

/** Node types (no globals in a module that also runs in Node). */
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

/** The tag of an author's rule between two parts of the text. */
const RULE = 'HR';

/** A heading's tag, and the headings of the text: a main section's and those below it. */
const HEADING = /^H[1-6]$/;
const HEADINGS = 'h2, h3, h4, h5, h6';

/** What the edition sets above the text (furniture/title.js), and the contents list under it (contents.js). */
const TITLE_BLOCK = '.pe-mast, .pe-meta, .pe-notice';
const CONTENTS = '.pe-toc';

/** The boxes a line break stands in as a spacer: those that hold blocks. (A listing ends each of its lines with one: 10 000 on a page.) */
const HOLDS_BLOCKS = /^(DIV|SECTION|ARTICLE|LI|BLOCKQUOTE|DETAILS|FIGURE)$/;

/** What an element's `display` says when it stands on lines of its own. */
const BLOCK = /^(block|flex|grid|table|list-item|flow-root)$/;

/** The text of a ::before that has no letter in it, as a computed style gives it: "" or " ". */
const NO_LETTER = /^(["'])\s*\1$/;

/** Colours that paint nothing. */
const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;

/** The values of `white-space` under which a line wraps and the space there is dropped. */
const DROPS_SPACES = /^(normal|pre-line)$/;

/** Nothing passed over. */
const NONE = new Set();

/** What seeNeighbours read, by the context of its enter, for markNeighbours. */
const seenBy = new WeakMap();

/** A heading's level. */
const levelOf = (heading) => Number(heading.tagName.slice(1));

/** True for a node that prints where it stands (WHAT PRINTS above). */
export function prints(node) {
	if (node.nodeType === TEXT_NODE) return /\S/.test(node.nodeValue);
	if (node.nodeType !== ELEMENT_NODE) return false;
	const box = node.getBoundingClientRect();
	return box.width > 0 && box.height > 0;
}

/**
 * What prints directly beside a node in its own box, before it ('previousSibling') or after it
 * ('nextSibling'): an element or a piece of text, or null. `passed` holds elements to pass over.
 */
export function printedBeside(node, side, passed = NONE) {
	for (let other = node[side]; other; other = other[side]) {
		if (!passed.has(other) && prints(other)) return other;
	}
	return null;
}

/** What prints next after a node: in its own box, else after the boxes it closes, up to the end of the text. */
export function printedAfter(ctx, node, passed = NONE) {
	for (let holder = node; holder && holder !== ctx.text; holder = holder.parentNode) {
		const next = printedBeside(holder, 'nextSibling', passed);
		if (next) return next;
	}
	return null;
}

/** The first thing the text prints under the title block; null where the contents list stands between them. */
function printedFirst(ctx, passed) {
	if (ctx.root.querySelector(CONTENTS)) return null;
	for (let node = ctx.text.firstChild; node; node = node.nextSibling) {
		const titles = node === ctx.header || (node.nodeType === ELEMENT_NODE && node.matches(TITLE_BLOCK));
		if (!titles && !passed.has(node) && prints(node)) return node;
	}
	return null;
}

/** True when a part of the title block prints. (A blog post's own title stands before the text, not in it.) */
const hasTitle = (ctx) => [ctx.header, ...ctx.root.querySelectorAll(TITLE_BLOCK)].some((part) => part && prints(part));

/** True when a table is the last thing the text prints, whatever boxes end with it. (The rules that close the text are left out: colophon.js.) */
function closesWithTable(ctx, passed) {
	const endOf = (box) => Array.from(box.childNodes).reverse().find((node) => !passed.has(node) && !(box === ctx.text && node.tagName === RULE) && prints(node));
	let end = endOf(ctx.text);
	// (a box with a ground of its own ends below its table: the line that follows is not beside the table's)
	while (end && end.nodeType === ELEMENT_NODE && end.tagName !== 'TABLE' && !end.matches(ctx.sel.docusaurus.admonition)) end = endOf(end);
	return Boolean(end) && end.tagName === 'TABLE';
}

/**
 * The line breaks an author set between two blocks to hold them apart: a line of 20 px, which also
 * stayed at the head of a sheet with nothing above it (ten sheets of one page with 237 of them;
 * without them 51 sheets were 46). Blocks have their own space on paper. A break beside words or a
 * picture in a line is part of them and stays; one in a table is the table's (fit/tables.js).
 */
function spacers(ctx) {
	const isBlock = (node) => node === null || (node.nodeType === ELEMENT_NODE && BLOCK.test(ctx.win.getComputedStyle(node).display));
	return Array.from(ctx.text.querySelectorAll('br')).filter((br) => {
		if (!HOLDS_BLOCKS.test(br.parentNode.tagName) || isOurs(br) || br.closest('table')) return false;
		const before = printedBeside(br, 'previousSibling');
		const after = printedBeside(br, 'nextSibling');
		return Boolean(before || after) && isBlock(before) && isBlock(after);
	});
}

/** True for a main heading that says by itself that a section starts: by the rule above it, or by opening a sheet. */
function startsSection(ctx, node) {
	return node.tagName === 'H2' && !(ctx.options.breaks === 'section' && node.hasAttribute('data-pe-first'));
}

/** True for a heading whose ::before takes room and draws nothing. */
function hasUnseenBefore(ctx, heading) {
	const before = ctx.win.getComputedStyle(heading, '::before');
	if (!before.content || before.content === 'none' || before.content === 'normal') return false;
	if (before.visibility === 'hidden' || before.opacity === '0') return true;
	return NO_LETTER.test(before.content) && CLEAR.test(before.backgroundColor) && before.backgroundImage === 'none' && before.borderStyle === 'none' && before.boxShadow === 'none';
}

/** The parts of a heading that drop the space where a line of them wraps. (The heading's own words do not: css/print/_headings.scss.) */
function partsDroppingSpaces(ctx, heading) {
	return Array.from(heading.children).filter((part) => !isOurs(part) && DROPS_SPACES.test(ctx.win.getComputedStyle(part).whiteSpace));
}

/** The author's rules and line breaks to leave out, and the first thing the text then prints: { out, first }. */
function readLeftOut(ctx, rules) {
	const out = new Set(spacers(ctx));
	for (const rule of rules) {
		if (isOurs(rule) || !prints(rule)) continue;
		const next = printedAfter(ctx, rule);
		if (next && (next.tagName === RULE || startsSection(ctx, next))) out.add(rule);
	}
	let first = printedFirst(ctx, out);
	for (; first && first.tagName === RULE; first = printedFirst(ctx, out)) out.add(first);
	return { out, first };
}

/**
 * The headings with nothing under them, as lists, and what stands right above a heading: { lists, after }.
 *   lists   arrays of headings: each follows the one before it with nothing between, and they are of one level
 *   after   a Map: 'bare' for a heading right under one of its level that has nothing under it (one with text
 *           under it only where at most two such headings stand above it), 'head' for a
 *           heading with nothing under it that is right under the heading of the section it is in
 */
function readLists(ctx, headings, rules) {
	const lists = [];
	const listOf = new Map();
	const after = new Map();
	for (const heading of headings) {
		const level = levelOf(heading);
		// (a rule under a heading is nothing under it)
		const next = printedAfter(ctx, heading, rules);
		const bare = !next || (HEADING.test(next.tagName) && levelOf(next) <= level);
		// (a rule between two headings, also one that is left out, parts them: the author set it there)
		const above = printedBeside(heading, 'previousSibling');
		const aboveLevel = above && HEADING.test(above.tagName) ? levelOf(above) : null;
		const list = aboveLevel === level ? listOf.get(above) : null;
		// (a section with text closes up to one or two empty headings only: under a long list of them it read as one
		// more entry of the list, its own sheet of text set under the last of nineteen names with no rule over it)
		if (list && (bare || list.length < 3)) after.set(heading, 'bare');
		else if (bare && aboveLevel !== null && aboveLevel < level) after.set(heading, 'head');
		if (!bare) continue;
		if (list) list.push(heading);
		else lists.push([heading]);
		listOf.set(heading, list || lists[lists.length - 1]);
	}
	return { lists, after };
}

/**
 * What prints next to what, read from the page as it is laid out; nothing is changed. null where the text has
 * no layout (a page that is not drawn), which is not judged: checkColumn's rule (measure/boxes.js).
 *   out      the author's rules and line breaks to leave out
 *   top      the main heading that is the first thing under the title block, or on a page without one; or null
 *   titled   true when a title block prints
 *   lists    the headings with nothing under them, and after: what stands right above a heading (readLists)
 *   unseen   the headings whose ::before draws nothing
 *   spaces   the parts of headings that drop the space where a line of them wraps
 *   closes   true when the text ends with a table
 *   numbers  the room each section's number takes (furniture/numbering.js)
 */
export function readNeighbours(ctx) {
	const { text } = ctx;
	if (!(text.offsetWidth > 0)) return null;
	const rules = new Set(text.querySelectorAll('hr'));
	const { out, first } = readLeftOut(ctx, rules);
	const headings = Array.from(text.querySelectorAll(HEADINGS)).filter((heading) => !isOurs(heading) && prints(heading));
	return {
		out,
		top: first && first.tagName === 'H2' ? first : null,
		titled: hasTitle(ctx),
		...readLists(ctx, headings, rules),
		unseen: headings.filter((heading) => hasUnseenBefore(ctx, heading)),
		spaces: headings.flatMap((heading) => partsDroppingSpaces(ctx, heading)),
		closes: closesWithTable(ctx, out),
		numbers: readNumbers(ctx),
	};
}

/** Writes the marks of what readNeighbours() read; it reads nothing of the page's layout. */
export function writeNeighbours(ctx, seen) {
	const { ledger } = ctx;
	// (The title block marked the heading under it by the page's tree alone. Where the page as laid out opens with another, or none, that mark goes.)
	const said = openingHeading(ctx);
	if (said && said !== seen.top) ledger.attr(said, NEAR.after, null);
	for (const element of seen.out) ledger.attr(element, NEAR.off, '');
	if (seen.top) ledger.attr(seen.top, NEAR.after, seen.titled ? 'title' : 'nothing');
	for (const [heading, what] of seen.after) ledger.attr(heading, NEAR.after, what);
	for (const list of seen.lists) {
		for (const heading of list) ledger.attr(heading, NEAR.bare, '');
		for (const heading of list.slice(0, -1)) ledger.attr(heading, NEAR.before, 'bare');
	}
	for (const heading of seen.unseen) ledger.attr(heading, NEAR.unseen, '');
	for (const part of seen.spaces) ledger.attr(part, NEAR.spaces, '');
	if (seen.closes) ledger.attr(ctx.text, NEAR.closes, 'table');
	hangNumbers(ctx, seen.numbers, new Set(seen.lists.flat()));
}

/**
 * Reads the page before the first box is marked (TWO PIECES, ONE LOOK). Its place is right before the boxes,
 * after the tables' rows (measure/rows.js, 34) have set their marks: it writes nothing, so the boxes read the
 * layout it asked for.
 */
export const seeNeighbours = {
	id: 'printed',
	order: 34.5,

	apply(ctx) {
		seenBy.set(ctx, readNeighbours(ctx));
	},
};

/** Marks what was read. */
export const markNeighbours = {
	id: 'neighbours',
	order: 36,

	apply(ctx) {
		const seen = seenBy.get(ctx);
		if (seen) writeNeighbours(ctx, seen);
	},

	facts(ctx) {
		const seen = seenBy.get(ctx);
		if (!seen) return { read: false };
		const rules = Array.from(seen.out).filter((element) => element.tagName === RULE).length;
		return {
			rules,
			breaks: seen.out.size - rules,
			bare: seen.lists.flat().length,
			lists: seen.lists.filter((list) => list.length > 1).length,
			unseen: seen.unseen.length,
			spaces: seen.spaces.length,
			title: Boolean(seen.top),
			table: seen.closes,
		};
	},
};
