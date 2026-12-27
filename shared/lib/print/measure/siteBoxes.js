/**
 * measure/siteBoxes.js: the boxes of a site's own components (a card, a tinted question, a window's
 * frame), found by what they draw, since the engine knows no site's class names: a block in the text that a
 * reader sees as one thing because it has a frame, a bar at its side, a tint or a shadow. And what stands
 * between such a box and a good break: containers that only wrap, a label left alone at a sheet's foot, a
 * closing row left alone overleaf, the space under the last line. __tests__/siteBoxes.test.mjs.
 *
 * THE CONTRACT
 *   readSite(ctx, across, isKnown)   one walk over the text, at enter, once the page is set as it will
 *               print. It only reads. What it returns goes to writeSite(); its `boxes`, [{ el, drawn, share }],
 *               are the boxes found, for measure/boxes.js to judge (whole or free to break) as it judges the
 *               kinds it knows by name; `share`: the height the box will have with its marks, as a share of
 *               `across`. `across`: the column's width in px; `isKnown(el)`: true for a kind that is judged by
 *               name (looked into, never found here; its first lines are marked as any box's are)
 *   writeSite(ctx, survey)           the marks, all of them in one go; how many of each
 *   heightOf(ctx, box)               the height in px a box will have on paper, as far as it can be told at enter:
 *               for a box in a row what it holds, not what the row stretches it to
 *   SITE        the marks' names, and what each says:
 *     box      a box of the site's own. Its value holds `shadow` when the shadow was all that drew it (paper
 *              gets a hairline frame instead) and `floor` when its lower padding moved to its last block
 *     head     what opens a part of it and may not be left alone at a sheet's foot: a short bar that announces
 *              what follows (a label, a title strip; of a kind known by name the label the edition itself puts there, the
 *              names of a set's tabs over a panel). `label`: it kept room for a control on the screen, and on paper
 *              it is as high as its words. `first`: the first line or two of what the box holds
 *     row      the short row that closes it: tags, a source
 *     loose    a list of two or three items right before that row: it may be parted between any two of them
 *     list     a list inside that row that is no list on paper (no markers): it lies flat. `end`: the site
 *              pushes it to the row's far end
 *     end      its last block on paper, which carries the box's floor as its own lower margin (floorProperty).
 *              `line`: it is one line, which does not go overleaf alone
 *     inner    a container between that block and the box, or the last item of a list that is that block, with a
 *              lower margin of its own: none on paper. `floor`: the padding that moved was this container's, not
 *              the box's
 *     plain    a container that only wraps: a plain block on paper; `through`: no box at all in a box that
 *              breaks and has a closing row
 *     column   a set of columns with room for one column only: no columns
 *     columns  one with room for more, or a row at the head of a box: "no break inside what is held whole" is not
 *              for the parts that stand side by side in it
 *     under    what stands right under the line that opens it on a screen (an answer shown by its control): the
 *              line does not stay at a sheet's foot without it
 *   The rules that read them are in css/print/_boxes.scss.
 *
 * WHY EACH OF THEM (measured in the pinned browser)
 *   The floor. A browser never parts a box's lower padding and border from its last lines: when they miss the
 *   sheet's foot by half a px the last lines go over with them, or a whole short paragraph. The space below a
 *   last block that is its margin is cut off at the sheet's foot instead, in a box whose edges are drawn on
 *   each sheet (box-decoration-break: clone). So all but a hair of the padding becomes that margin.
 *   Containers that only wrap. A flex or grid container with one item, or an inline-block, hides its content
 *   from the break rules around it: a label kept with "what follows" is kept with the container, whose first
 *   lines then go overleaf (17 of the 156 places a short card can be cut at).
 *   Why `through`. In a box that goes on from the sheet before, "no break before the closing row" is not
 *   kept when the earlier break fell inside the container before the row (62 cards of 62). With no box
 *   between them, blocks and row are siblings and it holds. Only there: a container without a box is one
 *   the squeeze of measure/holes.js cannot look into.
 *   A row at the head of a box. What any part of a row asks of the break before it, the browser asks for the row,
 *   and what a first block asks it asks for the box: "no break inside" on the second part of a window's title strip
 *   tied the window to the listing above it, and the paragraph above that was cut over a third of a sheet left empty.
 *   A box in a row (heightOf). At enter the page still stands in screen media, where a row stretches what it holds
 *   to the tallest of it: a note of 58 px was 1164 high beside a column of videos, which on paper are cards below it.
 *   Taken for a long one it was cut at a sheet's foot, and an empty strip of it stood at the head of the next sheet.
 *   What is not on paper. In the same way, what a site hides by a rule of its own for paper (a card's buttons, a
 *   fold's bar) looks as if it were printed: a floor given to it was lost, and a wrapper made a plain block would
 *   have come back on paper. offPaper() asks the site's rules.
 *
 * HOW TO CHANGE IT
 *   What counts as a box: outlineOf() and the limits above it. What a bar or a closing row may be: isBar(),
 *   isRow() and their limits. Where the walk goes: HOLDS (it goes into no other tag; a paragraph, a table, a
 *   formula, a listing or a drawing holds no box of the site's). Every style is read through look(), which
 *   reads an element once; nothing here writes before writeSite().
 */

