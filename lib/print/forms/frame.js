/**
 * forms/frame.js: the paper form of a page of another site shown in a frame (a card with its
 * title, where to open it and a QR code), and the parts every card of the paper forms is made of:
 * the line that leads back to the live page (label, sentence, address, QR code), the printed
 * address, the icons, the box a widget is taken out with, what a frame's address shows, and the
 * media card the video, audio and frame forms share. The other forms import those parts from here.
 *
 * THE CONTRACT OF A PAPER FORM (registry.js runs it)
 *   id               also the key in the site's `forms` setting and in the diagnostics
 *   order            forms run in ascending order
 *   find(ctx)        the elements this form handles on this page; it only reads
 *   ready(el, ctx)   optional, async, run at idle: fetch, decode, draw. It stores what it makes
 *                    in ctx.cache with its final width and height. ctx.ledger is null here:
 *                    nothing on the page may change. It runs once per element and page view.
 *   readyKey(ctx)    optional: text that names what ready() depends on besides the element (the
 *                    tone, an option); ready() then runs once per element and key.
 *   asked(ctx)       optional: whether the choices in force ask for what ready() makes. For what is heavy
 *                    and few readers want: ready() is then run for those choices alone, at the moment one
 *                    is made, and a count waits for it (registry.js, WHAT A CHOICE ASKS FOR).
 *   settled(el, ctx) optional, async, it only reads: for a form that puts on paper what it reads off the element,
 *                    where the element says it only a moment after the page is there. Kept with something true
 *                    once it does, with nothing where it never did, at once where nothing is on its way
 *                    (registry.js, WHAT AN ELEMENT SAYS A MOMENT LATER).
 *   apply(el, ctx)   sync, through ctx.ledger only; it never fetches or waits. Where what
 *                    ready() makes is not there yet, it applies the form's plain fallback (the
 *                    registry logs `not-ready` by itself).
 *   facts(el, ctx)   optional: { what, w, h } of what was done, for the diagnostics
 *   A throw from any of them is caught by the registry: the element is left as it was and the
 *   issue `failed:<id>` is logged.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:38-44     the icons
 *   print-poc-forms.js:281-314   frameOf, boxOf
 *   print-poc-forms.js:485-489   the line that leads back (online)
 *   print-poc-forms.js:620-638   the card of a frame that is not a video
 *   print-poc.js:311-368         shortUrl, printUrl, the page's address, anchorUrl
 *   Word keys: cardFrame, cardFrameOpen, qrSpotLabel.
 *   Changed from the prototype: a frame's title is left out when it names the video's host, as
 *   the title a player gives every video does in any language (the prototype knew the English
 *   one only, print-poc-forms.js:626); a QR code carries its printed size, so it is measured right
 *   before any style, and the site's mark (qr/address.js says how a code is made).
 *
 * HOW TO CHANGE IT
 *   What a card's line says: the texts of its word keys in defaultWords.js. Its look: .pe-online and
 *   .pe-card in the stylesheet (_paper-forms.scss); the box that holds it: [data-pe-cards] there, set by
 *   standInCard(). How small and how large a card's QR code may be, and the padding it may be drawn over:
 *   CODE_PLACE and the places after it (their least is the stylesheet's own size for .pe-online-qr, and
 *   their room its paddings; a box larger than that says its size there in --pe-qr, codeBox()). A new
 *   host of videos: its patterns in selectors.js (HOOKS.embeds) and one branch in frameOf(). To change when
 *   this form runs among the forms: `order`. A site switches it off with `forms: { frame: false }`.
 */

import { isOurs } from '../page.js';
import { codeTo, planOf } from '../qr/address.js';

/** The SVG namespace, for the icons. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The icons of the cards: one path each, on a 24 by 24 grid. */
const ICONS = Object.freeze({
	doc: 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
	play: 'M8 5v14l11-7z',
	table: 'M3 5v14h18V5H3zm8 2v3H5V7h6zm-6 5h6v2H5v-2zm0 4h6v1H5v-1zm8 1v-1h6v1h-6zm6-3h-6v-2h6v2zm0-4h-6V7h6v3z',
	page: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V9h16v9zM5 6h1.6v1.4H5V6zm2.6 0h1.6v1.4H7.6V6z',
	sound: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
});

/** A point, in inches. */
const PT = 1 / 72;

/**
 * What a card has room for (qr/address.js): the box of its QR code is 0.86in wide at the least, the stylesheet's
 * --pe-qr, and the code itself up to 1.24in. Without the site's mark it is at level L, whose code is the smallest. room
 * and beside are the line's padding (_paper-forms.scss, .pe-online), over which the code is drawn.
 */
