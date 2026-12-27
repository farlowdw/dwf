/**
 * furniture/contents.js: the edition's own furniture: the contents list under the title block,
 * the page's main sections numbered, each with the sheet it starts on. The list is made here;
 * the sheet numbers are written into its slots by the settle (measure/settle.js), once the
 * sheets are counted. The proof command reads `.pe-toc li a` with `.pe-toc-page` inside it:
 * keep those names.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   boxes(ctx)    optional, sync, run before every form: puts in, empty, the block that will stand above
 *                 the text's (registry.js, THE BOXES THAT WAIT)
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:808-836     nav.pe-toc, its depth, its slots for sheet numbers
 *   Options: toc, tocDepth, pagenums, pages. Word key: paperContents.
 *
 * HOW DEEP (decision 10: automatic, and the reader may choose)
 *   Subsections are listed under their sections in two cases: a page with fewer than three main
 *   sections (a long page under one or two headings would have no contents at all otherwise),
 *   and a page long enough that the list stays at about a line for each sheet. The length is
 *   guessed from the text, TEXT_PER_SHEET characters to a sheet: the list is made before the
 *   sheets are counted. Where the page has a list of its own that names subsections, the sections
 *   it names them of are listed with all of theirs, so that the edition's list holds what the
 *   page's did (all: a list that goes from 7 to 7.2 reads as one that lost a line).
 *   Such a list must also fit under the title block, on the first sheet: of nine lists of 51 to 90
 *   entries six ran on to a second sheet, which opened with their last 8 to 38 (a count of rows
 *   had not seen the title block above them). So the room is read from the page (readRoom): where
 *   the list starts, how tall each of its entries is, two columns. Where the subsections do not
 *   fit, the sections are listed alone. tocDepth '1' or '2' settles it either way. A list of
 *   fewer than LEAST_ENTRIES entries is not made.
 *
 * AN ENTRY
 *   li (.pe-toc-l3 for a subsection) > a[href="#id"] > span.pe-toc-num (the section's number),
 *   span.pe-toc-text (the heading's own content), and span.pe-toc-page[data-pe-page="id"], the
 *   slot, where the browser's count is exact and the reader keeps the numbers. A number given
 *   from outside (options.pages, as the proof gives it) stands in its slot as it is, and its
 *   entry is marked data-pe-paged at once; the stylesheet draws the leader on such an entry only.
 *   The number's column is as wide as the widest number: the stylesheet makes it from the digits
 *   counted here (--pe-toc-digits for the sections, --pe-toc-subdigits for the subsections).
 *   On a page numbered by its author (data-pe-own-numbers, on the list too) that column is empty and
 *   not drawn: the author's number, with its signs and the space after it, stands in span.pe-toc-own
 *   before the title, as it was written. So a title that wraps goes on under itself: with the number a
 *   part of the title, the second line of "7 - Combining ... with Other / Selectors" (32 sections of
 *   /docs/references/css-diner) began under the 7 and read as an entry of its own.
 *
 * THE PAGE'S OWN LIST
 *   A list of links to its sections that the page holds is left out where this list says the same
 *   (furniture/ownlist.js says which, and what goes with it).
 *
 * HOW TO CHANGE IT
 *   How deep the list goes: selections() and the numbers above it. What an entry holds:
 *   entry(). What an author's number looks like: OWN_LEAD (which pages have them:
 *   furniture/numbering.js). A long list may break across sheets: TOC_WHOLE, and so may one that
 *   reaches past the first sheet's foot under the title block (readRoom()). To change when this
 *   piece runs among the furniture: `order` (after the numbers and the title block, which it stands
 *   under; before the pieces that pass over what it leaves out). A site switches it off with
 *   `forms: { contents: false }`.
 */

import { readMargins, textArea } from '../measure/constants.js';
import { leaveOut, ownLists } from './ownlist.js';
import { build, headingCopy, markOpening, putIn, titleEnd } from './title.js';

/** Characters of a page's text to a sheet, roughly (measured on the main site: 1200 to 2200). */
const TEXT_PER_SHEET = 1800;

/** Subsections are listed while the list stays under this many lines a sheet... */
const TOC_PER_SHEET = 0.8;
/** ...or under this many lines on a short page... */
const TOC_LEAST = 8;
/** ...and never over this many (two columns of a sheet with nothing else on it hold no more). */
const TOC_MOST = 90;

/** Fewer main sections than this, and the subsections are listed whatever the length. */
const FEW_SECTIONS = 3;

/** A list of fewer entries than this is not made. */
const LEAST_ENTRIES = 3;

/**
 * A list of more entries than this may break across sheets: held whole it would open the second
 * sheet and leave the first one empty under the title block (seen with 60 to 500 entries).
 */
const TOC_WHOLE = 40;

