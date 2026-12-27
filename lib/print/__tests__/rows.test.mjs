/**
 * rows.test.mjs: where a table may be cut (../measure/rows.js): which rows hold to the row under them and
 * which may be cut inside, from heights and cells given by hand (judgeRows), and the piece itself on a fake
 * page: what it reads as an empty cell, the marks it writes, the tables it leaves alone, the log, and the page
 * given back to the letter. Last, what of it is the stylesheet's: the rules that read the marks, and the
 * stray <br> between rows. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   rowsOf() writes a table's rows as text, one word a row: a height in px and the cells, f for a filled
 *   one and e for an empty one ('28fe'). The sheet is Letter's, 879px high. A new reason to hold two rows
 *   together, or a new limit, gets a case on each side of it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgeRows, ROW_MARK, tableRows } from '../measure/rows.js';
import { FURNITURE } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const SHEET = 879;
/** The table's type on paper, in px: a line is 16px, a row of n lines 16n + 12. */
const EM = 11.73;

/** Rows as judgeRows() takes them: '28ff 44fe' is a row of 28px with two filled cells and one of 44px whose second is empty. */
const rowsOf = (text, more = {}) =>
	text.split(' ').map((word, i) => {
		const [, height, cells] = /^(\d+)([fe]+)$/.exec(word);
		return { height: Number(height), em: EM, cells: [...cells].map((cell) => cell === 'f'), lines: true, ...more[i] };
	});
const judged = (text, { head = 29, more } = {}) => judgeRows(rowsOf(text, more), { head, sheet: SHEET });

test('a short first row holds to the second, a short last row to the one before it', () => {
	assert.deepEqual(judged('28ff 28ff 28ff 28ff 28ff'), { next: [0, 3], cut: [] });
	assert.deepEqual(judged('44ff 44ff 44ff 44ff'), { next: [0, 2], cut: [] }, 'two lines are short');
	assert.deepEqual(judged('60ff 28ff 28ff 60ff'), { next: [], cut: [] }, 'three are not: such a row can stand alone');
	assert.deepEqual(judged('28ff'), { next: [], cut: [] });
	assert.deepEqual(judged('28ff 28ff'), { next: [0], cut: [] });
});

test('a pair is let go where it would leave much of a sheet empty', () => {
	// (the table that was cut 232px above its sheet's foot: its last rows are 140 and 125px high)
	assert.deepEqual(judged('156ff 28ff 124ff 60ff 28ff 163ff 140ff 125ff', { head: 114 }), { next: [], cut: [] });
	assert.deepEqual(judged('28ff 28ff 28ff 76ff 28ff').next, [0, 3], 'the last two take 104px, under an eighth of a sheet');
	assert.deepEqual(judged('28ff 28ff 28ff 92ff 28ff').next, [0], '120px is over it: one line alone overleaf is the smaller fault');
	assert.deepEqual(judged('28ff 108ff 28ff 28ff 28ff', { head: 29 }).next, [0, 3], 'heading, first and second row: 165px, under a fifth of a sheet');
	assert.deepEqual(judged('28ff 108ff 28ff 28ff 28ff', { head: 58 }).next, [3], '194px is over it');
});

test('a row that opens a group stays with the next one, and so does a label over a full row', () => {
	assert.deepEqual(judged('60fff 60eff 60eff 60fff 60eff 60eff').next, [0, 3], 'filled first cell, an empty one under it');
	assert.deepEqual(judged('60fee 60fff 60fff 60fee 60fff').next, [0, 3], 'nothing but the first cell filled, a full row under it');
	assert.deepEqual(judged('60fee 60fee 60fee').next, [], 'a column of labels to be filled in is no group');
	assert.deepEqual(judged('60ff 60ff 60ff').next, []);
	assert.deepEqual(judged('60f 60f 60f').next, [], 'a table of one column has no labels');
	assert.deepEqual(judged('60ff 60ff 60ff 60ff', { more: { 1: { opens: true } } }).next, [1], 'a group told by the markup');
	assert.deepEqual(judged('60ff 60ff 60ff', { more: { 0: { heading: true } } }).next, [0], 'heading cells over the rest');
	assert.deepEqual(judged('60ff 60ff 60ff', { more: { 0: { heading: true }, 1: { heading: true }, 2: { heading: true } } }).next, [], 'not where every row is made of them');
	assert.deepEqual(judged('150ff 160ef 60ff').next, [], 'nor where the two take over a third of a sheet');
});

