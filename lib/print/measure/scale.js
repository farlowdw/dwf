/**
 * measure/scale.js: the scale paper is laid out at, and what gives it to the page on a screen that has
 * another, for as long as the edition is on.
 *
 * WHY
 *   A layout is made in whole device pixels where a line is thin. Chrome gives a border the width in device
 *   pixels that its length comes to, rounded DOWN to a whole one, and never less than one. How many device
 *   pixels a px is depends on where the layout is made: on paper it is always one, whatever the screen and
 *   whatever the window's zoom; on a screen it is the screen's own scale times the window's zoom (2 on a
 *   laptop's dense screen, 1.5 at 150 %). So the same rule is another height on the two:
 *       a border of 1.6px      paper 1px        a screen at 2: 1.5px
 *       a hairline of 0.5pt    paper 1px        a screen at 2: 0.5px
 *       a rule of 2pt          paper 2px        a screen at 2: 2.5px
 *       1px at 150 %           paper 1px        the screen: 0.667px
 *   A fraction's bar, a table's rules, a heading's rule, a key's edge: a long page has thousands, and each
 *   moves what follows by a part of a px. The columns counted on such a screen then broke a line, a row or a
 *   box at another place than the sheets do: of 496 prints of the four sites counted at a scale of 2, 21 were
 *   one sheet out and 24 had a wrong number in their contents list, while every one was right at a scale of 1.
 *
 * WHAT IS DONE
 *   The page is laid out at paper's scale while the edition is on. <body>, which is the measure's column box,
 *   is given
 *       zoom: z            with z the least number that makes the screen's scale times z no less than 1,
 *       transform: scale(b)   with b what one px of that layout must be multiplied by to be a px again,
 *       transform-origin: 0 0
 *   Under the zoom every length of the page comes to the device pixels it has on paper, so every border and
 *   every line box is paper's. The transform puts the layout back to its size for whatever reads it: a rect
 *   (getBoundingClientRect, a range's rects) is what it would be with no zoom, and offsetHeight, clientWidth,
 *   scrollWidth and their like never see a zoom. So nothing that reads the layout knows of it, and the px the
 *   measure counts in are paper's px. At a scale of 1 nothing is written: the layout is what it always was.
 *
 *   FROM WHEN. From the moment the edition is put on (holdPaperScale, which lifecycle.js > enter calls once
 *   the frame is dressed): a rule of its own, for the screen only, that stands until the edition is taken
 *   off. The pieces settle things by what they read as they run (how deep the contents list may go, which
 *   box is short enough to stay whole). Read on the screen's layout, a page at the edge of such a choice took
 *   the other one on a dense screen: of 248 pages, three, one of them with 7 entries in its contents list
 *   for 57. The measure writes the same rules into its own rule of <body> (scaleRules), so its layout holds
 *   without the standing one, and the preview multiplies its transform by `back` either way. Under the
 *   standing rule <body> also keeps the width it had (a share of its container that the zoom makes whole
 *   again), so the window gains no sideways scroll.
 *
 *   One thing the transform does beside: a box set by `position: absolute` with nothing positioned around it
 *   is placed against <body> under it, and against the window without it. The edition makes the article a
 *   positioned box (css/print/_page.scss), so no box of the text is placed either way, and what else lives on
 *   <body> does not print. A box fixed to the window is placed against <body> as well and then has an offset
 *   parent like any other box: forms/fixed.js asks each box's style where <body> is transformed.
 *
 *   Two things live under <body> without being the page: the options step (a <dialog>, in the top layer,
 *   which a transform of <body> does not reach but its zoom does) and the place a diagram is drawn in before
 *   it is put into the page. The dialog is given the zoom back (DIALOG_RULE); the drawing place stays in the
 *   zoom, as the page it draws for.
 *
 * HOW THE SCALE IS KNOWN
 *   window.devicePixelRatio says it, except where a tool stands between: a browser driven with an emulated
 *   device (a test's viewport, the developer tools' device bar) reports the emulated ratio while it lays out
 *   at the real one. So the scale is READ from a layout: a box with a border of a hundredth of a px has that
 *   border one device pixel wide, and its used width in px is one over the scale (probe(); the box stands
 *   beside <body>, under <html>, where a zoom that stands on <body> does not reach it). Where the two
 *   agree the ratio is taken, which is the scale to the last digit; where they do not, the reading is, to
 *   six digits, and a reading that is no plain number (a step of 1/400) is not trusted to be exact. The zoom
 *   chosen is then tried on the same box: a hairline must come to one px and a border of 2px must keep both.
 *   Nothing of this lays the page out: a border's used width is the style's.
 *
 * WHERE IT IS NOT DONE
 *   In an engine whose count is an estimate anyway (ctx.caps.exactCount false): nothing is read or changed.
 *   In a Chromium older than the zoom this needs (one that scales a rect with the box: Element has
 *   currentCSSZoom there, since 128), and where the reading or the trial fails: the page is laid out at the
 *   screen's scale as before, and `sure` is false unless that scale is 1: the count is then called an
 *   estimate (paginate.js: `exact`).
 *
 * HOW TO CHANGE IT
 *   What the probe reads: probe(). How the zoom is chosen: zoomFor(). What is trusted: readScale(). What
 *   stands from the edition's first moment: holdPaperScale(), kept in step by paperScale(). The
 *   rules the measure writes: scaleRules() and DIALOG_RULE; the preview multiplies its own transform of
 *   <body> by `back` (preview/pager.js: transformOf, stackMove). __tests__/scale.test.mjs holds a model of
 *   Chrome's rounding to try a change against. The proof says nothing of this unless its browser lays pages out
 *   at another scale (npm run shared:print-proof -- --scale 2): run so, it is what found this.
 */

