/**
 * furniture/ownlist.js: a page's own list of links to its sections, for the contents list
 * (furniture/contents.js). On screen such a list is how a reader gets about; on paper it came right
 * after the edition's own contents list and said the same again, without the sheets: a sheet more on
 * two long pages, and 110 of the 1022 sheets of the 71 pages that open with an index of their cards,
 * which also printed the index's switches, its column buttons and its search field.
 *
 * WHICH LIST (ownLists)
 *   One of the text's lists, taken whole (an outermost <ul> or <ol>), of LEAST_LINKS links or more,
 *   that is a contents list of the page: every link leads to a main heading or a subheading of the
 *   text, the links name nearly all of the sections (COVERS) and say what their headings say
 *   (SAME_WORDS), and hardly an entry has a word beside its link (NOTES_MOST). Words that an entry
 *   holds hidden count too: the index of the 71 pages holds every card's title and shows, by a
 *   switch, the card's first line instead, which stands in the card as well. A list of a few of
 *   the sections (5 of 14, with a line that says why), a list with a line about each section, one
 *   that also leads elsewhere, one whose links say something of their own: those are the page's
 *   content and print. A list the theme makes (TOCInline) never prints, so it is not looked at.
 *
 * WHEN IT IS LEFT OUT (leaveOut)
 *   When every link of it leads to an entry of the contents list that prints, or to a section the
 *   reader left out: nothing it could look up is lost. With the contents list off, or chosen
 *   without the subsections that the page's list names, it prints as it always did. It also prints
 *   where it is all that stands under a heading, which would be left with nothing, and where a
 *   sentence of the text leads into it (one that ends in a colon and is longer than ANNOUNCES_MOST).
 *
 * WHAT GOES WITH IT
 *   The box around it, as far out as a box holds nothing else for a reader of paper: controls, and at
 *   most LABEL_MOST characters beside them (a count of the entries, the list's own title). And a
 *   short line right before it that ends in a colon, which announces only the list.
 *   The mark is data-pe-skip, the edition's own for what is left out of the print; the works cited,
 *   the link addresses and the contents list all pass such parts over.
 *
 * HOW TO CHANGE IT
 *   What counts as such a list: ownLists() and the shares above it. How much of its surroundings
 *   goes: boxOf(), leadsIn(). What is a control, and what is reading matter without words:
 *   selectors.js (ownList). contents.js calls both functions; a site that switches the contents
 *   list off keeps its pages' own lists.
 */

import { isOurs } from '../page.js';
import { decodeId, headingText, NO_WORD } from './title.js';

/** A list of fewer links than this is no contents list; the edition makes none of fewer entries either. */
const LEAST_LINKS = 3;

/** The share of the printed sections that the links must name (on the pages it is made for, all of them). */
const COVERS = 0.8;

/** The share of the links that must say what their headings say (there, all of them do). */
const SAME_WORDS = 0.8;

/** The share of the entries that may have a word beside their link (there, one of 23 has: a note of six words). */
const NOTES_MOST = 0.1;

/**
 * Characters (white space aside) that may stand in a box beside the list and the controls: a title, a count and a
 * label (the index of the 71 pages has 14 at most). A sentence is longer, and is reading matter.
 */
const LABEL_MOST = 30;

/** A line that announces the list is no longer than this (white space aside); a longer one says something itself. */
const ANNOUNCES_MOST = 80;

/** NodeFilter.SHOW_TEXT. */
const SHOW_TEXT = 4;

/** A letter or a digit: what makes text more than signs. */
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/** All that is neither, and what an index writes before its words (a number and a sign). */
const NOT_WORDS = /[^\p{L}\p{N}]+/gu;

/** A heading element. */
const HEADING = /^H[1-6]$/;

/** The outermost list of the text around a link, or null: outside every list, or in one the engine made. */
function outermostList(ctx, link) {
	let list = null;
	for (let node = link.parentElement; node && node !== ctx.text; node = node.parentElement) {
		if (node.tagName === 'UL' || node.tagName === 'OL') list = node;
	}
	return list && !isOurs(list) ? list : null;
}

/** The words of an element as one run of letters and digits, for a comparison. */
function wordsOf(ctx, element) {
	return headingText(ctx, element).toLowerCase().replace(NOT_WORDS, '');
}

/** True when a link says what the heading it leads to says: one holds the other (an index numbers its links). */
function saysTheSame(ctx, link, heading) {
	const said = wordsOf(ctx, link);
	const title = wordsOf(ctx, heading);
	return said !== '' && title !== '' && (said.includes(title) || title.includes(said));
}

/** How many entries of a list have a letter or a digit beside their links. */
function entriesWithNotes(ctx, list) {
	const noted = new Set();
	const walker = ctx.doc.createTreeWalker(list, SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (WORD_CHARACTER.test(node.nodeValue) && !node.parentElement.closest('a')) noted.add(node.parentElement.closest('li'));
	}
	return noted.size;
}

