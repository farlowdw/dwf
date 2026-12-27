/**
 * heads-edges.test.mjs: the head of a table drawn in a listing (../measure/heads.js with css/print/_heads.scss),
 * the rule over a table that opens a sheet (the same file, with css/print/_tables.scss), the rules that end or
 * open a sheet, and the rules that are cut where a sheet ends (../measure/breaks.js). All of it is reached as
 * the settle reaches it: the piece at enter, then readBreaks() inside a layout, writeBreaks() after it and
 * repaintCuts() when all is read; the last tests of a part run settle() itself.
 * The layout is made by hand (t6-sheets.mjs): the tests say where each box and each line stands, or let pour()
 * lay a listing's lines by the print rules that tie them. What Chrome does with a head group and with a
 * picture's layers is the lab's print proof, not this file's.
 * Run with `node --test shared/lib/print/__tests__/heads-edges.test.mjs`.
 *
 * THE TESTS MARKED todo
 *   Each holds a promise of the engine's own comments that the engine does not keep; the mark says what
 *   happens instead. They run and fail without failing the file. When the engine is changed, take the mark off.
 *
 * HOW TO CHANGE IT
 *   A new kind of table gets its lines in "what is a table" and one listing in each of the two ways. A new
 *   thing at a sheet's edge gets a page in "the rules at a sheet's edge": place() it and its neighbours.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { cutPlan } from '../fit/code.js';
import { cutPaint, MARKS, planBreaks, readBreaks, repaintCuts, RULE_SEAM, writeBreaks } from '../measure/breaks.js';
import { HEAD_CLASS, headCount, headFor, kindOf, readHeads, TABLE_HEAD, TABLE_MARK, tableHeads, wholeTable, writeHeads } from '../measure/heads.js';
import { headsRepeat } from '../measure/paginate.js';
import { settle } from '../measure/settle.js';
import { MADE } from '../page.js';
import { FIT, piecesFor } from '../registry.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { laidView, linesOf, listing, on, place, pour, repeatsHeads, ROW, SHEET, sheetsApi } from './t6-sheets.mjs';

/** The stylesheet's partials and what puts them in order. */
const STYLES = new URL('../../../css/print/', import.meta.url);
const style = (name) => readFileSync(new URL(name, STYLES), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// ---------------------------------------------------------------- the lines of result sets

/** A result set as MySQL's client prints it: names `id` and `name`, `rows` rows; `ruled`: a rule between all rows. */
function mysql(rows, { names = ['id', 'name'], ruled = false } = {}) {
	const rule = '+-----+----------+';
	const line = (a, b) => `| ${String(a).padStart(3)} | ${String(b).padEnd(8)} |`;
	const body = Array.from({ length: rows }, (_, i) => line(i + 1, `row ${i + 1}`)).flatMap((row, i) => (ruled && i > 0 ? [rule, row] : [row]));
	return [rule, line(...names), rule, ...body, rule];
}

/** The same as psql prints it: no frame, a rule under the names. */
function psql(rows, { names = ['id', 'name'] } = {}) {
	return [` ${names[0].padEnd(3)} | ${names[1].padEnd(8)}`, '-----+----------', ...Array.from({ length: rows }, (_, i) => ` ${String(i + 1).padStart(3)} | row ${i + 1}`)];
}

/** Lines of plain words, of no table. */
const words = (count) => Array.from({ length: count }, (_, i) => `words ${i + 1}`);

/** The head lines said again before line `at` of `lines`, as text; null for none. */
function said(lines, at) {
	const head = headFor(lines.map(kindOf), at);
	return head && head.map((k) => lines[k]);
}

/** headFor() for every line. */
const saidAll = (lines) => lines.map((_, at) => headFor(lines.map(kindOf), at));

// ---------------------------------------------------------------- what is a table

test('a line of a listing is a rule, a row, a rule of psql\'s kind, a line that holds a bar, or nothing to a table', () => {
	const kinds = (...lines) => lines.map(kindOf);
	assert.deepEqual(kinds('+----+-------+', '+--+', '  +--+--+  ', '+-+-+\n'), ['rule', 'rule', 'rule', 'rule']);
	assert.deepEqual(kinds('| id | name |', '|    |      |', '  | 1 | a |  ', '| 1 | a |\n\n'), ['row', 'row', 'row', 'row']);
	assert.deepEqual(kinds('----+-------', '-----+-----+-----', '  --+--  ', '-+-\n'), ['psql', 'psql', 'psql', 'psql']);
	assert.deepEqual(kinds(' id | name', '| open at its end', 'open at its start |', ' 1 | a\n', '|'), ['bar', 'bar', 'bar', 'bar', 'bar']);
	assert.deepEqual(kinds('', '\n', '-------', '--', '+', '(3 rows)', '3 rows in set (0.00 sec)', '+--+ and words', '- -+- -', '+====+', 'SELECT 1;'), Array(11).fill(null));
});

test('the head is said again before every row below it: rule, names and rule as MySQL prints them, names and rule as psql does', () => {
	const framed = mysql(4);
	for (const at of [3, 4, 5, 6]) assert.deepEqual(said(framed, at), framed.slice(0, 3), `line ${at}`);
	const open = psql(4);
	for (const at of [2, 3, 4, 5]) assert.deepEqual(said(open, at), open.slice(0, 2), `line ${at}`);
});

test('no head is said again before a head\'s own lines, before a line of no table, or where there is no such line', () => {
	assert.deepEqual(saidAll(mysql(2)).slice(0, 3), [null, null, null]);
	assert.deepEqual(saidAll(psql(2)).slice(0, 2), [null, null]);
	const lines = ['SELECT * FROM t;', ...mysql(2), '2 rows in set', ''];
	const heads = saidAll(lines);
	assert.deepEqual([heads[0], heads[7], heads[8]], [null, null, null]);
	assert.equal(headFor(lines.map(kindOf), lines.length), null, 'past the last line');
	assert.equal(headFor([], 0), null, 'a listing with no line');
});

test('a rule between two rows stands for the head\'s closing rule, and the closing rule of the table gets no head', () => {
	const ruled = mysql(3, { ruled: true });
	assert.deepEqual(ruled.map(kindOf), ['rule', 'row', 'rule', 'row', 'rule', 'row', 'rule', 'row', 'rule']);
	assert.deepEqual(said(ruled, 4), ruled.slice(0, 2));
	assert.deepEqual(said(ruled, 6), ruled.slice(0, 2));
	assert.deepEqual(said(ruled, 5), ruled.slice(0, 3), 'a row after such a rule has the whole head');
	assert.equal(said(ruled, 8), null, 'a head over no rows');
	assert.equal(said([...ruled, '3 rows in set (0.00 sec)'], 8), null, 'and none for the count of rows under it');
	assert.equal(said([...ruled, ''], 8), null);
});

test('a table is found wherever it stands among other lines, and of two tables each row has its own table\'s head', () => {
	const first = mysql(2);
	const second = mysql(3, { names: ['no', 'city'] });
	const third = psql(2, { names: ['a', 'b'] });
	const lines = ['First:', ...first, 'Second:', ...second, '', ...third, '(2 rows)'];
	const at = (line) => lines.indexOf(line);
	const firstRow = at('First:') + 4;
	assert.deepEqual(said(lines, firstRow), first.slice(0, 3));
	const secondRow = at('Second:') + 4;
	assert.deepEqual(said(lines, secondRow), second.slice(0, 3));
	assert.deepEqual(said(lines, secondRow + 2), second.slice(0, 3));
	assert.equal(said(lines, secondRow + 3), null, 'the second table\'s closing rule');
	const names = lines.indexOf(third[0]);
	assert.deepEqual([said(lines, names), said(lines, names + 1)], [null, null]);
	assert.deepEqual(said(lines, names + 2), third.slice(0, 2));
});

test('lines that do not open as a table does have no head to say again', () => {
	const row = '| 1 | a |';
	const rule = '+---+---+';
	const none = (lines, message) => assert.deepEqual(saidAll(lines), lines.map(() => null), message);
	none([row, row, row, row], 'rows with no rule');
	none([row, row, rule, row, row], 'rows before the first rule');
	none([rule, rule, row, row], 'two rules first');
	none([rule, row, row, rule, row], 'names of two lines');
	none([rule, row, rule], 'a head and nothing else');
	none(['---+---', ' 1 | a', ' 2 | b'], 'a rule of psql\'s kind with no names over it');
	none(['---+---', '---+---', ' 1 | a'], 'two of them');
	none(['| a | b |', '|---|---|', '| 1 | 2 |'], 'a table of Markdown\'s');
});

test('the names of a table of psql\'s kind are the line right over its rule, whatever stands over them', () => {
	const table = psql(5);
	const query = 'db=# SELECT id, first || \' | \' || last AS name FROM person;';
	const lines = [query, ...table, '(5 rows)'];
	assert.equal(kindOf(query), 'bar', 'a query that holds a bar');
	assert.deepEqual(saidAll(lines).slice(0, 3), [null, null, null], 'none over the query, the names or the rule');
	for (const at of [3, 4, 5, 6, 7]) assert.deepEqual(said(lines, at), table.slice(0, 2), `line ${at}`);
	assert.equal(said(lines, 8), null, 'the count of rows');
	// (two lines that hold a bar over the rule: the lower one is the names)
	const odd = [' id | name', ' 1 | a', '---+---', ' 2 | b'];
	assert.deepEqual(saidAll(odd), [null, null, null, [1, 2]]);
});

test('of two tables of psql\'s kind that touch, each row has its own table\'s names', () => {
	const first = psql(3);
	const second = psql(3, { names: ['no', 'city'] });
	const lines = [...first, ...second];
	for (const at of [2, 3, 4]) assert.deepEqual(said(lines, at), first.slice(0, 2), `line ${at}`);
	assert.deepEqual([said(lines, 5), said(lines, 6)], [null, null], 'the second table\'s own names and rule');
	for (const at of [7, 8, 9]) assert.deepEqual(said(lines, at), second.slice(0, 2), `line ${at}`);
});

test('a table ruled between all its rows that the listing ends inside: the whole rows under its last rule are its rows', () => {
	const ruled = mysql(4, { ruled: true }).slice(0, -1);
	assert.deepEqual(ruled.map(kindOf).slice(-3), ['row', 'rule', 'row']);
	assert.deepEqual(said(ruled, ruled.length - 1), ruled.slice(0, 3), 'the last row');
	assert.deepEqual(said(ruled, ruled.length - 2), ruled.slice(0, 2), 'the rule over it stands between two rows');
	// (with no rule at all under the head: every line that holds a bar is a row)
	const open = [...mysql(3).slice(0, -1), '|   4 | open at its end'];
	for (const at of [3, 4, 5, 6]) assert.deepEqual(said(open, at), open.slice(0, 3), `line ${at}`);
});

test('a line that only holds a bar, right above a table, is no line of it: the table keeps its head', () => {
	// "A run of lines that are rules (+-----+-----+) and rows (| a | b |) whose first three are rule, row, rule."
	const table = mysql(5);
	const query = 'mysql> SELECT id, CONCAT(first, \'|\', last) AS name FROM person;';
	const lines = [query, ...table];
	assert.equal(kindOf(query), 'bar', 'neither a rule nor a row');
	assert.deepEqual(said(lines, 5), table.slice(0, 3));
});

test('a line that only holds a bar, right under a table, is no row of it: it gets no head, and neither does the closing rule', () => {
	const table = mysql(5);
	const lines = [...table, '-- id | name: one row for each person'];
	assert.equal(said(lines, table.length - 1), null, 'the closing rule: a head over no rows');
	assert.equal(said(lines, table.length), null, 'the line after the table');
});

test('of two tables that touch, each row has its own table\'s head, and the first table\'s closing rule has none', () => {
	const first = mysql(2);
	const second = mysql(2, { names: ['no', 'city'] });
	const lines = [...first, ...second];
	assert.deepEqual(said(lines, first.length + 3), second.slice(0, 3), 'the names over the second table\'s rows are its own');
	assert.equal(said(lines, first.length - 1), null, 'a head over no rows');
	assert.equal(said(lines, first.length), null, 'the second table\'s own first line');
});

test('a listing is one table when the table starts at its first line and at most two lines follow it', () => {
	const whole = (lines) => wholeTable(lines.map(kindOf));
	assert.equal(whole(mysql(9)), 3, 'MySQL\'s: the head is three lines');
	assert.equal(whole(mysql(9, { ruled: true })), 3);
	assert.equal(whole(psql(9)), 2, 'psql\'s: two');
	assert.equal(whole(['| id | name |', '---+---', ' 1 | a']), 2, 'names between bars over a rule of psql\'s kind');
	assert.equal(whole([...mysql(9), '9 rows in set (0.00 sec)']), 3, 'the count of rows');
	assert.equal(whole([...mysql(9), '9 rows in set (0.00 sec)', '']), 3, 'and an empty line');
	assert.equal(whole([...psql(9), '(9 rows)', '']), 2);
	assert.equal(whole([...mysql(9), '9 rows in set', '', 'Bye']), 0, 'three lines after it are a part of their own');
	assert.equal(whole(['mysql> SELECT 1;', ...mysql(9)]), 0, 'a line before it');
	assert.equal(whole(['', ...mysql(9)]), 0, 'an empty line before it too');
	assert.equal(whole([...mysql(4), '', ...mysql(4)]), 0, 'two tables');
	assert.equal(whole([...psql(4), ...psql(4)]), 0, 'two of psql\'s, with nothing between them');
	assert.equal(whole(words(12)), 0);
	assert.equal(whole([]), 0);
});

test('a listing that is a head and no rows is no table to repeat', () => {
	const whole = (lines) => wholeTable(lines.map(kindOf));
	assert.equal(whole(mysql(0).slice(0, 3)), 0);
	assert.equal(whole([...mysql(0).slice(0, 3), 'Empty set']), 0);
	assert.equal(whole(psql(0)), 0);
	assert.equal(whole([...psql(0), '(0 rows)']), 0);
	assert.equal(whole(mysql(0).slice(0, 2)), 0, 'not even a whole head');
	assert.equal(whole([' id | name', ' 1 | a']), 0, 'names with no rule');
});

test('lines that only hold a bar and follow a table\'s closing rule are no lines of it: more than two of them, and the listing is not one table', () => {
	// "every line from the first to the table's last is a line of the table (MySQL: rule, row, rule, then rows and
	// rules), and at most TABLE_TRAIL lines follow it"
	const flags = ['a|b: either', 'c|d: either', 'e|f: either', 'g|h: either', 'i|j: either'];
	assert.equal(wholeTable([...mysql(9), ...words(5)].map(kindOf)), 0, 'five lines of words after it');
	assert.equal(wholeTable([...mysql(9), ...flags].map(kindOf)), 0, 'five lines of words that hold a bar');
});

test('a listing of two tables that touch is not one table', () => {
	assert.equal(wholeTable([...mysql(4), ...mysql(9, { names: ['no', 'city'] })].map(kindOf)), 0);
});

test('a row with words after its last bar, and a row with a line break in a cell, are lines of their table', () => {
	const [rule, names, , row] = mysql(1);
	const noted = [rule, names, rule, row, `${row}  (90 + 0 + 0)`, '|   3 | first line', 'second line |', row, rule];
	assert.deepEqual(noted.map(kindOf).slice(4, 7), ['bar', 'bar', 'bar'], 'none of the three is a whole row');
	assert.equal(wholeTable(noted.map(kindOf)), 3);
	for (const at of [4, 5, 6, 7]) assert.deepEqual(said(noted, at), [rule, names, rule], `line ${at}`);
	assert.equal(said(noted, 8), null, 'the closing rule');
});

// ---------------------------------------------------------------- a listing that is one table

/**
 * A page that holds these blocks and nothing else, its ctx, and the page as text before anything was done. Its
 * browser repeats a table's head in columns, as Chrome does; `repeats: false` is one that does not.
 */
function page(blocks, { repeats = true, ...options } = {}) {
	const view = laidView();
	if (repeats) repeatsHeads(view);
	view.text.textContent = '';
	const put = blocks(view.doc);
	for (const block of put) view.text.appendChild(block);
	const ctx = view.contextFor({ paper: 'letter', holes: 'off', toc: 'off', ...options });
	return { ...view, ctx, put, before: pageText(view.doc) };
}

/** The text of each line of a listing as it stands. */
const textsOf = (block) => linesOf(block).map((line) => line.textContent);

test('a listing that is one table has its head lines in a group before the others, in their order, and is marked', () => {
	const lines = [...mysql(12), '12 rows in set (0.00 sec)'];
	const { doc, ctx, put, before, log } = page((d) => [listing(d, lines), listing(d, [...psql(12), '(12 rows)'])]);
	const [framed, open] = put;
	const own = linesOf(framed);
	tableHeads.apply(ctx);
	const code = framed.querySelector('code');
	const group = code.firstElementChild;
	assert.equal(group.localName, 'span');
	assert.equal(group.className, TABLE_HEAD);
	assertSame(group.children, own.slice(0, 3), 'the lines themselves, not copies');
	assertSame(code.children.slice(1), own.slice(3), 'the others stay where they were');
	assert.deepEqual(textsOf(framed), lines, 'no line lost, none said twice, the order kept');
	assert.equal(framed.getAttribute(TABLE_MARK), '');
	assert.ok(group.hasAttribute(MADE), 'the group is the edition\'s own');
	assert.deepEqual(open.querySelector(`.${TABLE_HEAD}`).children.map((line) => line.textContent), psql(0), 'psql\'s head is two lines');
	assert.equal(open.getAttribute(TABLE_MARK), '');
	assert.deepEqual(log.read().steps.filter((step) => step.name === 'fit:tableheads').map((step) => step.data), [{ tables: 2 }]);
	const { failed } = ctx.ledger.restore();
	assert.deepEqual(failed, []);
	assert.equal(pageText(doc), before, 'leaving the edition gives the listings back to the letter');
});

test('only a listing that can break is given a head group: one of twelve lines or more', () => {
	const { ctx, put } = page((d) => [listing(d, mysql(7)), listing(d, mysql(8)), listing(d, psql(9)), listing(d, psql(10))]);
	assert.deepEqual(put.map((block) => linesOf(block).length), [11, 12, 11, 12]);
	tableHeads.apply(ctx);
	assert.deepEqual(put.map((block) => block.hasAttribute(TABLE_MARK)), [false, true, false, true]);
	assert.deepEqual(put.map((block) => block.querySelectorAll(`.${TABLE_HEAD}`).length), [0, 1, 0, 1]);
});

test('twelve lines are the least a listing can break at, as six lines stay together at either end', () => {
	// (heads.js > TABLE_LINES says so of fit/code.js > cutPlan: when the ties move or change, both want looking at)
	const open = (lines) => {
		const { held } = cutPlan(Array(lines).fill(true));
		return Array.from({ length: lines - 1 }, (_, at) => at).filter((at) => !held.includes(at));
	};
	assert.deepEqual(open(11), [], 'eleven lines: no place where a cut may fall');
	assert.deepEqual(open(12), [5], 'twelve: one, after the sixth');
});

test('a listing with line numbers, with other lines before its table, with three after it, or with no table is left alone', () => {
	const blocks = (d) => [listing(d, mysql(12), { numbered: true }), listing(d, ['mysql> SELECT * FROM t;', ...mysql(12)]), listing(d, [...mysql(12), '', 'Bye', '']), listing(d, words(20)), listing(d, [])];
	const { doc, ctx, before, log } = page(blocks);
	tableHeads.apply(ctx);
	assert.equal(ctx.ledger.size, 0);
	assert.equal(pageText(doc), before);
	assert.deepEqual(log.read().steps.find((step) => step.name === 'fit:tableheads').data, { tables: 0 });
});

test('where the count is not exact no listing is touched: the head\'s repeat would not be in the estimate', () => {
	const { doc, ctx, before, log } = page((d) => [listing(d, mysql(20))]);
	tableHeads.apply({ ...ctx, caps: { ...ctx.caps, exactCount: false } });
	assert.equal(pageText(doc), before);
	assert.equal(ctx.ledger.size, 0);
	assert.deepEqual(log.read().steps.find((step) => step.name === 'fit:tableheads').data, { tables: 0 });
});

test('a browser that repeats no head in the count\'s columns gets no head group: the count would lack the lines that paper says again', () => {
	// "only where the count is exact: there the head's repeat is the same in the count and on paper"
	const { ctx, put } = page((d) => [listing(d, mysql(60))], { repeats: false });
	assert.equal(ctx.caps.exactCount, true);
	assert.equal(headsRepeat(ctx), false);
	tableHeads.apply(ctx);
	pour(put[0], { top: SHEET - 10 * ROW });
	round(ctx);
	assert.equal(headCount(ctx), 2, 'copies say it on the two sheets the listing runs onto, in the count too');
});

test('a head group that cannot be finished is taken back whole: the page is as it was, the listing before it too', () => {
	const { doc, ctx, put, before, log } = page((d) => [listing(d, mysql(12)), listing(d, mysql(14))]);
	const [, second] = put;
	second.refuses = (name) => name === TABLE_MARK;
	assert.equal(ctx.safe(tableHeads.id, () => tableHeads.apply(ctx), 'left'), 'left');
	assert.equal(ctx.ledger.size, 0);
	assert.equal(pageText(doc), before);
	assert.deepEqual(log.read().issues.map((issue) => issue.code), ['failed:tableheads']);
});

test('the head group is made through the ledger, which tells of every step before it is taken', () => {
	const { doc, ctx, before } = page((d) => [listing(d, mysql(12))]);
	const seen = [];
	ctx.ledger.watch(() => seen.push(pageText(doc)));
	tableHeads.apply(ctx);
	assert.equal(seen[0], before, 'told while the page is still as it was');
	assert.equal(seen.length, ctx.ledger.size, 'once for each change on record');
	assert.equal(ctx.ledger.size, 5, 'the group, three lines moved into it, the mark');
});

test('the piece runs after the listings are fitted, and a site can switch it off by its name', () => {
	assert.equal(tableHeads.id, 'tableheads');
	const ids = (config) => piecesFor(config).fit.map((piece) => piece.id);
	const all = ids({});
	assert.ok(FIT.includes(tableHeads));
	assert.ok(all.indexOf('code') >= 0 && all.indexOf('code') < all.indexOf('tableheads'), all.join(' '));
	assert.equal(ids({ forms: { tableheads: false } }).includes('tableheads'), false);
});

test('the stylesheet makes a marked listing a table with a head group, and holds each copy to the line after it', () => {
	const css = style('_heads.scss');
	const rule = (selector) => {
		const found = css.split('}').map((part) => part.split('{')).find(([names]) => names && names.trim() === selector);
		assert.ok(found, `the rule ${selector}`);
		return found[1].split(';').map((one) => one.trim()).filter(Boolean);
	};
	const block = 'html[data-pe] .theme-code-block';
	assert.ok(rule(`${block}[${TABLE_MARK}] pre code`).includes('display: table !important'));
	const group = rule(`${block}[${TABLE_MARK}] .${TABLE_HEAD}`);
	assert.ok(group.includes('display: table-header-group') && group.includes('break-inside: avoid'), 'what makes the browser say a head again');
	const copy = rule(`${block} .token-line.${HEAD_CLASS}.${HEAD_CLASS}`);
	assert.deepEqual(copy, ['break-after: avoid !important', 'break-before: auto !important']);
	const sheet = readFileSync(new URL('../print-edition.scss', STYLES), 'utf8');
	const at = (name) => sheet.search(new RegExp(`@use ['"]print/${name}['"]`));
	assert.ok(at('code') >= 0 && at('code') < at('heads'), 'after the rules of a listing\'s lines');
});

// ---------------------------------------------------------------- a table among other lines: the copies

/** One look of the rounds at the page as it stands, and what it writes. */
function round(ctx, { plan = planBreaks(ctx), still = false, later = null, sheets = 3 } = {}) {
	const seen = readBreaks(ctx, plan, sheetsApi({ sheets }), still);
	return { plan, seen, ...writeBreaks(ctx, plan, seen, still, later) };
}

/** Lays a listing so that its first `lines` lines stand on the first sheet; fails if its ties do not let it. */
function cutAfter(block, lines) {
	const sheets = pour(block, { top: SHEET - lines * ROW });
	assert.equal(sheets.indexOf(1), lines, `the listing can be cut after ${lines} lines`);
	return sheets;
}

/** What stands right before a line: the copies of head lines, as text, the first of them first. */
function copiesBefore(line) {
	const found = [];
	for (let one = line.previousElementSibling; one && one.classList.contains(HEAD_CLASS); one = one.previousElementSibling) found.unshift(one.textContent);
	return found;
}

test('a line the edition leaves out is no line of a listing: a directive between two rows parts no table, a blank line still does', () => {
	const table = mysql(12);
	const directive = '-- highlight-next-line';
	const parted = [...table.slice(0, 7), directive, ...table.slice(7), '12 rows in set'];
	const noted = [...psql(12), '', ' a | b: a note', ' c | d: another', ' e | f: a third'];
	const { ctx, put } = page((d) => [listing(d, parted), listing(d, parted), listing(d, noted)]);
	const [shown, left, blank] = put;
	linesOf(left)[7].setAttribute('data-pe-hide', 'directive');
	linesOf(blank)[14].setAttribute('data-pe-hide', 'blank');
	tableHeads.apply(ctx);
	assert.equal(shown.hasAttribute(TABLE_MARK), false, 'a line of words between two rows: two parts, no one table');
	assert.equal(left.hasAttribute(TABLE_MARK), true, 'left out, it parts nothing');
	assert.deepEqual(left.querySelector(`.${TABLE_HEAD}`).children.map((line) => line.textContent), table.slice(0, 3));
	assert.equal(blank.hasAttribute(TABLE_MARK), false, 'a blank line taken out still ends the table: three lines follow it');
});

test('through the rounds: a row under a directive that is left out has its table\'s head said again', () => {
	const table = mysql(20);
	const lines = [...words(2), ...table.slice(0, 8), '-- highlight-next-line', ...table.slice(8), '20 rows in set'];
	const { ctx, put } = page((d) => [listing(d, lines), listing(d, lines)]);
	const [shown, left] = put;
	linesOf(left)[10].setAttribute('data-pe-hide', 'directive');
	const own = linesOf(left);
	cutAfter(shown, 12);
	cutAfter(left, 12);
	const { seen } = round(ctx);
	assertSame(Array.from(seen.heads.keys()), [own[12]], 'the row that opens the sheet in the listing whose directive is left out; none where it shows');
	assertSame(seen.heads.get(own[12]), own.slice(2, 5));
});

test('a listing in one piece costs one read for its heads and one for its frame: its lines are never asked where they stand', () => {
	const { ctx, put, before, doc } = page((d) => [listing(d, [...words(3), ...mysql(12)])]);
	const [block] = put;
	pour(block);
	const { seen, changed } = round(ctx);
	assert.equal(seen.heads.size, 0);
	assert.equal(seen.frames.size, 0);
	assert.equal(changed, 0);
	// (its pieces, asked once by readHeads and once by frameEnds: a microsecond each on a real page, by test on
	// 44 listings; the lines, hundreds a listing, are what must not be asked)
	assert.equal(block.asked, 2);
	assert.deepEqual(linesOf(block).filter((line) => line.asked), []);
	assert.equal(pageText(doc), before);
});

test('where a listing is cut inside a table\'s body, copies of the head lines stand before the line that opens the sheet', () => {
	const table = mysql(20);
	const { ctx, put, doc, before } = page((d) => [listing(d, [...words(2), ...table, '20 rows in set'])]);
	const [block] = put;
	const own = linesOf(block);
	cutAfter(block, 12);
	const { seen, changed, marks } = round(ctx);
	assertSame(Array.from(seen.heads.keys()), [own[12]], 'the one line that opens a later sheet');
	assertSame(seen.heads.get(own[12]), own.slice(2, 5));
	assert.equal(changed, 1, 'one group: it moves what follows');
	assert.deepEqual(copiesBefore(own[12]), table.slice(0, 3));
	assert.equal(headCount(ctx), 1);
	assert.deepEqual(marks.map((mark) => [mark.mark, mark.why]), [[HEAD_CLASS, 'a sheet opens here inside a table: its head is said again']]);
	assert.deepEqual(textsOf(block).filter((_, i) => i < 12 || i > 14), own.map((line) => line.textContent), 'the listing\'s own lines are as they were');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'leaving the edition takes the copies away');
});

