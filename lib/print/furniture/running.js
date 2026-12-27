/**
 * furniture/running.js: the edition's own furniture: the sheet itself and what stands in its
 * margins. An @page rule cannot read a root attribute or a custom property for its size, its
 * margins or the text of its margin boxes, and that text names the page, so the rule is written
 * here, into a style element of its own: the paper's size when it is pinned, the margins (the
 * measure's, so the text area printed is the one counted), the dark sheet's colour, and the
 * running head and foot the reader chose. A second style element darkens the sheet in Firefox,
 * which paints neither an @page background nor margin boxes.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *   describe(ctx) what stands in each margin box of sheet n of N, for the preview:
 *                 { topLeft, topCenter, topRight, bottomLeft, bottomCenter, bottomRight, first },
 *                 plain strings ('' for nothing), "{n}" and "{N}" standing for the numbers;
 *                 `first` is the same for the first sheet, which opens with the title block.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:982-1011    the @page rule: margins, the pinned size, the dark background, the
 *                            margin boxes, and margin notes' room (data-pe-notes)
 *   print-poc.js:1012-1027   the dark sheet in Firefox (style[data-pe-measure-off]: the measure
 *                            switches it off while it measures)
 *   New (decisions 8 and 21): the size whenever the paper is pinned,
 *   the head and foot the reader chose, the four empty corner boxes in every rule, and
 *   @page pe-land, the landscape sheet, on the pinned paper.
 *
 * EVERY EDGE KEEPS A BOX
 *   Without a margin box on an edge, Chrome prints its own date, title, address and page number
 *   there. One empty top box keeps the top clear, but on the foot an empty box did not always keep
 *   Chrome's page number off (it depended on the side margins); an empty box in each of the four
 *   corners kept all four of its pieces off in every case measured, and moved none of the
 *   edition's own. So the corners are in every rule, whatever the options say.
 *
 * WHAT STANDS WHERE (plan())
 *   headTitle on: the site's name in capitals top left; the page's title top right, or top
 *   centre when the number is top right; the head's rule runs under them.
 *   footUrl on: the short address bottom left. pageNumbers: "n / N" bottom right, bottom centre,
 *   top right (without its rule when it stands alone) or nowhere. The first sheet shows no
 *   running head; a number at the top stays. With margin notes (a site's .page-mark) the sheet's
 *   left margin gives NOTE_ROOM to the notes and the article takes it back as padding (the
 *   stylesheet), so a box on the left, or a centred one with text, is moved back over the text.
 *
 * HEAD AND FOOT ARE ONE LINE EACH (headWords(), footWords())
 *   A title too long for the line went on to a second one, set solid, the first above the site's name
 *   at the left. So what stands in the head is measured (with the browser's pen, which asks for no
 *   layout), and a text too long for its room keeps as many of its words as fit, with the sign of a cut
 *   after them. The room of a title at the right is the whole line but the site's name: no box stands
 *   between the two (an empty one did, and gave each of them half of the line, however short the name).
 *   An address too long for the foot, as some are with the number in its middle, loses its first folders:
 *   the page's own name says most. It stands whole in the title block and in the closing lines.
 *
 * HOW TO CHANGE IT
 *   What stands in which box: plan(). How a box looks: INKS, TYPE, FOOT_GAP and boxRule() (the
 *   head's rule, its type and its gaps are the prototype's). How much room a title and an address
 *   have: headWords(), footWords(), GAP. The preview draws its own copy of the head and foot
 *   (css/print/_preview.scss: .pe-preview-head, .pe-preview-foot; one line there too, and one baseline:
 *   _furniture.scss): a gap changed here is changed there with it. The margins and the paper sizes are
 *   the measure's (measure/constants.js), so the two cannot disagree. To change when this piece runs
 *   among the furniture: `order`. A site switches it off with `forms: { running: false }`.
 */

import { NOTE_ROOM, readMargins, sheetBox, textArea } from '../measure/constants.js';
import { build, pageInfo, shortUrl } from './title.js';

/** The paper's name in a pinned size. */
const PAPER_SIZE = Object.freeze({ letter: 'letter', a4: 'A4' });

/** The dark sheet's colour where the stylesheet gives none (its token is --pe-sheet). */
const SHEET_TOKEN = '--pe-sheet';
const DARK_SHEET = '#15181d';