test('an empty row is no row: the last row that holds something counts, and an empty end stays with it', () => {
	assert.deepEqual(judged('28ff 28ff 28ff 28ff 13ee').next, [0, 2, 3]);
	assert.deepEqual(judged('60fe 13ee 60ff 60ff').next, [], 'no label over an empty row');
	assert.deepEqual(judged('60ff 13ee 60ff').next, [], 'and no group opened by one');
	assert.deepEqual(judged('13ee 13ee').next, [0]);
});

test('the empty rows of a table to be filled in by hand are its lines: two hold together at each end of it, as in any table', () => {
	const lines = `28ff${' 28ee'.repeat(40)}`;
	const form = (text) => judgeRows(rowsOf(text), { head: 29, sheet: SHEET, form: true }).next;
	assert.deepEqual(form(lines), [0, 39], 'the heading row never has one line alone under it, and none goes over alone');
	assert.equal(judged(lines).next.length, 40, 'held to the last filled row they were a block of 1149px');
	assert.deepEqual(form(`60ff${' 28ee'.repeat(5)}`), [4], 'a first row of three lines can stand alone here too');
	assert.deepEqual(form('28fe 28fe 28fe 28fe 28ee'), [0, 3], 'questions with a column for the answers');
	assert.deepEqual(form('28fee 28efe 28efe 28fee 28efe 28efe'), [0, 3, 4], 'a part and its first point, the last two points');
});

test('a row taller than a quarter of a sheet may be cut, and then asks for its first or last lines only', () => {
	assert.deepEqual(judged('28ff 28ff 219ff 28ff 28ff').cut, []);
	assert.deepEqual(judged('28ff 28ff 220ff 28ff 28ff').cut, [2]);
	assert.deepEqual(judged('60ff 60ff 400ff 60ff', { more: { 2: { lines: false } } }).cut, [], 'not one that holds a picture');
	assert.deepEqual(judged('28ff 300ff 28ff 28ff 28ff').next, [3], 'ten lines, the first row and the heading: 233px, over a fifth');
	assert.deepEqual(judged('28ff 28ff 28ff 300ff 28ff').next, [0, 3], 'its last three lines stay with a short last row');
	assert.deepEqual(judged('60fe 300ff 60ff').next, [0], 'a label stays with the first lines of a tall row');
});

/** What a browser gives a table: rows, cells, spans and heights (`px` by row, in the page's order; the last is used for the rest). */
function asTable(element, px) {
	const all = element.querySelectorAll('tr');
	element.rows = all;
	all.forEach((row, i) => {
		row.offsetHeight = px[Math.min(i, px.length - 1)];
		row.cells = row.children;
		for (const cell of row.cells) {
			cell.rowSpan = Number(cell.getAttribute('rowspan') || 1);
			cell.colSpan = Number(cell.getAttribute('colspan') || 1);
		}
	});
	element.offsetHeight = all.reduce((sum, row) => sum + row.offsetHeight, 0);
	return element;
}

