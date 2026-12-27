/**
 * b3c-pictures.test.mjs: a second reading of the rule for pictures (../fit/pictures.js and the stylesheet's
 * _pictures.scss), with the cases its own tests leave out: a picture its author crops, a width that comes from a
 * class, pictures parted by a line break of their author's, a pair of linked pictures, a caption behind a line
 * break, the author's own room around a picture in a list, a share of the width before the file is there, and a
 * picture in a row, a float, a table.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A case marked `todo` shows a fault as it stands: its reason says what came out on paper. Once the rule is mended
 *   the case passes, and the mark goes.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import pictures from '../fit/pictures.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { rulesOf, said } from './printCss.mjs';

const LINE_TAGS = ['img', 'picture', 'a', 'em', 'span', 'br'];

/** A page whose elements stand in a line or as a block by their tag; a picture's own style says how it fills its box. */
function page() {
	const view = fakeView();
	view.win.getComputedStyle = (element) => ({
		objectFit: element.style.getPropertyValue('object-fit') || 'fill',
		float: element.style.getPropertyValue('float') || 'none',
		display: LINE_TAGS.includes(element.localName) ? 'inline' : 'block',
		getPropertyValue: () => '',
	});
	return view;
}

/** A loaded picture of `natural` size that stands at `at` ([left, top, width, height]) on paper. */
function picture(view, attributes, { natural = [600, 300], at = [0, 0, 300, 150], complete = true } = {}) {
	const element = h(view.doc, 'img', { src: 'a.png', alt: '', ...attributes });
	const [left, top, width, height] = at;
	Object.assign(element, { complete, naturalWidth: natural[0], naturalHeight: natural[1], currentSrc: 'https://site.test/docs/a.png' });
	element.getBoundingClientRect = () => ({ left, top, right: left + width, bottom: top + height, width, height });
	element.decode = () => Promise.resolve();
	return element;
}

const put = (view, tag, ...children) => view.text.appendChild(h(view.doc, tag, {}, ...children));

/** What the stylesheet says of the pictures the rule has marked. */
const sheet = rulesOf('_pictures.scss');

/** True for a picture whose room under it a rule of the stylesheet takes away (its last step may name the mark, and the last of its box). */
function shut(one) {
	return sheet.filter((rule) => /^0/.test((said(rule, 'margin-bottom') || {}).value || '')).some((rule) => {
		const step = /(img[^\s>+~]*)$/.exec(rule.selector);
		if (!step || (/:last-child/.test(step[1]) && one.parentElement.children.at(-1) !== one)) return false;
		return one.matches(step[1].replace(':last-child', ''));
	});
}

test('a picture its author crops to a box of its own keeps the crop', () => {
	// (before the cure: style="width:300px;height:200px;object-fit:cover" on a file of 600 x 1200 came 300 x 600, whole, and a round portrait of 80 x 80 came 80 x 140: every picture with a width is marked, and the stylesheet insists that a marked one's height follows (before: left alone))
	const view = page();
	const cropped = put(view, 'p', picture(view, { style: 'width:300px;height:200px;object-fit:cover' }, { natural: [600, 1200], at: [0, 0, 300, 200] })).firstChild;
	const round = put(view, 'p', picture(view, { style: 'width:80px;height:80px;border-radius:50%;object-fit:cover' }, { natural: [400, 700], at: [0, 200, 80, 80] })).firstChild;
	pictures.apply(view.contextFor({}));
	const insists = sheet.some((rule) => /img\[data-pe-ratio\]$/.test(rule.selector) && (said(rule, 'height') || {}).insists);
	assert.deepEqual([cropped, round].map((one) => insists && one.hasAttribute('data-pe-ratio')), [false, false]);
});

