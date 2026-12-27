/**
 * forms/details.js: the paper form of a dropdown (<details>). A dropdown that prints closed gets a
 * note after its summary (summary[data-pe-shut], shown by the stylesheet); with the `details`
 * option at "open", the stylesheet opens every dropdown (::details-content), and only a browser
 * without that selector gets the open attribute for the length of the edition. React's own state
 * for the dropdown is never touched. The shape every paper form has is written out in
 * forms/frame.js.
 *
 * WHAT A CLOSED ONE BELONGS TO  A dropdown that prints closed is one line, and it says nothing without the
 *   block before it. So it is tied to that block (data-pe-tied: no sheet begins with it). When that block
 *   is itself a single short line (a placeholder, a label), the line stays whole (data-pe-stub) and is
 *   tied in its turn to the block before it. The block that leads the two is marked too (data-pe-leads):
 *   'whole', or 'parts' when it has blocks enough of its own to be divided between them, so that a long
 *   one need not go over whole with a line or two and leave a third of its sheet empty. A block that
 *   holds a picture leads nothing: the picture cannot break, and would go over for one line. The closed
 *   lines of a site's own components are kept the same way (forms/closed.js calls keepWithLead).
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc.js:598-609   the note and the open attribute
 *   The `details` option decides open or as shown; no dropdown is marked one by one (decision
 *   11). Word key: paperCollapsed.
 *
 * HOW TO CHANGE IT
 *   The note's words: paperCollapsed in the site's words file; its look, the opening and what the marks
 *   do: the stylesheet (_dropdowns-tabs.scss). What counts as a single short line: STUB_MOST, isStub();
 *   when a box may be divided: PARTS_LEAST. All of it is read from the page's tree, never from its
 *   layout: this form is among the first to run, and to ask for a height here is to have the whole page
 *   laid out once more. To change when this form runs among the forms: `order`. A site switches it off
 *   with `forms: { details: false }`.
 */

import { isOurs } from '../page.js';

/** A line of up to this many characters is a short one in any column of the text (the full column holds about 95). */
const STUB_MOST = 60;

/** A box of this many blocks may be divided between them, two on each side; a shorter one has no place for it. */
const PARTS_LEAST = 4;

/** What makes a paragraph more than one line, whatever its length. */
const MORE_THAN_A_LINE = 'br, ul, ol, table, pre';

/** A picture: one piece that no break can divide. */
const PICTURE = 'img, picture, svg, video, canvas, iframe';

/** True when the stylesheet alone can open a dropdown in this browser. */
function stylesheetOpens(ctx) {
	try {
		return Boolean(ctx.win.CSS.supports(ctx.sel.hooks.browser.detailsContent));
	} catch {
		return false;
	}
}

/** True when this dropdown is given the open attribute for the edition. */
function opensByAttribute(details, ctx) {
	return ctx.options.details === 'open' && !details.hasAttribute('open') && !stylesheetOpens(ctx);
}

/** True when this dropdown prints closed: one line, its summary with the note. */
function printsClosed(details, ctx) {
	return ctx.options.details !== 'open' && !details.hasAttribute('open');
}

/** True for a block that is a picture or holds one (what a formula is drawn with is none). */
function holdsPicture(block, ctx) {
	return block.matches(PICTURE) || Array.from(block.querySelectorAll(PICTURE)).some((picture) => !picture.closest(ctx.sel.katex.inline));
}

/** True for a block with words of its own, not only in the elements it holds. */
export function hasOwnWords(block) {
	return Array.from(block.childNodes).some((node) => node.nodeType === 3 && /\S/.test(node.nodeValue));
}

/** True for a block that is one short line: a paragraph, or a box that comes down to a single one. */
function isStub(block, ctx) {
	let line = block;
	while (line.localName !== 'p' && line.children.length === 1 && !hasOwnWords(line)) line = line.firstElementChild;
	if (line.localName !== 'p' && !hasOwnWords(line)) return false;
	const { length } = line.textContent.trim();
	return length > 0 && length <= STUB_MOST && !line.querySelector(`${MORE_THAN_A_LINE}, ${ctx.sel.katex.display}`) && !holdsPicture(line, ctx);
}

/** True for a block that is itself a part which opens and closes: a dropdown, or a closed line of a site's own component. */
function isPart(block, ctx) {
	return block.matches(ctx.sel.docusaurus.details) || block.hasAttribute('data-pe-folded-row');
}

/**
 * Ties a block to the one before it and returns that one, the block that leads it; null where there is none it
 * can be tied to (the first block, a dropdown or another closed line, a picture). A book's page mark between the
 * two has no line of its own, but a sheet can begin with it: it is tied as well. What the engine put in is passed
 * over (the boxes under the title that wait for their words: registry.js).
 */
function tie(block, ctx) {
	const tied = [block];
	let lead = block.previousElementSibling;
	for (; lead && (isOurs(lead) || lead.matches(ctx.sel.site.pageMark)); lead = lead.previousElementSibling) if (!isOurs(lead)) tied.push(lead);
	if (!lead || isPart(lead, ctx) || holdsPicture(lead, ctx)) return null;
	for (const one of tied) ctx.ledger.attr(one, 'data-pe-tied', '');
	return lead;
}

/** Marks the box before a tied block: whether it goes over whole with it or may be divided between its own blocks. */
function markLead(lead, ctx) {
	if (lead.children.length === 0 || lead.matches(`p, ${ctx.sel.html.headings}`)) return;
	const parts = Array.from(lead.children).filter((child) => !child.hasAttribute('data-pe-folded-row') && !child.matches(ctx.sel.katex.display));
	ctx.ledger.attr(lead, 'data-pe-leads', parts.length >= PARTS_LEAST ? 'parts' : 'whole');
}

/** Keeps a line that prints closed with the block it belongs to (see WHAT A CLOSED ONE BELONGS TO). */
export function keepWithLead(line, ctx) {
	const lead = tie(line, ctx);
	if (!lead) return;
	if (lead.matches(ctx.sel.html.headings) || !isStub(lead, ctx)) {
		markLead(lead, ctx);
		return;
	}
	ctx.ledger.attr(lead, 'data-pe-stub', '');
	const above = tie(lead, ctx);
	if (above) markLead(above, ctx);
}

export default {
	id: 'details',
	order: 10,

	find(ctx) {
		return Array.from(ctx.text.querySelectorAll(ctx.sel.docusaurus.details)).filter((details) => !isOurs(details));
	},

	apply(details, ctx) {
		const summary = details.querySelector(ctx.sel.docusaurus.detailsSummary);
		if (summary) ctx.ledger.attr(summary, 'data-pe-shut', ctx.t('paperCollapsed'));
		if (opensByAttribute(details, ctx)) ctx.ledger.attr(details, 'open', '');
		if (printsClosed(details, ctx)) keepWithLead(details, ctx);
	},

	facts(details, ctx) {
		if (ctx.options.details !== 'open') return { what: details.hasAttribute('open') ? 'open on screen' : 'closed, with the note' };
		return { what: stylesheetOpens(ctx) ? 'opened by the stylesheet' : 'opened by the attribute' };
	},
};