function page() {
	const view = fakeView();
	const { doc } = view;
	// (the fake page has a table of its own, without what a browser gives one)
	for (const own of view.text.querySelectorAll('table')) own.remove();
	view.win.getComputedStyle = () => ({ fontSize: `${EM}px`, getPropertyValue: () => '' });
	Object.getPrototypeOf(doc.body).getClientRects = () => [];
	const row = (tag, cells) => h(doc, 'tr', {}, cells.map((cell) => (typeof cell === 'string' ? h(doc, tag, {}, cell) : cell)));
	const table = (px, { head = ['a', 'b'], bodies }) => asTable(h(doc, 'table', {}, h(doc, 'thead', {}, row('th', head)), bodies.map((rows) => h(doc, 'tbody', {}, rows.map((cells) => row('td', cells))))), px);
	return { view, doc, row, table };
}
const marksOf = (table) => table.rows.map((row) => row.getAttribute(ROW_MARK));

test('the piece reads the cells: white space alone is empty, a picture or a formula is not', () => {
	const { view, doc, table } = page();
	const cell = (...inside) => h(doc, 'td', {}, ...inside);
	const groups = view.text.appendChild(table([60], { bodies: [[['one', 'x'], [cell(' \u00a0\n'), 'x'], [cell(), 'x'], ['two', 'x'], [cell(h(doc, 'br')), 'x'], [cell(h(doc, 'img', { src: 'a.png' })), 'x']]] }));
	const ctx = view.contextFor();
	tableRows.apply(ctx);
	assert.deepEqual(marksOf(groups), [null, 'next', null, null, 'next', null, null], 'a heading row is never marked; the last row opens with a picture, so nothing is empty there');
	assert.deepEqual(view.log.read().steps.filter((step) => step.data && step.data.piece === 'rows').map((step) => step.data.tables.map(({ next, cut }) => ({ next, cut }))), [[{ next: [1, 4], cut: [] }]], 'logged once, rows counted from 1');
	assert.deepEqual(tableRows.facts(ctx), { next: 2, cut: 0 });
});

test('a spanning cell and one body of several open a group; a table with its rows straight under it is read the same', () => {
	const { view, doc, row, table } = page();
	const spans = view.text.appendChild(table([60], { bodies: [[['a', 'x'], [h(doc, 'td', { rowspan: '2' }, 'both'), 'x'], ['x'], ['b', 'x']]] }));
	const bodies = view.text.appendChild(table([60], { bodies: [[['a', 'x'], ['b', 'x'], ['c', 'x']], [['d', 'x'], ['e', 'x']], [['f', 'x']]] }));
	const plain = view.text.appendChild(asTable(h(doc, 'table', {}, row('th', ['a', 'b']), row('td', ['1', '2']), row('td', ['3', '4']), row('td', ['5', '6']), h(doc, 'br')), [60]));
	tableRows.apply(view.contextFor());
	assert.deepEqual(marksOf(spans), [null, null, 'next', null, null], 'the row under the spanning cell starts in the second column: it is no label');
	assert.deepEqual(marksOf(bodies), [null, 'next', null, null, 'next', null, null]);
	assert.deepEqual(marksOf(plain), ['next', null, null, null], 'heading cells in no <thead>');
});

test('a cell spread over the whole row is a label; one spread in the middle of a row is not', () => {
	const { view, doc, table } = page();
	const wide = (n, text) => h(doc, 'td', { colspan: String(n) }, text);
	const labels = view.text.appendChild(table([60], { head: ['a', 'b', 'c'], bodies: [[[wide(3, 'group')], ['1', '2', '3'], ['4', '5', '6'], [wide(2, 'one'), '3'], ['7', '8', '9']]] }));
	tableRows.apply(view.contextFor());
	assert.deepEqual(marksOf(labels), [null, 'next', null, null, null, null]);
});