test('a copy is the line as it stands with its class and marks, hidden from a screen reader, with no id in it', () => {
	const { ctx, put, doc } = page((d) => [listing(d, [...words(3), ...mysql(20)])]);
	const [block] = put;
	const own = linesOf(block);
	own[4].setAttribute('id', 'names');
	own[4].setAttribute('class', 'token-line theme-code-block-highlighted-line');
	own[4].setAttribute('data-pe-wraps', '');
	own[4].firstElementChild.setAttribute('id', 'word');
	own[4].firstElementChild.setAttribute('style', 'color: teal;');
	cutAfter(block, 10);
	round(ctx);
	const copies = block.querySelectorAll(`.${HEAD_CLASS}`);
	assert.equal(copies.length, 3);
	const [, names] = copies;
	assert.notEqual(names, own[4]);
	assert.deepEqual(Array.from(names.classList), ['token-line', 'theme-code-block-highlighted-line', HEAD_CLASS]);
	assert.equal(names.getAttribute('data-pe-wraps'), '');
	assert.equal(names.firstElementChild.getAttribute('style'), 'color: teal;');
	assert.equal(names.textContent, own[4].textContent);
	for (const copy of copies) {
		assert.equal(copy.getAttribute('aria-hidden'), 'true');
		assert.ok(copy.hasAttribute(MADE), 'the edition\'s own');
		assert.equal(copy.hasAttribute('id') || copy.querySelectorAll('[id]').length > 0, false);
	}
	assertSame(doc.getElementById('names'), own[4], 'an address into the page still finds the line itself');
	assertSame(doc.getElementById('word'), own[4].firstElementChild);
	assert.equal(own[4].classList.contains(HEAD_CLASS), false, 'the line itself is not marked');
});

