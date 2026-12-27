/**
 * furniture/numbering.js: the edition's own furniture: the section numbers. A page whose
 * headings carry numbers of their own keeps those and gets none from here; any other page gets
 * "1", "1.1" as real text at the start of its main headings and subheadings, and "see 3.2" after
 * a link to a numbered section (paper has no links). It also leaves out the sections the reader
 * did not choose, and holds the contents' sheet numbers through a change of choice in the
 * options step.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:746-755     the sections the reader left out (data-pe-skip): skipSections()
 *   print-poc.js:757-784     the page's own numbering or ours (span.pe-hnum, data-pe-num), the
 *                            section after an in-page link (data-pe-sec), the first main heading
 *                            (data-pe-first)
 *   print-poc.js:1925-1934   keepNumbers()
 *   print-poc.js:1529-1538   the part of counted() that keeps the counted numbers: rememberNumbers()
 *   The sheet numbers themselves are written into the contents' slots by the settle
 *   (measure/settle.js), which also marks an entry data-pe-paged.
 *
 * THE NUMBERS ARE TEXT
 *   A PDF's bookmarks and its tags for screen readers are made from a heading's text, and a
 *   number drawn by CSS never reaches them whole (measured: missing in Chrome's, glued to the
 *   words in Firefox's). So the number is a span at the start of the heading, with a space after
 *   it. The page's own numbering is recognised when OWN_SHARE of its main headings and subheadings
 *   start with a digit (or "(" and a digit); on a page with fewer than OWN_LEAST of them, when all do.
 *
 * THE ROOM A NUMBER TAKES
 *   A heading that wraps goes on under its words, not under its number: the stylesheet sets it in by the
 *   number's own width and the number back out (css/print/_headings.scss). That width is measured, since
 *   the number's signs and the site's face make it: readNumbers() reads them all from the page as it is laid
 *   out for paper, hangNumbers() writes them. furniture/neighbours.js calls both, with what else is read there
 *   before the first box is marked.
 *
 * THE OPTIONS STEP (lifecycle.js calls these two; see the maintainer's notes)
 *   keepNumbers(ctx)               after an enter in the options step: the contents list, made anew
 *                                  without numbers, shows the last count's, marked data-pe-stale
 *                                  (dim on screen, never printed), until the count on its way
 *                                  replaces them
 *   rememberNumbers(ctx, counted)  after each count there: keeps the numbers for the next choice and
 *                                  takes the stale marks off; after a count that failed, no number
 *                                  of an earlier count may stand
 *
 * HOW TO CHANGE IT
 *   When a page counts as numbered by its author: OWN_NUMBER, OWN_LEAST, OWN_SHARE. The form of
 *   a number: numberOf(). To change when this piece runs among the furniture: `order` (before the
 *   contents, which read the numbers). A site switches it off with `forms: { numbering: false }`.
 */

import { isOurs } from '../page.js';
import { build, decodeId } from './title.js';

