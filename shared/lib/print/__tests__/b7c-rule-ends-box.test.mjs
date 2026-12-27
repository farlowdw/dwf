/**
 * b7c-rule-ends-box.test.mjs: an author's rule (<hr>) as the last thing in a box: a tab's panel, a quotation, a note, a
 * dropdown. The rule's whole room is one space above it (print/_type.scss, "The room of a rule at a sheet's head"), and
 * that is right between two blocks. At the end of a box there is no second block: the half of the room that stands for
 * the space under the rule used to go with the box's own rule for its last child (margin-bottom 0), and now it cannot.
 *
 * SEEN: dwf /docs/references/pg-exercises with everything printed open (details open, all tabs): 78 panels end with a
 * rule, each is 12pt longer than before, 162 sheets became 164 and sheets 33 and 34 stay a quarter empty, where nothing
 * was. In a dropdown, whose box ends without a padding, the space runs out through the box's foot and takes the line
 * along: it is drawn 14pt under the end of the dropdown's bar.
 *
 * CURED: a rule that is a last child keeps the form it has on the screen's side of the stylesheet (a box of its own
 *   with the gap over and under it), so its box closes it as it closes any last child: 162 sheets again, none left empty.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { points, said, spaceOf } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/** The boxes a rule can end, each as the pages write it: [what, the box around the given blocks]. */
const BOXES = [
	['a quotation', (doc, ...inside) => h(doc, 'blockquote', {}, ...inside)],
	['a panel', (doc, ...inside) => h(doc, 'div', { class: 'theme-tabs-container tabs-container' }, h(doc, 'div', { class: 'margin-top--md' }, h(doc, 'div', { role: 'tabpanel' }, ...inside)))],
	['a note', (doc, ...inside) => h(doc, 'div', { class: 'theme-admonition' }, h(doc, 'div', { class: 'admonitionContent_x' }, ...inside))],
	['a dropdown', (doc, ...inside) => h(doc, 'details', { open: '' }, h(doc, 'summary', {}, 'More'), h(doc, 'div', {}, h(doc, 'div', { class: 'collapsibleContent_x' }, ...inside)))],
];

/** The rule at the end of such a box, on a page with the edition on. */
function ending(box) {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const rule = h(doc, 'hr');
	text.appendChild(box(doc, h(doc, 'p', {}, 'Some words of the text.'), rule));
	text.appendChild(h(doc, 'p', {}, 'What follows the box.'));
	return rule;
}

/** What a rule's own box takes in height, in pt. */
const boxOf = (rule, how) => ['top', 'bottom'].reduce((sum, side) => sum + points(said(rule, `border-${side}-width`, how)) + points(said(rule, `padding-${side}`, how)), 0);

test('a rule that ends a box takes its space once: what stands under it is the box\'s own', () => {
	for (const [what, box] of BOXES) {
		for (const [how, gap] of [[{}, 12], [{ density: 'compact' }, 8]]) {
			const rule = ending(box);
			assert.equal(spaceOf(rule, 'bottom', how), 0, `${what}: nothing under it`);
			// (the space over it and its own clear edges, 2pt each; the line is one more px)
			assert.ok(spaceOf(rule, 'top', how) + boxOf(rule, how) <= gap + 4, `${what}: ${spaceOf(rule, 'top', how)}pt for a rule with a gap of ${gap}`);
		}
	}
});

test('a rule that ends a box stays in it: a block of no size would let its space run out through the box\'s foot', () => {
	for (const [what, box] of BOXES) assert.notEqual(said(ending(box), 'height'), '0', what);
});
