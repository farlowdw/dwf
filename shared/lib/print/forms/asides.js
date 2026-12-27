/**
 * forms/asides.js: the paper form of an aside that a raised mark holds back: a small raised sign or
 * number whose text comes up in a tooltip (the shared Asterisk component; a <sup> with a title is
 * one too). Paper has no tooltip: the mark stood on the sheet like the mark of a footnote, and there
 * was no note anywhere in the print. Here the text is printed the way a book sets a note: small,
 * under a short rule, after its own mark. The shape every paper form has is written out in
 * forms/frame.js.
 *
 * WHERE A NOTE STANDS
 *   At the foot of what holds the mark's paragraph (a quotation, a note box, a list item), as long as
 *   no more than a few lines of plain text stand between; else right under the paragraph: a reader
 *   finds the note where the eye goes from its mark. A paragraph that leads into the block after it
 *   (a heading, words that end in a colon) has its notes under that block. Neither a table nor the
 *   line of a dropdown has a foot of its own: their notes stand under them. The notes of one foot
 *   stand together under one rule.
 *
 * THE MARKS
 *   A note carries the mark its author gave it. Two cases ask for another, and then the mark in the
 *   text and the one before the note change together: the same mark twice at one foot ([*] and then
 *   [**]), and a number while the links are printed as notes, for those are raised numbers too
 *   (furniture/links.js): it becomes one of the signs a book uses beside numbers.
 *
 * WHERE THE TEXT IS
 *   Plain words are on the mark itself, as its name for a screen reader. Words with markup (a word in
 *   italics, a link, a formula) are nowhere in the page: the tooltip draws them each time it opens.
 *   They are taken from React's own record of the mark, which leads to what the tooltip was given
 *   (forms/video.js reads the address of a player the same way), and drawn here: an element as that
 *   element, a component as what it was given to hold. A mark whose text cannot be had either way is
 *   left off the sheet, for it would promise a note that is not there, and the report says so
 *   (aside-left).
 *
 * HOW TO CHANGE IT
 *   Which marks: asideMark and noteMark in selectors.js. Where a note stands: footOf() and the
 *   constants under it. The signs: SIGNS. How a note looks: _components.scss (.pe-asides, .pe-aside,
 *   [data-pe-aside]).
 */

import { isOurs } from '../page.js';
import { make } from './frame.js';

/** How many characters may stand between a mark's paragraph and the foot of the box around it: about six lines of the sheet. */
const NEAR = 600;

/** A paragraph that leads into the block after it. */
const LEADS = /:\s*$/;

/** The signs a book gives its notes where numbers mean something else, in their order; then each of them twice. */
const SIGNS = ['*', '†', '‡', '§'];

/** The elements that are drawn in a space of names of their own: a formula's signs and its reading form. */
const SPACES = Object.freeze({ svg: 'http://www.w3.org/2000/svg', math: 'http://www.w3.org/1998/Math/MathML' });

/** What React was given to draw, drawn here, as a list of nodes: words, elements with their plain attributes, and of a component what it holds. */
function drawn(doc, content, space = null) {
	if (Array.isArray(content)) return content.flatMap((one) => drawn(doc, one, space));
	if (typeof content === 'string' || typeof content === 'number') return [doc.createTextNode(String(content))];
	const { type, props } = content || {};
	if (!props) return [];
	if (typeof type !== 'string') {
		if (props.children === undefined || props.children === null) drawn.lost += 1;
		return drawn(doc, props.children, space);
	}
	const own = SPACES[type] || space;
	const element = own ? doc.createElementNS(own, type) : doc.createElement(type);
	for (const [name, value] of Object.entries(props)) {
		if (name === 'style') Object.assign(element.style, value);
		else if (name !== 'children' && typeof value === 'string') element.setAttribute(name === 'className' ? 'class' : name, value);
	}
	for (const node of drawn(doc, props.children, own)) element.appendChild(node);
	return [element];
}

/** What the tooltip of a mark was given, by React's own record of the mark; it is private to React: whatever is not as expected gives null. */
function recordedAside(mark, ctx) {
	const name = Object.keys(mark).find((key) => ctx.sel.hooks.undrawn.reactRecords.some((start) => key.startsWith(start)));
	// (up through the components the mark was drawn by, no further than the element around it)
	for (let record = name && mark[name] ? mark[name].return : null; record && typeof record.type !== 'string'; record = record.return) {
		if (record.memoizedProps && record.memoizedProps.title) return record.memoizedProps.title;
	}
	return null;
}

/** The text a mark holds back, as nodes; none where it cannot be had. */
function asideOf(mark, ctx) {
	const words = mark.getAttribute('aria-label') || mark.getAttribute('title');
	const nodes = words ? [ctx.doc.createTextNode(words)] : drawn(ctx.doc, recordedAside(mark, ctx));
	return nodes.some((node) => /\S/.test(node.textContent)) ? nodes : [];
}

