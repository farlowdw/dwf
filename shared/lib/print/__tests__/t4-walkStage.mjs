/**
 * t4-walkStage.mjs: a page whose boxes have styles, for the tests of the measure's walk of the boxes
 * (paginate-walk.test.mjs, paginate-walk-chance.test.mjs). The fake page of fakeDom.mjs lays nothing out and
 * knows no style sheet, and the walk asks nothing but computed styles. So here a test says what the page's
 * rules are and the stage answers as a browser's cascade would: what the rules give, over it what the box's
 * own style attribute says (the walk's marks are written there), over that the frame's rule that hides the
 * formulas' hidden copies, as long as its style element stands in the head.
 *
 * WHAT IT GIVES
 *   walkStage(options)        a page as standing() meets it in a browser, and what a test asks of it (below)
 *   asWhole(stage)            the page's boxes as a layout made afresh marks them, every box looked at: what a
 *                             walk made from the one before must come to. Asked while the test's layout rests.
 *   follow(layout, ledger)    the layout told of the ledger's changes as the settle's measurer tells it
 *   own(mark), after(mark), holding(mark), within(mark)   when a rule of the page's holds for an element, by an
 *                             attribute: its own, `[mark] + *`, `:has(> [mark])`, `[mark] *`
 *   SCROLLS, STILL            what a rule gives a box that scrolls, and one that is made not to
 *   drawing(doc, ...)         h() for an element of a drawing: in the drawings' namespace
 *
 * HOW TO CHANGE IT
 *   A property the walk begins to read goes into PLAIN with the value a plain box has, and into WRITTEN when
 *   the walk writes it too. What the fake page lacks for a new question of the measure's goes in beside
 *   createTreeWalker below.
 */

import { headsRepeat, standing } from '../measure/paginate.js';
import { MADE } from '../page.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The namespace of a drawing's elements. */
const DRAWINGS = 'http://www.w3.org/2000/svg';

/** What a computed style says of a plain box: a block that scrolls nothing, breaks where it likes and is laid out whole. */
const PLAIN = Object.freeze({
	display: 'block', whiteSpace: 'normal', overflowX: 'visible', overflowY: 'visible', minWidth: '0px', minHeight: '0px',
	breakBefore: 'auto', breakAfter: 'auto', breakInside: 'auto', contentVisibility: 'visible', contain: 'none', marginLeft: '0px', marginRight: '0px',
});

/** The properties of a style attribute the stage reads back, and what each sets. */
const WRITTEN = Object.entries({
	overflow: ['overflowX', 'overflowY'], display: ['display'], 'min-width': ['minWidth'], 'min-height': ['minHeight'],
	'break-before': ['breakBefore'], 'break-after': ['breakAfter'], 'break-inside': ['breakInside'],
	'content-visibility': ['contentVisibility'], contain: ['contain'], 'margin-right': ['marginRight'],
});

/** How wide a Letter sheet's text is, in px, and the step from one column of the layout to the next. */
const SHEET = 663;
const STEP = 759;

/** A box that scrolls, as a rule gives it (the walk makes it clip), and one that a rule makes stand still again. */
export const SCROLLS = Object.freeze({ overflowX: 'auto', overflowY: 'auto' });
export const STILL = Object.freeze({ overflowX: 'visible', overflowY: 'visible' });

export const own = (mark) => (element) => element.hasAttribute(mark);
export const after = (mark) => (element) => Boolean(element.previousElementSibling && element.previousElementSibling.hasAttribute(mark));
export const holding = (mark) => (element) => element.children.some((child) => child.hasAttribute(mark));
export const within = (mark) => (element) => {
	for (let above = element.parentElement; above; above = above.parentElement) if (above.hasAttribute(mark)) return true;
	return false;
};

/** An element of a drawing. */
export function drawing(doc, tag, attributes, ...children) {
	const element = h(doc, tag, attributes, ...children);
	element.namespaceURI = DRAWINGS;
	return element;
}

