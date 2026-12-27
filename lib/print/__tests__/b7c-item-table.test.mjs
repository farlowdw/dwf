/**
 * b7c-item-table.test.mjs: a table in a list's item, under the words that lead into it. The words of a tight item stand
 * bare, with no paragraph around them and no space of their own, so the table brings the space (print/_lists.scss). Which
 * tables those are is asked with `:first-child`, and that counts elements: one word in code, a link, a bold word in the
 * line makes the table a second child, and it falls to the rule for every table, whose space reckons with a paragraph
 * over it (-2pt). Its top rule then lies on the words' own line.
 *
 * SEEN: on a made-up page in the pinned Chrome: 9.33px over the table under plain words, -2.67px with one <code> in them
 * (9.33px before the change, for both). No page of the five sites has the shape today; it is written like this:
 *   - Some words with `code` in them:
 *     | a | b |
 *     | - | - |
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, spaceOf } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/** The table of an item that holds the given line and a table. */
function tableUnder(...line) {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const made = line.map((piece) => (typeof piece === 'string' ? piece : h(doc, piece[0], {}, piece[1])));
	const table = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, '1'))));
	text.appendChild(h(doc, 'ul', {}, h(doc, 'li', {}, ...made, table), h(doc, 'li', {}, 'Another item.')));
	return table;
}

test('a table under an item\'s bare words has its air', () => {
	assert.equal(spaceOf(tableUnder('Some words that lead into it:'), 'top'), 7);
});

test('and it has it as well when a word of them is set in code, bold or a link', () => {
	for (const tag of ['code', 'a', 'strong', 'em', 'span', 'kbd']) {
		assert.equal(spaceOf(tableUnder('Some words with ', [tag, 'one'], ' in them:'), 'top'), 7, tag);
	}
});

test('under a paragraph of the item a table has what every table has', () => {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const words = h(doc, 'p', {}, 'Some words that lead into it:');
	const table = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, '1'))));
	text.appendChild(h(doc, 'ul', {}, h(doc, 'li', {}, words, table)));
	assert.equal(apart(words, table), 7);
});