import { paperOnlyRules } from '../diagnostics/detectors.js';
import { contrast, over, rgb, sheetInk } from '../fit/colours.js';
import { MADE } from '../page.js';
import { readMargins, textArea } from './constants.js';
import { rangeOf } from './paginate.js';

/** The marks set here (the header says what each means). */
export const SITE = Object.freeze({
	box: 'data-pe-site-box',
	head: 'data-pe-box-head',
	row: 'data-pe-box-row',
	loose: 'data-pe-box-loose',
	list: 'data-pe-box-list',
	end: 'data-pe-box-end',
	inner: 'data-pe-box-inner',
	plain: 'data-pe-plain',
	column: 'data-pe-one-column',
	columns: 'data-pe-site-columns',
	under: 'data-pe-box-under',
	floorProperty: '--pe-floor',
});

/** The tags the walk goes into: those that can hold a box of a site's component, or be one. */
const HOLDS = new Set(['div', 'section', 'article', 'aside', 'main', 'nav', 'header', 'footer', 'figure', 'form', 'fieldset', 'ul', 'ol', 'li', 'dl', 'dd', 'details', 'blockquote', 'a']);

/**
 * Of those, the ones that are plain unless something names them: without a class or a style their look is not asked
 * for. (A quotation's is: it is a box known by name.)
 */
const PLAIN_TAGS = new Set(['ul', 'ol', 'li', 'dl', 'dd', 'details', 'blockquote', 'a']);

/** The tags a container that only wraps may have. (A list or an item means something by itself.) */
const WRAPPER_TAGS = new Set(['div', 'section', 'article', 'aside', 'main', 'nav', 'header', 'footer', 'form']);

/** Marks of other parts of the edition: what is left out of the print. */
const LEFT_OUT = ['data-pe-hide', 'data-pe-skip'];

/** The engine's own columns (fit/lists.js), which have a mark of their own. */
const ENGINE_COLUMNS = 'data-pe-cols';

/** A class the engine makes. */
const OWN_CLASS = /(^|\s)pe-/;

/** A box is at least this many px high: under it there is one line, which no break can cut. */
const BOX_LEAST = 30;

/** A box is at least this share of the column wide: less is a sign, a portrait, a chip. (Four tiles in a row have 0.23 each.) */
const BOX_WIDE = 0.2;

/** A tint shows from this contrast with what it lies on. (The palest tint of the four sites has 1.1; a white card on the white sheet 1.) */
const TINT_SEEN = 1.03;

/** A border or a shadow shows from this much of its colour. */
const LINE_SEEN = 0.06;

/** Px: a bar at one side is a box's from this width on. (A hairline at one side parts two columns.) */
const SIDE_BAR = 2;

/** Px: a head bar is up to this high (three lines of running text)... */
const BAR_MOST = 60;

/** ...and holds up to this many letters: a label or a title, no sentence. */
const BAR_LETTERS = 80;

/** Px under a label whose bar is as high as its words (and over it, under another block): what the stylesheet's --pe-box-head-gap comes to. */
const LABEL_GAP = 5;

/** Px: a box is not left before this much of its text stands on the sheet (two lines and a half)... */
const OPENING = 50;

/**
 * ...and in a box that opens with its label this much: two lines do there. (With three asked for, 97 pages of cards
 * take 3 sheets more, and 53 feet are over a third empty instead of 48.)
 */
const OPENING_LABELLED = 30;

/** Px: a last block under this height is one line. */
const ONE_LINE = 30;

/** Px: a closing row is up to this high (five lines). */
const ROW_MOST = 100;

/**
 * A list of up to this many items is held together by its own rule (its first two and its last two items stay together).
 * Right before a closing row, which takes along what stands above it, it is let go: with the line that led into it such a
 * list went over whole for the sake of a row of 37 px, and left 28% of a sheet empty.
 */
const LIST_HELD = 3;

/** Px of the floor that stay padding: the least there is between the last line and the frame, on every sheet of the box. */
const FLOOR_LEFT = 4;

/** Px: a container that carries this little padding above carries nothing. (The cards' answer body has 2.) */
const CARRIES_NOTHING = 4;

