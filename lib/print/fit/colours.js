/**
 * fit/colours.js: an author's own colours, kept in either tone and never unreadable on the
 * sheet. Three guards, each reading colours as the browser computes them for the edition's tone
 * (the frame sets the tone before any piece runs, so every colour read here is the tone's):
 *   - a box painted by an inline style keeps its ground, and the text on it takes the ink that
 *     shows there (data-pe-on="pale" or "deep");
 *   - text given its own colour that would not show on what lies under it is moved towards black
 *     or white, its hue kept, until it can be read (data-pe-tint, with the colour in --pe-fix);
 *   - a label of a drawing that would not show on the shape under it takes the ink that does. (A drawing that
 *     prints turned over, forms/mermaid.js's fallback while it has no twin, is read as it is drawn, before the
 *     turn: so the sheet under its bare words is the turned sheet, TURNED.)
 * Listings' tokens are left to the edition's palette, and nothing else of a drawing is touched.
 * The colour helpers and the two readings of the page (the sheet's ink, what lies under an
 * element) are exported: the listings' legend and the admonitions form use them too.
 *
 * ORDER  After the paper forms (the drawings are then the ones that print) and after fit/code.js
 *   (its marks tell the box guard which grounds belong to listings side by side).
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc.js:254-289   the colour helpers
 *   print-poc.js:647-695   the sheet's ink, painted boxes, inks
 *   print-poc.js:442-502   guardDrawings
 *
 * HOW TO CHANGE IT
 *   Where a guard acts: TEXT_MIN; how far an ink is moved: LIFT_TO; the two inks a ground can
 *   take: DARK_INK and PALE_INK. What counts as a drawing: drawingsSelector(). Every decision is
 *   logged as the step `fit:colours`. A site switches this rule off with `forms: { colours: false }`.
 */

import { isOurs } from '../page.js';

/** Under this contrast to its ground, text is not left as it is. */
const TEXT_MIN = 3;
/** An ink that is moved is moved until it stands off its ground by this much. */
const LIFT_TO = 4.5;
/** A ground or an ink at least this opaque counts; a paler one is see-through and is passed by. */
const SOLID = 0.5;
/** A drawing's label fainter than this is meant to be faint and is left alone. */
const FAINT_LABEL = 0.3;
/** How far the moved colour may go in all, in steps of 1/LIFT_STEPS of the way to black or white. */
const LIFT_STEPS = 20;

/** The two inks a ground can take: dark on a pale ground, pale on a deep one. */
export const DARK_INK = Object.freeze({ r: 20, g: 22, b: 26, a: 1 });
export const PALE_INK = Object.freeze({ r: 242, g: 244, b: 247, a: 1 });
const WHITE = Object.freeze({ r: 255, g: 255, b: 255, a: 1 });

/** The edition's custom property that holds the sheet's colour for the tone (stylesheet, _tones.scss). */
const SHEET_COLOUR = '--pe-sheet';
/** The drawing the theme follower makes of a diagram for the other tone, which the mermaid form shows. */
const DIAGRAM_TWIN = '.pe-mermaid-twin';
/** Node.DOCUMENT_POSITION_FOLLOWING: the node asked about comes after the one asking. */
const FOLLOWING = 4;
/** The box of a drawing that prints with its colours turned over (forms/mermaid.js; the stylesheet turns the drawing, _pictures.scss). */
const TURNED = '[data-pe-invert]';

// ------------------------------------------------------------------ the helpers (pure)

/**
 * A computed colour as { r, g, b, a } (0 to 255, alpha 0 to 1), or null. Chrome reports rgb() and
 * rgba(), and for a mixed colour (color-mix) color(srgb r g b / a) with parts from 0 to 1.
 */
