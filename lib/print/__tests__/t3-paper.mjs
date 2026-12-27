/**
 * t3-paper.mjs: a paper for the tests of the thin last sheet (lastsheet.test.mjs, lastsheet-settle.test.mjs, lastsheet-lots.test.mjs):
 * what a layout answers and fakeDom.mjs leaves out, and a small flow that lays a page's blocks out on sheets,
 * so that the settle's real steps (the holes, the numbering, the last sheet) run on it without a browser.
 *
 * WHAT IT GIVES
 *   drawn(view, { rectsOf, styleOf, customOf })   gives a fake page the parts a layout answers: boxes, ranges,
 *                   the last child, a walk of elements and texts, a drawing's view box, computed style
 *   tokensOf({ size, density, face })   the tokens of css/print/_tokens.scss as the cascade gives them
 *   amount(text)    a length or a number in px ('9pt', 'calc(9pt * 0.9)', '1.5'); null for anything else
 *   wholePage(doc)  the page as one text, inline styles too: two equal texts mean an equal page (attributes by
 *                   name: their order is the one thing no undo gives back, ledger.js)
 *   paper(options)  a page built block by block and laid out on sheets (below)
 *   withoutGivers(run)   what run() returns, every settle in it made without a picture above a hole's block giving for it
 *   neverSpaced(ledger)  the ledger with no way back for fewerHoles(), so that a settle goes on as where that step keeps nothing; neverSpaced(ledger, { late: false })
 *                   nor for the asking of the last sheet that comes after it: the page is left as it stands where that step begins; { second: false }: nor for the
 *                   second asking before it, so that the page is as the first one left it
 *   endsOf(p), costOf(p)   how a page as it lies ends, part by part, and what it is held to cost for that, both read off the paper and worked out apart from the module (lastsheet.js: WHICH PAGE IS BETTER); isCheaper(page, than) of two such
 *   cameTo(p, result)   what a settle made of a page, as fewerHoles() compares pages: { sheets, price, little, holes, empty, borrowed, lost }
 *   byTheRule(stood, at)   which of the pages from smaller spaces are tried for that page, and which is kept
 *   backInOne(was, now)   whether a page whose list of addresses stands in columns has it back in one, each page as standsSo(p, result) gives it
 *
 * THE FLOW, as Chrome fragments a page into columns
 *   - Blocks stand one under the other; the space between two is the larger of their two margins.
 *   - A block's rows are never split (a line of text, a picture, a colophon). A row that does not fit opens the
 *     next sheet, from the last place before it where a sheet may end: not between a heading and what follows
 *     it, not between the colophon and what stands before it, not inside a text kept whole (data-pe-solid), and
 *     in any other text only with two lines on each side (orphans and widows).
 *   - The space above what opens a sheet takes no room there (a margin at an unforced break is cut off), a block's own or one
 *     between two rows inside a block (a row's `space`).
 *   - A box that goes on over a sheet's edge is drawn down to that edge, whatever it holds.
 *   - A landscape unit (measure/landscape.js: div.pe-land) stands alone on a sheet of its own.
 *   - A block behind a break the page asks for (`opens`: a section's heading, of a page whose sections each begin a new sheet) opens a sheet wherever the one
 *     before it ends. The first block of a page is on a sheet's head already.
 *   Every space, the type and the leading come from the stylesheet's own tokens, times what is written on <html>.
 *   What it leaves out: a text's box is its line, floats, columns inside a sheet (but the list of addresses': a row of it holds an
 *   entry of each column), blocks inside a block.
 *
 * HOW TO CHANGE IT
 *   A new kind of block: a function in paper() that calls put() with its margins and its rows. A rule of the
 *   flow: rowsOf() and lay(). Keep what is said here true of Chrome: tests prove defects with it.
 *   Not in one file with t2-paper.mjs: each teaches the nodes of the one fake document where their boxes are, once, and the first to do it is asked for both.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { endSection } from '../furniture/references.js';
import { fakeView } from './fakeView.mjs';

/** Px in one of each unit the tokens are written in. */
const PX = Object.freeze({ px: 1, pt: 4 / 3, in: 96 });

/** What amount() has read, by the text: a layout asks the same few hundred again and again. */
const AMOUNTS = new Map();

