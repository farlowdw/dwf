/**
 * t2-paper.mjs: a page with a small layout of its own, for the tests that run the whole settle
 * (../measure/settle.js) without a browser. Where a block falls follows from what stands above it, from its
 * height, its margins and the marks and styles the settle wrote, so a picture drawn smaller, a sheet squeezed or
 * a page's spaces made smaller moves what comes after it, as in a browser. The steps of the settle (holes.js,
 * breaks.js, lastsheet.js, landscape.js) are the real ones: they read this layout as they read the browser's.
 *
 * WHAT IT GIVES
 *   paperView(blocks, options)   a page view made of `blocks` (below) after the page's header; it is a fakeView
 *                    (fakeView.mjs) with, besides:
 *     enter(options, how)   one stay in the edition: a ctx whose ledger holds what enter changed (the contents
 *                    list, made anew each time, one entry a main heading). `how`: { studio, only, more } where
 *                    more(ctx) changes more. ctx.ledger.restore() leaves it again.
 *     standing       the layout, in place of paginate.js's standing(); `standing.log` says in order what was asked
 *     block(at)      the block made from blocks[at]
 *     made()         every block's place, as text: "p 1:0-60" is a paragraph on sheet 1 from 0 to 60 px
 *     asked          what the page was asked for a box while no layout stood: a settle's steps never ask then
 *   comparable(doc)  the page as text with each element's attributes in order of name: ruleEnds (breaks.js) takes a
 *                    mark off and puts it back while it reads, which moves it to the end of its element's list
 *   factsOf(result)  a settle's result as data, without what only says how this count was made
 *   stepsOf(view, name), issuesOf(view)   what the view's log holds
 *   lots(seed)       numbers by lot, the same ones at every run, for pages that are not written out: { from(least, most) a whole
 *                    number, one(list) one of a list, often(share) true so often }
 *   blocksByLot(lot) the blocks of a page drawn with them, for what must hold whatever a page holds
 *
 * THE BLOCKS
 *   { p: lines }, { h2: id }, { h3: id }, { pic: height, wide, raster }, { code: lines, short } (lines: how many,
 *   or their texts), { box: lines }, { quote: [blocks] }, { hr: true }, { end: true } (the colophon), { table: rows }.
 *   Text breaks between lines, two on each side, a listing six on each side; a picture, a short listing, a box kept
 *   whole, a heading and a table's row never break. A heading stays with what follows it, except with a table or a
 *   quotation (heldTo). A block's height is read off the element each time (data-lines, data-high), so a test that
 *   changes one changes the page as a component that draws itself again would.
 *
 * HOW TO CHANGE IT
 *   A new kind of block: a line in make(), its height or its lines in leafOf(), its margins in SPACES. The layout
 *   itself is place() and flow(): one column a sheet, margins that collapse, none at a sheet's head.
 */

import { HEAD_CLASS } from '../measure/heads.js';
import { MARKS } from '../measure/marks.js';
import { MADE } from '../page.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The sheet: 20 lines of 20 px, columns a pitch apart as the real measure sets them. */
export const SHEET = Object.freeze({ W: 663, H: 400, pitch: 759, line: 20, code: 16 });

/** The page's one token of space and what each kind of block has above and below it, in shares of it. */
const GAP = 10;
const SPACES = Object.freeze({
	header: [0, 2], nav: [1, 1], h2: [2.4, 0.8], h3: [1.8, 0.6], p: [0, 1], img: [1.2, 1.2], div: [1.2, 1.2], blockquote: [1.2, 1.2], hr: [1.2, 1.2], table: [1.2, 1.2],
});

/** Heights that no attribute says: the header, the headings, a rule, the colophon. */
const HIGH = Object.freeze({ header: 40, h2: 30, h3: 24, hr: 2, colophon: 20 });

/** The colophon's space above it, and what is left of it when it is tightened (px). */
const COLOPHON_ABOVE = 26.67;
const COLOPHON_TIGHT = 12;