/** Px: a wrapper under this height moves whole with no harm, and keeps its form where no box asks for its last block. */
const WRAPPER_LEAST = 60;

/** The one item of a wrapper fills it from this share of its width on: as plain blocks both keep their places. */
const FILLS = 0.98;

/** Blocks of their own: what holds one is no bar and no row. */
const BLOCKS = 'pre, table, blockquote, details, figure, dl, iframe, video, canvas';

/** The same with running text. (A footer that is short enough for a row may hold a paragraph: its source, on a line.) */
const RUNNING = `p, ${BLOCKS}`;

/** What a reader works on a screen: its letters are none of a label's. */
const CONTROL = 'button, input, select, textarea, [role="button"], [role="switch"], [role="checkbox"]';

/** The label the edition itself puts at the head of a box known by name: the names of a set's tabs, in each panel (forms/tabs.js). */
const LABEL = '.pe-tabs-strip';

/** What opens and closes something on a screen, and says so. */
const OPENS = '[aria-expanded]';

/** An element that stands in a line of text. */
const IN_LINE = /^(inline|ruby)/;

/** A picture: a wrapper around nothing else (a portrait) keeps its form, for no break can fall in it. */
const PICTURE = /^(img|svg|picture|canvas|video|iframe|object|embed)$/;

const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
const BUT_TOP = ['Right', 'Bottom', 'Left'];

const px = (value) => Number.parseFloat(value) || 0;

/** True for the engine's own nodes. (The walk comes from above, so an element's ancestors are known not to be.) */
const isOwn = (el) => el.hasAttribute(MADE) || OWN_CLASS.test(el.getAttribute('class') || '');

const isLeftOut = (el) => LEFT_OUT.some((mark) => el.hasAttribute(mark));

/** An element's last child that is an element, or undefined. */
const lastIn = (el) => el.children[el.children.length - 1];

/** The letters an element holds, white space not counted. */
const letters = (el) => el.textContent.replace(/\s+/g, '').length;

/** The letters it holds outside what a reader works on a screen. */
function words(el) {
	let left = letters(el);
	for (const control of Array.from(el.querySelectorAll(CONTROL))) if (!control.parentElement.closest(CONTROL)) left -= letters(control);
	return left;
}

/** The colour a fill gives the ground it lies on. */
function inked(cs, ground) {
	const fill = rgb(cs.backgroundColor);
	return fill && fill.a > 0 ? over(fill, fill.a, ground) : ground;
}

/** True when a container shows anything of its own on its ground: a border on one of `sides`, a fill, a shadow. (White on white shows nothing.) */
function isPainted(cs, ground, sides = SIDES) {
	if (sides.some((side) => px(cs[`border${side}Width`]) > 0)) return true;
	if (contrast(inked(cs, ground), ground) >= TINT_SEEN) return true;
	return Boolean((cs.backgroundImage && cs.backgroundImage !== 'none') || (cs.boxShadow && cs.boxShadow !== 'none'));
}

/** How many columns a set of columns has room for: 0 when it is none. */
export function usedColumns(cs, width) {
	const wide = px(cs.columnWidth);
	const most = Number.parseInt(cs.columnCount, 10) || 0;
	if (!(wide > 0)) return most;
	const gap = cs.columnGap === 'normal' ? px(cs.fontSize) : px(cs.columnGap);
	const fit = Math.max(1, Math.floor((width + gap) / (wide + gap)));
	return most > 0 ? Math.min(most, fit) : fit;
}

/** What draws an element's outline on a ground: 'frame', 'bar', 'tint' or 'shadow', or null; and the ground inside it. */
export function outlineOf(cs, ground) {
	const inside = inked(cs, ground);
	const line = (side) => {
		const wide = px(cs[`border${side}Width`]);
		if (!(wide > 0) || /^(none|hidden)$/.test(cs[`border${side}Style`])) return 0;
		const ink = rgb(cs[`border${side}Color`]);
		return !ink || ink.a >= LINE_SEEN ? wide : 0;
	};
	const [top, right, bottom, left] = SIDES.map(line);
	const tinted = contrast(inside, ground) >= TINT_SEEN || (cs.backgroundImage && cs.backgroundImage !== 'none');
	if (left > 0 && right > 0) return { drawn: 'frame', inside };
	if (tinted) return { drawn: 'tint', inside };
	if (Math.max(left, right) >= SIDE_BAR) return { drawn: 'bar', inside };
	if (cs.boxShadow && cs.boxShadow !== 'none') {
		const ink = rgb(cs.boxShadow);
		if (!ink || ink.a >= LINE_SEEN) return { drawn: 'shadow', inside };
	}
	// (Lines above and below are a frame that is open at its sides; one of them alone is a rule between two sections.)
	return top > 0 && bottom > 0 ? { drawn: 'frame', inside } : { drawn: null, inside };
}