/** A length or a number as px, calc() of one times a number included; null for anything else. */
export function amount(text) {
	const said = String(text);
	if (AMOUNTS.has(said)) return AMOUNTS.get(said);
	const times = /^calc\((.*) \* ([\d.]+)\)$/.exec(said.trim());
	const inner = times ? amount(times[1]) : null;
	const one = times ? null : /^(\d*\.?\d+)(px|pt|in)?$/.exec(said.trim());
	const px = times ? inner === null ? null : inner * Number(times[2]) : one ? Number(one[1]) * (one[2] ? PX[one[2]] : 1) : null;
	AMOUNTS.set(said, px);
	return px;
}

/** The stylesheet's rules that set tokens: [{ selector, tokens: [[name, value]] }], in its order. */
export function tokenRules() {
	const text = readFileSync(new URL('../../../css/print/_tokens.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	return Array.from(text.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selector, body]) => ({
		selector: selector.trim(),
		tokens: Array.from(body.matchAll(/(--pe-[\w-]+)\s*:\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]),
	}));
}

/**
 * The tokens in force for a text size, a density and a face: a Map, name to value. The face is the site's own where
 * none is asked for: the pages of these tests are told in its sizes (10pt on 15pt), and the classic face keeps every
 * line as high (face.test.mjs holds the stylesheet to that), so what a page comes to is the same in both.
 */
export function tokensOf({ size = 'm', density = 'regular', face = 'site' } = {}) {
	const found = new Map();
	for (const { selector, tokens } of tokenRules()) {
		const wants = (name) => (new RegExp(`\\[data-pe-${name}='(\\w+)'\\]`).exec(selector) || [])[1];
		if (![[wants('size'), size], [wants('density'), density], [wants('face'), face]].every(([asked, is]) => asked === undefined || asked === is)) continue;
		for (const [name, value] of tokens) found.set(name, value);
	}
	return found;
}

/** The page as one text, attributes by name, inline styles among them: two equal texts mean an equal page. */
export function wholePage(doc) {
	const write = (node) => {
		if (node.nodeType === 3) return node.nodeValue;
		const attributes = node.attributes.map(({ name, value }) => ` ${name}="${value}"`).sort().join('');
		return `<${node.localName}${attributes}>${node.childNodes.map(write).join('')}</${node.localName}>`;
	};
	return write(doc.documentElement);
}

/**
 * What `run` returns, each settle in it made without pictures that give for a block under them (holes.js > closeHoles, `spent.givers`: false), as
 * lastsheet.js > fewerHoles makes its tries against such a picture. Nothing that calls a settle can ask for that: while `run` runs, every object says it.
 */
export function withoutGivers(run) {
	Object.defineProperty(Object.prototype, 'givers', { configurable: true, value: false });
	try {
		return run();
	} finally {
		delete Object.prototype.givers;
	}
}

/**
 * A ledger with which a settle never asks whether smaller spaces do better (lastsheet.js > fewerHoles): it has no logbook for that step to go back by, and for
 * that step alone, known by its name on the call stack. Everything else is `own`'s: what waited for the tries against holes is asked after them, as where they
 * keep nothing (lastsheet.js: WHERE HOLES ARE LEFT). `late: false`: that asking has no logbook either and says so, at the cost of its one look, and the page is
 * left as it stood where fewerHoles() begins. `second: false`: nor has the second asking before it (of a page that the list of addresses or a picture saved: A SHEET
 * SAVED IS THE ANSWER), and the page is left as the first one made it. An asking may ask for notes more than once, for every page it keeps while it goes on; which asking it is
 * is told by the place settle.js calls it from.
 */
export function neverSpaced(own, { late = true, second = true } = {}) {
	let passed = false; // fewerHoles() was asked in this settle
	let first = null; // the place this settle's first asking was called from
	return Object.create(own, {
		since: {
			value: (mark) => {
				const { stack } = new Error();
				if (/\bfewerHoles\b/.test(stack)) {
					passed = true;
					return null;
				}
				const asking = /\blastSheet\b.*\n(.*)/.exec(stack);
				// (asked by neither step it is settle.js that notes the page at its settle's end: the next one begins anew)
				if (!asking) [passed, first] = [false, null];
				else if (first === null) [, first] = asking;
				return asking && ((passed && !late) || (!passed && !second && asking[1] !== first)) ? null : own.since(mark);
			},
		},
	});
}

/**
 * Every end of a page as it lies: [{ at, sheet, share }], the place of the block that ends it among the page's (the place after the last one is the page's own end), the sheet it ends on, counted from 1, and how much of that is filled. A part
 * ends where a break the page asks for opens the next one, and has an end that smaller spaces can bring back where that sheet came over its own edge, so not where the part begins on it; the page's own end the same
 * (lastsheet.js: THE END OF A PART, WHICH PAGE IS BETTER).
 */
