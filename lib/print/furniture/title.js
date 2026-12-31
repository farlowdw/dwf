/**
 * furniture/title.js: the edition's own furniture: the title block at the head of the first
 * sheet (the site's mark and name, a code that leads back to the page, the path to the page, the
 * line under the title, the notice of an old version), and the title the page carries while it
 * prints. It also holds what the other pieces of furniture share: pageInfo (the page, read) and
 * the small builders of an element, an address as printed and a heading as text or as a copy.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   boxes(ctx)    optional, sync, run before every form: puts in, empty, the blocks that will stand
 *                 above the text's, through ctx.ledger, and returns them; it asks the page for no style
 *                 and no size (registry.js, THE BOXES THAT WAIT)
 *   ready(ctx)    optional, async, run at idle, once per page view; ctx.ledger is null there.
 *                 It keeps what it makes in ctx.cache.
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:545-547     the page's title while printing
 *   print-poc.js:322-353     pageInfo
 *   print-poc.js:786-806     the title block: .pe-mast (brand, code, path), .pe-meta, .pe-notice
 *   print-poc.js:301-320     wordsAndLinks (noticeWords), shortUrl, printUrl (address)
 *   print-poc.js:1039-1056   headingText, and headingHtml as headingCopy (nodes, not markup)
 *   print-poc.js:356-368     anchorUrl, for the paper forms' codes
 *   New: the code carries the site's mark (decision 18), as every code of the edition does (qr/address.js; the
 *   mark is made at idle, qr/mark.js); the print date stands in .pe-date, which the stylesheet hides when the
 *   reader leaves the date out.
 *
 * WHAT IS READ, AND WHERE FROM
 *   The page's address and whether it is unlisted come from the shell (ctx.page and ctx.site)
 *   where it gives them; everything else is read from the page, as the prototype read
 *   it: the canonical link, the navbar's title and logo, the breadcrumbs, a post's date and
 *   authors, the version badge and banner, the tags, the footer's copyright. The print date is
 *   the reader's own, in the reader's own language.
 *   The title is the one the title block stands around (shownTitle), for every piece that names the
 *   page: the closing lines, the running head, the PDF. The shell's, from the front matter, may be
 *   another: /docs/print-lab/fm-hide-title/ of the lab opened with one title and named the other in its
 *   closing lines, where a reader looks for it in vain. It is used where the page shows none.
 *
 * A PAGE THAT HIDES ITS OWN TITLE
 *   Where a page's front matter hides the title (hide_title), Docusaurus draws no title header and
 *   the edition opened with the first section: no masthead, no title, no code, no contents list.
 *   The shell still tells the title, so the header is made here (madeHeader), as the first block
 *   of the text, and becomes ctx.header for the rest of this enter: the title block stands around
 *   it, the contents list under it, and the bookmarks open with the page's title, as on any page.
 *   (No box waits on such a page: the blocks are put in whole, once the header is there.)
 *   Not where the text holds an <h1> of its own: that one is the title the page shows.
 *
 * THE HEADING RIGHT UNDER THE BLOCK
 *   The block ends with a line, and a main heading has one above it, and room: with both, a second line stood 27 px
 *   under the first. So the heading right under the block gives its own up. The block says which one that is, by the
 *   mark the stylesheet reads (markOpening; data-pe-after="title": furniture/neighbours.js, THE MARKS). That file
 *   finds the heading too, from the page as it is laid out, and has the last word; but a site may switch its marks
 *   off, and a piece that fails is taken back whole. The contents list, which comes between the block and the
 *   heading, takes the mark off again (contents.js).
 *
 * THE TITLE WHILE PRINTING
 *   A browser names the PDF after the page's title as it stands when the print dialog opens.
 *   The site's titles hold a "|", which no file name may, so the edition's title follows the
 *   site's pattern (the word key pdfTitle). It is put back only if it is still the one set here:
 *   the site's own code may have written a newer title meanwhile, and that one must stay.
 *
 * HOW TO CHANGE IT
 *   The pattern of the title is the text of the word key pdfTitle (defaultWords.js), not code. From how
 *   many characters a title is set smaller: TITLE_STEPS (the stylesheet has the sizes; BASE_PT, FACE_GROWS and
 *   CODE_ROOM repeat three of its numbers, and title.test.mjs holds them to it). What the title block
 *   shows: titleBlock() and metaLine(); a block more beside the header: a box more in boxes().
 *   Another fact of the page for every piece: a field in
 *   pageInfo(), with its selector in selectors.js. The code's size is CODE_PLACE and the stylesheet's
 *   (.pe-mast-qr svg), and the header keeps clear of it (CODE_ROOM); its level and mark: qr/address.js. Which
 *   page gets a header made: madeHeader(). What a contents entry leaves out of its heading: headingCopy(). To change when
 *   this piece runs among the furniture: `order`. What may stand between the block and the first
 *   heading and is not printed: PASSED. A site switches it off with `forms: { title: false }`.
 */