/** A docs page of few boxes, each with an id, so that a test can name every box a walk looks at. */
function walkPage(win) {
	const doc = win.document;
	doc.documentElement.setAttribute('class', 'docs-wrapper plugin-docs docs-doc-page');
	const text = h(doc, 'div', { id: 'text', class: 'theme-doc-markdown markdown' });
	const article = h(doc, 'article', { id: 'article' }, text);
	doc.body.appendChild(h(doc, 'div', { id: 'banner' }));
	doc.body.appendChild(h(doc, 'div', { id: '__docusaurus' }, h(doc, 'nav', { id: 'nav' }), article, h(doc, 'footer', { id: 'foot' })));
	doc.body.appendChild(h(doc, 'div', { id: 'portal' }));
	return { doc, html: doc.documentElement, article, text };
}

/** Makes a window's engine one that repeats a table's head in columns by itself, and asks it, so that no test meets the question. */
function repeatsHeads(win) {
	const doc = win.document;
	win.CSSLayerBlockRule = function CSSLayerBlockRule() {};
	const plain = doc.createElement.bind(doc);
	doc.createElement = (tag) => {
		const element = plain(tag);
		// (The fake page parses no markup: the question's table is set down here, with a row under a head in the second column.)
		Object.defineProperty(element, 'innerHTML', {
			set() {
				const at = (cell, left, top) => Object.assign(cell, { getClientRects: () => [{ left, top, width: 100, height: 20, bottom: top + 20 }] });
				element.appendChild(h(doc, 'table', {}, h(doc, 'thead', {}, h(doc, 'tr', {}, at(plain('th'), 0, 0))), h(doc, 'tbody', {}, at(plain('tr'), 240, 20))));
				element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 440, height: 120 });
			},
		});
		return element;
	};
	const answer = headsRepeat({ win, doc });
	delete doc.createElement;
	if (!answer) throw new Error('the stage could not say that heads are repeated');
}

/** By page: what says whether one of its boxes is laid out (walkStage sets it; an element's checkVisibility asks it). */
const LAID_OUT = new WeakMap();

