/**
 * b1c-items.test.mjs: where a word that a line's end may not take apart (../fit/line-words.js) stands straight in a box
 * that is no line of text: a flex or a grid box makes an item of each piece of text and of each element in it, so a span
 * put round a word there makes three items of one, and the spaces between them are gone; and text whose line ends are
 * the author's own (white-space: pre-line). Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   styled() gives an element the computed style a browser would. All the texts are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import lineEnds from '../fit/line-ends.js';
import { HELD } from '../fit/line-words.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** A page with these elements in its text, each with its computed style: [[element, style], ...]. */
function styled(build) {
	const view = fakeView();
	const styles = new Map(build(view.doc));
	for (const element of styles.keys()) view.text.appendChild(element);
	view.win.getComputedStyle = (element) => ({ display: 'block', whiteSpace: 'normal', paddingLeft: '0px', paddingRight: '0px', borderRightWidth: '0px', ...styles.get(element) });
	return { ...view, boxes: Array.from(styles.keys()) };
}

/** The pieces a flex or a grid box makes items of: its elements, and each run of text between them. */
const itemsOf = (box) => Array.from(box.childNodes).filter((node) => node.nodeType === 1 || /\S/.test(node.nodeValue)).length;

test('words straight in a flex or a grid box stay the one item they are', { todo: 'the span round a held word makes three items of one: the spaces beside it are gone, and in a grid the words go to other cells' }, () => {
	for (const display of ['flex', 'inline-flex', 'grid', 'inline-grid']) {
		const { contextFor, boxes: [box] } = styled((doc) => [[h(doc, 'div', {}, 'A made up label — with a dash'), { display }]]);
		assert.equal(itemsOf(box), 1);
		lineEnds.apply(contextFor({}));
		assert.equal(itemsOf(box), 1, display);
	}
});

test('in a box in a flex box the word is held as anywhere', () => {
	const { contextFor, doc, boxes: [box] } = styled((made) => [[h(made, 'div', {}, h(made, 'p', {}, 'A made up label — with a dash')), { display: 'flex' }]]);
	lineEnds.apply(contextFor({}));
	assert.equal(itemsOf(box), 1);
	assert.equal(doc.querySelectorAll(`[${HELD}]`).length, 1);
});

test("a line end of the author's own before a dash stays one (white-space: pre-line)", { todo: 'the held span does not wrap at all: the line break in it is a space, and two lines are one' }, () => {
	const { contextFor, doc } = styled((made) => [[h(made, 'div', {}, 'The first line of a verse\n— and the second of it'), { whiteSpace: 'pre-line' }]]);
	lineEnds.apply(contextFor({}));
	assert.deepEqual(doc.querySelectorAll(`[${HELD}]`).map((span) => /\n/.test(span.textContent)).filter(Boolean), []);
});
