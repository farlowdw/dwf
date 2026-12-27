/**
 * boxPage.mjs: pages with boxes of the site's own (a card, a tinted box: ../measure/siteBoxes.js), laid out by hand, and
 * the picture of a cut box's frame read back as data: for box-frames.test.mjs, box-guards.test.mjs and
 * bfc-boxes.test.mjs. The page itself is t6-sheets.mjs's: a sheet is 900 px tall, on(sheet, top, bottom) is a box's piece
 * on a sheet (from 0). What is here is what these tests need besides: boxes that answer for their style as they do in a
 * browser, with and without the mark, and the page most of the tests start from (cut).
 *
 * WHAT IT GIVES
 *   layersOf(paint)      a picture as data: { top, height, fill, rule } a layer. fill: { rx, ry, colour } or null; rule:
 *                        { x, y, rx, ry, lessWide, lessHigh, colour, width } or null
 *   placesOf(paint)      where its frames stand: [top, height] a layer
 *   lookOf(look)         a box's computed style: { rule, radius, line, ground } for its rule, its corners, its rule's
 *                        colour and its fill, and anything else by the name a computed style has for it
 *   pageOf(build)        a page of what build(tools) gives. Tools: box(look, pieces, ...inside), a box of the site's own;
 *                        kid(css, pieces, ...inside), any other element (css.tag: its tag); words(...pieces), a
 *                        paragraph; part(element, '::before', css), what a part of an element's own is drawn with; doc,
 *                        view. An element nobody gives a piece has no box, as one that is hidden. In a box's look besides:
 *                        `after` (the content of its ::after), `before` (its ::before's style), `marked` (what it shows
 *                        while it carries the mark in place of what the mark gives it)
 *                        The page: t6-sheets.mjs's view with ctx, box, boxes, read(), paint(box, look), before
 *   frameOf(page, box)   what a box (the page's first, if none is said) is given in one round: { look, places, inset }, or
 *                        null where it is left as it was; places(page, box) its places alone
 *   cut(options)         CUT (below); early(foot, under) the frames such a box gets; closedAt(page) how far down sheet 1
 *                        its first frame is closed
 *   nested(options)      a box in a box
 *   settled()            the whole settle over a page with such a box
 *
 * AS IN A BROWSER
 *   A box that carries the mark says that it is placed (relative), that it has an ::after, and that its rule and its fill
 *   are transparent, but for as long as it is told to show them (MARKS.boxLooked). Its `width` is the width of what it
 *   holds, or of the box itself where its style counts so (box-sizing). Its offsetWidth is the width of all its pieces'
 *   columns together: Chrome gives that for a box in pieces. It repeats its rule and its padding on every sheet
 *   (box-decoration-break: clone), as the edition's stylesheet has every box of the site's.
 *
 * HOW TO CHANGE IT
 *   A new thing the engine asks of a box's style goes into lookOf() with the value a plain card has; a new form of the
 *   picture into drawingOf(), whole: a drawing it does not know fails the test that meets it.
 */

import assert from 'node:assert/strict';
import { MARKS, planBreaks, readBreaks } from '../measure/breaks.js';
import { settle } from '../measure/settle.js';
import { SITE } from '../measure/siteBoxes.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { paperView, stepsOf } from './t2-paper.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

export const LINE = 'rgb(220, 226, 232)';
export const TINT = 'rgb(240, 246, 252)';
export const CLEAR = 'rgba(0, 0, 0, 0)';

/** The box's colours as the site gives them in its dark tone. */
export const DARK = Object.freeze({ line: 'rgb(44, 59, 75)', ground: 'rgb(27, 36, 45)' });

export const SIDES = Object.freeze(['Top', 'Right', 'Bottom', 'Left']);
export const CORNERS = Object.freeze(['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft']);

/** The look of the box most tests start from, as the mark says it: a hairline, corners of 12 px, no fill. */
export const HAIR = `1|12|${LINE}|none`;

// ---------------------------------------------------------------- the picture, read back

const NUMBER = '(-?[\\d.]+)';
const FILL = `<rect width='100%' height='100%' rx='${NUMBER}' ry='${NUMBER}' fill='([^']*)'/>`;
const RULE = `<rect x='${NUMBER}' y='${NUMBER}' rx='${NUMBER}' ry='${NUMBER}' style='width:calc\\(100% - ${NUMBER}px\\);height:calc\\(100% - ${NUMBER}px\\)' fill='none' stroke='([^']*)' stroke-width='${NUMBER}'/>`;
const DRAWING = new RegExp(`^<svg xmlns='http://www\\.w3\\.org/2000/svg'>(${FILL})?(${RULE})?</svg>$`);

