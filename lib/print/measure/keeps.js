/**
 * measure/keeps.js: text that stays together on a sheet, and text that is free to part. The marks the
 * stylesheet's break rules read for running text: a paragraph that holds only a picture is a figure, and so is
 * a box that holds only a picture and its caption; a short
 * bold label and a run-in title lead the block under them; a short piece of text is never split; a paragraph
 * that announces what prints after it stays with it, and any other paragraph may end its sheet; one line alone
 * under a heading stays with what follows it. Every mark goes through ctx.ledger.
 * __tests__/breaks.test.mjs (the marks that need no layout), __tests__/keeps.test.mjs (those that do).
 *
 * THE CONTRACT
 *   keepWith    a piece for the registry (id 'together', in FORMS, order 35), run inside enter before the
 *               forms that put things into paragraphs: a paragraph holding only a picture is a figure
 *               (data-pe-figure), and so is a box that holds only pictures and their caption, a figcaption of
 *               its own, where the box is no figure by its name (isCaptioned); a paragraph that is only a
 *               short bold label, or only a title set in bold and italics, leads the block under it
 *               (data-pe-lead)
 *   readSolid(ctx, across, sheet)   what the running text needs marked, told by its lines and by what
 *               stands next to it: read only. `across`: the column's width in px; `sheet`: a sheet's text
 *               height as a share of it. What it returns is for writeSolid() alone
 *   writeSolid(ctx, found)          marks it, and logs how many of each and why
 *   The last two are called by measure/boxes.js > keepWhole, which runs once the page is set as it will
 *   print and reads every height before the first mark is written (a mark asks the browser for the
 *   page's styles again: read, then write, once for all of them). Their marks are data-pe-solid (never
 *   split) and those of TEXT_MARKS, which only this file sets:
 *     data-pe-next     stays on the sheet with what prints after it (a paragraph, a list, a quotation, a formula)
 *     data-pe-empty    draws nothing between two blocks (an empty anchor, a margin note's place, a line
 *                      break): it stays with the block after it, so that a keep reaches across it. And the line
 *                      break right after a picture that is made a block (data-pe-opens): no line break is printed.
 *                      `gone` where the block after it opens a new sheet by a rule (each section on a new sheet):
 *                      it has no box there, or it could stand on a sheet of its own (readEmpty)
 *     data-pe-opens    a picture on a line of its own in a paragraph that may part: a block of its own, the
 *                      words under it free; `held` where words stand over it: it stays with them
 *     data-pe-stands   where such a block stands, as its paragraph had it on its line: `middle`, or `right` or
 *                      `left` at the far side of the column; `narrow`: a frame, as wide as its picture
 *     data-pe-lines    so many lines stay together at a sheet's foot: of a paragraph with two or three lines of
 *                      words over its first picture those and the picture, the last of them; of an item with
 *                      three lines of words of its own beside its blocks those three (four with four)
 *     data-pe-held     a block that stays on the sheet with the words over it in the same item: they have no
 *                      paragraph of their own that could carry a mark
 *     data-pe-room     an item too long to be whole that opens with two or three lines of such words over a block:
 *                      where it begins it asks for the room of the words and of the block's head (--pe-room, in px)
 *     data-pe-abreast      a list laid out as a row: its items are not tied to one another
 *     data-pe-loose    a list nested in an item that is not held to its item's words: held, it tore their last line off
 *     data-pe-pile     a box that holds nothing but pictures set one under the other: a sheet may end
 *                      between any two of them (readPiles)
 *     data-pe-free     an item that is not tied to the item after it, though the stylesheet ties a list's
 *                      first two items and its last two: `first` where the list's first item is long enough
 *                      to end a sheet by itself, or stands under the words that ask for its room (data-pe-room);
 *                      `last` where its last one is long enough to open one
 *
 * HOW THE BROWSER KEEPS (measured in the pinned Chrome; the rules here lean on it)
 *   A paragraph held to the block after it (break-after: avoid) moves over whole, or leaves its first lines
 *   and takes its last two along, as orphans and widows ask. But as the first thing in its box (a list item,
 *   a quotation) one of two or three lines has its last line torn off, even where a break before the box
 *   was free: it must be whole (data-pe-solid). From four lines on it parts 2 + 2 there too.
 *   Where the sheet's edge falls inside three lines they are torn 2 + 1 wherever they stand, a break before them or
 *   not. With three lines asked for (orphans: 3) they go over together, and need not be whole (readThreeLines).
 *   And a box in one piece takes along the box it opens. As the first thing in an item, and of no net height (what follows
 *   it is pulled up over it), it holds the item's first lines to what stands under them, on every line of a sheet they may
 *   begin on, and in a list that goes on from the sheet before (readRooms).
 *   A keep does not reach across an element that draws nothing: an empty anchor between a heading and its text
 *   takes the heading's keep, and the text goes over alone.
 *   A keep on the last thing in a box counts for the box: the last line of a wrapper is held to what follows the
 *   wrapper (drawnAfter looks past such a box's end). On an item of a flex row it counts for the whole row, and
 *   on the last row of a box for the box.
 *   A keep at the end of a box that goes on from the sheet before is not kept. The browser takes the last lines of
 *   a box along with what follows it only where the box began on the sheet at hand; in a box continued from the one
 *   before it forgets every break it had free. (Columns of ten lines, a list of 19 items of a line held to a paragraph of
 *   four: the paragraph is torn 1 + 3 after the ninth item of the second column; with no line of it fitting, it goes
 *   over without the list. The same list begun in that column gives up its last item.) No mark here can say it: what
 *   helps is room asked for inside the box, by its last item, as a heading is given it once the sheets are known
 *   (--pe-need, measure/breaks.js).
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:734-744     a picture-only paragraph and a short lead line (data-pe-figure, -lead)
 *
 * HOW TO CHANGE IT
 *   Each kind of mark is one function here with its limit as a named constant. The names of data-pe-figure,
 *   -lead and -solid are in measure/marks.js, the others in TEXT_MARKS. The stylesheet's rules for the marks
 *   are in shared/css/print (_type, _pictures, _lists). readSolid() looks at the page's blocks in one walk
 *   that stays out of formulas (blocksOf): a query for a list of tags takes about a millisecond a tag on a
 *   page of 160 000 elements, the walk one in all.
 */

import { isOurs, MADE } from '../page.js';
import { MARKS } from './marks.js';
import { rangeOf } from './paginate.js';
import { ROW_MARK } from './rows.js';

/** The value of data-pe-empty on what has no box at all on paper (readEmpty > opensSheet says when). */
export const GONE = 'gone';

/** The marks only this file sets (see the contract). */
export const TEXT_MARKS = Object.freeze({
	next: MARKS.next,
	empty: MARKS.empty,
	opens: MARKS.opens,
	stands: 'data-pe-stands',
	lines: MARKS.lines,
	held: MARKS.held,
	row: MARKS.abreast,
	loose: MARKS.loose,
	pile: MARKS.pile,
	free: MARKS.free,
	room: 'data-pe-room',
});

/** The property that says how much room an item asks for at its start (data-pe-room; css/print/_lists.scss). */
export const ROOM = '--pe-room';

/**
 * A piece of running text up to this many of its own lines high is never split (data-pe-solid). The
 * stylesheet asks for two lines on each side of a break (orphans, widows), and where both cannot be had the
 * browser gives the first its two and lets the last line go over alone: three lines came out 2 + 1. And a
 * short sentence that leads into a block and opens a list item or a box had its last line torn off and
 * carried over with the block, whatever orphans and widows said (measured in the pinned browser; a break
 * before the item was there to be taken). Kept whole, the sentence moves with its block. One line cannot be
 * split and needs no mark; from four lines on a split of 2 + 2 is there. (Lines are told by height: a line
 * with a tall formula in it makes the piece a little higher than its lines, hence the .6.) measure/holes.js counts
 * a displayed formula's lines by the same number.
 */
export const SOLID_MOST = 3.6;

/** Under this many lines high a piece of text is one line. */
const SOLID_LEAST = 1.5;

/**
 * The most of a sheet's text height an item asks for at its start (readRooms): what goes over with it leaves that much of a
 * foot empty at most, less than what counts as a hole (paginate.js > HOLE). On 700 made-up pages of lists 718 announcements
 * stood at a foot, what they announce overleaf, on 7030 sheets; with a limit of 0.16 of a sheet 642 on 7030, of 0.2 605 on
 * 7035, of 0.24 566 on 7039.
 */
const ROOM_MOST = 0.2;

/** A table higher than this share of a sheet's text height may be cut between two rows; up to it a table is whole (measure/boxes.js > TABLE_WHOLE). */
const TABLE_WHOLE = 0.25;

