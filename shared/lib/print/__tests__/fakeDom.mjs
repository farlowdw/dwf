/**
 * fakeDom.mjs: a small stand-in for a browser's window and document, for the tests of the print
 * engine that need a page: the ledger, the names, the frame, the registry and the life cycle.
 * It keeps a real tree of nodes with attributes, classes, inline styles and a selector matcher,
 * and it spells attributes back the way a browser does (a class or a style changed by script is
 * written out afresh), because giving the page back to the letter is what those tests are about.
 * It lays nothing out: sizes, colours and sheets are proven in a real browser, not here.
 *
 * WHAT IT GIVES
 *   fakeWindow(options)   a window with a document, storage, events, a clock and timers
 *   h(doc, tag, attributes, ...children)   an element; a string child is a text node
 *   docsPage(win), blogPage(win), mdxPage(win)   the three kinds of page, built as Docusaurus
 *                         builds them, each returning its named parts
 *   pageText(doc)         the document as text, to compare a page before and after
 *   assertSame(a, b)      fails unless the two are one and the same thing. Use it, and never
 *                         assert.equal, on nodes, documents, windows and whatever holds one:
 *                         a strict assertion that fails prints both sides in full, getters
 *                         and all, and on a tree of nodes that takes a minute and says nothing.
 *
 * HOW TO CHANGE IT
 *   When a test needs something of the DOM that is not here, add it here once, behaving as the
 *   browser does, and keep it small. A new selector syntax goes into compound(); a selector the
 *   matcher does not know throws, as a browser throws on one it cannot read.
 */

import assert from 'node:assert/strict';

/** Node.TEXT_NODE's filter for a tree walker. */
const SHOW_TEXT = 4;

/** A thing in a few words, for a message: a node by its tag, id and class. */
function brief(thing) {
	if (thing === null || thing === undefined) return String(thing);
	if (thing.nodeType === 1) return `<${thing.localName}${thing.id ? ` id="${thing.id}"` : ''}${thing.className ? ` class="${thing.className}"` : ''}>`;
	if (thing.nodeType === 3) return `the text ${JSON.stringify(thing.nodeValue)}`;
	if (thing.nodeType === 9) return 'the document';
	return typeof thing === 'object' || typeof thing === 'function' ? `some ${typeof thing}` : JSON.stringify(thing);
}

/**
 * Fails unless `actual` is the very thing `expected` is. Lists are compared item by item.
 * For nodes, documents, windows and objects that hold one (see the header).
 */
export function assertSame(actual, expected, message) {
	const about = message ? `${message}: ` : '';
	if (Array.isArray(expected)) {
		assert.ok(Array.isArray(actual), `${about}not a list`);
		assert.ok(actual.length === expected.length, `${about}${actual.length} items, not ${expected.length}`);
		expected.forEach((item, at) => assertSame(actual[at], item, `${about}item ${at}`));
		return;
	}
	assert.ok(actual === expected, `${about}${brief(actual)} is not ${brief(expected)}`);
}

class FakeNode {
	constructor(doc) {
		this.ownerDocument = doc;
		this.parentNode = null;
		this.childNodes = [];
		this.nodeValue = null;
	}

	get parentElement() {
		return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
	}

	get firstChild() {
		return this.childNodes[0] || null;
	}

	get nextSibling() {
		const beside = this.parentNode ? this.parentNode.childNodes : [];
		return beside[beside.indexOf(this) + 1] || null;
	}

	get previousSibling() {
		const beside = this.parentNode ? this.parentNode.childNodes : [];
		return beside[beside.indexOf(this) - 1] || null;
	}

	get isConnected() {
		let top = this;
		while (top.parentNode) top = top.parentNode;
		return top === this.ownerDocument;
	}

	get textContent() {
		return this.childNodes.map((child) => child.textContent).join('');
	}

	/** One text node in place of all that was inside; none for an empty text. */
	set textContent(value) {
		for (const child of this.childNodes.slice()) this.removeChild(child);
		if (value !== '') this.appendChild(this.ownerDocument.createTextNode(value));
	}