/** One frame's drawing as data: its fill, out to the frame's outer edge, and over it its rule, along the rule's middle. */
export function drawingOf(svg) {
	const parts = DRAWING.exec(svg);
	assert.ok(parts, `a fill, a rule over it, and nothing else: ${svg}`);
	const [, filled, fillRx, fillRy, ground, ruled, x, y, rx, ry, lessWide, lessHigh, colour, width] = parts;
	return {
		fill: filled ? { rx: Number(fillRx), ry: Number(fillRy), colour: ground } : null,
		rule: ruled ? { x: Number(x), y: Number(y), rx: Number(rx), ry: Number(ry), lessWide: Number(lessWide), lessHigh: Number(lessHigh), colour, width: Number(width) } : null,
	};
}

/** A box's picture as data: { top, height, fill, rule } a layer. */
export function layersOf(paint) {
	if (paint === '') return [];
	return paint.split(/, (?=url\()/).map((layer) => {
		const parts = /^url\("data:image\/svg\+xml,([^"\s#]+)"\) 0 (-?[\d.]+)px \/ 100% (-?[\d.]+)px no-repeat$/.exec(layer);
		assert.ok(parts, `a layer as wide as the box, at a place of its own: ${layer}`);
		return { top: Number(parts[2]), height: Number(parts[3]), ...drawingOf(decodeURIComponent(parts[1])) };
	});
}

/** Where each frame of a picture stands: [top, height] a layer. */
export const placesOf = (paint) => layersOf(paint).map(({ top, height }) => [top, height]);

// ---------------------------------------------------------------- pages laid out by hand

/** A box's computed style (see the header). */
export function lookOf({ rule = 1, radius = '12px', line = LINE, ground = CLEAR, ...more } = {}) {
	const css = {
		position: 'static', overflowX: 'visible', overflowY: 'visible', backgroundColor: ground, backgroundImage: 'none', backgroundClip: 'border-box',
		borderImageSource: 'none', outlineStyle: 'none', outlineWidth: '0px', boxShadow: 'none', contain: 'none', contentVisibility: 'visible',
		boxSizing: 'content-box', paddingTop: '16px', paddingRight: '16px', paddingBottom: '16px', paddingLeft: '16px',
		boxDecorationBreak: 'clone', webkitBoxDecorationBreak: 'clone',
	};
	for (const side of SIDES) Object.assign(css, { [`border${side}Width`]: `${rule}px`, [`border${side}Style`]: rule > 0 ? 'solid' : 'none', [`border${side}Color`]: line });
	for (const corner of CORNERS) css[`border${corner}Radius`] = radius;
	return { ...css, ...more };
}

/** What a box's style says of its width: of what it holds, or of all of it (box-sizing). */
function widthOf(element, own) {
	const [first] = element.rects;
	const around = own.boxSizing === 'border-box' ? 0 : ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, name) => sum + Number.parseFloat(own[name]), 0);
	return first ? `${first.width - around}px` : 'auto';
}

