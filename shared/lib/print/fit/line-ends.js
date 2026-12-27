/**
 * fit/line-ends.js: what the end of a line may not take apart. A browser ends a line at any space and after any
 * hyphen, whatever that divides: a piece of code of three letters stood in two halves (`n *` closed one line, `n`
 * opened the next), a time stamp was parted inside its date, and each half of the tinted chip was cut square. A
 * typesetter divides none of these. Nor a short formula: KaTeX lets a line end after every sign of its top level, also
 * inside plain brackets, so `O((n +` closed a line and `1)!)` opened the next. Nor `x-axis`, nor a dash and the word
 * before it. So what reads as one piece is held as one, and what is too long for that is divided where a reader expects
 * it. __tests__/line-ends.test.mjs.
 *
 * THE RULES
 *   Code in the text   a piece of up to CODE_SHORT letters is never divided. A longer one is divided only at a space,
 *                      after a comma or after a closing bracket (codePlaces() says which), never inside a word, a
 *                      number, a date or an arrow; and each part of it is a whole chip, round at both ends.
 *   Formulas in it     one of up to MATHS_SHORT signs is never divided. A longer one is divided only after a relation or
 *                      an operator that stands outside all its brackets (mathsPlaces()).
 *   Words              no line begins with a dash that follows a space, and a compound is divided at its hyphen only
 *                      between two words of three letters or more (fit/line-words.js has those rules).
 *   Nothing sticks out for it: what is held and is wider than its line gives way (GIVING WAY).
 *
 * HOW A LINE IS HELD
 *   What is held gets the mark data-pe-nobr, and the stylesheet does not wrap it (css/print/_inline.scss). A long piece is
 *   held in parts (letPart()): each in a held span of its own, with a <wbr> between two of them, and the piece wraps:
 *       <code wraps><span held>call(one, </span><wbr><span held>two, </span><wbr><span held>three)</span></code>
 *   (A <wbr> in text that does not wrap is a place in Chrome alone: in Firefox and in WebKit a long piece that had them so
 *   went to the next line whole, and the line before it ended three quarters empty.)
 *   What ends right before a dash must not wrap (line-words.js, HOW A WORD IS HELD), nor what ends in the last box of a
 *   formula, for the comma after that. So of a formula, and of code with a dash after it, the last part stands in the piece
 *   itself, which is held, and all before it in one span that wraps:
 *       <code held><span wraps><span held>call(one, </span><wbr><span held>two,</span> </span>three)</code>
 *   (In code the space is the place then, and no <wbr>: Firefox lets the text after one run past the line's end where the
 *   span ends between the two.)
 *   None of it adds a character to what is read out of the PDF, or copied from it. (A word joiner, U+2060, does: the PDF's
 *   text has it as a character, with a space after it.)
 *   data-pe-chips is on a piece of code that is divided as the page is set: its padding and its round corners are said
 *   again on every line (box-decoration-break). Only there, because a browser that says them again sets the paragraph
 *   without looking at its last lines (Chrome: `text-wrap: pretty` and `balance` are off beside it), and a paragraph
 *   ended in one short word where it did not before.
 *
 * GIVING WAY
 *   What is held is as wide as it is, whatever the line has. So once the page is as wide as it will print, everything
 *   held is looked at (letFit), and what is wider than its line gives way a step at a time: a short piece that has
 *   places to be divided at gets them, and its parts are held; what is still too wide, a part or a word, is let go, and
 *   the browser divides it as it did before.
 *   In a table the browser sets, a held piece holds its column open instead, and the table may grow past the sheet: what
 *   is held in one that does gives way, the long pieces first. No table's type is made smaller for a line's end.
 *
 * THE TWO PIECES
 *   lineEnds   (the default export; id 'lineends', in FIT, order 35) holds what stands outside the tables, before
 *              fit/maths.js reads where the formulas stand. The contents list copies the headings with the marks.
 *   lineFits   (id 'linefits', in FURNITURE, order 33.5) holds what stands in the tables, sees that everything fits, the
 *              contents list with it, and marks the divided chips. The tables come this late because their type is chosen
 *              by how narrow they can be set (fit/tables.js) and their columns by where a line may end (fit/columns.js
 *              reckons with every space): held before that, a table lost the widths chosen for it and grew by half its
 *              height. After them nothing asks for a width; the first piece that reads heights is measure/rows.js.
 *              A long piece in a table is held only where it is divided: while it stands on one line there is nothing to
 *              hold. A reference has hundreds, each alone in its cell. With places in them all (1,500, for the 18 that are
 *              divided) every layout of the count took a seventh longer on /docs/references/postgresql.
 *
 * TYPE SIZE AND DENSITY  The lengths are in letters and signs: a piece of code of CODE_SHORT letters, and a formula of
 *   MATHS_SHORT signs, is a quarter of a line of running text at the medium size, 22% of one at the small and 29% at the
 *   large. Density does not change a line's width.
 *
 * HOW TO CHANGE IT
 *   What is short: CODE_SHORT, MATHS_SHORT. Where a long piece may be divided: codePlaces(), mathsPlaces(). How it
 *   looks: _inline.scss. What was held and what gave way is logged as the steps `fit:lineends` and `fit:linefits`. A site
 *   switches this off with `forms: { lineends: false, linefits: false }`: every line then ends where the browser ends it.
 */

