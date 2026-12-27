/**
 * fit/lists.js: a long list of short items is set in columns, as an index is, instead of running
 * down one edge of the sheets. Only a list of plain items: one that holds paragraphs, pictures,
 * tables, listings, other lists or anything to open or tick stays as it is, and so does a list
 * inside another list or a table.
 *
 * And a list with an item of several blocks in it is marked (data-pe-apart), with every list it stands in: on paper
 * its items part by as much as those blocks do (css/print/_lists.scss). The stylesheet found these lists by itself at
 * first, with a :has() that was asked of every item again at every layout: on a deck of 130 sheets, which has no such
 * list, that took a sixth of all the time Chrome gives to selectors. Read once at enter it is too little to measure.
 *
 * ORDER  Before fit/tables.js, as in the prototype.
 *
 * TYPE SIZE AND DENSITY  Items are counted in characters of the running text, whose size and
 *   column width density does not change; the text size option moves them together.
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc-forms.js:697-710   lists in columns; COLS_MIN and COLS at its top
 *
 * HOW TO CHANGE IT
 *   How long a list must be: COLS_MIN; how many columns for how long an item: COLUMNS. What an
 *   item must not hold: NOT_PLAIN. The columns themselves are the stylesheet's ([data-pe-cols]).
 *   Which items count as several blocks: markApart(); how far they part is the stylesheet's.
 *   Every long list is logged, set in columns or not, as the step `fit:lists`. A site switches
 *   this rule off with `forms: { lists: false }`; the items of every list then stand as close as short ones.
 */

import { isOurs } from '../page.js';

/** A list with fewer items than this keeps one column. */
const COLS_MIN = 12;
/** [longest item in characters, columns], narrowest first: the first that holds the longest item wins. */
const COLUMNS = Object.freeze([[14, 4], [22, 3], [36, 2]]);

/** What an item of a list in columns must not hold (the formula block is added from the selectors). */
const NOT_PLAIN = 'ul, ol, p, pre, table, img, details, input';

/** On a list whose items part as blocks do. */
const APART = 'data-pe-apart';

/** How a long list is set: { columns } (1 when it stays as it is), with its longest item or why not. */
function setting(ctx, items) {
	const notPlain = `${NOT_PLAIN}, ${ctx.sel.katex.display}`;
	if (items.some((item) => item.querySelector(notPlain))) return { columns: 1, plain: false };
	const longest = Math.max(...items.map((item) => item.textContent.trim().length));
	const fits = COLUMNS.find(([most]) => longest <= most);
	return { columns: fits ? fits[1] : 1, longest };
}

/**
 * Marks the lists whose items part as blocks do, and returns how many: a list that holds a paragraph with another block
 * of the same item before or after it, and every list that one stands in. (A nested list right after the paragraph does
 * not count: that is an item's line and the points under it.)
 */
export function markApart(ctx) {
	let marked = 0;
	// (What prints nothing is no block beside the paragraph: a place to link to, a style, something hidden. One empty
	// anchor in one item set the whole list, and every list it stood in, 9pt apart for 3.)
	const beside = (el, step) => {
		let at = el[step];
		while (at && (at.matches('style, script, template, [hidden]') || (at.matches('a, span') && !at.childNodes.length))) at = at[step];
		return at;
	};
	for (const p of ctx.text.querySelectorAll('li > p')) {
		const next = beside(p, 'nextElementSibling');
		if (!beside(p, 'previousElementSibling') && (!next || next.matches('ul, ol'))) continue;
		for (let list = p.closest('ul, ol'); list && !list.hasAttribute(APART); list = list.parentElement.closest('ul, ol')) {
			ctx.ledger.attr(list, APART, '');
			marked += 1;
		}
	}
	return marked;
}

export default {
	id: 'lists',
	order: 20,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const lists = [];
		for (const list of ctx.text.querySelectorAll('ul, ol')) {
			if (isOurs(list) || list.hasAttribute('role') || list.parentElement.closest('ul, ol, table, [data-pe-hide]')) continue;
			const items = Array.from(list.children);
			if (items.length < COLS_MIN) continue;
			const set = setting(ctx, items);
			if (set.columns > 1) ctx.ledger.attr(list, 'data-pe-cols', String(set.columns));
			lists.push({ el: ctx.log.el(list), items: items.length, ...set });
		}
		const apart = markApart(ctx);
		ctx.log.step('fit:lists', ctx.win.performance.now() - started, { lists, apart });
	},
};
