/**
 * b5c-ends.test.mjs: attacks on the lists at the edition's end (../furniture/references.js, links.js and their rules in
 * css/print/_furniture.scss): where a list of each length may break, held whole, let break by a hole's repair, and as a
 * short list of links; what the comments promise of it. Run with `node --test` on this file.
 *
 * The words are made up. The cases that showed a fault when they were written hold since the engine was cured of it.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { endSection } from '../furniture/references.js';
import { LAST_FILL } from '../measure/lastsheet.js';
import { fakeWindow, h } from './fakeDom.mjs';
import { rulesFor } from './sheetRules.mjs';

/** A list at the end of so many entries, as the piece makes it. */
const listOf = (many, how) => {
	const { document: doc } = fakeWindow();
	return endSection(doc, 'WORKS', Array.from({ length: many }, (_, at) => h(doc, 'li', {}, `Entry ${at + 1}`)), how);
};

/** What the stylesheet says of a break at an entry: true where a rule for `selector` bars it. */
const bars = (selector, property) => new RegExp(`${property}: avoid;`).test(rulesFor(selector));

/** The places a list may be parted at, by the rules the stylesheet has: k for "after entry k". `open`: the hole's repair took the whole mark off (measure/holes.js, releaseBox). */
function places(list, { open = false } = {}) {
	const many = list.querySelectorAll('li').length;
	if (list.hasAttribute('data-pe-whole') && !open && bars('.pe-end[data-pe-whole]', 'break-inside')) return [];
	const firstHeld = bars('.pe-end ol > li:first-child', 'break-after') && !(list.hasAttribute('data-pe-brief') && /break-after: auto;/.test(rulesFor('.pe-end[data-pe-brief] ol > li:first-child')));
	const lastHeld = bars('.pe-end ol > li:last-child', 'break-before');
	return Array.from({ length: many - 1 }, (_, at) => at + 1).filter((at) => !(at === 1 && firstHeld) && !(at === many - 1 && lastHeld));
}

test('where a list may break, for every length: works and links', () => {
	assert.deepEqual([1, 2].map((many) => places(listOf(many))), [[], []], 'one work or two: nowhere');
	assert.deepEqual([3, 4, 6].map((many) => places(listOf(many))), [[1], [1, 2], [1, 2, 3, 4]], 'three to six works: as the links, the first may stay with the head');
	assert.deepEqual(places(listOf(7)), [2, 3, 4, 5], 'a longer one: two entries at least on either side');
	assert.deepEqual([1, 2, 3, 4, 6].map((many) => places(listOf(many, { whole: false }))), [[], [], [1], [1, 2], [1, 2, 3, 4]], 'links: the first may stay with the head, the last is never alone');
	assert.deepEqual(places(listOf(7, { whole: false })), [2, 3, 4, 5]);
});

test('a list of three to six works has a place to break at, held whole or let break; one of two has none, and needs none', () => {
	for (const many of [3, 4, 5, 6]) assert.ok(places(listOf(many)).length > 0, `${many} works`);
	// (told to hold them whole, a hole's repair that takes the mark off finds a place from four works on; with three
	// the first keeps to the second and the last to the second too)
	assert.deepEqual([3, 4, 6].map((many) => places(listOf(many, { whole: true }), { open: true })), [[], [2], [2, 3, 4]]);
	// (two works: the first keeps to the second and the last to the first, so no repair can part them; with the closing
	// lines they are under a quarter of a sheet, which the last-sheet step looks at: the next test)
	assert.deepEqual(places(listOf(2), { open: true }), []);
});

/**
 * The parts of a page's end in px, as the browser lays them out at the default size (measured on /docs/dp/, whose three works take two
 * lines each: the list 144.7 px, the whole end 229): from the list's top to its first entry, an entry of two lines, the space
 * between two, the space over the closing lines and those themselves. And the height of a sheet of Letter.
 */
const END = Object.freeze({ head: 37.7, entry: 32.6, gap: 4.67, over: 26.7, closing: 57.8, sheet: 879 });

test('what a list of works holds together with the closing lines is little enough for the last-sheet step to look at', () => {
	for (const many of [1, 2, 3, 4, 5, 6, 7, 12]) {
		const last = places(listOf(many)).pop() || 0;
		const held = many - last;
		const height = (last === 0 ? END.head : 0) + held * END.entry + (held - 1) * END.gap + END.over + END.closing;
		assert.ok(height <= LAST_FILL * END.sheet, `${many} works: ${held} of them are held to the closing lines, ${Math.round(height)} px in all; the step looks at ${Math.round(LAST_FILL * END.sheet)}`);
	}
});
