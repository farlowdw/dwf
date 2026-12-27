/**
 * forms/admonitions.js: the paper form of an admonition box. Each box keeps the colour of its kind,
 * whatever a site calls its kinds; the engine only moves a colour that would barely show on the
 * sheet: the bar until it stands off the sheet (--pe-adm-c), on the light sheet the box's own fill
 * from the screen made calm (--pe-adm-fill), and the label until it can be read on the box
 * (--pe-adm-label). The stylesheet paints the box from those three. Colours are read after the
 * tone is set (the frame does that first). The shape every paper form has is written out in
 * forms/frame.js.
 *
 * ALL BOXES AT ONCE
 *   The first box's turn dresses every box of the page (dressAll): the sheet's colour, every bar and
 *   every kind's fill are read before the first property is written, then the labels are read, all of
 *   them on the painted boxes, then written. Each later turn finds its box done. A read after a
 *   write makes the browser work out the page's styles again: 24 boxes read and written one by one
 *   cost 50 ms of an enter on a page of 160 000 elements, together they cost 5 (the page's first
 *   reading of a style after the edition went on, 350 ms there, is paid by whichever piece reads first).
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc.js:254-289   the colour helpers
 *   print-poc.js:654-658   the colour of the sheet, read through a hidden probe
 *   print-poc.js:696-732   the bar, fill and label of each box, in three passes over all boxes
 *   No per-kind paper colours (decision 16). No box's colours depend on another's: the stylesheet
 *   sets the three properties back to initial on every box.
 *
 * HOW TO CHANGE IT
 *   How far a colour is moved: the constants below (contrast ratios, as WCAG counts them). How a
 *   box is painted from the three properties: the stylesheet (_admonitions.scss).
 */

import { isOurs } from '../page.js';

/** The edition's custom property that holds the sheet's colour for the tone (stylesheet, _tones.scss). */
const SHEET_COLOUR = '--pe-sheet';

/** The bar is moved until it stands off the light sheet by this much: it marks the box, the label names the kind. */
const BAR_ON_LIGHT = 2;

/** On the dark sheet a dark kind would sink into the sheet: there the bar keeps 3:1. */
const BAR_ON_DARK = 3;

/** The fill starts at this share of the kind's screen fill... */
const FILL_SHARE = 0.6;

/** ...and is made fainter, a step at a time, until it stands off the sheet by no more than this. */
const FILL_MAX = 1.2;

/** One step of the fill's share. */
const FILL_STEP = 0.05;

/** A screen fill fainter than this counts as none. */
const FILL_SEEN = 0.05;

/** The label is moved until it can be read on the box by this much. */
const LABEL_MIN = 4.5;

/** A colour at least this opaque counts as a ground or an ink. */
const SOLID = 0.5;

/** The two inks a ground can take: dark on a pale ground, pale on a deep one. */
const DARK_INK = Object.freeze({ r: 20, g: 22, b: 26, a: 1 });
const PALE_INK = Object.freeze({ r: 242, g: 244, b: 247, a: 1 });

/** The sheet's colour when it cannot be read. */
const WHITE = Object.freeze({ r: 255, g: 255, b: 255, a: 1 });

/** A colour is moved in steps of this share of the way to black or white... */
const LIFT_STEP = 0.05;

/** ...and at most this many of them. */
const LIFT_STEPS = 20;

/** A computed colour as { r, g, b, a }, or null. Chrome reports rgb(), rgba() and, for a mixed colour, color(srgb ...). */
function rgb(text) {
	const plain = /rgba?\(([^)]+)\)/.exec(text || '');
	if (plain) {
		const parts = plain[1].split(/[,\s/]+/).filter(Boolean).map(Number);
		return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
	}
	const mixed = /color\(srgb\s+([^)]+)\)/.exec(text || '');
	if (!mixed) return null;
	const parts = mixed[1].split(/[\s/]+/).filter(Boolean).map(Number);
	return { r: parts[0] * 255, g: parts[1] * 255, b: parts[2] * 255, a: parts.length > 3 ? parts[3] : 1 };
}

/** A colour as CSS text. */
function cssRgb(colour) {
	return `rgb(${Math.round(colour.r)},${Math.round(colour.g)},${Math.round(colour.b)})`;
}

