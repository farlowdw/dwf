/**
 * b7c-joined-boxes.test.mjs: boxes of a site's own that touch. A stack of rows (an accordion, the steps of a list) is drawn
 * as one frame on the screen: each box has a line on three sides, no space under it, and the next one's top line closes it.
 * The rule that gives a box in the text the space of any block (print/_boxes.scss, `[data-pe-site-box]:has(+ :not(h2))`)
 * is meant for the 20px a site gives a single box; it speaks to these as well.
 *
 * SEEN: on a made-up page in the pinned Chrome three such boxes print as three frames 12px apart, each open at its foot; before
 * the change they printed as they stand on the screen. None of the 541 pages of the five sites has two boxes that touch.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spaceOf } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

test('boxes that a site draws edge to edge stay one frame', { todo: 'every site box in the text gets a block\'s space under it, also one whose site gives it none because the next one touches it' }, () => {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const row = () => h(doc, 'div', { class: 'row', 'data-pe-site-box': '', style: 'margin: 0; border-bottom: 0' }, h(doc, 'p', {}, 'One of the rows.'));
	const rows = [row(), row(), row()];
	for (const one of rows) text.appendChild(one);
	text.appendChild(h(doc, 'p', {}, 'What follows the frame.'));
	assert.deepEqual(rows.slice(0, 2).map((one) => spaceOf(one, 'bottom')), [0, 0]);
});
