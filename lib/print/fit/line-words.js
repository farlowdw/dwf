/**
 * fit/line-words.js: the words that the end of a line may not take apart, for fit/line-ends.js. A browser ends a line
 * at any space and after any hyphen: a dash between two words stood at the head of a line, `x-` closed one and `axis`
 * opened the next, and two hyphens written for one dash were torn from each other. No typesetter sets one of these.
 * __tests__/line-words.test.mjs.
 *
 * THE RULES (wordHolds(), a plain function over a line's text)
 *   A dash            stays with the word before it, across the space between them: no line begins with one. So does a
 *                     hyphen or a minus sign with a space on each side of it, and two or three hyphens written for a
 *                     dash, which are never torn from each other. After the dash the line may end.
 *   A compound        is divided at its hyphen where a word of WORD letters or more stands on each side of it, as is
 *                     good English (a well-|known word). It is not between digits, signs and single letters, nor
 *                     beside a part of two letters: x-axis, 3-4, 2nd-order, in-place, and a formula with a word.
 *   A sign            keeps the hyphen it begins with: -x, ->, --all.
 *   Longer words      than LONGEST letters stay as the browser divides them: addresses, names of files, codes. Only
 *                     their last letter is held, to a dash after them.
 *   In a heading the space before a dash is a no-break space already (frame.js > plainHeadingSpace).
 *
 * HOW A WORD IS HELD
 *   What is held is put into a span with the mark HELD, which the stylesheet does not wrap (css/print/_inline.scss): of
 *   a word that may be divided after one of its hyphens each part that has another place in it. The words stay the
 *   author's to the letter, and so does what is read out of the PDF. A browser ends a line after a hyphen that ends such a
 *   span, so where a formula or a word in italics follows the hyphen, it is moved into the span with it. A dash after a
 *   word in italics needs no such span: the word is held in its own element and the space with the dash after it, and no
 *   line ends between two things held.
 *   But one does after a box, whatever is held beside it, and many a formula ends in one: a power, a prime, an index, a
 *   fraction. With the formula held and `-form` held after it a line opened with that, as if with a minus sign, more often
 *   than where nothing was held (10 of 120 widths, for 4). So a formula stands in one span with the word that is joined to
 *   it, and with what touches it on its other side: (x^2-form), non-x^2-form. Where that word opens an element of several
 *   (x^2*-form of a kind*) the whole element goes into the span, and what comes after the word in it wraps again (WRAPS).
 *   A dash that touches a word in italics (`*some words*—and`) stands in one span with it in the same way, for a line may
 *   end before a dash; and so does the dash after a space after a formula, which WebKit parts from a box like any other.
 *   And one does where two elements or more end before the space and the dash (`**and *some words*** — more`): Chrome ends
 *   the line as if nothing were held, unless all of them but the outermost do not wrap. So these are held as well, and
 *   what stands before the word in them wraps again.
 *   The spans are the engine's own (page.js > MADE). In a heading and in a link they are not marked so: what reads the
 *   words of either leaves the engine's own out: the contents list, the bookmarks, and furniture/ownlist.js, which knows
 *   a page's own list of its sections by them (marked, an index of 14 cards was printed under the contents list that
 *   says the same, a sheet more). Nor are they where one holds an element of the page: what stands in a node of the
 *   engine's is no part of the page to the other pieces.
 *
 * WHERE IT IS NOT DONE
 *   In code and in formulas (line-ends.js); in what the engine made; in a list that is set as a title, which
 *   measure/keeps.js knows by what stands in it.
 *
 * HOW TO CHANGE IT
 *   Which words: the rules in wordHolds(), a line of the test's table for each. fit/line-ends.js says when this runs,
 *   and lets go what is wider than its line.
 */

import { MADE } from '../page.js';
import { isTitleList } from '../measure/keeps.js';

/** On what the end of a line does not part. */
export const HELD = 'data-pe-nobr';
/** The mark's value on what wraps all the same, though it stands in something held. */
export const WRAPS = 'wraps';

/** What stands in a line's text for a thing that is no word: a formula, a picture, a piece of code with signs in it. */
const SIGN = '\ufffc';

/** Hyphens and dashes: a line's text without one is not looked at. */
const DASHES = /[-\u2010\u2013\u2014\u2015\u2212]/;

/** Two or three hyphens in a row. */
const TYPED_DASH = /(^|[^-])(-{2,3})(?!-)/g;

/** A word of the text: what stands between two spaces, or a space and a dash. */
const WORDS = /[^\s\u200b\u2014\u2015]+/g;

/**
 * The dash after a word: one that touches it or stands after a space, or a hyphen between two spaces. (A no-break space
 * holds a dash by itself, but not the two hyphens of one to each other.)
 */
