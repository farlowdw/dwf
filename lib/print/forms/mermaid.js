/**
 * forms/mermaid.js: the paper form of a Mermaid diagram. Mermaid draws for the colour mode in
 * force, so a diagram drawn for the other tone than the edition's would print pale lines on white
 * or dark lines on the dark sheet. The print plugin's Mermaid follower draws a second copy for the
 * other tone at idle, hidden, right after the diagram's box (its twin): where a twin for the
 * edition's tone is there, it prints in place of the diagram (the twin is shown, the box is taken
 * off paper), unless the diagram is already drawn for that tone. Without a twin, a diagram drawn
 * for the other tone has its colours turned over for the length of the edition (data-pe-invert on
 * its box; the stylesheet turns the drawing). A diagram already drawn for the edition's tone is
 * left as it is. The shape every paper form has is written out in forms/frame.js.
 *
 * READY
 *   A diagram that is not drawn yet leaves no trace in the page: the theme's component puts nothing there
 *   until Mermaid has made the drawing, and Mermaid makes one after another. On a machine at a sixth of its
 *   speed the six diagrams of a page (/docs/references/docusaurus-input-output-templates/) came one to five
 *   seconds after the page had been asked to get ready; the last ones came after the sheets had been counted,
 *   so the PDF had two or three sheets more than the count, and the very last stood under the closing lines.
 *   The registry asks a form's ready() for the boxes there are, and for these there was none. So the wait is
 *   the whole page's: diagramsReady(), which fit/pictures.js's ready() asks for with the page's other pictures.
 *   It waits (WAIT_MS at most) until no diagram is to come any more and every box has its twin, and is a new wait
 *   when it is asked for again later and the reader has changed the colour mode (waitNumber()).
 *     What is still to come (toCome()): a diagram whose component has no drawing yet, which React's own record
 *     of the page tells (undrawn()); a box that has lost its drawing, for a diagram drawn again (the reader has
 *     changed the colour mode; the page's own first drawing was for the site's usual mode) has its old drawing
 *     taken away by Mermaid before the new one is made; and a drawing in work, which Mermaid makes in a place of
 *     its own at the end of <body> (WORKPLACE), one after another without a pause: while one is there, more may
 *     wait behind it.
 *     The twins come last: the follower draws them at idle, after the diagrams. A print before that turns over
 *     the diagrams whose twin is not there yet. While the edition is on the follower draws none: the wait is then
 *     for the diagrams alone (hasItsTwin()).
 *   A diagram that is to come all the same when the edition is put on (a print right after the page has come,
 *   a machine under load) is not on the sheets that are counted. seeLate() says so, once for how many are
 *   missing and once for each that comes while the edition is on: the issue `drawings-late`. The place they
 *   are drawn in keeps its room meanwhile (the stylesheet, _pictures.scss): the edition takes what stands beside
 *   the article off the page, and a drawing whose place went with it failed and was gone from the page for good.
 *
 * THE TWIN (the contract with shared/plugins/print/theme/Mermaid/index.jsx)
 *   <div class="pe-mermaid-twin" data-pe-tone="light|dark" aria-hidden="true" hidden><svg …></div>
 *   right after the diagram's box, its SVG with ids of its own. To show it, the form takes away its
 *   hidden and aria-hidden attributes through the ledger; restore puts them back.
 *   A Gantt chart's twin holds two drawings, both made for the width of a sheet's column (the page's own is as wide
 *   as the window, and shrunk to the column nobody could read it: components/PrintEdition/mermaidTwin.js): one in
 *   the twin's tone, and one in the other, which is marked (OWN_MODE). So one of them prints in either tone,
 *   also where the page's own drawing has the edition's, and the other one is taken off paper.
 *
 * ITS OWN WHITE MARGINS
 *   Some kinds of diagram bring a margin of their own on every side: a C4 diagram 75 to 150 units, a timeline 50, a
 *   user journey 65 under it and 154 to its right (/docs/print-lab/diagrams/). On the sheet they stood as gaps of up
 *   to an inch over and under the drawing, on top of the room every diagram has; and at the sides they were drawn
 *   smaller with the rest, so the words came smaller than they had to. closeMargins() cuts each down to a few units:
 *   the view box to what the drawing draws, and its natural width with it. It is asked of all the diagrams at once,
 *   after the forms (fit/pictures.js): what a drawing draws is known once it is laid out. White that lies between
 *   the parts of a drawing is the drawing's own, and stays.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:318-324   drawnFor, diagramBoxes
 *   print-poc-forms.js:516-529   the second drawing in place of the diagram, else the turn-over
 *   The prototype made its second drawings itself, in a hidden copy of the page
 *   (print-poc-forms.js:326-417): that is not ported; the follower draws the twin. The labels'
 *   colours are fit/colours.js's.
 *
 * HOW TO CHANGE IT
 *   Which tone a drawing was made for: drawnFor() (the luminance of its own text colour). The
 *   twin's markup: TWIN_CLASS and TWIN_TONE here and the follower, together; OWN_MODE here and
 *   mermaidTwin.js. Which drawing prints: fromTwin(). The turn-over and the
 *   twin's look on paper: the stylesheet (_pictures.scss). How long a print waits for the diagrams and
 *   their twins: WAIT_MS, under the registry's READY_LIMIT_MS. How much white a drawing keeps around it:
 *   MARGIN and MARGIN_MOST. After an upgrade of the theme or of Mermaid:
 *   DRAWING_ID and WORKPLACE are their names, and undrawn() reads how the theme's hook keeps its state
 *   (useMermaidRenderResult in theme-mermaid's client/index.js); where either no longer holds, nothing is
 *   waited for and nothing breaks. To change when this form runs among the forms: `order`. A site switches
 *   it off with `forms: { mermaid: false }`.
 */