/** The geometry of each document's page while a layout stands: a Map from a node to its boxes. */
const standingNow = new WeakMap();

/** Per document: what is told when a box is asked for while no layout stands. */
const strays = new WeakMap();

/** A number out of a length in px or a calc() of one with one factor. */
function px(text) {
	const calc = /^calc\((.*)\s\*\s([\d.]+)\)$/.exec(text);
	if (calc) return px(calc[1].trim()) * Number(calc[2]);
	return Number.parseFloat(text);
}

/** True for a heading of the text. */
const isHeading = (el) => el.localName === 'h2' || el.localName === 'h3';

/** True for a block that holds blocks: its own box is what they take. */
function holdsBlocks(el) {
	return el.localName === 'blockquote' || el.classList.contains('pe-land') || el.classList.contains('pe-land-body');
}

/** The boxes of one node, as the browser gives them: fresh objects each time. */
function boxesOf(node) {
	const geometry = standingNow.get(node.ownerDocument);
	if (!geometry) {
		const told = strays.get(node.ownerDocument);
		if (told) told.push(node.localName || 'text');
		return [];
	}
	return (geometry.get(node) || []).map(({ col, top, height, width }) => {
		const left = col * SHEET.pitch;
		return { left, right: left + width, top, bottom: top + height, width, height };
	});
}

/** One box around several. */
function around(rects) {
	if (!rects.length) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
	const left = Math.min(...rects.map((r) => r.left));
	const right = Math.max(...rects.map((r) => r.right));
	const top = Math.min(...rects.map((r) => r.top));
	const bottom = Math.max(...rects.map((r) => r.bottom));
	return { left, right, top, bottom, width: right - left, height: bottom - top };
}

/** Teaches the fake DOM's nodes the few calls the settle's steps make of a laid-out page (once a document's prototypes). */
function teach(doc) {
	const element = Object.getPrototypeOf(doc.body);
	const text = Object.getPrototypeOf(doc.createTextNode(''));
	if (Object.hasOwn(element, 'getClientRects')) return;
	element.getClientRects = function getClientRects() {
		return boxesOf(this);
	};
	element.getBoundingClientRect = function getBoundingClientRect() {
		return around(boxesOf(this));
	};
	Object.defineProperty(element, 'nodeName', { get() { return this.tagName; } });
	Object.defineProperty(element, 'lastElementChild', { get() { return this.children.at(-1) || null; } });
	Object.defineProperty(element, 'lastChild', { get() { return this.childNodes.at(-1) || null; } });
	Object.defineProperty(text, 'nodeName', { get: () => '#text' });
	Object.defineProperty(text, 'data', { get() { return this.nodeValue; } });
	element.cloneNode = function cloneNode(deep) {
		const copy = this.ownerDocument.createElement(this.localName);
		for (const { name, value } of this.attributes) copy.setAttribute(name, value);
		if (deep) for (const child of this.childNodes) copy.appendChild(child.nodeType === 3 ? this.ownerDocument.createTextNode(child.nodeValue) : child.cloneNode(true));
		return copy;
	};
}

/** A walker over elements and texts with a filter, as the browser's: 1 takes a node, 2 leaves it out with all in it. */
function walker(root, show, filter) {
	const found = [];
	const walk = (node) => {
		for (const child of node.childNodes) {
			const shown = child.nodeType === 3 ? show & 4 : show & 1;
			const answer = shown && filter ? filter.acceptNode(child) : 1;
			if (shown && answer === 1) found.push(child);
			if (answer !== 2) walk(child);
		}
	};
	walk(root);
	let at = -1;
	return { nextNode: () => found[(at += 1)] || null };
}