import { isOurs } from '../page.js';
import { HELD, WRAPS, holdWords, isInText, linesIn } from './line-words.js';

/** On what the end of a line does not part; its value on a long piece that holds the last of its parts itself; and on a piece of code that is divided. */
export { HELD };
export const PARTS = 'parts';
export const CHIPS = 'data-pe-chips';

/**
 * A piece of code of up to this many letters is never divided. Of the 13,896 on the five sites nine in ten are no
 * longer. Moved to the next line whole, one leaves at most a quarter of a line of running text empty.
 */
const CODE_SHORT = 24;

/**
 * A formula of up to this many signs (as drawn, spaces not counted) is never divided. Of the 9,484 on the five sites that
 * KaTeX lets a line's end divide 97 in 100 are no longer; one of 20 signs is about 11em of its type wide. Of the 242
 * longer ones 11 have no place outside their brackets, and none of those is wider than half a line.
 */
const MATHS_SHORT = 20;

/** A long piece is not divided this near to one of its ends, in letters or signs: two or three alone read as a piece of their own. */
const LEAST_PART = 4;

/**
 * Code that no line's end can divide, so it needs no mark: one sign, or a name (letters, digits, underscores, dots), with a
 * backslash before it or a pair of brackets after it. (A thousand of the pieces on /docs/references/katex are such.) Not
 * with a dot or a backslash right before the bracket: a browser ends a line between the two.
 */
const UNBROKEN = /^(?:.|\\?[\p{Ll}\p{Lu}\p{N}_.]*|(?:\\?[\p{Ll}\p{Lu}\p{N}_.]*[\p{Ll}\p{Lu}\p{N}_])?[({][\p{Ll}\p{Lu}\p{N}_.]*[)}])$/u;

