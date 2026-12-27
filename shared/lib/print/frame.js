/**
 * frame.js: the frame of the edition: the marks on the page that every rule of the print
 * stylesheet hangs on. Dressing it is the first thing enter does and the core of the edition:
 * if it fails there is no edition (lifecycle.js takes everything back and the browser prints
 * the page as it is). The frame adds nothing to the page; it only marks, through the ledger.
 *
 * THE MARKS
 *   on <html>
 *     data-pe="on"        the edition is on (present only between enter and exit)
 *     data-pe-kind        doc, post or page
 *     data-pe-<option>    every option that is not per page, key in lower case (options.js,
 *                         rootAttributes): data-pe-tone, data-pe-pagenumbers, ...
 *     --pe-area           the width the page is laid out at on paper (measure/constants.js)
 *     data-theme          the edition's tone: the site's own colour mode of that name, switched by
 *                         the site's shell, or written here where there is none (tone.js)
 *     data-pe-view        the sheets are shown on screen (the options step is open)
 *     data-pe-ui          light or dark: the reader's own colour mode, which the options step keeps
 *     data-pe-studio      the options step is open; 'tall' with its taller panel on a phone
 *   on the page
 *     data-pe-off         a part of the page that is no part of the edition
 *     data-pe-path        the boxes between the article and <body>, which become plain blocks
 *     data-pe-head        a blog post's title header, which sits outside its text
 *     and the text root of a post or of a standalone page is lent the two class names a docs
 *     page's text root has, so one set of rules dresses all three kinds of page
 *
 * WHAT COMES LATER
 *   The marks are written once, when the frame is dressed. A box the site puts beside the path afterwards is
 *   marked by markLate(), which every count calls (lifecycle.js, WHAT CAME BESIDE THE TEXT).
 *
 * HOW TO CHANGE IT
 *   A new mark on <html> or on the page's own boxes is one ledger call in dressFrame() and a
 *   line in the list above; the stylesheet (shared/css/print) reads it. A new option needs
 *   nothing here: it is mirrored on <html> because options.js says so. What is left out of the
 *   edition is decided by structure, never by a list of the theme's class names: everything
 *   beside the path from the article up to <body>.
 */

import { textArea } from './measure/constants.js';
import { rootAttributes } from './options.js';
import { isOurs } from './page.js';
import { setTone } from './tone.js';

/** The frame's attributes and custom property on <html>. */
export const ROOT = Object.freeze({
	on: 'data-pe',
	kind: 'data-pe-kind',
	view: 'data-pe-view',
	ui: 'data-pe-ui',
	studio: 'data-pe-studio',
	area: '--pe-area',
});

/** The frame's attributes on the page's own boxes. */
export const MARK = Object.freeze({ off: 'data-pe-off', path: 'data-pe-path', head: 'data-pe-head' });

/** What every attribute of the engine starts with. */
export const OWN_ATTRIBUTE = 'data-pe';

/** Elements beside the path that are no boxes of the page: they are left as they are. */
const NO_BOX = /^(script|style|link|template)$/;

/** Node.TEXT_NODE's filter for a tree walker (NodeFilter.SHOW_TEXT). */
const SHOW_TEXT = 4;

/** Marks what is no part of the edition, and the path from the article up to the page. */
function markPath(ctx) {
	const { doc, ledger, root, text, header } = ctx;
	if (text !== root) {
		for (const child of Array.from(root.children)) {
			if (child !== text && child !== header && !isOurs(child)) ledger.attr(child, MARK.off, '');
		}
	}
	for (let node = root; node.parentElement && node !== doc.body; node = node.parentElement) {
		for (const beside of Array.from(node.parentElement.children)) {
			if (beside !== node && !isOurs(beside) && !NO_BOX.test(beside.localName)) ledger.attr(beside, MARK.off, '');
		}
		if (node.parentElement !== doc.body) ledger.attr(node.parentElement, MARK.path, '');
	}
}

/**
 * Marks what has come beside the path since the frame was dressed as no part of the edition, through the frame's
 * ledger: a box the site put beside the text later (lifecycle.js, WHAT CAME BESIDE THE TEXT). Below <body> only:
 * what a script puts into <body> itself can be its own work place, which has to stay laid out. Returns how many
 * boxes were marked.
 */
export function markLate(ctx) {
	const { doc, ledger, root, text, header } = ctx;
	let marked = 0;
	const off = (element) => {
		if (element.hasAttribute(MARK.off)) return;
		ledger.attr(element, MARK.off, '');
		marked += 1;
	};
	if (text !== root) {
		for (const child of Array.from(root.children)) {
			if (child !== text && child !== header && !isOurs(child)) off(child);
		}
	}
	for (let node = root; node.parentElement && node.parentElement !== doc.body && node !== doc.body; node = node.parentElement) {
		for (const beside of Array.from(node.parentElement.children)) {
			if (beside !== node && !isOurs(beside) && !NO_BOX.test(beside.localName)) off(beside);
		}
	}
	return marked;
}