export function endsOf(p) {
	const { sheets, used, sheetOf } = p.lay();
	const blocks = [...p.text.children];
	const ends = [];
	let from = 1; // the first sheet of the part
	const add = (at, sheet) => {
		if (sheet > from) ends.push({ at, sheet, share: used[sheet - 1] / p.H });
	};
	blocks.forEach((block, at) => {
		if (!at || p.win.getComputedStyle(block).breakBefore !== 'page') return;
		add(at - 1, sheetOf(block) - 1);
		from = sheetOf(block);
	});
	add(blocks.length, sheets);
	return ends;
}

/**
 * What a page as it lies is held to cost, worked out apart from the module (lastsheet.js: WHICH PAGE IS BETTER): `price`, its sheets, and two for each end by how short that is, 1 up to a twentieth of its sheet, nothing from
 * three tenths on, and the square of the way between them; `little`: whether one of them fills a quarter of its sheet or less.
 */
export function costOf(p) {
	const ends = endsOf(p);
	const { sheets } = p.lay();
	const short = ends.reduce((sum, { share }) => sum + (share >= 0.3 ? 0 : share <= 0.05 ? 1 : ((0.3 - share) / 0.25) ** 2), 0);
	return { sheets, price: sheets + 2 * short, little: ends.some(({ share }) => share <= 0.25) };
}

/** Whether a page is held to cost less than another by a quarter of a sheet or more, one of the sheets counted that it has fewer: "Of the sheets it saves ONE counts in that". Each page as costOf() gives it. */
export const isCheaper = (page, than) => page.price + Math.max(than.sheets - page.sheets - 1, 0) <= than.price - 0.25;

/**
 * What a settle made of a page, in what fewerHoles() compares: its sheets, what it is held to cost and whether it ends on a few lines (costOf), how many holes are left and what they leave empty, in sheets, whether a picture above a block gave
 * for one, and what its pictures lost of their size, all told, by the marks they carry.
 */
export function cameTo(p, result) {
	const lost = Array.from(p.doc.querySelectorAll('[data-pe-fitted]')).reduce((sum, el) => sum + (1 - Number(el.getAttribute('data-pe-fitted')) / 100), 0);
	const { left, closed } = result.holes;
	return { ...costOf(p), sheets: result.sheets, holes: left.length, empty: left.reduce((sum, hole) => sum + hole.empty, 0), borrowed: closed.some((one) => 'gave' in one), lost };
}

/**
 * What comes of a page that ends as `stood` says (cameTo(), and `factor`: what its spaces stand at) by the contract of lastsheet.js > fewerHoles. A page with
 * holes is settled from smaller spaces for fewer of them, or, where the page a try is held against ends on a few lines, for as many on the better page (WITH AS MANY HOLES): fewer sheets, cheaper (isCheaper), and no more left empty than 0.05 of a sheet. One without a
 * hole, for which a picture above a block gave, is settled from them without such pictures: better is one without a hole that has a sheet less, or as many with its pictures drawn smaller by less, by more than 0.03 in all. Either way on no
 * sheet more than the page that stood had. The tries end where no hole is left, nothing is borrowed and no end holds little; past a page without a hole that has such an end only a smaller factor is tried, with the list as that page has
 * it. `list`: how many columns an asking has set the page's list of addresses in, where one has (THE LIST IN THE TRIES): every factor is tried with the list so, and after them, with the list in one column, those whose page with the columns
 * was no better than the best there was. `at(factor, givers, columns)`: what the page's steps leave from those spaces, with the list in so many columns. Answers { tried: [[factor, sheets, holes]], with the
 * columns after them where there is such a list, kept: the factor or false, givers: whether that page was settled with pictures above giving, columns: the list's on the page that is kept }.
 */
export function byTheRule({ factor: standing = 1, list = 0, ...stood }, at) {
	const factors = [0.92, 0.85].filter((one) => Math.round((standing - one) * 1000) >= 20);
	let best = { ...stood, kept: false, givers: true, columns: list || 1 };
	const tried = [];
	const done = []; // the factors that need not be tried with the list in one column
	for (const [factor, columns] of [...(list ? factors.map((one) => [one, list]) : []), ...factors.map((one) => [one, 1])]) {
		const whole = best.holes === 0 && !best.borrowed;
		if (whole && !best.little) break;
		if (done.includes(factor) || (whole && !(factor < best.kept && columns === best.columns))) continue;
		const givers = best.holes > 0 || whole;
		const next = at(factor, givers, columns);
		tried.push([factor, next.sheets, next.holes, ...(list ? [columns] : [])]);
		const as = best.little && next.holes === best.holes && next.sheets < best.sheets && isCheaper(next, best) && next.empty <= best.empty + 0.05;
		const better = givers ? next.holes < best.holes || as : next.holes === 0 && (next.sheets < best.sheets || (next.sheets === best.sheets && next.lost < best.lost - 0.03));
		if (!better || next.sheets > stood.sheets) continue;
		best = { ...next, kept: factor, givers, columns };
		done.push(factor);
	}
	return { tried, kept: best.kept, givers: best.givers, columns: best.columns };
}

