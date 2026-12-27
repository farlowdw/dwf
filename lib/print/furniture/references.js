/**
 * furniture/references.js: the edition's own furniture: the works the page cites, listed at its
 * end. A citation is a link into the site's reference list page; on paper the link leads
 * nowhere, so each work cited is written out, in the order of its number. The list page is
 * fetched once per page view, at idle (ready), so a plain Ctrl+P finds it too: beforeprint
 * cannot wait. Without it (offline, a failed fetch) the end has no list.
 *
 * A SERVER THAT SENDS NO DRAWN PAGES
 *   A development server (`npm start`) answers every address with the same page, nothing in its root, and
 *   the site's scripts draw it in the browser. The list page fetched there holds no entry, and the end had no
 *   list of works on the very server a site's owner tries a page on, while a built site prints one (a public
 *   post: 10 sheets there, 11 built). So where the fetched page has an empty root, the list page is loaded in
 *   a frame that is not displayed, read once a cited work stands in it (DRAWN_LIMIT_MS at the most), and the
 *   frame is taken away. A built site sends its pages drawn and never comes here; a page that is itself in a frame
 *   draws no other.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   ready(ctx)    async, run at idle, once per page view; ctx.ledger is null there. It keeps
 *                 what it makes in ctx.cache.
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:394-413     the reference list page, fetched at idle (this piece's ready)
 *   print-poc.js:938-950     section.pe-end with the cited entries
 *   Option: refs. Word key: paperReferences. endSection() is shared with furniture/links.js.
 *
 * AN ENTRY OF THE LIST PAGE
 *   The element with the work's number as its id is the entry's heading; the element after it
 *   is the entry. It is taken as the site's own markup, without its pictures and styles, and its
 *   last link's address is printed after it, as the address of the work. Where that is an address
 *   on the web it is a link to it (a.pe-end-link), as an address in the list of links is
 *   (furniture/links.js): the two lists stand one under the other, and a reader of the PDF who
 *   has followed an address of the one tries the other. It is read against the list page's own
 *   address, where the entry stands, not against the page that cites the work.
 *
 * WHERE THE LIST BREAKS
 *   A list of one or two entries is held whole (data-pe-whole). The closing lines are held to the
 *   list's last entry, so where they did not fit under it they took that entry with them: on two pages
 *   (/docs/software-engineering/sql/ctes, /blog/.../working-with-arbitrary-bases) a list of two was cut one
 *   and one, its head and an entry at a sheet's foot, the other alone with the closing lines on a last sheet
 *   as good as empty. Held whole, it is also a block the hole repairs know (measure/holes.js, wholeBlocks):
 *   they draw its sheet's spaces smaller to bring it back, the closing lines under it included. It has no
 *   place to break at even when a repair lets it (its first entry keeps to the second, its last to the one
 *   before): with the closing lines it is under a quarter of a sheet, which the last-sheet step looks at.
 *   A list of three to WHOLE_LIST entries may break (data-pe-brief), its first entry left with the head, as
 *   a short list of links may (furniture/links.js says why). Held whole, such a list with the closing lines
 *   was more than the last-sheet step looks at, and it cost a sheet and left a hole of a quarter to half a
 *   sheet as soon as the page's end stood a few lines lower: counted over 75 places of the end, a page with
 *   three works had 193 sheets and 7 holes for 189 and none.
 *   A longer list keeps two entries together at each end, and an entry is never cut (the stylesheet,
 *   _furniture.scss).
 *
 * HOW TO CHANGE IT
 *   How an entry is read from the list page: readEntries(). How long the page drawn in a frame is waited
 *   for: DRAWN_LIMIT_MS (under the registry's own limit for a ready(), or the wait is told as late). What a line of the list holds:
 *   apply(). How long a list is marked at all: WHOLE_LIST; held whole: endSection(). To change when this piece runs among the
 *   furniture: `order` (the end matter runs in the order it prints). A site switches it off with
 *   `forms: { references: false }`.
 */

import { MARKS } from '../measure/marks.js';
import { isOurs } from '../page.js';
import { address, build, decodeId } from './title.js';

/** Where ready() keeps the entries: a Map of a work's number to { html, url }. */
const ENTRIES_KEY = 'references:entries';

/** Set where the entries were read from the list page drawn in a frame (A SERVER THAT SENDS NO DRAWN PAGES). */
const DRAWN_KEY = 'references:drawn';