/** The inks of the head and foot: the text, and the rule under the head. */
const INKS = Object.freeze({
	light: Object.freeze({ quiet: '#6b7280', rule: '#d7dbe2' }),
	dark: Object.freeze({ quiet: '#8e97a5', rule: '#2c3642' }),
});

/**
 * The type of the head's words, the foot's words and a page number. The number is a little larger and has a line as
 * high as theirs: on one of its own height it stood 1px lower than the address in the foot, and 1px higher than the
 * title in the head.
 */
const FONT = '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif';
const TYPE = Object.freeze({ head: '500 6.6pt/1', foot: '400 6.6pt/1', number: '600 7.4pt/6.6pt' });

/** The size of the head's and the foot's words in px, and what the site's name is spaced out by, in em. */
const WORDS_PX = (6.6 * 96) / 72;
const NAME_SPACING = 0.1;

/** A character's width in that type, in em, where the browser gives no pen to measure with (its mean is 0.48). */
const MEAN_WIDTH = 0.5;

/** The least space between two texts of the head or the foot, and the room of a sheet number ("999 / 999" in its type), in px. */
const GAP = 24;
const NUMBER_ROOM = 48;

/**
 * The least between the foot's address and a sheet number in the foot's middle, in px. The number's room is that of
 * 999 sheets, and "2 / 3" takes 21 px of the 48: with GAP beside it an address was cut that stood 33 px clear of the
 * number (17 pages of the five sites lost a folder with 12 px or more to spare).
 */
const NUMBER_GAP = 12;

/** The fewest characters a title in the head keeps when it is cut; with fewer it is left out. */
const TITLE_LEAST = 8;