import { isOurs } from '../page.js';

/** A drawing whose text colour is lighter than this (relative luminance, 0 to 1) was made for the dark mode. */
const PALE_TEXT = 0.6;

/** The class of the twin the print plugin's Mermaid follower draws, and the attribute that names its tone. */
const TWIN_CLASS = 'pe-mermaid-twin';
const TWIN_TONE = 'data-pe-tone';

/** The mark of the drawing in a chart's twin that is in the other tone than the twin's (mermaidTwin.js > OWN_MODE). */
const OWN_MODE = 'data-pe-own-mode';

/** How often diagramsReady() looks, and the longest it waits for the diagrams and their twins together (ms): under the registry's limit. */
const LOOK_MS = 100;
const WAIT_MS = 11000;

/** How many looks in a row must find every diagram and every twin there. */
const WHOLE_LOOKS = 2;

/**
 * The white a drawing keeps, in its own units: beside it as much as a flowchart of Mermaid's has, over and under it
 * less, since the stylesheet gives it room there (--pe-diagram-above and -below). And the most it may have on a side
 * before it is cut down to that. What Mermaid draws reaches out of the box that is asked for (half a line's width, an
 * arrow's head) by less than what is kept.
 */
const MARGIN = { beside: 8, over: 4 };
const MARGIN_MOST = 16;

/** The most a chart's words may reach out of its box to be let in, as a share of the box's width. */
const REACH_MOST = 0.5;

/** What the id the theme gives a diagram's drawing starts with, and that of the place Mermaid makes the drawing in (a child of <body>). */
const DRAWING_ID = 'mermaid-svg-';
export const WORKPLACE = `d${DRAWING_ID}`;

/** Where the waits for the diagrams are kept in ctx.cache (waitsOf()). */
const WAITS = 'mermaid:waits';

/** The issue of a diagram that was not there when the sheets were counted. */
const LATE = 'drawings-late';

/** The tone a drawing was made for, 'light' or 'dark': its own root rule paints its text pale for the dark mode. */
function drawnFor(ctx, drawing) {
	const fill = /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(ctx.win.getComputedStyle(drawing).fill || '');
	return fill && (0.2126 * fill[1] + 0.7152 * fill[2] + 0.0722 * fill[3]) / 255 > PALE_TEXT ? 'dark' : 'light';
}

/** The edition's tone. */
function toneOf(ctx) {
	return ctx.options.tone === 'dark' ? 'dark' : 'light';
}