/**
 * Dresses the frame. `mode.studio` says whether the options step holds the edition;
 * `readerTheme` is the colour mode the reader had before the edition. Returns { tone, quiet }
 * (tone.js > setTone: how the tone was set, and what a print from the options step waits on).
 */
export function dressFrame(ctx, mode, readerTheme) {
	const { doc, ledger, options, text, header, sel } = ctx;
	const html = doc.documentElement;
	const { textClass } = sel.hooks.docusaurus;
	ledger.attr(html, ROOT.on, 'on');
	ledger.attr(html, ROOT.kind, ctx.facts.kind);
	ledger.style(html, ROOT.area, `${textArea(options).w}px`);
	if (!text.classList.contains(textClass)) ledger.cls(text, [textClass, sel.hooks.infima.markdownClass]);
	if (header && header.parentElement !== text) ledger.attr(header, MARK.head, '');
	markPath(ctx);
	const tone = setTone(ctx);
	for (const [name, value] of rootAttributes(options)) ledger.attr(html, name, value);
	if (mode.studio) {
		ledger.attr(html, ROOT.view, '');
		ledger.attr(html, ROOT.ui, readerTheme === 'dark' ? 'dark' : 'light');
	}
	return tone;
}

/** Marks the options step as open, last of all, so that every piece has worked on the plain edition. */
export function markStudio(ctx, mode) {
	if (mode.studio) ctx.ledger.attr(ctx.doc.documentElement, ROOT.studio, mode.studio === 'tall' ? 'tall' : '');
}

/** The no-break space. */
const HELD_SPACE = '\u00a0';

/** The space before a dash that stands between two words with a space on each side. */
const SPACE_BEFORE_DASH = /(\S) (?=[-\u2013\u2014]{1,3} \S)/g;

/** The space between a word of up to fifteen letters and the number after it ("Part 3", "Test 101:"). */
const SPACE_BEFORE_NUMBER = /(^|[\s(\u2013\u2014-])(\p{L}[\p{L}.]{0,14}) (?=\d[\w.]{0,5}(?:$|[\s,.:;!?)]))/gu;

/**
 * A heading's text with two of its spaces held (made no-break), where a line set by hand is never broken:
 * before a dash that separates, so that no line begins with one, and between a word and its number. Of 248
 * titles on the four sites 11 began a line with a dash and 12 with a number parted from its word; none does
 * with the two held. The text keeps its length: one character stands for one.
 */
export function holdSpaces(text) {
	return text.replace(SPACE_BEFORE_DASH, `$1${HELD_SPACE}`).replace(SPACE_BEFORE_NUMBER, `$1$2${HELD_SPACE}`);
}

/**
 * Makes the white space inside headings plain: runs of spaces, tabs and line ends become one
 * space, and none stands at either end; then the spaces no line may break at are held
 * (holdSpaces). The stylesheet keeps the space where a heading wraps, so the source's own line
 * ends must not count. Which text is at an end, and which space stands before a dash or a
 * number, is decided over all of the heading's text, a formula's too; only the anchor link's is
 * no text of the heading. A formula's and a listing's own text is left as it is, and in code no
 * space is held (code copied from the paper stays code to the letter). The held spaces also
 * stand in the PDF's bookmarks and in the contents list, which copies the headings.
 */
export function plainHeadingSpace(ctx) {
	const { doc, ledger, root, sel } = ctx;
	const verbatim = `${sel.katex.inline}, pre`;
	for (const heading of root.querySelectorAll(sel.html.headings)) {
		if (isOurs(heading)) continue;
		const texts = [];
		const walker = doc.createTreeWalker(heading, SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (!node.parentElement.closest(sel.docusaurus.hashLink)) texts.push(node);
		}
		const plain = texts.map((node, index) => {
			let text = node.nodeValue.replace(/[ \t\n\r\f]+/g, ' ');
			if (index === 0) text = text.replace(/^ /, '');
			if (index === texts.length - 1) text = text.replace(/ $/, '');
			return text;
		});
		const held = holdSpaces(plain.join(''));
		let from = 0;
		texts.forEach((node, index) => {
			const to = from + plain[index].length;
			if (!node.parentElement.closest(verbatim)) ledger.text(node, node.parentElement.closest('code') ? plain[index] : held.slice(from, to));
			from = to;
		});
	}
}
