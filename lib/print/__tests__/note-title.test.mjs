/**
 * note-title.test.mjs: the title bar of a note box (an admonition) on paper. A title of two lines goes on under its own
 * first letter: the icon hangs in a space at the title's side that is as wide as the icon and the gap after it. The
 * stylesheet is asked through its cascade (cascade.mjs). Run with `npm run test:shared`, or this file with `node --test`.
 *
 * HOW TO CHANGE IT
 *   Another size for the icon (css/print/_admonitions.scss): the space at the title's side goes with it, or the first
 *   test says by how much the second line is off.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { points, said } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/** A note as the theme draws it; `icon`: what stands in the icon's place, null for nothing. */
function note(icon = 'svg') {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const sign = h(doc, 'span', { class: 'admonitionIcon_x1y2' }, icon && h(doc, icon, {}, icon === 'svg' ? '' : '!'));
	const title = h(doc, 'div', { class: 'admonitionHeading_x1y2' }, sign, 'A title that runs on to a second line of the box ', h(doc, 'code', {}, 'one()'));
	text.appendChild(h(doc, 'div', { class: 'theme-admonition theme-admonition-warning alert alert--warning' }, title, h(doc, 'div', { class: 'admonitionContent_x1y2' }, h(doc, 'p', {}, 'Words.'))));
	return { title, sign, picture: sign.children[0] };
}

const length = (element, property) => points(said(element, property));

test('a title of two lines goes on under its first letter: the space at its side is the icon and the gap after it', () => {
	const { title, sign, picture } = note();
	const icon = length(picture, 'width') + length(sign, 'margin-right');
	assert.ok(icon > 0);
	assert.equal(length(title, 'padding-left'), icon, 'where the second line starts');
	assert.equal(length(title, 'padding-left') + length(sign, 'margin-left'), 0, 'where the icon stands: at the edge, as in a title of one line');
	// (a text-indent goes on to the boxes in a line: a formula in the title would start with it as well)
	assert.equal(said(title, 'text-indent'), null);
});

test('a title with no icon, or with a sign of another size, starts at the edge', () => {
	for (const icon of [null, 'i']) {
		const { title, sign } = note(icon);
		assert.deepEqual([said(title, 'padding-left'), said(sign, 'margin-left')], [null, null], `icon: ${icon}`);
	}
});