/** True when `headings` hold COVERS of the text's printed main headings, or of its main headings and subheadings. */
function coversText(headings, printed) {
	const named = new Set(headings);
	const share = (list) => list.filter((heading) => named.has(heading)).length >= COVERS * list.length;
	const sections = printed.filter((heading) => heading.tagName === 'H2');
	return share(printed) || (sections.length > 0 && share(sections));
}

/**
 * The page's own contents lists (see WHICH LIST): [{ list, headings }], the headings its links lead to in the
 * list's order. `blocks` are the text's top-level blocks; nothing of the page's layout is read.
 */
export function ownLists(ctx, blocks) {
	const { sel, text } = ctx;
	const headed = blocks.filter((block) => (block.tagName === 'H2' || block.tagName === 'H3') && block.id);
	const byId = new Map(headed.map((heading) => [heading.id, heading]));
	const printed = headed.filter((heading) => !heading.hasAttribute('data-pe-skip'));
	if (printed.length === 0) return [];
	const found = new Map();
	for (const link of Array.from(text.querySelectorAll(sel.html.inPageLink))) {
		const list = outermostList(ctx, link);
		if (!list) continue;
		if (!found.has(list)) found.set(list, []);
		found.get(list).push(link);
	}
	const lists = [];
	for (const [list, links] of found) {
		if (links.length < LEAST_LINKS || list.querySelectorAll('a').length !== links.length) continue;
		const headings = links.map((link) => byId.get(decodeId(link.getAttribute('href').slice(1))));
		if (!headings.every(Boolean) || !coversText(headings, printed)) continue;
		if (list.closest(sel.docusaurus.tocInline) || list.querySelector(sel.ownList.matter)) continue;
		if (entriesWithNotes(ctx, list) > NOTES_MOST * links.length) continue;
		if (links.filter((link, at) => saysTheSame(ctx, link, headings[at])).length < SAME_WORDS * links.length) continue;
		lists.push({ list, headings });
	}
	return lists;
}

/** True when `parent` holds nothing for a reader of paper but `box`: controls, and a label at most. */
function holdsOnly(ctx, parent, box) {
	const { control, matter } = ctx.sel.ownList;
	let beside = 0;
	const walker = ctx.doc.createTreeWalker(parent, SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (box.contains(node) || node.parentElement.closest(control)) continue;
		beside += node.nodeValue.replace(NO_WORD, '').length;
		if (beside > LABEL_MOST) return false;
	}
	return !Array.from(parent.querySelectorAll(matter)).some((thing) => !box.contains(thing) && !thing.closest(control));
}

/** The list, or the outermost box around it that holds nothing else for a reader of paper. */
function boxOf(ctx, list) {
	let box = list;
	while (box.parentElement && box.parentElement !== ctx.text && holdsOnly(ctx, box.parentElement, box)) box = box.parentElement;
	return box;
}

/** The nearest printed block of the page beside `box` on one side, or null. */
function neighbour(box, side) {
	let block = box[side];
	while (block && (isOurs(block) || block.hasAttribute('data-pe-skip') || block.hasAttribute('data-pe-hide'))) block = block[side];
	return block;
}

/** How long the line is that leads into what follows it, by its colon (white space aside); 0 for any other block. */
function leadsIn(block) {
	const words = block && block.tagName === 'P' ? block.textContent.replace(NO_WORD, '') : '';
	return words.endsWith(':') ? words.length : 0;
}

/** True when `above`, the block before the list, is a heading with nothing else under it (`below` comes after the list). */
function aloneUnder(above, below) {
	if (!above || !HEADING.test(above.tagName)) return false;
	return !below || (HEADING.test(below.tagName) && below.tagName <= above.tagName);
}

/**
 * Leaves out the page's own lists that the contents list repeats (see WHEN IT IS LEFT OUT). `listed` are the headings
 * the contents list holds. Returns how many were left out.
 */
export function leaveOut(ctx, lists, listed) {
	const held = new Set(listed);
	let left = 0;
	for (const { list, headings } of lists) {
		if (!headings.every((heading) => held.has(heading) || heading.hasAttribute('data-pe-skip'))) continue;
		const box = boxOf(ctx, list);
		const before = neighbour(box, 'previousElementSibling');
		const lead = leadsIn(before);
		const above = lead ? neighbour(before, 'previousElementSibling') : before;
		if (lead > ANNOUNCES_MOST || aloneUnder(above, neighbour(box, 'nextElementSibling'))) continue;
		if (lead) ctx.ledger.attr(before, 'data-pe-skip', '');
		ctx.ledger.attr(box, 'data-pe-skip', '');
		left += 1;
	}
	return left;
}