	contains(other) {
		for (let node = other; node; node = node.parentNode) if (node === this) return true;
		return false;
	}

	insertBefore(node, before) {
		if (node.parentNode) node.parentNode.removeChild(node);
		const at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
		if (at < 0) throw new Error('insertBefore: the node to insert before is not a child');
		this.childNodes.splice(at, 0, node);
		node.parentNode = this;
		return node;
	}

	appendChild(node) {
		return this.insertBefore(node, null);
	}

	removeChild(node) {
		const at = this.childNodes.indexOf(node);
		if (at < 0) throw new Error('removeChild: the node is not a child');
		this.childNodes.splice(at, 1);
		node.parentNode = null;
		return node;
	}

	remove() {
		if (this.parentNode) this.parentNode.removeChild(this);
	}
}

class FakeText extends FakeNode {
	constructor(doc, value) {
		super(doc);
		this.nodeType = 3;
		this.nodeValue = value;
	}

	get textContent() {
		return this.nodeValue;
	}

	cloneNode() {
		return this.ownerDocument.createTextNode(this.nodeValue);
	}
}

/** The declarations of a style attribute's text: [{ property, value, priority }]. */
function declarationsOf(text) {
	const out = [];
	for (const part of (text || '').split(';')) {
		const at = part.indexOf(':');
		if (at < 0) continue;
		const property = part.slice(0, at).trim();
		const important = /\s*!important\s*$/.test(part);
		const value = part.slice(at + 1).replace(/\s*!important\s*$/, '').trim();
		if (property && value) out.push({ property, value, priority: important ? 'important' : '' });
	}
	return out;
}

/** Declarations as a browser spells them. */
function spell(list) {
	return list.map((entry) => `${entry.property}: ${entry.value}${entry.priority ? ' !important' : ''};`).join(' ');
}

/**
 * An inline style, lazy as Chrome's is: a change by script is kept beside the attribute and
 * written out as the attribute's text only when something asks for the attribute. Removing a
 * style attribute that was not written out yet removes the properties but leaves the writing
 * out pending, so style="" turns up at the next read (FakeElement.removeAttribute).
 */
class FakeStyle {
	constructor(element) {
		this.element = element;
		this.kept = null;
		this.pending = false;
	}

	list() {
		if (this.kept === null) this.kept = declarationsOf(this.element.held.get('style'));
		return this.kept;
	}

	/** Writes a pending change out as the attribute's text. */
	settle() {
		if (!this.pending) return;
		this.pending = false;
		this.element.held.set('style', spell(this.list()));
	}

	get cssText() {
		return spell(this.list());
	}

	getPropertyValue(property) {
		const found = this.list().find((entry) => entry.property === property);
		return found ? found.value : '';
	}

	getPropertyPriority(property) {
		const found = this.list().find((entry) => entry.property === property);
		return found ? found.priority : '';
	}

	setProperty(property, value, priority = '') {
		this.kept = this.list().filter((entry) => entry.property !== property);
		this.kept.push({ property, value: String(value), priority });
		this.pending = true;
	}

	removeProperty(property) {
		const list = this.list();
		this.kept = list.filter((entry) => entry.property !== property);
		// (a browser leaves style="" behind when the last property goes, and changes nothing when none went)
		if (this.kept.length !== list.length) this.pending = true;
	}
}

/** A class list: every change writes the class attribute out afresh, as a browser does. */
class FakeClassList {
	constructor(element) {
		this.element = element;
	}

	names() {
		return (this.element.getAttribute('class') || '').split(/\s+/).filter(Boolean);
	}

	contains(name) {
		return this.names().includes(name);
	}

	add(...names) {
		const all = this.names();
		for (const name of names) if (!all.includes(name)) all.push(name);
		this.element.setAttribute('class', all.join(' '));
	}

	remove(...names) {
		this.element.setAttribute('class', this.names().filter((name) => !names.includes(name)).join(' '));
	}

