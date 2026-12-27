/**
 * b7c-loose-pieces.test.mjs: a loose link or span in the text gives what follows it a paragraph's space above it
 * (print/_type.scss, "What a component writes straight into the text"). The rule asks for the element beside, not for
 * whether it prints anything: an empty anchor (<a id="..."></a> on a line of its own, a target to link to) is a loose link
 * too. Between two paragraphs that changes nothing, as the spaces there are the same and run into one. Under a heading
 * it does: the paragraph stands 9pt under it instead of 6 (h3), 5 (h4), 4 (h5), so that the heading holds its text less
 * tightly than the one beside it that has no anchor.
 *
 * SEEN: on the analysis site 14 headings of seven pages have such an anchor under them, 333 more anchors stand elsewhere in
 * the text; on a made-up page in the pinned Chrome 8px, 6.7px and 5.3px became 12px each.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, spaceOf } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/** The blocks of a page with the edition on; `build` gets a maker. */
function page(build) {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	text.textContent = '';
	const blocks = build((tag, attributes, ...inside) => h(doc, tag, attributes, ...inside));
	for (const block of blocks) text.appendChild(block);
	return blocks;
}

test('an empty anchor between a heading and its text leaves the text where it is', () => {
	for (const level of ['h3', 'h4', 'h5', 'h6']) {
		for (const how of [{}, { density: 'compact' }]) {
			const [title, text] = page((one) => [one(level, {}, 'A title'), one('p', {}, 'Its text.')]);
			const [with_, anchor, under] = page((one) => [one(level, {}, 'A title'), one('a', { id: 'x', 'data-pe-empty': '' }), one('p', {}, 'Its text.')]);
			// (the anchor has no size: the spaces of its two neighbours run into one)
			assert.equal(Math.max(spaceOf(with_, 'bottom', how), spaceOf(anchor, 'top', how), spaceOf(under, 'top', how)), apart(title, text, how), level);
		}
	}
});

test('and an empty plain block does as well: the place of something that draws nothing', () => {
	for (const level of ['h3', 'h4', 'h5', 'h6']) {
		const [title, text] = page((one) => [one(level, {}, 'A title'), one('p', {}, 'Its text.')]);
		const [above, empty] = page((one) => [one(level, {}, 'A title'), one('div', {}), one('p', {}, 'Its text.')]);
		assert.equal(Math.max(spaceOf(above, 'bottom'), spaceOf(empty, 'top'), spaceOf(empty, 'bottom')), apart(title, text), level);
	}
});

test('an empty anchor between two paragraphs moves nothing', () => {
	for (const how of [{}, { density: 'compact' }]) {
		const [one, , two] = page((make) => [make('p', {}, 'One.'), make('a', { id: 'x', 'data-pe-empty': '' }), make('p', {}, 'Two.')]);
		assert.equal(Math.max(spaceOf(one, 'bottom', how), spaceOf(two, 'top', how)), how.density ? 6.5 : 9);
	}
});

test('a numbered list after a loose link or span is parted from it as a bulleted one is', () => {
	for (const tag of ['a', 'span']) {
		for (const kind of ['ul', 'ol']) {
			const [piece, list] = page((one) => [one(tag, {}, 'Some words.'), one(kind, {}, one('li', {}, 'a'), one('li', {}, 'b'))]);
			assert.deepEqual([apart(piece, list), apart(piece, list, { density: 'compact' })], [9, 6.5], `${tag} over ${kind}`);
		}
	}
});