/**
 * An author's number at the head of a heading, with its signs and the space after it: "7 - ", "2.1 ", "(3) ", "4. ",
 * "5: ". Without a space after it, it is a part of the title's first word ("3Sum", "2-way").
 */
const OWN_LEAD = /^\(?\d+(?:[.\u2013-]\d+)*[.)]*(?:\s*[:\u2013\u2014-])?\s+/;

/** The mark of a page numbered by its author (furniture/numbering.js sets it on the text), also on its list. */
const OWN_NUMBERS = 'data-pe-own-numbers';

/** The property that says how many digits the widest number of a kind of heading has. */
const DIGITS = Object.freeze({ H2: '--pe-toc-digits', H3: '--pe-toc-subdigits' });

/** Where facts() reads how many of the page's own lists were left out. */
const LEFT_OUT_KEY = 'contents:ownListsLeftOut';

/**
 * What the list takes on the first sheet, read on the page as enter has set it up, at the sheet's column
 * (css/print/_page.scss): { over, room, heights }: whether it reaches past the sheet's foot, the height there is for its
 * entries, and each entry's own. The foot is a share of the text's width, so that a zoom or a transform does not matter.
 * Null for a text with no layout, as in a page that is not drawn (checkColumn's rule).
 */
function readRoom(ctx, list) {
	if (!(ctx.text.offsetWidth > 0)) return null;
	const across = ctx.text.getBoundingClientRect().width;
	if (!(across > 0)) return null;
	const area = textArea(ctx.options, readMargins(ctx.win, ctx.doc.documentElement));
	const foot = ctx.root.getBoundingClientRect().top + (across * area.h) / area.w;
	return {
		over: list.getBoundingClientRect().bottom > foot,
		room: foot - list.querySelector('ol').getBoundingClientRect().top,
		heights: Array.from(list.querySelectorAll('li'), (item) => item.getBoundingClientRect().height),
	};
}

/**
 * How tall entries of these heights stand in two balanced columns, none of them cut. `held` says of each entry
 * whether it stays with the next one (heldTo): no column ends with such an entry.
 */
export function inTwoColumns(heights, held = []) {
	const all = heights.reduce((sum, height) => sum + height, 0);
	let first = 0;
	let least = all;
	heights.forEach((height, at) => {
		first += height;
		if (!held[at]) least = Math.min(least, Math.max(first, all - first));
	});
	return least;
}

/** Of each heading of a list, whether its entry stays with the next one: a section's with its first subsection's (the stylesheet). */
const heldTo = (headings) => headings.map((heading, at) => heading.tagName === 'H2' && at + 1 < headings.length && headings[at + 1].tagName === 'H3');

/**
 * The headings the list may hold, the fullest choice first (see HOW DEEP). There is more than one where the
 * depth is automatic: the next is taken when the one before does not fit on the first sheet.
 */
function selections(ctx, blocks, own) {
	const depth = ctx.options.tocDepth;
	const left = (block) => block.hasAttribute('data-pe-skip');
	const sections = blocks.filter((block) => block.tagName === 'H2' && !left(block));
	const subsections = blocks.filter((block) => block.tagName === 'H3' && block.id && !left(block));
	const withThese = (subs) => {
		const taken = new Set(subs);
		return blocks.filter((block) => (block.tagName === 'H2' && block.id && !left(block)) || taken.has(block));
	};
	if (subsections.length === 0 || depth === '1') return [sections];
	if (depth === '2' || sections.length < FEW_SECTIONS) return [withThese(subsections)];
	const choices = [];
	const guess = ctx.text.textContent.length / TEXT_PER_SHEET;
	if (sections.length + subsections.length <= Math.min(TOC_MOST, Math.max(TOC_LEAST, guess * TOC_PER_SHEET))) choices.push(withThese(subsections));
	const sectionOf = new Map();
	let section = null;
	for (const block of blocks) {
		if (block.tagName === 'H2') section = block;
		else if (block.tagName === 'H3') sectionOf.set(block, section);
	}
	const named = new Set(own.flatMap(({ headings }) => headings.filter((heading) => heading.tagName === 'H3').map((heading) => sectionOf.get(heading))));
	const theirs = subsections.filter((block) => named.has(sectionOf.get(block)));
	if (theirs.length > 0) choices.push(withThese(theirs));
	return [...choices, sections];
}

/** Takes the author's number off the front of a title's nodes (a copy: headingCopy) and returns it, '' where there is none. */
function takeOwnNumber(words) {
	const [first] = words;
	const lead = first && first.nodeType === 3 ? OWN_LEAD.exec(first.nodeValue) : null;
	if (!lead || (lead[0].length === first.nodeValue.length && words.length === 1)) return '';
	first.nodeValue = first.nodeValue.slice(lead[0].length);
	return lead[0];
}