test('a listing cut right after a table\'s head has the head said again before the first row', () => {
	const { ctx, put } = page((d) => [listing(d, [...words(3), ...mysql(20)])]);
	const [block] = put;
	const own = linesOf(block);
	cutAfter(block, 6);
	assert.equal(own[6].textContent.includes('row 1 '), true, 'the first row opens the sheet');
	assert.equal(round(ctx).changed, 1);
	assert.deepEqual(copiesBefore(own[6]), mysql(0).slice(0, 3));
});

test('a listing cut inside a table\'s head, before the table, or after it has no head said again', () => {
	const cuts = [
		['at the head\'s closing rule', [...words(4), ...mysql(20)], 6],
		['at the names', [...words(5), ...mysql(20)], 6],
		['at the table\'s first rule', [...words(6), ...mysql(20)], 6],
		['before the table', [...words(12), ...mysql(20)], 8],
		['at the table\'s closing rule', [...mysql(9), ...words(8)], 12],
		['at the line after the table', [...mysql(9), ...words(8)], 13],
		['further down', [...mysql(9), ...words(12)], 16],
		['at psql\'s rule', [...words(5), ...psql(20)], 6],
	];
	for (const [where, lines, after] of cuts) {
		const { ctx, put, doc, before } = page((d) => [listing(d, lines)]);
		cutAfter(put[0], after);
		assert.equal(round(ctx).changed, 0, where);
		assert.equal(headCount(ctx), 0, where);
		assert.equal(pageText(doc), before, where);
	}
});

test('a rule between two rows that opens a sheet gets the head without its closing rule', () => {
	const { ctx, put } = page((d) => [listing(d, [...words(2), ...mysql(12, { ruled: true }), '12 rows in set'])]);
	const [block] = put;
	const own = linesOf(block);
	cutAfter(block, 10);
	assert.equal(kindOf(own[10].textContent), 'rule');
	assert.equal(round(ctx).changed, 1);
	assert.deepEqual(copiesBefore(own[10]), mysql(0).slice(0, 2));
});

test('a listing over several sheets has the head said again on every sheet its table runs onto, from one look', () => {
	const { ctx, put } = page((d) => [listing(d, [...words(3), ...mysql(120)])]);
	const [block] = put;
	const own = linesOf(block);
	const sheets = pour(block, { top: SHEET - 10 * ROW });
	assert.equal(Math.max(...sheets), 3);
	const { seen, changed } = round(ctx);
	const opens = [1, 2, 3].map((sheet) => own[sheets.indexOf(sheet)]);
	assertSame(Array.from(seen.heads.keys()), opens);
	assert.equal(changed, 3);
	assert.equal(headCount(ctx), 3);
	for (const line of opens) assert.deepEqual(copiesBefore(line), mysql(0).slice(0, 3));
});

test('of two tables in one listing, each cut says the head of its own table again', () => {
	const first = mysql(20);
	const second = psql(60, { names: ['no', 'city'] });
	const { ctx, put } = page((d) => [listing(d, [...first, '20 rows in set', '', ...second, '(60 rows)'])]);
	const [block] = put;
	const own = linesOf(block);
	const sheets = pour(block, { top: SHEET - 12 * ROW });
	assert.deepEqual([sheets.indexOf(1), sheets.indexOf(2)], [12, 57]);
	assert.equal(round(ctx).changed, 2);
	assert.deepEqual(copiesBefore(own[12]), first.slice(0, 3));
	assert.deepEqual(copiesBefore(own[57]), second.slice(0, 2));
});

test('a listing with line numbers, on a landscape sheet, or with no table in it gets no copies', () => {
	const lines = [...words(3), ...mysql(20)];
	const { ctx, put, doc, before } = page((d) => [
		listing(d, lines, { numbered: true }),
		h(d, 'div', { class: 'pe-land', [MADE]: '' }, h(d, 'div', { class: 'pe-land-body', [MADE]: '' }, listing(d, lines))),
		listing(d, words(24)),
		listing(d, ['| a | b |', '|---|---|', ...Array(20).fill('| 1 | 2 |')]),
	]);
	const blocks = [put[0], put[1].querySelector('.theme-code-block'), put[2], put[3]];
	for (const block of blocks) cutAfter(block, 10);
	const { plan, changed } = round(ctx);
	assert.equal(plan.listings.length, 4, 'all four were looked at');
	assert.equal(changed, 0);
	assert.equal(pageText(doc), before);
});

test('a listing whose head the browser repeats gets no copies; without its head group (the piece switched off) it does', () => {
	const { ctx, put } = page((d) => [listing(d, mysql(20)), listing(d, mysql(20))]);
	const [grouped, plain] = put;
	const own = linesOf(plain);
	plain.classList.remove('theme-code-block'); // (this one is not seen by the piece)
	tableHeads.apply(ctx);
	plain.classList.add('theme-code-block');
	assert.deepEqual(put.map((block) => block.hasAttribute(TABLE_MARK)), [true, false]);
	cutAfter(grouped, 10);
	cutAfter(plain, 10);
	assert.equal(round(ctx).changed, 1);
	assert.equal(grouped.querySelectorAll(`.${HEAD_CLASS}`).length, 0, 'its head would stand there twice');
	assert.deepEqual(copiesBefore(own[10]), mysql(0).slice(0, 3));
});

test('the same sheets again write nothing: the copies are no lines of the table, and those that stand are left', () => {
	const { ctx, put, doc } = page((d) => [listing(d, [...words(3), ...mysql(60)])]);
	const [block] = put;
	const lay = () => pour(block, { top: SHEET - 10 * ROW });
	lay();
	const plan = planBreaks(ctx);
	assert.equal(round(ctx, { plan }).changed, 2);
	// (The copies take room: the second cut comes three lines earlier now.)
	lay();
	assert.equal(round(ctx, { plan }).changed, 2, 'the second group goes, and stands three lines higher');
	assert.equal(headCount(ctx), 2);
	lay();
	const size = ctx.ledger.size;
	const text = pageText(doc);
	const still = round(ctx, { plan });
	assert.deepEqual([still.changed, still.marks.length, ctx.ledger.size - size], [0, 0, 0]);
	assert.equal(pageText(doc), text);
	// (A plan of its own, as the settle numbers the sheets more than once: the copies are found in the page.)
	assert.equal(round(ctx).changed, 0);
	assert.equal(pageText(doc), text);
});