/** What the fake page lacks for the walk: a walk over elements that takes a filter's word, all inside an element by tag, rects (of nothing drawn), and whether a box is laid out. */
function giveWalks(doc) {
	const texts = doc.createTreeWalker.bind(doc);
	doc.createTreeWalker = (root, show, filter) => {
		if (show !== 1) return texts(root, show, filter);
		const found = [];
		// (the filter's words: 1 the element, 2 neither it nor what is in it, 3 only what is in it)
		const walk = (node) => {
			for (const child of node.children) {
				const word = filter.acceptNode(child);
				if (word === 1) found.push(child);
				if (word !== 2) walk(child);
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
	const element = Object.getPrototypeOf(doc.body);
	element.getElementsByTagName = function getElementsByTagName(tag) {
		return this.querySelectorAll(tag);
	};
	element.getClientRects = () => [];
	element.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
	element.checkVisibility = function checkVisibility() {
		const laidOut = LAID_OUT.get(this.ownerDocument);
		return laidOut ? laidOut(this) : true;
	};
}

/**
 * The page. Options: `rules`, the page's rules in their order ([[when, gives]], `when` a function of the
 * element or a selector); `heads`, who repeats a table's head: 'browser', or 'rows' where the engine does not;
 * `make`, a builder of another page (fakeDom.mjs has three).
 * Returns the view's parts (win, doc, text, log, cache, ...), `ctx`, its `ledger`, and:
 *   box(id, attributes, ...children)   a div with that id (the attributes may be left out); put(...boxes) sets boxes
 *               down at the end of the text; at(id) finds one
 *   rule(when, gives)   one more rule of the page's
 *   sheet()     one more style sheet of the page's, come by itself (not through the ledger)
 *   up()        which of the measure's own style elements stand in the head, in order: 'print rule' and 'unseen'
 *               (the frame's two), 'probe', 'columns'
 *   walked()    the boxes a walk that makes the columns asked for their style (under the probe, once the page's
 *               width was read under it; or, where a sheet is turned, with the probe gone and no columns yet),
 *               and audited() those asked under columns that stand, by id and in order, since clear()
 *   seen        everything the browser was asked since clear(): { what: 'style', of, up }, { what: 'laid out', up }, { what: 'scroll' }
 *   marked()    the boxes that carry the walk's marks now, by id
 *   body()      the page's body as text: every mark of the layout on the page's own boxes shows in it
 *   cost        what a question takes by the window's clock, in ms: { width (the widest box read), look (a style), layout }
 *   wide        how wide the page's widest box is under the probe (a sheet's width: nothing sticks out)
 */
export function walkStage({ rules = [], heads = 'browser', make = walkPage } = {}) {
	const view = fakeView({
		make(win) {
			const parts = make(win);
			if (heads === 'browser') repeatsHeads(win);
			return parts;
		},
	});
	const { win, doc, text } = view;
	const ctx = view.contextFor({ paper: 'letter' });
	const page = [];
	const rule = (when, gives) => page.push([typeof when === 'function' ? when : (element) => element.matches(when), gives]);
	for (const [when, gives] of rules) rule(when, gives);
	const stage = { cost: { width: 0, look: 0, layout: 0 }, wide: SHEET };
	const seen = [];

	const ours = (style) => {
		if (style.localName !== 'style' || !style.hasAttribute(MADE)) return null;
		if (style.hasAttribute('data-pe-measure')) return 'columns';
		if (style.textContent.startsWith('.katex-mathml')) return 'unseen';
		return style.textContent.startsWith('@layer') ? 'print rule' : 'probe';
	};
	const up = () => doc.head.children.map(ours).filter(Boolean).join(', ');

	/** The computed style: the page's rules in their order, the element's own style attribute, the frame's rule. */
	const computed = (element) => {
		const style = { ...PLAIN };
		for (const [when, gives] of page) if (when(element)) Object.assign(style, gives);
		for (const [property, names] of WRITTEN) {
			const value = element.style.getPropertyValue(property);
			if (value) for (const name of names) style[name] = value;
		}
		// (Neither axis stays visible, or clips, beside one that scrolls: it computes to auto, or to hidden.)
		const still = (value) => value === 'visible' || value === 'clip';
		const beside = (one, other) => (still(other) || !still(one) ? one : { visible: 'auto', clip: 'hidden' }[one]);
		[style.overflowX, style.overflowY] = [beside(style.overflowX, style.overflowY), beside(style.overflowY, style.overflowX)];
		for (const one of doc.head.children) {
			const hides = ours(one) === 'unseen' ? /^([^{]+) \{ display: none !important; \}$/.exec(one.textContent) : null;
			if (hides && element.matches(hides[1])) style.display = 'none';
		}
		return { ...style, getPropertyValue: () => '' };
	};
	win.CSS = { supports: (what) => what === 'selector(::details-content)' || what === 'page' };
	// (Under a probe the walk's questions are the ones asked after the page's width was last read under it: the
	// probe's own, and those of what is brought in from past the sheet's edge, come before. columnsUp)
	let order = 0;
	let probes = 0; // how many probes have been in the head
	let probed = false;
	const widthAt = new Map(); // by probe: when the page's width was last read under it
	const askedAt = new WeakMap(); // by question: { probe, order }
	const now = () => {
		const styles = up();
		const probe = styles.includes('probe');
		if (probe && !probed) probes += 1;
		probed = probe;
		order += 1;
		return { styles, probe: probe ? probes : 0 };
	};
	const walks = (one) => {
		const at = askedAt.get(one);
		return Boolean(at && at.probe && widthAt.has(at.probe) && at.order > widthAt.get(at.probe));
	};
	win.getComputedStyle = (element, part) => {
		const { styles, probe } = now();
		const one = { what: 'style', of: element, up: styles };
		askedAt.set(one, { probe, order });
		seen.push(one);
		win.clock += stage.cost.look;
		return part ? { contentVisibility: 'hidden' } : computed(element);
	};
	win.matchMedia = (list) => ({ matches: list === 'all' || list === 'screen' });
	win.scrollTo = (x, y) => {
		seen.push({ what: 'scroll' });
		Object.assign(win, { scrollX: x, scrollY: y });
	};
	giveWalks(doc);
	// (Whether a box is laid out at all: displayed, as is everything that holds it. The browser answers this
	// without a style being asked for, so it is none of the questions the stage counts.)
	LAID_OUT.set(doc, (element) => {
		for (let box = element; box && box.nodeType === 1; box = box.parentElement) if (computed(box).display === 'none') return false;
		return true;
	});

	// (A column box is as wide as its three columns and the gaps between them.)
	Object.defineProperty(doc.body, 'scrollWidth', {
		get() {
			win.clock += stage.cost.width;
			const { styles, probe } = now();
			if (probe) widthAt.set(probe, order);
			return styles.includes('columns') ? 2 * STEP + SHEET : stage.wide;
		},
	});
	Object.defineProperty(doc.body, 'offsetHeight', {
		get() {
			seen.push({ what: 'laid out', up: up() });
			win.clock += stage.cost.layout;
			return 0;
		},
	});
	doc.body.getBoundingClientRect = () => ({ left: 0, top: 0, right: SHEET, bottom: 879, width: SHEET, height: 879 });

	// The page's style sheets: one with a media list, those that come later, one for each style element while it is in the page.
	const linked = [{ media: { mediaText: '' }, cssRules: [{ type: 4, media: { mediaText: 'print' }, cssRules: [] }], disabled: false }];
	const written = new WeakMap();
	const sheetOf = (style) => {
		if (!written.has(style)) written.set(style, { ownerNode: style, media: { mediaText: '' }, cssRules: [], get disabled() { return Boolean(style.disabled); } });
		return written.get(style);
	};
	Object.defineProperty(doc, 'styleSheets', { get: () => [...linked, ...doc.querySelectorAll('style').map(sheetOf)] });

	const nameOf = (element) => element.id || `<${element.localName}>`;
	const asked = (during) => seen.filter((one) => one.what === 'style' && during(one.up, one)).map((one) => nameOf(one.of));
	return Object.assign(stage, view, {
		ctx,
		ledger: ctx.ledger,
		seen,
		up,
		rule,
		box(id, ...rest) {
			const given = rest.length && rest[0] && typeof rest[0] === 'object' && !rest[0].nodeType ? rest.shift() : {};
			return h(doc, 'div', { id, ...given }, ...rest);
		},
		put(...boxes) {
			for (const one of boxes) text.appendChild(one);
		},
		at: (id) => doc.getElementById(id),
		sheet() {
			const one = { media: { mediaText: '' }, cssRules: [], disabled: false };
			linked.push(one);
			return one;
		},
		clear: () => seen.splice(0),
		walked: () => asked((styles, one) => styles !== '' && !styles.includes('columns') && (!styles.includes('probe') || walks(one))),
		audited: () => asked((styles) => styles.includes('columns')),
		marked: () => doc.body.querySelectorAll('[style*="!important"]').map(nameOf),
		body() {
			const all = pageText(doc);
			return all.slice(all.indexOf('<body'));
		},
	});
}

export function asWhole(stage) {
	const layout = standing(stage.ctx, { whole: true });
	const boxes = stage.body();
	layout.end();
	return boxes;
}

/** Told as the measurer tells it: touched and put to rest before each change is made. Returns the way to stop. */
export function follow(layout, ledger) {
	return ledger.watch((nodes) => {
		layout.touch(nodes);
		layout.rest();
	});
}
