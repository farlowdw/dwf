/**
 * t1-ledgerPage.mjs: the page the ledger's logbook and its telling of nodes are tested on
 * (ledger-logbook.test.mjs, ledger-watch.test.mjs): fakeDom.mjs's page made as strict as a browser's where
 * that decides whether a change can be made again, an article on it, an edition that enters it and makes its
 * own nodes anew each time, and a picture of the page, so that two moments can be compared node for node and
 * attribute for attribute.
 *
 * WHAT IS ADDED TO THE FAKE PAGE
 *   nodeName              the tag in capitals, '#text' for a text: the logbook looks at it once it has found
 *                         a node by its place
 *   insertBefore          looks before it moves anything, as a browser does: a node that is to go before one
 *                         standing elsewhere, or into itself, is refused and nothing has changed. (The fake
 *                         page takes the node out of its old place first, and refuses then.)
 *   a text's nodeValue    is a string whatever it is set to; null is ''
 *   id, className, open   can be set as properties and write their attribute, as a browser's do (an empty id
 *                         leaves id="" behind); scrollTop is 0 until it is set
 *
 * WHAT IT GIVES
 *   articlePage()         { win, doc, article, title, para, fold, list, own }: a small article; `own` holds
 *                         every node of the page
 *   enterEdition(page)    { ledger, contents, para, fold, list, unit, body, number, made }: a stay. Through a
 *                         ledger of its own, with the logbook off, as the engine's pieces do it, it puts in
 *                         a contents list with a paragraph, a dropdown and a list shaped like the page's own,
 *                         wraps the page's list in a unit, and writes a number into its first item: a made
 *                         node, inside a node of the page, inside a made node. `made` holds every node it made
 *   pictureOf(doc)        the page as it stands: its nodes in reading order, each with what it says
 *   differenceOf(now, then, options)      in one line the first node in which two pictures differ, or ''
 *   assertSamePicture(now, then, message, options)      fails with that line. The options:
 *                         anyOrder: true       the attributes of an element may stand in another order
 *                         anew: [then, now]    the nodes two stays made: one of the second's stands where
 *                                              one of the first's stood, saying the same
 *   chanceOf(seed)        numbers that look like chance and are the same in every run: { below(n), of(list) }
 *   changeByChance(chance, ledger, page)  one change of any kind, of any node of the article as it stands;
 *                         returns its kind, for a message
 *
 * HOW TO CHANGE IT
 *   Another property a test sets through ledger.prop() and wants compared: PROPERTIES. Something a browser
 *   does and this page does not: into strictPage()'s classes, as the browser does it, and a line above.
 *   changeByChance() keeps away from what the todo tests of the two files say does not work yet; when one of
 *   them is mended, its limit there can go.
 */

import assert from 'node:assert/strict';
import { createLedger } from '../ledger.js';
import { MADE } from '../page.js';
import { fakeWindow, h } from './fakeDom.mjs';

/** Where a strict text keeps its value. */
const VALUE = Symbol('value');

/** The properties of an element that a picture holds beside its attributes. */
const PROPERTIES = ['scrollTop'];

/** A window and its empty document (fakeDom's), every node of it as strict as a browser's (see the header). */
function strictPage() {
	const win = fakeWindow();
	const doc = win.document;
	const LooseElement = doc.body.constructor;
	const LooseText = doc.createTextNode('').constructor;

	class StrictElement extends LooseElement {
		get nodeName() {
			return this.tagName;
		}

		insertBefore(node, before) {
			if (node.contains(this)) throw new Error('HierarchyRequestError: a node cannot be put into itself');
			if (before && before.parentNode !== this) throw new Error('NotFoundError: the node to insert before is not a child of this node');
			return super.insertBefore(node, before === node ? node.nextSibling : before);
		}

		get id() {
			return super.id;
		}

		set id(value) {
			this.setAttribute('id', value);
		}

		get className() {
			return super.className;
		}

		set className(value) {
			this.setAttribute('class', value);
		}

		get open() {
			return this.hasAttribute('open');
		}

		set open(value) {
			if (value) this.setAttribute('open', '');
			else this.removeAttribute('open');
		}
	}
	StrictElement.prototype.scrollTop = 0;

	class StrictText extends LooseText {
		get nodeName() {
			return '#text';
		}

		get nodeValue() {
			return this[VALUE];
		}

		set nodeValue(value) {
			this[VALUE] = value === null ? '' : String(value);
		}
	}

	for (const node of [doc.documentElement, doc.head, doc.body]) Object.setPrototypeOf(node, StrictElement.prototype);
	doc.createElement = (tag) => new StrictElement(doc, tag.toLowerCase());
	doc.createTextNode = (value) => new StrictText(doc, value);
	return { win, doc };
}

