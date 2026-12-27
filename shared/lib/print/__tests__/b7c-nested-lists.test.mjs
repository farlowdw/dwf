/**
 * b7c-nested-lists.test.mjs: two nested lists in one item, with words of the item between them. A list right under another
 * list may open a sheet (print/_lists.scss, `ul + *, ol + *`); `+` asks for the element before and sees no bare words. In
 * a tight item the words between two lists stand bare, so the second list is no longer held to the words that lead into
 * it: they may close a sheet and their list open the next.
 *
 * SEEN: on a made-up page in the pinned Chrome, with what stands before the list 520 to 760px tall: for 60px of that
 * height the words end the sheet and their list opens the next one; before the change never.
 *
 * Markdown cannot write this (the words need a paragraph there, and a paragraph is an element: the first case); a page that
 * writes its list in JSX or HTML can. None of the five sites does today.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, said } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/** What the nested lists of an item ask at their head; a string is bare words, 'list' a nested list, 'p' a paragraph. */
function asked(...pieces) {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const made = pieces.map((piece) => {
		if (piece === 'list') return h(doc, 'ul', {}, h(doc, 'li', {}, 'a'), h(doc, 'li', {}, 'b'));
		return piece === 'p' ? h(doc, 'p', {}, 'Some words of a paragraph.') : piece;
	});
	const item = h(doc, 'li', {}, ...made);
	text.appendChild(h(doc, 'ul', {}, item));
	return Array.from(item.children).filter((el) => el.localName === 'ul').map((el) => said(el, 'break-before'));
}

test('a nested list is held to the words that lead into it, bare or in a paragraph', () => {
	assert.deepEqual(asked('Some words:', 'list'), ['avoid']);
	assert.deepEqual(asked('p', 'list', 'p', 'list'), ['avoid', 'avoid']);
	assert.deepEqual(asked('p', 'list', 'list'), ['avoid', null]);
});

test('and so is a second one, with bare words between the two', { todo: '`ul + *` sees no bare words: the second list of an item is let go from the words that lead into it' }, () => {
	assert.deepEqual(asked('Some words:', 'list', 'and more words:', 'list'), ['avoid', 'avoid']);
});

test('a numbered list in an item stands as a bulleted one does: close under its line, a block\'s space from what follows', () => {
	for (const kind of ['ul', 'ol']) {
		const { doc, text } = docsPage(fakeWindow());
		doc.documentElement.setAttribute('data-pe', '');
		const [line, nested, after] = [h(doc, 'p', {}, 'A line:'), h(doc, kind, {}, h(doc, 'li', {}, 'a'), h(doc, 'li', {}, 'b')), h(doc, 'p', {}, 'After it.')];
		text.appendChild(h(doc, 'ul', {}, h(doc, 'li', {}, line, nested, after)));
		assert.deepEqual([apart(line, nested), apart(nested, after), apart(line, nested, { density: 'compact' }), apart(nested, after, { density: 'compact' })], [3, 9, 2, 6.5], kind);
	}
});