export const CODE_PLACE = Object.freeze({ least: 0.86, most: 1.24, plain: Object.freeze(['L']), room: 7 * PT, beside: 8 * PT });

/** The same in the line under an editor's listing. */
export const EDITOR_PLACE = Object.freeze({ ...CODE_PLACE, room: 5 * PT });

/** The same under a grid's rows. At the right of the code the column ends. */
export const GRID_PLACE = Object.freeze({ ...CODE_PLACE, room: 5 * PT, beside: 0 });

/**
 * The same where a line between says how many of the rows are printed (_tables.scss, .pe-grid-more): at its right the
 * paper is clear, as high as that line and the space over it, and the room over the code is the lowest part of that. A
 * card with a long address is then no higher than one with a short one.
 */
export const NOTED_GRID_PLACE = Object.freeze({ ...GRID_PLACE, above: (4 + 1.4 * 7.6) * PT - GRID_PLACE.room });

/** A frame's own address is printed when it is at most this long; a longer one gives way to the page's. */
const WATCH_MAX = 90;

/** Wrappers a widget's box never grows into: each is a box of its own. */
const KEEPS = /^(article|section|li|td|th|details|blockquote)$/;

/** A heading, by its tag. */
const HEADING = /^h[1-6]$/;

/** The hyphens of a name in an address, each run of them with the letter it is held to: the one after it. */
const HYPHENS = /(-+[^-]?)/;

/**
 * An element of the page's document, not yet in the page: its class and its children. A string
 * or a number child becomes text; an array is taken apart; null and '' are left out.
 */
export function make(doc, tag, className = null, children = []) {
	const element = doc.createElement(tag);
	if (className) element.setAttribute('class', className);
	for (const child of [children].flat(Infinity)) {
		if (child === null || child === undefined || child === '') continue;
		element.appendChild(typeof child === 'string' || typeof child === 'number' ? doc.createTextNode(String(child)) : child);
	}
	return element;
}