/** One entry of the list, for a heading with the sheet given from outside or a slot for it, or neither. */
function entry(ctx, heading) {
	const { doc, options } = ctx;
	const words = headingCopy(ctx, heading);
	const number = ctx.text.hasAttribute(OWN_NUMBERS) ? takeOwnNumber(words) : '';
	const given = options.pages && options.pages[heading.id];
	const slot = given || (ctx.caps.exactCount && options.pagenums === 'on');
	const page = slot ? build(doc, 'span', given ? { class: 'pe-toc-page' } : { class: 'pe-toc-page', 'data-pe-page': heading.id }, [given ? String(given) : '']) : null;
	const link = build(doc, 'a', given ? { href: `#${heading.id}`, 'data-pe-paged': '' } : { href: `#${heading.id}` }, [
		build(doc, 'span', { class: 'pe-toc-num', 'aria-hidden': 'true' }, [heading.getAttribute('data-pe-num') || '']),
		number ? build(doc, 'span', { class: 'pe-toc-own' }, [number]) : null,
		build(doc, 'span', { class: 'pe-toc-text' }, words),
		page,
	]);
	return build(doc, 'li', heading.tagName === 'H3' ? { class: 'pe-toc-l3' } : null, [link]);
}

/** The digits of the widest number of each kind of heading, for the width of the numbers' columns. */
function setDigits(list, headings) {
	for (const [tag, property] of Object.entries(DIGITS)) {
		const most = headings.reduce((n, heading) => (heading.tagName === tag ? Math.max(n, (heading.getAttribute('data-pe-num') || '').replace(/\D/g, '').length) : n), 0);
		if (most > 0) list.style.setProperty(property, String(most));
	}
}

/** The list for some headings, not yet in the page; `long` when it may break across sheets. */
function listOf(ctx, headings, long) {
	const { doc, t } = ctx;
	const attributes = { class: 'pe-toc' };
	if (long) attributes['data-pe-long'] = '';
	if (ctx.text.hasAttribute(OWN_NUMBERS)) attributes[OWN_NUMBERS] = '';
	if (headings.some((heading) => heading.tagName === 'H3')) attributes['data-pe-depth'] = '2';
	const list = build(doc, 'nav', attributes, [
		build(doc, 'div', { class: 'pe-toc-title' }, [t('paperContents')]),
		build(doc, 'ol', null, headings.map((heading) => entry(ctx, heading))),
	]);
	setDigits(list, headings);
	return list;
}

export default {
	id: 'contents',
	order: 30,

	/** The list's own element, empty, on a page with headings enough for one (apply() says whether there is one). */
	boxes(ctx) {
		const { doc, header, ledger, options, text } = ctx;
		if (options.toc !== 'on' || !header) return [];
		const headings = Array.from(text.children).filter((block) => block.tagName === 'H2' || block.tagName === 'H3');
		if (headings.length < LEAST_ENTRIES) return [];
		return [ledger.insert(build(doc, 'nav', { class: 'pe-toc' }), header.parentNode, titleEnd(header).nextSibling)];
	},

	apply(ctx) {
		const { header, ledger, options } = ctx;
		ctx.cache.delete(LEFT_OUT_KEY);
		if (options.toc !== 'on' || !header) return;
		const blocks = Array.from(ctx.text.children);
		const own = ownLists(ctx, blocks);
		const [fullest, ...others] = selections(ctx, blocks, own).filter((headings) => headings.length >= LEAST_ENTRIES);
		if (!fullest) return;
		// (The list comes between the title block and the heading that was right under it: that one has its own line again.)
		markOpening(ctx, false);
		const put = (headings, long) => putIn(ctx, listOf(ctx, headings, long || headings.length > TOC_WHOLE), header.parentNode, titleEnd(header).nextSibling);
		let listed = fullest;
		const without = ledger.mark();
		const list = put(fullest, false);
		// (Read once: the entries of the next choices are entries of this one, and as tall there as here.)
		const read = others.length > 0 || fullest.length <= TOC_WHOLE ? readRoom(ctx, list) : null;
		if (read && read.over && others.length > 0) {
			const tall = new Map(fullest.map((heading, at) => [heading, read.heights[at]]));
			const fits = (headings) => inTwoColumns(headings.map((heading) => tall.get(heading) || 0), heldTo(headings)) <= read.room;
			listed = others.find(fits) || others[others.length - 1];
			ledger.rollback(without);
			put(listed, !fits(listed));
		} else if (read && read.over) {
			ledger.attr(list, 'data-pe-long', '');
		}
		ctx.cache.set(LEFT_OUT_KEY, leaveOut(ctx, own, listed));
	},

	facts(ctx) {
		const list = ctx.root.querySelector('.pe-toc');
		const own = ctx.cache.get(LEFT_OUT_KEY) || 0;
		return list ? { entries: list.querySelectorAll('li').length, depth: list.hasAttribute('data-pe-depth') ? 2 : 1, ...(own ? { ownLists: own } : {}) } : { entries: 0 };
	},
};