/** A heading the author numbered: it starts with a digit, or "(" and a digit. */
const OWN_NUMBER = /^\(?\d/;

/**
 * A page is numbered by its author when this share of its main headings and subheadings is; one with
 * fewer headings than OWN_LEAST when all of them are, since a single one would make the share there
 * (a page whose one heading is "1 - ..." printed "1 1 - ...").
 */
const OWN_SHARE = 0.3;
const OWN_LEAST = 4;

/** A heading element. */
const HEADING = /^H[1-6]$/;

/** The contents' slots for sheet numbers (furniture/contents.js), in the whole page. */
const SLOTS = '.pe-toc [data-pe-page]';

/** The section numbers this piece sets, and what the stylesheet reads beside them (THE ROOM A NUMBER TAKES). */
const NUMBER = '.pe-hnum';
const HANG_PROPERTY = '--pe-num-hang';
const SPACE_PROPERTY = '--pe-num-space';

/** Where the numbers of the last count are kept for the next choice: { id: number }. */
const COUNTED_KEY = 'numbering:counted';

/** Marks the sections the reader left out (options.sections, the ids of the main headings kept). */
export function skipSections(ctx) {
	const { sections } = ctx.options;
	if (!sections) return;
	let keep = true;
	for (const block of Array.from(ctx.text.children)) {
		if (block.tagName === 'H2') keep = sections.includes(block.id);
		if (!keep) ctx.ledger.attr(block, 'data-pe-skip', '');
	}
}

/** True when the page's main headings and subheadings carry numbers of their own. */
function numberedByAuthor(ctx) {
	const { html } = ctx.sel;
	const heads = Array.from(ctx.text.querySelectorAll(`${html.sections}, ${html.subsections}`));
	const numbered = heads.filter((heading) => OWN_NUMBER.test(heading.textContent.trim()));
	return numbered.length > 0 && numbered.length / heads.length >= (heads.length < OWN_LEAST ? 1 : OWN_SHARE);
}

/** Numbers the main headings and subheadings that are printed; gives { id: number }. */
function numberHeadings(ctx, blocks) {
	const { doc, ledger } = ctx;
	const numbers = new Map();
	let main = 0;
	let sub = 0;
	for (const block of blocks) {
		if (block.hasAttribute('data-pe-skip')) continue;
		let number = '';
		if (block.tagName === 'H2') {
			main += 1;
			sub = 0;
			number = String(main);
		} else if (block.tagName === 'H3' && main) {
			sub += 1;
			number = `${main}.${sub}`;
		}
		if (!number) continue;
		if (block.id) numbers.set(block.id, number);
		ledger.attr(block, 'data-pe-num', number);
		ledger.insert(build(doc, 'span', { class: 'pe-hnum' }, [`${number} `]), block, block.childNodes[0] || null);
	}
	return numbers;
}

/**
 * The room each section's number takes before the words of its heading, read from the page as it is laid
 * out: a Map of the heading to { width, space }, the number as drawn and the space the stylesheet sets
 * after it, both in em of the heading (so that no size, zoom or transform matters).
 */
export function readNumbers(ctx) {
	const { text, win } = ctx;
	const scale = text.getBoundingClientRect().width / text.offsetWidth;
	const found = new Map();
	for (const number of text.querySelectorAll(NUMBER)) {
		const width = number.getBoundingClientRect().width / scale;
		if (!(width > 0)) continue;
		const style = win.getComputedStyle(number);
		const size = Number.parseFloat(style.fontSize);
		found.set(number.parentElement, { width: width / size, space: Number.parseFloat(style.marginRight) / size });
	}
	return found;
}

/**
 * Hangs the numbered headings from their numbers. Those in `listed` (the headings with nothing under them, set
 * as a list: furniture/neighbours.js) hang from the widest number among them of their level, so that their words
 * line up down the page: "2.9" and "2.10" stand under each other there, and so does "3.1" on the same sheet.
 */
export function hangNumbers(ctx, numbers, listed) {
	const widest = {};
	for (const heading of listed) {
		if (numbers.has(heading)) widest[heading.tagName] = Math.max(widest[heading.tagName] || 0, numbers.get(heading).width);
	}
	for (const [heading, { width, space }] of numbers) {
		const most = listed.has(heading) ? widest[heading.tagName] : width;
		ctx.ledger.style(heading, HANG_PROPERTY, `${em(most + space)}em`);
		if (em(most) > em(width)) ctx.ledger.style(heading, SPACE_PROPERTY, `${em(most - width + space)}em`);
	}
}

/** Rounds to thousandths. */
const em = (number) => Math.round(number * 1000) / 1000;

/**
 * "See 3.2" after an in-page link to a numbered section, but not in a heading (the stylesheet
 * writes it). The paper forms' own nodes are not the page's text: the prototype made them later.
 */
function markSectionLinks(ctx, numbers) {
	for (const link of Array.from(ctx.text.querySelectorAll(ctx.sel.html.inPageLink))) {
		if (isOurs(link)) continue;
		const id = decodeId(link.getAttribute('href').slice(1));
		if (numbers.has(id) && !HEADING.test(link.parentElement.tagName)) ctx.ledger.attr(link, 'data-pe-sec', numbers.get(id));
	}
}

/** Sets a slot's text through the ledger: one text node, or none for ''. */
function setSlot(ctx, slot, text) {
	const only = slot.childNodes.length === 1 && slot.childNodes[0].nodeType === 3 ? slot.childNodes[0] : null;
	if (only && text) {
		ctx.ledger.text(only, text);
		return;
	}
	for (const child of Array.from(slot.childNodes)) ctx.ledger.remove(child);
	if (text) ctx.ledger.insert(ctx.doc.createTextNode(text), slot);
}

/** See THE OPTIONS STEP above. Where the count is not exact, nothing is kept. */
export function keepNumbers(ctx) {
	const { options } = ctx;
	if (!ctx.caps.exactCount || options.toc !== 'on' || options.pagenums !== 'on') return;
	const counted = ctx.cache.get(COUNTED_KEY) || {};
	for (const slot of Array.from(ctx.doc.querySelectorAll(SLOTS))) {
		setSlot(ctx, slot, counted[slot.getAttribute('data-pe-page')] || '');
		ctx.ledger.attr(slot, 'data-pe-stale', '');
		ctx.ledger.attr(slot.closest('a'), 'data-pe-paged', '');
	}
}

/** See THE OPTIONS STEP above. `counted` is what lifecycle.js's count() gave. */
export function rememberNumbers(ctx, counted) {
	const slots = Array.from(ctx.doc.querySelectorAll(SLOTS));
	if (counted && !counted.error) {
		const numbers = {};
		for (const slot of slots) {
			ctx.ledger.attr(slot, 'data-pe-stale', null);
			if (slot.textContent) numbers[slot.getAttribute('data-pe-page')] = slot.textContent;
		}
		ctx.cache.set(COUNTED_KEY, numbers);
		return;
	}
	for (const slot of slots) {
		if (!slot.hasAttribute('data-pe-stale')) continue;
		ctx.ledger.attr(slot, 'data-pe-stale', null);
		setSlot(ctx, slot, '');
		ctx.ledger.attr(slot.closest('a'), 'data-pe-paged', null);
	}
}

export default {
	id: 'numbering',
	order: 10,

	apply(ctx) {
		skipSections(ctx);
		const { text, ledger, options } = ctx;
		const blocks = Array.from(text.children);
		const own = numberedByAuthor(ctx);
		if (own) ledger.attr(text, 'data-pe-own-numbers', '');
		if (options.toc === 'on' && !own) markSectionLinks(ctx, numberHeadings(ctx, blocks));
		const first = blocks.find((block) => block.tagName === 'H2' && !block.hasAttribute('data-pe-skip'));
		if (first) ledger.attr(first, 'data-pe-first', '');
	},

	facts(ctx) {
		return { own: ctx.text.hasAttribute('data-pe-own-numbers'), numbered: ctx.text.querySelectorAll('[data-pe-num]').length };
	},
};
