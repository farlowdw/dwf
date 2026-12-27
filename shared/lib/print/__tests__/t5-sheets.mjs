/**
 * t5-sheets.mjs: a page that lays itself out on sheets, for the tests of the hole repairs
 * (../measure/holes.js). Every repair is of one kind: change the page a little, measure, keep the change
 * where the block came back, take it back where it did not. With boxes placed by hand a test has to say
 * itself what comes back. Here the page says it: a small layout puts the blocks on sheets of `high` px,
 * afresh at every measure, from the page as it then stands (its inline sizes and spaces, its marks).
 *
 * WHAT IT LAYS OUT, as a browser does
 *   - blocks one under the other. The space between two is the larger of the two spaces that meet there; a
 *     first child's space runs out through a parent with nothing above it (no padding, no rule), a last
 *     child's likewise below;
 *   - a block that stays whole (staysWhole: the stylesheet's rules and the marks) and does not fit what is
 *     left of its sheet goes to the next one, where the space above it takes no room. Text breaks between its
 *     lines, two at least on each side;
 *   - a block held to the next one (look.after or look.before: 'avoid') goes over with it; one with a break
 *     before it (look.before: 'page') opens a sheet;
 *   - what closes a box below (its padding and rule, the descent of the line a picture stands on) goes over
 *     alone where it finds no room, as Chrome does;
 *   - a table's head stands again at the top of each sheet the table goes on to (look.again: its height), and
 *     the padding and rules of a box that has them on every piece (look.copied, as notes have) at the head and
 *     the foot of each;
 *   - a box that breaks is stretched to the foot of its sheet, so only ink says where a sheet ends;
 *   - a container with no box of its own (look.through, as display: contents) has its children stand in its
 *     place: it has no box, they have theirs.
 *   It knows no widths and no floats: things side by side are a `row`, as tall as its tallest.
 *
 * WHAT IT WATCHES
 *   - a box, a style or a line of text read outside a measure throws: between two measures the real page is
 *     not laid out, and what is read there is wrong;
 *   - a change between two measures that the ledger did not tell of fails the test (told.mjs).
 *
 * HOW TO USE IT
 *   const page = sheets(); page.write(page.words(15), page.box('figure', {}, {}, picture)); page.run()
 *   A block's `look` is what a stylesheet would say of it, in px: above, below (its spaces), padTop,
 *   padBottom, ruleTop, ruleBottom, descent (under the last line), height and width (a picture, a formula, a
 *   card), lines (text), tail (lines of loose text after its children), after ('avoid'), before ('avoid',
 *   'page'), again, copied, row, absolute, none (no box at all), through, whole (overrules staysWhole), mono (it is never cut, and no rule says so), type (its size), vars (custom
 *   properties), swells (px a block of text grows by while a repair's mark stands on the page: what no reckoning
 *   made before the change can see, so a first try fails and what comes after it can be watched). Of a picture
 *   besides, what its style says of its size: display, zoom (it stands in a box drawn at that share, and the px of
 *   its style come out so much smaller), pad (a padding all round, which the px of its style leave out) and least
 *   ({ width, height }: no smaller than that, unless its own style says otherwise). page.calls is
 *   why each measure was asked, page.tries the marks that stood on the page at each try, page.step() the last
 *   line of the log.
 *
 * HOW TO CHANGE IT
 *   A new rule of the stylesheet about what stays whole goes into WHOLE; a new thing a block can have, into
 *   the look, numbersOf() and unbroken(). Keep it small: what a real page does is proved in the lab.
 */

import { closeHoles } from '../measure/holes.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { toldGuard } from './told.mjs';

/** Px from one sheet's column to the next, how wide the text is, and how far the page's top is scrolled off. */
const PITCH = 2000;
const WIDE = 600;
const TOP = -70;

/** The height of a line of text, in px. */
export const LINE = 20;