import { holdSpaces } from '../frame.js';
import { readMargins, textArea } from '../measure/constants.js';
import { MADE } from '../page.js';
import { codeTo } from '../qr/address.js';
import { logoOf, logoPrinted, makeMark, pictureAt } from '../qr/mark.js';

/** The SVG namespace, for the tag icon. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The tag icon in the line under the title, drawn in the line's colour. */
const TAG_PATH = 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z';

/** The class around the print date, here and in the colophon: hidden with data-pe-date="off". */
export const DATE_CLASS = 'pe-date';

/** How the print date is written: the month in words, in the reader's own language. */
const DATE_FORM = Object.freeze({ year: 'numeric', month: 'long', day: 'numeric' });

/**
 * How long a title may be, in characters: up to the first number it is set at the full size, up to the second one step
 * smaller, beyond it two (the sizes: css/print/_furniture.scss). A line beside the code holds about 29 characters at the
 * full size. On the five sites the titles of up to 58 characters take one line or two there (6 of 287 take three); the 18
 * of 59 to 73 took three and take two, one step smaller. The longest, a made-up page's of 160 characters, took six, a
 * quarter of its sheet, and takes four.
 * The numbers are for Letter at the middle size with the code beside the title (STEPS_FOR). A line holds more where
 * the title has more room or smaller type, and the steps begin later by as much (titleSteps): without the code a
 * title has the whole line, and 13 of the 18 titles of 59 to 73 characters took two lines there at the full size and
 * were set smaller for nothing.
 */
const TITLE_STEPS = Object.freeze([58, 110]);
const STEPS_FOR = Object.freeze({ paper: 'letter', size: 'm' });

/** The room beside the title that the code takes, in px (the header's padding: css/print/_furniture.scss, 1.39in). */
const CODE_ROOM = 1.39 * 96;

/**
 * The size of the text for each choice of size, in pt, in the site's own face (--pe-base: css/print/_tokens.scss).
 * The title's is a share of it, and in the classic face a smaller share of a larger text: the same size.
 */
export const BASE_PT = Object.freeze({ s: 9, m: 10, l: 11.5 });

/** By how much a face is set larger than the site's own at one choice of size (the stylesheet's, repeated). */
export const FACE_GROWS = Object.freeze({ classic: 1.05, site: 1 });

/** The size of the text as these options set it, in pt. */
export function basePt(options) {
	const o = options || {};
	return (BASE_PT[o.size] || BASE_PT.m) * (FACE_GROWS[o.face] || 1);
}

/** Signs between the parts of a line. They are not words (words.js). */
const LIST_SIGN = ', ';
const TAGS_SIGN = ' · ';
const PATH_SIGN = '/';

/**
 * The place of the title block's code (qr/address.js): 1.16in wide whatever the address, the stylesheet's
 * .pe-mast-qr svg, for the title beside it keeps clear of just that. It holds the site's mark up to 98 bytes of
 * address at level H and 130 at Q; without the mark it is at level M, or at L from 181 bytes on.
 */