/** See the header. Returns the view with `ctx`, `boxes` (the site's own, in the page's order), `box` (the first of them), `before` (the page as text), paint(box, look), and read(plan, api), which gives what a round of the settle would: { plan, seen }. */
export function pageOf(build) {
	const view = laidView();
	const { doc, win, text } = view;
	text.textContent = '';
	const parts = new Map();
	const styled = win.getComputedStyle;
	win.getComputedStyle = (element, which) => {
		if (!which) return styled(element);
		if (which === '::after' && element.hasAttribute(MARKS.boxed)) return { content: '""', position: 'absolute' };
		return { content: 'none', position: 'static', ...(parts.get(element) || {})[which] };
	};
	const part = (element, which, css) => {
		parts.set(element, { ...(parts.get(element) || {}), [which]: css });
		return element;
	};
	const kid = (css, pieces, ...inside) => view.css(place(h(doc, css.tag || 'div', {}, ...inside), ...pieces), css);
	const words = (...pieces) => place(h(doc, 'p', {}, 'A line of words.'), ...pieces);
	const looks = new Map();
	const box = ({ tag = 'article', after, before, marked = {}, ...look }, pieces, ...inside) => {
		const element = place(h(doc, tag, { [SITE.box]: 'floor' }, ...inside), ...pieces);
		if (after !== undefined) part(element, '::after', { content: after });
		if (before) part(element, '::before', before);
		const own = { width: undefined, ...lookOf(look) };
		looks.set(element, own);
		Object.defineProperty(element, 'offsetWidth', { configurable: true, get: () => (element.rects.length ? element.rects.at(-1).right - element.rects[0].left : 0) });
		const carries = () => element.hasAttribute(MARKS.boxed);
		const clear = () => carries() && !element.hasAttribute(MARKS.boxLooked);
		/** What the box says of one thing: what the mark gives it while it carries it, unless the test says it keeps something else. */
		const says = (name, byMark, isOn = carries) => () => (isOn() ? marked[name] ?? byMark : own[name]);
		const css = Object.fromEntries(Object.keys(own).map((name) => [name, () => own[name]]));
		Object.assign(css, { width: () => own.width ?? widthOf(element, own), position: says('position', 'relative'), backgroundColor: says('backgroundColor', CLEAR, clear) });
		for (const side of SIDES) css[`border${side}Color`] = says(`border${side}Color`, CLEAR, clear);
		return view.css(element, css);
	};
	const paint = (element, look) => Object.assign(looks.get(element), lookOf(look));
	for (const one of [build({ box, kid, words, part, doc, view })].flat()) text.appendChild(one);
	const ctx = view.contextFor({ paper: 'letter', holes: 'off', toc: 'off' });
	const boxes = text.querySelectorAll(`[${SITE.box}]`);
	const read = (plan = planBreaks(ctx), api = sheetsApi({ sheets: 5 })) => ({ plan, seen: readBreaks(ctx, plan, api, false) });
	return { ...view, ctx, boxes, box: boxes[0], read, paint, before: pageText(doc) };
}

/** What a page's first box (or another of them) is given in one round: { look, places, inset }, or null where it is left as it was. */
export function frameOf(page, box = page.box, api = undefined) {
	const frame = page.read(undefined, api).seen.boxes.get(box);
	if (!frame) return null;
	assert.deepEqual(Object.keys(frame).sort(), ['inset', 'look', 'paint']);
	return { look: frame.look, places: placesOf(frame.paint), inset: frame.inset };
}

/** Where the frames of a page's first box (or another of them) stand, or null. */
export const places = (page, box, api) => {
	const frame = frameOf(page, box, api);
	return frame && frame.places;
};

/** The room under the last block of the box in CUT: its padding and its rule. */
export const UNDER = 16 + 1;

/**
 * CUT: a box from 500 px down sheet 1 to its foot (400 px of it) and 300 px down sheet 2, with a padding of 16 px and a
 * rule of 1. Two paragraphs stand on sheet 1, the second one down to `foot`; the picture that was too tall for the rest
 * stands on sheet 2, UNDER px over the box's end. `more(tools)`: what stands in the box after the second paragraph, before
 * the picture. `look`: what the box looks like where it is not lookOf()'s. `wrap(inside, tools)`: what it holds, set anew.
 */
export const cut = ({ foot = 700, more = () => [], look = {}, wrap = (inside) => inside } = {}) => pageOf((tools) => tools.box(
	look,
	[on(0, 500, SHEET), on(1, 0, 300)],
	...wrap([tools.words(on(0, 517, 600)), tools.words(on(0, 612, foot)), ...[more(tools)].flat(), tools.kid({ tag: 'figure' }, [on(1, 17, 300 - UNDER)])], tools),
));

/** The frames of a box as in CUT whose last block on sheet 1 ends at `foot`: the first ends UNDER px below it, the second is whole. */
export const early = (foot, under = UNDER) => [[0, foot + under - 500], [400, 300]];

/** Says anew where the blocks of a page made by cut() stand: the last one on sheet 1 down to `foot`. */
export const relay = (page, foot) => place(page.box.children[1], on(0, 612, foot));

/** How far down sheet 1 the frame of a page's first box is closed there, or the sheet's foot where it is left as it was. */
export const closedAt = (page) => {
	const at = places(page);
	return at ? 500 + at[0][1] : SHEET;
};

/** What a box says that takes no room of its own at a cut: no rule and no padding over and under what it holds. */
export const OPEN = Object.freeze({ rule: 0, ground: TINT, paddingTop: '0px', paddingBottom: '0px' });