/** The most lines of its own words an item keeps together at a sheet's foot (readThreeLines; the stylesheet has a rule for each number). */
const LINES_MOST = 4;

/** Up to this many lines high a piece of text is two lines (see readTwoLines). */
const TWO_LINES = 2.6;

/** Px: a piece of text higher than this is never looked at closer (three lines of the largest running type). */
const SOLID_PX = 150;

/**
 * An item whose own words are two or three lines over a list nested in it is kept whole up to this many lines,
 * nested list and all. The words and the nested list share the item's box, so the words cannot be marked, and
 * with the list held to them (_lists.scss) they are torn like any first paragraph: 1 + 1. A longer item is
 * not kept whole; its nested list is let go of the words (data-pe-loose), and may open the next sheet unless they
 * announce it (readRooms).
 */
const ITEM_MOST = 6.6;

/**
 * A paragraph that holds a picture besides its words (the picture is a line of it) stays whole up to this
 * share of a sheet's text height: the words before a picture are what announces it, and the browser parted
 * them (three lines of text, then the picture overleaf). A picture that opens its paragraph is another matter:
 * see readPictures().
 */
const WORDS_WITH_PICTURE = 0.5;

/** A picture in a paragraph that is more than a sign in the line: at least this many px high. */
const PICTURE_IN_TEXT = 48;

/**
 * How far a box may reach into the line over it, as a share of a line, and still start a line of its own: letters
 * hang out of lines set close, and a raised sign stands a little out of its own.
 */
const REACHES = 0.25;

/** A bold label paragraph of up to this many characters leads the block under it. */
const LEAD_MOST = 80;

/**
 * A run-in title holds at most this many plain characters besides its bold, its italics and its formulas (a
 * source, a mark in brackets): of the 535 on the one site that has them most hold six, and none over 38. A
 * paragraph that merely starts with a bold word has more.
 */
const TITLE_PLAIN = 40;

/** What a paragraph holding only a picture holds. */
const FIGURE_PICTURE = 'img, picture, svg, video, canvas';

/** The same, by name; and what may stand around a picture in a box of pictures: a link, a frame of the line. */
const PICTURE_NAME = /^(img|picture|svg|video|canvas)$/;
const AROUND_PICTURE = /^(a|span|em|strong|b|i)$/;

/** What may stand around a picture in a box that holds a picture and its caption: those, and a paragraph or a plain box. */
const AROUND_CAPTIONED = /^(a|span|em|strong|b|i|p|div)$/;

/** How a paragraph ends that announces what comes after it: with a colon or a dash. */
const ANNOUNCES = /[:\uff1a\u2013\u2014]$/;

/**
 * A block up to this many lines high stays with the paragraph before it, whatever that says: a line that hangs
 * on the text above it (the label of a closed dropdown under its question, a listing of one line) says nothing
 * at the head of a sheet. It costs the paragraph's last two lines at most.
 */
const SMALL_BLOCK = 2.5;

/** The edition's own blocks: nothing leads into them. */
const NOT_ANNOUNCED = '.pe-toc, .pe-end, .pe-colophon';

/** What the edition puts over a block and holds to it: the names of a set's tabs, over a panel (forms/tabs.js). */
const HELD_OVER = '.pe-tabs-strip';

/** What the walk over the page's blocks does not go into: running text, listings, tables, drawings (nor formulas). */
const NOT_ENTERED = /^(p|h[1-6]|table|pre|svg|math|picture|video|canvas|iframe|button|select|textarea)$/;

/** The elements that may draw nothing between two blocks: an author's anchor, the place of a margin note, a slip. */
const MAY_BE_EMPTY = /^(a|span|p|div)$/;

/** The elements of a line, by name: what words are made of that have no paragraph of their own (readLooseWords). */
const IN_LINE = /^(a|abbr|b|br|button|cite|code|del|em|i|img|input|ins|kbd|label|mark|q|s|samp|small|span|strong|sub|sup|svg|time|u|var)$/;