test('when the sheet breaks at another line the copies go from the old one and stand before the new one', () => {
	const { ctx, put, doc, before } = page((d) => [listing(d, [...words(3), ...mysql(30)])]);
	const [block] = put;
	const own = linesOf(block);
	cutAfter(block, 10);
	round(ctx);
	assert.deepEqual(copiesBefore(own[10]), mysql(0).slice(0, 3));
	// (What stands above the listing grew by two lines: the sheet now breaks before line 8.)
	pour(block, { top: SHEET - 8 * ROW });
	const moved = round(ctx);
	assert.equal(moved.changed, 2, 'one group taken away, one put in');
	assert.deepEqual(moved.marks.map((mark) => mark.mark), [`-${HEAD_CLASS}`, HEAD_CLASS]);
	assert.deepEqual(copiesBefore(own[10]), []);
	assert.deepEqual(copiesBefore(own[8]), mysql(0).slice(0, 3));
	// (And by so much that the listing starts on the next sheet, whole.)
	pour(block, { sheet: 1 });
	const gone = round(ctx);
	assert.equal(gone.changed, 1);
	assert.deepEqual(gone.marks.map((mark) => mark.why), ['no sheet opens at this line of the listing any more']);
	assert.equal(headCount(ctx), 0);
	assert.equal(pageText(doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a still round leaves the copies as they are, whatever the sheets have become', () => {
	const { ctx, put, doc } = page((d) => [listing(d, [...words(3), ...mysql(30)])]);
	const [block] = put;
	cutAfter(block, 10);
	round(ctx);
	const text = pageText(doc);
	pour(block, { top: SHEET - 8 * ROW });
	const { seen, changed } = round(ctx, { still: true });
	assert.equal(seen.heads, undefined, 'not read');
	assert.equal(changed, 0);
	assert.equal(pageText(doc), text);
});

test('copies that no line follows any more are taken away', () => {
	const { ctx, put } = page((d) => [listing(d, [...words(3), ...mysql(20)])]);
	const [block] = put;
	const own = linesOf(block);
	cutAfter(block, 10);
	round(ctx);
	for (const line of own.slice(10)) ctx.ledger.remove(line);
	const notes = [];
	const changed = writeHeads(ctx, new Map(), (el, mark) => notes.push([el, mark]));
	assert.equal(changed, 1);
	assert.equal(headCount(ctx), 0);
	assertSame(notes.map(([el]) => el), [block.querySelector('code')], 'told of the box they stood in');
});

test('a line with no box is passed over: the line after it is compared with the last one that has a box', () => {
	const { ctx, put } = page((d) => [listing(d, [...words(3), ...mysql(20)])]);
	const [block] = put;
	const own = linesOf(block);
	cutAfter(block, 10);
	place(own[10]);
	const wanted = readHeads(ctx, planBreaks(ctx), sheetsApi());
	assertSame(Array.from(wanted.keys()), [own[11]]);
});

test('headCount counts groups of copies, not lines, in every listing of the page', () => {
	const { ctx, put } = page((d) => [listing(d, [...words(3), ...mysql(60)]), listing(d, [...words(3), ...psql(20)])]);
	assert.equal(headCount(ctx), 0);
	pour(put[0], { top: SHEET - 10 * ROW });
	cutAfter(put[1], 10);
	assert.equal(round(ctx).changed, 3);
	assert.equal(headCount(ctx), 3);
	assert.equal(ctx.text.querySelectorAll(`.${HEAD_CLASS}`).length, 8);
});

test('where the count is not exact the rounds look at no listing and at no rule', () => {
	const { ctx, put, doc, before } = page((d) => [listing(d, [...words(3), ...mysql(20)]), h(d, 'hr')]);
	cutAfter(put[0], 10);
	place(put[1], on(2, 0, 5));
	const rough = { ...ctx, caps: { ...ctx.caps, exactCount: false } };
	const { plan, seen, changed } = round(rough);
	assert.deepEqual([plan.listings, plan.rules], [[], []]);
	assert.equal(seen.heads, undefined);
	assert.equal(changed, 0);
	assert.equal(pageText(doc), before);
});

/**
 * A measure in place of paginate.js's, on a page laid out afresh by `lay()` at each call, as a browser lays it
 * out: `lay` returns how many sheets there are. `calls` holds what `look()` saw at each measure.
 */
function measureBy(lay, look = () => null) {
	const calls = [];
	const measure = (ctx, { read } = {}) => {
		const sheets = lay();
		calls.push(look());
		const answer = read ? read(sheetsApi({ sheets })) : undefined;
		const perSheet = Array.from({ length: sheets }, () => ({ used: SHEET }));
		return { exact: true, paper: ctx.options.paper, textArea: { w: 600, h: SHEET }, sheets, blocks: [], perSheet, headings: new Map(), shrink: 1, ms: 0, answer };
	};
	return { measure, calls };
}

test('through the settle: the copies move the lines after them and the rounds come to rest with a head on every sheet', () => {
	const { ctx, put, doc, before } = page((d) => [listing(d, [...words(4), ...mysql(200), '200 rows in set'])]);
	const [block] = put;
	const own = linesOf(block);
	const lay = () => Math.max(...pour(block, { top: SHEET - 9 * ROW })) + 1;
	const { measure, calls } = measureBy(lay, () => headCount(ctx));
	const result = settle(ctx, { measure });
	assert.equal(result.converged, true);
	assert.equal(result.sheets, 6);
	assert.equal(result.heads, 5, 'said again on every sheet after the first');
	assert.ok(result.rounds <= 4, `${result.rounds} rounds`);
	lay();
	const sheets = own.map((line) => Math.floor(line.rects[0].left / 1000));
	for (let sheet = 1; sheet < 6; sheet += 1) assert.deepEqual(copiesBefore(own[sheets.indexOf(sheet)]), mysql(0).slice(0, 3), `sheet ${sheet + 1}`);
	const once = pageText(doc);

	// Settled again from the notes: the same page.
	const again = settle(ctx, { measure });
	assert.equal(again.again, true);
	assert.equal(again.heads, 5);
	assert.equal(pageText(doc), once);

	// Settled afresh: every copy is taken away before the first look, and the same ones come back.
	calls.length = 0;
	const afresh = settle(ctx, { measure, again: false });
	assert.equal(calls[0], 0, 'the next settle starts without a copy');
	assert.equal(afresh.heads, 5);
	assert.equal(pageText(doc), once);

	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

/**
 * Settles a page that holds one listing of these lines, `above` lines down its first sheet: the settle's result,
 * and the lines, by number, that end up with other copies before them than their place on the sheets asks for.
 */
function settledListing(lines, above) {
	const { ctx, put } = page((d) => [listing(d, lines)]);
	const [block] = put;
	const own = linesOf(block);
	const lay = () => Math.max(...pour(block, { top: above * ROW })) + 1;
	const result = settle(ctx, { measure: measureBy(lay).measure });
	lay();
	const sheets = own.map((line) => Math.floor(line.rects[0].left / 1000));
	const kinds = lines.map(kindOf);
	const wrong = lines.flatMap((_, i) => {
		const head = i > 0 && sheets[i] > sheets[i - 1] ? headFor(kinds, i) : null;
		const wanted = head ? head.map((k) => lines[k]) : [];
		return isDeepStrictEqual(copiesBefore(own[i]), wanted) ? [] : [i];
	});
	return { result, wrong };
}

test('through the settle: wherever a listing starts and however long it is, the copies come to rest and miss no sheet', () => {
	for (const rows of [9, 40, 43, 90]) {
		for (const lead of [3, 7]) {
			for (let above = 0; above <= 44; above += 4) {
				const { result, wrong } = settledListing([...words(lead), ...mysql(rows), ...words(6)], above);
				assert.deepEqual([result.converged, wrong], [true, []], `${rows} rows after ${lead} lines, ${above} lines down the sheet`);
			}
		}
	}
});

test('through the settle: a table ruled between all its rows comes to rest too, its head of two lines or of three by the line that opens the sheet', () => {
	for (const rows of [30, 60, 90]) {
		for (let above = 0; above <= 44; above += 4) {
			const { result, wrong } = settledListing([...words(4), ...mysql(rows, { ruled: true })], above);
			assert.deepEqual([result.converged, wrong], [true, []], `${rows} rows, ${above} lines down the sheet`);
		}
	}
});

test('through the settle: a table ruled between all its rows comes to rest also where it takes ten sheets', { todo: 'a limit, written down in heads.js (A LIMIT): each round puts about one more sheet right, as a head of two lines or of three moves every line after it to the other kind of line; from about nine sheets on the rounds run out (settle.js > SETTLE_PASSES). No listing of the sites is such a table' }, () => {
	const { result, wrong } = settledListing([...words(4), ...mysql(200, { ruled: true })], 6);
	assert.deepEqual([result.converged, wrong], [true, []]);
});

// ---------------------------------------------------------------- the rule over a table that opens a sheet

/** How far above its sheet's edge a table stands where the browser kept its margin of -2pt, as Chrome lays it out. */
const RISE = 2.67;

/** A page of tables, each where its rects say (see place()); `put` holds them in order. */
const tablesPage = (...places) => page((d) => places.map((rects) => place(h(d, 'table', {}, h(d, 'tbody', {}, h(d, 'tr', {}, h(d, 'td', {}, 'a cell')))), ...rects)));

const isClear = (table) => table.hasAttribute(MARKS.clear);

test('a table that starts above the edge of the sheet it opens is marked, and no other: its rule lay on the edge', () => {
	const { ctx, put, doc, before } = tablesPage(
		[on(0, -RISE, 200)], // (the first sheet: there is none before it to show the rule)
		[on(1, -RISE, 300)], // behind a break that is asked for
		[on(1, 320, 700)],
		[on(2, 0, 300)], // brought over by the flow, its margin dropped
		[on(2, 320, SHEET), on(3, 0, 200)], // cut
		[on(4, -RISE, SHEET), on(5, 0, 90)], // both
		[], // not printed
	);
	const { changed, marks } = round(ctx, { sheets: 6 });
	assert.deepEqual(put.map(isClear), [false, true, false, false, false, true, false]);
	assert.equal(changed, 2, 'each moves what follows it: the rounds look again');
	assert.deepEqual(marks.map((mark) => [mark.mark, mark.why]), Array(2).fill([MARKS.clear, 'it opens a sheet, and its rule lay on the edge']));
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'leaving the edition takes the marks away');
});

test('a marked table is not marked again, and keeps its mark where a later round finds it lower: no two rounds give it and take it by turns', () => {
	const { ctx, put, doc } = tablesPage([on(1, -RISE, 300)], [on(2, -RISE, 300)]);
	const [first, second] = put;
	assert.equal(round(ctx).changed, 2);
	place(first, on(1, 0, 303));
	place(second, on(1, 320, 623));
	const text = pageText(doc);
	const size = ctx.ledger.size;
	const next = round(ctx);
	assert.deepEqual([next.changed, next.marks.length, ctx.ledger.size - size], [0, 0, 0]);
	assert.equal(pageText(doc), text);
	// (and one that no rule can bring down is asked for once, not at every round)
	place(first, on(1, -RISE, 300));
	assert.equal(round(ctx).changed, 0);
});

test('a still round marks no table, and neither does one whose count is not exact', () => {
	const { ctx, doc, before } = tablesPage([on(1, -RISE, 300)]);
	assert.equal(round(ctx, { still: true }).changed, 0);
	assert.equal(round({ ...ctx, caps: { ...ctx.caps, exactCount: false } }).changed, 0);
	assert.equal(pageText(doc), before);
});

test('through the settle: the table stands clear of the edge in the count itself, and a page made again from its notes has the mark', () => {
	const { ctx, put, doc, before } = tablesPage([on(0, 40, 300)], [on(1, -RISE, 300)]);
	const [, table] = put;
	const lay = () => {
		place(table, isClear(table) ? on(1, 0, 300 + RISE) : on(1, -RISE, 300));
		return 2;
	};
	const { measure, calls } = measureBy(lay, () => isClear(table));
	const result = settle(ctx, { measure });
	assert.deepEqual([result.converged, result.sheets], [true, 2]);
	assert.equal(calls[calls.length - 1], true, 'the last measure, which describes the sheets, has it');
	const once = pageText(doc);
	assert.equal(isClear(table), true);
	const again = settle(ctx, { measure });
	assert.equal(again.again, true);
	assert.equal(pageText(doc), once);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('the stylesheet: a table stands 2pt higher under 2pt of clear border, and a marked one has the border alone', () => {
	const rules = style('_tables.scss').split('}').map((part) => part.split('{')).filter(([, body]) => body);
	const said = (selector) => rules.filter(([names]) => names.trim() === selector).map(([, body]) => body.split(';').map((one) => one.trim()).filter(Boolean));
	const table = 'html[data-pe] .theme-doc-markdown table';
	const [own] = said(table);
	assert.ok(own.includes('margin-top: -2pt !important') && own.includes('border-top: 2pt solid transparent !important'), 'the two are of one size');
	assert.ok(own.indexOf('margin-top: -2pt !important') > own.findIndex((one) => one.startsWith('margin:')), 'the margin on top is said last');
	assert.deepEqual(said(`${table}[${MARKS.clear}]`), [['margin-top: 0 !important']], 'as strong as the rule it answers, and its selector is stronger');
});

// ---------------------------------------------------------------- the rules at a sheet's edge

/**
 * A page of paragraphs and rules: each entry is [tag, ...rects]; `put` holds the elements by their order. The tag
 * 'end' is the references' block, whose label stands at the top of its first piece.
 */
function rulesPage(...entries) {
	const references = (d, rects) => {
		const label = h(d, 'div', { class: 'pe-end-title' }, 'References');
		const [first] = rects;
		if (first) place(label, { ...first, bottom: first.top + 24, height: 24 });
		return h(d, 'section', { class: 'pe-end', [MADE]: '' }, label, h(d, 'ol', {}, h(d, 'li', {}, 'An entry')));
	};
	return page((d) => entries.map(([tag, ...rects]) => place(tag === 'end' ? references(d, rects) : h(d, tag, {}, tag === 'hr' ? null : 'Words.'), ...rects)));
}

/** The mark a rule would get on the page as it is laid out. */
function edgeOf(ctx, rule) {
	const plan = planBreaks(ctx);
	return readBreaks(ctx, plan, sheetsApi(), false).edges.get(rule) || null;
}

test('a rule that opens a sheet is marked head, one that ends a sheet foot, and one in the middle of a sheet not at all', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 400)], ['hr', on(0, 420, 425)], ['p', on(0, 440, 880)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 860)], ['hr', on(1, 880, 885)], ['p', on(2, 0, 100)]);
	assert.deepEqual([put[1], put[3], put[5]].map((rule) => edgeOf(ctx, rule)), [null, 'head', 'foot']);
});