/** Signs with a space on each side (an arrow, a comparison, an operator): they stay with what is before them, as in a formula. */
const SIGNS_NEXT = /^[^\p{L}\p{N}\s([{"'`#$@]+(?:\s|$)/u;
/** An opening bracket, a prompt or the sign of a comment, with a space on each side: it stays with what is after it. */
const OPENER_LAST = /(?:^|\s)[([{#$]+\s+$/;
/** A date and the time after it are one thing, though a space stands between them. */
const DATE_LAST = /\d[-/]\d{1,2}\s+$/;
const TIME_NEXT = /^\d{1,2}:\d/;
/** What may open a line after a closing bracket: a word, a number, the dot of a call. */
const AFTER_BRACKET = /^(?:[\p{L}\p{N}]|\.\p{L})/u;

/** The brackets of a formula, by their sign: \big sets them as plain signs. */
const OPENS = /^[([{\u27e8\u2308\u230a]$/;
const CLOSES = /^[)\]}\u27e9\u2309\u230b]$/;
/** A bar opens and closes with the same sign, and KaTeX sets it as a plain one: |x|, ||x||. */
const BARS = /^[|\u2016\u2223\u2225]/;
/** KaTeX counts these two among the closing brackets. */
const NO_BRACKET = /^[!?]$/;
/** The signs of a part of a formula one by one, bars in a row together. */
const SIGNS = /[|\u2016\u2223\u2225]+|[^|\u2016\u2223\u2225]/gu;

/** In a table that is too wide what is longer than this many letters gives way first; then everything does. */
const EASED_FIRST = 12;

/** Px: rounding in the widths of lines and boxes; and in a table's. */
const SLACK = 0.5;
const TABLE_SLACK = 1;

/** How an element that stands in a line is displayed: the line's own box is further out. */
const IN_LINE = /^(inline|contents)$/;

/** Node.TEXT_NODE's filter for a tree walker (NodeFilter.SHOW_TEXT). */
const SHOW_TEXT = 4;

/** The space a text ends in that a browser ends a line at. */
const LAST_SPACE = /[ \t\n\r\f]*$/;

/** A dash after a piece: one that touches it, or stands after a space (line-words.js has the rule). */
const DASH_AFTER = /^(?:\s*(?:[\u2014\u2015]|--)|\s+[-\u2010\u2013\u2212](?!\S))/;

/** True where a line may end in a long piece of code, before the letter at `at`. */
function mayPart(text, at) {
	const last = text[at - 1];
	if (/\s/.test(text[at])) return false;
	if (/\s/.test(last)) {
		const before = text.slice(0, at);
		const after = text.slice(at);
		return !SIGNS_NEXT.test(after) && !OPENER_LAST.test(before) && !(DATE_LAST.test(before) && TIME_NEXT.test(after));
	}
	// (a comma between two digits is a number's own)
	if (last === ',') return !(/\d/.test(text[at - 2]) && /\d/.test(text[at]));
	return /[)\]}]/.test(last) && AFTER_BRACKET.test(text.slice(at, at + 2));
}

/** The places where a long piece of code may be divided, as places in its text: a plain function. */
export function codePlaces(text) {
	const places = [];
	for (let at = LEAST_PART; at <= text.length - LEAST_PART; at += 1) if (mayPart(text, at)) places.push(at);
	return places;
}

/**
 * The boxes a formula in the text is drawn in, between which a line may end. None for one of a single box, nor for one
 * with a line end of its own.
 */
function basesOf(ctx, formula) {
	const { katex } = ctx.sel;
	const drawn = formula.querySelector(katex.html);
	// (two formulas in three are a single box, and a page has thousands)
	if (!drawn || drawn.childElementCount < 2) return [];
	const parts = Array.from(drawn.children);
	return parts.some((part) => part.matches(katex.newline)) ? [] : parts.filter((part) => part.matches(katex.base));
}

/** The signs an element of a formula draws, without the spaces (KaTeX's stacks end in a zero-width one). */
const signsIn = (element) => element.textContent.replace(/[\s\u200b]/g, '');

/**
 * The signs of one part of a formula, one by one. KaTeX sets signs of one kind that follow each other as one part (`((`,
 * `)!)`, `|2|`); a bracket with a power on it is one part too, its own signs first in it. None of a part that is built
 * of others: a fraction, a root, what stands between \left and \right.
 */
function signsOf(ctx, part) {
	const { katex } = ctx.sel;
	const own = part.querySelector(`:scope > ${katex.powers}`) ? part.firstElementChild : part;
	const signs = signsIn(own);
	if (own.children.length > 0 && signs.length > 1) return [];
	return part.matches(`${katex.opening}, ${katex.closing}`) ? Array.from(signs) : signs.match(SIGNS) || [];
}

/**
 * The boxes of a long formula after which a line may end: those that end in a relation or an operator which stands in no
 * pair of brackets or bars. KaTeX ends a box after every relation and operator of the formula's top level, and what
 * stands in plain brackets is on that level too (what stands between \left and \right is not).
 */
function mathsPlaces(ctx, bases) {
	const { katex } = ctx.sel;
	const parts = bases.flatMap((base) => Array.from(base.children, (part) => ({ part, base })).filter(({ part }) => !part.matches(katex.room)));
	const open = [];
	const pairs = [];
	const close = (at) => pairs.push([open.pop().at, at]);
	parts.forEach(({ part }, at) => {
		const opens = part.matches(katex.opening);
		const closes = part.matches(katex.closing);
		for (const sign of signsOf(ctx, part)) {
			if (opens || OPENS.test(sign)) open.push({ at, bars: 0 });
			else if ((closes && !NO_BRACKET.test(sign)) || CLOSES.test(sign)) {
				// (a bar still open in the brackets was a single one: {x | x > 0})
				while (open.length > 0 && open[open.length - 1].bars > 0) open.pop();
				if (open.length > 0) close(at);
			} else if (BARS.test(sign) && !part.matches(katex.relation)) {
				// (the two in the middle of |x||y| close one pair and open the next)
				const bars = open.length > 0 ? open[open.length - 1].bars : 0;
				if (bars > 0 && bars <= sign.length) close(at);
				if (bars !== sign.length) open.push({ at, bars: bars < sign.length ? sign.length - bars : sign.length });
			}
		}
	});
	const lastOf = new Map(parts.map(({ base }, at) => [base, at]));
	const all = bases.reduce((sum, base) => sum + signsIn(base).length, 0);
	const places = [];
	let signs = 0;
	for (const base of bases) {
		signs += signsIn(base).length;
		const at = lastOf.get(base);
		const ends = at !== undefined && parts[at].part.matches(`${katex.relation}, ${katex.operator}`) && !pairs.some(([from, to]) => from < at && at < to);
		if (ends && signs >= LEAST_PART && all - signs >= LEAST_PART) places.push(base);
	}
	return places;
}

/** The text nodes inside an element. */
function textsIn(ctx, element) {
	const walker = ctx.doc.createTreeWalker(element, SHOW_TEXT);
	const texts = [];
	for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node);
	return texts;
}

/** Cuts a text node in two at a place in it. Returns the second. */
function cutText({ doc, ledger }, node, at) {
	const rest = doc.createTextNode(node.nodeValue.slice(at));
	ledger.text(node, node.nodeValue.slice(0, at));
	ledger.insert(rest, node.parentNode, node.nextSibling);
	return rest;
}

/** Puts a <wbr> into an element at each of these places of its text. */
function putBreaks(ctx, element, places) {
	let start = 0;
	for (const node of textsIn(ctx, element)) {
		const from = start;
		start += node.nodeValue.length;
		// (from the last to the first: what is cut off stands after the node)
		for (const place of places.filter((one) => one > from && one <= start).reverse()) {
			const rest = cutText(ctx, node, place - from);
			// (not marked as the engine's own: the contents list copies all of a heading but that)
			ctx.ledger.move(ctx.doc.createElement('wbr'), rest.parentNode, rest);
		}
	}
}

/** True for a formula. */
const isFormula = (ctx, element) => element.matches(ctx.sel.katex.inline);

/** The pieces of code and the formulas inside an element that a line's end can divide: no listing, no displayed formula. */
function piecesIn(ctx, root) {
	const { katex } = ctx.sel;
	return Array.from(root.querySelectorAll(`code, kbd, ${katex.inline}`)).filter((piece) => {
		if (isFormula(ctx, piece)) return basesOf(ctx, piece).length > 1 && !piece.closest(`${katex.display}, svg`);
		return !piece.closest('pre') && !UNBROKEN.test(piece.textContent);
	});
}

/** Those of the page's own text, not of what the engine made: asked once of each box, as thousands stand in hundreds. */
function ownIn(ctx, root) {
	const ours = new Map();
	return piecesIn(ctx, root).filter(({ parentElement: box }) => {
		if (!ours.has(box)) ours.set(box, isOurs(box));
		return !ours.get(box);
	});
}

/** True for a piece of code. */
const isCode = (element) => element.matches('code, kbd');

/** What a piece's letters or signs stand in. */
const boxOf = (ctx, piece) => (isFormula(ctx, piece) ? piece.querySelector(ctx.sel.katex.html) : piece);

/**
 * How long a piece is: a formula in signs, code and words in letters, with the signs of the formulas among them. Of a
 * piece in parts the last one is measured, the others by the spans they stand in.
 */
function lengthOf(ctx, element) {
	const { katex } = ctx.sel;
	const box = boxOf(ctx, element);
	const front = element.getAttribute(HELD) === PARTS ? box.querySelector(`:scope > [${HELD}='${WRAPS}']`) : null;
	if (box !== element) return signsIn(box).length - (front ? signsIn(front).length : 0);
	const formulas = isCode(element) ? [] : Array.from(element.querySelectorAll(katex.inline));
	const letters = element.textContent.length - (front ? front.textContent.length : 0);
	return formulas.reduce((sum, formula) => sum + lengthOf(ctx, formula) - formula.textContent.length, letters);
}

/** The text that touches an element in its line, after it or before it; null where a box, a line's end or a piece stands there. */
function textBeside(ctx, element, isAfter) {
	const [side, end] = isAfter ? ['nextSibling', 0] : ['previousSibling', -1];
	const piece = element.closest(`code, kbd, ${ctx.sel.katex.inline}`);
	// (not a text that was emptied, nor the copy of a formula that is not drawn)
	const isDrawn = (node) => (node.nodeType === 3 ? node.nodeValue !== '' : node.nodeType === 1 && !node.matches(ctx.sel.katex.mathml));
	const nextTo = (node) => {
		let next = node[side];
		while (next && !isDrawn(next)) next = next[side];
		return next;
	};
	let at = element;
	while (!nextTo(at)) {
		at = at.parentElement;
		if (!at || !(isInText(at) || (piece && piece.contains(at)))) return null;
	}
	at = nextTo(at);
	while (at && at.nodeType === 1 && isInText(at) && !isCode(at) && !isFormula(ctx, at)) at = Array.from(at.childNodes).filter(isDrawn).at(end);
	return at && at.nodeType === 3 ? at : null;
}

/**
 * Cuts a piece of code where it may be divided. Returns its parts, [{ nodes, end }]: what stands in each, and the <wbr> it
 * ends at (null for the last). A place inside an element of the code's own stays one for Chrome alone, a <wbr> in text that
 * does not wrap: one long piece in sixty has any.
 */
function cutCode(ctx, code) {
	const places = codePlaces(code.textContent);
	const parts = [{ nodes: [], end: null }];
	const close = (end) => {
		parts[parts.length - 1].end = end;
		parts.push({ nodes: [], end: null });
	};
	let start = 0;
	for (const node of Array.from(code.childNodes)) {
		const from = start;
		// (a comment has a text too, which is none of the code's)
		const isRead = node.nodeType === 1 || node.nodeType === 3;
		if (isRead) start += node.textContent.length;
		const own = places.filter((place) => place > from && place <= start);
		// (fit/columns.js puts places of its own into a name that is wider than its column)
		if (node.localName === 'wbr') close(node);
		else if (node.nodeType !== 3) {
			parts[parts.length - 1].nodes.push(node);
			putBreaks(ctx, node, own.filter((place) => place < start).map((place) => place - from));
			if (own.includes(start)) close(ctx.doc.createElement('wbr'));
		} else {
			let rest = node;
			own.forEach((place, i) => {
				parts[parts.length - 1].nodes.push(rest);
				rest = place < start ? cutText(ctx, rest, place - (own[i - 1] ?? from)) : null;
				close(ctx.doc.createElement('wbr'));
			});
			if (rest) parts[parts.length - 1].nodes.push(rest);
		}
	}
	return parts;
}

/** The same of a formula, whose parts are made of boxes. */
function cutFormula(ctx, formula) {
	const places = mathsPlaces(ctx, basesOf(ctx, formula));
	const parts = [{ nodes: [], end: null }];
	for (const node of Array.from(boxOf(ctx, formula).childNodes)) {
		const part = parts[parts.length - 1];
		part.nodes.push(node);
		if (!places.includes(node)) continue;
		part.end = ctx.doc.createElement('wbr');
		parts.push({ nodes: [], end: null });
	}
	return parts;
}

/** Has a part of code end at the space it ends in, for a dash after the piece (see HOW A LINE IS HELD). Returns whether it does. */
function endsAtSpace(ctx, piece, part) {
	const beside = textBeside(ctx, piece, true);
	const text = part.nodes[part.nodes.length - 1];
	const space = text && text.nodeType === 3 ? LAST_SPACE.exec(text.nodeValue)[0].length : 0;
	if (space === 0 || !beside || !DASH_AFTER.test(beside.nodeValue)) return false;
	part.end = cutText(ctx, text, text.nodeValue.length - space);
	return true;
}

/**
 * Lets a line end in a piece where a reader expects it, and holds its parts (see HOW A LINE IS HELD). Returns what is held
 * of it then: the spans of the parts, and the piece for the one that it holds itself. null where there is no such place.
 */
function letPart(ctx, piece) {
	const { doc, ledger } = ctx;
	const isMaths = isFormula(ctx, piece);
	const parts = isMaths ? cutFormula(ctx, piece) : cutCode(ctx, piece);
	const isAlone = parts.length === 1;
	if (isAlone && !piece.querySelector('wbr')) return null;
	const holdsLast = isAlone || isMaths || endsAtSpace(ctx, piece, parts[parts.length - 2]);
	ledger.attr(piece, HELD, holdsLast ? PARTS : WRAPS);
	if (holdsLast) parts.pop();
	const put = (mark, parent, next = null) => {
		const span = doc.createElement('span');
		span.setAttribute(HELD, mark);
		ledger.move(span, parent, next);
		return span;
	};
	let box = boxOf(ctx, piece);
	if (holdsLast && !isAlone) box = put(WRAPS, box, box.childNodes[0]);
	const held = holdsLast ? [piece] : [];
	// (one after the other to the end of the box: they stand there in their order again)
	for (const { nodes, end } of parts) {
		// (one box of a formula holds by itself)
		const isOne = isMaths && nodes.length === 1;
		const part = nodes.length === 0 || isOne ? box : put('', box);
		if (part !== box) held.push(part);
		for (const node of nodes) ledger.move(node, part);
		if (end) ledger.move(end, box);
	}
	return held;
}

/** True for a piece that is too long to be held whole. */
const isLong = (ctx, piece) => lengthOf(ctx, piece) > (isFormula(ctx, piece) ? MATHS_SHORT : CODE_SHORT);

/** Holds pieces of code and formulas: each whole when it is short, else its parts. Returns what is held. */
function hold(ctx, pieces) {
	return pieces.flatMap((piece) => {
		const parts = isLong(ctx, piece) ? letPart(ctx, piece) : null;
		if (!parts) ctx.ledger.attr(piece, HELD, '');
		return parts || [piece];
	});
}

/**
 * One step of giving way (see the header): the places a short piece has, then the browser's own. A span of ours keeps the
 * mark. Returns what is held of it still.
 */
function giveWay(ctx, element) {
	const isPiece = isCode(element) || isFormula(ctx, element);
	const parts = isPiece && element.getAttribute(HELD) !== PARTS ? letPart(ctx, element) : null;
	if (!parts) ctx.ledger.attr(element, HELD, isPiece ? null : WRAPS);
	return parts || [];
}

/** The outermost table an element stands in, or null. */
function tableOf(element) {
	let table = null;
	for (let next = element.closest('table'); next; next = next.parentElement.closest('table')) table = next;
	return table;
}

/** True for a table that is wider than what it stands in. */
function isTooWide(ctx, table) {
	const box = table.parentElement;
	const style = ctx.win.getComputedStyle(box);
	const room = box.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
	return table.getBoundingClientRect().width > room + TABLE_SLACK;
}

/** How far to the right the lines go that an element stands in, in px of the window: the content of the box they are in. */
function edgeOf(ctx, element, edges) {
	const passed = [];
	let box = element.parentElement;
	while (box.parentElement && !edges.has(box) && IN_LINE.test(ctx.win.getComputedStyle(box).display)) {
		passed.push(box);
		box = box.parentElement;
	}
	if (!edges.has(box)) {
		const style = ctx.win.getComputedStyle(box);
		edges.set(box, box.getBoundingClientRect().right - (parseFloat(style.paddingRight) || 0) - (parseFloat(style.borderRightWidth) || 0));
	}
	for (const one of passed) edges.set(one, edges.get(box));
	return edges.get(box);
}

/** True for a piece that goes past the right edge of its lines. */
function sticksOut(ctx, element, edges) {
	return Array.from(element.getClientRects()).some((box) => box.right > edgeOf(ctx, element, edges) + SLACK);
}

/** What of these gives way first: what holds none of the others. (A word joined to a formula may stay so, once the formula has its places.) */
function innermost(giving) {
	const around = new Set();
	for (const element of giving) {
		for (let up = element.parentElement.closest(`[${HELD}]`); up; up = up.parentElement.closest(`[${HELD}]`)) around.add(up);
	}
	return new Set(giving.filter((element) => !around.has(element)));
}

/**
 * Sees that everything held fits (see GIVING WAY), and holds the long pieces of the tables that are divided (see THE TWO
 * PIECES). Returns how many times something gave way. In each round everything is read before the first of it is changed;
 * after the first only what was changed is read again, with what stands in a table too wide and the long pieces still
 * free, for the lines around it have moved.
 */
function letFit(ctx, held, long) {
	let gave = 0;
	let open = held;
	let free = long;
	// (-1: a formula of rules alone has no signs, and gives way too)
	for (let least = EASED_FIRST; open.length > 0 || free.length > 0; least = -1) {
		const edges = new Map();
		const wide = new Map();
		const read = open.map((element) => {
			const table = tableOf(element);
			if (table && !wide.has(table)) wide.set(table, isTooWide(ctx, table));
			const inWide = Boolean(table) && wide.get(table);
			return { element, inWide, gives: inWide ? lengthOf(ctx, element) > least : sticksOut(ctx, element, edges) };
		});
		const divided = free.filter((piece) => piece.getClientRects().length > 1);
		const giving = innermost(read.filter(({ gives }) => gives).map(({ element }) => element));
		const waiting = read.filter(({ element, inWide, gives }) => (gives ? !giving.has(element) : inWide)).map(({ element }) => element);
		gave += giving.size;
		open = [...waiting, ...Array.from(giving).flatMap((element) => giveWay(ctx, element)), ...hold(ctx, divided)];
		const goesOn = open.length > 0 || giving.size > 0;
		free = goesOn ? free.filter((piece) => !divided.includes(piece)) : [];
	}
	return gave;
}

/** True for a piece a part of which was let go: a span in it that wraps and has no other in it. */
const hasLoosePart = (piece) => Array.from(piece.querySelectorAll(`[${HELD}='${WRAPS}']`)).some((span) => !span.querySelector(`[${HELD}]`));

/**
 * Marks the pieces of code that are divided, for a whole chip on every line. Returns how many. Not one that was let go, or
 * a part of it: a word too long for its line is cut anywhere, where the browser leaves no room for the space at a chip's
 * end (it went 3px past the column); cut square it also says that it goes on. (In a heading code has no tint, so there is
 * no chip.)
 */
function markChips(ctx) {
	const divided = Array.from(ctx.root.querySelectorAll(`code[${HELD}], kbd[${HELD}]`))
		.filter((code) => code.getClientRects().length > 1 && !code.closest(ctx.sel.html.headings) && !hasLoosePart(code));
	for (const code of divided) ctx.ledger.attr(code, CHIPS, '');
	return divided.length;
}

export default {
	id: 'lineends',
	order: 35,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const pieces = ownIn(ctx, ctx.root).filter((piece) => !piece.closest('table'));
		hold(ctx, pieces);
		const words = holdWords(ctx, linesIn(ctx, ctx.root, (element) => element.localName !== 'table'));
		ctx.log.step('fit:lineends', ctx.win.performance.now() - started, { held: pieces.length, words });
	},
};

/** See THE TWO PIECES. */
export const lineFits = {
	id: 'linefits',
	order: 33.5,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const tables = Array.from(ctx.root.querySelectorAll('table')).filter((table) => tableOf(table) === table && !isOurs(table));
		const pieces = tables.flatMap((table) => ownIn(ctx, table));
		const long = new Set(pieces.filter((piece) => isLong(ctx, piece)));
		hold(ctx, pieces.filter((piece) => !long.has(piece)));
		holdWords(ctx, tables.flatMap((table) => linesIn(ctx, table)));
		// (a dash after a long piece holds it already)
		hold(ctx, Array.from(long).filter((piece) => piece.hasAttribute(HELD)));
		const held = Array.from(ctx.root.querySelectorAll(`[${HELD}]:not([${HELD}='${WRAPS}'])`));
		const gave = letFit(ctx, held, Array.from(long).filter((piece) => !piece.hasAttribute(HELD)));
		const divided = markChips(ctx);
		ctx.log.step('fit:linefits', ctx.win.performance.now() - started, { held: held.length, gave, divided });
	},
};
