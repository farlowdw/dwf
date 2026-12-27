/**
 * v2-key.test.mjs: a page made again from the notes of an earlier settle (../measure/settle.js, SETTLED AGAIN) where
 * the page has changed since in a way its key does not tell (pageKey: as many elements, a text as long). What the
 * notes put into the page is made of the page as it was: the copies of a table's head, said again where the table
 * drawn in a listing goes on overleaf (../measure/heads.js), are lines of text.
 * The copies are therefore held against the lines they say again, each time (heads.js > writeHeads).
 * On a page with a small layout of its own (t2-paper.mjs). What the key and the check do tell: settle-again.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/v2-key.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { HEAD_CLASS } from '../measure/heads.js';
import { settle } from '../measure/settle.js';
import { comparable, paperView } from './t2-paper.mjs';

const RULE = '+----+------+';
const NAMES = '| id | name |';
/** A query and its result in one listing, long enough to go on overleaf inside the result. */
const LISTING = ['SELECT id, name FROM t;', '', RULE, NAMES, RULE, ...Array.from({ length: 34 }, (_, k) => `| ${k + 10} | row${k % 10} |`), RULE, '34 rows in set', '', 'SELECT 1;'];

/** A page settled, left, changed by change(line of the names), and settled in a later stay: what the head said again reads. */
function headAfter(change) {
	const view = paperView([{ h2: 'one' }, { p: 8 }, { code: LISTING }, { p: 5 }]);
	const count = () => {
		const ctx = view.enter();
		const result = settle(ctx, { standing: view.standing });
		const said = Array.from(view.doc.querySelectorAll(`.${HEAD_CLASS}`), (line) => line.textContent);
		ctx.ledger.restore();
		return { said, again: result.again === true };
	};
	const rest = comparable(view.doc);
	assert.deepEqual(count(), { said: [RULE, NAMES, RULE], again: false });
	assert.equal(comparable(view.doc), rest);
	change(Array.from(view.doc.querySelectorAll('.token-line')).find((line) => line.textContent === NAMES));
	return count();
}

test('the head of a table drawn in a listing is said again as the page has it, made again or not', () => {
	assert.deepEqual(headAfter(() => {}), { said: [RULE, NAMES, RULE], again: true });
	assert.deepEqual(headAfter((line) => {
		line.childNodes[0].nodeValue = '| id | names |';
	}), { said: [RULE, '| id | names |', RULE], again: false });
});

test('and where the page has changed its names since by as many letters', () => {
	const { said, again } = headAfter((line) => {
		line.childNodes[0].nodeValue = '| no | word |';
	});
	assert.deepEqual(said, [RULE, '| no | word |', RULE]);
	assert.equal(again, false, 'the page is found out afresh');
});
