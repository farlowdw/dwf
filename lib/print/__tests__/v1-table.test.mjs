/**
 * v1-table.test.mjs: the text before a table, or before a note or a dropdown that opens with its title, which lets go of
 * it for a hole as it does of any other block (../measure/holes.js > leadOf, releaseLead): forward, where it then ends the
 * hole's sheet, and back, where the hold had sent it to a sheet of its own. The block that moved is here the first thing IN
 * the table or the box, not the box: only a small one is kept whole (measure/boxes.js), and of one that may break the row
 * or the picture that does not fit is what moves.
 *
 * HOW IT WORKS
 *   A page of 1000 px a sheet (t5-sheets.mjs): text, three lines held to a table or a box, that, text. One asking: where
 *   the lines and the block stand, and what was closed.
 *
 * TESTS MARKED todo
 *   They show what goes wrong today (engine at aeb9169): each runs and fails, which does not fail the file. Take the
 *   mark off when it passes.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { sheets } from './t5-sheets.mjs';

const { next: NEXT } = MARKS;

/** Three lines kept whole that announce what follows them, held to it as long as they have the mark. */
function lines(page) {
	const el = page.box('p', { [NEXT]: '' }, { height: 60 }, 'The table shows it:');
	Object.defineProperty(page.looks.get(el), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(NEXT) ? 'avoid' : undefined) });
	return el;
}

/** A table of rows so tall, with a head (`head` px, held to the first row and said again on every sheet) or none. */
function table(page, rows, head) {
	const tr = (height) => page.box('tr', {}, { height }, 'A row');
	const kids = [...(head ? [page.box('thead', {}, { after: 'avoid' }, tr(head))] : []), page.box('tbody', {}, {}, ...rows.map(tr))];
	return page.box('table', {}, head ? { again: head } : {}, ...kids);
}

/** `above` px of text, the lines, the block that `make` builds, text: { from, to, closed }, the sheets of the lines and the block before and after. */
function asked(above, make) {
	const page = sheets();
	const [lead, block] = [lines(page), make(page)];
	page.write(page.box('div', {}, { height: above }, 'Words.'), lead, block, page.words(20));
	const at = () => [lead, block].map((el) => page.where(el).first);
	const from = at();
	const report = page.run();
	return { from, to: at(), closed: report.closed.map(({ sheet, parted }) => [sheet, parted]) };
}

const HEADS_ROW = { from: [2, 2], to: [1, 2], closed: [[1, true]] };
const STRANDED = { from: [2, 3], to: [1, 2], closed: [[2, true]] };

test('three lines let go of a table with no head, of one kept whole and of a figure, and end the sheet they left a quarter empty', () => {
	assert.deepEqual(asked(742, (page) => table(page, [300, 40, 40], 0)), HEADS_ROW, 'no head');
	assert.deepEqual(asked(742, (page) => page.box('figure', {}, {}, page.picture(300))), HEADS_ROW, 'a figure');
	const whole = (page) => {
		const el = table(page, [240, 40], 30);
		el.setAttribute('data-pe-whole', '');
		return el;
	};
	assert.deepEqual(asked(742, whole), HEADS_ROW, 'kept whole');
});

test('three lines let go of a table with a head too', () => {
	assert.deepEqual(asked(742, (page) => table(page, [300, 40, 40], 30)), HEADS_ROW);
});

test('three lines alone on a sheet go back from a table with no head, whose first row is as tall as a sheet', () => {
	assert.deepEqual(asked(700, (page) => table(page, [960, 40, 40], 0)), STRANDED);
});

test('and from one with a head', () => {
	assert.deepEqual(asked(700, (page) => table(page, [930, 40, 40], 30)), STRANDED);
});

/* ---------------------------------------------------------------------------- a box that opens with its title */

/** A note: its title bar, `inside`; it may break, with its padding on every piece. */
const note = (page, ...inside) => page.box('div', { class: 'theme-admonition', [MARKS.tall]: '' }, { padTop: 10, padBottom: 10, copied: true }, page.box('div', { class: 'admonitionHeading_Gvgb' }, { height: 24, after: 'avoid' }, 'Note'), ...inside);

/** An open dropdown: its title, and `inside` in a box of its own. */
const dropdown = (page, ...inside) => page.box('details', { open: '' }, { padBottom: 4 }, page.box('summary', {}, { height: 34, after: 'avoid' }, 'Solution'), page.box('div', { class: 'collapsibleContent_i85q' }, {}, ...inside));

/** A box with room inside and no title. */
const plain = (page, ...inside) => page.box('div', {}, { padTop: 10, padBottom: 10 }, ...inside);

/** The box `make` builds round a picture and six lines more. */
const round = (make) => (page) => make(page, page.box('figure', {}, {}, page.picture(400)), page.words(6));

test('three lines let go of a box that opens with a picture', () => {
	assert.deepEqual(asked(742, round(plain)), HEADS_ROW);
});

test('and of a note or a dropdown whose first thing under its title is that picture', () => {
	assert.deepEqual([asked(742, round(note)), asked(742, round(dropdown))], [HEADS_ROW, HEADS_ROW]);
});
