/**
 * furniture/colophon.js: the edition's own furniture: the closing lines at the end of the
 * edition: the site's mark, the page's title and the site's name, where and when it was printed
 * and that the page online may have changed since, and the site's copyright.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:966-980     .pe-colophon; a trailing break or rule is left out
 *   Options: date. Word keys: paperColophon, paperColophonNoDate.
 *
 * THE DATE
 *   The print date stands in .pe-date (the stylesheet hides that class when the reader leaves
 *   the date out). With the date left out, the closing sentence is the site's sentence without
 *   one (paperColophonNoDate), so no half of a sentence is left on paper.
 *
 * WHERE THE LINES BREAK
 *   The words after the date (after the address, with the date left out) are a piece of their own
 *   (.pe-colophon-rest), which the stylesheet moves to the next line whole when it does not fit
 *   beside the date: of 248 pages the sentence took two lines on 156, and on 102 of those the
 *   second held two or three words. It is two lines as before, broken where the sentence is. The
 *   block itself is one piece on paper (the stylesheet: its picture and its lines stand on one
 *   line), so that a sheet's foot never cuts it.
 *
 * WHAT CLOSES THE TEXT
 *   A document that ends the text (a paper form's .pe-doc) is marked data-pe-last, so it leaves
 *   room under its last page and the colophon is never alone on a sheet. Looking for it, what
 *   closes the text on screen without being text is passed over: a rule or a break (left out on
 *   paper: data-pe-off), whatever is hidden or left out, an empty block. The end matter made
 *   before the colophon (references, links) is passed over too.
 *   The block the colophon stands under is marked data-pe-closes: its own space below gives way
 *   to the colophon's (the stylesheet). Of two margins that meet the larger one counts, so where
 *   the settle takes points above the colophon to save the last sheet (measure/breaks.js,
 *   tightenEnd), a card's 24px under it gave 3px of the 15 and the colophon stood alone on a
 *   sheet, by test.
 *
 * HOW TO CHANGE IT
 *   What the lines hold: apply(). Where the sentence may break: restWhole(). What counts as
 *   closing the text: closesNothing(). To change when this piece runs among the furniture:
 *   `order` (last of the end matter). A site switches it off with `forms: { colophon: false }`.
 */

import { logoPrinted } from '../qr/mark.js';
import { address, build, DATE_CLASS, pageInfo } from './title.js';

/** The sign between the page's title and the site's name. It is not a word (words.js). */
const TITLE_SIGN = ' · ';

/** A rule or a break: left out on paper when it closes the text. */
const RULE = /^(BR|HR)$/;

/** The end matter made before the colophon, which it is put after. */
const END_CLASS = 'pe-end';

/** What follows the closing sentence's last slot: its marks and the space after them, then the words. */
const AFTER_SLOT = /^([^\p{L}\p{N}]*\s)(\S[\s\S]*)$/u;

/**
 * The closing sentence's pieces with the words after its last slot made one piece (see WHERE THE LINES
 * BREAK). A sentence that ends in its slot, or in a mark alone, stays as it is.
 */
function restWhole(doc, pieces) {
	const last = pieces[pieces.length - 1];
	const match = pieces.length > 1 && typeof last === 'string' ? AFTER_SLOT.exec(last) : null;
	return match ? [...pieces.slice(0, -1), match[1], build(doc, 'span', { class: 'pe-colophon-rest' }, [match[2]])] : pieces;
}

/** True for a block that closes the text on screen without being text (see WHAT CLOSES THE TEXT). */
function closesNothing(ctx, block) {
	return RULE.test(block.tagName) || block.hasAttribute('data-pe-hide') || block.hasAttribute('data-pe-skip')
		|| ctx.win.getComputedStyle(block).display === 'none' || (!block.textContent.trim() && !block.querySelector('img, svg, canvas'));
}

/** Marks a document that ends the text, and the block the colophon stands under; rules and breaks after the text are left out. */
function markLastBlock(ctx) {
	const { children } = ctx.text;
	let block = children[children.length - 1];
	const under = block && block.classList.contains(END_CLASS) ? block : null;
	while (block && block.classList.contains(END_CLASS)) block = block.previousElementSibling;
	while (block && closesNothing(ctx, block)) {
		if (RULE.test(block.tagName)) ctx.ledger.attr(block, 'data-pe-off', '');
		block = block.previousElementSibling;
	}
	if (block && block.classList.contains('pe-doc')) ctx.ledger.attr(block, 'data-pe-last', '');
	if (under || block) ctx.ledger.attr(under || block, 'data-pe-closes', '');
}

export default {
	id: 'colophon',
	order: 60,

	apply(ctx) {
		const { doc, t } = ctx;
		const info = pageInfo(ctx);
		const url = build(doc, 'i', null, [address(doc, info.url)]);
		const sentence = ctx.options.date === 'off'
			? t.parts('paperColophonNoDate', { url })
			: t.parts('paperColophon', { url, date: build(doc, 'span', { class: DATE_CLASS }, [info.date]) });
		const lines = build(doc, 'div', null, [
			build(doc, 'b', null, [info.title]),
			`${TITLE_SIGN}${info.site}`,
			doc.createElement('br'),
			...restWhole(doc, sentence),
			...(info.copyright ? [doc.createElement('br'), info.copyright] : []),
		]);
		markLastBlock(ctx);
		ctx.ledger.insert(build(doc, 'div', { class: 'pe-colophon' }, [info.logo ? build(doc, 'img', { src: logoPrinted(ctx, info.logo), alt: '' }) : null, lines]), ctx.text);
	},

	facts(ctx) {
		return { last: Boolean(ctx.text.querySelector(':scope > [data-pe-last]')) };
	},
};