/** The marks of the page's own text that show something; not one of the engine's. */
function marksOf(ctx) {
	const { shared, html } = ctx.sel;
	return Array.from(ctx.text.querySelectorAll(`${shared.asideMark}, ${html.noteMark}`)).filter((mark) => /\S/.test(mark.textContent) && !isOurs(mark));
}

/** Where the notes of a mark stand: { parent, before }. */
function footOf(mark, ctx) {
	const { footless, paragraph, wordBox, blockWithin, flowing, headings } = ctx.sel.html;
	const whole = mark.closest(footless);
	let block = whole ? (whole.localName === 'summary' ? whole.parentElement : whole) : mark.closest(paragraph);
	const title = mark.closest(ctx.sel.docusaurus.admonitionHeading);
	if (title && title.nextElementSibling) return { parent: title.nextElementSibling, before: null };
	const holder = block ? null : mark.closest(wordBox);
	const hasPart = holder && Array.from(holder.children).some((child) => child.matches(ctx.sel.shared.dropDownTrigger));
	if (hasPart && holder.localName !== 'li') block = holder;
	if (!block || !ctx.text.contains(block)) {
		// Words that stand in their box without a paragraph (a list item in one line): in the box, before a list or a block in it.
		const parent = mark.closest(wordBox);
		const inIt = Array.from(parent.children);
		const at = inIt.findIndex((child) => child.contains(mark));
		return { parent, before: inIt.slice(at + 1).find((child) => child.matches(hasPart ? 'ul, ol' : blockWithin)) || null };
	}
	const next = block.nextElementSibling;
	if (next && !next.matches(`${headings}, hr`) && (block.matches(headings) || LEADS.test(block.textContent)) && next.textContent.length <= NEAR) block = next;
	const parent = block.parentElement;
	const rest = [];
	for (let next = block.nextElementSibling; next; next = next.nextElementSibling) if (!isOurs(next)) rest.push(next);
	const isNear = parent !== ctx.text && rest.every((one) => one.matches(flowing) && !one.querySelector(ctx.sel.ownList.matter)) && rest.reduce((sum, one) => sum + one.textContent.length, 0) <= NEAR;
	return { parent, before: isNear ? null : block.nextElementSibling, over: isNear ? [block, ...rest] : [] };
}

/** The marks a note may have, best first: its own, and then signs: its own sign again and again, or the signs of a book. */
function* marksFor(own, isTaken) {
	if (!isTaken) yield own;
	const sign = SIGNS.find((one) => own.includes(one));
	for (let times = 1; ; times += 1) {
		if (sign) yield own.replace(sign, sign.repeat(times));
		else for (const one of SIGNS) yield one.repeat(times);
	}
}

/** The one piece of text a mark is written as, or null. */
function wordsOf(mark) {
	let node = mark;
	while (node.nodeType === 1 && node.childNodes.length === 1) node = node.firstChild;
	return node.nodeType === 3 ? node : null;
}

export default {
	id: 'asides',
	order: 37,

	find: marksOf,

	apply(mark, ctx) {
		const { doc, ledger } = ctx;
		drawn.lost = 0;
		const aside = asideOf(mark, ctx);
		if (drawn.lost && aside.length) ctx.log.issue('aside-left', 'warn', { el: ctx.log.el(mark), lost: drawn.lost });
		if (!aside.length) {
			ledger.attr(mark, 'data-pe-hide', '');
			ctx.log.issue('aside-left', 'warn', { el: ctx.log.el(mark) });
			return;
		}
		const { parent, before, over = [] } = footOf(mark, ctx);
		for (const one of over) ledger.attr(one, 'data-pe-over-note', '');
		const last = before ? before.previousElementSibling : parent.children[parent.children.length - 1];
		const stands = before && before.matches('.pe-asides') ? before : last && last.matches('.pe-asides') ? last : null;
		const own = mark.textContent.trim();
		const words = wordsOf(mark);
		const taken = stands ? Array.from(stands.children, (note) => note.firstElementChild.textContent) : [];
		let sign = own;
		if (words) for (sign of marksFor(own, ctx.options.links === 'notes' && /^\d+$/.test(own))) if (!taken.includes(sign)) break;
		// (a sign that stands alone is drawn high in its line by the face itself: raised and made small once more it is a speck)
		const kind = SIGNS.includes(sign[0]) ? 'sign' : '';
		ledger.attr(mark, 'data-pe-aside', kind);
		if (sign !== own) ledger.text(words, sign);
		const again = make(doc, 'span', null, [sign]);
		again.setAttribute('data-pe-aside', kind);
		const note = make(doc, 'div', 'pe-aside', [again, ' ', ...aside]);
		if (stands) ledger.insert(note, stands);
		else ledger.insert(make(doc, 'div', 'pe-asides', [note]), parent, before);
		if (parent.localName === 'li' && parent.textContent.length <= NEAR) ledger.attr(parent, 'data-pe-noted', '');
	},

	facts(mark) {
		return { what: mark.hasAttribute('data-pe-aside') ? 'its note printed' : 'left out: its text is not in the page' };
	},
};
