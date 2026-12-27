/**
 * forms/closed.js: the paper form of a part that a component of the site keeps closed on the screen and
 * that is no <details>. It prints as a dropdown does (forms/details.js): closed as on screen, with the
 * same sign before its words and the same note after them (the note's words are on the control,
 * data-pe-folded; the stylesheet draws both), or opened with the `details` option at "open". Two kinds:
 *
 *   THE SHARED DropDownIC  A phrase in a sentence, or a line of its own, whose click opens a box right under
 *     it. Its text is in the page, right after the trigger: a panel that is not displayed and is inert. So
 *     "open" needs no word from the component and changes none of its state: the stylesheet displays the
 *     panel. Only `inert` comes off for the length of the edition: what is inert is drawn, but it is not in
 *     the accessibility tree, from which the browser writes a PDF's structure (of 38 opened texts looked for
 *     in the structure of one page's PDF, 11 were found with it on and 27 with it off). A closed one with a
 *     box to itself is a line of its own (data-pe-folded-row): it gets the closed dropdown's rule beside it
 *     and is kept with the block it belongs to. Without this the title stood alone as plain words (583 on
 *     seven pages of exercises, 68 of them on one page inside note boxes), and each read as if the text
 *     under it had been lost.
 *   ANY OTHER CONTROL THAT SAYS SO ITSELF  A site's components have names no list here could keep up with, so a
 *     control is taken at its word: a button in the text that says it is not expanded, or a switch that says it
 *     is off and stands alone. (A question box of a site ends with such a switch, "show" and what it shows: on
 *     paper it was a grey label with a dotted line under it, no answer and no word that there is one.) It also
 *     loses the look of a thing to press (data-pe-folded-bare). What is no part of the text is passed over: see
 *     otherControls().
 *
 * WHAT "OPEN" CAN DO FOR A CONTROL THE EDITION DOES NOT KNOW  It opens the part the control names (aria-controls)
 *   where the page holds that part with words in it: the attributes that hide it come off, and the boxes
 *   between the two that a component folds to no height are let out (data-pe-folded-part). Where the page does
 *   not hold it, a component makes it only when it is pressed, and pressing is the reader's: nothing here
 *   presses a control of the page. The part then stays closed and keeps its note, and the log says so once for
 *   each (`closed-part-left`), so the report tells how many a complete print is without.
 *
 * THE COUNT  These parts are dropdowns to a reader, so they count with them in the options step (the row `details`
 *   is offered where facts.has.details is more than 0): every DropDownIC, and of the other controls the ones
 *   that "open" can open. page.js counts the page's own <details> before the forms run; this form adds to it.
 *
 * WHEN IT RUNS  Before the dropdowns' own form, which asks whether the block above a closed dropdown is a closed line
 *   itself (nothing is held to one).
 *
 * HOW TO CHANGE IT
 *   A mark's name must be this form's alone, for the stylesheet draws a sign and a note on whatever has it: the
 *   measure sets data-pe-closed on a dropdown while it counts, and under that name the count had a sheet more
 *   than the PDF.
 *   The note's words: paperCollapsed in the site's words file. Its look, the sign, the opening: the stylesheet
 *   (_dropdowns-tabs.scss). What a closed line is held to: keepWithLead() of forms/details.js. The component's
 *   names, and what a control looks like: selectors.js > shared, html. Which controls count: otherControls().
 *   All of it is read from the page's tree and its style, never from its layout (forms/details.js says why). A
 *   site switches the form off with `forms: { closed: false }`.
 */

import { paperOnlyRules } from '../diagnostics/detectors.js';
import { readMargins, textArea } from '../measure/constants.js';
import { isOurs } from '../page.js';
import { hasOwnWords, keepWithLead } from './details.js';

/** What a control says of itself: open or closed, on or off. */
const EXPANDED = 'aria-expanded';
const PRESSED = 'aria-pressed';

/** The roles of a control that opens a part of the text. One with another role is a tab, a row of a tree, an item of a menu. */
const PLAIN_ROLES = ['button', 'link'];

/** What hides a part a control names, taken off where it is opened. */
const HIDERS = ['hidden', 'inert', 'aria-hidden'];

/** What a component may hold a control's words in: lineUp(). */
const HOLDERS = 'span, div, p, h1, h2, h3, h4, h5, h6';