/** What an entry copied from the list page leaves out. */
const LEFT_OUT = 'style, svg';

/** A list of so many entries at most is held whole on its sheet: about a third of one, with entries of three lines. */
const WHOLE_LIST = 6;

/** The comments a server's renderer leaves between pieces of text. */
const COMMENT = /<!--.*?-->/g;

/** How long the list page drawn in a frame is waited for (ms), and how often it is looked at meanwhile (A SERVER THAT SENDS NO DRAWN PAGES). */
const DRAWN_LIMIT_MS = 8000;
const DRAWN_EVERY_MS = 100;

/**
 * How the frame stands: not at all (display: none). Its scripts run and draw the list into its document, which is
 * all that is read; nothing in it is laid out, so it paints nothing and asks for no face but the ones the site's
 * own preload links name, which the browser has in its store by then. (Laid out off the screen
 * it fetched the faces of the maths, through style sheets the browser shares with the page, and the page's own
 * faces were fetched anew at the next change of its style sheets: a count of a page with maths met them on their
 * way and was made twice, 3.0 s for 1.6 s on the longest public page.)
 */
const FRAME_STYLE = 'display:none';

/**
 * The frame's class: one of the engine's own (page.js, OWN_TOPS), so that the frame is none of the reader's elements
 * where the page is compared with what it was. (Without it an edition put on while the frame stood and taken off
 * after it had gone left the error restore-mismatch in the report, for a page that was given back whole.)
 */
const FRAME_CLASS = 'pe-frame';

/** The number of the work a citation names: the part after "#", decoded; '' for none. */
function citedId(link) {
	return decodeId(link.getAttribute('href').split('#')[1] || '');
}

/** The whole address that a work's address stands for, read against `base`; '' for one that is none on the web. */
function onTheWeb(address, base) {
	try {
		const url = new URL(address, base);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
	} catch {
		return '';
	}
}

/** The entries of the works the citations name, read from the list page's markup; `base` is that page's address. */
function readEntries(page, citations, base) {
	const entries = new Map();
	for (const link of citations) {
		const id = citedId(link);
		const heading = id && page.getElementById(id);
		const body = heading && heading.nextElementSibling;
		if (!body || entries.has(id)) continue;
		const copy = body.cloneNode(true);
		for (const node of Array.from(copy.querySelectorAll(LEFT_OUT))) node.parentNode.removeChild(node);
		let url = '';
		for (const anchor of Array.from(copy.querySelectorAll('a'))) {
			url = anchor.getAttribute('href') || url;
			anchor.parentNode.removeChild(anchor);
		}
		entries.set(id, { html: copy.innerHTML.replace(COMMENT, '').trim(), url, link: url ? onTheWeb(url, base) : '' });
	}
	return entries;
}

/** True where a fetched page is one that nothing is drawn in yet: the site's root is there, and empty. */
function isUndrawn(page, ctx) {
	const root = page.querySelector(ctx.sel.docusaurus.appRoot);
	return Boolean(root) && root.children.length === 0;
}

/**
 * The entries read from the list page as the site's own scripts draw it, in a frame that is not displayed: a promise of
 * the Map, or of null where no cited work stands in it within DRAWN_LIMIT_MS, the frame cannot be made, or this
 * page is itself in a frame. The frame is taken away in every case. Never rejects.
 */
function drawnEntries(ctx, listPage, citations, base) {
	const { doc, win } = ctx;
	if ((win.top && win.top !== win) || !doc.body) return Promise.resolve(null);
	return new Promise((resolve) => {
		let frame = null;
		const end = (entries) => {
			try {
				if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
			} catch {
				// (nothing to take away)
			}
			resolve(entries);
		};
		try {
			frame = doc.createElement('iframe');
			frame.setAttribute('aria-hidden', 'true');
			frame.setAttribute('tabindex', '-1');
			frame.setAttribute('data-pe-frame', '');
			frame.setAttribute('class', FRAME_CLASS);
			frame.setAttribute('style', FRAME_STYLE);
			frame.setAttribute('src', listPage);
			doc.body.appendChild(frame);
		} catch {
			end(null);
			return;
		}
		const look = (left) => {
			let entries = null;
			try {
				const page = frame.contentDocument;
				const read = page && page.getElementById ? readEntries(page, citations, base) : null;
				if (read && read.size > 0) entries = read;
			} catch {
				entries = null;
			}
			if (entries || left < 1) end(entries);
			else win.setTimeout(() => look(left - 1), DRAWN_EVERY_MS);
		};
		win.setTimeout(() => look(Math.ceil(DRAWN_LIMIT_MS / DRAWN_EVERY_MS)), DRAWN_EVERY_MS);
	});
}