/**
 * What the site's own rules for paper leave out (`display: none` in a rule that holds in print and not here), as one
 * selector: '' when they leave out nothing. A rule may yet lose to another one: then an element that is on paper is
 * taken for one that is not, which costs it a mark and no more.
 */
function offPaper(ctx) {
	const { doc, win, text } = ctx;
	const area = textArea(ctx.options, readMargins(win, doc.documentElement));
	const env = { w: area.w, h: area.h, unknown: [], matchMedia: (query) => win.matchMedia(query) };
	const selectors = [];
	for (const { style, selectorText } of paperOnlyRules(doc, env)) {
		if (!style || style.getPropertyValue('display') !== 'none') continue;
		try {
			text.matches(selectorText);
			selectors.push(selectorText);
		} catch {
			// (a selector that only means something inside its own sheet)
		}
	}
	return selectors.join(', ');
}

/** The height a box will have on paper, in px (see the top of the file). `look`: an element's computed style. */
export function heightOf(ctx, box, look = (el) => ctx.win.getComputedStyle(el)) {
	const { top, height } = box.getBoundingClientRect();
	if (!box.parentElement || !/(flex|grid)$/.test(look(box.parentElement).display)) return height;
	// (the one Range of this enter, lent for this reading: paginate.js > rangeOf says why)
	const range = rangeOf(ctx);
	if (!range) return height;
	range.selectNodeContents(box);
	const { bottom } = range.getBoundingClientRect();
	const cs = look(box);
	const last = lastIn(box);
	const held = bottom - top + px(cs.paddingBottom) + px(cs.borderBottomWidth) + (last ? px(look(last).marginBottom) : 0);
	return held > 0 ? Math.min(height, held) : height;
}

/** What one walk found and will mark. */
class Survey {
	constructor(ctx, across, isKnown) {
		this.ctx = ctx;
		this.across = across;
		this.isKnown = isKnown;
		this.looks = new Map();
		this.inner = new Map();
		this.boxes = [];
		/** The same by element. */
		this.found = new Map();
		this.marks = new Map();
		this.styles = [];
		this.lists = [];
		this.targets = null;
		this.off = null;
		/** The colour the containers now looked at lie on. */
		this.ground = null;
		const { sel } = ctx;
		/** What holds no box of the site's: listings, drawings, pseudocode, the tabs' own row, the cards of a list of pages. */
		this.shut = `${sel.docusaurus.codeBlock}, ${sel.mermaid.container}, ${sel.embeds.pseudocode}, [role="tablist"], a.card`;
	}

	/** An element's computed style, asked for once. */
	look(el) {
		let got = this.looks.get(el);
		if (!got) {
			got = this.ctx.win.getComputedStyle(el);
			this.looks.set(el, got);
		}
		return got;
	}

	/**
	 * True for what is not on paper, though it stands on the screen now. (Asked of the few elements that matter: the
	 * same question to a whole page of 160 000 elements took 27 ms, to those 3.)
	 */
	isOff(el) {
		if (this.off === null) this.off = offPaper(this.ctx);
		return this.off !== '' && el.matches(this.off);
	}

	mark(el, name, value = '') {
		const own = this.marks.get(el) || {};
		own[name] = own[name] && own[name] !== value ? `${own[name]} ${value}`.trim() : value;
		this.marks.set(el, own);
	}

	marked(el, name) {
		const own = this.marks.get(el);
		return Boolean(own) && name in own;
	}

	/** The walk: every container of the text, from the outside in. `ground`: the colour it lies on. */
	walk(parent, ground) {
		for (let el = parent.firstElementChild; el; el = el.nextElementSibling) {
			const tag = el.localName;
			if (!HOLDS.has(tag)) continue;
			const named = el.hasAttribute('class') || el.hasAttribute('style');
			if (!named && PLAIN_TAGS.has(tag) && tag !== 'blockquote') {
				this.walk(el, ground);
				continue;
			}
			if (isOwn(el) || isLeftOut(el) || (named && el.matches(this.shut))) continue;
			const cs = this.look(el);
			const { display, position } = cs;
			if (display === 'none' || position === 'absolute' || position === 'fixed') continue;
			this.ground = ground;
			if (display === 'contents' || this.isKnown(el)) {
				// (a kind known by name opens as any box does: a quotation stood at a sheet's foot with its first line alone;
				// and so did the names of a set's tabs with a panel's first line, where they counted as text and not as its label)
				if (display !== 'contents') {
					const { parts } = this.parts(el);
					if (parts.length && parts[0].matches(LABEL)) this.mark(parts[0], SITE.head);
					this.opening(parts);
					this.openingRow(el);
				}
				this.walk(el, ground);
				continue;
			}
			if (IN_LINE.test(display)) {
				// (what stands in a line of text goes over in one piece, box or not, unless it only wraps)
				if (this.wrapper(el, cs, WRAPPER_LEAST)) this.walk(el, ground);
				continue;
			}
			const { drawn, inside } = outlineOf(cs, ground);
			if (drawn && !this.isPart(el) && el.offsetHeight >= BOX_LEAST && el.offsetWidth >= BOX_WIDE * this.across) {
				if (this.isOff(el)) continue;
				this.box(el, cs, drawn, inside);
			}
			else if (!drawn) this.wrapper(el, cs, WRAPPER_LEAST);
			this.columns(el, cs);
			this.walk(el, inside);
		}
	}

