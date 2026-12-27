/**
 * furniturePage.mjs: a fake page for the tests of the edition's furniture (../furniture/): a
 * page view of fakeDom.mjs with words that show which slot got which value (never a site's own
 * words), and the few browser parts the furniture reads that fakeDom.mjs leaves out: a link's
 * absolute href, innerHTML, createElementNS, getComputedStyle. Also a run of the
 * furniture pieces in their order on one context, as the registry runs them.
 *
 * HOW TO CHANGE IT
 *   A piece that reads one more browser part: add it in patchElements() or furnitureView() once,
 *   behaving as the browser does, and keep it small. A new word key a piece uses: one entry in
 *   WORDS that shows its slots.
 */

import colophon from '../furniture/colophon.js';
import contents from '../furniture/contents.js';
import links, { linkNumbers } from '../furniture/links.js';
import numbering from '../furniture/numbering.js';
import references from '../furniture/references.js';
import running from '../furniture/running.js';
import title from '../furniture/title.js';
import { docsPage } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** Words that show each slot's value, so a test reads what a piece filled in. */
export const WORDS = Object.freeze({
	pdfTitle: '{title} - {site}',
	paperPrinted: 'PRINTED {date}',
	paperUnlisted: 'UNLISTED',
	paperLivePage: 'LIVE',
	paperContents: 'CONTENTS',
	paperReferences: 'REFERENCES',
	paperLinks: 'LINKS',
	paperColophon: 'FROM {url} ON {date}. CHANGED.',
	paperColophonNoDate: 'FROM {url}. CHANGED.',
	qrLiveLabel: 'QR {url}',
});

/** Every piece of furniture, in the order the registry runs them (by `order`). */
export const FURNITURE = Object.freeze([numbering, title, contents, linkNumbers, references, links, colophon, running].sort((x, y) => x.order - y.order));

/** The text of an element with runs of white space as one space, trimmed. */
export const textOf = (element) => element.textContent.replace(/\s+/g, ' ').trim();

/** An element as markup, attributes in the order they were set: what the browser's outerHTML gives. */
export function markup(node) {
	if (node.nodeType === 3) return node.nodeValue.replace(/&/g, '&amp;').replace(/</g, '&lt;');
	const attributes = node.getAttributeNames().map((name) => ` ${name}="${node.getAttribute(name)}"`).join('');
	return `<${node.localName}${attributes}>${node.childNodes.map(markup).join('')}</${node.localName}>`;
}

/** Gives fakeDom's elements the parts of a browser's the furniture reads. */
function patchElements(doc) {
	const element = Object.getPrototypeOf(doc.createElement('div'));
	if (Object.hasOwn(element, 'innerHTML')) return;
	Object.defineProperties(element, {
		href: {
			get() {
				const written = this.getAttribute('href');
				return written === null ? '' : new URL(written, `https://${this.ownerDocument.defaultView.location.host}/`).href;
			},
		},
		innerHTML: {
			get() {
				return this.childNodes.map(markup).join('');
			},
			// (no parser here: the markup stands as one text node, so a test reads what was set)
			set(text) {
				for (const child of [...this.childNodes]) this.removeChild(child);
				if (text) this.appendChild(this.ownerDocument.createTextNode(text));
			},
		},
	});
}

/**
 * A view of a page made by `make` (a docs page unless said), with `build(doc)` appended to its
 * text. `styles(element)` gives what getComputedStyle reads for an element (custom properties
 * among them, by name); `site` and `page` add to what the shell tells.
 */
export function furnitureView({ make = docsPage, build = () => [], words = WORDS, styles = () => ({}), site = {}, page = {} } = {}) {
	const view = fakeView({
		words,
		make: (win) => {
			const parts = make(win);
			for (const block of [build(win.document)].flat()) parts.text.appendChild(block);
			return parts;
		},
	});
	const { win, doc } = view;
	patchElements(doc);
	doc.createElementNS = (namespace, tag) => doc.createElement(tag);
	win.getComputedStyle = (element) => {
		const values = { display: 'block', ...styles(element) };
		return { ...values, getPropertyValue: (name) => values[name] || '' };
	};
	const contextFor = view.contextFor;
	view.contextFor = (options, how) => {
		const ctx = contextFor(options, how);
		Object.assign(ctx.site, site);
		ctx.page = { ...ctx.page, ...page };
		return ctx;
	};
	return view;
}

/** Gives the page's title these parts instead of its own: strings and nodes. */
export function retitle(view, ...parts) {
	const heading = view.header.querySelector('h1');
	for (const child of [...heading.childNodes]) heading.removeChild(child);
	for (const part of parts) heading.appendChild(typeof part === 'string' ? view.doc.createTextNode(part) : part);
	return view;
}

/** Runs pieces of furniture on one context, in the registry's order: applies them and keeps their facts. */
export function applyAll(ctx, pieces = FURNITURE) {
	for (const piece of [...pieces].sort((x, y) => x.order - y.order)) {
		piece.apply(ctx);
		if (piece.facts) ctx.facts.steps[piece.id] = piece.facts(ctx);
	}
	return ctx;
}