export function rgb(text) {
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

/** A colour back as CSS text. */
export function cssRgb(colour) {
	return `rgb(${Math.round(colour.r)},${Math.round(colour.g)},${Math.round(colour.b)})`;
}

/** WCAG's relative luminance of a colour. */
export function luminance(colour) {
	const linear = (value) => {
		const v = value / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * linear(colour.r) + 0.7152 * linear(colour.g) + 0.0722 * linear(colour.b);
}

/** WCAG's contrast ratio of two colours, from 1 to 21. */
export function contrast(a, b) {
	const x = luminance(a);
	const y = luminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** A see-through colour as it looks over what lies under it. */
export function over(top, alpha, below) {
	const mix = (key) => top[key] * alpha + below[key] * (1 - alpha);
	return { r: mix('r'), g: mix('g'), b: mix('b'), a: 1 };
}

/** Which ink shows better on a ground: 'pale' names a pale ground (dark ink), 'deep' a deep one. */
export function ground(background) {
	return contrast(DARK_INK, background) >= contrast(PALE_INK, background) ? 'pale' : 'deep';
}

/** A colour moved towards black or white, its hue kept, until it stands off `background` by `min` to 1. */
export function lift(colour, background, min) {
	const towards = ground(background) === 'pale' ? 0 : 255;
	let out = colour;
	for (let step = 1; step <= LIFT_STEPS && contrast(out, background) < min; step += 1) {
		// step times the share of one step, as the prototype multiplied: the same to the last bit
		const share = step * (1 / LIFT_STEPS);
		const move = (key) => colour[key] + (towards - colour[key]) * share;
		out = { r: move('r'), g: move('g'), b: move('b'), a: 1 };
	}
	return out;
}

// ------------------------------------------------------------------ the page's colours

/**
 * The sheet's colour as the browser paints it for the edition's tone: the stylesheet's
 * --pe-sheet, resolved by a probe that is in the page for one reading. Inside apply only (it
 * needs the ledger); kept in ctx.cache under the token's text, so a second tone probes again.
 */
export function sheetInk(ctx) {
	const { win, doc, ledger, cache } = ctx;
	const value = win.getComputedStyle(doc.documentElement).getPropertyValue(SHEET_COLOUR).trim() || '#fff';
	const key = `colours:sheet:${value}`;
	if (!cache.has(key)) {
		const probe = doc.createElement('span');
		probe.setAttribute('style', `display:none;color:${value}`);
		const back = ledger.mark();
		try {
			ledger.insert(probe, doc.body);
			cache.set(key, rgb(win.getComputedStyle(probe).color) || WHITE);
		} finally {
			ledger.rollback(back);
		}
	}
	return cache.get(key);
}

/** The colour under an element: the first ground at least half opaque from it up to the text root, else the sheet. */
export function under(ctx, element, sheet) {
	for (let node = element; node && node !== ctx.text.parentElement; node = node.parentElement) {
		const background = rgb(ctx.win.getComputedStyle(node).backgroundColor);
		if (background && background.a >= SOLID) return background;
	}
	return sheet;
}

// ------------------------------------------------------------------ the guards

/**
 * Boxes painted by an inline style: the text on one that would not show takes the ink that does.
 * READ FIRST, WRITE AFTER. Every box is read before the first mark is written: a mark written between two
 * readings makes the browser reckon the page's styles anew for the next reading (a page with 160 such boxes paid
 * for 160 passes). A mark changes the ink of the box that carries it and of what that box holds, and of nothing
 * else on the page (the stylesheet's rules for data-pe-on name the marked element and, in a drawing, what it
 * holds), so only a box inside one marked before it is read again, at its turn: what it then says is what it said
 * when each box was read and marked in turn.
 */
function paintedBoxes(ctx, done) {
	const { html, katex, prism } = ctx.sel;
	const style = (element) => ctx.win.getComputedStyle(element);
	const read = (box, holder) => ({ background: rgb(style(box).backgroundColor), ink: holder && rgb(style(holder).color) });
	const found = [];
	for (const box of ctx.text.querySelectorAll(html.inlineBackground)) {
		if (isOurs(box) || box.closest(`svg, ${prism.line}`) || box.hasAttribute('data-pe-codecell')) continue;
		done.checked.boxes += 1;
		// KaTeX lays a coloured box under its text as a sibling: the pair's own table is what holds the text.
		const holder = box.matches(katex.stretchy) && box.closest(katex.inline) ? box.closest(katex.stack) : box;
		found.push({ box, holder, ...read(box, holder) });
	}
	const marked = new Set();
	const inMarked = (box) => {
		for (let node = box; node && node !== ctx.text.parentElement; node = node.parentElement) if (marked.has(node)) return true;
		return false;
	};
	for (const one of found) {
		const { box, holder } = one;
		const { background, ink } = marked.size && inMarked(box) ? read(box, holder) : one;
		if (!background || !ink || background.a < SOLID || contrast(ink, background) >= TEXT_MIN) continue;
		ctx.ledger.attr(holder, 'data-pe-on', ground(background));
		marked.add(holder);
		done.boxes.push({ el: ctx.log.el(holder), on: ground(background) });
	}
}

/** Text with its own colour that would not show on what lies under it: moved until it can be read. */
function ownInks(ctx, sheet, done) {
	const { html, prism } = ctx.sel;
	for (const element of ctx.text.querySelectorAll(html.inlineColour)) {
		if (!element.style.getPropertyValue('color') || isOurs(element) || element.closest(`svg, ${prism.line}, [data-pe-on]`)) continue;
		done.checked.inks += 1;
		const ink = rgb(ctx.win.getComputedStyle(element).color);
		if (!ink || ink.a < SOLID) continue;
		const background = under(ctx, element, sheet);
		if (contrast(ink, background) >= TEXT_MIN) continue;
		const fixed = cssRgb(lift(ink, background, LIFT_TO));
		ctx.ledger.style(element, '--pe-fix', fixed);
		ctx.ledger.attr(element, 'data-pe-tint', '');
		done.inks.push({ el: ctx.log.el(element), fix: fixed });
	}
}

/** The drawings that print: Mermaid's own, and the theme follower's drawing for the other tone. */
function drawingsSelector(sel) {
	return `${sel.mermaid.container} svg, ${DIAGRAM_TWIN} svg`;
}

/** The filled shapes of a drawing, each with its fill as it looks on the sheet. */
function shapesOf(ctx, svg, sheet) {
	const { mermaid } = ctx.sel;
	const shapes = [];
	for (const shape of svg.querySelectorAll(mermaid.shapes)) {
		if (shape.closest(mermaid.definitions)) continue;
		const style = ctx.win.getComputedStyle(shape);
		const fill = rgb(style.fill);
		const opacity = (value) => (value === '' ? 1 : Number(value));
		const alpha = fill ? fill.a * opacity(style.fillOpacity) * opacity(style.opacity) : 0;
		if (!(alpha >= SOLID) || style.display === 'none' || style.visibility === 'hidden') continue;
		const box = shape.getBoundingClientRect();
		if (box.width < 2 || box.height < 2) continue;
		shapes.push({ el: shape, fill: over(fill, Math.min(1, alpha), sheet), box });
	}
	return shapes;
}

/**
 * True when a shape holds the point (x, y) of the screen: its box first, then its own outline.
 * Where a zoomed sheet makes the two ways of measuring disagree, the box is the answer.
 */
function holds(shape, point, x, y) {
	const box = shape.box;
	if (x < box.left || x > box.right || y < box.top || y > box.bottom) return false;
	if (!point || !shape.el.isPointInFill || !shape.el.getScreenCTM) return true;
	try {
		const matrix = shape.el.getScreenCTM();
		const own = shape.el.getBBox();
		point.x = own.x;
		point.y = own.y;
		const corner = point.matrixTransform(matrix);
		if (Math.abs(corner.x - box.left) > 3 && Math.abs(corner.x - box.right) > 3) return true;
		point.x = x;
		point.y = y;
		return shape.el.isPointInFill(point.matrixTransform(matrix.inverse()));
	} catch {
		return true;
	}
}

/** A drawing's labels: its text elements, and the parts of its HTML labels that hold text of their own. */
function labelsOf(ctx, svg) {
	const { mermaid } = ctx.sel;
	const labels = [];
	for (const text of svg.querySelectorAll(mermaid.textLabel)) {
		if (text.textContent.trim()) labels.push({ el: text, ink: text.querySelector(mermaid.textRun) || text, prop: 'fill' });
	}
	for (const frame of svg.querySelectorAll(mermaid.htmlLabel)) {
		for (const part of frame.querySelectorAll(mermaid.htmlLabelParts)) {
			const own = Array.from(part.childNodes).some((child) => child.nodeType === 3 && child.nodeValue.trim());
			if (own) labels.push({ el: part, ink: part, prop: 'color', frame });
		}
	}
	return labels;
}

/**
 * What a label (whose box on the screen is `box`) stands on: inside an HTML label, its first
 * ground at least half opaque; else the last shape drawn before it that holds its centre; else
 * the sheet.
 */
function labelGround(ctx, label, box, shapes, point, sheet) {
	const x = box.left + box.width / 2;
	const y = box.top + box.height / 2;
	for (let node = label.el; label.frame && node && node !== label.frame; node = node.parentElement) {
		const own = rgb(ctx.win.getComputedStyle(node).backgroundColor);
		if (own && own.a >= SOLID) return own;
	}
	const anchor = label.frame || label.el;
	for (let i = shapes.length - 1; i >= 0; i -= 1) {
		if ((shapes[i].el.compareDocumentPosition(anchor) & FOLLOWING) && holds(shapes[i], point, x, y)) return shapes[i].fill;
	}
	return sheet;
}

/**
 * Drawings. A label that would not show on the shape it sits on takes the ink that does. Mermaid's
 * own themes leave a few such: a finished task of a Gantt chart in dark mode (pale on pale), the
 * white numbers of a tree map in light mode, a C4 diagram's labels, which keep one grey in both.
 */
function drawings(ctx, sheet, done) {
	for (const svg of ctx.text.querySelectorAll(drawingsSelector(ctx.sel))) {
		if (svg.closest('[data-pe-hide], [data-pe-skip]') || !svg.getBoundingClientRect().width) continue;
		const point = svg.createSVGPoint ? svg.createSVGPoint() : null;
		// (A drawing that prints turned over: every colour read here is the one it is drawn in, before the turn, so
		// what lies under its bare words is the sheet turned over as well. Held against the white sheet, the pale
		// words of a drawing made for the dark mode were given dark ink, and the turn made that pale again: on paper
		// 24 words of three diagrams of one page stood pale grey on white.)
		const bare = svg.closest(TURNED) ? { r: 255 - sheet.r, g: 255 - sheet.g, b: 255 - sheet.b, a: sheet.a } : sheet;
		const shapes = shapesOf(ctx, svg, bare);
		for (const label of labelsOf(ctx, svg)) {
			if (label.el.closest('[data-pe-on]')) continue;
			done.checked.labels += 1;
			const ink = rgb(ctx.win.getComputedStyle(label.ink)[label.prop]);
			const box = label.el.getBoundingClientRect();
			if (!ink || ink.a < FAINT_LABEL || box.width < 1) continue;
			const background = labelGround(ctx, label, box, shapes, point, bare);
			if (contrast(ink, background) >= TEXT_MIN) continue;
			ctx.ledger.attr(label.el, 'data-pe-on', ground(background));
			done.labels.push({ el: ctx.log.el(label.el), on: ground(background) });
		}
	}
}

export default {
	id: 'colours',
	order: 60,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const done = { boxes: [], inks: [], labels: [], checked: { boxes: 0, inks: 0, labels: 0 } };
		const sheet = sheetInk(ctx);
		paintedBoxes(ctx, done);
		ownInks(ctx, sheet, done);
		drawings(ctx, sheet, done);
		ctx.log.step('fit:colours', ctx.win.performance.now() - started, { sheet: cssRgb(sheet), ...done });
	},
};