/**
 * What a settle made of a page, in what listBack() compares: its sheets, whether it ends on a sheet that holds little (a quarter of it or less; never the first), its holes, and what they leave empty, in sheets;
 * and whether its closing lines stand close (`tight`).
 */
export function standsSo(p, result) {
	const { used } = p.lay();
	const { left } = result.holes;
	return { sheets: result.sheets, thin: used.length > 1 && used.at(-1) <= 0.25 * p.H, holes: left.length, empty: left.reduce((sum, hole) => sum + hole.empty, 0), tight: Boolean(result.tightened) };
}

/**
 * Whether the list of addresses that an asking set in columns is back in one, once the spaces were made smaller after that, by the contract (lastsheet.js: THE LIST IN THE TRIES AGAINST HOLES, AND BACK IN ONE
 * COLUMN): "it stays so where the page has no more sheets for it, does not end on a few lines that it did not end on before, and has no more holes", those "by their number as by what they leave empty"
 * (listBack). `was`: the page with the columns, `now`: the page with one from the start, each as standsSo() gives it. (Only the holes and the numbers are asked again with the list in one column: closing lines
 * that would have to stand close for it, and did not, are not drawn close, and the page is a sheet longer.)
 */
export const backInOne = (was, now) => now.sheets <= was.sheets && (was.tight || !now.tight) && (was.thin || !now.thin) && now.holes <= was.holes && now.empty <= was.empty + 0.05;

/** What answers for each document's boxes: set by drawn(). */
const LAYOUTS = new WeakMap();

/** Every node of a tree below `root`, in the page's order, as a TreeWalker shows it (1 takes, 2 leaves out a node and all in it). */
function* walked(root, show, accept) {
	for (const child of root.childNodes) {
		const shown = child.nodeType === 3 ? show & 4 : show & 1;
		const says = shown && accept ? accept(child) : 1;
		if (says === 2) continue;
		if (shown && says === 1) yield child;
		if (child.nodeType === 1) yield* walked(child, show, accept);
	}
}

/**
 * Gives a fake page the parts a layout answers. `rectsOf(node)`: an element's or a text's boxes now (a list,
 * empty for none); `styleOf(element)`: what its computed style reads besides the plain values below;
 * `customOf(element, name)`: a custom property the stylesheet sets on that element, '' for none.
 */
