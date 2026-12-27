/**
 * frame.test.mjs: the spaces inside headings while the edition is on (../frame.js,
 * plainHeadingSpace and holdSpaces): plain white space, and the two kinds of space no line may
 * break at. The marks of the frame itself are lifecycle.test.mjs's. Run with `node --test` on
 * this file.
 *
 * HOW TO CHANGE IT
 *   A new kind of space to hold gets a line in the first case, with a heading it must leave alone
 *   in the second. The headings here are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { holdSpaces, plainHeadingSpace } from '../frame.js';
import { h, pageText } from './fakeDom.mjs';
import { furnitureView } from './furniturePage.mjs';

/** The no-break space written as a sign, so that a failure can be read. */
const shown = (text) => text.replace(/\u00a0/g, '~');

/** A heading with these children, as plainHeadingSpace leaves it: its text nodes, the held spaces as "~". */
function dressed(...children) {
	const view = furnitureView();
	const { doc, text } = view;
	const heading = h(doc, 'h2', { id: 'made' }, ...children.map((child) => (typeof child === 'function' ? child(doc) : child)));
	text.appendChild(heading);
	const before = pageText(doc);
	const ctx = view.contextFor({});
	plainHeadingSpace(ctx);
	const texts = [];
	const read = (node) => node.childNodes.forEach((child) => (child.nodeType === 3 ? texts.push(shown(child.nodeValue)) : read(child)));
	read(heading);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page is given back');
	return texts;
}

test('the space before a dash that separates and the space between a word and its number are held', () => {
	const held = (text) => {
		const answer = holdSpaces(text);
		assert.equal(answer.length, text.length, 'one character stands for one');
		return shown(answer);
	};
	assert.equal(held('Part 3 - Rivers and lakes'), 'Part~3~- Rivers and lakes');
	assert.equal(held('Rivers \u2013 a list'), 'Rivers~\u2013 a list');
	assert.equal(held('Rivers \u2014 a list -- short'), 'Rivers~\u2014 a list~-- short');
	assert.equal(held('Test 101: Section 12 (Set 4)'), 'Test~101: Section~12 (Set~4)');
	assert.equal(held('Version v2 of No. 7b'), 'Version v2 of No.~7b');
	assert.equal(held('Lakes \u2013 Part 2'), 'Lakes~\u2013 Part~2', 'a word after a dash');
});

test('every other space may break a line: a dash inside a word or at an end, a quantity, a number that is no label', () => {
	const free = ['A well-known lake', 'From A to B', '3 lakes, 12 rivers', 'Rivers -', '- Rivers', 'In 1234567 steps', 'The 10-day walk', 'Internationalisation 3', 'Lake2 3'];
	for (const text of free) assert.equal(shown(holdSpaces(text)), text);
});

test('what stands before a dash or a number is read over the whole heading, whatever element holds it', () => {
	assert.deepEqual(dressed('  Part\n 3 ', (doc) => h(doc, 'b', {}, '- Rivers'), '  and lakes  '), ['Part~3~', '- Rivers', ' and lakes']);
	assert.deepEqual(dressed((doc) => h(doc, 'em', {}, 'Lakes'), ' - ', (doc) => h(doc, 'em', {}, 'Rivers')), ['Lakes', '~- ', 'Rivers']);
	assert.deepEqual(dressed('Area ', (doc) => h(doc, 'span', { class: 'katex' }, 'x 2  - y'), ' - a sum'), ['Area ', 'x 2  - y', '~- a sum'], 'a formula keeps its own text');
});

test('in code no space is held: what is copied from the paper stays code', () => {
	assert.deepEqual(dressed('Run ', (doc) => h(doc, 'code', {}, 'sort -n  -k 2 - x'), ' - a listing'), ['Run ', 'sort -n -k 2 - x', '~- a listing']);
});

test('the anchor link is no text of the heading', () => {
	assert.deepEqual(dressed('Part 3 ', (doc) => h(doc, 'a', { class: 'hash-link', href: '#made' }, '\u200b')), ['Part~3', '\u200b']);
});