	[Symbol.iterator]() {
		return this.names()[Symbol.iterator]();
	}
}

class FakeElement extends FakeNode {
	constructor(doc, tag) {
		super(doc);
		this.nodeType = 1;
		this.localName = tag;
		this.tagName = tag.toUpperCase();
		this.held = new Map();
		this.watchers = [];
		this.style = new FakeStyle(this);
		this.classList = new FakeClassList(this);
	}

	get id() {
		return this.getAttribute('id') || '';
	}

	get className() {
		return this.getAttribute('class') || '';
	}

	/** The address of a picture, a frame or a film: the attribute as written (a browser makes it absolute). */
	get src() {
		return this.getAttribute('src') || '';
	}

	/** The host a link leads to, read from its address against the page's own, as a browser does. */
	get host() {
		try {
			return new URL(this.getAttribute('href') || '', `https://${this.ownerDocument.defaultView.location.host}/`).host;
		} catch {
			return '';
		}
	}

	get attributes() {
		this.style.settle();
		return Array.from(this.held, ([name, value]) => ({ name, value }));
	}

	get children() {
		return this.childNodes.filter((child) => child.nodeType === 1);
	}

	get firstElementChild() {
		return this.children[0] || null;
	}

	get nextElementSibling() {
		for (let node = this.nextSibling; node; node = node.nextSibling) if (node.nodeType === 1) return node;
		return null;
	}

	get previousElementSibling() {
		for (let node = this.previousSibling; node; node = node.previousSibling) if (node.nodeType === 1) return node;
		return null;
	}

	hasAttribute(name) {
		if (name === 'style') this.style.settle();
		return this.held.has(name);
	}

	getAttribute(name) {
		if (name === 'style') this.style.settle();
		return this.held.has(name) ? this.held.get(name) : null;
	}

	getAttributeNames() {
		this.style.settle();
		return Array.from(this.held.keys());
	}

	setAttribute(name, value) {
		if (this.refuses && this.refuses(name)) throw new Error(`setAttribute refused: ${name}`);
		this.held.set(name, String(value));
		if (name === 'style') {
			this.style.kept = null;
			this.style.pending = false;
		}
		for (const watcher of this.watchers) watcher.notice();
	}

	removeAttribute(name) {
		if (name === 'style') {
			// As Chrome does: with no attribute written out yet, the properties go and the writing out stays pending.
			this.style.kept = [];
			this.style.pending = this.style.pending && !this.held.has('style');
		}
		this.held.delete(name);
		for (const watcher of this.watchers) watcher.notice();
	}

	focus() {
		this.ownerDocument.activeElement = this;
	}

	/** A copy with the same attributes, in no page; `deep`: with a copy of all it holds. */
	cloneNode(deep = false) {
		const copy = this.ownerDocument.createElement(this.localName);
		for (const { name, value } of this.attributes) copy.setAttribute(name, value);
		if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
		return copy;
	}

	matches(selector) {
		return matchesAny(this, selector, this);
	}

	closest(selector) {
		for (let node = this; node; node = node.parentElement) if (matchesAny(node, selector, this)) return node;
		return null;
	}

	querySelectorAll(selector) {
		return inside(this).filter((element) => matchesAny(element, selector, this));
	}

	/** The elements inside with this local name, in reading order; '*' for the namespace, the only one asked for here: whatever theirs is. */
	getElementsByTagNameNS(namespace, localName) {
		if (namespace !== '*') throw new Error('the fake page finds elements by their local name in any namespace only');
		return inside(this).filter((element) => element.localName === localName);
	}

	querySelector(selector) {
		return this.querySelectorAll(selector)[0] || null;
	}
}

/** Every element inside a node, in reading order. */
function inside(node) {
	const out = [];
	for (const child of node.childNodes) {
		if (child.nodeType !== 1) continue;
		out.push(child, ...inside(child));
	}
	return out;
}

