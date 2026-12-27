/**
 * forms/page-marks.js: the paper form of a book's page mark (a site's own component, selectors.js:
 * site.pageMark): "p. 31" where a page of the book begins. On paper it is a note in the sheet's margin,
 * beside the text it marks. A mark inside a line of text stands beside that line and needs nothing. One that
 * stands between two blocks has no line of its own: it hung at the end of the block before it, so that 11 of
 * 257 on eleven pages stood on the sheet before their text, and 69 above it by a heading's top margin. Such a
 * mark gives its words to the first line of the next block (data-pe-margin), and the stylesheet draws them
 * beside that line, wherever a break takes it. The mark itself stays in the page's tree and has no box on
 * paper (data-pe-moved; the stylesheet says why: as a box of no height it could open a sheet of its own).
 * The shape every paper form has is written out in forms/frame.js.
 *
 * The words are drawn from an attribute, not put into the text: nothing that reads a heading (its number, the
 * contents, the PDF's own outline) or looks at what a paragraph holds finds a page number in it.
 *
 * HOW TO CHANGE IT
 *   The look and the place in the margin: the stylesheet (_dropdowns-tabs.scss, "a page mark between two
 *   blocks"; one in a line of text: _page.scss). What has no line of text to stand beside: NO_LINE; there the
 *   mark stays as it is. All of it is read from the page's tree, never from its layout. A site switches the
 *   form off with `forms: { pagemarks: false }`.
 */

import { isOurs } from '../page.js';
import { hasOwnWords } from './details.js';

/** What has no line of running text to begin with, or draws something of its own before that line (a dropdown's arrow). */
const NO_LINE = 'pre, table, details, figure, img, picture, svg, video, audio, canvas, iframe, hr';

/** What does not print, and so is not the text a mark stands before. */
const NOT_PRINTED = '[hidden], [data-pe-hide], script, style, template';

/** This element, or the first after it in the same box, that prints; null where there is none. */
function printed(element) {
	let at = element;
	while (at && (isOurs(at) || at.matches(NOT_PRINTED))) at = at.nextElementSibling;
	return at;
}

/**
 * The block whose first line the mark stands before: the next one, or the first in it that is a line of text;
 * null where there is none (the end of a box, a picture, a listing, another mark: that one has the line).
 */
function lineAfter(mark, ctx) {
	const { sel } = ctx;
	let block = printed(mark.nextElementSibling);
	while (block && !block.matches(`${NO_LINE}, ${sel.site.pageMark}`)) {
		if (block.matches(`p, ${sel.html.headings}, ${sel.katex.display}`) || hasOwnWords(block)) return block;
		block = printed(block.firstElementChild);
	}
	return null;
}

export default {
	id: 'pagemarks',
	order: 36,

	find(ctx) {
		// (Asked once for each box that holds marks: the text itself holds most of them, among some thousand nodes.)
		const holdsBlocks = new Map();
		return Array.from(ctx.text.querySelectorAll(ctx.sel.site.pageMark)).filter((mark) => {
			const box = mark.parentElement;
			if (!holdsBlocks.has(box)) holdsBlocks.set(box, !box.matches(`p, ${ctx.sel.html.headings}`) && !hasOwnWords(box));
			return holdsBlocks.get(box);
		});
	},

	apply(mark, ctx) {
		const line = lineAfter(mark, ctx);
		const label = mark.querySelector(ctx.sel.site.pageMarkLabel);
		const words = label ? label.textContent.trim() : '';
		if (!line || !words) return;
		ctx.ledger.attr(line, 'data-pe-margin', words);
		ctx.ledger.attr(mark, 'data-pe-moved', '');
	},

	facts(mark) {
		return mark.hasAttribute('data-pe-moved') ? null : { what: 'left where it stands' };
	},
};
