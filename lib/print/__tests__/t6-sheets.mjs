/**
 * t6-sheets.mjs: a page laid out on sheets by hand, for heads-edges.test.mjs and tight-end.test.mjs: what
 * a browser's layout answers (rects, ranges, a walk of elements and text, computed styles), where the test
 * says where each box and each line stands. The sheets stand side by side as in the count's layout: sheet n
 * (from 0) is the column that starts at n * PITCH px, SHEET px tall.
 *
 * WHAT IT GIVES
 *   on(sheet, top, bottom, more)   one rect: a box's piece, or a line of text, on a sheet
 *   place(node, ...rects)          says where an element's pieces or a text's lines are; none: no box
 *   laidView(options)              fakeView() on such a page: every element answers, one nobody placed has
 *                                  no box; `css(element, values)` gives an element computed values
 *   repeatsHeads(view)             the view's window then repeats a table's head in columns, as Chrome does
 *   sheetsApi(options)             the measure's api: { W, H, sheets, pitch, originX, colOfX, textSheetOf }
 *   listing(doc, lines, options)   a listing as the site's code block builds it, one .token-line a line
 *   linesOf(block)                 its lines as they stand, copies of head lines too
 *   pour(block, options)           lays a listing's lines on sheets by the print rules that tie lines together
 *                                  (css/print/_code.scss, _heads.scss), so that a line put in moves the others
 *
 * HOW TO CHANGE IT
 *   What the fake DOM (fakeDom.mjs) lacks and only these tests need is added to its prototypes in browserLike(),
 *   behaving as the browser does. Every test file runs in a process of its own, so nothing here reaches another.
 */

import { headsRepeat } from '../measure/paginate.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** Px from one sheet's column to the next, as wide as it needs to be to tell them apart. */
export const PITCH = 1000;

/** Px of text on one sheet. */
export const SHEET = 900;

/** Px of one line of a listing. */
export const ROW = 20;

/** What a computed style says where the test says nothing. */
const PLAIN = Object.freeze({
	display: 'block',
	position: 'static',
	float: 'none',
	borderLeftStyle: 'none',
	borderLeftWidth: '0px',
	borderLeftColor: 'rgb(0, 0, 0)',
	borderBottomWidth: '0px',
	paddingTop: '0px',
	paddingBottom: '0px',
	marginBottom: '0px',
	lineHeight: 'normal',
	fontSize: '16px',
	breakBefore: 'auto',
	breakAfter: 'auto',
	breakInside: 'auto',
	columnCount: 'auto',
});

/** One piece on a sheet (from 0), from `top` to `bottom` px down it. */
export function on(sheet, top, bottom, { left = 0, width = 600 } = {}) {
	const x = sheet * PITCH + left;
	return { left: x, right: x + width, top, bottom, width, height: bottom - top };
}

/** Says where a node is: its pieces in order (an element), its lines in order (a text). Returns the node. */
export function place(node, ...rects) {
	node.rects = rects;
	return node;
}

/** Every text node in a node, in reading order. */
function textsIn(node) {
	return node.nodeType === 3 ? [node] : node.childNodes.flatMap(textsIn);
}