/** The sign of a cut, and what is dropped before it: white space, and signs that wait for the next word. */
const CUT_SIGN = '\u2026';
const LOOSE_END = /[\s,;:.([\u2013\u2014-]+$/;

/**
 * How far the foot's words start under the text area. A sheet whose last line stands on the text area's foot
 * had them 0.166in below that line at 9pt, less than two lines of the text, so that the address read as one
 * more line of it; at 14pt the least gap on the four sites is 0.239in. It is margin, not text area: no page
 * has a sheet more for it. The preview's foot has the same number (css/print/_preview.scss).
 */
const FOOT_GAP = '14pt';

/**
 * In every box: with "Background graphics" off Chrome darkens pale text, and a margin box lies
 * outside the root's own print-color-adjust (which must stay, measured: the box's alone did not
 * keep the grey).
 */
const EXACT = ' print-color-adjust: exact; -webkit-print-color-adjust: exact;';

/** The four empty corner boxes (see EVERY EDGE KEEPS A BOX). */
const CORNERS = '@top-left-corner { content: ""; } @top-right-corner { content: ""; } @bottom-left-corner { content: ""; } @bottom-right-corner { content: ""; }';

/** How a box keeps off the room of the margin notes. A centred one does so within itself: the head's rule is each box's own edge, and had a gap as wide beside it. */
const CLEARS_NOTES = Object.freeze({ left: 'margin-left', center: 'padding-left' });

/** A page number as a box's content, and as describe() writes it. */
const NUMBER = 'content: counter(page) " / " counter(pages); white-space: nowrap; font-weight: 600; font-size: 7.4pt;';
const NUMBER_TEXT = '{n} / {N}';

/** What plan() puts in a box for the page number. */
const PAGE_NUMBER = Object.freeze({ number: true });

/** The margin boxes the edition may fill, in the order the rule lists them. */
const BOXES = Object.freeze(['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']);

/** The names describe() gives the boxes. */
const NAMES = Object.freeze({ 'top-left': 'topLeft', 'top-center': 'topCenter', 'top-right': 'topRight', 'bottom-left': 'bottomLeft', 'bottom-center': 'bottomCenter', 'bottom-right': 'bottomRight' });

/** Text inside a CSS string. */
function cssString(text) {
	return String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/** The length of the line the head and the foot stand on, in px: the text area's. */
const lineOf = (ctx) => textArea(ctx.options, readMargins(ctx.win, ctx.doc.documentElement)).w;

/** Asks how wide a text is in the head's type or the foot's, in px, each of its characters with `spacing` em after it. */
function rulerOf(ctx, type) {
	const canvas = ctx.doc.createElement('canvas');
	const pen = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
	if (pen) pen.font = `${type} ${FONT}`;
	return (text, spacing = 0) => (pen ? pen.measureText(text).width : text.length * MEAN_WIDTH * WORDS_PX) + text.length * spacing * WORDS_PX;
}

/** `text` where it fits in `room` px, else as many of its words as do with the sign of a cut after them (of one endless word, its letters). */
function fitted(text, room, widthOf) {
	if (widthOf(text) <= room) return text;
	const cut = (to) => text.slice(0, to).replace(LOOSE_END, '') + CUT_SIGN;
	const ends = Array.from(text.matchAll(/ /g), (space) => space.index).reverse();
	let to = ends.find((end) => end > 0 && widthOf(cut(end)) <= room);
	if (!to) for (to = text.length; to > 1 && widthOf(cut(to)) > room;) to -= 1;
	return cut(to);
}

/** The words of the running head, cut to the one line they have: { name, title }. */
function headWords(ctx, info) {
	const line = lineOf(ctx);
	const widthOf = rulerOf(ctx, TYPE.head);
	const name = fitted(info.site.toUpperCase(), line / 2 - GAP, (text) => widthOf(text, NAME_SPACING));
	const nameRoom = widthOf(name, NAME_SPACING);
	// (A centred title has as much room on both its sides as the wider of the name and the number takes.)
	const beside = ctx.options.pageNumbers === 'top-right' ? 2 * (Math.max(nameRoom, NUMBER_ROOM) + GAP) : nameRoom + GAP;
	const title = fitted(info.title, line - beside, widthOf);
	// (a title cut to less than TITLE_LEAST characters is left out: "A…" on every sheet says nothing)
	return { name, title: title !== info.title && title.replace(CUT_SIGN, '').length < TITLE_LEAST ? '' : title };
}

/** The address in the running foot: whole where it fits, else without as many of its first folders as it takes, the sign of a cut in their place (and the page's own name cut at its end only where the host and that name alone are too long). */
function footWords(ctx, info) {
	const address = shortUrl(info.url);
	const line = lineOf(ctx);
	const widthOf = rulerOf(ctx, TYPE.foot);
	const room = { 'bottom-center': (line - NUMBER_ROOM) / 2 - NUMBER_GAP, 'bottom-right': line - NUMBER_ROOM - GAP }[ctx.options.pageNumbers] || line;
	const [host, ...folders] = address.split('/');
	const choices = [address, ...folders.slice(1).map((_, at) => [host, CUT_SIGN, ...folders.slice(at + 1)].join('/'))];
	// (where the page's own name is too long even behind the host alone, that shortest form is cut at its end: the
	// whole address cut there kept every folder and lost more of the name)
	return choices.find((choice) => widthOf(choice) <= room) || fitted(choices[choices.length - 1], room, widthOf);
}

/** What stands in each margin box (see WHAT STANDS WHERE): text, PAGE_NUMBER, or null for no box. */
function plan(ctx, info) {
	const { options } = ctx;
	const head = options.headTitle === 'on' ? headWords(ctx, info) : null;
	const numberTop = options.pageNumbers === 'top-right';
	return {
		'top-left': head && head.name,
		'top-center': head && numberTop ? head.title : null,
		'top-right': numberTop ? PAGE_NUMBER : head && head.title,
		'bottom-left': options.footUrl === 'on' ? footWords(ctx, info) : null,
		'bottom-center': options.pageNumbers === 'bottom-center' ? PAGE_NUMBER : null,
		'bottom-right': options.pageNumbers === 'bottom-right' ? PAGE_NUMBER : null,
	};
}

/** One margin box of the rule. The head's rule runs under the top boxes while the running head is on. */
function boxRule(name, content, { ink, headRule, notes }) {
	const top = name.startsWith('top');
	const number = content === PAGE_NUMBER;
	const type = number ? TYPE.number : top ? TYPE.head : TYPE.foot;
	const place = top
		? ` vertical-align: bottom; padding-bottom: 8pt; margin-bottom: 9pt;${headRule ? ` border-bottom: 0.5pt solid ${ink.rule};` : ''}`
		: ` vertical-align: top; padding-top: ${FOOT_GAP};`;
	const style = `${EXACT} font: ${type} ${FONT}; color: ${ink.quiet};${place}`;
	// (nowrap: a font measured before it had loaded may be a hair wider than reckoned; there is a gap for that, and no second line)
	const lead = number ? NUMBER : `content: "${cssString(content)}"; white-space: nowrap;${name === 'top-left' ? ` letter-spacing: ${NAME_SPACING}em;` : ''}`;
	const side = notes && CLEARS_NOTES[name.split('-')[1]];
	const moved = side ? ` ${side}: ${NOTE_ROOM / 96}in;` : '';
	return `@${name} { ${lead} ${style}${moved} }`;
}

/** The rule of the first sheet, which opens with the title block: no running head (a number at the top stays). */
function firstRule(boxes) {
	const top = BOXES.filter((name) => name.startsWith('top') && boxes[name] !== null);
	return `@page :first { ${top.map((name) => `@${name} { ${boxes[name] === PAGE_NUMBER ? '' : 'content: ""; '}border: 0; }`).join(' ')} }`;
}

/** The sheet's colour on the dark tone, from the stylesheet. */
function sheetColour(ctx) {
	return ctx.win.getComputedStyle(ctx.doc.documentElement).getPropertyValue(SHEET_TOKEN).trim() || DARK_SHEET;
}

/** The text of the edition's @page rules. */
function pageRules(ctx, info, notes) {
	const { options } = ctx;
	const dark = options.tone === 'dark';
	const box = sheetBox(options, readMargins(ctx.win, ctx.doc.documentElement));
	const paper = PAPER_SIZE[options.paper] || PAPER_SIZE.letter;
	const size = options.pin === 'on' ? `size: ${paper}; ` : '';
	const margin = `margin: ${box.top}px ${box.side}px ${box.bottom}px ${box.side - (notes ? NOTE_ROOM : 0)}px; `;
	const background = dark ? `background: ${sheetColour(ctx)}; ` : '';
	const boxes = plan(ctx, info);
	const look = { ink: INKS[dark ? 'dark' : 'light'], headRule: options.headTitle === 'on', notes };
	const filled = BOXES.filter((name) => boxes[name] !== null).map((name) => boxRule(name, boxes[name], look));
	const first = options.headTitle === 'on' ? firstRule(boxes) : '';
	const land = `@page pe-land { size: ${options.pin === 'on' ? `${paper} ` : ''}landscape; }`;
	return `@page { ${size}${margin}${background}${[CORNERS, ...filled].join(' ')} }${first}${land}`;
}

/**
 * The dark sheet in Firefox (print-poc.js:1012-1027): no page margin, a dark backdrop fixed to
 * the sheet, and the margins given back as the article's own padding, cloned at every sheet
 * break. The test (-moz-appearance) is true in Firefox only.
 */
function firefoxSheet(ctx) {
	const { sel } = ctx;
	const m = readMargins(ctx.win, ctx.doc.documentElement);
	return `@supports (-moz-appearance: none) { @media print { @page { margin: 0; } html[data-pe] body::before { content: ""; position: fixed; inset: 0; background: ${sheetColour(ctx)}; z-index: -1; } html[data-pe] ${sel.docusaurus.article}:not(${sel.infima.markdown} *) { padding: ${m.top}in ${m.side}in ${m.bottom}in ${m.side}in !important; box-decoration-break: clone; } } }`;
}

/** A style element of the edition in the document's head. */
function addStyle(ctx, text, attributes) {
	ctx.ledger.insert(build(ctx.doc, 'style', attributes, [text]), ctx.doc.head);
}

/** See THE CONTRACT above. */
export function describe(ctx) {
	const boxes = plan(ctx, pageInfo(ctx));
	const text = (content) => (content === PAGE_NUMBER ? NUMBER_TEXT : content || '');
	const sheet = {};
	const first = {};
	for (const name of BOXES) {
		sheet[NAMES[name]] = text(boxes[name]);
		const blank = ctx.options.headTitle === 'on' && name.startsWith('top') && boxes[name] !== PAGE_NUMBER;
		first[NAMES[name]] = blank ? '' : text(boxes[name]);
	}
	return { ...sheet, first };
}

export default {
	id: 'running',
	order: 70,

	apply(ctx) {
		const html = ctx.doc.documentElement;
		// Margin notes need room the browser will paint: Chrome prints nothing left of the page area.
		const notes = Boolean(ctx.text.querySelector(ctx.sel.site.pageMark));
		if (notes) ctx.ledger.attr(html, 'data-pe-notes', '');
		addStyle(ctx, pageRules(ctx, pageInfo(ctx), notes));
		if (ctx.options.tone === 'dark') addStyle(ctx, firefoxSheet(ctx), { 'data-pe-measure-off': '' });
	},

	facts(ctx) {
		return { pinned: ctx.options.pin === 'on', notes: ctx.doc.documentElement.hasAttribute('data-pe-notes') };
	},
};