import { MADE } from '../page.js';

/** The probe's hairline, px: under one device pixel at any scale below 100, so its used width is one device pixel. */
const HAIR = 0.01;

/** The probe's second border, px: it keeps both its pixels only where a px is no less than a device pixel. */
const PAIR = 2;

/** How near two readings of a scale must be to count as one (a used width is given to six digits). */
const NEAR = 2e-5;

/** A reading that is this near a step of 1/STEP is taken for that step. */
const STEP = 400;
const STEP_NEAR = 3e-6;

/** How many numbers above the first are tried for the zoom. */
const TRIES = 4;

/** Nothing to do: the engine's count is an estimate anyway. */
const PLAIN = Object.freeze({ zoom: 1, back: 1, sure: true, scale: 1 });

const f32 = Math.fround;

/** The float next above a positive float. */
function above(x) {
	const float = new Float32Array([x]);
	new Uint32Array(float.buffer)[0] += 1;
	return float[0];
}

/** The float next below a positive float. */
function below(x) {
	const float = new Float32Array([x]);
	new Uint32Array(float.buffer)[0] -= 1;
	return float[0];
}

/**
 * The zoom that brings a layout made at `scale` device pixels a px to paper's one: the least float z with
 * scale times z, as a float, no less than 1. (The engine keeps both as floats and multiplies them so. A
 * product under 1 by the last digit would round a border of 2px down to one device pixel.)
 */
export function zoomFor(scale) {
	const s = f32(scale);
	if (!(s > 0) || !Number.isFinite(s)) return 1;
	let z = f32(1 / s);
	for (let i = 0; i < TRIES && f32(s * z) < 1; i += 1) z = above(z);
	for (let i = 0; i < TRIES && f32(s * below(z)) >= 1; i += 1) z = below(z);
	return z;
}

/** What a px laid out under `zoom` at `scale` is multiplied by to be a px again: the scale over the two's product. */
export function backFor(scale, zoom) {
	const s = f32(scale);
	return s / f32(s * f32(zoom));
}

/** The rules that give <body> paper's scale, for the measure's own rule of <body> (see the header): empty where there is no zoom. */
export function scaleRules(paper) {
	return paper.zoom !== 1 ? ` zoom: ${paper.zoom} !important; transform: scale(${paper.back}) !important; transform-origin: 0 0 !important;` : '';
}

/**
 * The rule that gives a dialog on <body> the zoom back, so that the options step is its own size while
 * the columns stand under it: empty where there is no zoom.
 */
export function dialogRule(paper) {
	return paper.zoom !== 1 ? ` body > dialog { zoom: ${paper.back} !important; }` : '';
}

/**
 * A box that reads how borders come out, and what puts it away: { read(zoom), end() }. read(zoom) gives
 * { hair, pair }: the used widths in px, as the style says them, of a border of HAIR px and one of PAIR px
 * under that zoom; NaN where the style does not say.
 */
function probe(win, doc) {
	const box = doc.createElement('div');
	box.setAttribute(MADE, '');
	box.setAttribute('aria-hidden', 'true');
	const set = (name, value) => box.style.setProperty(name, value, 'important');
	// (every property of its own, so that no rule of the page's reaches it)
	set('all', 'initial');
	set('display', 'block');
	set('position', 'fixed');
	set('top', '0');
	set('left', '0');
	set('width', '0');
	set('height', '0');
	set('contain', 'strict');
	set('visibility', 'hidden');
	set('pointer-events', 'none');
	set('border-style', 'solid');
	set('border-color', 'transparent');
	set('border-width', `${HAIR}px ${PAIR}px 0 0`);
	// (beside <body>, not in it: a zoom that stands on <body> must not reach the box that reads the screen)
	doc.documentElement.appendChild(box);
	return {
		read(zoom) {
			set('zoom', String(zoom));
			const style = win.getComputedStyle(box);
			return { hair: parseFloat(style.borderTopWidth), pair: parseFloat(style.borderRightWidth) };
		},
		end() {
			box.remove();
		},
	};
}