/** How a box is drawn: 'as drawn' (for the edition's tone), 'other tone', or 'not drawn yet'. */
function drawing(box, ctx) {
	const picture = box.querySelector('svg');
	if (!picture) return 'not drawn yet';
	return drawnFor(ctx, picture) === toneOf(ctx) ? 'as drawn' : 'other tone';
}

/** The twin right after the box, of either tone, holding its drawing, or null. */
function anyTwinOf(box) {
	const next = box.nextElementSibling;
	return next && next.classList.contains(TWIN_CLASS) && next.querySelector('svg') ? next : null;
}

/**
 * The drawing of the box's twin that prints in place of the box's own: the one for the edition's tone. Null where the
 * twin has none, and where the box's own is for that tone already, unless the twin holds both (a chart, drawn
 * for the sheet).
 */
function fromTwin(box, ctx) {
	const twin = anyTwinOf(box);
	if (!twin) return null;
	const drawings = Array.from(twin.children);
	const own = drawings.find((one) => one.hasAttribute(OWN_MODE)) || null;
	if (!own && drawing(box, ctx) === 'as drawn') return null;
	return twin.getAttribute(TWIN_TONE) === toneOf(ctx) ? drawings.find((one) => one !== own) || null : own;
}

/**
 * True when the box has the twin the follower owes it: one for the tone the site does not show. The twin of before a
 * change of the colour mode is of the other tone and stays until the new one is drawn. While the edition is on it
 * holds the site's colour mode, and the follower draws no twin: what is there is what there will be, also where
 * that is none. (A box without a twin kept the wait going there: with the edition put on in the first instant of a
 * visit it could not end before WAIT_MS, and the sheets were counted once more eleven seconds in, for nothing.)
 */
function hasItsTwin(box, ctx) {
	if (ctx.doc.documentElement.hasAttribute('data-pe')) return true;
	const twin = anyTwinOf(box);
	return Boolean(twin) && twin.getAttribute(TWIN_TONE) !== modeOf(ctx);
}

/** The diagrams of the page's text that have a box: those that are drawn. */
function boxesOf(ctx) {
	return Array.from(ctx.text.querySelectorAll(ctx.sel.mermaid.container)).filter((box) => !isOurs(box));
}

/**
 * True for the record of a component that waits for a drawing. React keeps what a component holds as a chain, in the
 * order the component asks for it: the theme's asks for its drawing (null until there is one), then for the
 * drawing's id.
 */
function waitsForDrawing(record) {
	let before = null;
	for (let held = record.memoizedState; held && typeof held === 'object' && 'next' in held; held = held.next) {
		if (before && before.memoizedState === null && typeof held.memoizedState === 'string' && held.memoizedState.startsWith(DRAWING_ID)) return true;
		before = held;
	}
	return false;
}

/**
 * How many diagrams of the page have no drawing yet, by React's own record of the page: nothing in the page itself
 * tells of them. The record is private to React (forms/video.js reads it the same way): where it is not as
 * expected the answer is 0. The walk goes over the whole page as React has it, from its root down (an element's own
 * record may be the one React has put aside; the root says which is in force): 3 ms on the largest page of the
 * sites, 168 000 records.
 */
function undrawn(ctx) {
	const { reactRecords } = ctx.sel.hooks.undrawn;
	try {
		const name = Object.keys(ctx.text).find((key) => reactRecords.some((start) => key.startsWith(start)));
		let record = name ? ctx.text[name] : null;
		while (record && record.return) record = record.return;
		const due = record && record.stateNode && record.stateNode.current ? [record.stateNode.current] : [];
		let missing = 0;
		while (due.length > 0) {
			const at = due.pop();
			if (typeof at.type === 'function' && waitsForDrawing(at)) missing += 1;
			if (at.sibling) due.push(at.sibling);
			if (at.child) due.push(at.child);
		}
		return missing;
	} catch {
		// A React that keeps its records another way: what has a box is all that is known.
		return 0;
	}
}

/** The diagrams of the page's text that show their drawing now. */
function drawnBoxes(ctx) {
	return boxesOf(ctx).filter((box) => box.querySelector('svg'));
}