/** A paragraph spelled as an author might, one word of it with a priority, a dropdown and a list: the same three for the page and for the edition. */
function parts(doc, name) {
	return {
		para: h(doc, 'p', { id: `${name}-para`, class: 'a  b', style: 'color:red' }, 'one ', h(doc, 'b', { style: 'color:green !important' }, 'two'), ' three'),
		fold: h(doc, 'details', {}, h(doc, 'summary', {}, 'More'), h(doc, 'p', {}, 'folded')),
		list: h(doc, 'ul', {}, h(doc, 'li', {}, 'x'), h(doc, 'li', {}, 'y'), h(doc, 'li', {}, 'z')),
	};
}

/** A page with an article (see the header). */
export function articlePage() {
	const { win, doc } = strictPage();
	const title = h(doc, 'h1', { id: 'title' }, 'Title');
	const { para, fold, list } = parts(doc, 'page');
	const article = h(doc, 'article', {}, title, para, fold, list);
	doc.body.appendChild(article);
	return { win, doc, article, title, para, fold, list, own: new Set(pictureOf(doc).map((line) => line.node)) };
}

/** The edition entering the page: everything it makes is made anew (see the header). */
export function enterEdition(page) {
	const { doc, article } = page;
	const ledger = createLedger();
	const { para, fold, list } = parts(doc, 'made');
	const contents = ledger.insert(h(doc, 'nav', { class: 'pe-toc' }, para, fold, list), article, page.para);
	const body = h(doc, 'div', { class: 'pe-body' });
	const unit = ledger.insert(h(doc, 'div', { class: 'pe-unit' }, body), article, page.list);
	ledger.move(page.list, body);
	const item = page.list.childNodes[0];
	const number = ledger.insert(h(doc, 'span', { class: 'pe-num' }, '1. '), item, item.childNodes[0]);
	const made = new Set(pictureOf(doc).map((line) => line.node).filter((node) => !page.own.has(node)));
	return { ledger, contents, para, fold, list, unit, body, number, made };
}

/** What a node says of itself: its tag, its attributes, its inline style as it reads, its properties; a text its text. */
function saidBy(node) {
	if (node.nodeType === 3) return { tag: JSON.stringify(node.nodeValue), attributes: [], rest: '' };
	const properties = PROPERTIES.filter((name) => node[name]).map((name) => ` .${name}=${JSON.stringify(node[name])}`).join('');
	return {
		tag: node.localName,
		attributes: node.attributes.map(({ name, value }) => `${name}=${JSON.stringify(value)}`),
		rest: `${node.style.cssText ? ` {${node.style.cssText}}` : ''}${properties}`,
	};
}

/** The page as it stands: [{ node, parent, depth, tag, attributes, rest }] in reading order. */
export function pictureOf(doc) {
	const lines = [];
	const walk = (node, depth) => {
		lines.push({ node, parent: node.parentNode, depth, ...saidBy(node) });
		for (const child of node.childNodes) walk(child, depth + 1);
	};
	walk(doc.documentElement, 0);
	return lines;
}