/** The reading as a plain scale where it is one (a step of 1/STEP), else null. */
function plainStep(reading) {
	const step = Math.round(reading * STEP) / STEP;
	return step > 0 && Math.abs(step / reading - 1) <= STEP_NEAR ? step : null;
}

/** True where a px laid out under this trial is a device pixel, to the reading's digits, and not less than one. */
function isPaper({ hair, pair }) {
	return Math.abs(hair - 1) <= NEAR && pair > PAIR - 0.5 && pair <= PAIR + NEAR;
}

/**
 * The scale paper has against this window's, read now:
 *   { zoom, back, sure, scale }
 *     zoom    the zoom <body> takes (1: none)
 *     back    what a px under that zoom is multiplied by to be a px again (the transform's scale; 1 with no zoom)
 *     sure    false where the layout is NOT made at paper's scale to the last digit: the count is an estimate
 *     scale   the scale the window lays out at, as read (1 where nothing was read)
 * It adds a box beside <body> and takes it away, reads a few used border widths (a question about styles, not
 * about a layout) and changes nothing else. It does not throw.
 */
function readScale(ctx) {
	const { win, doc } = ctx;
	if (!ctx.caps || !ctx.caps.exactCount) return PLAIN;
	const ratio = Number(win && win.devicePixelRatio);
	const said = ratio > 0 && Number.isFinite(ratio) ? ratio : 1;
	// (Where nothing can be read or done, the layout stays the screen's: right where the screen says 1.)
	const asItIs = () => ({ zoom: 1, back: 1, sure: Math.abs(said - 1) <= NEAR, scale: said });
	let box = null;
	try {
		if (!doc || !doc.body || !doc.documentElement || !win.Element || !('currentCSSZoom' in win.Element.prototype)) return asItIs();
		box = probe(win, doc);
		const first = box.read(1);
		if (!(first.hair > 0) || !(first.pair > 0)) return asItIs();
		const read = 1 / first.hair;
		// (a px is a device pixel already: a border of 2px has both, a hairline is one px)
		if (isPaper(first)) return { zoom: 1, back: 1, sure: true, scale: 1 };
		const agrees = Math.abs(said * first.hair - 1) <= NEAR;
		const step = agrees ? null : plainStep(read);
		const scale = agrees ? said : step || read;
		let zoom = zoomFor(scale);
		for (let i = 0; i <= TRIES; i += 1) {
			if (isPaper(box.read(zoom))) return { zoom, back: backFor(scale, zoom), sure: agrees || step !== null, scale };
			zoom = above(zoom);
		}
		return { zoom: 1, back: 1, sure: false, scale };
	} catch {
		return asItIs();
	} finally {
		try {
			if (box) box.end();
		} catch {
			// the box is the engine's own (MADE): whatever tidies the page takes it
		}
	}
}

/** The standing rule of each document that has one: the document -> its style element (holdPaperScale). */
const standing = new WeakMap();

/**
 * What a standing rule says: <body> at paper's scale and as wide as it was, a dialog on it at its own size.
 * Empty where there is no zoom.
 */
function standingText(paper) {
	return paper.zoom !== 1 ? `body {${scaleRules(paper)} width: ${paper.zoom * 100}%; }${dialogRule(paper)}` : '';
}

/** Sets a standing rule that is in the page to the scale just read: a window moved to another screen has another. */
function keepStanding(doc, paper) {
	try {
		const style = doc ? standing.get(doc) : null;
		if (!style || !style.isConnected) return;
		const text = standingText(paper);
		if (style.textContent !== text) style.textContent = text;
	} catch {
		// the measure's own rule of <body> holds the scale for its layout either way
	}
}

/**
 * The scale paper has against this window's, for a layout about to be made: what readScale() gives. A standing
 * rule of this document (holdPaperScale) is set to it where it says another scale. It does not throw.
 */
export function paperScale(ctx) {
	const paper = readScale(ctx);
	keepStanding(ctx.doc, paper);
	return paper;
}

/**
 * Puts the page at paper's scale from now until ctx.ledger is taken back (see FROM WHEN): a style element for
 * the screen with the rules the measure writes for its own layout. Returns what paperScale() returns. Nothing
 * is written where there is no zoom to give. It does not throw.
 */
export function holdPaperScale(ctx) {
	const paper = readScale(ctx);
	try {
		const { doc, ledger } = ctx;
		if (paper.zoom === 1 || !doc || !doc.head || !ledger) return paper;
		const style = doc.createElement('style');
		style.setAttribute('media', 'screen');
		style.textContent = standingText(paper);
		ledger.insert(style, doc.head, null);
		standing.set(doc, style);
	} catch {
		// the measure's own rule of <body> holds the scale for its layout either way
	}
	return paper;
}
