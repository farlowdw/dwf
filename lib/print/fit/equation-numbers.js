/**
 * fit/equation-numbers.js: the numbers of numbered formulas, counted by the engine.
 *
 * KaTeX numbers its formulas with a counter of the stylesheet: the page sets it to nought on <body>, and
 * every number adds one and writes it (katex.css: .eqn-num::before). The edition fits type to the column
 * with container queries, and what is a query container keeps the counters of all it holds to itself: a
 * number inside one finds no counter, starts its own, and reads (1). A wide formula is a container, so is
 * a listing, and so is whatever a fitted table stands in, which for a table written straight into the page
 * is the whole text. On such a page every numbered formula read (1), both lines of one formula too (seen
 * on a page of the reference pages: seven formulas, seven times "(1)"; the screen counts to seven).
 *
 * So the numbers are counted here: each one that prints gets its place in the page's order (data-pe-eqn),
 * and the stylesheet writes that and counts no more (css/print/_maths.scss). A number that does not print
 * (in a tab that is not chosen, in a dropdown left closed) takes no place, as on the screen. A formula with
 * a tag of its own (\tag) has no such number and is not touched.
 *
 * ORDER  After fit/maths.js. Nothing here depends on its marks; it is one of the rules for formulas.
 *
 * HOW TO CHANGE IT
 *   What a number is: sel.katex.number, inside the drawn copy (sel.katex.html). Logged as the step
 *   `fit:equations`. A site switches this rule off with `forms: { equations: false }`:
 *   the numbers are then the browser's again.
 */

import { isOurs } from '../page.js';

/** The mark a number carries: its place among the numbers that print. */
const PLACE = 'data-pe-eqn';

/** Whether an element is on the sheets: not in a tab that is not chosen, nor in a dropdown left closed. */
function isShown(element) {
	return typeof element.checkVisibility !== 'function' || element.checkVisibility();
}

export default {
	id: 'equations',
	order: 52,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const { katex } = ctx.sel;
		let place = 0;
		for (const number of ctx.text.querySelectorAll(`${katex.html} ${katex.number}`)) {
			if (isOurs(number) || !isShown(number)) continue;
			place += 1;
			ctx.ledger.attr(number, PLACE, String(place));
		}
		ctx.log.step('fit:equations', ctx.win.performance.now() - started, { numbers: place });
	},
};