/** The element one block of the page is made of (see THE BLOCKS). */
function make(doc, block) {
	const words = (n) => Array.from({ length: n }, (_, at) => `word${at + 1}`).join(' ');
	if (block.p) return h(doc, 'p', { 'data-lines': block.p }, words(3));
	if (block.h2) return h(doc, 'h2', { id: block.h2 }, `About ${block.h2}`);
	if (block.h3) return h(doc, 'h3', { id: block.h3 }, `More on ${block.h3}`);
	if (block.pic) {
		const img = h(doc, 'img', { src: '/a.png', 'data-high': block.pic, 'data-wide': block.wide || 500 });
		Object.assign(img, { complete: true, naturalWidth: block.raster || 1000, naturalHeight: 1000 });
		return img;
	}
	if (block.code) {
		const texts = Array.isArray(block.code) ? block.code : Array.from({ length: block.code }, (_, at) => `line ${at + 1}`);
		const lines = texts.map((line) => h(doc, 'span', { class: 'token-line' }, line));
		return h(doc, 'div', { class: 'theme-code-block', ...(block.short ? { [MARKS.short]: '' } : {}) }, h(doc, 'div', { class: 'codeBlockContent_x1' }, h(doc, 'pre', {}, h(doc, 'code', {}, ...lines))));
	}
	if (block.box) return h(doc, 'div', { [MARKS.whole]: '', 'data-lines': block.box }, h(doc, 'p', { 'data-lines': block.box }, words(4)));
	if (block.quote) return h(doc, 'blockquote', {}, ...block.quote.map((one) => make(doc, one)));
	if (block.hr) return h(doc, 'hr', {});
	if (block.end) return h(doc, 'div', { class: 'pe-colophon' }, 'Printed from the site.');
	if (block.table) return h(doc, 'table', {}, h(doc, 'tbody', {}, ...Array.from({ length: block.table }, (_, at) => h(doc, 'tr', {}, h(doc, 'td', {}, `row ${at + 1}`)))));
	throw new Error(`no such block: ${JSON.stringify(block)}`);
}

/** The factor the page's spaces are drawn at: lastsheet.js writes it into the token on the root. */
function factorOf(doc) {
	const own = doc.documentElement.style.getPropertyValue('--pe-gap');
	return own ? px(own) / GAP : 1;
}

/** An element's space above and below it, in px: its own inline margin, else its kind's. */
function marginsOf(el) {
	const own = (property) => {
		// (the room a heading was given is taken back by the same margin: here that room is leafOf()'s, and the space is the rest)
		const value = el.style.getPropertyValue(property).replace(/^calc\((\S+) - var\(--pe-need, 0px\)\)$/, '$1');
		return value === '' ? null : px(value);
	};
	const factor = factorOf(el.ownerDocument);
	let [above, below] = (SPACES[el.localName] || [0, 0]).map((share) => share * GAP * factor);
	if (el.classList.contains('pe-colophon')) [above, below] = [el.hasAttribute(MARKS.tight) ? COLOPHON_TIGHT : COLOPHON_ABOVE, 0];
	return { above: own('margin-top') ?? above, below: own('margin-bottom') ?? below };
}

/**
 * What a block is to the layout: { height } for one that never breaks, { lines, line, least } for one that breaks
 * between lines, `least` of them on each side; `width` its box's, `rows` the nodes that stand on its lines.
 */