	/** True for a bar or a row of a box: it belongs to that box, and is none itself. */
	isPart(el) {
		const own = this.marks.get(el);
		return Boolean(own) && ((SITE.head in own && own[SITE.head] !== 'first') || SITE.row in own);
	}

	/**
	 * The parts of an element: its children that stand in the page's flow on paper and take room, those of a container
	 * without a box in its place. `text`: it has words of its own, or parts that stand in a line; `textLast`:
	 * they come last. `gone`: the px of those that stand there now and are not on paper (none where they stand beside
	 * the others).
	 */
	parts(el) {
		const known = this.inner.get(el);
		if (known) return known;
		const found = { parts: [], text: false, textLast: false, gone: 0 };
		this.inner.set(el, found);
		const beside = /(flex|grid)$/.test(this.look(el).display);
		const add = (holder) => {
			for (let node = holder.firstChild; node; node = node.nextSibling) {
				if (node.nodeType === 3) {
					if (/\S/.test(node.nodeValue)) found.text = found.textLast = true;
					continue;
				}
				if (node.nodeType !== 1 || isLeftOut(node)) continue;
				const cs = this.look(node);
				const { display, position } = cs;
				if (display === 'none' || position === 'absolute' || position === 'fixed') continue;
				if (this.isOff(node)) {
					if (!beside && display !== 'contents' && !IN_LINE.test(display)) found.gone += node.offsetHeight + px(cs.marginTop) + px(cs.marginBottom);
				} else if (display === 'contents') {
					add(node);
				} else if (IN_LINE.test(display)) {
					found.text = found.textLast = true;
				} else if (node.offsetHeight > 0) {
					found.parts.push(node);
					found.textLast = false;
				}
			}
		};
		add(el);
		return found;
	}

	/**
	 * True for a container that draws no outline and adds nothing at its foot: its last block is the last block of
	 * what holds it. (A rule above it, as between two parts of a box, changes nothing at its foot.)
	 */
	isOpen(el) {
		if (!WRAPPER_TAGS.has(el.localName) || isOwn(el) || el.matches(this.shut) || this.isKnown(el)) return false;
		const cs = this.look(el);
		if (px(cs.paddingBottom) > 0 || isPainted(cs, this.ground, BUT_TOP)) return false;
		return this.marked(el, SITE.plain) || /^(block|flow-root)$/.test(cs.display);
	}

	/** True for a container that would be open but for its lower padding. */
	isPane(el) {
		if (!WRAPPER_TAGS.has(el.localName) || isOwn(el) || el.matches(this.shut) || this.isKnown(el)) return false;
		const cs = this.look(el);
		return px(cs.paddingBottom) > FLOOR_LEFT + 1 && !isPainted(cs, this.ground, BUT_TOP) && /^(block|flow-root)$/.test(cs.display);
	}

	/** True when a link of the page leads to an element: a link of a PDF needs a box to lead to. */
	isTarget(el) {
		const id = el.getAttribute('id');
		if (!id) return false;
		if (!this.targets) {
			this.targets = new Set();
			for (const link of Array.from(this.ctx.doc.querySelectorAll('a[href*="#"]'))) {
				const part = link.getAttribute('href').split('#').pop();
				this.targets.add(part);
				try {
					this.targets.add(decodeURIComponent(part));
				} catch {
					// (a % that spells nothing: the name as it is written is in the set)
				}
			}
		}
		return this.targets.has(id);
	}

	/** True for an open container that carries nothing at all: it can stand without a box of its own. */
	isEmptyHanded(el) {
		if (!this.isOpen(el) || this.isTarget(el)) return false;
		const cs = this.look(el);
		if (cs.position !== 'static' || px(cs.borderTopWidth) > 0 || px(cs.marginTop) !== 0 || px(cs.marginBottom) !== 0) return false;
		if (px(cs.paddingTop) > CARRIES_NOTHING || px(cs.paddingLeft) > 0 || px(cs.paddingRight) > 0) return false;
		return !this.parts(el).text;
	}