/** What the stylesheet keeps whole, but for what the marks say (css/print: _pictures, _admonitions, _code, _type, _maths, _paper-forms). */
const WHOLE = 'img, svg, figure, tr, .theme-admonition, .docusaurus-mermaid-container, .katex-display, [data-pe-figure], .pe-anim, .pe-card, .pe-doc-card, .pe-doc-page';
const HELD = ['data-pe-whole', 'data-pe-solid', 'data-pe-short'];

/** What draws ink of its own besides text. */
const PICTURES = 'img, svg, canvas, video, iframe, hr, .katex-display';

/** An article with an empty text, as findRoots() (../page.js) looks for it. */
function emptyPage(win) {
	const doc = win.document;
	const text = h(doc, 'div', { class: 'theme-doc-markdown markdown' });
	const article = h(doc, 'article', {}, text);
	doc.body.appendChild(h(doc, 'div', { id: '__docusaurus' }, h(doc, 'main', {}, article)));
	return { text, article };
}

/** A page of sheets `high` px tall (see the header). */
export function sheets({ high = 1000 } = {}) {
	const view = fakeView({ make: emptyPage });
	const { win, doc, text } = view;
	const ctx = view.contextFor({});
	const looks = new Map();
	/** The layout that stands, inside a measure: { boxes, lines, count }; null between two. */
	let laid = null;
	/** True while a repair's mark stands on the page: what `swells` grows then. */
	let swollen = false;

	const standing = (what) => {
		if (!laid) throw new Error(`${what} read outside a measure: nothing is laid out there`);
		return laid;
	};
	const lookOf = (el) => looks.get(el) || {};
	// (An element's tag and class stay as they are, and a page is laid out many times: what they say is asked once.)
	const known = new Map();
	const is = (el, selector) => {
		if (!known.has(selector)) known.set(selector, new Map());
		const answers = known.get(selector);
		if (!answers.has(el)) answers.set(el, el.matches(selector));
		return answers.get(el);
	};
	const rectOf = (one) => {
		const left = one.col * PITCH + (one.left || 0);
		const top = one.top + TOP;
		return { left, right: left + one.width, top, bottom: top + one.height, width: one.width, height: one.height };
	};
	const dress = (el) => {
		el.getClientRects = () => (standing('a box').boxes.get(el) || []).map(rectOf);
		el.getBoundingClientRect = () => {
			const all = (standing('a box').boxes.get(el) || []).map(rectOf);
			if (!all.length) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
			const left = Math.min(...all.map((r) => r.left));
			const right = Math.max(...all.map((r) => r.right));
			const top = Math.min(...all.map((r) => r.top));
			const bottom = Math.max(...all.map((r) => r.bottom));
			return { left, right, top, bottom, width: right - left, height: bottom - top };
		};
		// (fakeDom.mjs has the first element child only)
		Object.defineProperty(el, 'lastElementChild', { get: () => el.children[el.children.length - 1] || null, configurable: true });
		return el;
	};
	for (const el of doc.getElementsByTagName('*')) dress(el);
	const make = doc.createElement.bind(doc);
	doc.createElement = (tag) => dress(make(tag));
	doc.createRange = () => {
		let node = null;
		return {
			selectNodeContents(one) {
				node = one;
			},
			getClientRects: () => (standing('a line of text').lines.get(node) || []).map(rectOf),
		};
	};
	// (elements and text, with a filter: 1 takes a node, 2 leaves it out with all inside it, 3 the node alone)
	doc.createTreeWalker = (root, show, filter = null) => {
		const found = [];
		const walk = (parent) => {
			for (const child of parent.childNodes) {
				const asked = (child.nodeType === 1 ? show & 1 : show & 4) !== 0;
				const answer = !asked ? 3 : filter ? filter.acceptNode(child) : 1;
				if (answer === 2) continue;
				if (answer === 1) found.push(child);
				walk(child);
			}
		};
		walk(root);
		let at = -1;
		return { nextNode: () => found[(at += 1)] || null };
	};

	/**
	 * A length an inline style holds, in px, or NaN where there is none; one less a custom property of the element's own
	 * is reckoned as a browser does. A length nobody can read throws: a browser would drop it.
	 */
	const inline = (el, property) => {
		const said = el.style.getPropertyValue(property);
		if (said === '') return Number.NaN;
		const [, length, name, otherwise] = /^calc\((-?[\d.]+px) - var\((--[\w-]+), (-?[\d.]+px)\)\)$/.exec(said) || [null, said, null, '0px'];
		if (!/^-?[\d.]+px$/.test(length)) throw new Error(`${property}: ${said} is no length`);
		return Number.parseFloat(length) - Number.parseFloat((name && el.style.getPropertyValue(name)) || otherwise);
	};
	const either = (own, sheet) => (Number.isNaN(own) ? sheet || 0 : own);
	/** The least a picture is drawn at on one side, in the px of its style: what its own style says, or the stylesheet (look.least). */
	const leastOn = (el, side) => {
		const said = el.style.getPropertyValue(`min-${side}`);
		return said === '' ? (lookOf(el).least || {})[side] || 0 : Number.parseFloat(said);
	};
	/** One side of a picture as drawn: what its own style says, with the padding round it and in the zoom it stands in; `sheet`, as the look has it, where it says nothing. */
	const sideOf = (el, side, sheet) => {
		const said = inline(el, side);
		return Number.isNaN(said) ? sheet || 0 : (Math.max(said, leastOn(el, side)) + 2 * (lookOf(el).pad || 0)) * (lookOf(el).zoom || 1);
	};
	/** The room under a tab panel that ends its sheet, where it is written by its own name: the stylesheet reads that for the panel's margin (css/print/_dropdowns-tabs.scss). */
	const roomOf = (el) => (el.hasAttribute('data-pe-tab-end') ? Number.parseFloat(el.style.getPropertyValue('--pe-panel-room')) : Number.NaN);
	const numbersOf = (el) => {
		const look = lookOf(el);
		return {
			above: either(inline(el, 'margin-top'), look.above),
			below: either(inline(el, 'margin-bottom'), either(roomOf(el), look.below)),
			head: (look.padTop || 0) + (look.ruleTop || 0),
			floor: (look.descent || 0) + (look.padBottom || 0) + (look.ruleBottom || 0) + (swollen ? look.swells || 0 : 0),
		};
	};
	/** What a picture's style says of its size: its sides as drawn, out of the zoom and without the padding, and the least of each. */
	const sizeSaid = (el) => {
		const { zoom = 1, pad = 0 } = lookOf(el);
		const { width, height } = drawn(el);
		return { width: `${width / zoom - 2 * pad}px`, height: `${height / zoom - 2 * pad}px`, minWidth: `${leastOn(el, 'width')}px`, minHeight: `${leastOn(el, 'height')}px` };
	};
	win.getComputedStyle = (el) => {
		standing('a style');
		const look = lookOf(el);
		const { above, below } = numbersOf(el);
		return {
			...(look.display ? { display: look.display } : {}),
			...(is(el, 'img, svg') ? sizeSaid(el) : {}),
			marginTop: `${above}px`,
			marginBottom: `${below}px`,
			paddingTop: `${look.padTop || 0}px`,
			paddingBottom: `${look.padBottom || 0}px`,
			borderTopWidth: `${look.ruleTop || 0}px`,
			borderBottomWidth: `${look.ruleBottom || 0}px`,
			boxDecorationBreak: look.copied ? 'clone' : 'slice',
			position: look.absolute ? 'absolute' : 'static',
			float: 'none',
			breakBefore: look.before || 'auto',
			breakAfter: look.after || 'auto',
			breakInside: staysWhole(el) && !look.mono ? 'avoid' : 'auto',
			fontSize: `${look.type || 16}px`,
			lineHeight: `${look.line || 20}px`,
			getPropertyValue: (name) => el.style.getPropertyValue(name) || (look.vars && look.vars[name]) || '',
		};
	};

	/** A picture's size as drawn: its own, what is written on it, or what its frame's property says (data-pe-frame). */
	const drawn = (el) => {
		const look = lookOf(el);
		const frame = is(el, 'img, svg') ? el.closest('[data-pe-frame]') : null;
		const held = frame ? inline(frame, frame.getAttribute('data-pe-frame')) : Number.NaN;
		if (!Number.isNaN(held)) return { height: held, width: ((look.width || WIDE) * held) / look.height };
		return { height: sideOf(el, 'height', look.height), width: sideOf(el, 'width', look.width || WIDE) };
	};

	const staysWhole = (el) => {
		const look = lookOf(el);
		if (look.whole !== undefined) return look.whole;
		if (HELD.some((mark) => el.hasAttribute(mark))) return true;
		if (el.hasAttribute('data-pe-tall')) return false;
		return Boolean(look.row) || is(el, WHOLE) || look.height !== undefined || (look.lines > 0 && look.lines < 4);
	};
	// (a container with no box of its own, look.through: its children stand in its place)
	const inFlow = (el) => el.children.flatMap((kid) => (lookOf(kid).through ? inFlow(kid) : [kid])).filter((kid) => !lookOf(kid).none && !lookOf(kid).absolute);
	const isLeaf = (el) => lookOf(el).height !== undefined || lookOf(el).lines !== undefined;

	/** An element as it stands unbroken: its height, the spaces that run out of it, and where its children stand in it. */
	const unbroken = (el) => {
		const look = lookOf(el);
		const { above, below, head, floor } = numbersOf(el);
		if (look.height !== undefined) return { height: drawn(el).height, above, below, kids: [] };
		if (look.lines !== undefined) return { height: head + look.lines * LINE + floor, above, below, kids: [], text: head };
		const kids = inFlow(el).map((kid) => ({ kid, m: unbroken(kid), at: 0, left: 0 }));
		const loose = (look.tail || 0) * LINE;
		if (look.row) {
			let tallest = 0;
			kids.forEach((one, k) => {
				one.at = head + one.m.above;
				one.left = k * 10;
				tallest = Math.max(tallest, one.m.above + one.m.height + one.m.below);
			});
			return { height: head + tallest + floor, above, below, kids };
		}
		let y = head;
		let last = 0;
		let out = above;
		kids.forEach((one, k) => {
			if (k > 0) y += Math.max(last, one.m.above);
			else if (head > 0) y += one.m.above;
			else out = Math.max(above, one.m.above);
			one.at = y;
			y += one.m.height;
			last = one.m.below;
		});
		if (loose) {
			const at = y + last;
			return { height: at + loose + floor, above: out, below, kids, text: at };
		}
		if (floor === 0 && kids.length) return { height: y, above: out, below: Math.max(below, last), kids };
		return { height: y + last + floor, above: out, below, kids };
	};

	const layOut = () => {
		const boxes = new Map();
		const lines = new Map();
		const at = { col: 0, y: 0, margin: 0, fresh: true, again: 0, foot: high };
		const turn = () => {
			at.col += 1;
			at.y = at.again;
			at.margin = 0;
			at.fresh = true;
		};
		const textOf = (el) => el.childNodes.find((node) => node.nodeType === 3);
		const line = (el, col, top) => {
			const node = textOf(el);
			if (!lines.has(node)) lines.set(node, []);
			lines.get(node).push({ col, top, height: LINE, width: WIDE });
		};
		/** An element that stands unbroken, and all inside it, at a place. */
		const stand = (el, m, col, top, left = 0) => {
			boxes.set(el, [{ col, top, left, height: m.height, width: isLeaf(el) && lookOf(el).height !== undefined ? drawn(el).width : WIDE }]);
			const count = lookOf(el).lines || lookOf(el).tail || 0;
			for (let k = 0; k < count; k += 1) line(el, col, top + m.text + k * LINE);
			// (a formula's or a card's own text, inside a block of a given height: one line of ink as tall as it is)
			if (lookOf(el).height !== undefined && textOf(el)) lines.set(textOf(el), [{ col, top, height: m.height, width: WIDE }]);
			for (const one of m.kids) stand(one.kid, one.m, col, top + one.at, left + one.left);
		};
		const holds = (one, next) => Boolean(next) && (lookOf(one).after === 'avoid' || lookOf(next).before === 'avoid');
		/** Px that must stand under kid `k` on its sheet: the next one's, where the two are held together. */
		const held = (kids, k) => {
			if (!holds(kids[k], kids[k + 1])) return 0;
			return Math.max(unbroken(kids[k]).below, unbroken(kids[k + 1]).above) + least(kids[k + 1], held(kids, k + 1));
		};
		/** The least of an element that must stand together at its top; `under`: px held under the element. */
		const least = (el, under = 0) => {
			if (staysWhole(el)) return unbroken(el).height + under;
			const { head, floor } = numbersOf(el);
			if (lookOf(el).lines) return head + 2 * LINE;
			const kids = inFlow(el);
			if (!kids.length) return head;
			const alone = kids.length === 1;
			const next = held(kids, 0) || (alone && !lookOf(el).tail && under > 0 ? floor + under : 0);
			// (a box that has its padding and rule on every piece is closed under its first piece too)
			const closed = lookOf(el).copied && !(alone && !lookOf(el).tail && under > 0) ? floor : 0;
			return head + (head > 0 ? unbroken(kids[0]).above : 0) + least(kids[0], next) + (alone && lookOf(el).tail ? LINE : 0) + closed;
		};
		const piecesOf = (from, top, to, end) => {
			if (from === to) return [{ col: from, top, height: end - top, width: WIDE }];
			const out = [{ col: from, top, height: high - top, width: WIDE }];
			for (let col = from + 1; col < to; col += 1) out.push({ col, top: 0, height: high, width: WIDE });
			out.push({ col: to, top: 0, height: end, width: WIDE });
			return out;
		};
		/** `count` lines of an element's text from where the page stands, two at least on each side of a break; `under` px must stand below the last. */
		const flowText = (el, count, under) => {
			let left = count;
			while (left > 0) {
				let take = Math.min(left, Math.floor((at.foot - at.y) / LINE));
				if (take < left && left - take < 2) take = left - 2;
				if (take === left && under > 0 && !(at.fresh && take === count) && at.y + take * LINE + under > at.foot) take = left - 2;
				if (take < 2 && take < left && !at.fresh) take = 0;
				for (let k = 0; k < take; k += 1) line(el, at.col, at.y + k * LINE);
				at.y += take * LINE;
				if (take > 0) at.fresh = false;
				left -= take;
				if (left > 0) turn();
			}
		};
		/** Lays one element into the flow. `opens`: it is its parent's first; `joined`: its space above ran out through the parent; `under`: px held under it. */
		const put = (el, { opens = false, joined = false, under = 0 } = {}) => {
			const m = unbroken(el);
			const whole = staysWhole(el);
			if (lookOf(el).before === 'page' && !at.fresh) turn();
			let gap = at.fresh || joined ? 0 : Math.max(at.margin, m.above);
			if (!opens && !at.fresh && at.y + gap + least(el, under) > at.foot) {
				turn();
				gap = 0;
			}
			at.y += gap;
			if (whole) {
				stand(el, m, at.col, at.y);
				at.y += m.height;
				at.margin = m.below;
				at.fresh = false;
				return;
			}
			const { below, head, floor } = numbersOf(el);
			const from = at.col;
			const top = at.y;
			at.margin = 0;
			const again = (lookOf(el).again || 0) + (lookOf(el).copied ? head : 0);
			const closed = lookOf(el).copied ? floor : 0;
			at.again += again;
			at.foot -= closed;
			if (head > 0) {
				at.y += head;
				at.fresh = false;
			}
			const kids = inFlow(el);
			const tail = lookOf(el).lines || lookOf(el).tail || 0;
			// (what is held under a box is held under the last thing in it, with the box's floor between them)
			kids.forEach((kid, k) => {
				const last = k === kids.length - 1 && !tail;
				put(kid, { opens: k === 0, joined: k === 0 && head === 0, under: held(kids, k) || (last && under > 0 ? floor + under : 0) });
			});
			if (tail) {
				at.y += at.margin;
				at.margin = 0;
				flowText(el, tail, under > 0 ? floor + under : 0);
			}
			at.foot += closed;
			if (floor > 0) {
				if (!at.fresh && at.y + at.margin + floor > at.foot) turn();
				at.y += at.margin + floor;
				at.margin = below;
				at.fresh = false;
			} else {
				at.margin = Math.max(at.margin, below);
			}
			at.again -= again;
			boxes.set(el, piecesOf(from, top, at.col, at.y));
		};
		const blocks = inFlow(text);
		blocks.forEach((el, k) => put(el, { under: held(blocks, k) }));
		const count = at.fresh && at.col > 0 ? at.col : at.col + 1;
		boxes.set(text, piecesOf(0, 0, count - 1, at.y));
		for (const above of [text.parentElement, doc.body]) boxes.set(above, piecesOf(0, 0, count - 1, at.y));
		// (out of the flow: at the top of what holds it, taking no room; its text is ink as any text is)
		for (const [el, look] of looks) {
			const holder = look.absolute && el.parentElement ? boxes.get(el.parentElement) : null;
			if (!holder) continue;
			boxes.set(el, [{ ...holder[0], height: look.height || LINE }]);
			if (textOf(el)) lines.set(textOf(el), boxes.get(el));
		}
		return { boxes, lines, count };
	};

	const boxesOf = (el) => (el.getClientRects() || []).filter((r) => r.height > 0 || r.width > 0);
	const api = {
		H: high,
		W: WIDE,
		pitch: PITCH,
		originX: 0,
		cut: false,
		get sheets() {
			return standing('the count').count;
		},
		colOfX: (x) => Math.floor(x / PITCH),
		sheetOf: (el) => (boxesOf(el).length ? api.colOfX(boxesOf(el)[0].left) + 1 : null),
		lastSheetOf: (el) => (boxesOf(el).length ? api.colOfX(boxesOf(el).at(-1).left) + 1 : null),
	};

	/** What the repairs' marks on the page say now, in the page's order. */
	const marksNow = () => {
		const said = [];
		for (const el of text.querySelectorAll('*')) {
			for (const [mark, word] of [['data-pe-fitted', 'picture'], ['data-pe-squeezed', 'spaces']]) if (el.hasAttribute(mark)) said.push(`${word} ${el.getAttribute(mark)}`);
			const was = marked.get(el);
			if (was && was.short && !el.hasAttribute('data-pe-short')) said.push('listing let break');
			if (was && !was.tall && el.hasAttribute('data-pe-tall')) said.push(el.hasAttribute('data-pe-whole') ? 'box marked twice' : 'box let break');
		}
		return said.join(', ');
	};
	/** The marks each element had when run() began (what marksNow() compares with). */
	let marked = new Map();

	/** Lays the page out as it stands, runs `fn(api)` inside the layout, and takes the layout away. */
	const read = (fn) => {
		swollen = marksNow() !== '';
		laid = layOut();
		try {
			return fn(api);
		} finally {
			laid = null;
		}
	};

	const calls = [];
	const tries = [];
	const page = {
		ctx,
		doc,
		win,
		text,
		high,
		calls,
		tries,
		api,
		read,
		looks,
		/** fails(why, n): true makes the nth measure (from 1) one that failed, which answers null. */
		fails: null,
		/** Asked before each measure: a test's own change of the world, or a note of what it sees. */
		before: null,

		/** An element with a look, and what is in it (elements and strings). One with a height and a string in it is a block of text exactly that tall. */
		box(tag, attributes = {}, look = {}, ...inside) {
			const el = h(doc, tag, attributes, ...inside);
			looks.set(el, look);
			return el;
		},
		/** A paragraph of so many lines. */
		words(lines, look = {}, attributes = {}) {
			return page.box('p', attributes, { lines, ...look }, 'Words.');
		},
		/** A picture so many px tall as drawn; `natural`: its own pixels across (0: not loaded). */
		picture(height, look = {}, { natural = 1200, ...attributes } = {}) {
			const el = page.box('img', attributes, { height, width: WIDE, ...look });
			el.naturalWidth = natural;
			return el;
		},
		/** A drawing so many px tall; `view`: its view box ([w, h], null for none), `type`: the sizes of its labels, in its own units. */
		drawing(height, look = {}, { view = [WIDE, height], type = [], ...attributes } = {}) {
			const labels = type.map((size) => page.box('text', {}, { type: size }, 'Label'));
			const el = page.box('svg', attributes, { height, width: WIDE, ...look }, ...labels);
			if (view) el.viewBox = { baseVal: { width: view[0], height: view[1] } };
			return el;
		},
		/** A listing of so many lines; `short`: held whole. Six lines stay together at each end, as the stylesheet has it. */
		listing(lines, look = {}, { short = true } = {}) {
			const rows = Array.from({ length: lines }, (_, k) => page.box('div', { class: 'token-line' }, { lines: 1, ...(k < 5 && k < lines - 1 ? { after: 'avoid' } : {}), ...(k >= lines - 5 && k > 0 ? { before: 'avoid' } : {}) }, 'code'));
			return page.box('div', { class: 'theme-code-block', ...(short ? { 'data-pe-short': '' } : {}) }, { padTop: 10, padBottom: 10, ...look }, ...rows);
		},
		/** Puts blocks at the end of the page's text. */
		write(...blocks) {
			for (const block of blocks.flat()) text.appendChild(block);
			return page;
		},

		measureOnce(why, fn) {
			page.guard.measured(why);
			calls.push(why);
			if (page.before) page.before(why, calls.length);
			if (why === 'fit') tries.push(marksNow());
			if (page.fails && page.fails(why, calls.length)) return null;
			return read((one) => ({ answer: fn ? fn(one) : undefined, sheets: one.sheets, ms: 0 }));
		},
		guard: null,
		/** closeHoles() on the page, under the watch of told.mjs. */
		run(...args) {
			marked = new Map(text.querySelectorAll('*').map((el) => [el, { short: el.hasAttribute('data-pe-short'), tall: el.hasAttribute('data-pe-tall') }]));
			calls.length = 0;
			tries.length = 0;
			page.guard = toldGuard(ctx);
			const report = closeHoles(page.ctx, page.measureOnce, ...args);
			page.guard.done();
			return report;
		},
		/** What the last run wrote into the log: { looks, after, closed, left, tried, tries, of }. */
		step: () => ctx.log.read().steps.filter((one) => one.name === 'holes').at(-1).data,

		/** The page to the letter, but for the order of an element's attributes (the one thing the ledger cannot give back: ../ledger.js). */
		still() {
			const write = (node) => {
				if (node.nodeType === 3) return node.nodeValue;
				const attributes = node.attributes.map(({ name, value }) => ` ${name}="${value}"`).sort().join('');
				return `<${node.localName}${attributes}>${node.childNodes.map(write).join('')}</${node.localName}>`;
			};
			return write(doc.documentElement);
		},

		/** Where an element stands: { first, last } (its sheets) and { top, bottom } (px down its first and its last sheet); null without a box. */
		where(el) {
			return read(() => {
				const boxes = laid.boxes.get(el);
				if (!boxes) return null;
				return { first: boxes[0].col + 1, last: boxes.at(-1).col + 1, top: boxes[0].top, bottom: boxes.at(-1).top + boxes.at(-1).height };
			});
		},
		/** How many sheets the page takes. */
		count() {
			return read((one) => one.sheets);
		},
		/** The share of each sheet but the last that is empty at its foot, told from the ink alone, by this file's own reading. */
		feet() {
			return read(() => {
				const foot = new Array(laid.count).fill(0);
				const note = (one) => {
					if (one.height > 0) foot[one.col] = Math.max(foot[one.col], one.top + one.height);
				};
				for (const [el, boxes] of laid.boxes) if (is(el, PICTURES)) boxes.forEach(note);
				for (const all of laid.lines.values()) all.forEach(note);
				return foot.slice(0, -1).map((px) => (high - px) / high);
			});
		},
	};
	return page;
}