test('a picture whose width comes from a class has a box of its own shape where the sheet holds its height', () => {
	// (before the cure: a class of width: 600px on a file of 600 x 1200: the box was 313 by 627 px and is 472 by 627 now, with the picture in the middle of it, so it no longer stands at the edge of the text, and a border the site gives it holds a white band on either side. The look at every picture's box went, and only a width of the picture's own is asked for)
	const view = page();
	const tall = put(view, 'p', picture(view, { class: 'made-up' }, { natural: [600, 1200], at: [0, 0, 472, 627] })).firstChild;
	pictures.apply(view.contextFor({}));
	assert.equal(tall.hasAttribute('data-pe-ratio'), true);
});

test('a picture whose two sides are its file\'s own shape is marked as any other', () => {
	const view = page();
	const both = put(view, 'p', picture(view, { style: 'width:300px;height:150px' })).firstChild;
	pictures.apply(view.contextFor({}));
	assert.equal(both.hasAttribute('data-pe-ratio'), true);
	assert.equal(both.style.getPropertyValue('--pe-ratio'), '2');
	assert.equal(both.style.getPropertyValue('width'), '300px');
});

test('pictures their author set one under the other, with a line break between them, are not taken for a pair', () => {
	// (before the cure: two pictures of 300 px, each with margin-left: 40px and a <br> between them, lost the indent (40 px to 0), and the gap between them grew from 6 px to 32: the break behind a block is a line of its own)
	const view = page();
	const indent = { style: 'margin-left:40px' };
	const box = put(view, 'p', picture(view, indent, { at: [40, 0, 300, 150] }), h(view.doc, 'br', {}), picture(view, indent, { at: [40, 156, 300, 150] }));
	pictures.apply(view.contextFor({}));
	assert.deepEqual([box.children[0], box.children[2]].map((one) => one.getAttribute('data-pe-alone')), [null, null]);
});

test('the first of two linked pictures that stand one under the other keeps its room under it', () => {
	// (before the cure: the last picture of a pair has none, and "last" is :last-child: in a link of its own every picture is, and the two touched (a gap of 6 px before, 0 now))
	const view = page();
	const link = (one) => h(view.doc, 'a', { href: '#x' }, one);
	const box = put(view, 'p', link(picture(view, { width: '400', style: 'margin-right:20px' }, { at: [0, 0, 400, 200] })), ' ', link(picture(view, { width: '400' }, { at: [0, 206, 400, 200] })));
	pictures.apply(view.contextFor({}));
	const [first, second] = box.children.map((one) => one.firstChild);
	assert.deepEqual([first, second].map((one) => one.getAttribute('data-pe-alone')), ['start', 'start']);
	assert.equal(shut(first), false, 'the first of the two');
	assert.equal(shut(second), true, 'the last');
});

test('the words behind a pair, after a line break of their author\'s, stay right under it', () => {
	// (before the cure: a caption behind a <br> under a pair (<img><img><br><em>caption</em>) has an empty line over it now: the pictures are blocks, so the break makes a line, and no rule takes it away as one does behind a term that opens a block ([data-pe-opens] + br))
	const view = page();
	const box = put(view, 'div', picture(view, { width: '400', style: 'margin-right:20px' }, { at: [0, 0, 400, 200] }), picture(view, { width: '400' }, { at: [0, 206, 400, 200] }), h(view.doc, 'br', {}), h(view.doc, 'em', {}, 'Made-up words under both.'));
	pictures.apply(view.contextFor({}));
	assert.deepEqual(box.children.slice(0, 2).map((one) => one.hasAttribute('data-pe-alone')), [true, true]);
	assert.ok(sheet.some((rule) => /\[data-pe-alone\] \+ br$/.test(rule.selector) && (said(rule, 'display') || {}).value === 'none'));
});