test('whether a rule stands at a sheet\'s edge is told by what stands around it, not by how far down the sheet it is', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 40, 45)], ['p', on(1, 60, 200)], ['hr', on(1, 895, 900)], ['p', on(1, 900, 900), on(2, 0, 100)]);
	assert.equal(edgeOf(ctx, put[1]), 'head', 'its own space above it is nothing over it');
	assert.equal(edgeOf(ctx, put[3]), null, 'what follows it starts on its sheet');
});

test('a rule that is the first or the last thing of the text, on a page of one sheet, gets no mark', () => {
	const { ctx, put } = rulesPage(['hr', on(0, 0, 5)], ['p', on(0, 20, 100)], ['hr', on(0, 120, 125)]);
	assert.deepEqual([edgeOf(ctx, put[0]), edgeOf(ctx, put[2])], [null, null]);
});

test('a rule alone on its sheet is at its head', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(2, 0, 100)]);
	assert.equal(edgeOf(ctx, put[1]), 'head');
});

test('the references that open a sheet are marked head; at a sheet\'s foot or in its middle they are not marked', () => {
	const head = rulesPage(['p', on(0, 0, 900)], ['end', on(1, 0, 200)]);
	assert.equal(edgeOf(head.ctx, head.put[1]), 'head');
	const two = rulesPage(['p', on(0, 0, 900)], ['end', on(1, 0, 900)], ['end', on(2, 0, 200)]);
	assert.deepEqual([edgeOf(two.ctx, two.put[1]), edgeOf(two.ctx, two.put[2])], ['head', 'head'], 'the works cited and the links\' addresses, each on a sheet of its own');
	const middle = rulesPage(['p', on(0, 0, 400)], ['end', on(0, 420, 900)], ['p', on(1, 0, 40)]);
	assert.equal(edgeOf(middle.ctx, middle.put[1]), null, 'a label with its entries under it ends no sheet');
});

test('what draws no box is passed over, and the neighbours are looked for outside the box the rule stands in', () => {
	const { ctx, put, doc } = rulesPage(['p', on(0, 0, 900)], ['a'], ['span', on(1, 0, 0)], ['div', on(1, 0, 5)], ['a'], ['p', on(1, 20, 100)]);
	const inner = h(doc, 'hr');
	put[3].textContent = '';
	put[3].appendChild(h(doc, 'i'));
	put[3].appendChild(place(inner, on(1, 0, 5)));
	assert.equal(edgeOf(ctx, inner), 'head', 'the paragraph two boxes back, past an anchor and a span of no height');
	place(put[0], on(0, 0, 400));
	place(put[3], on(0, 420, 425));
	place(inner, on(0, 420, 425));
	place(put[2], on(0, 420, 420));
	assert.equal(edgeOf(ctx, inner), 'foot', 'the paragraph after the box, past an empty anchor');
	place(put[3], on(1, 20, 25));
	place(inner, on(1, 20, 25));
	put[3].insertBefore(place(h(doc, 'p', {}, 'Words.'), on(1, 0, 20)), inner);
	assert.equal(edgeOf(ctx, inner), null, 'words over it in its own box');
});

test('nothing outside the text counts as a neighbour', () => {
	const { ctx, put, text, doc } = rulesPage(['hr', on(1, 0, 5)]);
	text.parentElement.insertBefore(place(h(doc, 'nav', {}, 'Breadcrumbs'), on(0, 0, 20)), text);
	text.parentElement.appendChild(place(h(doc, 'footer', {}, 'Footer'), on(2, 0, 20)));
	assert.equal(edgeOf(ctx, put[0]), null);
});

test('a box over a rule ends where its last piece is, and a box under it starts where its first piece is', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 900), on(1, 0, 300)], ['hr', on(1, 320, 325)], ['p', on(1, 340, 900), on(2, 0, 100)]);
	assert.equal(edgeOf(ctx, put[1]), null);
	place(put[0], on(0, 0, 900));
	assert.equal(edgeOf(ctx, put[1]), 'head');
	place(put[0], on(0, 0, 900), on(1, 0, 300));
	place(put[2], on(2, 0, 100));
	assert.equal(edgeOf(ctx, put[1]), 'foot');
});

test('a rule that prints nowhere has no mark, and loses the one it had', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 100)]);
	round(ctx);
	assert.equal(put[1].getAttribute(MARKS.edge), 'head');
	place(put[1]);
	round(ctx);
	assert.equal(put[1].hasAttribute(MARKS.edge), false);
});

test('the mark is written late: a round leaves it for the end, tells nobody and counts no change; repaintCuts writes and logs it', () => {
	const { ctx, put, doc, before, log } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 860)], ['hr', on(1, 880, 885)], ['end', on(2, 0, 200)]);
	const [, head, , foot, end] = put;
	const later = new Map();
	later.edges = new Map();
	let told = 0;
	ctx.ledger.watch(() => {
		told += 1;
	});
	const { changed, marks } = round(ctx, { later });
	assert.deepEqual([changed, marks.length, told, ctx.ledger.size], [0, 0, 0, 0]);
	assert.equal(pageText(doc), before);
	assertSame(Array.from(later.edges.keys()), [head, foot, end]);
	repaintCuts(ctx, later);
	assert.deepEqual([head, foot, end].map((rule) => rule.getAttribute(MARKS.edge)), ['head', 'foot', 'head']);
	assert.equal(told, 3, 'through the ledger, which tells of each');
	assert.equal(later.edges.size, 0, 'and emptied');
	const steps = log.read().steps.filter((step) => step.name === 'break-marks');
	assert.equal(steps.length, 1);
	assert.deepEqual(steps[0].data.marks.map((mark) => [mark.mark, mark.why]), [[MARKS.edge, 'it stands at its sheet\'s head'], [MARKS.edge, 'it stands at its sheet\'s foot'], [MARKS.edge, 'it stands at its sheet\'s head']]);
	// The same sheets again: nothing to write, nothing said.
	round(ctx, { later });
	assert.equal(later.edges.size, 0);
	repaintCuts(ctx, later);
	assert.equal(told, 3);
	later.edges.set(head, 'head');
	repaintCuts(ctx, later);
	assert.equal(told, 3, 'nor for a mark that is asked for and stands');
	assert.equal(log.read().steps.filter((step) => step.name === 'break-marks').length, 1);
	const { failed } = ctx.ledger.restore();
	assert.deepEqual(failed, []);
	assert.equal(pageText(doc), before);
});

test('a mark is taken off, or turned from foot to head, when the page around the rule changes', () => {
	const { ctx, put, doc, before } = rulesPage(['p', on(0, 0, 860)], ['hr', on(0, 880, 885)], ['p', on(1, 0, 400)]);
	const [first, rule] = put;
	const later = new Map();
	later.edges = new Map();
	const count = () => {
		round(ctx, { later });
		repaintCuts(ctx, later);
		return rule.getAttribute(MARKS.edge);
	};
	assert.equal(count(), 'foot');
	place(rule, on(1, 0, 5));
	assert.equal(count(), 'head');
	place(first, on(0, 0, 860), on(1, 0, 40));
	place(rule, on(1, 60, 65));
	assert.equal(count(), null);
	assert.equal(rule.hasAttribute(MARKS.edge), false, 'no empty mark left behind');
	assert.equal(pageText(doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('of several rounds only what the last one saw is written: a mark that came and went is never on the page', () => {
	const { ctx, put, doc, before } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 400)]);
	const later = new Map();
	later.edges = new Map();
	round(ctx, { later });
	assert.equal(later.edges.get(put[1]), 'head');
	place(put[1], on(0, 895, 900));
	round(ctx, { later });
	assert.equal(later.edges.get(put[1]), 'foot');
	place(put[2], on(0, 900, 900), on(1, 0, 400));
	place(put[1], on(0, 880, 885));
	round(ctx, { later });
	assert.equal(later.edges.size, 0, 'it has no mark and wants none');
	repaintCuts(ctx, later);
	assert.equal(ctx.ledger.size, 0);
	assert.equal(pageText(doc), before);
});

test('a still round reads the edges too: the marks are of the sheets that stand', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 400)]);
	round(ctx, { still: true });
	assert.equal(put[1].getAttribute(MARKS.edge), 'head');
});

test('without a late map the mark is written in the round, with its reason, and still counts as no change', () => {
	for (const later of [null, new Map()]) {
		const { ctx, put } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 400)]);
		const { changed, marks } = round(ctx, { later });
		assert.equal(changed, 0);
		assert.equal(put[1].getAttribute(MARKS.edge), 'head');
		assert.deepEqual(marks.map(({ mark, why, value }) => [mark, why, value]), [[MARKS.edge, 'it stands at its sheet\'s head', 'head']]);
		place(put[1], on(0, 880, 885));
		place(put[2], on(0, 890, 900), on(1, 0, 400));
		const off = round(ctx, { later });
		assert.deepEqual(off.marks.map(({ mark, why }) => [mark, why]), [[`-${MARKS.edge}`, 'it no longer stands at a sheet\'s edge']]);
		assert.equal(put[1].hasAttribute(MARKS.edge), false);
	}
});

test('through the settle: the marks are written after the last measure, settling again gives the same page, and a changed page is marked afresh', () => {
	const { ctx, put, doc, before } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 860)], ['hr', on(1, 880, 885)], ['end', on(2, 0, 200)]);
	const [first, head, , foot, end] = put;
	const marksNow = () => [head, foot, end].map((rule) => rule.getAttribute(MARKS.edge));
	const { measure, calls } = measureBy(() => 3, marksNow);
	const result = settle(ctx, { measure });
	assert.equal(result.converged, true);
	assert.equal(result.rounds, 1, 'the marks move nothing: no round is run for them');
	assert.ok(calls.length >= 2);
	for (const seen of calls) assert.deepEqual(seen, [null, null, null], 'no measure ever read a page with the marks half written');
	assert.deepEqual(marksNow(), ['head', 'foot', 'head']);
	const once = pageText(doc);
	assert.equal(settle(ctx, { measure }).again, true);
	assert.equal(pageText(doc), once);
	settle(ctx, { measure, again: false });
	assert.equal(pageText(doc), once);
	// The first paragraph now runs on over the first rule's sheet: the settle's notes no longer fit the page.
	place(first, on(0, 0, 900), on(1, 0, 10));
	place(head, on(1, 12, 17));
	const moved = settle(ctx, { measure });
	assert.equal(moved.again, undefined, 'found out afresh');
	assert.deepEqual(marksNow(), [null, 'foot', 'head']);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('through the settle for the preview: the marks are written once, under the layout that is kept, when all is read', () => {
	const { ctx, put, doc, before } = rulesPage(['p', on(0, 0, 900)], ['hr', on(1, 0, 5)], ['p', on(1, 20, 860)], ['hr', on(1, 880, 885)], ['end', on(2, 0, 200)]);
	const marksNow = () => [put[1], put[3], put[4]].map((rule) => rule.getAttribute(MARKS.edge) || '-').join(' ');
	const course = [];
	const note = (what) => course.push(`${what}: ${marksNow()}`);
	const { measure } = measureBy(() => 3);
	const shown = { W: 600, H: SHEET };
	const standing = () => ({
		measure(asked) {
			note('read');
			return measure(ctx, asked);
		},
		rest: () => note('rest'),
		up: () => note('again'),
		keep(boxes, write) {
			note(`kept, ${boxes.length} boxes restyled`);
			write();
			note('written');
			return shown;
		},
		settleScroll() {},
		end: () => note('end'),
	});
	const result = settle(ctx, { standing, show: true });
	assert.deepEqual(course, ['read: - - -', 'read: - - -', 'kept, 0 boxes restyled: - - -', 'written: head foot head']);
	assert.equal(result.shown, shown);
	assert.equal(result.converged, true);
	const once = pageText(doc);
	settle(ctx, { standing });
	assert.equal(pageText(doc), once, 'and the next settle, without a preview, gives the same page');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('the stylesheet takes the paint of a marked rule, and of a marked label\'s rule', () => {
	const css = readdirSync(STYLES).filter((name) => name.endsWith('.scss')).map(style).join('\n');
	assert.ok(css.includes(`hr[${MARKS.edge}]`), 'an author\'s rule');
	assert.ok(css.includes(`.pe-end[${MARKS.edge}]`), 'the references\' label');
});

test('words that stand over a rule in its own box count, whether or not an element holds them', () => {
	const { ctx, put, doc } = rulesPage(['p', on(0, 0, 900)], ['div', on(1, 0, 200)]);
	const [, box] = put;
	box.textContent = '';
	box.appendChild(place(doc.createTextNode('Words with no element around them.'), on(1, 0, 20), on(1, 20, 40)));
	const rule = place(h(doc, 'hr'), on(1, 60, 65));
	box.appendChild(rule);
	box.appendChild(place(h(doc, 'p', {}, 'Words.'), on(1, 80, 200)));
	assert.equal(edgeOf(ctx, rule), null, 'two lines of the page stand over it');
});

test('references whose label opens a sheet are marked head also where the section\'s own box starts, empty, on the sheet before', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 860)], ['end', on(0, 880, 900), on(1, 0, 200)]);
	const [, end] = put;
	place(end.firstElementChild, on(1, 0, 24));
	assert.equal(edgeOf(ctx, end), 'head', 'the label\'s rule is the first ink of its sheet');
});