const CODE_IN = 1.16;
const CODE_PLACE = Object.freeze({ least: CODE_IN, most: CODE_IN, plain: Object.freeze(['M', 'L']) });

/** Where the sizes of the site's logos are kept for the page view: a Map of a picture's whole address to { w, h }. */
const LOGO_SIZES_KEY = 'title:logoSizes';

/** A heading element. */
const HEADING = /^H[1-6]$/;

/**
 * What stands between the title block and the text and is known not to print there, however the page is laid out: the box of
 * the contents list (contents.js), the print button, what the page, the reader or a paper form left out, a book's page mark
 * whose words stand beside the next line (forms/page-marks.js). Not every node of the engine's: a film's card is one, and prints.
 */
const PASSED = '.pe-toc, .pe-print-btn, [hidden], [data-pe-hide], [data-pe-skip], [data-pe-moved], script, style, template';

/**
 * What stands in a text and is no word: white space, a word joiner, a zero-width space, a byte order mark.
 * A link drawn as a picture alone holds one of these so that it has a line to stand on.
 */
export const NO_WORD = /[\s\u2060\u200b\ufeff]+/g;

/** The elements after which a notice's words run on with a space (print-poc.js:311). */
const BLOCK_TAGS = /^(DIV|P|LI|BR)$/;

/** The hyphens of an address, each with its neighbours, so a line never breaks at one. */
const HELD_HYPHENS = /([^-]?(?:-+[^-])+)/;

/**
 * An element of `doc`: `attributes` an object (or null), `children` nodes and strings. Strings
 * next to each other make one text node; null, undefined and '' are left out. It is detached:
 * the ledger puts it in.
 */
export function build(doc, tag, attributes, children) {
	const element = doc.createElement(tag);
	for (const [name, value] of Object.entries(attributes || {})) element.setAttribute(name, value);
	let run = '';
	const flush = () => {
		if (run) element.appendChild(doc.createTextNode(run));
		run = '';
	};
	for (const child of children || []) {
		if (child === null || child === undefined) continue;
		if (typeof child === 'string') {
			run += child;
			continue;
		}
		flush();
		element.appendChild(child);
	}
	flush();
	return element;
}

/**
 * Puts one of the edition's own blocks in, into the empty box of its class that waits for it in `parent`
 * (registry.js, THE BOXES THAT WAIT): the box gets the block's parts and its attributes. Where none waits,
 * the block itself is put in, before `before`. Returns the one that stands in the page.
 */
export function putIn(ctx, block, parent, before) {
	const { ledger } = ctx;
	const box = parent.querySelector(`:scope > .${block.getAttribute('class')}`);
	if (!box || box.firstChild) return ledger.insert(block, parent, before);
	for (const name of block.getAttributeNames()) ledger.attr(box, name, block.getAttribute(name));
	for (const part of Array.from(block.childNodes)) ledger.move(part, box);
	return box;
}

/** What closes the title block: its notice, else its line, else the title itself. The contents list stands under it (contents.js). */
export function titleEnd(header) {
	const parent = header.parentNode;
	return parent.querySelector(':scope > .pe-notice') || parent.querySelector(':scope > .pe-meta') || header;
}

/**
 * The main heading right under the title block, or null where the text opens with something else (see THE HEADING RIGHT UNDER
 * THE BLOCK). It is read from the page's tree alone: a question about the layout, asked while the page is being dressed, has
 * the browser lay it out once more. (A blog post's title stands before the text, not in it.)
 */
export function openingHeading(ctx) {
	const { header, sel, text } = ctx;
	if (!header) return null;
	const passed = `${PASSED}, ${sel.docusaurus.tocInline}`;
	const end = titleEnd(header);
	for (let node = end.parentNode === text ? end.nextSibling : text.firstChild; node; node = node.nextSibling) {
		if (node.nodeType === 3 && /\S/.test(node.nodeValue)) return null;
		if (node.nodeType === 1 && !node.matches(passed)) return node.tagName === 'H2' ? node : null;
	}
	return null;
}