/** A card's icon, by its name in ICONS: hidden from screen readers. */
export function icon(doc, name) {
	const svg = doc.createElementNS(SVG_NS, 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('aria-hidden', 'true');
	const path = doc.createElementNS(SVG_NS, 'path');
	path.setAttribute('d', ICONS[name]);
	svg.appendChild(path);
	return svg;
}

/** An address as paper prints it: no scheme, no closing slash. */
export function shortUrl(url) {
	return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

/**
 * An address as running text prints it (span.pe-addr). It breaks after a slash and before the # of a place on
 * the page: a line that starts with one is seen to go on. A name in it stays whole while a line holds it; a
 * longer one breaks before a hyphen, never after one (a reader could not tell it from a break mark). So a name
 * with hyphens is a box of its own (span.pe-name, _furniture.scss), as a box moves to the next line before a line
 * is broken inside it, and each hyphen in it is held to what follows (span.pe-nobr). (While such a name was one
 * run of letters, three of the cards on /docs/references/css-diner ended a line in the middle of a word.) <wbr>
 * and the spans add no character to what is copied out.
 */
export function printUrl(doc, url) {
	const address = make(doc, 'span', 'pe-addr');
	const [page, ...place] = shortUrl(url).split(/(?=#)/);
	const mayBreak = () => doc.createElement('wbr');
	const write = (name) => {
		const bits = name.split(HYPHENS);
		const held = bits.map((bit, at) => (at % 2 ? [mayBreak(), make(doc, 'span', 'pe-nobr', [bit])] : bit));
		if (name !== '') address.appendChild(bits.length > 1 ? make(doc, 'span', 'pe-name', held) : doc.createTextNode(name));
	};
	for (const name of page.match(/[^/]*\/|[^/]+/g) || []) {
		write(name);
		if (name.endsWith('/')) address.appendChild(mayBreak());
	}
	if (place.length) {
		if (!page.endsWith('/')) address.appendChild(mayBreak());
		write(place.join(''));
	}
	return address;
}

/** The page's own address: its canonical link, or else the address bar's without query and fragment. */
export function pageUrl(ctx) {
	const link = ctx.doc.querySelector(ctx.sel.docusaurus.canonical);
	const given = link ? link.href || link.getAttribute('href') : '';
	return given || String(ctx.win.location.href).split(/[?#]/)[0];
}

/** The address of the nearest heading with an id above an element, so a code leads to the spot itself. */
export function anchorUrl(ctx, element) {
	const url = pageUrl(ctx);
	for (let node = element; node && node !== ctx.text; node = node.parentElement) {
		for (let before = node.previousElementSibling; before; before = before.previousElementSibling) {
			if (HEADING.test(before.localName) && before.id) return `${url}#${before.id}`;
		}
	}
	return url;
}

/**
 * The element to take off paper in a widget's place: the widget with the wrappers around it that
 * hold nothing else (a player's sizing box would otherwise leave a hole of its height).
 */
export function boxOf(ctx, element) {
	let box = element;
	for (let parent = box.parentElement; parent && parent !== ctx.text && parent.children.length === 1 && !KEEPS.test(parent.localName)
		&& !parent.hasAttribute('role') && parent.textContent.trim() === box.textContent.trim(); parent = box.parentElement) box = parent;
	return box;
}

/**
 * What a frame's address says it shows: { kind: 'video', host, id, watch, posters } for a video
 * host (posters: the addresses of its poster frame, largest first, where the host gives them), or
 * { kind: 'page', watch } for any other page on the web; null for anything else.
 */
export function frameOf(ctx, address) {
	const { embeds } = ctx.sel.hooks;
	const youtube = embeds.youtubeEmbed.exec(address);
	if (youtube) {
		const id = youtube[1];
		const posters = embeds.youtubePosterNames.map((name) => embeds.youtubePoster.replace('{id}', id).replace('{name}', name));
		return { kind: 'video', host: embeds.youtubeName, id, watch: embeds.youtubeWatch.replace('{id}', id), posters };
	}
	const vimeo = embeds.vimeoEmbed.exec(address);
	if (vimeo) return { kind: 'video', host: embeds.vimeoName, id: vimeo[1], watch: embeds.vimeoWatch.replace('{id}', vimeo[1]), posters: [] };
	return embeds.webAddress.test(address) ? { kind: 'page', watch: address.split('#')[0] } : null;
}

/** The frames of the page's text that a card stands for: a page's own, not inside something left off paper. */
export function framesOf(ctx, kind) {
	return Array.from(ctx.text.querySelectorAll(ctx.sel.embeds.frame)).filter((frame) => {
		if (isOurs(frame) || frame.closest('[data-pe-hide]')) return false;
		const found = frameOf(ctx, frame.getAttribute('src') || '');
		return found !== null && found.kind === kind;
	});
}

/**
 * A frame's title as its card prints it: '' for one that names the video's host, as the title a
 * player gives every video does in every language ("YouTube video player"); the card names the
 * host already.
 */
export function titleOf(ctx, frame) {
	const title = (frame.getAttribute('title') || '').trim();
	const found = frameOf(ctx, frame.getAttribute('src') || '');
	const host = found && found.host ? found.host.toLowerCase() : '';
	return host && title.toLowerCase().includes(host) ? '' : title;
}

/** The <video> or <audio> elements of the page's text that a card stands for (a player's own are its business). */
export function mediaOf(ctx, tag) {
	return Array.from(ctx.text.querySelectorAll(tag)).filter((media) => !isOurs(media) && !media.closest(`[data-pe-hide], ${ctx.sel.embeds.player}`));
}

/** A <video> or <audio> element's title as its card prints it: its own, or else its file's name without the build's hash. */
export function mediaTitle(ctx, media) {
	const source = media.currentSrc || media.getAttribute('src') || (media.querySelector(ctx.sel.embeds.mediaSource) || {}).src || '';
	const name = decodeURIComponent(source.split(/[?#]/)[0].split('/').pop() || '').replace(ctx.sel.hooks.docusaurus.assetHash, '$1');
	return (media.getAttribute('title') || media.getAttribute('aria-label') || name).trim();
}

/** Where a frame's card leads: the frame's own address when it is short, else the spot on the page. */
export function watchUrl(ctx, frame, found) {
	return found.watch.length <= WATCH_MAX ? found.watch : anchorUrl(ctx, frame);
}

/**
 * The box of a card's QR code (div.pe-online-qr), or null: the reader switched the codes off, or no code holds the
 * address. A box larger than the stylesheet's own size says so in the line it stands in (--pe-qr), for the picture and
 * the height of a film's still to follow.
 */
function codeBox(ctx, target, line, place) {
	const code = codeTo(ctx, target, place, ctx.t('qrSpotLabel'));
	if (!code) return null;
	if (code.inches > place.least) line.setAttribute('style', `--pe-qr:${code.inches}in`);
	return make(ctx.doc, 'div', 'pe-online-qr', [code.svg]);
}

/** What a card's facts say of its QR code: nothing of one that is as it should be, else why it is plain or missing. */
export function codeFact(ctx, target) {
	if (ctx.options.qr === 'off') return {};
	const plan = planOf(ctx, target, CODE_PLACE);
	if (!plan) return { code: 'none: no code holds the address' };
	return plan.why ? { code: `plain: ${plan.why}` } : {};
}

/**
 * The line every card ends with (div.pe-online): the icon when one is named, the label, what
 * stands before the sentence (lead), the sentence that leads back (the word key `key`, whose {url}
 * slot is the printed address), and the QR code to the address (place: what it has room for there).
 */
export function online(ctx, { label, lead = [], key, slots = {}, target, icon: iconName = null, place = CODE_PLACE }) {
	const { doc } = ctx;
	const line = make(doc, 'div', 'pe-online');
	if (iconName) line.appendChild(make(doc, 'div', 'pe-card-icon', [icon(doc, iconName)]));
	const url = make(doc, 'i', null, [printUrl(doc, target)]);
	line.appendChild(make(doc, 'div', 'pe-online-text', [make(doc, 'b', null, [label]), lead, ctx.t.parts(key, { ...slots, url })]));
	const code = codeBox(ctx, target, line, place);
	if (code) line.appendChild(code);
	return line;
}

/**
 * The card of a video, a sound or a framed page (figure.pe-card.pe-video): the poster with its
 * play mark where there is one ({ url, ratio, width, height }; the poster's own width and height
 * when ready() loaded it), then the line that leads back, its title above the sentence. A card
 * with a poster has no icon.
 */
export function mediaCard(ctx, { poster = null, label, title = '', key, target, icon: iconName }) {
	const { doc } = ctx;
	const card = make(doc, 'figure', 'pe-card pe-video');
	if (poster) {
		const picture = make(doc, 'img');
		picture.setAttribute('src', poster.url);
		picture.setAttribute('alt', '');
		if (poster.width && poster.height) {
			picture.setAttribute('width', String(poster.width));
			picture.setAttribute('height', String(poster.height));
		}
		const block = make(doc, 'div', 'pe-video-poster', [picture, make(doc, 'span', 'pe-video-play', [icon(doc, 'play')])]);
		block.setAttribute('style', `aspect-ratio:${poster.ratio.toFixed(3)}`);
		card.appendChild(block);
		card.setAttribute('data-pe-poster', '');
	}
	const lead = title ? [make(doc, 'span', 'pe-video-title', [title])] : [];
	const line = online(ctx, { label, lead, key, target, icon: poster ? null : iconName });
	card.appendChild(line);
	// (The still beside the line is as high as the line's code at the least: the card says the size for both.)
	const size = line.getAttribute('style');
	if (size) card.setAttribute('style', size);
	return card;
}

/** Puts a paper form into the page right after the element it stands for, and takes that element off paper. */
export function standIn(ctx, box, form) {
	ctx.ledger.insert(form, box.parentNode, box.nextSibling);
	ctx.ledger.attr(box, 'data-pe-hide', '');
}

/**
 * Puts a media card (mediaCard) in its widget's place, and marks the box that now holds it (data-pe-cards), for the
 * stylesheet to stack the cards of widgets that sat side by side. The text itself is no such box. (The mark is there
 * for speed: a rule that asks for `:has(> .pe-video)` is tried on every element of the page.)
 */
export function standInCard(ctx, box, card) {
	standIn(ctx, box, card);
	if (box.parentNode !== ctx.text) ctx.ledger.attr(box.parentNode, 'data-pe-cards', '');
}

/**
 * React's own record of an element it made, or null (selectors.js, HOOKS.undrawn.reactRecords). It is private to
 * React: whoever follows it does so inside a try, and has another way where it says nothing.
 */
export function reactRecord(ctx, element) {
	const { reactRecords } = ctx.sel.hooks.undrawn;
	const name = Object.keys(element).find((key) => reactRecords.some((start) => key.startsWith(start)));
	return name ? element[name] : null;
}

/** What a form's ready() keeps for this page view: one Map per form in ctx.cache. */
export function kept(ctx, formId) {
	const key = `form:${formId}`;
	if (!ctx.cache.has(key)) ctx.cache.set(key, new Map());
	return ctx.cache.get(key);
}

export default {
	id: 'frame',
	order: 100,

	find(ctx) {
		return framesOf(ctx, 'page');
	},

	apply(frame, ctx) {
		const found = frameOf(ctx, frame.getAttribute('src') || '');
		const card = mediaCard(ctx, { label: ctx.t('cardFrame'), title: titleOf(ctx, frame), key: 'cardFrameOpen', target: watchUrl(ctx, frame, found), icon: 'page' });
		standInCard(ctx, boxOf(ctx, frame), card);
	},

	facts(frame, ctx) {
		const url = watchUrl(ctx, frame, frameOf(ctx, frame.getAttribute('src') || ''));
		return { what: 'card', url, ...codeFact(ctx, url) };
	},
};