/** How many diagrams the page has still to show: those with no drawing (none yet, or none for the moment), or the drawings in work, whichever are more. */
function toCome(ctx) {
	const inWork = Array.from(ctx.doc.body.children).filter((element) => (element.getAttribute('id') || '').startsWith(WORKPLACE)).length;
	return Math.max(inWork, undrawn(ctx) + boxesOf(ctx).length - drawnBoxes(ctx).length);
}

/** The colour mode the site shows now. */
function modeOf(ctx) {
	return ctx.doc.documentElement.getAttribute(ctx.sel.hooks.docusaurus.themeAttribute);
}

/** The waits of this page view: which one counts now (n), whether it is over, and the colour mode it ended in. */
function waitsOf(ctx) {
	if (!ctx.cache.has(WAITS)) ctx.cache.set(WAITS, { n: 1, over: false, mode: null });
	return ctx.cache.get(WAITS);
}

/**
 * The number of the wait that counts now, for the piece whose ready() holds it (registry.js, readyKey: one ready() for
 * each). Asked while the page gets ready, once the last wait is over, it is a new one when the diagrams are being
 * drawn again, or are about to be: the colour mode is another than the last wait ended in.
 */
export function waitNumber(ctx) {
	const waits = waitsOf(ctx);
	if (ctx.ledger === null && waits.over && (modeOf(ctx) !== waits.mode || toCome(ctx) > 0)) {
		waits.n += 1;
		waits.over = false;
	}
	return waits.n;
}

/**
 * Resolves once every diagram of the page is drawn and has its twin (true); after WAIT_MS, or when the page has gone,
 * as things stand then (false). It changes nothing on the page. Everything must be there at two looks in a row: a
 * change of the colour mode is on the page a moment before the first of the diagrams is taken away for it.
 */
export function diagramsReady(ctx) {
	const { win } = ctx;
	const waits = waitsOf(ctx);
	const started = win.performance.now();
	let whole = 0;
	return new Promise((done) => {
		const end = (answer) => {
			waits.over = true;
			waits.mode = modeOf(ctx);
			done(answer);
		};
		const look = () => {
			const boxes = boxesOf(ctx);
			whole = toCome(ctx) === 0 && boxes.every((box) => hasItsTwin(box, ctx)) ? whole + 1 : 0;
			if (whole >= (boxes.length > 0 ? WHOLE_LOOKS : 1)) end(true);
			else if (!ctx.text.isConnected || win.performance.now() - started >= WAIT_MS) end(false);
			else win.setTimeout(look, LOOK_MS);
		};
		look();
	});
}

/**
 * Asked as the edition is put on: how many diagrams are still to come, and so are not on the sheets that will be
 * counted. Each is told as the issue `drawings-late`: how many at once, then each that comes while the edition is on,
 * with the sheets that had been counted without it (null: none yet). The text is watched only where something is to
 * come: the watch hears of every node the edition itself puts in.
 */
export function seeLate(ctx) {
	const missing = toCome(ctx);
	if (missing === 0) return 0;
	ctx.log.issue(LATE, 'warn', { drawings: missing });
	if (typeof ctx.win.MutationObserver !== 'function') return missing;
	const known = new Set(drawnBoxes(ctx));
	const watch = new ctx.win.MutationObserver(() => {
		for (const box of drawnBoxes(ctx)) {
			if (known.has(box)) continue;
			known.add(box);
			ctx.log.issue(LATE, 'warn', { el: ctx.log.el(box), counted: ctx.facts.count ? ctx.facts.count.sheets : null });
		}
	});
	watch.observe(ctx.text, { subtree: true, childList: true });
	ctx.ledger.undo(() => watch.disconnect());
	return missing;
}

/**
 * The drawings that print: each box's own or its twin's, whichever is not off paper. (The panel of a tab that is not open
 * bears `hidden` and prints with every tab: forms/tabs.js marks the panels that do.)
 */
function printedDrawings(ctx) {
	const drawings = boxesOf(ctx).flatMap((box) => [box, anyTwinOf(box)]).flatMap((holder) => (holder ? Array.from(holder.children) : []));
	return drawings.filter((one) => one.localName === 'svg' && !one.closest('[data-pe-hide], [data-pe-skip], [hidden]:not([data-pe-panel="prints"])'));
}