export function drawn(view, { rectsOf, styleOf = () => ({}), customOf = () => '' }) {
	const { doc, win } = view;
	const element = Object.getPrototypeOf(doc.body);
	const EMPTY = Object.freeze({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
	if (!Object.hasOwn(element, 'getClientRects')) {
		const boxesOf = (node) => (LAYOUTS.has(node.ownerDocument) ? LAYOUTS.get(node.ownerDocument)(node) : []);
		Object.defineProperties(element, {
			getClientRects: { value() { return boxesOf(this); } },
			getBoundingClientRect: {
				value() {
					const rects = boxesOf(this);
					if (!rects.length) return EMPTY;
					const [left, top] = [Math.min(...rects.map((r) => r.left)), Math.min(...rects.map((r) => r.top))];
					const [right, bottom] = [Math.max(...rects.map((r) => r.right)), Math.max(...rects.map((r) => r.bottom))];
					return { left, top, right, bottom, width: right - left, height: bottom - top };
				},
			},
			lastChild: { get() { return this.childNodes[this.childNodes.length - 1] || null; } },
			lastElementChild: { get() { return this.children[this.children.length - 1] || null; } },
			// (a drawing's own size, as the browser reads its viewBox attribute)
			viewBox: {
				get() {
					const sides = String(this.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
					return { baseVal: sides.length === 4 ? { width: sides[2], height: sides[3] } : { width: 0, height: 0 } };
				},
			},
		});
	}
	LAYOUTS.set(doc, rectsOf);
	doc.createElementNS = (namespace, tag) => doc.createElement(tag);
	doc.createRange = () => {
		let of = null;
		let one = false;
		return {
			setStart(node) { of = node; one = true; },
			setEnd() {},
			selectNodeContents(node) { of = node; one = false; },
			getClientRects() {
				if (!of) return [];
				const texts = of.nodeType === 3 ? [of] : Array.from(walked(of, 4));
				const rects = texts.flatMap((node) => rectsOf(node));
				return one ? rects.slice(0, 1) : rects;
			},
		};
	};
	doc.createTreeWalker = (root, show, filter) => {
		const nodes = walked(root, show, filter ? (node) => filter.acceptNode(node) : null);
		return { nextNode: () => nodes.next().value || null };
	};
	win.getComputedStyle = (node) => {
		const custom = (name) => {
			for (let at = node; at; at = at.parentElement) {
				const value = at.style.getPropertyValue(name) || customOf(at, name);
				if (value) return value;
			}
			return '';
		};
		return {
			display: 'block', position: 'static', float: 'none', columnCount: 'auto', borderLeftStyle: 'none', borderLeftWidth: '0px', borderLeftColor: 'black',
			marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px', borderBottomWidth: '0px',
			breakBefore: 'auto', breakAfter: 'auto', breakInside: 'auto', fontSize: '13.333px', lineHeight: '20px',
			...styleOf(node),
			getPropertyValue: custom,
		};
	};
}

/** A box on a sheet: `column` counts from 0, `pitch` is the way from one sheet's left edge to the next one's. */
export const boxOn = (pitch, column, top, height, width = 600) => ({ left: column * pitch, top, right: column * pitch + width, bottom: top + height, width, height });

/** The way from one sheet's column to the next, as the measure lays them (paginate.js: the column and its gap). */
const PITCH = 759;

/**
 * A page of the edition on Letter sheets, built block by block. `options` are the edition's (options.js).
 *
 *   words(lines, { solid, below })  a paragraph of that many lines; two or three are kept whole, as the edition
 *                                   marks them (measure/keeps.js)
 *   quote(lines)                    a quotation of one text, with a rule down its left side
 *   rule()                          an author's rule between two parts
 *   heading(words, id, { opens })   a main section's heading, held to what follows it; `opens`: behind a break, as the option breaks: 'section' sets it
 *   picture(height, { width, below })   a paragraph that holds one picture
 *   piece(height)                   a block of one piece that holds no picture (a displayed formula), with a picture's space under
 *                                   it: nothing on it can be drawn smaller, and it can give nothing for a block under it
 *   block(element, { rows, above, below, holdsNext, holdsBefore, style, custom })   any other: rows() says its rows
 *   addresses(count, { may })       the edition's list of so many addresses, a line each, that says it may stand in `may` columns;
 *                                   it is laid out in as many as are written on it. Answers the list (its ol)
 *   colophon(height)                the closing lines, held to what stands before them
 *   contents(...ids)                the contents list with a slot for each section's sheet
 *   measure, standing               for settle(ctx, { measure }) and settle(ctx, { standing })
 *   lay()                           the page laid out as it stands: { sheets, used, topOf, sheetOf }
 */
export function paper(options = {}) {
	const view = fakeView();
	const { doc, text, html, article } = view;
	for (const node of [...text.childNodes]) text.removeChild(node);
	const ctx = view.contextFor({ paper: 'letter', ...options });
	const H = options.density === 'compact' ? 908 : 879;
	const W = 663;
	article.offsetWidth = W;
	const tokens = tokensOf({ size: ctx.options.size, density: ctx.options.density });
	const specs = new WeakMap();
	const inner = new WeakMap(); // what the style of an element inside a block says, a function
	let boxes = new Map();
	let laid = null;
	let reading = false;
	let strays = 0;

	let known = null; // the tokens read while the page's rows are told: nothing on it changes under that

	/** A token's value now, in px (or as a number): the stylesheet's, or what is written on <html>. */
	const token = (name) => {
		if (known && known.has(name)) return known.get(name);
		const value = amount(html.style.getPropertyValue(name) || tokens.get(name));
		assert.notEqual(value, null, `the paper reads the token ${name}`);
		if (known) known.set(name, value);
		return value;
	};
	const said = (space) => (typeof space === 'function' ? space() : typeof space === 'string' ? token(space) : space || 0);
	const line = () => token('--pe-base') * token('--pe-leading');
	/** A block's space above or below it: what is written on it, else its own. (A heading's is written less the room it may be given, which it takes back; no heading has any here.) */
	const margin = (element, side) => {
		const own = amount(element.style.getPropertyValue(`margin-${side === 'above' ? 'top' : 'bottom'}`).replace(/^calc\((\S+) - var\(--pe-need, 0px\)\)$/, '$1'));
		return own === null ? said(specs.get(element)[side]) : own;
	};
	/** The page's blocks in order, each with the landscape unit it stands in, or null. */
	const blocksOf = () => text.children.flatMap((child) => {
		if (!child.classList.contains('pe-land')) return [{ block: child, unit: null }];
		return child.firstElementChild.children.map((block) => ({ block, unit: child }));
	}).filter(({ block }) => specs.has(block));

	/** Every row of the page in order: { block, unit, height, space (above it; a row inside a block may have one of its own), free (a sheet may end before it), opens (one must) }. */
	const rowsOf = () => {
		const rows = [];
		let below = 0;
		let held = true;
		let within = null;
		for (const { block, unit } of blocksOf()) {
			const spec = specs.get(block);
			const space = rows.length ? Math.max(below, margin(block, 'above')) : 0;
			const opens = unit !== within || (rows.length > 0 && Boolean(spec.opens));
			spec.rows(block).forEach((row, k) => rows.push({ ...row, block, unit, opens: opens && !k, space: k ? row.space || 0 : space, free: k ? !row.keep : !held && !spec.holdsBefore }));
			below = margin(block, 'below');
			held = Boolean(spec.holdsNext);
			within = unit;
		}
		return rows;
	};

	/** Lays the page out as it stands (THE FLOW, above); `foot`: where a sheet ends (Infinity: one long column, as on screen). */
	const lay = (foot = H) => {
		boxes = new Map();
		known = new Map();
		let rows;
		try {
			rows = rowsOf();
		} finally {
			known = null;
		}
		const at = [];
		let column = 0;
		let y = 0;
		let start = 0;
		for (let i = 0; i < rows.length; i += 1) {
			const space = i === start ? 0 : rows[i].space;
			if (i === start || (!rows[i].opens && y + space + rows[i].height <= foot + 1e-6)) {
				at[i] = { column, top: y + space };
				y += space + rows[i].height;
				continue;
			}
			let from = i;
			while (from > start && !rows[from].free && !rows[i].opens) from -= 1;
			if (from === start) from = i;
			column += 1;
			y = 0;
			start = from;
			i = from - 1;
		}
		const sheets = column + 1;
		const used = Array.from({ length: sheets }, () => 0);
		const wide = new Set();
		const add = (node, rect) => boxes.set(node, [...(boxes.get(node) || []), rect]);
		const reach = (rect, bottom) => Object.assign(rect, { bottom, height: bottom - rect.top });
		/** What holds rows has one box on each sheet, from its first row there to its last; to the sheet's foot where it goes on. */
		const grow = (holder, on, rect) => {
			const of = boxes.get(holder) || [];
			const last = of[of.length - 1];
			if (last && last.left === on * PITCH) {
				reach(last, rect.bottom);
				return;
			}
			if (last) reach(last, H);
			add(holder, { ...rect });
		};
		rows.forEach((row, i) => {
			const { column: on, top } = at[i];
			const rect = boxOn(PITCH, on, top, row.height, W);
			grow(row.block, on, rect);
			if (row.holder) grow(row.holder, on, rect);
			if (row.unit) {
				grow(row.unit, on, rect);
				wide.add(on);
			}
			if (row.node) add(row.node, rect);
			for (const [node, inner] of row.inside ? row.inside(rect) : []) add(node, inner);
			used[on] = Math.max(used[on], rect.bottom);
		});
		// (the text itself, and the article around it, reach the foot of every sheet but their last)
		for (const holder of [text, article]) boxes.set(holder, used.map((low, k) => boxOn(PITCH, k, 0, k < sheets - 1 ? H : low, W)));
		laid = { sheets, used, wide };
		const first = (node) => (boxes.get(node) || [])[0];
		return { sheets, used, topOf: (node) => (first(node) ? first(node).top : null), sheetOf: (node) => (first(node) ? first(node).left / PITCH + 1 : null) };
	};

	drawn(view, {
		// (Outside a measure the page is no sheets: one long column. Only the estimate reads it there; `strays` counts.)
		rectsOf: (node) => {
			if (!reading) {
				strays += 1;
				lay(Infinity);
			}
			return boxes.get(node) || [];
		},
		styleOf: (node) => {
			if (!specs.has(node)) return inner.has(node) ? inner.get(node)() : {};
			const spec = specs.get(node);
			return {
				marginTop: `${margin(node, 'above')}px`, marginBottom: `${margin(node, 'below')}px`, lineHeight: `${line()}px`,
				breakAfter: spec.holdsNext ? 'avoid' : 'auto', breakBefore: spec.holdsBefore ? 'avoid' : 'auto', ...spec.style,
			};
		},
		customOf: (node, name) => (node === html ? tokens.get(name) || '' : (specs.has(node) && specs.get(node).custom && specs.get(node).custom[name]) || ''),
	});

	const api = () => {
		const colOfX = (x) => Math.floor((x + 48) / PITCH);
		const of = (node) => (boxes.get(node) || []).filter((r) => r.height > 0);
		const sheetOf = (node) => (of(node).length ? colOfX(of(node)[0].left) + 1 : null);
		const lastSheetOf = (node) => (of(node).length ? colOfX(of(node)[of(node).length - 1].left) + 1 : null);
		return { W, H, pitch: PITCH, originX: 0, sheets: laid.sheets, cut: false, colOfX, sheetOf, lastSheetOf, textSheetOf: sheetOf };
	};
	/** What a measure answers, read from the layout that is up. */
	const answer = (read) => {
		reading = true;
		try {
			const perSheet = laid.used.map((foot, k) => ({ n: k + 1, used: Math.round(foot * 10) / 10, free: H - foot, landscape: laid.wide.has(k) }));
			return { exact: true, paper: ctx.options.paper, textArea: { w: W, h: H }, sheets: laid.sheets, blocks: [], perSheet, headings: new Map(), shrink: 1, ms: 0, answer: read ? read(api()) : undefined };
		} finally {
			reading = false;
		}
	};
	/** A whole measure: the page laid out as it stands, and read. */
	const measure = (of, { read } = {}) => {
		lay();
		return answer(read);
	};
	/** A layout that stands, rests and stands again (paginate.js > standing): it is never read once the page changed under it. */
	const standing = () => {
		let page = null;
		const up = () => {
			lay();
			page = wholePage(doc);
		};
		up();
		return {
			up,
			rest() {
				assert.notEqual(page, null, 'a layout rests once');
				page = null;
			},
			measure({ read } = {}) {
				assert.ok(page === wholePage(doc), 'the layout that is read is the layout of the page as it stands');
				return answer(read);
			},
			end() {
				page = null;
			},
		};
	};

	const put = (element, spec) => {
		specs.set(element, { above: 0, below: 0, ...spec });
		text.appendChild(element);
		return element;
	};
	const make = (tag, attributes = {}, ...children) => {
		const element = doc.createElement(tag);
		for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
		for (const child of children) element.appendChild(typeof child === 'string' ? doc.createTextNode(child) : child);
		return element;
	};
	/** The rows of a text of so many lines in `element`: two or three kept whole, else two lines on each side of a sheet's edge. */
	const linesOf = (element, count, height) => Array.from({ length: count }, (_, k) => ({ height: height(k), node: element.childNodes[0], keep: element.hasAttribute('data-pe-solid') || k < 2 || count - k < 2 }));
	const isShort = (lines) => lines === 2 || lines === 3;
	/** How large a picture is drawn: what is written on it, else its own size. */
	const sizeOf = (picture) => ({
		width: amount(picture.style.getPropertyValue('width')) ?? picture.naturalWidth,
		height: amount(picture.style.getPropertyValue('height')) ?? picture.naturalHeight,
	});

	return {
		view, ctx, doc, text, html, H, make, token, line, lay, measure, standing, sizeOf,
		win: view.win,
		log: view.log,
		/** How often a box was read outside a measure. */
		get strays() {
			return strays;
		},

		words(lines, { solid = isShort(lines), below = '--pe-gap', say = `Text of ${lines} lines.` } = {}) {
			const element = make('p', solid ? { 'data-pe-solid': '' } : {}, say);
			return put(element, { below, rows: () => linesOf(element, lines, line) });
		},

		quote(lines) {
			const words = make('p', isShort(lines) ? { 'data-pe-solid': '' } : {}, `A quotation of ${lines} lines.`);
			// (css/print/_type.scss: 2pt above it, 1pt inside it above and below its lines, a rule of 1.5pt)
			const height = (k) => token('--pe-base') * token('--pe-leading-quote') + ((k === 0) + (k === lines - 1)) * PX.pt;
			return put(make('blockquote', {}, words), {
				above: 2 * PX.pt, below: '--pe-gap', style: { borderLeftStyle: 'solid', borderLeftWidth: '2px' },
				rows: () => linesOf(words, lines, height).map((row) => ({ ...row, holder: words })),
			});
		},

		rule() {
			// (css/print/_type.scss: 0.6pt of ink between two clear borders of 2pt)
			return put(make('hr'), { above: '--pe-rule-gap', below: '--pe-rule-gap', rows: () => [{ height: 4.6 * PX.pt }] });
		},

		heading(words, id, { opens = false } = {}) {
			const element = make('h2', { id, class: 'anchor' }, words);
			return put(element, {
				// (css/print/_headings.scss, [data-pe-breaks='section']: 3pt inside its head in the place of the pad, and no space above it)
				above: opens ? 0 : '--pe-h2-above',
				below: '--pe-h2-below',
				holdsNext: true,
				...(opens ? { opens, style: { breakBefore: 'page' } } : {}),
				rows: () => [{ height: (opens ? 3 * PX.pt : token('--pe-h2-pad')) + 1.55 * 1.2 * token('--pe-base'), node: element.childNodes[0] }],
			});
		},

		picture(height, { width = 600, below = '--pe-gap' } = {}) {
			const picture = make('img', { src: 'picture.png' });
			picture.naturalWidth = width;
			picture.naturalHeight = height;
			put(make('p', { 'data-pe-figure': '' }, picture), {
				below,
				rows: () => {
					const size = sizeOf(picture);
					return [{ height: size.height, inside: (row) => [[picture, { ...row, width: size.width, right: row.left + size.width }]] }];
				},
			});
			return picture;
		},

		piece(height) {
			const element = make('span', { class: 'katex-display' }, 'x');
			return put(element, { below: '--pe-gap', rows: () => [{ height, node: element.childNodes[0] }] });
		},

		block: (element, spec) => put(element, spec),

		addresses(count, { may = 2 } = {}) {
			const entries = Array.from({ length: count }, (_, at) => make('li', {}, `site.test/page-${at + 1}`));
			const section = endSection(doc, 'The addresses', entries, { whole: false, may });
			const [label, list] = section.children;
			const columns = () => Number(list.getAttribute('data-pe-end-cols')) || 1;
			// (css/print/_furniture.scss: the label under its rule is 22pt and has 7pt below it. An entry is set in 0.86 of the running text, its lines at 1.42
			// with --pe-end-item-gap between two entries; in columns at 1.36, with 1.2pt inside the head of each)
			const gap = () => (columns() > 1 ? 0 : token('--pe-end-item-gap'));
			const height = () => 0.86 * token('--pe-base') * (columns() > 1 ? 1.36 : 1.42) + (columns() > 1 ? 1.2 * PX.pt : 0);
			// (a list of six addresses or fewer may leave its first one alone with the label, a longer one leaves two; the last one takes the one before it along)
			const brief = section.hasAttribute('data-pe-brief');
			inner.set(list, () => (columns() > 1 ? { columnCount: String(columns()) } : {}));
			for (const entry of entries) inner.set(entry, () => ({ display: 'flex', marginBottom: `${gap()}px` }));
			put(section, {
				above: '--pe-end-gap',
				rows: () => {
					const across = columns();
					const deep = Math.ceil(count / across);
					const place = (row, c) => ({ ...row, left: row.left + (c * row.width) / across, right: row.left + ((c + 1) * row.width) / across, width: row.width / across });
					return [
						{ height: 22 * PX.pt, node: label.childNodes[0] },
						...Array.from({ length: deep }, (_, k) => ({
							height: height(), space: k ? gap() : 7 * PX.pt, holder: list, keep: !k || k === deep - 1 || (k === 1 && !brief),
							inside: (row) => entries.slice(k * across, (k + 1) * across).flatMap((entry, c) => [entry, entry.childNodes[0]].map((node) => [node, place(row, c)])),
						})),
					];
				},
			});
			return list;
		},

		colophon(height = 40) {
			const element = make('div', { class: 'pe-colophon', 'data-pe-gen': '' }, make('div', {}, 'Printed from the site.'));
			return put(element, {
				above: () => (element.hasAttribute('data-pe-tight') ? 9 : 20) * PX.pt,
				holdsBefore: true,
				rows: () => [{ height, node: element.childNodes[0].childNodes[0], inside: (row) => [[element.childNodes[0], row]] }],
			});
		},

		contents(...ids) {
			const element = make('nav', { class: 'pe-toc', 'data-pe-gen': '' }, ...ids.map((id) => make('a', { href: `#${id}` }, make('span', { class: 'pe-toc-page', 'data-pe-page': id }))));
			return put(element, { above: '--pe-toc-above', below: '--pe-toc-below', rows: () => ids.map(() => ({ height: 20, keep: true })) });
		},
	};
}