function leafOf(el) {
	const W = SHEET.W;
	if (el.localName === 'img') {
		const own = (property, attribute) => px(el.style.getPropertyValue(property) || el.getAttribute(attribute));
		return { height: own('height', 'data-high'), width: own('width', 'data-wide') };
	}
	if (el.classList.contains('pe-colophon')) return { height: HIGH.colophon, width: W };
	if (HIGH[el.localName]) {
		// (a heading given more room below it takes that room with it: the stylesheet's padding, drawn back by its margin)
		const need = el.hasAttribute(MARKS.need) ? Number.parseFloat(el.style.getPropertyValue(MARKS.needProperty)) || 0 : 0;
		return { height: HIGH[el.localName], need: Math.max(need, heldTo(el)), width: W };
	}
	if (el.classList.contains('theme-code-block')) {
		const rows = el.querySelectorAll('.token-line');
		const lines = { lines: rows.length, line: SHEET.code, rows, width: W };
		return el.hasAttribute(MARKS.short) ? { ...lines, height: rows.length * SHEET.code } : { ...lines, least: Math.min(6, rows.length) };
	}
	if (el.localName === 'table') {
		const rows = el.querySelectorAll('tr');
		return { lines: rows.length, line: SHEET.line, rows, least: 1, width: W };
	}
	if (el.localName === 'nav') {
		const rows = el.children;
		return { lines: rows.length, line: SHEET.line, rows, height: rows.length * SHEET.line, width: W };
	}
	const lines = Number(el.getAttribute('data-lines')) || 1;
	const whole = el.hasAttribute(MARKS.whole) && !el.hasAttribute(MARKS.tall);
	return { lines, line: SHEET.line, width: W, ...(whole ? { height: lines * SHEET.line } : { least: Math.min(2, lines) }) };
}

/**
 * What has to stand on a heading's sheet under it, in px: the space and the least of what follows, as the
 * stylesheet's break-after: avoid holds them together; 0 for what is no heading, and where a sheet cannot hold
 * both. A table and a quotation are not held to their heading here, as the first piece of a component is not always
 * in a browser: there it is the settle that has to find the heading alone and give it its room (breaks.js).
 */
function heldTo(el) {
	const next = el.nextElementSibling;
	if (!isHeading(el) || !next || next.localName === 'table' || holdsBlocks(next)) return 0;
	const { height, lines, line, least } = leafOf(next);
	const first = height ?? (lines < 2 * least ? lines : least) * line;
	const held = Math.max(marginsOf(el).below, marginsOf(next).above) + first + heldTo(next);
	return HIGH[el.localName] + held > SHEET.H ? 0 : held;
}