/** Splits text on a separator that stands outside brackets, round brackets and quotes. */
function splitOutside(text, isSeparator) {
	const parts = [];
	let depth = 0;
	let quote = '';
	let current = '';
	for (const char of text) {
		if (quote) {
			if (char === quote) quote = '';
		} else if (char === '"' || char === "'") {
			quote = char;
		} else if (char === '[' || char === '(') {
			depth += 1;
		} else if (char === ']' || char === ')') {
			depth -= 1;
		} else if (depth === 0 && isSeparator(char)) {
			parts.push(current);
			current = '';
			if (char === '>') parts.push('>');
			continue;
		}
		current += char;
	}
	parts.push(current);
	return parts.filter((part) => part !== '');
}

/** One compound selector (div.a[b="c"]:not(.d)) as a test of an element. */
function compound(text) {
	const tests = [];
	let rest = text;
	const take = (pattern) => {
		const match = pattern.exec(rest);
		if (match) rest = rest.slice(match[0].length);
		return match;
	};
	while (rest) {
		let match;
		if (take(/^\*/)) {
			tests.push(() => true);
		} else if ((match = take(/^:scope/))) {
			tests.push((element, scope) => element === scope);
		} else if ((match = take(/^:not\(([^()]*)\)/))) {
			// (What stands in :not() is a selector list of its own, steps and all: `svg:not(.katex svg)`.)
			const inner = match[1];
			tests.push((element, scope) => !matchesAny(element, inner, scope));
		} else if ((match = take(/^#([\w-]+)/))) {
			const id = match[1];
			tests.push((element) => element.id === id);
		} else if ((match = take(/^\.([\w-]+)/))) {
			const name = match[1];
			tests.push((element) => element.classList.contains(name));
		} else if ((match = take(/^\[\s*([\w-]+)\s*(?:([~^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]/))) {
			const [, name, operator] = match;
			const wanted = match[3] ?? match[4] ?? match[5];
			tests.push((element) => {
				const value = element.getAttribute(name);
				if (value === null) return false;
				if (!operator) return true;
				if (operator === '=') return value === wanted;
				if (operator === '^=') return value.startsWith(wanted);
				if (operator === '$=') return value.endsWith(wanted);
				if (operator === '*=') return value.includes(wanted);
				return value.split(/\s+/).includes(wanted);
			});
		} else if ((match = take(/^[a-zA-Z][\w-]*/))) {
			const tag = match[0].toLowerCase();
			tests.push((element) => element.localName === tag);
		} else {
			throw new SyntaxError(`the fake DOM cannot read the selector: ${text}`);
		}
	}
	return (element, scope) => tests.every((test) => test(element, scope));
}

/** The alternatives of a selector list, and the steps of one alternative: each read once and kept by its text (a page is asked the same few hundred again and again). */
const LISTS = new Map();
const STEPS = new Map();

function alternativesOf(selector) {
	if (!LISTS.has(selector)) LISTS.set(selector, splitOutside(selector, (char) => char === ','));
	return LISTS.get(selector);
}

/** One alternative as its compounds from the first to the last: [{ joint, test }], `joint` what stands before it (' ' or '>'). */
function stepsOf(alternative) {
	if (STEPS.has(alternative)) return STEPS.get(alternative);
	const steps = [];
	let joint = ' ';
	for (const part of splitOutside(alternative.trim(), (char) => char === ' ' || char === '>')) {
		if (part === '>') {
			joint = '>';
			continue;
		}
		steps.push({ joint, test: compound(part) });
		joint = ' ';
	}
	STEPS.set(alternative, steps);
	return steps;
}

/** True when an element matches one alternative of a selector list. `scope` is what :scope means. */
function matchesAny(element, selector, scope) {
	return alternativesOf(selector).some((alternative) => {
		const steps = stepsOf(alternative);
		const holds = (node, at) => {
			if (!steps[at].test(node, scope)) return false;
			if (at === 0) return true;
			if (steps[at].joint === '>') return node.parentElement ? holds(node.parentElement, at - 1) : false;
			for (let above = node.parentElement; above; above = above.parentElement) if (holds(above, at - 1)) return true;
			return false;
		};
		return holds(element, steps.length - 1);
	});
}

class FakeDocument extends FakeNode {
	constructor() {
		super(null);
		this.ownerDocument = this;
		this.nodeType = 9;
		this.documentElement = this.appendChild(new FakeElement(this, 'html'));
		this.head = this.documentElement.appendChild(new FakeElement(this, 'head'));
		this.body = this.documentElement.appendChild(new FakeElement(this, 'body'));
		this.activeElement = this.body;
		this.title = '';
	}

	createElement(tag) {
		return new FakeElement(this, tag.toLowerCase());
	}

	/** An SVG element, or one of another namespace: its name keeps the case it is written in (no element here behaves by its namespace). */
	createElementNS(namespace, tag) {
		return new FakeElement(this, tag);
	}

	createTextNode(value) {
		return new FakeText(this, String(value));
	}

	createTreeWalker(root, whatToShow) {
		if (whatToShow !== SHOW_TEXT) throw new Error('the fake tree walker shows text nodes only');
		const texts = [];
		const walk = (node) => {
			for (const child of node.childNodes) {
				if (child.nodeType === 3) texts.push(child);
				else walk(child);
			}
		};
		walk(root);
		let at = -1;
		return {
			nextNode() {
				at += 1;
				return texts[at] || null;
			},
		};
	}

	getElementById(id) {
		return [this.documentElement, ...inside(this.documentElement)].find((element) => element.id === id) || null;
	}

	getElementsByTagName() {
		return [this.documentElement, ...inside(this.documentElement)];
	}

	querySelectorAll(selector) {
		return [this.documentElement, ...inside(this.documentElement)].filter((element) => matchesAny(element, selector, this.documentElement));
	}

	querySelector(selector) {
		return this.querySelectorAll(selector)[0] || null;
	}
}

/** Whether a listener is one that captures, by the third part of addEventListener(): `capture` itself, or { capture }. */
const captures = (how) => (how && typeof how === 'object' ? Boolean(how.capture) : Boolean(how));

/** A storage like sessionStorage; `broken` makes every call throw, as a browser that refuses storage does. */
export function fakeStorage({ broken = false } = {}) {
	const held = new Map();
	const guard = () => {
		if (broken) throw new Error('storage is refused');
	};
	return {
		held,
		getItem(key) {
			guard();
			return held.has(key) ? held.get(key) : null;
		},
		setItem(key, value) {
			guard();
			held.set(key, String(value));
		},
		removeItem(key) {
			guard();
			held.delete(key);
		},
	};
}

/**
 * A window. `agent` is the user agent text; `host` the page's host. Its clock stands still
 * unless a test moves `win.clock`; its timers are kept in `win.timers` and run by `win.runTimers()`.
 */
export function fakeWindow({ agent = 'Mozilla/5.0 Chrome/156.0.0.0 Safari/537.36', host = 'site.test', chromium = true } = {}) {
	const doc = new FakeDocument();
	const listeners = [];
	const win = {
		document: doc,
		clock: 1000,
		timers: [],
		printed: 0,
		scrollX: 0,
		scrollY: 0,
		location: { host },
		navigator: { userAgent: agent, language: 'en-GB' },
		chrome: chromium ? {} : undefined,
		CSS: { supports: (property) => property === 'page' },
		sessionStorage: fakeStorage(),
		performance: { now: () => win.clock },
		Event: class {
			constructor(type) {
				this.type = type;
				this.isTrusted = false;
			}
		},
		MutationObserver: class {
			constructor(callback) {
				this.callback = callback;
				this.targets = [];
			}

			observe(target) {
				this.targets.push(target);
				target.watchers.push(this);
			}

			disconnect() {
				for (const target of this.targets) target.watchers = target.watchers.filter((watcher) => watcher !== this);
			}

			notice() {
				Promise.resolve().then(() => this.callback([]));
			}
		},
		scrollTo(x, y) {
			win.scrollX = x;
			win.scrollY = y;
		},
		print() {
			win.printed += 1;
		},
		setTimeout(run, ms) {
			win.timers.push({ run, ms });
			return win.timers.length;
		},
		clearTimeout(id) {
			if (win.timers[id - 1]) win.timers[id - 1].run = null;
		},
		/** A frame is a timer here: win.runTimers() draws it. */
		requestAnimationFrame(run) {
			return win.setTimeout(run, 16);
		},
		runTimers() {
			for (const timer of win.timers.splice(0)) if (timer.run) timer.run();
		},
		/** As in a browser the third part is `capture` itself or { capture, once }: one that is to hear once is gone as it is told. */
		addEventListener(type, run, how = false) {
			listeners.push({ type, run, capture: captures(how), once: Boolean(how && how.once) });
		},
		removeEventListener(type, run, how = false) {
			const at = listeners.findIndex((entry) => entry.type === type && entry.run === run && entry.capture === captures(how));
			if (at >= 0) listeners.splice(at, 1);
		},
		/**
		 * An event with a `target` below the window passes the window twice, as in a browser: the
		 * capturing listeners first, then, unless one of them stopped it, the others. An event of
		 * the window's own (no target) reaches every listener.
		 */
		dispatchEvent(event) {
			const due = listeners.filter((entry) => entry.type === event.type);
			const tell = (entry) => {
				if (entry.once) listeners.splice(listeners.indexOf(entry), 1);
				entry.run(event);
			};
			if (!event.target || event.target === win) {
				for (const entry of due) tell(entry);
				return true;
			}
			let stopped = false;
			event.stopPropagation = () => {
				stopped = true;
			};
			for (const entry of due.filter((one) => one.capture)) tell(entry);
			if (!stopped) for (const entry of due.filter((one) => !one.capture)) tell(entry);
			return true;
		},
		/** How many listeners the window holds for a type of event. */
		listening(type) {
			return listeners.filter((entry) => entry.type === type).length;
		},
		/** A real press on the page: a trusted pointerdown. */
		press() {
			win.dispatchEvent({ type: 'pointerdown', isTrusted: true });
		},
	};
	doc.defaultView = win;
	return win;
}

/** An element. `attributes` is an object; a child that is a string becomes a text node. */
export function h(doc, tag, attributes = {}, ...children) {
	const element = doc.createElement(tag);
	for (const [name, value] of Object.entries(attributes || {})) element.setAttribute(name, value);
	for (const child of children.flat()) {
		if (child === null || child === undefined) continue;
		element.appendChild(typeof child === 'string' ? doc.createTextNode(child) : child);
	}
	return element;
}

/** The document as text, attributes in the order they were set: two equal texts mean an equal page. */
export function pageText(doc) {
	const write = (node) => {
		if (node.nodeType === 3) return node.nodeValue;
		const attributes = node.attributes.map(({ name, value }) => ` ${name}="${value}"`).join('');
		return `<${node.localName}${attributes}>${node.childNodes.map(write).join('')}</${node.localName}>`;
	};
	return write(doc.documentElement);
}

/** The shell every Docusaurus page has around its article: returns the element the article goes into. */
function shell(win, { htmlClass, title }) {
	const doc = win.document;
	const html = doc.documentElement;
	html.setAttribute('lang', 'en');
	html.setAttribute('class', htmlClass);
	html.setAttribute('data-theme', 'dark');
	html.setAttribute('data-has-hydrated', 'true');
	doc.title = title;
	doc.head.appendChild(h(doc, 'link', { rel: 'canonical', href: 'https://site.test/docs/sample' }));
	const main = h(doc, 'main', { class: 'docMainContainer' });
	const app = h(doc, 'div', { id: '__docusaurus' },
		h(doc, 'nav', { class: 'navbar' }, h(doc, 'a', { href: '/' }, 'Home')),
		h(doc, 'div', { class: 'main-wrapper' }, h(doc, 'aside', { class: 'theme-doc-sidebar-container' }, 'Sidebar'), main),
		h(doc, 'footer', { class: 'footer' }, 'Footer'));
	doc.body.appendChild(app);
	doc.body.appendChild(h(doc, 'script', {}, ''));
	return main;
}

/** The blocks of a sample text: two sections, tables, code, a formula in a heading. */
function sampleBlocks(doc) {
	return [
		h(doc, 'p', {}, 'Opening words.'),
		h(doc, 'h2', { id: 'first', class: 'anchor' }, '  First\n  section ', h(doc, 'a', { class: 'hash-link', href: '#first' }, '​')),
		h(doc, 'p', {}, 'Text with ', h(doc, 'a', { href: 'https://elsewhere.test/x' }, 'a link'), '.'),
		h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one')))),
		h(doc, 'div', { class: 'theme-code-block' }, h(doc, 'div', { class: 'codeBlockContent_x1' }, h(doc, 'pre', {}, h(doc, 'code', {}, h(doc, 'span', { class: 'token-line' }, 'let  a = 1;'))))),
		h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'two')))),
		h(doc, 'h2', { id: 'second', class: 'anchor' }, 'Area given by ', h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, ' x  y '))),
		h(doc, 'details', {}, h(doc, 'summary', {}, 'More'), h(doc, 'div', { class: 'collapsibleContent_y2' }, h(doc, 'p', {}, 'Folded text.'))),
		h(doc, 'h3', { id: 'second-part' }, 'A part'),
		h(doc, 'p', {}, 'Closing words.'),
	];
}