/**
 * The view box a drawing should have, or null when its own is right: without the white it has too much of on a side
 * (what it draws, asked of the browser, with MARGIN around it), and with the words that reach out of it. Those are a chart's
 * only: a long name beside a bar near its left edge, which the browser cut off there.
 */
function closedBox(drawing) {
	const box = (drawing.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
	const [x, y, width, height] = box;
	if (!(width > 0 && height > 0)) return null;
	let ink;
	try {
		ink = drawing.getBBox();
	} catch {
		return null; // (a browser that does not say it of a drawing that is not laid out)
	}
	if (!(ink.width > 0 && ink.height > 0)) return null;
	const chart = Array.from(drawing.parentElement.children).some((one) => one.hasAttribute(OWN_MODE));
	const reach = chart ? width * REACH_MOST : 0;
	const cut = (white, kept) => (white > MARGIN_MOST || (white < 0 && -white <= reach) ? white - kept : 0);
	const [left, right] = [ink.x - x, x + width - ink.x - ink.width].map((white) => cut(white, MARGIN.beside));
	const [top, bottom] = [ink.y - y, y + height - ink.y - ink.height].map((white) => cut(white, MARGIN.over));
	const closed = [x + left, y + top, width - left - right, height - top - bottom];
	return [left, right, top, bottom].some((side) => side !== 0) && closed[2] > 0 && closed[3] > 0 ? { closed, was: box } : null;
}

/**
 * Cuts the white margins the drawings bring of their own down to MARGIN (see ITS OWN WHITE MARGINS): how many drawings had
 * one. A drawing keeps its scale: its natural width (Mermaid writes it as the inline max-width; a drawing of a
 * fixed size has a width attribute) goes with its view box. All are read before the first is written.
 */
export function closeMargins(ctx) {
	const cuts = printedDrawings(ctx).map((drawing) => ({ drawing, cut: closedBox(drawing) })).filter(({ cut }) => cut);
	for (const { drawing, cut: { closed, was } } of cuts) {
		const share = closed[2] / was[2];
		const [natural, fixed] = [drawing.style.getPropertyValue('max-width'), drawing.getAttribute('width') || ''];
		if (/^[\d.]+px$/.test(natural)) ctx.ledger.style(drawing, 'max-width', `${round(Number.parseFloat(natural) * share)}px`);
		else if (/^[\d.]+(?:px)?$/.test(fixed)) {
			ctx.ledger.attr(drawing, 'width', String(round(Number.parseFloat(fixed) * share)));
			// (its height with it: the browser takes the shape of a drawing from the two before it asks the view box)
			if (/^[\d.]+(?:px)?$/.test(drawing.getAttribute('height') || '')) ctx.ledger.attr(drawing, 'height', String(round((Number.parseFloat(fixed) * share * closed[3]) / closed[2])));
		}
		ctx.ledger.attr(drawing, 'viewBox', closed.map(round).join(' '));
	}
	return cuts.length;
}

/** A length to a hundredth. */
function round(length) {
	return Math.round(length * 100) / 100;
}

export default {
	id: 'mermaid',
	order: 60,

	find: boxesOf,

	apply(box, ctx) {
		const prints = fromTwin(box, ctx);
		if (prints) {
			const twin = prints.parentElement;
			ctx.ledger.attr(twin, 'hidden', null);
			ctx.ledger.attr(twin, 'aria-hidden', null);
			for (const other of Array.from(twin.children)) if (other !== prints) ctx.ledger.attr(other, 'data-pe-hide', '');
			ctx.ledger.attr(box, 'data-pe-hide', '');
			return;
		}
		if (drawing(box, ctx) === 'other tone') ctx.ledger.attr(box, 'data-pe-invert', '');
	},

	facts(box, ctx) {
		if (box.hasAttribute('data-pe-hide') && fromTwin(box, ctx)) return { what: 'twin' };
		if (box.hasAttribute('data-pe-invert')) return { what: 'inverted' };
		return { what: drawing(box, ctx) === 'not drawn yet' ? 'not drawn yet' : 'as drawn' };
	},
};
