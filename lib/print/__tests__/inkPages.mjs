/**
 * inkPages.mjs: pages of many shapes, made from a seed and laid on sheets, and what a reader who passes over nothing
 * finds on them. For the tests of the two readers that pass over what stands above the foot they know
 * (../measure/above.js): the look for holes (../measure/holes.js > lookAt) and the look for where a cut rule ends
 * (../measure/breaks.js > ruleEnds). What they learn is to be what reading everything tells.
 *
 * THE PAGES are poured: block under block down a sheet, a line that finds no room opens the next one, and any block, however
 * deep it stands, may be told to begin on the next sheet, so that a sheet ends wherever it ends, as on paper. A box that
 * goes on over a sheet's edge is drawn to the foot of the sheet it leaves. The sheets are t6-sheets.mjs's: SHEET px tall,
 * PITCH px from one to the next; the page itself stands `lift` px off the window's top. In them, on purpose, is what a
 * reader who takes the last thing for the lowest gets wrong (`shapes` counts how often each decides a sheet):
 *   beside    things set side by side (a table's cells, boxes in a row), the tallest of them anywhere in the row;
 *   hangs     a part out of the flow, or what a box too short for it holds: it hangs out under its box and under those
 *             around it, and their scroll sizes say so, as a browser's do;
 *   ties      a line of several texts that all end it (a word in bold, a link), of which the first is the sheet's lowest;
 *   pictures  pictures, drawings with words in them, rules and displayed formulas, among the text;
 *   nothing   a sheet with nothing on it;
 *   placed    (every other page: an even seed) a part that is drawn out of its place, in a block's tag set in a line of
 *             words, far below the boxes that hold it and above them: no size of theirs says so. The layout's walk notes
 *             such a part and such a block, and its readers go by the notes (../measure/above.js > looseOf): the page's
 *             `api.loose` is made of them, on every other of these pages with the notes in the order a walk made from
 *             the one before can have them, the last first;
 * and, everywhere: type taller than its line, which reaches a few px under the box it stands in, less than EDGE (REACH),
 * and tells nobody; a formula's copy for a screen reader, which is not drawn; white space; boxes with no box of their own;
 * parts that are not shown; boxes in boxes over two sheets and three.
 *
 * WHAT IT GIVES
 *   inkPage(seed, options)   the page: t6-sheets.mjs's view with { ctx, api, sheets, lift, reads, shapes }.
 *                            reads(): the texts read since it was last asked. `sheets`: about how many.
 *   readAll(page)            the full reading for the holes: for each sheet its lowest ink, { bottom, height, node, by }: how
 *                            far down the sheet it ends (px), the text it is (null: a picture) and all the elements whose
 *                            words end there; nothing for a sheet with no ink
 *   feetOf(box, without)     the full reading for a cut rule: the box's pieces with the foot of what it shows on each, as
 *                            cutPaint() takes them; `without`: an element that draws nothing where it stands (a rule at
 *                            a sheet's edge) and is left out
 *   textsOf(page, box)       every text of the page (or of one box) a reader may read: with words, shown or not, none that
 *                            is silent
 *   LEADS                    px from a sheet's lowest type to the foot of its line, at least. How many more is each element's
 *                            own (LEADS_APART), so the room a hole is told with names the element its lowest text is in
 *   EDGES_MOST               px a box may end under its last ink, at most: less than LEADS, so that no box's end hides that
 *
 * HOW TO CHANGE IT
 *   A new shape is a function beside the others, with its place in KINDS. It must do what a browser does: a box holds what
 *   is in it, but for the type's reach, or its scroll sizes say how far it does not (what stands out of the flow is pushed
 *   onto `open`, for every box around it). A shape of which a browser's scroll sizes say nothing belongs into a test of its
 *   own, by hand, but where the walk notes it (placed). Then look at `shapes` again: a shape that never decides a sheet
 *   proves nothing. One that only some seeds are to have is left out of KINDS for the others, whose pages stay as they were.
 */