test('a rule ends its sheet also where the box after it starts there with nothing in it', () => {
	const { ctx, put } = rulesPage(['p', on(0, 0, 800)], ['hr', on(0, 820, 825)], ['blockquote', on(0, 840, 900), on(1, 0, 200)]);
	const [, rule, quote] = put;
	quote.textContent = '';
	const para = place(h(ctx.doc, 'p', {}, 'Words that open the next sheet.'), on(1, 0, 200));
	quote.appendChild(para);
	place(para.firstChild, on(1, 0, 20));
	assert.equal(edgeOf(ctx, rule), 'foot');
});

// ---------------------------------------------------------------- the rules that are cut where a sheet ends

/** The layers of a cut rule's picture as numbers: [{ color, from, to, width }], down the box as if it were whole. */
function layersOf(paint) {
	return paint.split(/, (?=linear-gradient)/).map((layer) => {
		const parts = /^linear-gradient\((.+)\) 0 (-?[\d.]+)px \/ (\S+) (-?[\d.]+)px no-repeat border-box$/.exec(layer);
		assert.ok(parts, `one solid layer: ${layer}`);
		const color = parts[1].slice(0, (parts[1].length - 2) / 2);
		assert.equal(parts[1], `${color}, ${color}`, 'from one colour to the same one: no stop in between');
		return { color, from: Number(parts[2]), to: Number(parts[2]) + Number(parts[4]), width: parts[3] };
	});
}

/** The stretches a picture paints, as [from, to]. */
const painted = (paint) => layersOf(paint).map(({ from, to }) => [from, to]);

test('a rule cut over two sheets: one layer to a px below the last line of the first, one from past the edge to the end', () => {
	const pieces = [{ top: 640, height: 260, foot: 700 }, { top: 0, height: 180, foot: 180 }];
	assert.deepEqual(painted(cutPaint('teal', '2px', pieces)), [[0, 61], [260 + RULE_SEAM, 440]]);
});

test('a rule cut over three sheets has a layer for each, and none where a piece is full to its foot', () => {
	const [a, b, c] = [{ top: 600, height: 300, foot: 750 }, { top: 0, height: 900, foot: 820 }, { top: 0, height: 120, foot: 110 }];
	assert.deepEqual(painted(cutPaint('teal', '2px', [a, b, c])), [[0, 151], [302, 1121], [1202, 1320]]);
	const full = { ...b, foot: 900 };
	assert.deepEqual(painted(cutPaint('teal', '2px', [a, full, c])), [[0, 151], [302, 1320]], 'it runs through a full sheet without a gap');
	assert.deepEqual(painted(cutPaint('teal', '2px', [{ ...a, foot: 900 }, b, c])), [[0, 1121], [1202, 1320]]);
	assert.equal(cutPaint('teal', '2px', [{ ...a, foot: 900 }, full, c]), null, 'no blank paper: the box keeps its own rule');
});

test('four px of blank paper are not worth a cut, a little more are; blank paper under the last piece is the box\'s end', () => {
	const pieces = (foot) => [{ top: 0, height: 900, foot }, { top: 0, height: 300, foot: 20 }];
	assert.equal(cutPaint('teal', '2px', pieces(896)), null);
	assert.deepEqual(painted(cutPaint('teal', '2px', pieces(895))), [[0, 896], [902, 1200]]);
	assert.equal(cutPaint('teal', '2px', []), null);
});

test('the picture is in the rule\'s own colour and width, whatever way the colour is written', () => {
	const pieces = [{ top: 0, height: 900, foot: 500 }, { top: 0, height: 300, foot: 300 }];
	for (const color of ['rgb(10, 20, 30)', 'rgba(10, 20, 30, 0.5)', 'color(srgb 0.1 0.2 0.3 / 0.5)']) {
		const layers = layersOf(cutPaint(color, '1.5px', pieces));
		assert.deepEqual(layers.map((layer) => [layer.color, layer.width]), [[color, '1.5px'], [color, '1.5px']]);
	}
});

test('whatever the pieces, the layers go down the box in order, each with a height, and leave out the blank paper and nothing else', () => {
	let state = 7;
	const random = (from, to) => {
		state = (state * 48271) % 2147483647;
		return from + (state / 2147483647) * (to - from);
	};
	for (let run = 0; run < 400; run += 1) {
		const count = 2 + Math.floor(random(0, 4));
		const pieces = Array.from({ length: count }, (_, k) => {
			const top = k === 0 ? random(0, 800) : 0;
			const height = k === count - 1 ? random(20, 800) : 900 - top;
			return { top, height, foot: top + random(Math.min(8, height), height) };
		});
		const paint = cutPaint('teal', '2px', pieces);
		const blanks = [];
		let edge = 0;
		pieces.forEach((piece, k) => {
			const line = edge + piece.foot - piece.top;
			edge += piece.height;
			if (k < count - 1 && edge - line > 4) blanks.push({ line, edge });
		});
		const where = JSON.stringify(pieces);
		if (!blanks.length) {
			assert.equal(paint, null, where);
			continue;
		}
		const layers = painted(paint);
		assert.equal(layers.length, blanks.length + 1, where);
		assert.equal(layers[0][0], 0, where);
		assert.ok(Math.abs(layers[layers.length - 1][1] - edge) < 1, where);
		for (const [from, to] of layers) assert.ok(to > from, `a layer has a height: ${where}`);
		blanks.forEach((blank, k) => {
			assert.ok(Math.abs(layers[k][1] - (blank.line + 1)) <= 0.5, `ends 1 px below the last line: ${where}`);
			const seam = layers[k + 1][0] - blank.edge;
			assert.ok(seam >= RULE_SEAM && seam < RULE_SEAM + 1, `starts again past the edge: ${where}`);
		});
	}
});

test('a rule beside a sheet that shows nothing of its box has a picture a browser can read, with no layer there', () => {
	const pieces = [{ top: 600, height: 300, foot: 750 }, { top: 0, height: 900, foot: 0 }, { top: 0, height: 120, foot: 110 }];
	const layers = painted(cutPaint('teal', '2px', pieces));
	for (const [from, to] of layers) assert.ok(to > from, `a layer from ${from} to ${to}`);
	assert.deepEqual(layers, [[0, 151], [1202, 1320]]);
});

/** A page with a ruled box over three sheets: what it shows on each is up to the test. */
function ruledPage(tag = 'blockquote', attrs = {}) {
	const made = page((d) => [h(d, tag, attrs)]);
	const { css, put } = made;
	const [box] = put;
	place(box, on(0, 600, 900), on(1, 0, 900), on(2, 0, 200));
	const rule = { color: 'rgb(10, 20, 30)' };
	// (the stylesheet: a box that is cut shows no border of its own, print/_dropdowns-tabs.scss)
	css(box, { borderLeftStyle: 'solid', borderLeftWidth: '2px', borderLeftColor: () => (box.hasAttribute(MARKS.cut) ? 'rgba(0, 0, 0, 0)' : rule.color) });
	const say = (words, ...rects) => {
		const para = h(made.doc, 'p', {}, words);
		place(para, ...rects);
		place(para.firstChild, ...rects.map((r) => on(Math.floor(r.left / 1000), r.top, Math.min(r.bottom, r.top + 20))));
		box.appendChild(para);
		return para;
	};
	return { ...made, box, say, rule };
}

test('a box over three sheets is cut under the last thing it shows on each: a line of text, or a box that ends there', () => {
	const { ctx, box, say, doc } = ruledPage();
	say('A line on the first sheet.', on(0, 600, 620));
	// (a box that ends on the second sheet, with nothing in it to read but its own size)
	box.appendChild(place(h(doc, 'div'), on(1, 0, 500)));
	say('A line on the third.', on(2, 0, 20));
	const { changed, marks } = round(ctx);
	assert.equal(changed, 0, 'the rule becomes a picture of itself: nothing moves');
	assert.equal(box.getAttribute(MARKS.cut), '');
	assert.deepEqual(painted(box.style.getPropertyValue(MARKS.cutProperty)), [[0, 21], [302, 801], [1202, 1400]]);
	assert.deepEqual(marks.map((mark) => mark.mark), [MARKS.cut]);
});

test('a piece that runs on to the next sheet is drawn to the foot and does not count; its text on the sheet does', () => {
	const { ctx, box, doc } = ruledPage();
	const para = place(h(doc, 'p', {}, 'Words over an edge.'), on(0, 620, 900), on(1, 0, 400));
	place(para.firstChild, on(0, 620, 640), on(0, 640, 660), on(1, 0, 20), on(1, 20, 40));
	box.appendChild(para);
	const last = place(h(doc, 'p', {}, 'The end.'), on(2, 0, 200));
	place(last.firstChild, on(2, 0, 20));
	box.appendChild(last);
	round(ctx);
	assert.deepEqual(painted(box.style.getPropertyValue(MARKS.cutProperty)), [[0, 61], [302, 701], [1202, 1400]], 'the paragraph\'s box ends 400 px down the second sheet');
});

test('a box whose rule needs no cut is left alone: on one sheet, without a solid rule on its left, or made by the edition', () => {
	const cases = [
		['on one sheet', ({ box }) => place(box, on(0, 600, 900))],
		['a rule of dots', ({ box, css }) => css(box, { borderLeftStyle: 'dotted' })],
		['no rule', ({ box, css }) => css(box, { borderLeftWidth: '0px' })],
		['the edition\'s own', ({ box }) => box.setAttribute(MADE, '')],
	];
	for (const [what, make] of cases) {
		const made = ruledPage();
		made.say('A line on the first sheet.', on(0, 600, 620));
		make(made);
		const before = pageText(made.doc);
		assert.equal(round(made.ctx).seen.cuts.length, 0, what);
		assert.equal(pageText(made.doc), before, what);
	}
});

test('a dropdown and a tab\'s panel are cut as a quotation is, and a plain box is not', () => {
	for (const [tag, attrs, wrap, cut] of [['details', { open: '' }, null, true], ['div', { role: 'tabpanel' }, 'tabs-container', true], ['div', { role: 'tabpanel' }, null, false], ['div', {}, null, false]]) {
		const made = ruledPage(tag, attrs);
		if (wrap) {
			const tabs = h(made.doc, 'div', { class: wrap });
			made.text.appendChild(tabs);
			tabs.appendChild(made.box);
		}
		made.say('A line on the first sheet.', on(0, 600, 620));
		round(made.ctx);
		assert.equal(made.box.hasAttribute(MARKS.cut), cut, `${tag} ${JSON.stringify(attrs)} ${wrap}`);
	}
});

/** A ruled box that ends in an author's rule, and a paragraph after the box: where each stands is up to the test. `follows(at)`: the paragraph stands elsewhere. */
function ruleClosedPage(pieces, line, ruleAt, afterAt) {
	const made = ruledPage();
	place(made.box, ...pieces);
	made.say('The last line.', line);
	const rule = place(h(made.doc, 'hr'), ruleAt);
	made.box.appendChild(rule);
	const after = h(made.doc, 'p', {}, 'After the box.');
	const follows = (at) => {
		place(after, at);
		place(after.firstChild, at);
	};
	follows(afterAt);
	made.text.appendChild(after);
	return { ...made, rule, follows };
}