test('a tall row of text may be cut; one with a picture, a listing or a displayed formula may not', () => {
	const { view, doc, table } = page();
	const holding = (inside) => view.text.appendChild(table([29, 60, 300, 60], { bodies: [[['a', 'x'], ['b', h(doc, 'td', {}, 'words ', inside)], ['c', 'x']]] }));
	const root = h(doc, 'span', { class: 'katex' }, h(doc, 'svg'), 'x');
	const text = holding(h(doc, 'em', {}, 'more words'));
	const formula = holding(root);
	const others = [h(doc, 'img', { src: 'a.png' }), h(doc, 'pre', {}, 'x'), h(doc, 'span', { class: 'katex-display' }, 'x'), h(doc, 'svg')].map(holding);
	tableRows.apply(view.contextFor());
	assert.equal(marksOf(text)[2], 'cut');
	assert.equal(marksOf(formula)[2], 'cut', 'the drawing inside a formula in the line is a part of the formula');
	for (const other of others) assert.equal(marksOf(other)[2], null);
});

test('what is small, hidden or inside another table is left alone, and the page comes back to the letter', () => {
	const { view, doc, table } = page();
	const small = view.text.appendChild(table([28], { bodies: [[['a', 'x'], ['', 'x'], ['', 'x']]] }));
	const hidden = view.text.appendChild(table([0], { bodies: [[['a', 'x'], ['', 'x']]] }));
	const inner = table([60], { bodies: [[['a', 'x'], ['', 'x'], ['', 'x'], ['b', 'x']]] });
	const outer = view.text.appendChild(table([60, 60, 28, 28, 300], { bodies: [[['a', h(doc, 'td', {}, inner)], ['a', 'x'], ['', 'x'], ['b', 'words']]] }));
	const before = pageText(doc);
	const ctx = view.contextFor();
	outer.rows = Array.from(outer.children).flatMap((section) => section.children);
	tableRows.apply(ctx);
	for (const table of [small, hidden, inner]) assert.deepEqual(marksOf(table).filter(Boolean), []);
	assert.ok(marksOf(outer).some(Boolean));
	assert.notEqual(pageText(doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
	const none = page().view;
	tableRows.apply(none.contextFor());
	assert.equal(none.log.read().steps.some((step) => step.data && step.data.piece === 'rows'), false, 'a page without tables says nothing');
});

test('the piece runs in the furniture, just before the boxes are read', () => {
	const ids = FURNITURE.map((piece) => piece.id);
	// (between the two stands only the piece that reads what prints next to what: it writes nothing)
	assert.deepEqual(ids.slice(ids.indexOf('rows'), ids.indexOf('boxes') + 1), ['rows', 'printed', 'boxes']);
	assert.equal(tableRows.order, 34);
});

test('the stylesheet reads both marks, counts the lines of a cut, and gives a stray <br> between rows no row', () => {
	const scss = readFileSync(new URL('../../../css/print/_tables.scss', import.meta.url), 'utf8');
	assert.match(scss, /tr\[data-pe-row~='next'\] \{ break-after: avoid; \}/);
	assert.match(scss, /tr\[data-pe-row~='cut'\] \{ break-inside: auto; \}/);
	const [, held] = /([^{}]*)\{ orphans: 10; widows: 3; \}/.exec(scss);
	for (const part of ['> td', '> th', 'p', 'li']) assert.ok(held.split(',').some((one) => one.trim().endsWith(`tr[data-pe-row~='cut'] ${part}`)), part);
	assert.match(scss, /:is\(table, thead, tbody, tfoot, tr\) > br \{ display: none !important; \}/);
	assert.doesNotMatch(scss, /tr:last-child[^{]*\{ break-before/, 'no rule for a last row whatever its height');
});

test('no selector of the stylesheet ends in a list of tags: the browser would try it on every element of the page', () => {
	const scss = readFileSync(new URL('../../../css/print/_tables.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const ends = Array.from(scss.matchAll(/([^{};]+)\{/g), ([, selectors]) => selectors.trim());
	assert.ok(ends.length > 20);
	for (const selectors of ends) assert.doesNotMatch(selectors, /[\s>+~]:is\(\w+(?:, \w+)+\)(?:::?[\w-]+)*(?:,\s*html|$)/, selectors);
});