import { inkLeaves, looseOf } from '../measure/above.js';
import { h } from './fakeDom.mjs';
import { laidView, on, PITCH, place, SHEET, sheetsApi } from './t6-sheets.mjs';

export const LEADS = 80;
export const EDGES_MOST = 60;
const LEADS_APART = 9;

/** How far type may reach under the box it stands in, px, with no size that says so: less than above.js's EDGE. */
export const REACH = 15;

/** The sheet a rect stands on, from 0. */
const sheetOf = (r) => Math.floor(r.left / PITCH);

/** Numbers from 0 to 1 that are the same ones for the same seed, on every machine. */
export function seeded(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

/** See the header. */
export function inkPage(seed, { sheets: about = 8 } = {}) {
	const view = laidView();
	const { doc, win, text, article } = view;
	const random = seeded(seed);
	const chance = (share) => random() < share;
	const some = (least, most) => least + Math.floor(random() * (most - least + 1));
	const quarters = (least, most) => some(least * 4, most * 4) / 4;
	const oneOf = (list) => list[some(0, list.length - 1)];
	const lift = oneOf([0, 57.25, -310.5]);

	// where the page has come to, how far down this sheet goes, and across which part of it
	let at = { sheet: 0, y: 0 };
	let goal = SHEET;
	let band = { left: 0, width: 600 };
	// (true in what is set side by side or out of the flow: nothing in there goes over to the next sheet)
	let whole = false;
	// what hangs out, for each box that is open: { sheet, bottom }
	const open = [[]];
	const hung = new Map();

	const piece = (sheet, top, bottom) => on(sheet, lift + top, lift + bottom, band);
	const add = (node, r) => place(node, ...(node.rects || []), r);

	/** On to the next sheet, now and then to the one after it. */
	const turn = () => {
		at = { sheet: at.sheet + (chance(0.07) ? 2 : 1), y: 0 };
		goal = chance(0.15) ? SHEET : quarters(20, SHEET - 200);
	};
	const fits = (tall) => {
		if (at.y + tall > SHEET && !whole) turn();
		return at.y + tall <= SHEET;
	};
	/** True where one more block, item or row may begin: on the next sheet, once this one goes no further down. */
	const next = (room = 20) => {
		if (!whole && (at.y >= goal || at.y > SHEET - room)) turn();
		return at.y <= SHEET - room;
	};

	/** A box's sizes as a browser tells them: whole px, and what hangs out under its last piece counted. */
	const measure = (element) => {
		const last = element.rects.at(-1);
		const tall = element.rects.reduce((sum, r) => sum + r.height, 0);
		const under = Math.max(0, ...hung.get(element).filter((one) => one.sheet === sheetOf(last)).map((one) => lift + one.bottom - last.bottom));
		Object.assign(element, { clientWidth: Math.round(last.width), scrollWidth: Math.round(last.width), clientHeight: Math.round(tall), scrollHeight: Math.round(tall + under) });
	};
	/** Closes a box that began at `from` and ends where the page has come to: its pieces, and what hangs out of it and of the box around it. */
	const close = (element, from) => {
		const pieces = [];
		for (let sheet = from.sheet; sheet <= at.sheet; sheet += 1) pieces.push(piece(sheet, sheet === from.sheet ? from.y : 0, sheet === at.sheet ? at.y : SHEET));
		place(element, ...pieces);
		const mine = open.pop();
		hung.set(element, mine);
		open.at(-1).push(...mine);
		measure(element);
		return element;
	};
	const box = (tag, attributes, fill, edge = chance(0.4) ? some(1, 8) : 0) => {
		const element = h(doc, tag, attributes);
		const from = at;
		open.push([]);
		at = { ...at, y: Math.min(SHEET, at.y + edge) };
		fill(element);
		at = { ...at, y: Math.min(SHEET, at.y + edge) };
		return close(element, from);
	};

	// ------------------------------------------------------------ lines

	let elements = 0;
	const led = new Set();
	/** An element that holds words has a leading of its own (LEADS; no type here is taller than 40 px). */
	const withLead = (element) => {
		if (led.has(element)) return;
		led.add(element);
		elements += 1;
		view.css(element, { lineHeight: `${2 * (LEADS + LEADS_APART * (elements % 23)) + 40}px` });
	};
	const write = (into, words = 'words') => {
		const node = doc.createTextNode(words);
		into.appendChild(node);
		withLead(into);
		return node;
	};
	/** One text of a line, or a formula: { stands(r): sets it down on a line, low: px it ends lower than the line's type, once: on one line only }. */
	const run = (into) => {
		const kind = some(1, 11);
		if (kind <= 5) {
			const node = write(into);
			return { low: 0, stands: (r) => add(node, r) };
		}
		if (kind === 6) {
			const copy = h(doc, 'span', { class: 'katex-mathml' });
			const drawn = h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' });
			const base = h(doc, 'span', { class: 'base' });
			const [read, sign, index] = [write(copy), write(base), write(base)];
			drawn.appendChild(base);
			const formula = h(doc, 'span', { class: 'katex' }, copy, drawn);
			into.appendChild(formula);
			return { low: 0, once: true, stands: (r) => {
				add(read, { ...r, bottom: r.bottom + 6, height: r.height + 6 });
				add(sign, r);
				add(index, { ...r, top: r.top + 3, bottom: r.bottom + 3 });
				for (const one of [copy, drawn, base, formula]) add(one, r);
			} };
		}
		const tag = oneOf(['strong', 'em', 'a', 'code', 'span', 'sub']);
		const outer = h(doc, tag);
		const inner = chance(0.3) ? h(doc, 'em') : null;
		into.appendChild(outer);
		if (inner) outer.appendChild(inner);
		const node = write(inner || outer);
		return { low: { code: -1.5, sub: 4 }[tag] || 0, stands: (r) => [node, outer, inner].filter(Boolean).forEach((one) => add(one, r)) };
	};
	/** Lines of words in a box: each is one text or several, and a text may go on over some lines. */
	const words = (into, most = 9) => {
		const tall = quarters(12, 26);
		const type = quarters(8, tall + 2 * (REACH - 8));
		let last = null;
		for (let line = some(1, most); line > 0 && fits(tall); line -= 1) {
			const middle = at.y + tall / 2;
			const parts = oneOf([1, 1, 1, 2, 2, 3]);
			const outer = band;
			for (let part = 0; part < parts; part += 1) {
				if (!last || last.once || part > 0 || chance(0.3)) last = run(into);
				band = { left: outer.left + (outer.width / parts) * part, width: outer.width / parts };
				const r = piece(at.sheet, middle - type / 2 + last.low, middle + type / 2 + last.low);
				last.stands(r);
				// (white space of the page's own code has a box in its line, and no ink)
				if (chance(0.08)) {
					add(write(into, ' \n '), r);
					last = null;
				}
			}
			band = outer;
			at = { ...at, y: at.y + tall };
		}
	};

	// ------------------------------------------------------------ blocks

	/** A box's blocks, one under the other: the next one may be told to begin on the next sheet. */
	const blocks = (into, depth, most = 4) => {
		for (let left = some(1, most); left > 0 && next(whole ? 60 : 20); left -= 1) {
			const [, , make] = KINDS.find(([share, deepest]) => depth <= deepest && band.width > 150 && chance(share)) || KINDS.at(-1);
			make(into, depth);
		}
	};
	const put = (into, element) => into.appendChild(element);
	const ruled = (element) => view.css(element, { borderLeftStyle: 'solid', borderLeftWidth: '3px', borderLeftColor: 'rgb(9, 90, 180)' });

	const paragraph = (into) => put(into, box('p', {}, (p) => words(p), 0));
	const bare = (into) => words(into, 3);
	const division = (into, depth) => put(into, box('div', {}, (one) => blocks(one, depth + 1)));
	const quotation = (into, depth) => put(into, ruled(box('blockquote', {}, (one) => blocks(one, depth + 1, 5))));
	const list = (into, depth) => {
		const item = (li) => (chance(0.6) ? words(li, 4) : blocks(li, depth + 1, 2));
		put(into, box(oneOf(['ul', 'ol']), {}, (one) => {
			for (let left = some(1, 4); left > 0 && next(30); left -= 1) put(one, box('li', {}, item, 0));
		}));
	};
	const dropdown = (into, depth) => put(into, ruled(box('details', { open: '' }, (one) => {
		put(one, box('summary', {}, (title) => words(title, 1), 0));
		put(one, box('div', { class: 'collapsibleContent_x1' }, (inside) => blocks(inside, depth + 1, 5)));
	})));
	const tabs = (into, depth) => {
		const panel = (one) => blocks(one, depth + 1, 3);
		const panels = (all) => {
			for (let left = some(1, 3); left > 0 && next(30); left -= 1) put(all, ruled(box('div', { role: 'tabpanel' }, panel)));
		};
		put(into, box('div', { class: 'tabs-container' }, (one) => put(one, box('div', {}, panels, 0))));
	};
	/** A listing: lines of many short texts. */
	const listing = (into) => {
		const tall = quarters(11, 18);
		const line = (row) => {
			const r = piece(at.sheet, at.y, at.y + tall);
			for (let token = some(1, 6); token > 0; token -= 1) {
				const word = h(doc, 'span', { class: 'token plain' });
				add(write(word), r);
				put(row, add(word, r));
			}
			at = { ...at, y: at.y + tall };
		};
		const lines = (code) => {
			for (let left = some(1, 26); left > 0 && fits(tall); left -= 1) put(code, box('span', { class: 'token-line' }, line, 0));
		};
		const nested = [['div', { class: 'codeBlockContent_x1' }], ['pre', {}], ['code', {}]];
		const inside = (parent, depth = 0) => {
			if (depth === nested.length) lines(parent);
			else put(parent, box(...nested[depth], (one) => inside(one, depth + 1), 0));
		};
		put(into, box('div', { class: 'language-text theme-code-block' }, (block) => inside(block)));
	};

	/** Things set side by side, each as tall as what it holds; `level`: all as tall as the tallest, as a table's cells are. */
	const beside = (element, tag, depth, level) => {
		if (at.y > SHEET - 160 && !whole) turn();
		const was = { band, whole };
		const from = at;
		const count = some(2, 3);
		const cells = [];
		let low = from.y;
		whole = true;
		open.push([]);
		for (let one = 0; one < count; one += 1) {
			band = { left: was.band.left + (was.band.width / count) * one, width: was.band.width / count - 8 };
			at = from;
			const cell = box(tag, {}, (inside) => (chance(0.5) ? words(inside, 5) : blocks(inside, depth + 1, 2)));
			low = Math.max(low, at.y);
			cells.push([cell, band]);
			put(element, cell);
		}
		at = { ...from, y: low };
		for (const [cell, own] of level ? cells : []) {
			band = own;
			place(cell, piece(from.sheet, from.y, low));
			measure(cell);
		}
		({ band, whole } = was);
		return close(element, from);
	};
	const boxesInARow = (into, depth) => put(into, beside(h(doc, 'div', { class: 'abreast' }), 'div', depth, chance(0.5)));
	const table = (into, depth) => put(into, box('table', {}, (one) => {
		if (chance(0.5)) put(one, box('thead', {}, (head) => put(head, beside(h(doc, 'tr'), 'th', 9, true)), 0));
		put(one, box('tbody', {}, (body) => {
			for (let left = some(1, 5); left > 0 && next(70); left -= 1) put(body, beside(h(doc, 'tr'), 'td', depth, true));
		}, 0));
	}, 0));

	/** What stands out of the flow, over what is beside it: what follows does not make room for it, and its box does not hold it. */
	const floating = (into, depth) => {
		const was = { at, band, whole };
		const top = Math.max(0, at.y - some(0, 90));
		if (top < SHEET - 90) {
			at = { ...at, y: top };
			band = { left: band.left + band.width / 2, width: band.width / 2 };
			whole = true;
			const element = box(oneOf(['div', 'aside', 'figure']), { class: 'hangs' }, (one) => (chance(0.3) ? picture(one) : blocks(one, depth + 1, 3)));
			open.at(-1).push({ sheet: at.sheet, bottom: at.y });
			put(into, element);
		}
		({ at, band, whole } = was);
		if (chance(0.7)) paragraph(into);
	};
	/** A box shorter than what it holds: what follows stands over the rest of it. */
	const tooShort = (into, depth) => {
		if (at.y > SHEET - 160 && !whole) turn();
		const was = whole;
		const from = at;
		const element = h(doc, 'div', { class: 'hangs' });
		whole = true;
		open.push([]);
		blocks(element, depth + 1, 3);
		open.at(-1).push({ sheet: at.sheet, bottom: at.y });
		at = { ...from, y: from.y + Math.round((at.y - from.y) * random()) };
		whole = was;
		put(into, close(element, from));
	};
	/** An element with no box of its own: its blocks stand in the box around it. */
	const boxless = (into, depth) => {
		const element = h(doc, 'div', { class: 'contents' });
		blocks(element, depth + 1, 3);
		put(into, element);
	};
	const unseen = (into) => put(into, h(doc, 'div', { hidden: '' }, h(doc, 'p', {}, 'Not shown.')));
	/** A block of words that ends in a block's tag set in a line, with a part in it that is drawn anywhere on the sheet: no box around it says where. */
	const placed = (into) => put(into, box('div', {}, (one) => {
		words(one, 3);
		const from = at;
		// (what is set in a line has the line's own box and no sizes at all)
		const inLine = (tag) => Object.assign(view.css(h(doc, tag, { class: 'in-line' }), { display: 'inline' }), { clientWidth: 0, scrollWidth: 0, clientHeight: 0, scrollHeight: 0 });
		const line = inLine(oneOf(['div', 'section']));
		words(line, 1);
		const own = piece(at.sheet, at.sheet === from.sheet ? from.y : 0, at.y);
		put(one, add(line, own));
		const holder = chance(0.3) ? put(line, add(inLine('p'), own)) : line;
		const moved = view.css(h(doc, oneOf(['span', 'div', 'figure']), { class: 'placed' }), oneOf([{ position: 'absolute' }, { position: 'fixed' }, { position: 'relative', left: '12px' }, { transform: 'matrix(1, 0, 0, 1, 0, 40)' }, { marginLeft: '-20px' }]));
		const tall = quarters(12, 40);
		const top = quarters(0, SHEET - 41);
		const r = piece(at.sheet, top, top + tall);
		add(write(moved), r);
		hung.set(add(moved, r), []);
		measure(moved);
		put(holder, moved);
		if (chance(0.5)) words(line, 1);
	}, 0));

	const picture = (into) => {
		const tall = Math.min(quarters(20, 280), SHEET - 10 - (whole ? at.y : 0));
		if (!fits(tall)) return;
		const r = piece(at.sheet, at.y, at.y + tall);
		const kind = some(1, 5);
		if (kind === 1) {
			// (a drawing, its words in its own scale: some in a box of the page's)
			const label = h(doc, 'div');
			const drawing = h(doc, 'svg', {}, h(doc, 'text'), h(doc, 'g', {}, h(doc, 'foreignobject', {}, label)));
			const low = piece(at.sheet, at.y + tall - 14, at.y + tall + some(-6, 6));
			add(write(drawing.firstElementChild), low);
			add(write(label), low);
			hung.set(add(label, low), []);
			measure(label);
			put(into, add(drawing, r));
		} else put(into, add(h(doc, ['img', 'canvas', 'hr', 'img'][kind - 2]), r));
		at = { ...at, y: at.y + tall };
	};
	const figure = (into) => put(into, box('figure', {}, (one) => {
		picture(one);
		if (chance(0.5)) put(one, box('figcaption', {}, (caption) => words(caption, 2), 0));
	}));
	/** A displayed formula: signs at many heights in one box, which moves whole. */
	const formula = (into) => {
		const tall = quarters(28, 130);
		if (!fits(tall)) return;
		put(into, box('span', { class: 'katex-display' }, (display) => {
			const [copy, base] = [h(doc, 'span', { class: 'katex-mathml' }), h(doc, 'span', { class: 'base' })];
			put(display, h(doc, 'span', { class: 'katex' }, copy, h(doc, 'span', { class: 'katex-html' }, base)));
			add(write(copy), piece(at.sheet, at.y, at.y + tall + 9));
			for (let sign = some(2, 7); sign > 0; sign -= 1) {
				const bottom = at.y + quarters(14, tall + 8);
				const part = h(doc, 'span', { class: 'mord' });
				add(write(part), piece(at.sheet, bottom - 14, bottom));
				put(base, part);
			}
			at = { ...at, y: at.y + tall };
		}, 0));
	};

	/** [how likely it is taken where it is asked for, how deep it may stand, what makes it]: asked for in this order, a paragraph where none is taken. */
	const KINDS = [
		[0.1, 3, floating], [0.06, 3, tooShort], [0.1, 3, boxesInARow], [0.1, 3, table], [0.12, 3, quotation], [0.1, 3, dropdown], [0.05, 2, tabs], [0.14, 3, division],
		...(seed % 2 === 0 ? [[0.15, 9, placed]] : []),
		[0.04, 3, boxless], [0.03, 9, unseen], [0.12, 4, list], [0.08, 9, listing], [0.1, 9, formula], [0.08, 9, picture], [0.05, 9, figure], [0.08, 9, bare], [1, 9, paragraph],
	];

	// ------------------------------------------------------------ the page

	text.textContent = '';
	goal = quarters(200, SHEET);
	while (at.sheet < about) blocks(text, 0, 6);
	place(text, ...Array.from({ length: at.sheet + 1 }, (_, sheet) => piece(sheet, 0, SHEET)));
	// (what follows the text is a part of the page too; then a sheet more, since nobody asks how the last one ends)
	article.appendChild(box('div', { class: 'after' }, (one) => blocks(one, 9, 2)));
	turn();
	article.appendChild(box('div', {}, (one) => words(one, 1), 0));
	place(doc.body, on(0, lift, lift + SHEET));
	const sheets = at.sheet + 1;

	// (the texts a reader reads, one range each)
	let read = [];
	const { createRange } = doc;
	doc.createRange = () => {
		const range = createRange();
		const { selectNodeContents } = range;
		return Object.assign(range, { selectNodeContents(node) {
			read.push(node);
			selectNodeContents(node);
		} });
	};
	const reads = () => {
		const all = read;
		read = [];
		return all;
	};
	const { colOfX } = sheetsApi();
	// (what the layout's walk notes of the parts drawn out of their place and the blocks set in a line: every box asked by its style, as paginate.js asks them)
	const notes = article.querySelectorAll('*').map((element) => [element, inkLeaves(element.localName, win.getComputedStyle(element))]).filter(([, how]) => how);
	if (seed % 4 === 0) notes.reverse();
	const api = { ...sheetsApi({ sheets }), cut: false, shrink: 1, cols: () => colOfX, loose: looseOf(notes) };
	const page = { ...view, win, ctx: view.contextFor({ paper: 'letter' }), api, sheets, lift, reads };
	return { ...page, shapes: shapesOf(page) };
}

// ---------------------------------------------------------------- read whole

/** What draws nothing, whatever its boxes say: a formula's copy for a screen reader, and code of the page's own. */
const SILENT = '.katex-mathml, style, script';

/** Every text in a node, in the page's order; `all`: the silent ones too. */
function textsIn(node, all = false) {
	if (node.nodeType === 3) return [node];
	return !all && node.matches(SILENT) ? [] : node.childNodes.flatMap((one) => textsIn(one, all));
}

/** The parts of the page round about the text and the text's own blocks. */
const partsOf = ({ article, text }) => article.childNodes.flatMap((part) => (part === text ? part.childNodes : [part]));

/** See the header. */
export const textsOf = (page, box = null) => (box ? [box] : partsOf(page)).flatMap((part) => textsIn(part)).filter((node) => /\S/.test(node.nodeValue));

/**
 * See the header. The pictures first, then the parts of the page from the last to the first, each part's texts in the
 * order they are read in: what ends a sheet on one line with something before it in this order is not its lowest.
 */
export function readAll(page) {
	const lowest = [];
	const note = (r, node) => {
		if (!(r.height > 0)) return;
		const sheet = sheetOf(r);
		const bottom = r.bottom - page.lift;
		const known = lowest[sheet];
		if (known && known.bottom === bottom && node) known.by.add(node.parentElement);
		if (bottom > (known ? known.bottom : 0)) lowest[sheet] = { bottom, height: r.height, node, by: new Set(node ? [node.parentElement] : []) };
	};
	for (const el of page.article.querySelectorAll('img, svg, canvas, video, iframe, hr, .katex-display')) (el.rects || []).forEach((r) => note(r, null));
	for (const part of partsOf(page).reverse()) {
		for (const node of textsIn(part)) if (/\S/.test(node.nodeValue)) (node.rects || []).forEach((r) => note(r, node));
	}
	return lowest;
}

/** See the header. Every text in the box, every box in it by its last piece. `without`: the elements that are no ink of it (one, or a Set of them). */
export function feetOf(box, without = null) {
	const none = without instanceof Set ? without : new Set(without ? [without] : []);
	const tall = (one) => (one.rects || []).filter((r) => r.height > 0);
	const pieces = tall(box).map((r) => ({ top: r.top, height: r.height, foot: r.top, sheet: sheetOf(r) }));
	const note = (r) => {
		const piece = pieces.find((one) => one.sheet === sheetOf(r));
		if (piece) piece.foot = Math.max(piece.foot, r.bottom);
	};
	for (const element of box.querySelectorAll('*')) if (!none.has(element)) tall(element).slice(-1).forEach(note);
	for (const node of textsIn(box, true)) if (/\S/.test(node.nodeValue)) tall(node).forEach(note);
	return pieces.map(({ top, height, foot }) => ({ top, height, foot }));
}

/** How many sheets of a page (the last one aside) are decided by what: see the header. */
function shapesOf(page) {
	const shapes = { sheets: page.sheets - 1, beside: 0, hangs: 0, ties: 0, pictures: 0, nothing: 0, placed: 0 };
	const lowest = readAll(page);
	for (let sheet = 0; sheet < page.sheets - 1; sheet += 1) {
		const ink = lowest[sheet];
		if (!ink) shapes.nothing += 1;
		else if (!ink.node) shapes.pictures += 1;
		else {
			if (ink.by.size > 1) shapes.ties += 1;
			if (ink.node.parentElement.closest('.hangs')) shapes.hangs += 1;
			if (ink.node.parentElement.closest('.placed')) shapes.placed += 1;
			for (let one = ink.node.parentElement; one; one = one.parentElement) {
				if (one.parentElement && one.parentElement.matches('tr, .abreast') && one.nextElementSibling) {
					shapes.beside += 1;
					break;
				}
			}
		}
	}
	return shapes;
}