test('a box that ends in an author\'s rule at its sheet\'s foot has its bar end under its last line, on one sheet too', () => {
	// (a box of 100 px whose last line ends 20 px down; then the rule's room; what follows opens the next sheet)
	const { ctx, box, rule } = ruleClosedPage([on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646), on(1, 0, 20));
	const { changed, seen, marks } = round(ctx);
	assert.equal(seen.edges.get(rule), 'foot');
	assert.equal(changed, 0, 'only paint: nothing moves');
	assert.equal(box.getAttribute(MARKS.cut), '');
	assert.deepEqual(marks.map((mark) => mark.mark).sort(), [MARKS.cut, MARKS.edge].sort());
	// (1 px below the last line; the layer after it lies past the box's end, where nothing is drawn)
	const layers = painted(box.style.getPropertyValue(MARKS.cutProperty));
	assert.deepEqual(layers[0], [0, 21]);
	assert.ok(layers.slice(1).every(([from]) => from >= 100), 'no paint beside the rule\'s room');
});

test('a box that ends in an author\'s rule in the middle of a sheet keeps its bar to its end', () => {
	const { ctx, box, rule } = ruleClosedPage([on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646), on(0, 720, 740));
	const { seen } = round(ctx);
	assert.equal(seen.edges.has(rule), false);
	assert.equal(seen.cuts.length, 0);
	assert.equal(box.hasAttribute(MARKS.cut), false);
});

test('a box whose closing rule opens a sheet shows no stub of its bar there', () => {
	// (the box fills the first sheet from 600 px down and its last piece, 17 px at the head of the second, holds the rule alone)
	const { ctx, box, rule } = ruleClosedPage([on(0, 600, 900), on(1, 0, 17)], on(0, 600, 900), on(1, 0, 6), on(1, 40, 60));
	const { changed, seen } = round(ctx);
	assert.equal(seen.edges.get(rule), 'head');
	assert.equal(changed, 0);
	assert.equal(box.getAttribute(MARKS.cut), '');
	const layers = painted(box.style.getPropertyValue(MARKS.cutProperty));
	assert.deepEqual(layers[0], [0, 300], 'the bar runs down the first sheet');
	assert.ok(layers.slice(1).every(([from]) => from >= 317), 'and nothing of it stands on the second');
});

test('a box that ends in a rule at a foot and breaks above it is cut on each sheet, the last one included', () => {
	// (sheet 1: a line, then blank to the foot; sheet 2: a line, the rule's room, and the sheet ends)
	const made = ruleClosedPage([on(0, 600, 900), on(1, 0, 100)], on(0, 600, 620), on(1, 40, 46), on(2, 0, 20));
	made.box.insertBefore(place(h(made.doc, 'div'), on(1, 0, 20)), made.rule);
	round(made.ctx);
	const layers = painted(made.box.style.getPropertyValue(MARKS.cutProperty));
	assert.deepEqual(layers.slice(0, 2), [[0, 21], [302, 321]]);
	assert.ok(layers.slice(2).every(([from]) => from >= 400));
});

/** The stretches of a box's bar that are drawn, down the box as if it were whole; null: the box keeps its own bar, to its end. */
const barOf = (box) => (box.hasAttribute(MARKS.cut) ? painted(box.style.getPropertyValue(MARKS.cutProperty)) : null);

/** Lays a ruled box on such a page: its pieces, a line of words, a rule. Returns { box, rule }; the box stands in no text yet. */
function closedBox(made, tag, pieces, line, ruleAt) {
	const { doc } = made;
	const words = place(h(doc, 'p', {}, 'Words.'), line);
	place(words.firstChild, line);
	const rule = place(h(doc, 'hr'), ruleAt);
	const box = place(h(doc, tag, {}, words, rule), ...pieces);
	made.css(box, { borderLeftStyle: 'solid', borderLeftWidth: '2px', borderLeftColor: () => (box.hasAttribute(MARKS.cut) ? 'rgba(0, 0, 0, 0)' : 'rgb(10, 20, 30)') });
	return { box, rule };
}

test('the closing rule counts for the bar only where a sheet\'s edge takes its paint: a box that ends in one in the middle of its second sheet is cut on the first and whole on the second', () => {
	const pieces = [on(0, 600, 900), on(1, 0, 100)];
	const middle = ruleClosedPage(pieces, on(0, 600, 620), on(1, 60, 66), on(1, 120, 140));
	middle.box.insertBefore(place(h(middle.doc, 'div'), on(1, 0, 20)), middle.rule);
	round(middle.ctx);
	assert.equal(middle.rule.hasAttribute(MARKS.edge), false);
	assert.deepEqual(barOf(middle.box), [[0, 21], [302, 400]]);
	// (what follows the box moves on to a third sheet: the same rule ends its sheet, and the bar ends under the line at 20)
	middle.follows(on(2, 0, 20));
	round(middle.ctx);
	assert.equal(middle.rule.getAttribute(MARKS.edge), 'foot');
	assert.deepEqual(barOf(middle.box), [[0, 21], [302, 321], [402, 403]]);
});

test('a box on one sheet that was cut for its closing rule has its own bar back once the rule ends the sheet no more', () => {
	const { ctx, box, rule, follows, doc } = ruleClosedPage([on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646), on(1, 0, 20));
	const before = pageText(doc);
	round(ctx);
	assert.deepEqual([rule.getAttribute(MARKS.edge), barOf(box)], ['foot', [[0, 21], [102, 103]]], 'to 1 px under its line, and one layer past the box, where nothing is drawn');
	follows(on(0, 720, 740));
	const { marks } = round(ctx);
	assert.deepEqual(marks.map((mark) => mark.mark).sort(), [`-${MARKS.cut}`, `-${MARKS.edge}`].sort());
	assert.deepEqual([barOf(box), box.style.getPropertyValue(MARKS.cutProperty)], [null, '']);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a box of three pieces is cut on each, the last one included, where its closing rule stands at the foot of the third sheet or alone at its head', () => {
	const three = (last, ruleAt) => {
		const made = ruleClosedPage([on(0, 600, 900), on(1, 0, 900), last], on(0, 600, 620), ruleAt, on(3, 0, 20));
		made.box.insertBefore(place(h(made.doc, 'div'), on(1, 0, 880)), made.rule);
		return made;
	};
	// (300 px on the first sheet with a line of 20, 900 on the second with 880 shown, then 100 with a line of 20)
	const foot = three(on(2, 0, 100), on(2, 40, 46));
	foot.box.insertBefore(place(h(foot.doc, 'div'), on(2, 0, 20)), foot.rule);
	round(foot.ctx);
	assert.deepEqual([foot.rule.getAttribute(MARKS.edge), barOf(foot.box)], ['foot', [[0, 21], [302, 1181], [1202, 1221], [1302, 1303]]]);
	// (17 px at the head of the third sheet, with the rule and nothing else: no bar there at all)
	const head = three(on(2, 0, 17), on(2, 0, 6));
	round(head.ctx);
	assert.deepEqual([head.rule.getAttribute(MARKS.edge), barOf(head.box)], ['head', [[0, 21], [302, 1181], [1219, 1220]]]);
});

test('of two ruled boxes one in the other that end in one rule, both are cut above it: each bar ends under the last line', () => {
	// (in a quotation of 220 px from 500 down: a line, and from 600 a quotation of 100 px that ends in the rule, the last
	// thing on the sheet. The rule is the last thing of the outer one as well, a box further in: the inner box holds the
	// rule's room and is no ink of the outer one, whose bar ends under the inner one's line, 121 px down, as the inner bar does.
	// Before, the outer bar ran to its own end: 80 px beside the inner one's blank and 20 px of its own beside nothing.)
	const one = ruleClosedPage([on(0, 500, 720)], on(0, 500, 520), on(0, 0, 0), on(1, 0, 20));
	one.rule.remove();
	const inner = closedBox(one, 'blockquote', [on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646));
	one.box.appendChild(inner.box);
	round(one.ctx);
	assert.equal(inner.rule.getAttribute(MARKS.edge), 'foot');
	assert.deepEqual([barOf(inner.box), barOf(one.box)], [[[0, 21], [102, 103]], [[0, 121], [222, 223]]]);
	// (the outer one from the sheet before: cut there under its own line, and on its last sheet under the inner one's)
	const two = ruleClosedPage([on(0, 500, 900), on(1, 0, 120)], on(0, 500, 520), on(0, 0, 0), on(2, 0, 20));
	two.rule.remove();
	const second = closedBox(two, 'blockquote', [on(1, 0, 100)], on(1, 0, 20), on(1, 40, 46));
	two.box.appendChild(second.box);
	round(two.ctx);
	assert.deepEqual([barOf(second.box), barOf(two.box)], [[[0, 21], [102, 103]], [[0, 21], [402, 421], [522, 523]]]);
	// (both end in a rule: only the outer one's is the last thing on its sheet. The outer bar ends under the inner box, which keeps its own)
	const both = ruleClosedPage([on(0, 500, 760)], on(0, 500, 520), on(0, 720, 726), on(1, 0, 20));
	const third = closedBox(both, 'blockquote', [on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646));
	both.box.insertBefore(third.box, both.rule);
	round(both.ctx);
	assert.deepEqual([third.rule.getAttribute(MARKS.edge), both.rule.getAttribute(MARKS.edge)], [null, 'foot']);
	assert.deepEqual([barOf(third.box), barOf(both.box)], [null, [[0, 201], [262, 263]]]);
});

test('white space after the closing rule is nothing, and neither is the box\'s own lower edge where that alone went over to the next sheet', () => {
	const spaced = ruleClosedPage([on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646), on(1, 0, 20));
	for (const white of ['\n', ' \t ']) spaced.box.appendChild(place(spaced.doc.createTextNode(white), on(0, 660, 680)));
	round(spaced.ctx);
	assert.deepEqual(barOf(spaced.box), [[0, 21], [102, 103]]);
	const over = ruleClosedPage([on(0, 600, 900), on(1, 0, 10)], on(0, 600, 620), on(0, 640, 646), on(1, 30, 50));
	round(over.ctx);
	assert.deepEqual([over.rule.getAttribute(MARKS.edge), barOf(over.box)], ['foot', [[0, 21], [312, 313]]]);
});

test('a box that holds nothing but the closing rule shows no bar at its sheet\'s edge', () => {
	const { ctx, box, rule } = ruleClosedPage([on(0, 600, 640)], on(0, 0, 0), on(0, 610, 616), on(1, 0, 20));
	box.firstElementChild.remove();
	round(ctx);
	assert.deepEqual([box.children.length, rule.getAttribute(MARKS.edge), barOf(box)], [1, 'foot', [[42, 43]]]);
});

test('no box is cut for a closing rule that has no bar to cut, or is the edition\'s own', () => {
	for (const [what, make] of [
		['a rule of dots', ({ box, css }) => css(box, { borderLeftStyle: 'dotted' })],
		['no rule', ({ box, css }) => css(box, { borderLeftWidth: '0px' })],
		['the edition\'s own', ({ box }) => box.setAttribute(MADE, '')],
	]) {
		const made = ruleClosedPage([on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646), on(1, 0, 20));
		make(made);
		const { seen } = round(made.ctx);
		assert.deepEqual([seen.edges.get(made.rule), seen.cuts.length, barOf(made.box)], ['foot', 0, null], what);
	}
	// (a hairline is a bar all the same)
	const thin = ruleClosedPage([on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646), on(1, 0, 20));
	thin.css(thin.box, { borderLeftWidth: '0.5px' });
	assert.equal(round(thin.ctx).seen.cuts.length, 1);
});

test('where the count is not exact no bar is cut and no rule is marked, neither for a box over two sheets nor for one that ends in a rule at a sheet\'s edge', () => {
	// (planBreaks: `exact`. How this engine breaks sheets is not known there, so where a bar would have to end is not either)
	// (the rule alone on the box's second sheet; then the last thing on the first)
	for (const [pieces, ruleAt, afterAt, edge] of [[[on(0, 600, 900), on(1, 0, 100)], on(1, 40, 46), on(2, 0, 20), 'head'], [[on(0, 600, 700)], on(0, 640, 646), on(1, 0, 20), 'foot']]) {
		const { ctx, box, rule } = ruleClosedPage(pieces, on(0, 600, 620), ruleAt, afterAt);
		const { changed, marks } = round({ ...ctx, caps: { ...ctx.caps, exactCount: false } });
		assert.deepEqual([changed, marks, barOf(box), rule.hasAttribute(MARKS.edge)], [0, [], null, false]);
		// (the same page where it is exact)
		round(ctx);
		assert.deepEqual([barOf(box) !== null, rule.getAttribute(MARKS.edge)], [true, edge]);
	}
});