/** The boxes that may have no look of their own (isPlain), and what gives one a look: an edge, room inside, a ground. */
const WRAPPER = /^(div|section|article)$/;
const PLAIN_ROOM = Object.freeze(['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'paddingTop', 'paddingBottom']);
const NO_GROUND = /^(transparent|rgba\(0, 0, 0, 0\)|)$/;

/** What the engine and the options step put in, told by its mark or its class (page.js > isOurs, for one element). */
const OWN_CLASS = /(^|\s)pe-/;

const HEADING = /^h[1-6]$/;
const LIST = /^(ul|ol)$/;

/** The level of a label, a run-in title or a title set as a list, under the headings' 1 to 6 (levelOf). */
const TITLE_LEVEL = 7;

// ---------------------------------------------------------------- at enter: the registry's piece

const isBold = (node) => /^(strong|b)$/.test(node.localName || '');
const isItalic = (node) => /^(em|i)$/.test(node.localName || '');

/** The child nodes of an element that print: its elements, and its text that is more than white space. */
function nodesOf(el) {
	return Array.from(el.childNodes).filter((node) => node.nodeType === 1 || (node.nodeType === 3 && /\S/.test(node.nodeValue)));
}

/** True for a paragraph that is nothing but a short bold label ("Output:"). */
function isLabel(para) {
	const words = para.textContent.trim();
	return para.children.length === 1 && isBold(para.firstElementChild) && words !== '' && words.length <= LEAD_MOST && words === para.firstElementChild.textContent.trim();
}

/**
 * True for a run-in title: a paragraph that is all title, bold directly followed by italics (or by a formula,
 * with italics after it) and at most a few plain characters. It is a heading set as text: the chapters of one
 * site have hundreds, over their exercises and in their note boxes, and 24 of them stood as the last line of
 * a sheet.
 */
function isRunInTitle(ctx, para) {
	const nodes = nodesOf(para);
	const formula = ctx.sel.katex.inline;
	if (nodes.length < 2 || !isBold(nodes[0]) || nodes[1].nodeType !== 1) return false;
	if (!isItalic(nodes[1]) && !(nodes[1].matches(formula) && nodes.some(isItalic))) return false;
	let plain = 0;
	for (const node of nodes) {
		if (node.nodeType === 3) plain += node.nodeValue.trim().length;
		else if (!isBold(node) && !isItalic(node) && !node.matches(formula)) return false;
	}
	return plain <= TITLE_PLAIN;
}

/**
 * True for a title set as a list: one item, and nothing in it but a short bold label or a run-in title. Written
 * "2. **A title**" it is the second of a page's numbered parts, its text under it: 30 on four pages of the site
 * of cards, and five of them stood as the last line of a sheet.
 */
export function isTitleList(ctx, list) {
	const item = list.children.length === 1 ? list.firstElementChild : null;
	const words = item && item.children.length === 1 && item.firstElementChild.localName === 'p' ? item.firstElementChild : item;
	return Boolean(words && words.firstElementChild) && isBold(words.firstElementChild) && (isLabel(words) || isRunInTitle(ctx, words));
}

/** The caption a box holds as a child of its own, or null. */
const captionOf = (box) => Array.from(box.children).find((child) => child.localName === 'figcaption') || null;

/**
 * True for a box that holds nothing but pictures and their caption: one figcaption, a child of the box's own,
 * and beside it pictures alone, each by itself, in a link, in a frame of the line, in a paragraph or in a plain
 * box. It is a figure by another name. (A site's own way of setting a picture over its caption wrote a plain
 * box around the two, which the browser breaks between them as between any two blocks: on a public page two
 * captions opened the next sheet, each away from its picture.) A word in the box that is not the caption's
 * makes it text with a caption, and no figure; a caption with nothing over it or under it is no figure either.
 */
function isCaptioned(box) {
	let captions = 0;
	let pictures = 0;
	const walk = (node, own) => {
		for (const child of node.childNodes) {
			if (child.nodeType === 3) {
				if (/\S/.test(child.nodeValue || '')) return false;
			} else if (child.nodeType === 1 && child.localName !== 'br') {
				if (own && child.localName === 'figcaption') captions += 1;
				else if (PICTURE_NAME.test(child.localName)) pictures += 1;
				else if (!AROUND_CAPTIONED.test(child.localName) || !walk(child, false)) return false;
			}
		}
		return true;
	};
	return walk(box, true) && captions === 1 && pictures > 0;
}

/**
 * A paragraph that is nothing but a short bold label, or nothing but a run-in title, announces the block under
 * it. A paragraph that holds only a picture (Markdown wraps a picture in one) is a figure: it is one piece,
 * and the paragraph before it stays with it (readLeadIns). So is a box that holds only pictures and their
 * caption (isCaptioned): the caption prints on the sheet of its picture.
 */
export const keepWith = {
	id: 'together',
	order: 35,

	find(ctx) {
		const paras = Array.from(ctx.text.querySelectorAll('p')).filter((para) => para.firstElementChild && !isOurs(para));
		// (the boxes of the captions that stand in no figure: an author's figure is one piece by its name)
		const boxes = new Set();
		for (const caption of ctx.text.querySelectorAll('figcaption')) {
			const box = caption.parentElement;
			if (box && box !== ctx.text && box.localName !== 'figure' && box.localName !== 'p' && !isOurs(box) && isCaptioned(box)) boxes.add(box);
		}
		return boxes.size ? [...paras, ...boxes] : paras;
	},

	apply(el, ctx) {
		if (el.localName !== 'p') {
			// (find() gives no other box than a picture's with its caption)
			ctx.ledger.attr(el, MARKS.figure, '');
		} else if (isBold(el.firstElementChild)) {
			if (el.nextElementSibling && (isLabel(el) || isRunInTitle(ctx, el))) ctx.ledger.attr(el, MARKS.lead, '');
		} else if ((!el.textContent.trim() && el.querySelector(FIGURE_PICTURE)) || isCaptioned(el)) {
			ctx.ledger.attr(el, MARKS.figure, '');
		}
	},

	// (The registry logs these with the element: each mark and why it was set.)
	facts(el) {
		if (el.hasAttribute(MARKS.figure)) return { mark: MARKS.figure, why: captionOf(el) ? 'holds only a picture and its caption' : 'holds only a picture' };
		if (!el.hasAttribute(MARKS.lead)) return null;
		return { mark: MARKS.lead, why: isLabel(el) ? 'a short bold label before a block' : 'a run-in title before a block' };
	},
};

// ---------------------------------------------------------------- once the page is set as it prints: what is read

/**
 * What the running text needs marked, read from the page as it will print (nothing is written here). `across`
 * is the column's width and `sheet` a sheet's text height as a share of it.
 */
export function readSolid(ctx, across, sheet) {
	const page = blocksOf(ctx);
	const found = { solid: new Set(), next: new Map(), empty: new Set(), gone: new Set(), opens: new Map(), stands: new Map(), lines: new Map(), held: new Set(), rows: [], loose: [], piles: [], free: new Map(), leads: new Map(), rooms: new Map() };
	page.sheet = sheet * across;
	const most = page.sheet * WORDS_WITH_PICTURE;
	readShort(ctx, page, found);
	readPictures(ctx, page, found, most);
	readPiles(ctx, page, found);
	readLeadIns(ctx, page, found);
	readLooseWords(ctx, page, found, most);
	readFirstLines(ctx, page, found);
	readTwoLines(ctx, page, found);
	readLists(ctx, page, found);
	readThreeLines(ctx, page, found);
	readRooms(ctx, page, found);
	readEmpty(ctx, page, found);
	return found;
}

/**
 * The page's blocks, in one walk that goes into every box but not into running text, formulas, listings, tables
 * and drawings, nor into what the engine put in:
 *   pieces    the pieces of running text a break may fall in: paragraphs, items, descriptions, captions
 *   paras     the paragraphs among them, each with its height and how many of its own lines that is
 *   pictured  the paragraphs that are a figure or open with a picture (readPictures adds the latter)
 *   heads     the headings, and what is set as a title without being one: the paragraphs that lead like a heading
 *             (data-pe-lead) and the lists that are nothing but a title (isTitleList). The latter two are in
 *             titles too
 *   lists, items, quotes; voids: the elements that draw nothing; plain, rows: what the boxes looked at so far are (isPlain, isRow)
 *   piles     the paragraphs and boxes that open with a picture and hold more than it (readPiles looks closer)
 *   sheet     a sheet's text height, in px (readSolid)
 */
function blocksOf(ctx) {
	const page = { pieces: [], paras: new Map(), pictured: new Set(), heads: [], titles: new Set(), lists: [], items: [], quotes: [], voids: new Set(), plain: new Map(), rows: new Map(), piles: [], sheet: 0 };
	const formula = `${ctx.sel.katex.inline}, ${ctx.sel.katex.display}`;
	const walk = (box) => {
		for (let el = box.firstElementChild; el; el = el.nextElementSibling) {
			if (el.hasAttribute(MADE) || OWN_CLASS.test(el.getAttribute('class') || '')) continue;
			const name = el.localName;
			if (MAY_BE_EMPTY.test(name) && drawsNothing(ctx, el)) { page.voids.add(el); continue; }
			if (el.hasAttribute(MARKS.lead) || (LIST.test(name) && isTitleList(ctx, el))) page.titles.add(el);
			if (HEADING.test(name) || page.titles.has(el)) page.heads.push(el);
			if (LIST.test(name)) page.lists.push(el);
			else if (name === 'li') page.items.push(el);
			else if (name === 'blockquote') page.quotes.push(el);
			if (el.hasAttribute(MARKS.figure)) page.pictured.add(el);
			else if (name === 'p' || name === 'li' || name === 'dd' || name === 'figcaption') page.pieces.push(el);
			if ((name === 'p' || !NOT_ENTERED.test(name)) && name !== 'figure' && opensAsPile(el)) page.piles.push(el);
			if (!NOT_ENTERED.test(name) && !el.matches(formula)) walk(el);
		}
	};
	walk(ctx.text);
	return page;
}

/** The height of one line of a piece's own type, in px; not a number where the page has no layout. */
function lineOf(ctx, piece) {
	const line = Number.parseFloat(ctx.win.getComputedStyle(piece).lineHeight);
	return line > 0 ? line : Number.NaN;
}

/** The short pieces: two and three lines are never split. The paragraphs' heights and lines are kept for the rest. */
function readShort(ctx, page, found) {
	for (const piece of page.pieces) {
		const height = piece.offsetHeight;
		if (!(height > 0)) continue;
		const lines = height > SOLID_PX ? Number.POSITIVE_INFINITY : height / lineOf(ctx, piece);
		if (piece.localName === 'p') page.paras.set(piece, { height, lines });
		if (lines > SOLID_LEAST && lines <= SOLID_MOST) found.solid.add(piece);
	}
}

/**
 * Paragraphs with words and a picture. To the browser a picture on a line of its own is one more line of its
 * paragraph: two lines stay together at each end of a sheet (orphans, widows) whatever is in them, so a
 * picture, a line and a picture are three lines and never part, two lines are parted from the picture they
 * lead to, and no number for the two is right: at 1 and 1 a first line of words stands alone. So such a
 * paragraph is kept as if the author had made three of it. Words before a picture announce it; a few lines
 * under it hang on it: with one picture and no more than that it stays whole, up to `most` px. Any other parts
 * at its pictures: each is a block of its own, held to the words over it, and the words under it break as text
 * does. (Kept whole such a paragraph left a hole on the sheet before. All 56 on the five sites are cards that
 * open with their one picture; 40 of them part.) Where its last words announce the next picture, as a colon or
 * a bold label does, it parts after its own, and its last line stays with the next one.
 */
function readPictures(ctx, page, found, most) {
	for (const [para, { height, lines }] of page.paras) {
		if (height < PICTURE_IN_TEXT || !para.firstElementChild || !hasPictureInText(ctx, para)) continue;
		const { pictures, under } = pictureLines(ctx, para);
		if (pictures.length > 0) {
			const [first] = pictures;
			if (first.over === 0) page.pictured.add(para);
			const next = drawnAfter(ctx, page, para);
			const leads = Boolean(next) && (announces(ctx, para) || (endsInLabel(para) && opensWithPicture(next)));
			if (leads) hold(page, found, para, 'announces');
			if (leads || pictures.length > 1 || first.over > SOLID_MOST || under > SOLID_MOST || height > most) {
				found.solid.delete(para);
				// (two or three lines that are the first thing in their box and held to what follows are torn, and loose
				// words cannot be marked whole: there the first picture stays a line, and the lines are counted)
				const isTorn = first.over > SOLID_LEAST && first.over <= SOLID_MOST;
				if (isTorn) found.lines.set(para, first.over + 1);
				for (const { el, over, end } of isTorn ? pictures.slice(1) : pictures) {
					found.opens.set(el, over > 0 ? 'held' : '');
					const place = standsAt(ctx, para, el);
					if (place) found.stands.set(el, place);
					if (end) found.empty.add(end);
				}
				continue;
			}
		}
		if (lines > SOLID_MOST && height <= most) found.solid.add(para);
	}
}

/** True for an element whose first thing is a picture, or a link or a frame of the line, and not its only one. */
function opensAsPile(el) {
	const first = el.firstElementChild;
	return Boolean(first) && Boolean(first.nextElementSibling) && (PICTURE_NAME.test(first.localName) || AROUND_PICTURE.test(first.localName));
}

/**
 * The pictures of a box that holds nothing else, in their order: null where it has a word, or anything that is
 * no picture. A picture may stand in a link or in a frame of the line; a line break between two is nothing.
 */
function picturesAlone(box) {
	const pictures = [];
	const walk = (node) => {
		for (const child of node.childNodes) {
			if (child.nodeType === 3) {
				if (/\S/.test(child.nodeValue || '')) return false;
			} else if (child.nodeType === 1 && child.localName !== 'br') {
				if (PICTURE_NAME.test(child.localName)) pictures.push(child);
				else if (!AROUND_PICTURE.test(child.localName) || !walk(child)) return false;
			}
		}
		return true;
	};
	return walk(box) ? pictures : null;
}

/**
 * Boxes that hold nothing but pictures, two or more of them one under the other. To the browser each picture is
 * a line of its box, and a box keeps two lines together at each end of a sheet (orphans, widows) as a
 * paragraph keeps its words: two pictures never part, nor do three, and where the pair finds no room the
 * sheet before it stays empty, however much of it the first picture would have filled. (A page of the public
 * site: a tall drawing and a wide one in one box, 858 px together; the sheet before them ended 47% empty, and
 * the repair drew the first one smaller for it in vain, the second held it back.) Marked, the box lets a sheet
 * end between any two (_pictures.scss). Pictures side by side are one line and stay so; a box with a word in
 * it is text with pictures and is not this (readPictures); an author's figure is one piece by his own word.
 * A paragraph of pictures is a figure (keepWith) and stays one in every other respect: what leads to it stays
 * with its first picture.
 */
function readPiles(ctx, page, found) {
	for (const box of page.piles) {
		const pictures = picturesAlone(box);
		if (!pictures || pictures.length < 2 || isInline(ctx, box)) continue;
		// (a picture starts a line where it stands at or under the foot of all before it; one that draws nothing is none)
		let lines = 0;
		let foot = Number.NEGATIVE_INFINITY;
		for (const picture of pictures) {
			const r = picture.getBoundingClientRect();
			if (!(r.height > 0)) continue;
			if (r.top >= foot - 1) lines += 1;
			foot = Math.max(foot, r.bottom);
		}
		if (lines >= 2) found.piles.push(box);
	}
}

/**
 * What each paragraph is kept with. A sentence runs on into its displayed formula and leads to its picture:
 * always kept. Before any other thing that is no running text (a listing, a table, a list, a card) a paragraph
 * is a lead-in when it ends like one, or is one line, or the thing is no more than a line itself; a paragraph
 * that says its own say is free: holding every paragraph chained a heading, its paragraph and the list under it
 * into one piece, and the sheet before it stayed empty. A note box and a dropdown have a title and announce
 * themselves: the one line before them is as a rule the end of the text (on the chapters every such line was),
 * and is free. A colon holds a paragraph to anything, text and a heading too.
 */
function readLeadIns(ctx, page, found) {
	for (const [para, { lines }] of page.paras) {
		const next = drawnAfter(ctx, page, para);
		const kind = next ? kindOf(ctx, page, next) : 'nothing';
		if (kind === 'nothing') continue;
		if (kind === 'formula') hold(page, found, para, kind);
		else if (page.pictured.has(para)) continue;
		else if (kind === 'picture') hold(page, found, para, kind);
		else if (announces(ctx, para)) hold(page, found, para, 'announces');
		else if (kind !== 'block' && kind !== 'titled') continue;
		else if (kind === 'block' && isOneLine(ctx, para, lines)) hold(page, found, para, 'one line');
		else if (next.offsetHeight <= SMALL_BLOCK * lineOf(ctx, para)) hold(page, found, para, 'small block');
	}
	// (a list leads to a picture as a paragraph does: the points, then the drawing of them; a title set as a list
	// leads to whatever stands under it; and so does a list or a quotation whose last words announce it, a colon
	// and then the formula: four lists on three pages of one site, one of them parted from it. Not to a heading:
	// that is a list of labels, or of questions with the place for the answers left empty. And a quotation that
	// announces nothing says its own say, before a picture too: held to one it cost a page of 13 sheets a sheet.)
	for (const box of page.lists.concat(page.quotes)) {
		const next = drawnAfter(ctx, page, box);
		const kind = next ? kindOf(ctx, page, next) : 'nothing';
		if (kind === 'nothing' || kind === 'heading') continue;
		if (kind === 'picture' && LIST.test(box.localName)) hold(page, found, box, kind);
		else if (page.titles.has(box)) hold(page, found, box, 'a title set as a list');
		else if (endsAnnouncing(ctx, box)) hold(page, found, box, 'announces');
	}
}

/**
 * Words that stand in an item with no paragraph of their own (a list written with no empty lines between its
 * points; or a paragraph a component set in another) lead to the block under them as a paragraph does. (The label
 * of an example, its picture overleaf: the label was the last line of its sheet, a fifth of it empty.) They have
 * no element to carry the mark, so the block is held to them. Two or three lines would be torn by that where
 * they are the first thing in their box: there the item is whole, where it is short, or no more than `most` px
 * with its picture and little under that, as a paragraph with a picture is (readPictures), and else it asks for
 * their room (readRooms): eight items of two lines, a picture of 70 px and twelve lines of text took five sheets
 * whole, four of them 18 to 29% empty, where they take four full ones. A list nested in the item: readLists.
 *
 * The words must stand on lines ABOVE the block. A block that is the first thing in its item holds the whole item to
 * the one before it, and where every item is such a one the list is one piece: on a made-up page the heading over it
 * stood alone on its sheet, 81% of it empty. So a word that is not displayed is none, and nor is what stands beside
 * the block: the number, the box to tick or the sign of an item laid out as a row, or one that is set by position or
 * floats.
 */
function readLooseWords(ctx, page, found, most) {
	for (const item of page.pieces) {
		for (const { block, before, words } of looseWords(ctx, item)) {
			if (!block || LIST.test(block.localName)) continue;
			const kind = kindOf(ctx, page, block);
			if (kind === 'nothing' || isRow(ctx, page, item) || isTakenOut(ctx, block)) continue;
			const line = lineOf(ctx, item);
			const over = linesOf(ctx, words, line, { to: block.getBoundingClientRect().top });
			if (over === 0) continue;
			const isShort = (kind === 'block' && over <= SOLID_LEAST) || (/^(block|titled)$/.test(kind) && block.offsetHeight <= SMALL_BLOCK * line);
			if (!/^(formula|picture)$/.test(kind) && !isShort && !announces(ctx, item, block)) continue;
			const isFirst = !before || isTakenOut(ctx, before);
			if (!isFirst || over <= SOLID_LEAST || over > SOLID_MOST) found.held.add(block);
			else if (item.offsetHeight <= ITEM_MOST * line) found.solid.add(item);
			else if (kind === 'picture' && item.offsetHeight <= most && linesUnder(ctx, item, block, line) <= SOLID_MOST) found.solid.add(item);
			else found.leads.set(item, block);
		}
	}
}

/**
 * Three lines of an item's own words, over, between or under blocks it has too. Of three lines a text cannot keep two at
 * the foot of a sheet and two at the head of the next: the browser gives the first its two and lets the third go over
 * alone. A paragraph of three is whole for that (SOLID_MOST); these words have no element of their own, and an item too
 * long to be kept whole left them torn: of 90 lines that stood alone at an edge on 700 made-up pages of lists, 72 were
 * the third of three. So the item keeps three lines at a sheet's foot (data-pe-lines), and they go over together.
 * The number is one for all its words, and the least that is right for every run of them is taken. It tears one line off a
 * run of one line more, as two does off three: where the item has four in a row as well it keeps four. And a block held to
 * the words that open the item takes two of them along where it does not fit itself, which it finds past the lines kept
 * only: four lines over such a block leave two, and with three kept they left one. No number right up to LINES_MOST: none.
 */
function readThreeLines(ctx, page, found) {
	const isHeld = (block) => Boolean(block) && (found.held.has(block) || (LIST.test(block.localName) && !found.loose.includes(block)));
	for (const item of page.items) {
		if (!item.firstElementChild || found.solid.has(item)) continue;
		const runs = looseWords(ctx, item).filter(({ before, block }) => before || block)
			.map(({ words, before, block }) => ({ lines: linesOf(ctx, words, lineOf(ctx, item)), gives: !before && isHeld(block) }));
		const isRight = (least) => runs.every(({ lines, gives }) => lines !== least + 1 && !(gives && lines > SOLID_MOST && lines < least + 2));
		let least = 2;
		while (least <= LINES_MOST && !isRight(least)) least += 1;
		if (least > 2 && least <= LINES_MOST) found.lines.set(item, least);
	}
}

/**
 * Two or three lines that open an item too long to be whole, over the block they lead to. No mark on the block holds the two
 * together: it takes the last of the lines along, and no more. So the item asks for their room where it begins (--pe-room):
 * _lists.scss puts a box of no net height before its words, as high as they and the head of the block are, and where that
 * does not fit the item goes over with it. Tried in the pinned Chrome with two and three lines over a picture, a figure, a
 * text, a list and a table, from every line of a sheet on: of 240 items none was torn, and none parted from its block.
 * Where the two are higher than ROOM_MOST the words stay behind: they read better at a foot than the foot left empty.
 *
 * Of a list one point is enough. Under the words that lead to it a first point is not alone at the foot of a sheet, and it
 * is freed of the second (data-pe-free). With two asked for, a page of today took seven sheets for six: the item went over
 * for want of a line, and that made the last sheet too full to be saved (measure/lastsheet.js). And on another one the words
 * stood at a foot without their points: there are three, each tied to the next, and all three were more than may be asked for.
 *
 * (Read from the last item to the first: the room of an item in a nested list is a part of what its own item asks for.
 * Nothing is asked for in a browser this was not tried in.)
 */
function readRooms(ctx, page, found) {
	if (!ctx.caps.exactCount) return;
	for (const [item, block] of Array.from(found.leads).reverse()) {
		if (!hasPlainStart(ctx, item)) continue;
		const room = block.getBoundingClientRect().top - item.getBoundingClientRect().top + headOf(ctx, page, found, block, true);
		if (room > page.sheet * ROOM_MOST) continue;
		found.rooms.set(item, Math.ceil(room));
		const [first, second] = LIST.test(block.localName) ? pointsOf(block) : [];
		if (second && !(found.free.get(first) || '').includes('first')) freeTie(found, first, 'first');
	}
}

/**
 * True for an item that a box can be put before the words of: one whose number or point stands beside its text (inside it that
 * would stand on a line of its own), and that its author puts nothing before.
 */
function hasPlainStart(ctx, item) {
	const { display, listStylePosition, listStyleType } = ctx.win.getComputedStyle(item);
	if (item.localName !== 'li' || !/^(list-item|block|flow-root)$/.test(display)) return false;
	if (listStylePosition === 'inside' && listStyleType !== 'none') return false;
	return /^(none|normal|)$/.test(ctx.win.getComputedStyle(item, '::before').content || '');
}

/**
 * How far down from its top a block goes, in px, before a sheet may end in it: what must stand under the words that lead to
 * it. Of a list that is what the stylesheet ties to its first item (`isLed`: under words that ask for its room, that item
 * alone), of a text two lines, of a long table its head and the rows tied to the first one (measure/rows.js has marked
 * them); any other block counts whole.
 */
function headOf(ctx, page, found, block, isLed = false) {
	const height = block.offsetHeight;
	const line = lineOf(ctx, block);
	const top = block.getBoundingClientRect().top;
	const upTo = (el) => el.getBoundingClientRect().bottom - top;
	const into = (el) => el.getBoundingClientRect().top - top + headOf(ctx, page, found, el);
	if (found.rooms.has(block)) return found.rooms.get(block);
	if (found.solid.has(block) || height <= SOLID_MOST * line) return height;
	if (page.pictured.has(block)) {
		const picture = Array.from(block.children).find((child) => found.opens.has(child));
		return picture ? upTo(picture) : height;
	}
	if (LIST.test(block.localName)) {
		const items = pointsOf(block);
		return items.length > 0 ? into(items[lastTied(found, items, isLed)]) : height;
	}
	if (block.localName === 'table' && height > page.sheet * TABLE_WHOLE) {
		const row = Array.from(block.querySelectorAll('tbody > tr')).find((el) => !/\bnext\b/.test(el.getAttribute(ROW_MARK) || ''));
		return row ? upTo(row) : height;
	}
	if (block.localName !== 'p' && block.localName !== 'li') return height;
	const [run] = looseWords(ctx, block);
	const first = run ? run.before : Array.from(block.children).find((child) => child.offsetHeight > 0);
	if (first) return into(first);
	if (!run) return height;
	const lines = linesOf(ctx, run.words, line);
	if (lines <= SOLID_LEAST && run.block && (found.held.has(run.block) || LIST.test(run.block.localName))) return into(run.block);
	return (lines <= SOLID_MOST ? lines : 2) * line;
}

/** A list's items, those that are on the page. */
const pointsOf = (list) => Array.from(list.children).filter((child) => child.localName === 'li' && child.offsetHeight > 0);

/** Takes a tie to the item after it off a list's item: `first` or `last` (data-pe-free). */
const freeTie = (found, item, which) => found.free.set(item, found.free.has(item) ? `${found.free.get(item)} ${which}` : which);

/**
 * Which of a list's items is the last one tied to the first (_lists.scss: the first two items, and the last two; readTies).
 * `isFree`: the first two are not tied, whatever is marked so far. (A list of two is tied by both, and stays together.)
 */
function lastTied(found, items, isFree) {
	const isTied = (at, which) => !(found.free.get(items[at]) || '').includes(which) && !Array.from(items[at].children).some((child) => LIST.test(child.localName));
	const last = items.length - 1;
	let at = 0;
	if (at < last && !isFree && isTied(at, 'first')) at += 1;
	if (at === last - 1 && isTied(at, 'last')) at += 1;
	return at;
}

/** How many lines, `line` px each, the rest of a box is under one of its blocks. */
function linesUnder(ctx, box, block, line) {
	const nodes = nodesOf(box);
	return linesOf(ctx, nodes.slice(nodes.indexOf(block) + 1), line, { from: block.getBoundingClientRect().bottom });
}

/**
 * The loose words of a piece of text, run by run, as its blocks part them: { words, before, block }. `words`: the nodes
 * of the run (whether they draw anything, and where, is not asked here); `before`: the block over them, or null where
 * they are the first thing in the piece; `block`: the block under them, or null where they are the last.
 */
function looseWords(ctx, piece) {
	const runs = [];
	let before = null;
	let words = [];
	const end = (block) => { if (words.length > 0) runs.push({ words, before, block }); };
	for (let node = piece.firstChild; node; node = node.nextSibling) {
		if (node.nodeType === 3 && /\S/.test(node.nodeValue)) words.push(node);
		if (node.nodeType !== 1) continue;
		if ((IN_LINE.test(node.localName) && !node.matches(ctx.sel.katex.display)) || isInline(ctx, node)) words.push(node);
		else if (node.offsetHeight > 0) {
			end(node);
			before = node;
			words = [];
		}
	}
	end(null);
	return runs;
}

/**
 * How many lines some nodes of one box stand on, `line` px each: 0 where they draw nothing. They are counted by the
 * boxes they draw, not by the room they take: a new line is one that starts under the foot of all before it, and one
 * with a tall formula in it is one line. A picture and a block among them are as many as they are high. A line break is
 * no word, but an empty line it makes is a line; what is set by position or floats stands on none. `from`: the foot
 * of what stands over them; `to`: the top of what stands under them (what stands beside that is not counted).
 */
function linesOf(ctx, nodes, line, { from = Number.NEGATIVE_INFINITY, to = Number.POSITIVE_INFINITY } = {}) {
	let lines = 0;
	let here = 0;
	let foot = from;
	let hasWords = false;
	for (const node of nodes) {
		const drawn = boxesOf(ctx, node);
		if (drawn.length === 0) continue;
		const picture = pictureOf(node);
		const isHigh = Boolean(picture) || (node.nodeType === 1 && !isInline(ctx, node));
		for (const box of picture ? boxesOf(ctx, picture) : drawn) {
			const slack = Math.min(box.height, line || box.height) * REACHES;
			if (box.bottom - slack > to) continue;
			const isNew = box.top + slack >= foot;
			foot = Math.max(foot, box.bottom);
			if (!isNew && here === 0) continue; // (beside what stands over them: the line break that ends a picture's line)
			const high = (isHigh && Math.round(box.height / line)) || 1;
			lines += isNew ? high : Math.max(0, high - here);
			here = isNew ? high : Math.max(here, high);
			hasWords = hasWords || node.localName !== 'br';
		}
	}
	return hasWords ? lines : 0;
}

/** True for a list or a quotation whose last words announce what stands under it: what it ends in is text, and ends like a lead-in. */
function endsAnnouncing(ctx, box) {
	for (let at = box; at; ) {
		const last = nodesOf(at).pop();
		if (!last) return false;
		if (last.nodeType === 3 || IN_LINE.test(last.localName)) return announces(ctx, at);
		if (last.localName === 'p') return announces(ctx, last);
		at = last.localName === 'li' || LIST.test(last.localName) ? last : null;
	}
	return false;
}

/** What stands after a paragraph, as far as a keep goes. */
function kindOf(ctx, page, next) {
	const name = next.localName;
	if (page.pictured.has(next)) return 'picture';
	if (page.titles.has(next) || HEADING.test(name)) return 'heading';
	if (name === 'p') return 'text';
	if (name === 'hr' || next.matches(NOT_ANNOUNCED)) return 'nothing';
	if (isFormula(ctx, next)) return 'formula';
	if (name === 'details' || next.matches(ctx.sel.docusaurus.admonition)) return 'titled';
	return opensWithPicture(next) ? 'picture' : 'block';
}

/** True for a displayed formula, and for a box that holds nothing else. */
function isFormula(ctx, el) {
	const { display } = ctx.sel.katex;
	return el.matches(display) || (el.children.length === 1 && el.firstElementChild.matches(display));
}

/**
 * A heading, a label or a run-in title with ONE line under it stays with that line, and the pair stood alone at
 * a sheet's foot (38 of them on one site): the line stays with what follows it. So does the line that opens a
 * quotation right under a heading, and a displayed formula there. Not where what follows closes the section:
 * the line is all there is under that heading.
 */
function readFirstLines(ctx, page, found) {
	for (const head of page.heads) {
		if (!(head.offsetHeight > 0)) continue;
		bridge(page, found, head);
		const under = firstUnder(ctx, page, head);
		const next = under && drawnAfter(ctx, page, under);
		if (!next || kindOf(ctx, page, next) === 'nothing') continue;
		if (levelOf(page, next) <= levelOf(page, head)) continue;
		hold(page, found, under, 'one line under a heading');
	}
}

/**
 * The level of a heading, 1 to 6, of a title that is none (TITLE_LEVEL), and of anything else (none). What a
 * heading opened ends at the next one of its own level or a higher one.
 */
function levelOf(page, el) {
	if (HEADING.test(el.localName)) return Number(el.localName.slice(1));
	return page.titles.has(el) ? TITLE_LEVEL : Number.POSITIVE_INFINITY;
}

/**
 * The one line that stands under a heading, or null: a paragraph, a quotation or the line that opens one, a
 * displayed formula, and anything else that is no higher than a line (a closed dropdown, a button in a box).
 */
function firstUnder(ctx, page, head) {
	const first = drawnAfter(ctx, page, head);
	if (!first || /^(nothing|heading)$/.test(kindOf(ctx, page, first))) return null;
	const quoted = first.localName === 'blockquote' ? first.firstElementChild : null;
	const para = quoted || first;
	if (page.pictured.has(para)) return null;
	const read = page.paras.get(para);
	if (read) {
		if (!isOneLine(ctx, para, read.lines)) return null;
		return quoted && drawnAfter(ctx, page, quoted) ? quoted : first;
	}
	return first.offsetHeight <= (isFormula(ctx, first) ? SOLID_MOST : SOLID_LEAST) * lineOf(ctx, first) ? first : null;
}

/**
 * Two lines that are kept with what follows them move over whole by themselves where a break is free before them
 * in their box; the browser tears them only where all that stands before them, from the box's start on, is kept
 * with them too. They lose the mark: the squeeze of a sheet's spaces (measure/holes.js) takes a marked piece for
 * one that comes back to the sheet before by itself, and tried it for two lines that come back only with their
 * formula: a layout of the whole page for nothing, a quarter of a second of a count on the heaviest page.
 */
function readTwoLines(ctx, page, found) {
	const isHeld = (el) => HEADING.test(el.localName) || page.titles.has(el) || found.next.has(el) || el.matches(HELD_OVER);
	for (const [para, { lines }] of page.paras) {
		if (lines > TWO_LINES || !found.next.has(para) || !found.solid.has(para)) continue;
		let before = drawnBeside(ctx, page, para, 'previousSibling');
		while (before && isHeld(before)) before = drawnBeside(ctx, page, before, 'previousSibling');
		if (before) found.solid.delete(para);
	}
}

/**
 * Lists. One laid out as a row (the tags of a card) is not a list to the break rules: with its first two items
 * tied, no break was free between the card it ends and the heading after it, and the browser cut the next
 * card's question 1 + 1. And an item with two or three lines of its own words over a nested list: ITEM_MOST, readRooms.
 */
function readLists(ctx, page, found) {
	for (const list of page.lists) {
		if (isRow(ctx, page, list)) found.rows.push(list);
		else readTies(ctx, list, found);
	}
	for (const item of page.items) {
		const nested = Array.from(item.children).find((child) => LIST.test(child.localName));
		const first = nested && nodesOf(item)[0];
		if (!first || first === nested || first.localName === 'p' || first.localName === 'div' || !(item.offsetHeight > 0)) continue;
		const line = lineOf(ctx, item);
		const words = (nested.getBoundingClientRect().top - item.getBoundingClientRect().top) / line;
		if (!(words > SOLID_LEAST) || words > SOLID_MOST) continue;
		if (item.offsetHeight <= ITEM_MOST * line) {
			found.solid.add(item);
		} else {
			found.loose.push(nested);
			if (announces(ctx, item, nested)) found.leads.set(item, nested);
		}
	}
}

/**
 * The elements that draw nothing between two blocks: they go with the block after them. The names an author's
 * links go to stand so before the thing they name, dozens to a page, and a margin note's place does; each
 * took the keep of the heading or the paragraph before it. One in a line of text is left alone, and so is one
 * between a heading and the next section's: a list of headings must find its breaks (_headings.scss).
 */
function readEmpty(ctx, page, found) {
	const isBlock = (el) => Boolean(el) && !isInline(ctx, el);
	const opens = new Map();
	for (const el of page.voids) {
		const before = drawnBeside(ctx, page, el, 'previousSibling');
		const after = drawnAfter(ctx, page, el);
		if (!(isBlock(before) && isBlock(after) && !(HEADING.test(before.localName) && levelOf(page, after) <= levelOf(page, before)))) continue;
		found.empty.add(el);
		if (!opens.has(after)) opens.set(after, opensSheet(ctx, after));
		if (opens.get(after)) found.gone.add(el);
	}
	// (Before a heading that opens a new sheet, whatever stands right before it and has no height is in that place:
	// one the loop above left alone, the first thing in its box or one after a heading, and a box that holds
	// something of no size, a paragraph with nothing but an anchor in it, which the walk takes for a block.)
	for (const head of page.heads) {
		if (!opens.has(head)) opens.set(head, opensSheet(ctx, head));
		if (!opens.get(head)) continue;
		for (const el of nothingBefore(ctx, head)) {
			found.empty.add(el);
			found.gone.add(el);
		}
	}
}

/**
 * The elements right before a block, nearest first, that have a box of no height and nothing with a size in
 * them, up to the first thing that draws; past the start of the block's own box into the box around it, since
 * a break before the first thing in a box is the box's. What is not displayed, and what the edition put there,
 * is passed over.
 */
function nothingBefore(ctx, block) {
	const found = [];
	let at = block;
	for (;;) {
		let node = at.previousSibling;
		while (node && (node.nodeType !== 1 ? !(node.nodeType === 3 && /\S/.test(node.nodeValue)) : node.localName === 'br')) node = node.previousSibling;
		if (!node) {
			if (!at.parentElement || at.parentElement === ctx.text) return found;
			at = at.parentElement;
			continue;
		}
		if (node.nodeType !== 1) return found; // (loose words)
		at = node;
		if (!(node.getClientRects().length > 0)) continue;
		if (node.offsetHeight > 0 || !MAY_BE_EMPTY.test(node.localName) || /\S/.test(node.textContent)) return found;
		if (node.hasAttribute(MADE) || OWN_CLASS.test(node.getAttribute('class') || '')) continue;
		if (Array.from(node.querySelectorAll('*')).some(hasSize)) return found;
		found.push(node);
	}
}

/** True for an element of which a box has a width and a height. */
function hasSize(el) {
	if (typeof el.getClientRects !== 'function') return false;
	for (const box of Array.from(el.getClientRects())) if (box.width > 0 && box.height > 0) return true;
	return false;
}

/**
 * The values of break-before that open a new sheet whatever stands before the block. `column` is one of them:
 * while a layout of the engine's stands, a sheet is a column, and a break the page asks for is written so
 * (measure/paginate.js > unclip).
 */
const OPENS_SHEET = /^(page|column|left|right|recto|verso|always)$/;

/**
 * True where a rule has a block open a new sheet: a main heading with each section on a new sheet
 * (_headings.scss), a break a site wrote for paper; by its own style or by that of the first thing in it, which
 * the browser takes for the block's own. Read from the style as it stands, once the page is set as it prints:
 * the marks that take such a break off a heading (the first one, one with nothing under it) are on by then.
 *
 * WHY WHAT DRAWS NOTHING BEFORE SUCH A BLOCK HAS NO BOX (data-pe-empty="gone", _type.scss)
 *   A block of no size stands where the space under the block before it ends. Where that block ended at the
 *   very foot of a sheet, with less room left than its own space under it, the block of no size stood on the
 *   next sheet, and the block after it opened one more: a blank sheet in the middle of the print, counted and
 *   printed. Measured in the pinned Chrome on a long page with each section on a new sheet: an empty
 *   paragraph, an empty div and an empty span put before each of its 51 headings gave one blank sheet (the
 *   section before ended 2px above the foot, its last paragraph asks for 16px under it), 48 sheets for 47.
 *   Set in a line, without its space, out of the flow or as a float it opened that sheet just the same (as a
 *   page mark did: _dropdowns-tabs.scss); only no box does not. Nothing moves by it: the block after it begins
 *   its sheet at the top either way. What it costs: a link on the same page that points at such an anchor
 *   finds nothing in the PDF while the reader has each section on a new sheet.
 */
function opensSheet(ctx, block) {
	for (let el = block; el; el = el.firstElementChild) {
		const style = ctx.win.getComputedStyle(el);
		if (/^(none|inline)/.test(String(style.display || ''))) return false;
		if (OPENS_SHEET.test(String(style.breakBefore || '')) || style.pageBreakBefore === 'always') return true;
	}
	return false;
}

/** Keeps an element with what prints after it. */
function hold(page, found, el, why) {
	if (!found.next.has(el)) found.next.set(el, why);
	bridge(page, found, el);
}

/**
 * A line break an author put between a kept element and what follows is a line of its own, and takes the keep: it
 * goes. One that stands after words is the end of their line, and stays (loose words in the same box, right under a
 * heading: two lines of an address were printed as one).
 */
function bridge(page, found, el) {
	for (let node = el.nextSibling; node; node = node.nextSibling) {
		if (node.nodeType === 3 && /\S/.test(node.nodeValue)) return;
		if (node.nodeType !== 1) continue;
		if (node.localName === 'br') found.empty.add(node);
		else if (!page.voids.has(node)) return;
	}
}

// ---------------------------------------------------------------- the questions

/**
 * What prints after an element, or null: the next thing that draws, past the end of a box with no look of its own
 * (a component's wrapper: on the chapters every exercise's last line stands in one, its closed solution after it)
 * and, where such a box comes next, the block it opens with. Null too where loose words stand there.
 */
function drawnAfter(ctx, page, el) {
	let next;
	for (let at = el; next === undefined; at = at.parentElement) {
		if (isRow(ctx, page, at.parentElement)) return null;
		next = drawnBeside(ctx, page, at, 'nextSibling');
		if (at.parentElement === ctx.text || !isPlain(ctx, page, at.parentElement)) break;
	}
	while (next && isPlain(ctx, page, next)) {
		const first = drawnFrom(ctx, page, next.firstChild, 'nextSibling');
		if (!first || isInline(ctx, first)) break;
		next = first;
	}
	return next || null;
}

/** The nearest thing that draws beside an element in its own box: null where loose words stand there, undefined where nothing does. */
const drawnBeside = (ctx, page, el, step) => drawnFrom(ctx, page, el[step], step);

/** The same from a node on, in either direction (`step`: nextSibling or previousSibling). What is not displayed has no boxes. */
function drawnFrom(ctx, page, from, step) {
	for (let node = from; node; node = node[step]) {
		if (node.nodeType === 3 && /\S/.test(node.nodeValue)) return null;
		if (node.nodeType !== 1 || node.localName === 'br' || page.voids.has(node)) continue;
		if (node.offsetHeight > 0 || node.getClientRects().length > 0 || ctx.win.getComputedStyle(node).display === 'contents') return node;
	}
	return undefined;
}

const isInline = (ctx, el) => /^(inline|ruby)/.test(ctx.win.getComputedStyle(el).display);

/** True for an element taken out of the flow, set by position or floating: what stands around it goes on as if it were not there. */
function isTakenOut(ctx, el) {
	const look = ctx.win.getComputedStyle(el);
	return /^(absolute|fixed)$/.test(look.position) || /^(left|right|inline-start|inline-end)$/.test(look.float);
}

/** True for a box that sets what stands in it side by side: what follows a thing in it stands beside it, not under it. */
function isRow(ctx, page, box) {
	if (!page.rows.has(box)) {
		const look = ctx.win.getComputedStyle(box);
		page.rows.set(box, /grid/.test(look.display) || (/flex/.test(look.display) && !/^column/.test(look.flexDirection)));
	}
	return page.rows.get(box);
}

/** True for a box that shows nothing of its own, no edge, no ground and no room inside: what stands in it stands on the page. */
function isPlain(ctx, page, box) {
	if (!WRAPPER.test(box.localName)) return false;
	if (!page.plain.has(box)) {
		const look = ctx.win.getComputedStyle(box);
		const isBare = PLAIN_ROOM.every((side) => !(Number.parseFloat(look[side]) > 0));
		page.plain.set(box, isBare && /^(block|flow-root|contents)$/.test(look.display) && NO_GROUND.test(look.backgroundColor));
	}
	return page.plain.get(box);
}

/** True for an element that is on the page and draws nothing: no height, no words, nothing in it (or a margin note's place). */
function drawsNothing(ctx, el) {
	if (el.offsetHeight > 0) return false;
	const isBare = !el.firstElementChild && !/\S/.test(el.textContent);
	return (isBare || el.matches(ctx.sel.site.pageMark)) && el.getClientRects().length > 0;
}

/**
 * True for a paragraph that ends like a lead-in, whatever its last words are set in. A formula at the end is no
 * colon. With `block`, the same of the words over that block in one box.
 */
function announces(ctx, el, block = null) {
	for (let last = block ? block.previousSibling : el.childNodes[el.childNodes.length - 1]; last; last = last.previousSibling) {
		if (last.nodeType === 3 && /\S/.test(last.nodeValue)) return ANNOUNCES.test(last.nodeValue.trim());
		if (last.nodeType !== 1 || last.localName === 'sup' || !/\S/.test(last.textContent)) {
			if (opensWithPicture(last)) return false; // (the words before a picture announce that one)
			continue;
		}
		return !last.matches(ctx.sel.katex.inline) && announces(ctx, last);
	}
	return false;
}

/** True when a paragraph's words stand on one line, however high a formula in it makes that line. */
function isOneLine(ctx, para, lines) {
	if (!(lines > SOLID_LEAST)) return true;
	if (lines > SOLID_MOST) return false;
	const range = rangeOf(ctx);
	let right = Number.NEGATIVE_INFINITY;
	let low = Number.NEGATIVE_INFINITY;
	for (const node of nodesOf(para)) {
		range.selectNodeContents(node);
		const isFormulaInline = node.nodeType === 1 && node.matches(ctx.sel.katex.inline);
		const boxes = isFormulaInline ? Array.from(node.querySelectorAll(ctx.sel.katex.base), (base) => base.getBoundingClientRect()) : range.getClientRects();
		for (const box of boxes) {
			if (!(box.width > 0) || !(box.height > 0)) continue;
			// (a new line starts to the left of where the last box ended, and lower)
			if (box.left < right - 3 && box.bottom > low + 1) return false;
			right = Math.max(right, box.right);
			low = Math.max(low, box.top);
		}
	}
	return true;
}

/**
 * The pictures of a paragraph that stand on a line of their own, by a line break or because there is no room
 * beside them, in their order: { pictures: [{ el, over, end }], under }. `el` is the paragraph's own child (the
 * picture, or the link or frame of the line it stands in), `over` how many lines of words stand between it and
 * the picture before it or the paragraph's start, `end` the line break that ends its line (breakAfter; no line of
 * the words after it), `under` how many lines stand under the last one. (Lines of words, not
 * the distance: a margin of the picture's own, or the room inside a paragraph with a frame, was a line of words over
 * a picture that opens its paragraph. Held to words that were not there, it held the whole paragraph to the block
 * before it: a sheet 46% empty where 21% was all it took. And a line that leads to a picture did not know it for one.)
 */
function pictureLines(ctx, para) {
	const line = lineOf(ctx, para);
	const pictures = [];
	let words = [];
	let from;
	let end = null;
	for (const el of nodesOf(para)) {
		if (el === end) continue;
		const picture = pictureOf(el);
		const r = picture && picture.getBoundingClientRect();
		if (!r || isBeside(ctx, el, r, 'previousSibling') || isBeside(ctx, el, r, 'nextSibling')) {
			words.push(el);
			continue;
		}
		end = breakAfter(ctx, el);
		pictures.push({ el, over: linesOf(ctx, words, line, { from, to: r.top }), end });
		words = [];
		from = r.bottom;
	}
	return { pictures, under: linesOf(ctx, words, line, { from }) };
}

/**
 * Where a picture of a paragraph stands once it is a block: as on its line, though how a text is aligned moves no
 * block. In a centred paragraph two pictures went to the left edge of the sheet, and their caption stayed in the
 * middle. `middle`, `right` or `left`, by the side of the sheet and not of the text, as a picture may be written the
 * other way than its paragraph; nothing where a block stands by itself, at the side the text starts from, and for a
 * picture its author made a block: that one stands where he put it. A frame that is an element of the line runs across
 * the column as a block, and its picture stands in it as it did on the line; one set in the line as a box is as wide
 * as its picture, and stays so (`narrow`).
 */
function standsAt(ctx, para, el) {
	const isFrame = !isPicture(el);
	if (!(isFrame ? /^inline-/ : /^inline/).test(ctx.win.getComputedStyle(el).display)) return '';
	const { textAlign = '', direction } = ctx.win.getComputedStyle(para);
	const [start, end] = direction === 'rtl' ? ['right', 'left'] : ['left', 'right'];
	const [side] = /(center|left|right)$/.exec(textAlign) || [textAlign === 'end' ? end : start];
	const place = side === 'center' ? 'middle' : side;
	return [place === start ? '' : place, isFrame ? 'narrow' : ''].filter(Boolean).join(' ');
}

/**
 * The line break that ends the line of a paragraph's picture, or null: only white space stands between the two, and
 * what draws nothing. Once the picture is a block of its own that break would be an empty line, and goes. The next
 * one is the author's, and so is one with words before it: steps under a picture as wide as the column, a line break
 * after each and none after the picture, had the first two printed on one line, the second right behind the first (a
 * rule of the stylesheet for "the break after a picture" knows elements only, and reached past the words).
 */
function breakAfter(ctx, el) {
	const node = nearestDrawn(ctx, el, 'nextSibling');
	return node && node.localName === 'br' ? node : null;
}

/**
 * The boxes a node of a line draws on it, in their order. None: white space, a comment, what is not displayed, what
 * stands on no line (set by position, or floating), and an element of the line with nothing in it (an anchor's name:
 * its box has no width). A line break has such a box too, at the end of the line it ends: that one is told.
 */
function boxesOf(ctx, node) {
	if (node.nodeType === 3 ? !/\S/.test(node.nodeValue) : node.nodeType !== 1 || isTakenOut(ctx, node)) return [];
	let from = node;
	if (node.nodeType === 3) {
		from = rangeOf(ctx);
		from.selectNodeContents(node);
	}
	return Array.from(from.getClientRects()).filter((box) => box.height > 0 && (box.width > 0 || node.localName === 'br'));
}

/** The picture a paragraph's child is, or is the frame of (a link, a frame of the line, nothing else in it); or null. */
function pictureOf(node) {
	if (node.nodeType !== 1) return null;
	if (isPicture(node)) return node;
	const inside = AROUND_PICTURE.test(node.localName) ? picturesAlone(node) : null;
	return inside && inside.length === 1 && isPicture(inside[0]) ? inside[0] : null;
}

/**
 * The nearest thing drawn on one side of a node of a line, `step` the way there; a line break is one, where it is
 * displayed (some are for a narrow window only). What draws nothing is looked past: the name an author gave the place,
 * a place where a word may be broken, an empty element. Asked for the node next to it and no further, a picture of
 * 50 px was lifted out of its line of words onto one of its own, and two side by side were set one under the other.
 */
function nearestDrawn(ctx, el, step) {
	let node = el[step];
	while (node && boxesOf(ctx, node).length === 0) node = node[step];
	return node;
}

/** True where something stands on the line of a picture (`el`: the picture or its frame, `picture`: its box) on one side of it. */
function isBeside(ctx, el, picture, step) {
	const node = nearestDrawn(ctx, el, step);
	if (!node || node.localName === 'br') return false;
	const drawn = boxesOf(ctx, node);
	const box = drawn[step === 'nextSibling' ? 0 : drawn.length - 1];
	return box.bottom > picture.top + 1 && box.top < picture.bottom - 1;
}

/** True for a paragraph or a box whose first thing is a picture, however deep it sits (in a frame, in a link). */
function opensWithPicture(el) {
	for (let node = el; node && node.nodeType === 1; [node] = nodesOf(node)) if (isPicture(node)) return true;
	return false;
}

/** True for a paragraph that ends in a bold label on a line of its own. */
function endsInLabel(para) {
	const [before, last] = nodesOf(para).slice(-2);
	return Boolean(last) && isBold(last) && before.localName === 'br';
}

/** True for a picture that is more than a sign in the line. */
const isPicture = (node) => node.nodeType === 1 && node.matches(FIGURE_PICTURE) && node.getBoundingClientRect().height >= PICTURE_IN_TEXT;

/**
 * True for a paragraph with, among its words, a picture that is more than a sign in the line. (A drawing inside
 * a drawing or inside a formula is a part of that, no picture of the paragraph's.)
 */
function hasPictureInText(ctx, para) {
	const part = `svg, ${ctx.sel.katex.inline}`;
	for (const picture of para.querySelectorAll(FIGURE_PICTURE)) {
		if (picture.parentElement && picture.parentElement.closest(part)) continue;
		if (picture.getBoundingClientRect().height >= PICTURE_IN_TEXT) return true;
	}
	return false;
}

// ---------------------------------------------------------------- what is written

/**
 * The ties of a list that a long item makes needless. The stylesheet keeps a list's first two items together and
 * its last two (_lists.scss): one short item alone at a sheet's foot, or alone at the head of the next, reads
 * like a line torn off. An item higher than SOLID_MOST lines is no such line: it ends a sheet as a paragraph
 * does, and tied to its neighbour it took the text that leads to the list along. (A page of the public site: a
 * sentence, then a list of two items of 279 and 397 px, each a few lines and a table. The sentence's last lines,
 * the first item and the first line of the second asked for 360 px where 355 were left: all of it went over,
 * and the sheet ended 37% empty.) `first`: the first item is long, and free of the second; `last`: the last
 * item is long, and the one before it free of it. A list of two items has both ties on its first item, and
 * keeps the one whose reason holds.
 */
function readTies(ctx, list, found) {
	const items = Array.from(list.children).filter((child) => child.localName === 'li');
	if (items.length < 2) return;
	const long = (item) => item.offsetHeight > SOLID_MOST * lineOf(ctx, item);
	if (long(items[0])) freeTie(found, items[0], 'first');
	if (long(items[items.length - 1])) freeTie(found, items[items.length - 2], 'last');
}

/** Marks what readSolid() found; the log has how many of each and why, not which: a long page has thousands. */
export function writeSolid(ctx, found) {
	const marks = [[MARKS.solid, found.solid], [TEXT_MARKS.next, found.next.keys()], [TEXT_MARKS.empty, found.empty], [TEXT_MARKS.held, found.held], [TEXT_MARKS.row, found.rows], [TEXT_MARKS.loose, found.loose], [TEXT_MARKS.pile, found.piles]];
	const said = [[TEXT_MARKS.opens, found.opens], [TEXT_MARKS.stands, found.stands], [TEXT_MARKS.lines, found.lines], [TEXT_MARKS.free, found.free]]; // (those that say which)
	const counts = {};
	for (const [name, elements] of marks) {
		let count = 0;
		for (const el of elements) { ctx.ledger.attr(el, name, name === TEXT_MARKS.empty && found.gone && found.gone.has(el) ? GONE : ''); count += 1; }
		if (count > 0) counts[name] = count;
	}
	if (found.gone && found.gone.size > 0) counts.gone = found.gone.size;
	for (const [name, values] of said) {
		for (const [el, value] of values) ctx.ledger.attr(el, name, String(value));
		if (values.size > 0) counts[name] = values.size;
	}
	for (const [el, room] of found.rooms) {
		ctx.ledger.attr(el, TEXT_MARKS.room, '');
		ctx.ledger.style(el, ROOM, `${room}px`);
	}
	if (found.rooms.size > 0) counts[TEXT_MARKS.room] = found.rooms.size;
	if (Object.keys(counts).length === 0) return;
	const why = {};
	for (const reason of found.next.values()) why[reason] = (why[reason] || 0) + 1;
	ctx.log.step('break-marks', 0, { piece: 'text', ...counts, why });
}
