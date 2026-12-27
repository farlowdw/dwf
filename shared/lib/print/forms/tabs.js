/**
 * forms/tabs.js: the paper form of a set of tabs. Over every panel that prints stands the set's strip
 * (div.pe-tabs-strip): all of its tabs by name, in the page's order, the one whose panel follows marked
 * (span.pe-tab-on). So a reader of the paper sees which tab it is, and which there are besides. Where not all of them
 * print, a note at the strip's end says how many do (span.pe-tabs-note). A panel carries its tab's name too
 * (data-pe-label). A set that makes a panel only when its tab is opened holds the open one alone: with "all" a
 * note under the set names the tabs paper cannot show (p.pe-tabs-more) and where to open them. The
 * panels the reader left out (options.tabsOff) are marked data-pe-skip. Where that leaves no panel to print, though not
 * every tab of the set was left out, there is no strip, and the note under the set names all of its tabs. The shape every
 * paper form has is written out in forms/frame.js.
 *
 * WHICH PANELS PRINT
 *   is settled here as the edition goes on, and each panel says it (data-pe-panel: `prints` or `out`); the stylesheet
 *   goes by that, not by the page's `hidden`. The page may move `hidden` while the edition is on: a set whose tabs go with
 *   those of other sets (groupId) follows a tab that is opened in another window of the site. The panel it moves to has no
 *   strip, and is not the one the sheets were counted with. What the page changed shows once an option changes or the
 *   edition is left. (Not held: a set that makes a panel only when its tab is opened. There the page takes the panel
 *   itself away, with all that the edition put in it, and makes another.)
 *
 * WHOSE A PANEL IS
 *   The page says of one pair only that they belong together: the tab that is selected and the panel that is not hidden.
 *   The others are matched by their position. Where the one pair does not stand in the same position, the set names its
 *   tabs in another order than its panels stand (`<Tabs values>`): the open panel has the open tab then, of two panels the
 *   other has the other, and of more nothing in the page says which is whose. Their strips mark no name, rather than
 *   perhaps a wrong one, and such a panel prints even where the reader left a tab out. (partsOf)
 *
 * THE STRIP
 *   It is the first thing IN its panel, not a row over it: the rule that runs down the panels runs beside it, a panel
 *   is judged by its height with it (measure/boxes.js), and one that goes on overleaf has no second strip.
 *   It is never the last thing on a sheet. It is the label of its panel, and stays with two lines of what follows it as
 *   every label of a box does (measure/siteBoxes.js > LABEL). A heading right over it looks past it for the first ink of
 *   the panel (measure/breaks.js > TAB_NAMES), and a paragraph right under it counts as held from above
 *   (measure/keeps.js > HELD_OVER). Firefox, which knows no such keep, has rules of its own (css/print/_firefox.scss).
 *   A name is a copy of what the tab holds (code, a formula, an icon), with nothing in it a reader could press or go
 *   to, no id, and none of the roles of a tab: the set's own row of tabs is only not displayed. An icon that draws with a
 *   part of its own (a gradient, a shape it is cut to) finds that part by its id: in the row that is not displayed the
 *   browser finds nothing, so such a part gets a new id in each strip (giveIds). A name with nothing to read or to see
 *   has room for its mark all the same (pe-tab-bare).
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc.js:611-634   the labels, places and the note
 *   print-poc.js:636-645   the panels the reader left out
 *   Word keys: paperTabsPrinted, paperTabsMissing.
 *   Changed from the prototype: it printed the name of the panel's own tab and its place ("tab 2 of 4"), and nothing
 *   said what the others were.
 *
 * HOW TO CHANGE IT
 *   The words: paperTabsPrinted and paperTabsMissing in the site's words file; the look: the
 *   stylesheet (_dropdowns-tabs.scss). What of a tab goes into its name: nameOf(). How tabs and panels are found:
 *   tabsOwnTabs and tabsOwnPanels in selectors.js. To change when this form runs among the forms: `order`. A site
 *   switches it off with `forms: { tabs: false }`.
 */