/** Adds to the fake DOM's prototypes what these tests read and it does not have. */
function browserLike(doc) {
	const element = Object.getPrototypeOf(doc.body);
	const text = Object.getPrototypeOf(doc.createTextNode(''));
	const define = (proto, name, what) => Object.defineProperty(proto, name, { configurable: true, ...what });
	define(element, 'className', {
		get() {
			return this.getAttribute('class') || '';
		},
		set(value) {
			this.setAttribute('class', value);
		},
	});
	define(element, 'lastElementChild', {
		get() {
			return this.children[this.children.length - 1] || null;
		},
	});
	define(element, 'lastChild', {
		get() {
			return this.childNodes[this.childNodes.length - 1] || null;
		},
	});
	define(element, 'nodeName', {
		get() {
			return this.tagName;
		},
	});
	define(text, 'nodeName', { value: '#text' });
	define(text, 'data', {
		get() {
			return this.nodeValue;
		},
	});
	// (A clone holds the attributes and, asked deep, what is inside; no listener, no box, no parent.)
	define(element, 'cloneNode', {
		value(deep = false) {
			const copy = this.ownerDocument.createElement(this.localName);
			for (const { name, value } of this.attributes) copy.setAttribute(name, value);
			if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
			return copy;
		},
	});
	define(text, 'cloneNode', {
		value() {
			return this.ownerDocument.createTextNode(this.nodeValue);
		},
	});
	// (`asked`: how often the engine asked an element where it is; each is a read of the layout.)
	define(element, 'getClientRects', {
		writable: true,
		value() {
			this.asked = (this.asked || 0) + 1;
			return this.rects || [];
		},
	});
	define(element, 'getBoundingClientRect', {
		writable: true,
		value() {
			const all = this.rects || [];
			if (!all.length) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
			const left = Math.min(...all.map((r) => r.left));
			const right = Math.max(...all.map((r) => r.right));
			const top = Math.min(...all.map((r) => r.top));
			const bottom = Math.max(...all.map((r) => r.bottom));
			return { left, right, top, bottom, width: right - left, height: bottom - top };
		},
	});
	doc.createRange = () => {
		let node = null;
		let letter = false;
		return {
			selectNodeContents(one) {
				node = one;
				letter = false;
			},
			setStart(one) {
				node = one;
				letter = true; // (the engine sets a range by hand on a text's first letter only)
			},
			setEnd() {},
			getClientRects() {
				const lines = node ? textsIn(node).flatMap((one) => one.rects || []) : [];
				return letter ? lines.slice(0, 1) : lines;
			},
		};
	};
	doc.createTreeWalker = (root, show, filter = null) => {
		const found = [];
		const walk = (parent) => {
			for (const node of parent.childNodes) {
				const shown = (show & (node.nodeType === 1 ? 1 : 4)) !== 0;
				const verdict = shown ? (filter ? filter.acceptNode(node) : 1) : 3;
				if (verdict === 1) found.push(node);
				if (verdict !== 2) walk(node);
			}
		};
		walk(root);
		let at = -1;
		return {
			nextNode() {
				at += 1;
				return found[at] || null;
			},
		};
	};
}

/**
 * A page view whose page is laid out by hand. `ctx` is made with contextFor(options). `css(element, values)`
 * gives an element computed values over PLAIN; a function in them is asked at every read of the style, as a
 * browser reckons a style afresh once an attribute was changed.
 */
export function laidView(options = {}) {
	const view = fakeView(options);
	const { doc, win } = view;
	browserLike(doc);
	place(doc.body, on(0, 0, SHEET));
	const styles = new Map();
	win.getComputedStyle = (element) => {
		const own = styles.get(element) || {};
		const style = { getPropertyValue: (name) => element.style.getPropertyValue(name) };
		for (const [name, value] of Object.entries({ ...PLAIN, ...own })) style[name] = typeof value === 'function' ? value() : value;
		return style;
	};
	const css = (element, values) => {
		styles.set(element, { ...(styles.get(element) || {}), ...values });
		return element;
	};
	return { ...view, css };
}

/**
 * Makes the view's window one that repeats a table's head in columns. The engine asks that of the browser
 * itself, once a window (paginate.js > headsRepeat): of a small table in two columns, whose first row in the
 * second one starts under a head. Here that table is answered for by hand; a window without this answer says no.
 */