/** Marks that heading as the one right under the title block; with `stands` false the mark is taken off again. */
export function markOpening(ctx, stands) {
	const heading = openingHeading(ctx);
	if (heading) ctx.ledger.attr(heading, 'data-pe-after', stands ? 'title' : null);
}

/** An id as an address writes it, decoded; as it is where it cannot be (a stray "%"). */
export function decodeId(text) {
	try {
		return decodeURIComponent(text);
	} catch {
		return text;
	}
}

/** An address without its scheme and its last slash, as the running foot prints it. */
export function shortUrl(url) {
	return String(url).replace(/^https?:\/\//, '').replace(/\/$/, '');
}

/**
 * An address as it is printed in running text (print-poc.js:312-320): it may break after a slash
 * (<wbr>), never at one of its own hyphens, which a reader could not tell from a break mark, so
 * each hyphen is held to its neighbours (.pe-nobr). It copies out of the PDF as it is.
 */
export function address(doc, url) {
	return addressWords(doc, shortUrl(url));
}

/** The same for words that are printed as they are given: a part of an address (furniture/links.js), its last slash kept. */
export function addressWords(doc, words) {
	const pieces = [];
	String(words).split('/').forEach((part, at) => {
		if (at > 0) pieces.push('/', doc.createElement('wbr'));
		part.split(HELD_HYPHENS).forEach((bit, index) => pieces.push(index % 2 ? build(doc, 'span', { class: 'pe-nobr' }, [bit]) : bit));
	});
	return build(doc, 'span', { class: 'pe-addr' }, pieces);
}

/**
 * A heading's words as plain text: no anchor link, no node of the engine, a formula as its source; with `drawn`, as
 * the signs it is drawn with (what takes room on the line: a source of 50 characters may draw eight).
 */
export function headingText(ctx, heading, { drawn = false } = {}) {
	const { sel } = ctx;
	const left = `${sel.docusaurus.hashLink}, [${MADE}]`;
	const read = (node) => {
		let text = '';
		for (const child of node.childNodes) {
			if (child.nodeType === 3) text += child.nodeValue;
			if (child.nodeType !== 1 || child.matches(left)) continue;
			if (child.matches(sel.katex.inline)) {
				const source = child.querySelector(drawn ? sel.katex.html : sel.katex.source);
				text += source ? source.textContent : '';
			} else {
				text += read(child);
			}
		}
		return text;
	};
	return read(heading).replace(/\s+/g, ' ').trim();
}

/**
 * A heading's content as nodes, for the contents list: maths stays typeset and code stays code;
 * the anchor link, the engine's nodes and the formulas' MathML copies are left out, a link
 * becomes its words (the entry is itself a link), and no id is repeated. A link or a button that
 * holds no word is a control of the screen and is left out whole: unwrapped, it left its picture
 * at the end of all 2137 entries of the pages whose headings carry one. (Not by aria-hidden: the
 * half of a formula that is drawn is aria-hidden too.)
 */
export function headingCopy(ctx, heading) {
	const { sel } = ctx;
	const copy = heading.cloneNode(true);
	for (const node of Array.from(copy.querySelectorAll(`${sel.docusaurus.hashLink}, [${MADE}], ${sel.katex.mathml}`))) {
		node.parentNode.removeChild(node);
	}
	for (const control of Array.from(copy.querySelectorAll('a, button'))) {
		if (control.textContent.replace(NO_WORD, '') === '') control.parentNode.removeChild(control);
	}
	for (const link of Array.from(copy.querySelectorAll('a'))) {
		for (const child of Array.from(link.childNodes)) link.parentNode.insertBefore(child, link);
		link.parentNode.removeChild(link);
	}
	for (const node of Array.from(copy.querySelectorAll('[id]'))) node.removeAttribute('id');
	return Array.from(copy.childNodes);
}

/** The address of the nearest heading above `element`, so a code on paper lands a reader beside it. */
export function anchorUrl(ctx, element, info) {
	for (let node = element; node && node !== ctx.text; node = node.parentElement) {
		for (let before = node.previousElementSibling; before; before = before.previousElementSibling) {
			if (HEADING.test(before.tagName) && before.id) return `${info.url}#${before.id}`;
		}
	}
	return info.url;
}

/** The texts of some elements, trimmed, the empty ones left out. */
function texts(elements) {
	return Array.from(elements, (element) => element.textContent.trim()).filter(Boolean);
}

/** Pieces of text side by side made one, with each run of white space made one space. */
function joined(pieces) {
	const out = [];
	for (const piece of pieces) {
		if (typeof piece === 'string' && typeof out[out.length - 1] === 'string') out[out.length - 1] += piece;
		else out.push(piece);
	}
	return out.map((piece) => (typeof piece === 'string' ? piece.replace(/\s+/g, ' ') : piece));
}

/** A notice's words with its links kept and nothing else of its markup: strings and links of `doc`. */
function noticeWords(doc, element) {
	const pieces = [];
	for (const node of element.childNodes) {
		if (node.nodeType === 3) pieces.push(node.nodeValue);
		if (node.nodeType !== 1) continue;
		if (node.tagName === 'A' && node.href) {
			pieces.push(build(doc, 'a', { href: node.href }, noticeWords(doc, node)));
		} else {
			pieces.push(...noticeWords(doc, node));
			if (BLOCK_TAGS.test(node.tagName)) pieces.push(' ');
		}
	}
	return joined(pieces);
}

/** The notice of an old version as one quiet line's pieces, trimmed at both ends. */
function notice(doc, banner) {
	const pieces = noticeWords(doc, banner);
	const last = pieces.length - 1;
	if (typeof pieces[0] === 'string') pieces[0] = pieces[0].replace(/^\s+/, '');
	if (typeof pieces[last] === 'string') pieces[last] = pieces[last].replace(/\s+$/, '');
	return pieces;
}

/** The page's address: the shell's, else the canonical link's, else the window's without query or hash. */
function addressOf(ctx) {
	const { doc, win, site, page, sel } = ctx;
	if (page && page.permalink && site && site.url) return new URL(page.permalink, site.url).href;
	const link = doc.querySelector(sel.docusaurus.canonical);
	return (link && link.href) || String(win.location.href).split(/[?#]/)[0];
}

/** The window's title without the site's name after its bar: the pieces that name the page name the site beside it. */
function windowTitle(doc, site) {
	const end = ` | ${site}`;
	return doc.title.endsWith(end) ? doc.title.slice(0, -end.length) : doc.title;
}

/** The title in the header the title block stands around, as plain text; '' on a page that shows none there. */
function shownTitle(ctx) {
	const heading = ctx.header && ctx.header.querySelector(ctx.sel.docusaurus.anyTitle);
	return heading ? headingText(ctx, heading) : '';
}

/**
 * What the furniture knows of the page: { title, posted, authors, version, banner (the notice
 * of an old version, or null), url, site, logo, logoSize, crumbs, tags, copyright, unlisted, date }.
 */
export function pageInfo(ctx) {
	const { doc, win, root, page, site, sel } = ctx;
	const names = sel.docusaurus;
	const { infima } = sel;
	const heading = root.querySelector(names.titleInHeader) || root.querySelector(names.anyTitle);
	// (a post's own header, a child of its article, holds its date and its authors)
	const postHeader = root.querySelector(names.titleHeader);
	const when = root.querySelector(names.postDate);
	const badge = root.querySelector(names.versionBadge);
	const banner = doc.querySelector(names.versionBanner);
	const navbarTitle = doc.querySelector(infima.navbarTitle);
	const siteName = navbarTitle ? navbarTitle.textContent.trim() : (site && site.title) || win.location.hostname;
	const logo = doc.querySelector(infima.navbarLogo);
	const crumbs = Array.from(doc.querySelectorAll(`${names.breadcrumbs} ${infima.breadcrumbItem}`)).filter((item) => !item.matches(infima.breadcrumbActive));
	const copyright = doc.querySelector(infima.footerCopyright);
	const tags = texts(root.querySelectorAll(names.tags));
	return {
		title: shownTitle(ctx) || (page && page.title ? String(page.title) : heading ? headingText(ctx, heading) : windowTitle(doc, siteName)),
		posted: when ? when.textContent.trim() : '',
		authors: postHeader ? texts(postHeader.querySelectorAll(infima.authorName)) : [],
		version: badge ? badge.textContent.trim() : '',
		banner: banner && (banner.innerText || banner.textContent).trim() ? banner : null,
		url: addressOf(ctx),
		site: siteName,
		logo: logo ? logo.getAttribute('src') : (site && site.logo && site.logo.src) || null,
		logoSize: logoSize(ctx, logo, logo ? logo.getAttribute('src') : (site && site.logo && site.logo.src) || null),
		crumbs: texts(crumbs),
		tags: tags.filter((tag, at) => tags.indexOf(tag) === at),
		copyright: copyright ? copyright.textContent.trim() : '',
		unlisted: page && typeof page.unlisted === 'boolean' ? page.unlisted : Boolean(doc.querySelector(names.unlistedBanner)),
		date: new Date().toLocaleDateString(undefined, DATE_FORM),
	};
}

/** A loaded picture's own size, { w, h } in its px, or null. */
function sizeOf(picture) {
	const w = picture ? Number(picture.naturalWidth) : 0;
	const h = picture ? Number(picture.naturalHeight) : 0;
	return w > 0 && h > 0 ? { w, h } : null;
}

/** A picture's address in full, so that one file is one key however it is written. */
function wholeAddress(doc, src) {
	try {
		return new URL(String(src), doc.baseURI || (doc.location && doc.location.href) || undefined).href;
	} catch {
		return String(src);
	}
}

/** The sizes of the site's logos known in this page view (LOGO_SIZES_KEY). */
function logoSizes(ctx) {
	if (!ctx.cache.has(LOGO_SIZES_KEY)) ctx.cache.set(LOGO_SIZES_KEY, new Map());
	return ctx.cache.get(LOGO_SIZES_KEY);
}

/** Keeps the size of a picture that has loaded, under its address. */
function noteLogo(ctx, picture) {
	const size = sizeOf(picture);
	const src = picture && typeof picture.getAttribute === 'function' ? picture.getAttribute('src') : null;
	if (size && src) logoSizes(ctx).set(wholeAddress(ctx.doc, src), size);
}

/**
 * The size of the logo at `src`, or null when it was never seen loaded. The navbar's own picture says it when
 * it has loaded. It often has not: the site draws one picture for each colour mode, and the instant the edition
 * takes the light tone the navbar's is a new one. So every size seen is kept for the page view (ready() looks at
 * idle, long before a print), by address.
 */
function logoSize(ctx, picture, src) {
	if (!ctx.cache || !src) return sizeOf(picture);
	noteLogo(ctx, picture);
	return logoSizes(ctx).get(wholeAddress(ctx.doc, src)) || null;
}

/**
 * The masthead's logo. Its picture is made here and has not loaded when the sheets are first counted: its
 * height follows its width (the stylesheet's), so it is given the logo's proportions (width and height) and
 * keeps its box from the start. Without them the masthead was 6.7 px lower until the picture came, and a count
 * made in that instant could be a sheet short. It is drawn from the copy read for the codes' mark where that
 * is this logo (qr/mark.js > logoPrinted): the same file, and there in a print that pauses the page.
 */
function brandLogo(ctx, doc, info) {
	const size = info.logoSize ? { width: String(info.logoSize.w), height: String(info.logoSize.h) } : {};
	return build(doc, 'img', { src: logoPrinted(ctx, info.logo), alt: '', ...size });
}

/**
 * Notes the sizes of the site's logos, for the masthead's: those of the navbar's pictures as they stand at idle, and
 * the site's own, which may not be the one the navbar shows now (in the other colour mode): from the copy read for
 * the codes' mark (qr/mark.js), or, where there is no such copy (a site without the mark, a logo on a host that lets no
 * script read it), from the logo where it stands. That the copy cannot be had is said by the mark's piece.
 */
async function measureLogos(ctx) {
	for (const picture of Array.from(ctx.doc.querySelectorAll(ctx.sel.infima.navbarLogo))) noteLogo(ctx, picture);
	const read = await makeMark(ctx).catch(() => null);
	const src = logoOf(ctx);
	const key = src && wholeAddress(ctx.doc, src);
	if (!src || logoSizes(ctx).has(key)) return;
	const size = sizeOf(read ? read.picture : await pictureAt(ctx.win, src).catch(() => null));
	if (size) logoSizes(ctx).set(key, size);
}

/** The tag icon. */
function tagIcon(doc) {
	const icon = doc.createElementNS(SVG_NS, 'svg');
	icon.setAttribute('viewBox', '0 0 24 24');
	icon.setAttribute('aria-hidden', 'true');
	const path = doc.createElementNS(SVG_NS, 'path');
	path.setAttribute('d', TAG_PATH);
	icon.appendChild(path);
	return icon;
}

/** The line under the title: address, date, authors, version, print date, tags, a flag. */
function metaLine(ctx, info) {
	const { doc, t } = ctx;
	const strong = (text) => build(doc, 'b', null, [text]);
	return build(doc, 'div', { class: 'pe-meta' }, [
		build(doc, 'span', { class: 'pe-meta-url' }, [address(doc, info.url)]),
		info.posted ? build(doc, 'span', null, [strong(info.posted)]) : null,
		info.authors.length ? build(doc, 'span', null, [strong(info.authors.join(LIST_SIGN))]) : null,
		info.version ? build(doc, 'span', null, [strong(info.version)]) : null,
		build(doc, 'span', { class: DATE_CLASS }, t.parts('paperPrinted', { date: strong(info.date) })),
		info.tags.length ? build(doc, 'span', { class: 'pe-meta-tags' }, [tagIcon(doc), info.tags.join(TAGS_SIGN)]) : null,
		// Docusaurus's own notice on an unlisted page is left out; on paper it is one quiet word here.
		info.unlisted ? build(doc, 'span', { class: 'pe-meta-flag' }, [t('paperUnlisted')]) : null,
	]);
}

/**
 * The title header of a page that has none (see A PAGE THAT HIDES ITS OWN TITLE), put in as the text's first
 * block, or null: where the shell gives no title, and where the text holds an <h1> of its own. Its spaces are
 * held as those of the page's own titles are (frame.js).
 */
function madeHeader(ctx) {
	const { doc, ledger, page, text, sel } = ctx;
	if (!page || !page.title || text.querySelector(sel.docusaurus.anyTitle)) return null;
	const title = holdSpaces(String(page.title).replace(/\s+/g, ' ').trim());
	const header = ledger.insert(build(doc, 'header', null, [build(doc, 'h1', null, [title])]), text, text.childNodes[0] || null);
	// (Where this piece fails later, its changes are taken back: the contents list must not find a header that is gone.)
	ledger.undo(() => {
		ctx.header = null;
	});
	ctx.header = header;
	return header;
}

/**
 * How many characters a title may have at each step on this paper, at this size, with or without the code beside it:
 * TITLE_STEPS, in proportion to the characters a line holds.
 */
function titleSteps(ctx) {
	const margins = readMargins(ctx.win, ctx.doc.documentElement);
	const holds = ({ paper, size, qr }) => (textArea({ ...ctx.options, paper }, margins).w - (qr === 'off' ? 0 : CODE_ROOM)) / (BASE_PT[size] || BASE_PT.m);
	const share = holds(ctx.options) / holds(STEPS_FOR);
	return TITLE_STEPS.map((most) => most * share);
}

/** How many characters of a title take room on its lines: its words, a formula by the signs it is drawn with. */
function titleLength(ctx, info) {
	const heading = ctx.header && ctx.header.querySelector(ctx.sel.docusaurus.anyTitle);
	return (heading && headingText(ctx, heading, { drawn: true }).length) || info.title.length;
}

/** Puts the title block around the page's header; marks the header of a long title, and the heading right under the block. */
function titleBlock(ctx, info) {
	const { doc, header, ledger, t } = ctx;
	const length = titleLength(ctx, info);
	const step = titleSteps(ctx).filter((most) => length > most).length;
	if (step > 0) ledger.attr(header, 'data-pe-title-step', String(step));
	const code = codeTo(ctx, info.url, CODE_PLACE, t('qrLiveLabel', { url: shortUrl(info.url) }));
	const path = info.crumbs.flatMap((crumb, at) => (at > 0 ? [build(doc, 'i', null, [PATH_SIGN]), crumb] : [crumb]));
	const mast = build(doc, 'div', { class: 'pe-mast' }, [
		build(doc, 'div', { class: 'pe-brand' }, [info.logo ? brandLogo(ctx, doc, info) : null, build(doc, 'span', null, [info.site])]),
		code ? build(doc, 'div', { class: 'pe-mast-qr' }, [code.svg, build(doc, 'span', { class: 'pe-mast-qr-words', 'aria-hidden': 'true' }, [t('paperLivePage')])]) : null,
		build(doc, 'div', { class: 'pe-kicker' }, path),
	]);
	putIn(ctx, mast, header.parentNode, header);
	const meta = putIn(ctx, metaLine(ctx, info), header.parentNode, header.nextSibling);
	// Docusaurus's notice on a version that is not the current one, in its own words, as one quiet line.
	if (info.banner) putIn(ctx, build(doc, 'div', { class: 'pe-notice' }, notice(doc, info.banner)), meta.parentNode, meta.nextSibling);
	markOpening(ctx, true);
}

/** Sets the title the PDF is named after, and records how to put the page's own back. */
function printTitle(ctx, info) {
	const { doc, ledger } = ctx;
	const before = doc.title;
	const title = info.title && info.site && info.title !== info.site ? ctx.t('pdfTitle', { title: info.title, site: info.site }) : info.title;
	if (!title || title === before) return;
	doc.title = title;
	ledger.undo(() => {
		if (doc.title === title) doc.title = before;
	});
}

export default {
	id: 'title',
	order: 20,

	ready(ctx) {
		return measureLogos(ctx);
	},

	/** The blocks of titleBlock(), empty: one before the header, one after it, and one for a notice the page has. */
	boxes(ctx) {
		const { doc, header, ledger, sel } = ctx;
		if (!header) return [];
		const box = (name, before) => ledger.insert(build(doc, 'div', { class: name }), header.parentNode, before);
		const boxes = [box('pe-mast', header), box('pe-meta', header.nextSibling)];
		if (doc.querySelector(sel.docusaurus.versionBanner)) boxes.push(box('pe-notice', boxes[1].nextSibling));
		return boxes;
	},

	apply(ctx) {
		const info = pageInfo(ctx);
		printTitle(ctx, info);
		if (ctx.header || madeHeader(ctx)) titleBlock(ctx, info);
	},

	facts(ctx) {
		const code = ctx.root.querySelector('.pe-mast-qr svg');
		return { title: ctx.doc.title, block: Boolean(ctx.root.querySelector('.pe-mast')), code: Boolean(code), mark: Boolean(code && code.querySelector('image')) };
	},
};