/** True for the shared dropdown's trigger. */
const isTrigger = (control, ctx) => control.matches(ctx.sel.shared.dropDownTrigger);

/** The box a dropdown has to itself, a line of its own; null for one that stands in a sentence or beside something else. */
function rowOf(trigger) {
	const box = trigger.parentElement;
	const panel = trigger.nextElementSibling;
	return box.localName === 'div' && !hasOwnWords(box) && Array.from(box.children).every((part) => part === trigger || part === panel) ? box : null;
}

/** Counts one part with the dropdowns of the page, for the options step (there are no counts where the page could not be counted). */
function countIn(ctx) {
	if (ctx.facts.has) ctx.facts.has.details += 1;
}

/** What stands in one of these is a tool of the page and not its text, or has a paper form of its own. */
function notText({ docusaurus, embeds, html, mui, pdfViewer, shared, site }) {
	return [html.controlBox, docusaurus.codeBlock, shared.editor, shared.editorFrame, mui.grid, mui.dataGrid, pdfViewer.viewer, embeds.player, site.feedback].join(', ');
}

/** True for a switch that is one of several side by side: which of them is on is a choice, and hides no text. */
function isOneOfSeveral(control, ctx) {
	const set = control.closest(ctx.sel.html.switchSet) || control.parentElement;
	return set.querySelectorAll(`[${PRESSED}]`).length > 1;
}

/** True where a rule of the site's own takes the control, or a box around it, off paper. */
function offPaper(ctx) {
	const { doc, win, text } = ctx;
	const { w, h } = textArea(ctx.options, readMargins(win, doc.documentElement));
	const hidden = paperOnlyRules(doc, { w, h, unknown: [], matchMedia: (query) => win.matchMedia(query) })
		.filter(({ style, selectorText }) => {
			if (!style || style.getPropertyValue('display') !== 'none') return false;
			try {
				text.matches(selectorText);
				return true;
			} catch {
				// (a selector that only means something inside its own sheet)
				return false;
			}
		})
		.map(({ selectorText }) => selectorText)
		.join(', ');
	return (control) => hidden !== '' && control.closest(hidden) !== null;
}

/**
 * Those of the controls, other than the shared dropdown's, that say a part of the text is closed. Passed over: one
 * without words (a sign alone tells a reader of paper nothing), one that opens something on top of the page (a menu,
 * a dialog), one of a bar of tools or of a set of choices, one in a component that has a paper form of its own, and
 * one the site itself leaves off paper (its rules are asked last, and only on a page that has such a control: the
 * walk over them takes a millisecond).
 */
function otherControls(controls, ctx) {
	const { html } = ctx.sel;
	const elsewhere = notText(ctx.sel);
	const found = controls.filter((control) => {
		if (!control.matches(`${html.closedControl}, ${html.switchOff}`)) return false;
		const role = control.getAttribute('role');
		if ((role && !PLAIN_ROLES.includes(role)) || isTrigger(control, ctx) || control.matches(html.opensOnTop)) return false;
		if (!/\S/.test(control.textContent) || (!control.hasAttribute(EXPANDED) && isOneOfSeveral(control, ctx))) return false;
		return !isOurs(control) && !control.closest(elsewhere);
	});
	if (!found.length) return found;
	const isOff = offPaper(ctx);
	return found.filter((control) => !isOff(control) && ctx.win.getComputedStyle(control).display !== 'none');
}

/** The parts of the text a control names as its own, those the page holds and that have words in them. */
function partsOf(control, ctx) {
	const names = (control.getAttribute('aria-controls') || '').split(/\s+/).filter(Boolean);
	const parts = names.map((name) => ctx.doc.getElementById(name));
	return parts.filter((part) => part && ctx.text.contains(part) && !part.contains(control) && /\S/.test(part.textContent));
}

/** True for a part the screen shows nothing of: not displayed, folded to no height, or out of a reader's reach. */
function isFolded(part, control, ctx) {
	for (let box = part; box && !box.contains(control); box = box.parentElement) {
		if (HIDERS.some((name) => box.hasAttribute(name))) return true;
		const { display, visibility, maxHeight } = ctx.win.getComputedStyle(box);
		if (display === 'none' || visibility === 'hidden' || maxHeight === '0px') return true;
	}
	return false;
}