test('two pictures one under the other in a cell of a table stay in the line, where they ask the table for their room', () => {
	// (before the cure: as blocks they no longer ask for the width of both, and the table gives the cell the half of it: two pictures of 200 px, the first with margin-right: 20px, came 70.7 by 35.3 px for 142.8 by 71.4, in a cell of 84 px for 156)
	const view = page();
	const cell = h(view.doc, 'td', {}, picture(view, { width: '200', style: 'margin-right:20px' }, { at: [0, 0, 142.8, 71.4] }), ' ', picture(view, { width: '200' }, { at: [0, 77, 142.8, 71.4] }));
	put(view, 'table', h(view.doc, 'tbody', {}, h(view.doc, 'tr', {}, cell, h(view.doc, 'td', {}, 'Made-up words.'))));
	pictures.apply(view.contextFor({}));
	assert.deepEqual(cell.children.map((one) => one.hasAttribute('data-pe-alone')), [false, false]);
});

test('three pictures in a row of which two still fit in a line: the pair is left as it is, the third alone is a block', () => {
	const view = page();
	const margin = { width: '300', style: 'margin-right:20px' };
	const row = put(view, 'p', picture(view, margin, { at: [0, 0, 300, 150] }), picture(view, margin, { at: [320, 0, 300, 150] }), picture(view, { width: '300' }, { at: [0, 156, 300, 150] }));
	pictures.apply(view.contextFor({}));
	assert.deepEqual(row.children.map((one) => one.getAttribute('data-pe-alone')), [null, null, 'start']);
});

test('a picture the text flows around keeps its margin, whatever stands under it', () => {
	const view = page();
	const box = put(view, 'p', picture(view, { width: '200', style: 'float:right;margin-left:20px' }, { at: [463, 0, 200, 100] }), picture(view, { width: '600' }, { at: [0, 100, 600, 300] }));
	pictures.apply(view.contextFor({}));
	assert.equal(box.firstChild.hasAttribute('data-pe-alone'), false);
});

test('a share of the width says nothing of a picture\'s shape while its file is not there', () => {
	// (before the cure: width="50%" height="300" is read as 50 by 300: a picture whose file comes late is held to a sixth of the tallest height (133 px on Letter))
	const view = page();
	const late = put(view, 'p', picture(view, { width: '50%', height: '300' }, { natural: [0, 0], complete: false })).firstChild;
	pictures.apply(view.contextFor({}));
	assert.equal(late.hasAttribute('data-pe-ratio'), false);
});

test('the room an author gave a picture\'s box in a list item stays the author\'s', () => {
	// (before the cure: `margin: 40px 0` and `margin: 0` on the box of a picture in an item both come as the rule's own room (the item 315.9 px high to 253.2, and 239.9 to 253.2): the rule insists, and the box is marked whatever its own style says)
	const view = page();
	// (each side for itself: the fake page does not take `margin` apart, as a browser does)
	const items = ['margin-top:40px;margin-bottom:40px', 'margin-top:0;margin-bottom:0', null].map((style) => {
		const box = h(view.doc, 'div', style ? { style } : {}, picture(view, { width: '300' }));
		put(view, 'ul', h(view.doc, 'li', {}, h(view.doc, 'p', {}, 'Made-up words.'), box));
		return box;
	});
	pictures.apply(view.contextFor({}));
	assert.deepEqual(items.map((box) => box.hasAttribute('data-pe-in-item')), [false, false, true]);
});

test('whatever the page holds, it comes back to the letter', () => {
	const view = page();
	const margin = { width: '400', style: 'margin-right:20px' };
	put(view, 'p', h(view.doc, 'a', { href: '#x' }, picture(view, margin, { at: [0, 0, 400, 200] })), picture(view, { height: '200', style: 'margin:3px 4px' }, { at: [0, 206, 400, 200] }));
	put(view, 'ul', h(view.doc, 'li', {}, 'Made-up words.', h(view.doc, 'div', { style: 'margin:0' }, picture(view, { style: 'height:120px;object-fit:cover' }))));
	put(view, 'figure', picture(view, { width: '50%' }), h(view.doc, 'figcaption', {}, 'Made-up words.'));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