/** A docs page. Returns { doc, html, article, text, header, breadcrumbs, first, tables }. */
export function docsPage(win) {
	const doc = win.document;
	const main = shell(win, { htmlClass: 'docs-wrapper plugin-docs docs-doc-page', title: 'Sample | Site' });
	const header = h(doc, 'header', {}, h(doc, 'h1', {}, 'Sample'));
	const text = h(doc, 'div', { class: 'theme-doc-markdown markdown' }, header, ...sampleBlocks(doc));
	const breadcrumbs = h(doc, 'nav', { class: 'theme-doc-breadcrumbs' }, 'Docs');
	const article = h(doc, 'article', {}, breadcrumbs, text, h(doc, 'footer', { class: 'theme-doc-footer' }, 'Edit this page'));
	main.appendChild(h(doc, 'div', { class: 'container' }, h(doc, 'div', { class: 'row' }, h(doc, 'div', { class: 'col' }, article), h(doc, 'div', { class: 'col col--3' }, 'On this page'))));
	return { doc, html: doc.documentElement, article, text, header, breadcrumbs, first: doc.getElementById('first'), tables: text.querySelectorAll('table') };
}

/** A blog post's own page: the title header sits before the text, not inside it. */
export function blogPage(win) {
	const doc = win.document;
	const main = shell(win, { htmlClass: 'blog-wrapper blog-post-page plugin-blog', title: 'A post | Site' });
	const header = h(doc, 'header', {}, h(doc, 'h1', {}, 'A post'));
	const text = h(doc, 'div', { class: 'markdown' }, ...sampleBlocks(doc));
	const article = h(doc, 'article', {}, header, text, h(doc, 'footer', {}, 'Tags'));
	main.appendChild(article);
	return { doc, html: doc.documentElement, article, text, header };
}

/** A standalone page written in MDX: the article itself holds the text. */
export function mdxPage(win) {
	const doc = win.document;
	const main = shell(win, { htmlClass: 'mdx-wrapper mdx-page plugin-pages', title: 'About | Site' });
	const header = h(doc, 'header', {}, h(doc, 'h1', {}, 'About'));
	const article = h(doc, 'article', {}, header, ...sampleBlocks(doc));
	main.appendChild(h(doc, 'div', { class: 'container' }, article));
	return { doc, html: doc.documentElement, article, text: article, header };
}