const DASH_NEXT = /\s*[\u2014\u2015]{2,}|[^\S\u00a0\u202f]*[\u2014\u2015]|[^\S\u00a0\u202f]+[-\u2010\u2013\u2212](?!\S)/y;

/** The last letter of a word, with the accents that stand on it. */
const LAST_LETTER = /[^\p{M}]\p{M}*$/u;

/** The dash of a hold, with the space before it. */
const DASH_FIRST = /^[\s\u2014\u2015]/;

/** What a line may end after, though a span that does not wrap ends in it: a space, a hyphen. */
const MAY_END = /(?:[^\S\u00a0\u202f]|[-\u2010\u2013])$/;

/** True for text with a place in it where a line may end: after a space or a hyphen, before a dash or after it. */
const HAS_PLACE = /[-\s\u2010\u2013-\u2015\u2212][^]|[^][\u2014\u2015]/;

/** What a compound may be divided after. */
const HYPHENS = /[-\u2010\u2013]/g;

/** The part of a compound that ends before a hyphen, and the one that begins after it: letters, digits, what stands in a word. */
const PART_BEFORE = /[\p{L}\p{M}\p{N}'\u2019._]*$/u;
const PART_AFTER = /^[\p{L}\p{M}\p{N}'\u2019._]*/u;

/** A part of fewer letters is no word a line may end or begin with. */
const WORD = 3;

/** Longer words are left to the browser. Of the 7,987 with a hyphen or a dash on the five sites, 64 are addresses. */
const LONGEST = 24;

/** The elements that stand in a line of text, by name. */
const IN_LINE = /^(?:a|abbr|b|bdi|cite|data|del|dfn|em|font|i|ins|label|mark|q|s|samp|small|span|strong|sub|sup|time|u|var)$/;
const LIKE_A_SIGN = /^(?:button|canvas|img|input|picture|select|svg|video)$/;
const CODE = /^(?:code|kbd)$/;
const LEFT_OUT = /^(?:audio|iframe|object|pre|script|style|template|textarea)$/;
const LISTS = /^(?:ol|ul)$/;

/** Code that reads as a word of the text it stands in. */
const NAME = /^[\p{L}\p{N}_.]+$/u;

/** A class of the engine's own. */
const OWN_CLASS = /(?:^|\s)pe-/;

/** True for a part of a compound that is a word. */
const isWord = (part) => (part.match(/\p{L}/gu) || []).length >= WORD;

/** A line's text with the hyphens that stand for a dash read as one: `--` between two words, not in `--all`. */
function withDashes(text) {
	return text.replace(TYPED_DASH, (all, before, run, at) => {
		const next = text[at + all.length];
		const isSign = !/\S/.test(before) && next !== undefined && /\S/.test(next);
		return isSign ? all : before + '\u2014'.repeat(run.length);
	});
}

/** The words of a line's text that its end may not take apart, as [{ from, to, places }]: `places` are those where it may after all. */
export function wordHolds(text) {
	const read = withDashes(text);
	const holds = [];
	for (const { 0: word, index: from } of read.matchAll(WORDS)) {
		const end = from + word.length;
		DASH_NEXT.lastIndex = end;
		const dash = DASH_NEXT.exec(read)?.[0] ?? '';
		if (word.length > LONGEST) {
			if (dash) holds.push({ from: from + LAST_LETTER.exec(word).index, to: end + dash.length, places: [] });
			continue;
		}
		const inside = Array.from(word.matchAll(HYPHENS), ({ index }) => index + 1).filter((at) => at < word.length);
		const isFree = (at) => isWord(PART_BEFORE.exec(word.slice(0, at - 1))[0]) && isWord(PART_AFTER.exec(word.slice(at))[0]);
		const free = inside.filter(isFree);
		if (dash || free.length < inside.length) holds.push({ from, to: end + dash.length, places: free.map((at) => from + at) });
	}
	// (`one - - two`: the first hyphen is the dash after a word, and a word before the second)
	const joined = [];
	for (const hold of holds) {
		const last = joined[joined.length - 1];
		if (last && hold.from < last.to) last.to = hold.to;
		else joined.push(hold);
	}
	return joined;
}

/** True for an element that stands in a line of text with the words round it. */
export const isInText = (element) => IN_LINE.test(element.localName);

/** True for a node the engine put in, by its own mark. */
const isMade = (element) => element.hasAttribute(MADE) || OWN_CLASS.test(element.getAttribute('class') || '');

/**
 * The lines of text inside `root`, each a paragraph's, an item's or a cell's words up to the next block or line break:
 * [{ text, parts }], a part being { from, to } in the text with the text node or the element (`element`: a formula, a
 * piece of code) that stands there. Only those with a hyphen or a dash. `enters(element)` says where not to look.
 */
export function linesIn(ctx, root, enters = () => true) {
	const { html, katex } = ctx.sel;
	const lines = [];
	let line = null;
	const add = (text, part) => {
		if (!line) lines.push((line = { text: '', parts: [] }));
		line.parts.push({ ...part, from: line.text.length, to: line.text.length + text.length });
		line.text += text;
	};
	const read = (node) => {
		if (node.nodeType === 3) {
			if (node.nodeValue) add(node.nodeValue, { node });
			return;
		}
		if (node.nodeType !== 1) return;
		const name = node.localName;
		if (CODE.test(name)) add(NAME.test(node.textContent) ? node.textContent : SIGN, { element: node });
		else if (name === 'span' && node.matches(katex.inline)) add(SIGN, { element: node });
		else if (LIKE_A_SIGN.test(name)) add(SIGN, {});
		else {
			const inLine = IN_LINE.test(name) && !(name === 'span' && node.matches(katex.display));
			if (!inLine) line = null;
			if (!LEFT_OUT.test(name) && !isMade(node) && enters(node) && !(LISTS.test(name) && isTitleList(ctx, node))) for (const child of node.childNodes) read(child);
			if (!inLine) line = null;
		}
	};
	read(root);
	return lines.filter(({ text }) => DASHES.test(text));
}

/** What stands on the page for a part of a line: its text node, its formula, its piece of code. (Null for a picture.) */
const nodeOf = (part) => part.node || part.element || null;

/**
 * The two nodes side by side in which these two parts of a line stand, { one, next, inner }; null where something is
 * between. `inner` is what of `one` ends before it does and is an element with the first part in it, if there is one.
 */
function neighbours(first, second) {
	let one = nodeOf(first);
	let next = nodeOf(second);
	if (!one || !next) return null;
	let inner = null;
	while (!one.parentNode.contains(next)) {
		inner = one === nodeOf(first) ? null : one;
		one = one.parentNode;
	}
	while (next.parentNode !== one.parentNode) next = next.parentNode;
	return one.nextSibling === next ? { one, next, inner } : null;
}

/**
 * How the text from `hold.from` to `hold.to` is held: { elements, pieces, joins }. `elements`: the formulas and pieces of
 * code in it that get the mark themselves. `pieces`: for each text node with something in it that a line may end at { node,
 * from, to, takes, joined }, places in its text; `takes` is the element after the node that goes into the span with it.
 * `joins`: what goes into one span once those are made (join()), { first, next, piece, before, element }: the two
 * neighbours, each { node, isWhole } (is all of it held?), the piece that the second is or has, and where the first one's
 * end is, a piece's span or a formula or code by itself; or { inner, before, element }, an element to hold at that end
 * alone. Null where it cannot be held: `Word <em>— and more</em>`.
 */
function piecesOf(ctx, { text, parts }, hold) {
	const inside = parts.filter((part) => part.from < hold.to && part.to > hold.from);
	const isFormula = (part) => Boolean(part && part.element) && part.element.matches(ctx.sel.katex.inline);
	/** True for text that touches what stands before it. */
	const isJoined = (part) => Boolean(part && part.node) && !/\s/.test(text[part.from]);
	const isWhole = (node) => !parts.some((part) => (part.from < hold.from || part.to > hold.to) && node.contains(nodeOf(part)));
	const elements = [];
	const pieces = [];
	const joins = [];
	let taken = null;
	for (const [i, part] of inside.entries()) {
		if (taken && taken.contains(nodeOf(part))) continue;
		if (part.element) elements.push(part.element);
		if (!part.node) continue;
		const last = inside[i - 1];
		const next = inside[i + 1];
		const from = Math.max(hold.from, part.from);
		const to = Math.min(hold.to, part.to);
		const held = text.slice(from, to);
		let takes = null;
		// (what stands before a formula goes with it where something is joined to it on its other side)
		if (next && (MAY_END.test(held) || (isFormula(next) && isJoined(inside[i + 2])))) {
			const beside = neighbours(part, next);
			if (beside && beside.one === part.node && beside.next.nodeType === 1 && isWhole(beside.next)) takes = beside.next;
			else if (MAY_END.test(held)) return null;
		}
		const beside = last ? neighbours(last, part) : null;
		const isDash = DASH_FIRST.test(held);
		// (Firefox lets a line run past its end where a long element that wraps again stands in a span: a dash after a space needs none there)
		const pair = beside && (isJoined(part) ? isFormula(last) || isDash : isDash && isFormula(last) && isWhole(beside.one)) ? beside : null;
		if (!pair && !takes && !HAS_PLACE.test(held) && !(next && DASH_FIRST.test(text[next.from]))) continue;
		const piece = { node: part.node, from: from - part.from, to: to - part.from, takes, joined: Boolean(pair) };
		if (pair || (isDash && beside && beside.inner)) {
			const isIn = last.node || (taken && taken.contains(last.element));
			const end = { before: isIn ? pieces[pieces.length - 1] : null, element: last.element };
			const [first, second] = [beside.one, beside.next].map((node) => ({ node, isWhole: isWhole(node) }));
			joins.push(pair ? { ...end, first, next: second, piece } : { ...end, inner: beside.inner });
		}
		pieces.push(piece);
		if (takes) taken = takes;
	}
	return { elements, pieces, joins };
}

/** Puts words of one text node into spans that hold them: `pieces` as piecesOf() gives them, in the order of the text. */
function wrap(ctx, node, pieces) {
	const { doc, ledger } = ctx;
	const text = node.nodeValue;
	const parent = node.parentNode;
	const next = node.nextSibling;
	const isRead = Boolean(parent.closest(`a, ${ctx.sel.html.headings}`));
	ledger.text(node, text.slice(0, pieces[0].from));
	pieces.forEach((piece, i) => {
		const { from, to, takes, joined } = piece;
		const span = doc.createElement('span');
		span.setAttribute(HELD, '');
		span.appendChild(doc.createTextNode(text.slice(from, to)));
		// (see HOW A WORD IS HELD: these are not marked as the engine's own)
		if (isRead || takes || joined) ledger.move(span, parent, next);
		else ledger.insert(span, parent, next);
		const rest = text.slice(to, pieces[i + 1] ? pieces[i + 1].from : text.length);
		if (rest) ledger.insert(doc.createTextNode(rest), parent, next);
		if (takes) ledger.move(takes, span);
		piece.span = span;
	});
}

/**
 * Holds one word of an element, its first or its last, to what stands beside the element: the element does not wrap, and
 * what stands on the word's other side (`side`: nextSibling or previousSibling) goes into a span that does.
 */
function holdEdge(ctx, element, word, side) {
	const { doc, ledger } = ctx;
	for (let at = word; at !== element; at = at.parentNode) {
		const rest = [];
		for (let node = at[side]; node; node = node[side]) rest.push(node);
		if (side === 'previousSibling') rest.reverse();
		if (rest.some((node) => node.nodeType !== 3 || node.nodeValue !== '')) {
			const wraps = doc.createElement('span');
			wraps.setAttribute(HELD, WRAPS);
			ledger.move(wraps, at.parentNode, rest[0]);
			for (const node of rest) ledger.move(node, wraps);
		}
		ledger.attr(at.parentNode, HELD, '');
	}
}

/** Puts two neighbours between which a line could end into one span (see HOW A WORD IS HELD), as piecesOf() has them. */
function join(ctx, { inner, first, next, piece, before, element }) {
	const { doc, ledger } = ctx;
	// (the end of the first may be in a span with what stands before it already, which goes along then)
	const end = before ? before.span : element;
	if (inner) {
		holdEdge(ctx, inner, end, 'previousSibling');
		return;
	}
	const isText = next.node.nodeType === 3;
	const box = isText ? piece.span.parentNode : next.node.parentNode;
	if (first.node.nodeType === 1 && !first.isWhole) holdEdge(ctx, first.node, end, 'previousSibling');
	if (!isText && !next.isWhole) holdEdge(ctx, next.node, piece.span, 'nextSibling');
	let one = first.node.nodeType === 1 ? first.node : end;
	while (one.parentNode !== box) one = one.parentNode;
	let { span } = piece;
	if (!isText) {
		span = doc.createElement('span');
		span.setAttribute(HELD, '');
		ledger.move(span, box, one);
		ledger.move(next.node, span);
	}
	ledger.move(one, span, span.firstChild);
}

/** Holds the words of these lines that their end may not take apart. Returns how many. */
export function holdWords(ctx, lines) {
	let held = 0;
	const words = new Map();
	const joins = [];
	for (const line of lines) {
		for (const { from, to, places } of wordHolds(line.text)) {
			const ends = [...places, to];
			const found = ends.map((end, i) => piecesOf(ctx, line, { from: ends[i - 1] ?? from, to: end })).filter(Boolean);
			if (found.length > 0) held += 1;
			// (a long piece has its parts already: its own mark says so)
			for (const element of found.flatMap(({ elements }) => elements)) if (!element.hasAttribute(HELD)) ctx.ledger.attr(element, HELD, '');
			for (const piece of found.flatMap(({ pieces }) => pieces)) {
				if (!words.has(piece.node)) words.set(piece.node, []);
				words.get(piece.node).push(piece);
			}
			joins.push(...found.flatMap((one) => one.joins));
		}
	}
	for (const [node, pieces] of words) wrap(ctx, node, pieces);
	for (const one of joins) join(ctx, one);
	return held;
}