	/**
	 * Marks a container that only wraps its one item: on paper a plain block. True when it was one. `least`: the
	 * height it must have; none on the way to a box's first or last block, which has to be found in a wrapper of one
	 * line too (the space under a last line was 28 px in the cards of one line and 16 in all the others).
	 */
	wrapper(el, cs, least = 0) {
		if (this.marked(el, SITE.plain)) return true;
		const inLine = IN_LINE.test(cs.display);
		if (!WRAPPER_TAGS.has(el.localName) || !/(flex|grid)$|^inline-block$/.test(cs.display)) return false;
		if (el.offsetHeight < least || isPainted(cs, this.ground) || this.isOff(el)) return false;
		if (SIDES.some((side) => px(cs[`padding${side}`]) > 0)) return false;
		const { parts, text } = this.parts(el);
		if (text || parts.length !== 1 || PICTURE.test(parts[0].localName)) return false;
		if (parts[0].offsetWidth < FILLS * el.offsetWidth) return false;
		if (inLine && (!el.parentElement || el.offsetWidth < FILLS * el.parentElement.clientWidth)) return false;
		this.mark(el, SITE.plain);
		return true;
	}

	/** Marks a set of columns by the room it has: for one column only, or for more. */
	columns(el, cs) {
		if ((cs.columnCount === 'auto' || !cs.columnCount) && (cs.columnWidth === 'auto' || !cs.columnWidth)) return;
		if (el.hasAttribute(ENGINE_COLUMNS)) return;
		const used = usedColumns(cs, el.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight));
		this.mark(el, used === 1 ? SITE.column : SITE.columns);
	}

	/** True for a short bar that announces what follows it: one line's worth of words, no running text, not one of several like it. */
	isBar(part, at, parts) {
		if (part.offsetHeight > BAR_MOST || !HOLDS.has(part.localName) || PLAIN_TAGS.has(part.localName)) return false;
		const across = /(flex|grid)$/.test(this.look(part).display);
		if (!across && at > 0) return false;
		if (this.isKnown(part) || part.matches(this.shut) || part.querySelector(`${RUNNING}, ul, ol`)) return false;
		const shown = words(part);
		if (!(shown > 0) || shown > BAR_LETTERS) return false;
		const like = part.getAttribute('class');
		return !parts.some((other) => other !== part && other.localName === part.localName && other.getAttribute('class') === like);
	}

	/**
	 * The px a bar is higher than what it holds on paper: room for what a reader works on a screen. (A bar with a fill or
	 * a line of its own is as high as it was drawn.)
	 */
	spare(bar) {
		const cs = this.look(bar);
		const { parts, text } = this.parts(bar);
		if (text || !parts.length || !/(flex|grid)$/.test(cs.display) || isPainted(cs, this.ground)) return 0;
		const edges = px(cs.paddingTop) + px(cs.paddingBottom);
		const held = Math.max(...parts.map((part) => part.offsetHeight + px(this.look(part).marginTop) + px(this.look(part).marginBottom)));
		return Math.max(0, bar.offsetHeight - edges - held);
	}

	/** True for the short row that closes a box: a footer, or a strip across it with no running text; not one more of what stands above it. */
	isRow(part, before) {
		if (part.offsetHeight > ROW_MOST || !WRAPPER_TAGS.has(part.localName)) return false;
		const closes = part.localName === 'footer';
		if (!closes && !/(flex|grid)$/.test(this.look(part).display)) return false;
		if (this.isKnown(part) || part.matches(this.shut) || part.querySelector(closes ? BLOCKS : RUNNING)) return false;
		return before.localName !== part.localName || before.getAttribute('class') !== part.getAttribute('class');
	}

	/** The marks make a box lower by `lost` px, and the boxes around it with it: each is judged by the height it will have. */
	lower(box, lost) {
		for (let at = box; at && at !== this.ctx.text; at = at.parentElement) {
			const found = this.found.get(at);
			if (found) found.share -= lost / this.across;
		}
	}

	/** One box: its outline, its bars, its closing row and its floor. `inside`: the colour its parts lie on. */
	box(el, cs, drawn, inside) {
		this.ground = inside;
		const found = { el, drawn, share: heightOf(this.ctx, el, (it) => this.look(it)) / this.across };
		this.boxes.push(found);
		this.found.set(el, found);
		this.mark(el, SITE.box, drawn === 'shadow' ? 'shadow' : '');
		this.under(el);
		this.openingRow(el);
		// (A box that sets its parts beside each other, or spreads them, keeps its own way of doing so.)
		if (!/^(block|flow-root|list-item)$/.test(cs.display)) return;
		let holder = el;
		let held = this.parts(el);
		this.lower(el, held.gone);
		while (held.parts.length === 1 && !held.text && (this.wrapper(held.parts[0], this.look(held.parts[0])) || this.isOpen(held.parts[0]))) {
			[holder] = held.parts;
			held = this.parts(holder);
			this.lower(el, held.gone);
		}
		const { parts, textLast } = held;
		if (!parts.length) return;
		const last = parts.length - 1;
		for (let at = 0; at < last; at += 1) {
			if (!this.isBar(parts[at], at, parts)) continue;
			const spare = this.spare(parts[at]) - LABEL_GAP;
			this.mark(parts[at], SITE.head, spare > 0 ? 'label' : '');
			// (under another block of the box it has that space on both sides)
			if (spare > 0) this.lower(el, at > 0 ? spare - LABEL_GAP : spare);
		}
		const row = !textLast && last > 0 && !this.marked(parts[last], SITE.head) && this.isRow(parts[last], parts[last - 1]) ? parts[last] : null;
		if (row) this.lower(el, this.closingRow(row, parts[last - 1]));
		this.opening(row ? parts.slice(0, last) : parts);
		if (!textLast) this.floor(el, cs, holder, parts);
	}

	/**
	 * The line that opens a box stays with it. That line is words in the container that holds both, and words have no
	 * break rule of their own: what comes right after them asks for it, the box or a container it opens.
	 */
	under(el) {
		for (let at = el; at && at !== this.ctx.text; at = at.parentElement) {
			for (let node = at.previousSibling; node; node = node.previousSibling) {
				if (node.nodeType === 3 && /\S/.test(node.nodeValue)) return;
				if (node.nodeType !== 1 || isLeftOut(node) || this.isOff(node) || this.look(node).display === 'none') continue;
				if (node.matches(OPENS) || (node.offsetHeight <= ONE_LINE && node.querySelector(OPENS))) this.mark(at, SITE.under);
				return;
			}
		}
	}

	/**
	 * What a box holds first stays with what follows it, until there is enough of it to stand at a sheet's foot: a
	 * line that leads into a picture stood there alone, in a box that was empty but for it, and so did a tinted
	 * question of one line, with its answer overleaf.
	 */
	opening(parts) {
		const blocks = parts.filter((part) => !this.marked(part, SITE.head));
		const enough = parts.length && this.marked(parts[0], SITE.head) ? OPENING_LABELLED : OPENING;
		let height = 0;
		while (blocks.length) {
			const block = blocks.shift();
			const inner = block.localName !== 'p' && (this.wrapper(block, this.look(block)) || this.isOpen(block)) ? this.parts(block) : null;
			if (inner && !inner.text && inner.parts.length) {
				blocks.unshift(...inner.parts);
				continue;
			}
			const cs = this.look(block);
			height += block.offsetHeight - px(cs.paddingTop) - px(cs.paddingBottom);
			if (height > enough || !blocks.length) return;
			this.mark(block, SITE.head, 'first');
		}
	}

	/** Marks the row a box opens with, if it does (see the top of the file): the box itself, or a first block of its first block. */
	openingRow(el) {
		if (!HOLDS.has(el.localName) && el.localName !== 'summary') return;
		if (el.matches(this.shut)) return;
		const { parts } = this.parts(el);
		if (!parts.length) return;
		let row = parts.slice(0, 1);
		if (/(flex|grid)$/.test(this.look(el).display)) {
			const { bottom } = parts[0].getBoundingClientRect();
			row = parts.filter((part) => part.getBoundingClientRect().top < bottom);
			if (row.length > 1) this.mark(el, SITE.columns);
		}
		for (const part of row) this.openingRow(part);
	}

	/**
	 * The row that closes a box: its lists lie flat, and what stands before it can let its last block be the row's
	 * sibling. Returns the px the box loses by that: the space around the lists, and the space under that last block,
	 * which falls into the row's own where a wrapper kept the two apart.
	 */
	closingRow(row, before) {
		this.mark(row, SITE.row);
		let around = 0;
		for (const list of Array.from(row.querySelectorAll('ul, ol'))) {
			const cs = this.look(list);
			if (cs.display === 'none' || (cs.listStyleType !== 'none' && !/(flex|grid)$/.test(cs.display))) continue;
			this.lists.push(list);
			const item = lastIn(list);
			const spaces = [cs.marginTop, cs.marginBottom, cs.paddingTop, cs.paddingBottom, item ? this.look(item).marginBottom : 0];
			around = Math.max(around, spaces.reduce((sum, space) => sum + px(space), 0));
		}
		let last = before;
		let wrapped = false;
		for (let one = true; one; ) {
			const { parts } = this.parts(last);
			wrapped = this.wrapper(last, this.look(last)) || wrapped;
			if (!parts.length || !this.isEmptyHanded(last)) break;
			this.mark(last, SITE.plain, 'through');
			last = parts[parts.length - 1];
			one = parts.length === 1;
		}
		if (/^[uo]l$/.test(last.localName) && last.children.length <= LIST_HELD) this.mark(last, SITE.loose);
		return around + (wrapped ? Math.min(px(this.look(last).marginBottom), px(this.look(row).marginTop)) : 0);
	}

	/**
	 * The floor: the space under a box's last line, moved from the padding that makes it to the last block's margin.
	 * The padding is the box's own or, where the box has none, that of the container inside it that holds its text
	 * (a window's pane under its title strip). `parts`: the parts of the box.
	 */
	floor(box, cs, holder, parts) {
		let pad = px(cs.paddingBottom);
		let padded = box;
		const between = [];
		for (let el = holder; el !== box; el = el.parentElement) between.push(el);
		let end = parts[parts.length - 1];
		// (True while nothing of the box stands before that block. One that opens the box too may not ask to stay
		// with what is before it: that would be the block before the box.)
		let opens = parts.length === 1;
		while (!this.marked(end, SITE.row) && !this.marked(end, SITE.box)) {
			const pane = !(pad > FLOOR_LEFT + 1) && this.isPane(end) ? px(this.look(end).paddingBottom) : 0;
			if (!pane && !this.wrapper(end, this.look(end)) && !this.isOpen(end)) break;
			const inner = this.parts(end);
			// (words of its own come last: the container is the last block)
			if (inner.textLast || !inner.parts.length) break;
			if (pane) {
				pad = pane;
				padded = end;
			}
			between.push(end);
			end = inner.parts[inner.parts.length - 1];
			opens = opens && inner.parts.length === 1;
		}
		if (!(pad > FLOOR_LEFT + 1)) return;
		// (what draws an outline of its own keeps what is inside it, and stands on the floor as it is)
		if (padded === box) this.mark(box, SITE.box, 'floor');
		const line = end.offsetHeight <= ONE_LINE && !this.marked(end, SITE.row) && !opens;
		this.mark(end, SITE.end, line ? 'line' : '');
		// (the block's own margin goes)
		this.lower(box, px(this.look(end).marginBottom));
		this.styles.push([end, SITE.floorProperty, `${Math.round((pad - FLOOR_LEFT) * 100) / 100}px`]);
		// (a list's last item, and the last block in it, end where the list does)
		const item = /^[uo]l$/.test(end.localName) ? lastIn(end) : null;
		if (item) between.push(...[item, lastIn(item)].filter(Boolean));
		for (const el of between) if (el === padded || px(this.look(el).marginBottom) !== 0) this.mark(el, SITE.inner, el === padded ? 'floor' : '');
	}

	/**
	 * Where the site puts a list of a closing row: the edition sets every list's margins, so the site's own are
	 * read from a copy outside the text, one for each kind of list. Read last: the copy is a change of the page.
	 */
	placeLists() {
		const { doc, win, ledger } = this.ctx;
		const kinds = new Map();
		for (const list of this.lists) {
			const kind = `${list.localName} ${list.getAttribute('class') || ''}`;
			if (!kinds.has(kind)) kinds.set(kind, []);
			kinds.get(kind).push(list);
		}
		for (const [, lists] of kinds) {
			const copy = doc.createElement(lists[0].localName);
			copy.setAttribute('class', lists[0].getAttribute('class') || '');
			copy.setAttribute('style', 'display:none');
			const back = ledger.mark();
			let pushed = false;
			try {
				ledger.insert(copy, doc.body, null);
				pushed = win.getComputedStyle(copy).marginLeft === 'auto';
			} finally {
				ledger.rollback(back);
			}
			for (const list of lists) this.mark(list, SITE.list, pushed ? 'end' : '');
		}
	}
}

/** The boxes of the site's own in the text, and the marks they get (see the contract). */
export function readSite(ctx, across, isKnown) {
	const survey = new Survey(ctx, across, isKnown);
	survey.walk(ctx.text, sheetInk(ctx));
	survey.placeLists();
	return survey;
}

/** Sets the marks a survey planned; returns how many of each there are. */
export function writeSite(ctx, survey) {
	const counts = {};
	for (const [el, own] of survey.marks) {
		for (const [name, value] of Object.entries(own)) {
			ctx.ledger.attr(el, name, value);
			counts[name] = (counts[name] || 0) + 1;
		}
	}
	for (const [el, name, value] of survey.styles) ctx.ledger.style(el, name, value);
	return counts;
}
