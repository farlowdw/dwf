/**
 * forms/fixed.js: the paper form of a box an author fixed or stuck to the screen. A box fixed to
 * the window would print on every sheet: it is screen furniture (a badge, a floating button), so
 * the edition leaves it out (data-pe-hide="fixed"), lists it in ctx.facts.fixedLeftOut and logs
 * `fixed-box-left-out` (decision 17). A box that sticks on scrolling is set where it was written
 * (data-pe-unfix). A fixed box has no offset parent, whether its own style or a class fixed it,
 * or has <body> for one where <body> is transformed (there a fixed box is placed against <body>;
 * the page stands so while it is at paper's scale on a denser screen, measure/scale.js); a
 * sticky one is found by its own style (one made sticky by a class prints in place anyway).
 * A box that scrolls sideways is fitted by fit/tables.js.
 * Not looked into: a formula, a line of a listing, a drawing (INSIDE). Those are the page's own
 * making, thousands of boxes on a long chapter (150 000 of its 160 000 on the longest), and none
 * of them is an author's to fix or stick; the formula, the line and the drawing themselves are
 * looked at like any box. The measure's own walk leaves the same out (paginate.js > unclipWalk).
 *
 * ORDER  Last of the forms, as in the prototype, which looked for these boxes once every other
 *   form had done its work: a box another form hides or shows is found as it will print.
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc.js:510-518    guardBoxes, its first half
 *   print-poc.js:2249       facts().fixedLeftOut (here each box by its stable name)
 *
 * HOW TO CHANGE IT
 *   What counts as fixed or stuck: find(). What is not looked into: INSIDE. What is done with
 *   each: apply(). A site switches this form off with `forms: { fixed: false }`; nothing here
 *   needs to know.
 */

import { isOurs } from '../page.js';

const SVG = 'http://www.w3.org/2000/svg';

/** The boxes whose insides are not looked into (see the header): a selector for the HTML ones; a drawing is told by its namespace. */
const INSIDE = (sel) => `${sel.katex.inline}, ${sel.prism.line}, ${sel.katex.display}`;

/**
 * Every element under `root` in document order, without the insides of the boxes `closed(element)` says
 * yes to: those boxes themselves are given.
 */
function* outside(root, closed) {
	let node = root.firstElementChild;
	while (node) {
		yield node;
		let next = closed(node) ? null : node.firstElementChild;
		for (let at = node; !next && at && at !== root; at = at.parentElement) next = at.nextElementSibling;
		node = next;
	}
}

export default {
	id: 'fixed',
	// Keep it the highest order of the forms: it runs after every other.
	order: 1000,

	find(ctx) {
		const boxes = [];
		const inside = INSIDE(ctx.sel);
		const { body } = ctx.doc;
		for (const element of outside(ctx.text, (node) => node.namespaceURI === SVG || node.matches(inside))) {
			if (isOurs(element)) continue;
			// (a box of the text has the text's own box, or one inside it, for its offset parent: see the header)
			const parent = element.offsetParent;
			if (parent !== null && parent !== body && !element.style.getPropertyValue('position')) continue;
			const position = ctx.win.getComputedStyle(element).position;
			if (position === 'fixed' || position === 'sticky') boxes.push(element);
		}
		return boxes;
	},

	apply(element, ctx) {
		const position = ctx.win.getComputedStyle(element).position;
		if (position === 'sticky') ctx.ledger.attr(element, 'data-pe-unfix', position);
		if (position !== 'fixed') return;
		ctx.ledger.attr(element, 'data-pe-hide', 'fixed');
		const name = ctx.log.el(element);
		ctx.facts.fixedLeftOut.push(name);
		ctx.log.issue('fixed-box-left-out', 'info', { el: name });
	},

	facts(element) {
		return { what: element.getAttribute('data-pe-hide') === 'fixed' ? 'left-out' : 'unfixed' };
	},
};