test('a ruled box that stands on one sheet and ends in no rule costs the one look at its pieces: neither its style nor a line in it is read', () => {
	const { ctx, win, box, say } = ruledPage();
	const line = say('A line.', on(0, 600, 620));
	const read = [];
	const { getComputedStyle } = win;
	win.getComputedStyle = (element, ...rest) => {
		if (element === box) read.push('its style');
		return getComputedStyle.call(win, element, ...rest);
	};
	const { getClientRects } = line;
	line.getClientRects = () => {
		read.push('a line');
		return getClientRects.call(line);
	};
	place(box, on(0, 600, 900));
	round(ctx);
	assert.deepEqual([read, barOf(box)], [[], null]);
	// (and one that a sheet cuts is read)
	place(box, on(0, 600, 900), on(1, 0, 200));
	round(ctx);
	assert.deepEqual([read.includes('its style'), read.includes('a line'), barOf(box)], [true, true, [[0, 21], [302, 500]]]);
});

test('a rule at a sheet\'s edge that is not the last thing in its box closes nothing: the box is whole where it ends', () => {
	// (first in the box and first on its sheet; then between two lines of the box, at the first sheet's foot)
	const first = ruleClosedPage([on(1, 0, 100)], on(1, 40, 60), on(1, 0, 6), on(1, 120, 140));
	first.box.insertBefore(first.rule, first.box.firstElementChild);
	const before = place(h(first.doc, 'p', {}, 'Before the box.'), on(0, 800, 820));
	place(before.firstChild, on(0, 800, 820));
	first.text.insertBefore(before, first.box);
	round(first.ctx);
	assert.deepEqual([first.rule.getAttribute(MARKS.edge), barOf(first.box)], ['head', null]);
	const between = ruleClosedPage([on(0, 600, 900), on(1, 0, 100)], on(0, 600, 620), on(0, 640, 646), on(1, 120, 140));
	between.say('The box goes on.', on(1, 0, 20));
	round(between.ctx);
	assert.equal(between.rule.getAttribute(MARKS.edge), 'foot');
	assert.deepEqual(barOf(between.box).at(-1), [302, 400]);
	// (a quotation of bare words has no element at all to end in)
	const bare = ruleClosedPage([on(0, 600, 900), on(1, 0, 100)], on(0, 0, 0), on(0, 0, 0), on(1, 120, 140));
	for (const child of [...bare.box.children]) child.remove();
	bare.box.appendChild(place(bare.doc.createTextNode('Words over an edge.'), on(0, 600, 620), on(1, 0, 20)));
	round(bare.ctx);
	assert.deepEqual(barOf(bare.box), [[0, 21], [302, 400]]);
});

test('a tab\'s panel and a dropdown whose own last child is the rule are cut above it as a quotation is', () => {
	for (const [tag, attrs, wrap] of [['details', { open: '' }, null], ['div', { role: 'tabpanel' }, 'tabs-container']]) {
		const made = page((d) => [h(d, 'p', {}, 'Before.')]);
		place(made.put[0], on(0, 0, 20));
		const { box, rule } = closedBox(made, tag, [on(0, 600, 700)], on(0, 600, 620), on(0, 640, 646));
		for (const [name, value] of Object.entries(attrs)) box.setAttribute(name, value);
		const after = place(h(made.doc, 'p', {}, 'After.'), on(1, 0, 20));
		place(after.firstChild, on(1, 0, 20));
		made.text.appendChild(wrap ? h(made.doc, 'div', { class: wrap }, box) : box);
		made.text.appendChild(after);
		round(made.ctx);
		assert.deepEqual([rule.getAttribute(MARKS.edge), barOf(box)], ['foot', [[0, 21], [102, 103]]], tag);
	}
});

// ruleEnds > A BOX THAT ENDS IN AN AUTHOR'S RULE: "The last THING in the box (closingRule): the rule may stand boxes further
// in, as in a dropdown the theme draws, whose contents are two boxes in". The theme draws them so (details > div > div with the
// class collapsibleContent), and the last child of such a dropdown is a div: asked for the box's own last child, its bar ran on
// beside the rule's room, 80 px of blank here (22 on a page, as the header reckons for a panel).
test('so is a dropdown as the theme draws it, its contents two boxes further in', () => {
	const made = page((d) => [h(d, 'p', {}, 'Before.')]);
	place(made.put[0], on(0, 0, 20));
	const { doc } = made;
	const { box, rule } = closedBox(made, 'details', [on(0, 570, 700)], on(0, 600, 620), on(0, 640, 646));
	box.setAttribute('open', '');
	const title = place(h(doc, 'summary', {}, 'More'), on(0, 570, 590));
	place(title.firstChild, on(0, 570, 590));
	const contents = place(h(doc, 'div', { class: 'collapsibleContent_x' }), on(0, 600, 646));
	for (const child of [...box.children]) contents.appendChild(child);
	box.appendChild(title);
	box.appendChild(place(h(doc, 'div', {}, contents), on(0, 600, 646)));
	const after = place(h(doc, 'p', {}, 'After.'), on(1, 0, 20));
	place(after.firstChild, on(1, 0, 20));
	made.text.appendChild(box);
	made.text.appendChild(after);
	round(made.ctx);
	assert.equal(rule.getAttribute(MARKS.edge), 'foot', 'the rule itself gets no paint');
	assert.deepEqual(barOf(box), [[0, 51], [132, 133]], 'to 1 px under the last line, 50 px down the box');
});

// ruleEnds: "ANY author's rule that a sheet's edge takes the paint from is no ink of its box, wherever it stands in it". With
// only the rule that closes its box passed over, the bar of a box that goes on was drawn down to the rule's own foot, 26 px
// past the last line here.
test('a box that goes on after an author\'s rule at the sheet\'s foot has its bar end under the last line there', () => {
	const made = ruleClosedPage([on(0, 600, 900), on(1, 0, 100)], on(0, 600, 620), on(0, 640, 646), on(1, 120, 140));
	made.say('The box goes on.', on(1, 0, 20));
	round(made.ctx);
	assert.equal(made.rule.getAttribute(MARKS.edge), 'foot');
	assert.deepEqual(barOf(made.box), [[0, 21], [302, 400]]);
});

// ruleEnds: "with words after it the box ends in those, and is no such box". Words can stand bare after the last ELEMENT of
// a box (readEdges reads them: they are why the rule ends its sheet here), and asked for that element the box was cut under
// its last line before the rule, 20 px above its end.
test('a box whose last words stand bare after a rule does not end in the rule: its bar runs to its end', () => {
	const made = ruleClosedPage([on(0, 600, 900), on(1, 0, 40)], on(0, 600, 620), on(0, 640, 646), on(1, 60, 80));
	made.box.appendChild(place(made.doc.createTextNode('Bare words.'), on(1, 0, 20)));
	round(made.ctx);
	assert.equal(made.rule.getAttribute(MARKS.edge), 'foot');
	assert.deepEqual(barOf(made.box).at(-1), [302, 340]);
});

test('a tab\'s panel is marked as the last of its sheet where the next panel that shows opens a later one', () => {
	const { ctx, put, doc, before } = page((d) => [h(d, 'div', { class: 'tabs-container' }, Array.from({ length: 5 }, () => h(d, 'div', { role: 'tabpanel' }, h(d, 'p', {}, 'Words.'))))]);
	const panels = put[0].children;
	const lay = (...where) => where.forEach((rects, i) => place(panels[i], ...rects));
	// (each mark put on or taken off is a change: the panel's own box ends elsewhere with it, and the page is read again)
	const marked = (changes) => {
		assert.equal(round(ctx).changed, changes, `${changes} marks put on or taken off`);
		assert.equal(round(ctx).changed, 0, 'and the page read again changes nothing');
		return panels.map((panel) => panel.hasAttribute(MARKS.tabEnd));
	};
	// (the first runs over the edge and its next stands under it; the third shows nothing)
	lay([on(0, 0, 900), on(1, 0, 100)], [on(1, 120, 400)], [], [on(2, 0, 100)], [on(2, 120, 200)]);
	assert.deepEqual(marked(1), [false, true, false, false, false]);
	lay([on(0, 0, 800)], [on(1, 0, 400)], [], [on(1, 420, 500)], [on(1, 520, 600)]);
	assert.deepEqual(marked(2), [true, false, false, false, false], 'and as the sheets are now');
	lay([on(0, 0, 100)], [on(0, 120, 200)], [], [on(0, 220, 300)], [on(0, 320, 400)]);
	assert.deepEqual(marked(1), [false, false, false, false, false]);
	assert.equal(pageText(doc), before);
});

test('a box that is cut already is asked for its rule\'s own colour: the mark is off for that read, back after it, and nobody is told', () => {
	const { ctx, box, say, rule } = ruledPage();
	say('A line on the first sheet.', on(0, 600, 620));
	const later = new Map();
	later.edges = new Map();
	round(ctx, { later });
	const size = ctx.ledger.size;
	let told = 0;
	ctx.ledger.watch(() => {
		told += 1;
	});
	rule.color = 'rgb(200, 0, 0)';
	const { seen } = round(ctx, { later });
	assert.deepEqual(new Set(layersOf(seen.cuts[0].paint).map((layer) => layer.color)), new Set(['rgb(200, 0, 0)']), 'not the clear colour a cut box shows');
	assert.equal(box.getAttribute(MARKS.cut), '');
	assert.deepEqual([told, ctx.ledger.size - size], [0, 0]);
	repaintCuts(ctx, later);
	assert.equal(layersOf(box.style.getPropertyValue(MARKS.cutProperty))[0].color, 'rgb(200, 0, 0)');
});

test('a cut rule\'s colour is asked once in a numbering: in its later rounds the mark stays on and the first answer is kept; the next numbering asks again', () => {
	const { ctx, box, say, rule } = ruledPage();
	say('A line on the first sheet.', on(0, 600, 620));
	let offs = 0;
	const off = box.removeAttribute.bind(box);
	box.removeAttribute = (name) => {
		if (name === MARKS.cut) offs += 1;
		return off(name);
	};
	// the first round of a numbering: the box is not cut yet, so nothing is taken off, and the mark is written
	const { plan, seen: first } = round(ctx);
	assert.equal(box.getAttribute(MARKS.cut), '');
	assert.deepEqual([offs, layersOf(first.cuts[0].paint)[0].color], [0, 'rgb(10, 20, 30)']);
	// its later rounds: the colour is the one kept, and the mark is never taken off for it
	rule.color = 'rgb(200, 0, 0)';
	for (let i = 0; i < 3; i += 1) assert.equal(layersOf(round(ctx, { plan }).seen.cuts[0].paint)[0].color, 'rgb(10, 20, 30)');
	assert.equal(offs, 0);
	assert.equal(plan.colours.get(box), 'rgb(10, 20, 30)');
	// the next numbering has a plan of its own: asked again, once, with the mark off for that one read
	const next = round(ctx);
	assert.deepEqual([offs, layersOf(next.seen.cuts[0].paint)[0].color], [1, 'rgb(200, 0, 0)']);
	round(ctx, { plan: next.plan });
	assert.equal(offs, 1);
	assert.equal(box.getAttribute(MARKS.cut), '');
});

test('through a page\'s own box: a tall empty thing over a whole sheet leaves a picture a browser can read', () => {
	const { ctx, box, say, doc } = ruledPage();
	say('A line on the first sheet.', on(0, 600, 620));
	box.appendChild(place(h(doc, 'div', { class: 'spacer' }), on(0, 640, 900), on(1, 0, 900), on(2, 0, 100)));
	say('A line on the third.', on(2, 120, 140));
	const { seen } = round(ctx);
	for (const { from, to } of layersOf(seen.cuts[0].paint)) assert.ok(to > from, `a layer from ${from} to ${to}`);
});

test('leaving the edition gives a cut box its own rule back to the letter', () => {
	const { ctx, box, say, doc } = ruledPage('blockquote', { style: 'color:red' });
	say('A line on the first sheet.', on(0, 600, 620));
	const before = pageText(doc);
	round(ctx);
	assert.equal(box.hasAttribute(MARKS.cut), true);
	const { failed } = ctx.ledger.restore();
	assert.deepEqual(failed, []);
	assert.equal(pageText(doc), before);
});