/** A colour's relative luminance (WCAG). */
function luminance(colour) {
	const linear = (value) => {
		const share = value / 255;
		return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * linear(colour.r) + 0.7152 * linear(colour.g) + 0.0722 * linear(colour.b);
}

/** The contrast ratio of two colours (WCAG). */
function contrast(a, b) {
	const x = luminance(a);
	const y = luminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** A see-through colour as it looks over what lies under it. */
function over(top, alpha, below) {
	return { r: top.r * alpha + below.r * (1 - alpha), g: top.g * alpha + below.g * (1 - alpha), b: top.b * alpha + below.b * (1 - alpha), a: 1 };
}

/** Which ink shows better on a ground: 'pale' names a pale ground (dark ink), 'deep' a deep one. */
function ground(background) {
	return contrast(DARK_INK, background) >= contrast(PALE_INK, background) ? 'pale' : 'deep';
}

/** A colour moved towards black or white, its hue kept, until it stands off `background` by `min` to 1. */
function lift(colour, background, min) {
	const towards = ground(background) === 'pale' ? 0 : 255;
	let out = colour;
	for (let step = 1; step <= LIFT_STEPS && contrast(out, background) < min; step++) {
		const share = step * LIFT_STEP;
		out = { r: colour.r + (towards - colour.r) * share, g: colour.g + (towards - colour.g) * share, b: colour.b + (towards - colour.b) * share, a: 1 };
	}
	return out;
}

/** What a CSS colour comes to, read through a hidden probe in <body> that is taken out again at once. */
function colourOf(ctx, value) {
	const probe = ctx.doc.createElement('span');
	probe.setAttribute('style', `display:none;color:${value}`);
	const mark = ctx.ledger.mark();
	ctx.ledger.insert(probe, ctx.doc.body, null);
	const colour = rgb(ctx.win.getComputedStyle(probe).color);
	ctx.ledger.rollback(mark);
	return colour;
}

/** Where ctx.cache keeps the sheet's colour of one enter (told by its ledger). */
const SHEET_KEY = 'admonitions:sheet';

/**
 * The colour of the sheet in this edition's tone: read once an enter and kept for its other boxes. (Read for
 * every box, through a probe put into the body each time, it was 271 ms of an enter of 700 on a page of 160 000
 * elements: nine tenths of this form's work, for the same answer.)
 */
function sheetColour(ctx) {
	const kept = ctx.cache ? ctx.cache.get(SHEET_KEY) : null;
	if (kept && kept.ledger === ctx.ledger) return kept.colour;
	const value = ctx.win.getComputedStyle(ctx.doc.documentElement).getPropertyValue(SHEET_COLOUR).trim() || '#fff';
	const colour = colourOf(ctx, value) || WHITE;
	if (ctx.cache) ctx.cache.set(SHEET_KEY, { ledger: ctx.ledger, colour });
	return colour;
}

/** A kind's own fill on the screen, laid on the sheet, at the share that keeps it calm; null when it has none. */
function calmFill(own, sheet) {
	if (!own || own.a < FILL_SEEN) return null;
	const laid = over(own, own.a, sheet);
	let share = FILL_SHARE;
	let fill = over(laid, share, sheet);
	while (share > FILL_STEP && contrast(fill, sheet) > FILL_MAX) {
		share -= FILL_STEP;
		fill = over(laid, share, sheet);
	}
	return fill;
}

/** The boxes of a page that were dressed, by ctx: box -> null, or what went wrong with it. */
const dressed = new WeakMap();

/** Gives every box its bar, its fill and its label (see the top of the file): a Map of the boxes, each with its failure or null. */
function dressAll(ctx, boxes) {
	const { win, ledger, sel } = ctx;
	const done = new Map(boxes.map((box) => [box, null]));
	/** Does `work` for every box that has not failed; one that throws is left out from there on. */
	const each = (work) => {
		for (const box of boxes) {
			if (done.get(box) !== null) continue;
			try {
				work(box);
			} catch (error) {
				done.set(box, error);
			}
		}
	};
	const dark = ctx.options.tone === 'dark';
	const sheet = sheetColour(ctx);
	const barMin = dark ? BAR_ON_DARK : BAR_ON_LIGHT;
	const read = new Map();
	each((box) => {
		const cs = win.getComputedStyle(box);
		// The light sheet takes the kind's own fill; a dark theme may give every kind one fill, so the dark sheet keeps the bar's tint.
		read.set(box, { bar: rgb(cs.borderLeftColor), own: dark ? '' : String(cs.getPropertyValue(sel.hooks.infima.alertBackgroundProperty) || '').trim() });
	});
	/** The fill of each kind by its text on the page: a page has a few kinds and many boxes. */
	const fills = new Map();
	each((box) => {
		const { own } = read.get(box);
		if (own && !fills.has(own)) fills.set(own, calmFill(colourOf(ctx, own), sheet));
	});
	each((box) => {
		const { bar, own } = read.get(box);
		if (bar && bar.a >= SOLID && contrast(bar, sheet) < barMin) ledger.style(box, '--pe-adm-c', cssRgb(lift(bar, sheet, barMin)));
		const fill = own ? fills.get(own) : null;
		if (fill) ledger.style(box, '--pe-adm-fill', cssRgb(fill));
	});
	const labels = new Map();
	each((box) => {
		const label = box.querySelector(sel.docusaurus.admonitionHeading);
		if (!label) return;
		const tint = rgb(win.getComputedStyle(box).backgroundColor);
		const ink = rgb(win.getComputedStyle(label).color);
		const under = tint && tint.a >= SOLID ? tint : sheet;
		if (ink && contrast(ink, under) < LABEL_MIN) labels.set(box, cssRgb(lift(ink, under, LABEL_MIN)));
	});
	each((box) => {
		if (labels.has(box)) ledger.style(box, '--pe-adm-label', labels.get(box));
	});
	return done;
}

/** The boxes of the page's own text. */
function boxesOf(ctx) {
	return Array.from(ctx.text.querySelectorAll(ctx.sel.docusaurus.admonition)).filter((box) => !isOurs(box));
}

export default {
	id: 'admonitions',
	order: 30,

	find: boxesOf,

	apply(box, ctx) {
		if (!dressed.has(ctx)) dressed.set(ctx, dressAll(ctx, boxesOf(ctx)));
		const failure = dressed.get(ctx).get(box);
		// (thrown in the box's own turn, so that the registry logs it with the box it belongs to)
		if (failure) throw failure;
	},

	facts(box) {
		const moved = ['--pe-adm-c', '--pe-adm-fill', '--pe-adm-label'].filter((property) => box.style.getPropertyValue(property) !== '');
		return { what: moved.length > 0 ? 'colours moved' : 'colours kept', moved };
	},
};