/** Lays the text out: { at: Map from node to its boxes, sheets }. */
function layOut(text) {
	const at = new Map();
	const { H } = SHEET;
	let col = 0;
	let y = 0;
	let fresh = true; // at a sheet's head, where no space is drawn
	const next = () => {
		col += 1;
		y = 0;
		fresh = true;
	};
	/** Gives every node inside an element the boxes given (a line of its own text says no more than its block's lines). */
	const inside = (el, boxes) => {
		for (const child of el.childNodes) {
			at.set(child, boxes);
			if (child.nodeType === 1) inside(child, boxes);
		}
	};
	/** One block that holds no blocks, `space` px under what stands before it: its pieces. */
	const place = (el, space) => {
		const leaf = leafOf(el);
		const { width } = leaf;
		if (!fresh) y += space;
		if (leaf.height !== undefined) {
			if (!fresh && y + leaf.height + (leaf.need || 0) > H) next();
			const pieces = [{ col, top: y, height: leaf.height, width }];
			at.set(el, pieces);
			if (leaf.rows) leaf.rows.forEach((row, k) => {
				const line = [{ col, top: y + k * leaf.line, height: leaf.line, width }];
				at.set(row, line);
				inside(row, line);
			});
			else if (leaf.lines) inside(el, Array.from({ length: leaf.lines }, (_, k) => ({ col, top: y + k * leaf.line, height: leaf.line, width })));
			else inside(el, pieces);
			y += leaf.height;
			fresh = false;
			return pieces;
		}
		const pieces = [];
		const lines = [];
		let left = leaf.lines;
		while (left > 0) {
			let fit = Math.min(left, Math.floor((H - y + 0.01) / leaf.line));
			if (left - fit > 0 && left - fit < leaf.least) fit = left - leaf.least;
			// (a head said again stays with the line after it: the stylesheet ties them, heads.js)
			while (fit > 0 && fit < left && leaf.rows && leaf.rows[lines.length + fit - 1].classList.contains(HEAD_CLASS)) fit -= 1;
			if (fit < Math.min(leaf.least, left)) {
				if (fresh) fit = Math.max(1, Math.min(left, Math.floor(H / leaf.line)));
				else {
					next();
					continue;
				}
			}
			// (a piece that runs on to the next sheet is drawn to the foot of its own, as Chrome draws it)
			const runs = left - fit > 0;
			pieces.push({ col, top: y, height: runs ? H - y : fit * leaf.line, width });
			for (let k = 0; k < fit; k += 1) lines.push({ col, top: y + k * leaf.line, height: leaf.line, width });
			left -= fit;
			y += fit * leaf.line;
			fresh = false;
			if (left > 0) next();
		}
		at.set(el, pieces);
		if (leaf.rows) leaf.rows.forEach((row, k) => {
			at.set(row, [lines[k]]);
			inside(row, [lines[k]]);
		});
		else inside(el, lines);
		return pieces;
	};
	/** A list of blocks one after the other; `above` is the space due before the first. Returns { first, last, below }. */
	const flow = (blocks, above) => {
		let due = above;
		let first = null;
		let last = null;
		for (const el of blocks) {
			if (hiddenFrom(el)) continue;
			const { above: over, below } = marginsOf(el);
			const space = Math.max(due, over);
			if (!holdsBlocks(el)) {
				const pieces = place(el, space);
				first = first || pieces[0];
				last = pieces.at(-1);
				due = below;
				continue;
			}
			const turned = el.classList.contains('pe-land');
			if (turned && !fresh) next();
			const held = flow(el.children, space);
			if (!held.first) continue;
			const pieces = [];
			for (let c = held.first.col; c <= held.last.col; c += 1) {
				const top = c === held.first.col ? held.first.top : 0;
				const bottom = c === held.last.col ? held.last.top + held.last.height : H;
				pieces.push({ col: c, top, height: bottom - top, width: SHEET.W });
			}
			at.set(el, pieces);
			first = first || pieces[0];
			last = pieces.at(-1);
			due = Math.max(below, held.below);
			// (a landscape sheet is one of its own: what follows starts on the next)
			if (turned) {
				next();
				due = 0;
			}
		}
		return { first, last, below: due };
	};
	const { last } = flow(text.children, 0);
	return { at, sheets: (last ? last.col : 0) + 1 };
}

/** True for a block that is not printed. */
function hiddenFrom(el) {
	return el.hasAttribute('hidden') || el.hasAttribute('data-pe-skip');
}

/** The page as text with each element's attributes in order of name (see the header). */
export function comparable(doc) {
	const write = (node) => {
		if (node.nodeType === 3) return node.nodeValue;
		const attributes = node.attributes.map(({ name, value }) => ` ${name}="${value}"`).sort().join('');
		return `<${node.localName}${attributes}>${node.childNodes.map(write).join('')}</${node.localName}>`;
	};
	return write(doc.documentElement);
}

/**
 * A settle's result as data, for a comparison: everything it says of the page and of what the settle did, its
 * elements by what they are, without what only says how this count was made (measures, layouts, ms, again, shown).
 */
export function factsOf({ measures, layouts, ms, again, shown, blocks, headings, ...rest }) {
	return { ...rest, blocks: blocks.map(({ el, ...block }) => block), headings: Array.from(headings, ([head, sheet]) => `${head.id} ${sheet}`) };
}

/** What a view's log holds of the steps of one name: their data, in order. */
export function stepsOf(view, name) {
	return view.log.read().steps.filter((step) => step.name === name).map((step) => step.data);
}

/** Every issue in a view's log: its code, its severity, its data and how often it was logged. */
export function issuesOf(view) {
	return view.log.read().issues.map(({ code, severity, data, count }) => [code, severity, data, count]);
}

/** See WHAT IT GIVES. */
export function lots(seed) {
	let state = seed;
	const next = () => {
		state = (state * 48271) % 2147483647;
		return state / 2147483647;
	};
	const from = (least, most) => least + Math.floor(next() * (most - least + 1));
	return { from, one: (list) => list[from(0, list.length - 1)], often: (share) => next() < share };
}