export function repeatsHeads({ win, doc }) {
	const cell = (left, top) => ({ getClientRects: () => [{ left, top, width: 100, height: 20 }] });
	const { createElement } = doc;
	win.CSSLayerBlockRule = function CSSLayerBlockRule() {};
	doc.createElement = (tag) => {
		const box = createElement.call(doc, tag);
		box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 440, height: 120 });
		box.querySelector = () => cell(0, 0);
		box.querySelectorAll = () => [cell(0, 20), cell(240, 20)];
		return box;
	};
	try {
		if (!headsRepeat({ win, doc })) throw new Error('the engine asks for a repeated head in another way now: answer it here (paginate.js > headsRepeat)');
	} finally {
		doc.createElement = createElement;
	}
}

/** The api a measure hands its readers, on `sheets` sheets. */
export function sheetsApi({ sheets = 3, H = SHEET } = {}) {
	return {
		W: 600,
		H,
		sheets,
		pitch: PITCH,
		originX: 0,
		colOfX: (x) => Math.floor(x / PITCH),
		textSheetOf: (element) => (element.getClientRects().length ? Math.floor(element.getClientRects()[0].left / PITCH) + 1 : 1),
	};
}

/**
 * A listing as the site's code block builds it: each line a span with its text and a <br>, line numbers in a
 * span of their own where `numbered`.
 */
export function listing(doc, lines, { numbered = false, attrs = {} } = {}) {
	const rows = lines.map((line) => h(doc, 'span', { class: 'token-line' }, numbered ? h(doc, 'span', { class: 'codeLineNumber_x1' }) : null, h(doc, 'span', { class: 'token plain' }, line), h(doc, 'br')));
	const code = h(doc, 'code', { class: 'codeBlockLines_x1' }, rows);
	return h(doc, 'div', { class: 'language-text theme-code-block', ...attrs }, h(doc, 'div', { class: 'codeBlockContent_x1' }, h(doc, 'pre', { class: 'prism-code' }, code)));
}

/** A listing's lines as they stand, copies of head lines among them. */
export function linesOf(block) {
	return block.querySelectorAll('.token-line');
}

/** Rects joined into one piece a sheet. */
function pieces(rects) {
	const bySheet = new Map();
	for (const r of rects) {
		const sheet = Math.floor(r.left / PITCH);
		const seen = bySheet.get(sheet);
		bySheet.set(sheet, seen ? [Math.min(seen[0], r.top), Math.max(seen[1], r.bottom)] : [r.top, r.bottom]);
	}
	return Array.from(bySheet, ([sheet, [top, bottom]]) => on(sheet, top, bottom));
}

/**
 * Lays a listing's lines on sheets from `top` px down sheet `sheet`: ROW px a line, a line that does not fit
 * opens the next sheet and takes along the lines it is tied to. Tied: a copy of a head line to the line after
 * it (_heads.scss), the first five lines and the last five to their neighbours (_code.scss). Says where every
 * line, every text and the listing itself is, for the page as it stands: call it again after a change.
 * Returns the sheet each line stands on.
 */
export function pour(block, { sheet = 0, top = 0, H = SHEET } = {}) {
	const lines = linesOf(block);
	const copy = (line) => line.classList.contains('pe-code-head');
	const tied = lines.map((line, i) => i < lines.length - 1 && (copy(line) || i < 5 || (!copy(lines[i + 1]) && i + 1 >= lines.length - 5)));
	let y = top;
	let at = sheet;
	for (let i = 0; i < lines.length; ) {
		let end = i;
		while (tied[end]) end += 1;
		const tall = (end - i + 1) * ROW;
		if (y + tall > H && y > 0) {
			at += 1;
			y = 0;
		}
		for (; i <= end; i += 1) {
			if (y + ROW > H) {
				at += 1;
				y = 0;
			}
			const r = on(at, y, y + ROW);
			place(lines[i], r);
			for (const text of textsIn(lines[i])) place(text, r);
			y += ROW;
		}
	}
	const all = lines.flatMap((line) => line.rects);
	for (let box = lines[0].parentElement; box; box = box === block ? null : box.parentElement) place(box, ...pieces(all));
	return lines.map((line) => Math.floor(line.rects[0].left / PITCH));
}