/** In one line, the first node in which two pictures of a page differ, or '' (see the header for the options). */
export function differenceOf(now, then, { anyOrder = false, anew: [before, after] = [new Set(), new Set()] } = {}) {
	const spell = (line) => {
		if (!line) return 'nothing';
		const attributes = anyOrder ? line.attributes.slice().sort() : line.attributes;
		return `${'  '.repeat(line.depth)}${[line.tag, ...attributes].join(' ')}${line.rest}`;
	};
	for (let at = 0; at < Math.max(now.length, then.length); at += 1) {
		const [is, was] = [now[at], then[at]];
		if (spell(is) !== spell(was)) return `node ${at} of the page is\n${spell(is)}\nand should be\n${spell(was)}`;
		const same = before.has(was.node) ? after.has(is.node) : is.node === was.node;
		if (!same) return `node ${at} of the page says what it should and is another node:\n${spell(is)}`;
	}
	return '';
}

/** Fails where two pictures of a page differ, with the first difference. */
export function assertSamePicture(now, then, message, options) {
	const difference = differenceOf(now, then, options);
	if (difference) assert.fail(`${message}: ${difference}`);
}

/** Numbers that look like chance and are the same in every run (the small generator known as mulberry32). */
export function chanceOf(seed) {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), state | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const below = (n) => Math.floor(next() * n);
	return { below, of: (list) => list[below(list.length)] };
}

/** A node and everything in it, in reading order. */
function within(node) {
	return [node, ...node.childNodes.flatMap(within)];
}

/** One change of any kind, of any node of the article as it stands (see the header); returns its kind. */
export function changeByChance(chance, ledger, page) {
	const { doc, article, own } = page;
	const nodes = within(article);
	const el = chance.of(nodes.filter((node) => node.nodeType === 1));
	const inside = nodes.filter((node) => node !== article);
	const before = chance.of([null, ...el.childNodes]);
	// (A made node that does not carry the mark itself is known as made only by the made node around it: it
	// stays in an element the edition made.)
	const isMade = (element) => !own.has(element) && Boolean(element.closest(`[${MADE}]`));
	const mayStandIn = (node, parent) => own.has(node) || isMade(parent) || (node.nodeType === 1 && node.hasAttribute(MADE));
	const kinds = {
		'attr set': () => ledger.attr(el, chance.of(['data-a', 'data-b', 'id', 'class', 'title']), chance.of(['1', '2', '', 3])),
		'attr off': () => ledger.attr(el, chance.of(['data-a', 'data-b', 'id', 'class', 'style', 'title']), null),
		'style set': () => ledger.style(el, chance.of(['color', 'margin-top', '--x']), chance.of(['1px', 'red', 0]), chance.of([undefined, '', 'important'])),
		'style off': () => ledger.style(el, chance.of(['color', 'margin-top', '--x']), chance.of([null, undefined])),
		cls: () => ledger.cls(el, chance.of([[], ['a'], ['c', 'd']]), chance.of([[], ['b'], ['a', 'c', 'none']])),
		open: () => ledger.prop(el, 'open', chance.of([true, false])),
		scroll: () => ledger.prop(el, 'scrollTop', chance.below(3)),
		text: () => {
			const texts = nodes.filter((node) => node.nodeType === 3);
			if (texts.length) ledger.text(chance.of(texts), chance.of(['p', 'q', '']));
		},
		insert: () => ledger.insert(h(doc, chance.of(['i', 'u']), {}, 'new', h(doc, 's', {}, 'er')), el, before),
		'insert text': () => {
			if (isMade(el)) ledger.insert(doc.createTextNode(chance.of(['r', 's'])), el, before);
		},
		remove: () => {
			if (inside.length) ledger.remove(chance.of(inside));
		},
		move: () => {
			const node = inside.length ? chance.of(inside) : null;
			if (node && !node.contains(el) && mayStandIn(node, el)) ledger.move(node, el, before);
		},
	};
	const kind = chance.of([...Object.keys(kinds), 'text', 'move', 'insert', 'remove']);
	kinds[kind]();
	return kind;
}