/**
 * A box of the site's own in another, both over sheets 1 and 2: the outer one from 400 px down sheet 1, its end 21 px
 * under the inner one's; the inner one from 500, its end 9 px under its last block. The last block on sheet 1 ends at
 * `foot`. The outer one is a tint and nothing more (OPEN): one that has a rule or a padding leaves what stands in it
 * alone (breaks.js > cloneAround). `inner`, `outer`: what the two look like where it is not that; `runs`: that block runs
 * on over the foot.
 */
export const nested = ({ foot = 700, inner = {}, outer = {}, runs = false } = {}) => pageOf(({ box, words }) => box(
	{ ...OPEN, ...outer },
	[on(0, 400, SHEET), on(1, 0, 330)],
	words(on(0, 421, 488)),
	box({ rule: 3, radius: '8px', ground: TINT, ...inner }, [on(0, 500, SHEET), on(1, 0, 309)], words(on(0, 509, foot), ...(runs ? [on(1, 9, 30)] : [])), words(on(1, 40, 300))),
));

// ---------------------------------------------------------------- the whole settle

/**
 * The whole settle over a page with such a box (t2-paper.mjs lays it out: a sheet is 400 px): eight lines, the box with
 * three lines, a picture too tall for the rest of sheet 1 and a line more. stay(options, look, told) is one visit to the
 * edition: what the count says, and what the box carries at its end. `look`: what the box looks like where it is not a
 * hairline in the tone's own colour. `told`: a list; the layout is then kept for the preview, and what it is told of goes
 * in there. A page of cut() made before it goes on standing; one made after it is laid out anew.
 */
export function settled() {
	// (both layouts teach the fake DOM's one kind of element where it is, and t2-paper.mjs leaves alone one that knows:
	// the lesson of the pages above is taken off here, and is given again with the next of them)
	const element = Object.getPrototypeOf(laidView().doc.body);
	for (const name of ['getClientRects', 'getBoundingClientRect', 'cloneNode']) delete element[name];
	const view = paperView([{ p: 8 }, { quote: [{ p: 3 }, { pic: 300 }, { p: 1 }] }, { end: true }]);
	const { doc, win } = view;
	// (a container of blocks that is no quotation: a quotation's bar is another matter, breaks.js > the cut rules)
	const quote = view.block(1);
	const box = h(doc, 'div', { class: 'pe-land-body', [SITE.box]: 'floor' }, ...Array.from(quote.childNodes));
	quote.parentElement.insertBefore(box, quote);
	quote.parentElement.removeChild(quote);
	const styled = win.getComputedStyle;
	let shown = { line: LINE };
	win.getComputedStyle = (one, part) => {
		if (part) return { content: one.hasAttribute(MARKS.boxed) && part === '::after' ? '""' : 'none', position: 'static' };
		if (one !== box) return styled(one);
		const carries = one.hasAttribute(MARKS.boxed);
		const clear = carries && !one.hasAttribute(MARKS.boxLooked);
		return { ...styled(one), ...lookOf({ ...shown, line: clear ? CLEAR : shown.line }), ...(carries ? { position: 'relative' } : {}) };
	};
	const page = pageText(doc);
	return (options = {}, look = {}, told = null) => {
		shown = { line: options.tone === 'dark' ? DARK.line : LINE, ...look };
		const ctx = view.enter({ holes: 'off', ...options });
		const kept = (one, asked) => {
			const layout = view.standing(one, asked);
			return { ...layout, keep(boxes, write) {
				if (boxes.length) told.push({ boxes: boxes.filter((el) => el === box).length, before: box.getAttribute(MARKS.boxed) });
				return layout.keep(boxes, write);
			} };
		};
		const { sheets, again } = told ? settle(ctx, { standing: kept, show: true }) : settle(ctx, { standing: view.standing });
		const frames = layersOf(box.style.getPropertyValue(MARKS.boxProperty));
		const said = { sheets, again, mark: box.getAttribute(MARKS.boxed), drawn: frames.map((frame) => frame.rule && frame.rule.colour), at: frames.map((frame) => [frame.top, frame.height]), told: stepsOf(view, 'again').at(-1) || null };
		ctx.ledger.restore();
		assertSame(pageText(doc), page, 'and the page is left as it was');
		return said;
	};
}
