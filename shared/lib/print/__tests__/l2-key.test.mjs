/**
 * l2-key.test.mjs: a page made again from the notes of an earlier settle (../measure/settle.js, SETTLED AGAIN) where a
 * line has changed since that the notes hold a copy of (../measure/heads.js: the head of a table drawn in a listing,
 * said again where the table goes on overleaf), in what it is marked with and not in its words. The words:
 * v2-key.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/l2-key.test.mjs`.
 *
 * HOW IT WORKS: a page of t2-paper.mjs is settled, left, changed and settled in a later stay.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { HEAD_CLASS } from '../measure/heads.js';
import { settle } from '../measure/settle.js';
import { paperView } from './t2-paper.mjs';

const RULE = '+----+------+';
const NAMES = '| id | name |';
const MARKED = 'theme-code-block-highlighted-line';
const LISTING = ['SELECT id, name FROM t;', '', RULE, NAMES, RULE, ...Array.from({ length: 34 }, (_, k) => `| ${k + 10} | row${k % 10} |`), RULE, '34 rows in set', '', 'SELECT 1;'];

/**
 * A page settled, left, changed by change(line of the names, the listing's lines), and settled in a later stay, in the
 * options `then`: the classes of the copies then ('' for a line with none of its own), and whether the page was made
 * again from its notes.
 */
function headAfter(change, then = {}) {
	const view = paperView([{ h2: 'one' }, { p: 8 }, { code: LISTING }, { p: 5 }]);
	const count = (options) => {
		const ctx = view.enter(options);
		const result = settle(ctx, { standing: view.standing });
		const copies = Array.from(view.doc.querySelectorAll(`.${HEAD_CLASS}`));
		const said = copies.map((line) => Array.from(line.classList).filter((name) => name !== 'token-line' && name !== HEAD_CLASS).join(' '));
		const inner = copies.map((line) => Array.from(line.querySelectorAll('span'), (word) => word.className).join(' '));
		ctx.ledger.restore();
		return { said, inner, again: result.again === true };
	};
	const lines = Array.from(view.doc.querySelectorAll('.token-line'));
	const names = lines.find((line) => line.textContent === NAMES);
	change.before?.(names, lines);
	const first = count({});
	assert.equal(first.said.length, 3, 'the listing goes on overleaf inside its result');
	change.after(names, lines);
	return { first, ...count(then) };
}

/** The names of a listing's columns, each word in an element of its own as the highlighter writes them. */
function inWords(line) {
	const doc = line.ownerDocument;
	const word = (kind, text) => {
		const el = doc.createElement('span');
		el.setAttribute('class', `token ${kind}`);
		el.setAttribute('style', 'color: rgb(0, 0, 159);');
		el.appendChild(doc.createTextNode(text));
		return el;
	};
	line.childNodes[0].remove();
	for (const el of [word('plain', '| id '), word('operator', '|'), word('plain', ' name |')]) line.appendChild(el);
}

test('the head said again overleaf is marked as its line is now: a line highlighted since the last count is highlighted there too', () => {
	const { first, said, again } = headAfter({ after: (names) => names.classList.add(MARKED) });
	assert.deepEqual(first.said, ['', '', '']);
	assert.deepEqual(said, ['', MARKED, '']);
	assert.equal(again, false, 'the page is found out afresh');
	const off = headAfter({ before: (names) => names.classList.add(MARKED), after: (names) => names.classList.remove(MARKED) });
	assert.deepEqual([off.first.said, off.said], [['', MARKED, ''], ['', '', '']], 'and not where the mark is gone');
});

test('and so is every word in it: one that is of another kind now is said again as that kind', () => {
	const { first, inner, again } = headAfter({ before: inWords, after: (names) => names.querySelectorAll('span')[1].setAttribute('class', 'token keyword') });
	assert.equal(first.inner[1], 'token plain token operator token plain');
	assert.equal(inner[1], 'token plain token keyword token plain');
	assert.equal(again, false);
});

test('what prints nowhere makes no page anew: the colours of the screen\'s theme, another address', () => {
	assert.equal(headAfter({ after: () => {} }).again, true);
	const recoloured = (names) => names.querySelectorAll('span').forEach((word) => word.setAttribute('style', 'color: rgb(248, 248, 242);'));
	assert.equal(headAfter({ before: inWords, after: recoloured }).again, true, 'the theme of the other colour mode');
	assert.equal(headAfter({ before: inWords, after: recoloured }, { tone: 'dark' }).again, true, 'with the tone, as it comes');
	assert.equal(headAfter({ after: (names) => names.setAttribute('id', 'names') }).again, true);
});