/** See WHAT IT GIVES: a heading, then 8 to 26 blocks, every fifth a heading with a table or words under it; every other page ends with the colophon. */
export function blocksByLot({ from, one, often }) {
	const blocks = [{ h2: 'first' }];
	for (let k = from(8, 26); k > 0; k -= 1) {
		if (blocks.length < 24 && often(0.2)) blocks.push({ [one(['h2', 'h2', 'h3'])]: `at-${blocks.length}` }, one([{ table: from(2, 9) }, { p: from(2, 9) }]));
		else blocks.push(one([{ pic: 10 * from(6, 26) }, { quote: [{ p: from(2, 8) }] }, { p: from(1, 14) }, { p: from(1, 14) }, { p: from(1, 14) }]));
	}
	return often(0.5) ? [...blocks, { end: true }] : blocks;
}

/** See WHAT IT GIVES. `config` goes to fakeView. */
export function paperView(blocks, { config } = {}) {
	const view = fakeView(config ? { config } : {});
	const { doc, win, text, header } = view;
	teach(doc);
	const asked = [];
	strays.set(doc, asked);
	Object.defineProperty(doc, 'images', { get: () => doc.querySelectorAll('img') });
	doc.createTreeWalker = walker;
	doc.createRange = () => {
		let node = null;
		return {
			setStart: (one) => {
				node = one;
			},
			setEnd() {},
			selectNodeContents: (one) => {
				node = one;
			},
			getClientRects: () => (node ? boxesOf(node) : []),
		};
	};
	win.getComputedStyle = (el) => {
		const { above, below } = marginsOf(el);
		const ruled = el.localName === 'blockquote';
		return {
			display: hiddenFrom(el) ? 'none' : 'block', position: 'static', float: 'none', marginTop: `${above}px`, marginBottom: `${below}px`,
			paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px', borderBottomWidth: '0px',
			breakBefore: 'auto', breakAfter: 'auto', breakInside: 'auto', columnCount: 'auto', fontSize: '15px', lineHeight: `${SHEET.line}px`,
			borderLeftStyle: ruled ? 'solid' : 'none', borderLeftWidth: ruled ? '2px' : '0px', borderLeftColor: 'red',
			getPropertyValue: (name) => el.style.getPropertyValue(name) || (el === doc.documentElement && name === '--pe-gap' ? `${GAP}px` : ''),
		};
	};
	for (const child of text.children) if (child !== header) text.removeChild(child);
	const built = blocks.map((block) => text.appendChild(make(doc, block)));

	/** The contents list as enter makes it: an entry a main heading, its words and an empty slot for its sheet. */
	const contents = () => {
		const entry = (h2) => h(doc, 'a', { href: `#${h2.id}` }, h(doc, 'span', { class: 'pe-toc-text' }, h2.textContent), h(doc, 'span', { class: 'pe-toc-page', 'data-pe-page': h2.id }));
		return h(doc, 'nav', { class: 'pe-toc', [MADE]: '' }, ...text.querySelectorAll('h2').map(entry));
	};
	const enter = (options = {}, { studio = false, only = null, more = null } = {}) => {
		const ctx = view.contextFor({ paper: 'letter', ...options });
		ctx.facts.studio = studio;
		ctx.only = only;
		if (text.querySelectorAll('h2').length) ctx.ledger.insert(contents(), text, header.nextSibling);
		if (more) more(ctx);
		return ctx;
	};

	const log = [];
	let count = 0;
	/** What the plain measure says of the page, as paginate.js's describe() does: the blocks, each sheet's use, the headings. */
	const describe = (geometry, sheets, api) => {
		const { H } = SHEET;
		const perSheet = Array.from({ length: sheets }, (_, k) => ({ n: k + 1, used: 0, free: H, first: null, last: null, landscape: false }));
		const list = [];
		const round = (v) => Math.round(v * 10) / 10;
		for (const el of text.children) {
			const pieces = geometry.get(el);
			if (!pieces) continue;
			const block = { el, i: list.length, tag: el.localName, sheet: pieces[0].col + 1, x: 0, y: round(pieces[0].top), w: pieces[0].width, h: round(pieces.reduce((sum, r) => sum + r.height, 0)), spans: pieces.at(-1).col - pieces[0].col + 1, why: 'flow' };
			for (const r of pieces) {
				const page = perSheet[r.col];
				page.used = Math.max(page.used, Math.min(H, r.top + r.height));
				if (page.first === null) page.first = block.i;
				page.last = block.i;
				if (el.classList.contains('pe-land')) page.landscape = true;
			}
			list.push(block);
		}
		for (const page of perSheet) {
			page.used = round(page.used);
			page.free = round(H - page.used);
		}
		return { blocks: list, perSheet, headings: new Map(text.querySelectorAll('h2, h3').map((head) => [head, api.textSheetOf(head)])) };
	};

	/** The layout, in place of paginate.js's standing(): it can rest, be made again and be kept, as the real one. */
	const standing = (ctx, options = {}) => {
		count += 1;
		const n = count;
		const { W, H, pitch } = SHEET;
		let found = null;
		const up = () => {
			found = layOut(text);
			const { at } = found;
			at.set(doc.body, [{ col: 0, top: 0, height: H, width: W }]);
			at.set(text, Array.from({ length: found.sheets }, (_, col) => ({ col, top: 0, height: H, width: W })));
			standingNow.set(doc, at);
		};
		const down = () => {
			found = null;
			standingNow.delete(doc);
		};
		log.push(`up ${n}${options.whole ? ' whole' : ''}`);
		up();
		const colOfX = (x) => Math.floor((x + (pitch - W) / 2) / pitch);
		const api = {
			W, H, pitch, originX: 0, cut: false, colOfX,
			get sheets() {
				return found.sheets;
			},
			sheetOf: (el) => colOfX(el.getClientRects()[0].left) + 1,
			lastSheetOf: (el) => colOfX(el.getClientRects().at(-1).left) + 1,
			textSheetOf: (el) => colOfX(el.getClientRects()[0].left) + 1,
		};
		return {
			measure({ read } = {}) {
				log.push(`${read ? 'read' : 'plain'} ${n}`);
				const { at, sheets } = found;
				const answer = read ? read({ ...api, sheets }) : undefined;
				const detail = read ? { blocks: [], perSheet: [], headings: new Map() } : describe(at, sheets, api);
				return { exact: true, paper: ctx.options.paper, textArea: { w: W, h: H }, sheets, ...detail, shrink: 1, ms: 1, answer };
			},
			rest() {
				log.push(`rest ${n}`);
				down();
			},
			up() {
				log.push(`again ${n}`);
				up();
			},
			keep(boxes, write) {
				log.push(`keep ${n}`);
				write();
				// (kept for the preview as paginate.js keeps it: its undo, which unshow() runs before the next layout)
				ctx.cache.set('measure:shown', {
					undo() {
						log.push(`away ${n}`);
						down();
					},
				});
				return { W, H, pitch, originX: 0, colOfX };
			},
			settleScroll() {},
			end() {
				log.push(`end ${n}`);
				down();
			},
		};
	};
	standing.log = log;

	/** Every block's place in a layout made for the asking, with nothing else changed. */
	const made = () => {
		const { at } = layOut(text);
		return text.children.map((el) => {
			const pieces = at.get(el) || [];
			return `${el.localName} ${pieces.map((r) => `${r.col + 1}:${Math.round(r.top)}-${Math.round(r.top + r.height)}`).join(' ')}`;
		});
	};

	return { ...view, enter, standing, made, asked, block: (at) => built[at] };
}