import { headingCopy, NO_WORD } from '../furniture/title.js';
import { isOurs } from '../page.js';
import { anchorUrl, make, printUrl } from './frame.js';

/** The strip's own class, the class of a name in it, and the ones the marked name and a name with nothing in it have besides. */
export const STRIP = 'pe-tabs-strip';
const NAME = 'pe-tab';
const MARKED = 'pe-tab-on';
const BARE = 'pe-tab-bare';

/** What a panel is on paper: `prints` or `out` (see WHICH PANELS PRINT). */
const PANEL = 'data-pe-panel';

/** On a name that is words alone, in a set near the end of a line (NEAR_LINE): its words, by which it keeps the width it has marked. */
const WORDS = 'data-pe-name';

/** What a name may not hold on paper: what is filled in, played or run. */
const NO_NAME = 'input, select, textarea, iframe, object, embed, audio, video, dialog, script, style, template';

/** What is pressed, and gives its words. */
const PRESSED = 'button, summary, label';

/** What makes an element something to press, to go to or to announce; how it looks and what it says of itself stays. */
const WORKED = /^(on.*|tabindex|contenteditable|accesskey|autofocus|draggable|for|popover.*|aria-(?!hidden$|label$).*)$/;

/** The roles a copy keeps: a picture is one on paper too. */
const KEPT_ROLE = /^(img|math|presentation|none)$/;

/** What is seen in a name without a letter. */
const PICTURE = 'img, svg, canvas, picture, math';