/** Opens a part: what hides it comes off, on it and on every box around it that the control is not in. */
function openPart(part, control, ctx) {
	for (let box = part; box && !box.contains(control); box = box.parentElement) {
		for (const name of HIDERS) if (box.hasAttribute(name)) ctx.ledger.attr(box, name, null);
		ctx.ledger.attr(box, 'data-pe-folded-part', ctx.win.getComputedStyle(box).display === 'none' ? 'open block' : 'open');
	}
}

/** Marks a closed part's control: the note after its words. */
function close(control, ctx) {
	ctx.ledger.attr(control, 'data-pe-folded', ctx.t('paperCollapsed'));
}

/** Dresses the shared dropdown's trigger. */
function dressTrigger(trigger, ctx) {
	countIn(ctx);
	if (trigger.getAttribute(EXPANDED) !== 'false') return;
	if (ctx.options.details === 'open') {
		const panel = trigger.nextElementSibling;
		if (panel && panel.hasAttribute('inert')) ctx.ledger.attr(panel, 'inert', null);
		return;
	}
	close(trigger, ctx);
	const row = rowOf(trigger);
	if (!row) return;
	ctx.ledger.attr(row, 'data-pe-folded-row', '');
	keepWithLead(row, ctx);
}

/**
 * What a component holds a control's words in (a box, a heading, a span) comes into the control's line
 * (data-pe-folded-in): the control is a piece of its line on paper, and a box in it parted the sign, the words and
 * the note into three lines. Marked one by one, not drawn by a rule for every box under a control: a rule that
 * ends in a tag is tried on every element of that tag (a page of formulas is made of spans), and it would take a
 * formula's own boxes out of their places, and show what the control does not display (the word for its other state).
 */
function lineUp(control, ctx) {
	const own = `${ctx.sel.katex.display}, ${ctx.sel.katex.inline}, svg`;
	for (const holder of control.querySelectorAll(HOLDERS)) {
		if (holder.closest(own) || ctx.win.getComputedStyle(holder).display === 'none') continue;
		ctx.ledger.attr(holder, 'data-pe-folded-in', '');
	}
}

/** Dresses any other control: opened where "open" can open its part, closed with the note where it cannot or is not to. */
function dressControl(control, ctx) {
	const parts = partsOf(control, ctx);
	if (parts.length) countIn(ctx);
	lineUp(control, ctx);
	if (ctx.options.details === 'open') {
		if (parts.length) {
			for (const part of parts) openPart(part, control, ctx);
			ctx.ledger.attr(control, 'data-pe-folded-bare', 'open');
			return;
		}
		ctx.log.issue('closed-part-left', 'info', { el: ctx.log.el(control) });
	}
	close(control, ctx);
	ctx.ledger.attr(control, 'data-pe-folded-bare', hasOwnWords(control.parentElement) ? 'words' : 'line');
	// (closed on the screen is closed on paper: a site may have a rule that opens the part in print)
	for (const part of parts) if (isFolded(part, control, ctx)) ctx.ledger.attr(part, 'data-pe-folded-part', 'shut');
}

export default {
	id: 'closed',
	order: 5,

	find(ctx) {
		// (one walk for both kinds, by the attributes that few elements have: the heaviest pages hold 160 000 elements)
		const controls = Array.from(ctx.text.querySelectorAll(`[${EXPANDED}], [${PRESSED}="false"]`));
		return [...controls.filter((control) => isTrigger(control, ctx) && !isOurs(control)), ...otherControls(controls, ctx)];
	},

	apply(control, ctx) {
		if (isTrigger(control, ctx)) dressTrigger(control, ctx);
		else dressControl(control, ctx);
	},

	facts(control, ctx) {
		// Of the shared dropdown the log has how many there are, and not each: what it says of one stands under that one's
		// name, a name counts the elements from the head of its section, and on a page of maths with half a hundred of them
		// the names took a twentieth of every option click.
		if (isTrigger(control, ctx)) return null;
		if (!control.hasAttribute('data-pe-folded')) return { what: 'its part opened' };
		return { what: ctx.options.details === 'open' ? 'left closed: its text is not in the page' : 'closed, with the note' };
	},
};