/**
 * A list at the end of the edition: section.pe-end, its title, its items. A short one is marked: held whole (see WHERE
 * THE LIST BREAKS: one of fewer than three items, unless `whole` says otherwise), or as one that may break (`whole`
 * false: the links', and a list of three to WHOLE_LIST works). `lead` is a node that stands between the title and
 * the list (the keys of a long list of links), `columns` how many columns the list is set in (the stylesheet's
 * data-pe-end-cols; one where it is left out), `may` how many it may be set in where that saves the page's last
 * sheet (data-pe-end-may, of a list in one column: measure/lastsheet.js sets it so).
 */
export function endSection(doc, title, items, { whole = items.length < 3, lead = null, columns = 1, may = 0 } = {}) {
	const list = build(doc, 'ol', columns > 1 ? { 'data-pe-end-cols': String(columns) } : may > 1 ? { 'data-pe-end-may': String(may) } : null, items);
	const section = build(doc, 'section', { class: 'pe-end' }, [build(doc, 'div', { class: 'pe-end-title' }, [title]), lead, list]);
	if (items.length <= WHOLE_LIST) section.setAttribute(whole ? MARKS.whole : 'data-pe-brief', '');
	return section;
}

/** One line of the list: the number, then the entry as the list page has it and the work's address, a link to it where it is one on the web. */
function line(doc, id, entry) {
	const words = build(doc, 'span', { class: 'pe-end-words' });
	words.innerHTML = entry.html + (entry.url ? ' ' : '');
	if (entry.url) {
		const printed = build(doc, 'i', { class: 'pe-url' }, [address(doc, entry.url)]);
		words.appendChild(entry.link ? build(doc, 'a', { class: 'pe-end-link', href: entry.link }, [printed]) : printed);
	}
	return build(doc, 'li', null, [build(doc, 'b', null, [`[${id}]`]), words]);
}

export default {
	id: 'references',
	order: 40,

	async ready(ctx) {
		const citations = Array.from(ctx.text.querySelectorAll(ctx.sel.shared.citation));
		if (!citations.length) return;
		const listPage = citations[0].getAttribute('href').split('#')[0];
		const response = await ctx.win.fetch(listPage);
		const page = new ctx.win.DOMParser().parseFromString(await response.text(), 'text/html');
		// (the list page's own address; where the window cannot say where it is, only a whole address is a link)
		const base = onTheWeb(listPage, ctx.win.location && ctx.win.location.href) || undefined;
		const sent = readEntries(page, citations, base);
		// (A SERVER THAT SENDS NO DRAWN PAGES: the list page as the site's scripts draw it)
		const drawn = sent.size === 0 && isUndrawn(page, ctx) ? await drawnEntries(ctx, listPage, citations, base) : null;
		ctx.cache.set(ENTRIES_KEY, drawn || sent);
		if (drawn) ctx.cache.set(DRAWN_KEY, true);
	},

	apply(ctx) {
		const entries = ctx.cache.get(ENTRIES_KEY);
		if (ctx.options.refs !== 'on' || !entries) return;
		const cited = [];
		for (const link of Array.from(ctx.text.querySelectorAll(ctx.sel.shared.citation))) {
			const id = citedId(link);
			if (!link.closest('[data-pe-skip]') && !isOurs(link) && entries.has(id) && !cited.includes(id)) cited.push(id);
		}
		if (!cited.length) return;
		cited.sort((x, y) => Number(x) - Number(y));
		const { doc } = ctx;
		ctx.ledger.insert(endSection(doc, ctx.t('paperReferences'), cited.map((id) => line(doc, id, entries.get(id)))), ctx.text);
	},

	facts(ctx) {
		const entries = ctx.cache.get(ENTRIES_KEY);
		return { entries: entries ? entries.size : null, ...(ctx.cache.get(DRAWN_KEY) ? { drawn: true } : {}) };
	},
};