/** How a drawing asks for a part by its id: `url(#…)` in any attribute, and a whole address (`href`). */
const ASKED = /url\(\s*(["']?)#([^"')]+)\1\s*\)/g;
const ASKED_WHOLE = /^#(.+)$/;
const ADDRESS = /^(xlink:)?href$/;

/** On a part of a copied icon that the icon asks for: the id it had. */
const WAS = 'data-pe-was';

/**
 * A set whose names take more than one line in any case, told by their letters: some 125 stand on a line, a gap between
 * two names being as wide as GAP_LETTERS. There the names leave the note its place at the end of their first line; in
 * every other set the note has a line of its own where it does not fit beside them. (Whatever the guess, both forms are
 * whole: it only chooses the better one. Where the longest name has no room beside the note, the note has its own line in
 * a long set too: the stylesheet sees to that, as only the browser knows the column.)
 */
const LONG_SET = 125;
const GAP_LETTERS = 3;

/**
 * A set of more letters than this may need a second line somewhere (in a larger type, in a box in a box). The marked name's
 * letters are wider, so with every tab printed a name could stand on the first line in one strip of the set and on the second
 * in the next. There every name keeps the width it has when it is marked. Not in the shorter sets, as nearly all on the sites
 * are: from strip to strip a name stands a few pixels further to the side there (3.6 at the most on the sites' pages), which
 * nobody sees, and the width kept for each of their names took a twelfth of the time of a count on the page with the most strips.
 */
const NEAR_LINE = 90;

/**
 * The tabs and the panels of one set, and for each panel the place of its tab among the tabs: null where the page does
 * not say which it is (see WHOSE A PANEL IS), a place past the last tab where there is none for it.
 */
function partsOf(set, ctx) {
	const { docusaurus, hooks } = ctx.sel;
	const tabs = Array.from(set.querySelectorAll(docusaurus.tabsOwnTabs));
	const panels = Array.from(set.querySelectorAll(docusaurus.tabsOwnPanels));
	const open = tabs.findIndex((tab) => tab.getAttribute(hooks.docusaurus.tabSelectedAttribute) === 'true');
	const shown = panels.findIndex((panel) => !panel.hasAttribute('hidden'));
	const byPlace = open < 0 || shown < 0 || open === shown;
	const other = tabs.length === 2 ? 1 - open : null;
	const owners = panels.map((_, at) => (byPlace ? at : at === shown ? open : other));
	return { tabs, panels, owners, lazy: panels.length < tabs.length };
}

/** Names in a sentence, each in bold, joined the way the site's language lists things. */
function listOf(ctx, names) {
	const bold = (name) => make(ctx.doc, 'b', null, [name]);
	if (typeof Intl.ListFormat !== 'function') return names.flatMap((name, index) => (index ? [', ', bold(name)] : [bold(name)]));
	const parts = new Intl.ListFormat(ctx.site.lang || 'en', { style: 'long', type: 'unit' }).formatToParts(names);
	return parts.map((part) => (part.type === 'element' ? bold(part.value) : part.value));
}

/** The note under a set whose other panels the page has not made, or of which none prints: which tabs, and where to open them. */
function missingNote(set, ctx, missing) {
	const url = make(ctx.doc, 'i', null, [printUrl(ctx.doc, anchorUrl(ctx, set))]);
	return make(ctx.doc, 'p', 'pe-tabs-more', ctx.t.parts('paperTabsMissing', { labels: listOf(ctx, missing), url }));
}

/** The ids by which the drawings in an element ask for parts, as a Set. */
function askedIn(element) {
	const asked = new Set();
	for (const part of element.querySelectorAll('svg, svg *')) {
		for (const { name, value } of Array.from(part.attributes)) {
			for (const [, , id] of value.matchAll(ASKED)) asked.add(id);
			if (ADDRESS.test(name) && ASKED_WHOLE.test(value)) asked.add(ASKED_WHOLE.exec(value)[1]);
		}
	}
	return asked;
}

/** A tab with the parts its icons ask for marked by the id they have (a copy, which loses its ids: headingCopy); itself where there are none. */
function withPartsMarked(tab) {
	if (!tab.querySelector('svg [id]')) return tab;
	const copy = tab.cloneNode(true);
	const asked = askedIn(copy);
	for (const part of copy.querySelectorAll('svg [id]')) if (asked.has(part.id)) part.setAttribute(WAS, part.id);
	return copy;
}

/** Gives the parts a strip's icons ask for an id of this strip alone (`place` says which it is), and has the icons ask by it. */
function giveIds(strip, place) {
	Array.from(strip.querySelectorAll(`.${NAME}`)).forEach((name, at) => {
		const given = new Map();
		for (const part of Array.from(name.querySelectorAll(`[${WAS}]`))) {
			const was = part.getAttribute(WAS);
			part.removeAttribute(WAS);
			given.set(was, `pe-tab-${place}-${at}-${was}`);
			part.setAttribute('id', given.get(was));
		}
		if (given.size === 0) return;
		for (const part of Array.from(name.querySelectorAll('svg, svg *'))) {
			for (const { name: attribute, value } of Array.from(part.attributes)) {
				const whole = ADDRESS.test(attribute) && ASKED_WHOLE.exec(value);
				if (whole && given.has(whole[1])) part.setAttribute(attribute, `#${given.get(whole[1])}`);
				const next = value.replace(ASKED, (all, quote, id) => (given.has(id) ? `url(#${given.get(id)})` : all));
				if (next !== value) part.setAttribute(attribute, next);
			}
		}
	});
}

/** A tab's name on paper: what it holds, words as they are and markup as it looks (see THE STRIP). */
function nameOf(ctx, tab) {
	const name = make(ctx.doc, 'span', NAME, tab.children.length === 0 ? [tab.textContent.trim()] : headingCopy(ctx, withPartsMarked(tab)));
	if (name.children.length > 0) {
		for (const node of Array.from(name.querySelectorAll(NO_NAME))) node.parentNode.removeChild(node);
		for (const node of Array.from(name.querySelectorAll(PRESSED))) {
			for (const child of Array.from(node.childNodes)) node.parentNode.insertBefore(child, node);
			node.parentNode.removeChild(node);
		}
		for (const node of Array.from(name.querySelectorAll('*'))) {
			for (const { name: attribute, value } of Array.from(node.attributes)) {
				if (WORKED.test(attribute) || (attribute === 'role' && !KEPT_ROLE.test(value))) node.removeAttribute(attribute);
			}
			// (a picture that waits to be scrolled to would not be there when the page prints)
			if (node.localName === 'img') node.setAttribute('loading', 'eager');
		}
	}
	if (name.textContent.replace(NO_WORD, '') === '' && !name.querySelector(PICTURE)) {
		// (a letter that shows nothing gives the name the height of a line, or its mark would leave the strip's line)
		name.classList.add(BARE);
		name.appendChild(ctx.doc.createTextNode('\u200b'));
	}
	return name;
}

/** The strip of a set (no name marked yet): its tabs by name, and how many of them print where that is not all of them. */
function stripOf(ctx, tabs, printed) {
	const { doc } = ctx;
	const names = tabs.map((tab) => nameOf(ctx, tab));
	const letters = tabs.reduce((sum, tab) => sum + tab.textContent.trim().length + GAP_LETTERS, -GAP_LETTERS);
	if (letters > NEAR_LINE) for (const name of names) if (name.children.length === 0) name.setAttribute(WORDS, name.textContent);
	const note = printed < tabs.length ? make(doc, 'span', 'pe-tabs-note', ctx.t.parts('paperTabsPrinted', { n: printed, total: tabs.length })) : null;
	// (the spaces between the names take no room: they are for whatever reads the strip's text)
	const row = make(doc, 'div', 'pe-tabs-names', names.flatMap((name, at) => [at ? ' ' : null, name]));
	return make(doc, 'div', letters > LONG_SET ? `${STRIP} pe-tabs-long` : STRIP, [row, note && ' ', note]);
}

export default {
	id: 'tabs',
	order: 20,

	find(ctx) {
		return Array.from(ctx.text.querySelectorAll(ctx.sel.docusaurus.tabs)).filter((set) => !isOurs(set));
	},

	apply(set, ctx) {
		const { ledger, options } = ctx;
		const { tabs, panels, owners, lazy } = partsOf(set, ctx);
		const all = options.tabs === 'all';
		const off = (all && options.tabsOff) || [];
		const labels = tabs.map((tab) => tab.textContent.trim());
		const printed = [];
		panels.forEach((panel, at) => {
			const label = owners[at] === null ? null : labels[owners[at]];
			if (label === undefined) return;
			const skipped = off.includes(label);
			const prints = !skipped && (all || !panel.hasAttribute('hidden'));
			if (label !== null) ledger.attr(panel, 'data-pe-label', label);
			ledger.attr(panel, PANEL, prints ? 'prints' : 'out');
			if (skipped) ledger.attr(panel, 'data-pe-skip', '');
			if (prints) printed.push(at);
		});
		const strip = printed.length > 0 ? stripOf(ctx, tabs, printed.length) : null;
		// (which set of the page this is, from 1: asked only where an icon in a name draws with parts it finds by their ids)
		const drawn = strip && strip.querySelector(`[${WAS}]`) ? Array.from(ctx.text.querySelectorAll(ctx.sel.docusaurus.tabs)).indexOf(set) + 1 : 0;
		printed.forEach((at, nth) => {
			// (each panel has a strip of its own; the last one takes the one they were copied from)
			const own = nth < printed.length - 1 ? strip.cloneNode(true) : strip;
			if (owners[at] !== null) own.firstElementChild.children[owners[at]].classList.add(MARKED);
			if (drawn) giveIds(own, `${drawn}-${at}`);
			ledger.insert(own, panels[at], panels[at].firstChild);
		});
		if (panels.length === 0) return;
		if (printed.length === 0 && labels.every((label) => off.includes(label))) {
			if (panels.every((panel) => panel.hasAttribute('data-pe-skip'))) ledger.attr(set, 'data-pe-skip', '');
			return;
		}
		const missing = printed.length === 0 ? labels : labels.filter((_, at) => all && lazy && !owners.includes(at));
		if (missing.length > 0) ledger.insert(missingNote(set, ctx, missing), panels[panels.length - 1].parentNode, null);
	},

	facts(set, ctx) {
		const { tabs, panels, lazy } = partsOf(set, ctx);
		const skipped = panels.filter((panel) => panel.hasAttribute('data-pe-skip')).length;
		return { what: lazy ? 'one panel made' : 'every panel', tabs: tabs.length, panels: panels.length, skipped };
	},
};
