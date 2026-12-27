/**
 * landscapeWhole.test.mjs: a whole settle with a piece on a landscape sheet (../measure/landscape.js, called first by
 * ../measure/settle.js), on the paper of t3-paper.mjs, where the settle's real steps run on pages that are really laid
 * out: the piece has its sheet, with what goes along, and every step after it comes to its end.
 * That paper has a box for the unit, a landscape sheet, and none for the box in it, which holds the piece and fills the
 * unit in a browser. Where the sheets of a unit begin was once asked of the box in it alone: the first measure threw
 * there, and the page was left with an estimate for a count.
 * Run with `npm run test:shared`, or on its own with
 * `node --test shared/lib/print/__tests__/landscapeWhole.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new page: a line of PAGES, its blocks before the table. What goes along, and what that costs, is tested in
 *   landscape.test.mjs and landscapeCost.test.mjs. (A file of its own: t2-paper.mjs, which those use, teaches the fake
 *   page's nodes other answers than t3-paper.mjs does.)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY, UNIT } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { paper } from './t3-paper.mjs';

/** What stands over the table, after six lines of text, and how many of its blocks go along with it. */
const PAGES = {
	'nothing but the text': [() => {}, 0],
	'its heading': [(page) => page.heading('Numbers', 'numbers'), 1],
	'its heading and the line that announces it': [(page) => {
		page.heading('Numbers', 'numbers');
		page.words(1).setAttribute(MARKS.next, '');
	}, 2],
};

test('a table too wide for the page has a landscape sheet, with what goes along, and the settle comes to its end', () => {
	for (const [name, [over, along]] of Object.entries(PAGES)) {
		const page = paper({ wide: 'landscape' });
		page.words(6);
		over(page);
		const cell = page.make('td', {}, 'one');
		const table = page.make('table', { 'data-pe-fit': '' }, page.make('tbody', {}, page.make('tr', {}, cell)));
		table.style.setProperty('--pe-table-em', '80');
		page.block(table, { below: '--pe-table-gap', rows: () => [{ height: 60, node: cell }] });
		page.words(4);
		page.colophon();
		const { turned, sheets, converged } = settle(page.ctx, { measure: page.measure });
		const body = table.parentElement;
		assert.deepEqual([page.log.read().issues.map((issue) => issue.code), turned.length, sheets, converged], [[], 1, 3, true], name);
		assert.deepEqual([body.className, body.parentElement.className, body.children.length], [BODY, UNIT, along + 1], name);
		assert.deepEqual(page.lay().used.map((foot) => foot > 0), [true, true, true], name);
	}
});
