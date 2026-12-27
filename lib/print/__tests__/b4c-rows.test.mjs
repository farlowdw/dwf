/**
 * b4c-rows.test.mjs: attacks on what the fitting of tables (../fit/tables.js) takes for an empty row, for a table that is
 * to be filled in by hand, and for a table's narrowest width, beside the cases of its own test (tables.test.mjs): cells
 * drawn by the stylesheet alone, empty rows that part groups, a form longer than what is left of its sheet, boards,
 * captions, widths an author wrote, a measure that fails in the middle, and the page given back.
 * A case marked todo shows a fault that stands: the reason says what is seen on the sheet. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   put() makes a table with what a browser gives one (tHead, tBodies, rows, rowSpan) and puts it into the text; its
 *   narrowest width is `perEm` px for each px of its type, read from the style the rule sets while it measures. No other
 *   element is shown unless shown() says how. marks() gives the rows that carry a mark, by number from the heading row.
 *   When a fault is cured its case goes on without the todo.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import tables from '../fit/tables.js';
import { filled, tableRows } from '../measure/rows.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const TABLE_PX = 14;

function sheet() {
	const view = fakeView();
	const { doc, win, text } = view;
	const drawn = new Map();
	win.getComputedStyle = (element, part = '') => ({
		display: 'block', fontSize: `${TABLE_PX}px`, overflowX: 'visible', content: part && 'none', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none',
		...(drawn.get(element) || {})[part], getPropertyValue: () => '',
	});
	Object.getPrototypeOf(doc.body).getClientRects = () => [];
	text.clientWidth = 663;
	for (const own of text.querySelectorAll('table')) own.remove();
	const rowOf = (tag) => (cells) => h(doc, 'tr', {}, cells.map((cell) => (typeof cell === 'string' ? h(doc, tag, {}, cell) : cell)));
	/** A table: `bodies` is a list of <tbody>, each a list of rows (or `rows`, one of them). */
	const put = ({ head = null, rows = [], bodies = [rows], caption = null, style = null, perEm = 20, into = text } = {}) => {
		const thead = head && h(doc, 'thead', {}, rowOf('th')(head));
		const groups = bodies.map((body) => h(doc, 'tbody', {}, body.map(rowOf('td'))));
		const table = h(doc, 'table', style ? { style } : {}, caption && h(doc, 'caption', {}, caption), thead, groups);
		table.tHead = thead;
		table.tBodies = groups;
		table.rows = table.querySelectorAll('tr');
		for (const group of [thead, ...groups].filter(Boolean)) group.rows = group.children;
		for (const row of table.rows) {
			row.cells = row.children;
			row.sectionRowIndex = row.parentElement.children.indexOf(row);
			for (const cell of row.cells) for (const [span, name] of [['rowSpan', 'rowspan'], ['colSpan', 'colspan']]) cell[span] = Number(cell.getAttribute(name) || 1);
		}
		table.getClientRects = () => [{}];
		table.getBoundingClientRect = function boxOf() {
			const px = parseFloat(this.style.getPropertyValue('font-size')) || TABLE_PX;
			return { left: 0, top: 0, width: this.style.getPropertyValue('width') === 'min-content' ? px * perEm : 600, height: 0 };
		};
		return into.appendChild(table);
	};
	const cell = (...inside) => h(doc, 'td', {}, ...inside);
	/** An element shown with a box of so many px, and what the page's styles say of it and of its ::before and ::after. */
	const shown = (element, width, height, styles = {}, before = {}, after = {}) => {
		drawn.set(element, { '': styles, '::before': before, '::after': after });
		return Object.assign(element, { getClientRects: () => [{}], getBoundingClientRect: () => ({ width, height }) });
	};
	return { view, doc, text, put, cell, shown, apply: (options) => { const ctx = view.contextFor(options); tables.apply(ctx); return ctx; } };
}

const marks = (table) => Object.fromEntries(['hide', 'last', 'first', 'gap', 'rank'].flatMap((name) => {
	const at = table.rows.flatMap((row, i) => (row.hasAttribute(`data-pe-${name}`) ? [i] : []));
	return at.length ? [[name, at]] : [];
}));
const isForm = (table) => table.hasAttribute('data-pe-form');
const NONE = ['', ''];

test('what counts as nothing in a cell: white space, a no-break space, an empty paragraph, a break; and what does not', () => {
	const { doc, put, cell, shown, apply } = sheet();
	const el = (tag, attributes = {}, ...inside) => h(doc, tag, attributes, ...inside);
	const under = (...cells) => put({ head: ['A', 'B'], rows: [['a', 'b'], cells] });
	const nothing = [
		under('', ''), under('\u00a0', ' \n\t'), under(cell(el('br')), cell(el('p'))), under(cell(el('span', {}, ' ')), ''),
		// (a space that is kept and a break hold a box open, and show nothing in it; so does a box an author gave a height)
		under(cell(shown(el('p', {}, '\u00a0'), 100, 16)), cell(shown(el('p', {}, el('br')), 100, 16))),
		under(cell(shown(el('div', { style: 'height: 60px' }), 100, 60)), ''),
		// (a class that draws nothing; an anchor; the rules of the table round a cell, and what clears a float in it)
		under(cell(shown(el('i', { class: 'icon' }), 0, 16)), cell(shown(el('a', { id: 'here' }), 0, 16))),
		under(shown(cell(), 100, 28, { borderBottomWidth: '1px' }, { content: '""', width: '0px', height: '0px' }), ''),
		under(cell(shown(el('i', { class: 'icon' }), 12, 16, {}, { content: 'normal' }, { content: '" "', width: 'auto', height: 'auto' })), ''),
	];
	const something = [
		under('', '0'), under(cell(el('input', { type: 'checkbox' })), ''), under('', cell(el('span', {}, el('svg')))),
		under(cell(el('img', { src: 'a.png' })), ''), under('', '\u200b'),
		under(cell(shown(el('b', { class: 'badge' }, '\u00a0'), 9, 9, { backgroundColor: 'rgb(200, 0, 0)' })), ''),
		under(cell(shown(el('span', { class: 'box' }), 9, 9, { borderLeftWidth: '1px' })), ''),
		under('', shown(cell(), 100, 28, { backgroundColor: 'rgb(255, 0, 0)' })),
	];
	apply();
	nothing.forEach((table, k) => assert.deepEqual(marks(table), { hide: [2], last: [1] }, `nothing ${k}`));
	something.forEach((table, k) => assert.deepEqual(marks(table), {}, `something ${k}`));
});

test('a table with a foot, and one whose cells span rows, keep every row; one in another\'s cell is not looked at', () => {
	const { doc, put, cell, apply } = sheet();
	const footed = put({ head: ['A', 'B'], rows: [['a', 'b'], NONE] });
	footed.tFoot = footed.appendChild(h(doc, 'tfoot', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'sum'))));
	const spanning = put({ head: ['A', 'B'], rows: [[h(doc, 'td', { rowspan: '2' }, 'both'), 'b'], [''], NONE] });
	const holder = cell('x');
	const outer = put({ head: ['A', 'B'], rows: [[holder, 'b']] });
	const inner = put({ rows: [['a', 'b'], NONE], into: holder });
	apply();
	for (const table of [footed, outer, inner]) assert.deepEqual(marks(table), {});
	assert.equal(marks(spanning).hide, undefined);
});

test('the empty rows between and after several bodies are told by where they stand in the table, not in their body', () => {
	const { put, apply } = sheet();
	const grouped = put({ head: ['A', 'B'], bodies: [[['a', 'b'], NONE], [['c', 'd']], [NONE], [['e', 'f'], NONE]] });
	apply();
	assert.deepEqual(marks(grouped), { hide: [6], last: [5], gap: [2, 4] });
	assert.equal(isForm(grouped), false);
});

test('widths and sizes an author wrote on a table are given back to the letter, whatever was measured', () => {
	const { put, apply, doc } = sheet();
	const styles = ['width: 300px', 'font-size: 20px; width: 50% !important', 'width:min-content;font-size:9px', 'color: red'];
	for (const style of styles) put({ head: ['A', 'B'], rows: [['a', 'b']], style });
	put({ head: ['A', 'B'], rows: [['a', 'b']], perEm: 90, style: 'width: 10em' });
	const before = pageText(doc);
	const ctx = apply();
	assert.deepEqual(doc.querySelectorAll('table').slice(0, 4).map((table) => table.getAttribute('style')), styles, 'the measuring leaves no trace while the edition is on');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('where the third of five tables cannot be measured, all five have their own width again', () => {
	const { put, view, doc } = sheet();
	const five = Array.from({ length: 5 }, (_, k) => put({ head: ['A', 'B'], rows: [['a', 'b']], style: k % 2 ? 'width: 200px' : null }));
	const before = pageText(doc);
	five[2].getBoundingClientRect = () => { throw new Error('no layout'); };
	const ctx = view.contextFor({});
	assert.throws(() => tables.apply(ctx), /no layout/);
	assert.equal(pageText(doc), before);
	assert.equal(ctx.ledger.size, 0);
});

test('two empty rows that part two groups do not make a list a table to be filled in; two at its end do, and one there is none', () => {
	const { put, apply } = sheet();
	const head = ['Name', 'Kind'];
	const parted = put({ head, rows: [['a', 'b'], ['c', 'd'], NONE, NONE, ['e', 'f'], ['g', 'h']].map((row) => row.map((word) => word && `${word}, in words`)) });
	const bodies = put({ head, bodies: [[['a word', 'b'], NONE], [NONE, ['c', 'd']]] });
	const written = put({ head, rows: [['a word', 'b'], NONE, NONE] });
	const both = put({ head, rows: [['a word', 'b'], NONE, NONE, ['c', 'd'], NONE, NONE, NONE] });
	const left = put({ head, rows: [['a word', 'b'], ['c', 'd'], NONE] });
	const blank = put({ rows: [NONE, NONE] });
	apply();
	assert.deepEqual([parted, bodies, written, both, left, blank].map(isForm), [false, false, true, true, false, true]);
	assert.deepEqual([parted, bodies].map(marks), [{ gap: [3, 4] }, { gap: [2, 3] }], 'the space stays that parts them');
	assert.deepEqual(marks(left), { hide: [3], last: [2] }, 'what an editor leaves behind is no line to write on');
});

test('a heading that stands over two columns, and a heading row in no <thead> (JSX), name what is to be filled in', () => {
	const { doc, put, apply } = sheet();
	const over = (n, words) => h(doc, 'th', { colspan: String(n) }, words);
	const answers = put({ head: ['Question', over(2, 'Answers')], rows: [['One', '', ''], ['Two', '', '']] });
	const unnamed = put({ head: ['Question', over(2, '')], rows: [['One', '', ''], ['Two', '', '']] });
	const heading = (...names) => names.map((name) => h(doc, 'th', {}, name));
	const jsx = put({ rows: [heading('Task', 'Minutes'), ['Read', ''], ['Write', '']] });
	const list = put({ rows: [heading('Task', 'Minutes'), ['Read', '5'], NONE] });
	const names = put({ rows: [heading('Task'), ...['one', 'two'].map((name) => [h(doc, 'th', {}, name)])] });
	apply();
	assert.deepEqual([answers, unnamed, jsx, list, names].map((table) => table.getAttribute('data-pe-form')), ['1 2', null, '1', null, null]);
	assert.deepEqual(marks(list), { hide: [2], last: [1] });
});

test('the rows to write on of a long form may stand on two sheets', () => {
	const { put, apply, text } = sheet();
	const form = put({ head: ['When', 'What'], rows: [['Monday', 'first'], ...Array.from({ length: 40 }, () => NONE)] });
	for (const row of form.rows) row.offsetHeight = 28;
	form.offsetHeight = 28 * form.rows.length;
	form.parentElement.clientWidth = 663;
	const ctx = apply();
	assert.equal(isForm(form), true);
	tableRows.apply(ctx);
	const held = form.rows.flatMap((row, i) => (row.matches('[data-pe-row~="next"]') ? [i] : []));
	assert.deepEqual(held, [1, 40], 'the first two under the heading row, and the last two');
	assert.equal(text.querySelectorAll('[data-pe-row~="next"]').length, 2);
});

test('a cell with a gauge in it is not empty', () => {
	const { doc, put, cell, apply } = sheet();
	const gauge = (tag, value) => cell(h(doc, tag, { value, max: '1' }));
	const shares = put({ head: ['Part', 'Done'], rows: [['one', gauge('progress', '0.4')], ['two', gauge('meter', '0.9')]] });
	const alone = put({ rows: [[gauge('meter', '0.1'), gauge('meter', '0.2')], ['a', 'b']] });
	apply();
	assert.equal(isForm(shares), false);
	assert.deepEqual(marks(alone), {});
});

test('a cell whose sign the stylesheet draws (a swatch, an icon of a font) is not empty', () => {
	const { doc, put, cell, shown, apply } = sheet();
	const swatch = (colour) => cell(shown(h(doc, 'span', { style: `display:inline-block;width:1em;height:1em;background:${colour}` }), 14, 14, { backgroundColor: colour }));
	const icon = (content, width, height) => shown(h(doc, 'i', { class: 'icon icon-check' }), width, height, {}, { content });
	const colours = put({ head: ['Colour', 'Name'], rows: [[swatch('rgb(200, 0, 0)'), 'Red'], [swatch('rgb(0, 0, 200)'), 'Blue']] });
	const features = put({ head: ['Feature', 'Free', 'Paid'], rows: [['One', cell(icon('"\ue001"', 12, 16)), ''], ['Two', '', cell(icon('url("a.svg")', 0, 0))]] });
	// (the cell itself has the sign)
	const own = (...how) => shown(cell(), 100, 28, ...how);
	const written = put({ head: ['Feature', 'Paid'], rows: [['One', own({}, { content: '"+"' })], ['Two', own({}, {}, { content: 'counter(a)' })]] });
	const drawn = put({ head: ['Feature', 'Paid'], rows: [['One', own({}, { content: '""', width: '5px', height: '9px' })], ['Two', '']] });
	const nothing = put({ head: ['Feature', 'Paid'], rows: [['One', cell(icon('none', 12, 16))], ['Two', cell(h(doc, 'i', { class: 'icon', hidden: '' }))]] });
	apply();
	assert.deepEqual([colours, features, written, drawn, nothing].map(isForm), [false, false, false, false, true]);
});

test('a cell that is nothing but its own colour is a swatch, and printed; no such colour is where words of the table stand on theirs', () => {
	const { doc, put, view, apply } = sheet();
	const { getComputedStyle } = view.win;
	// (as the stylesheet has it: no ground in a cell, but for a swatch)
	view.win.getComputedStyle = (element, part) => ({ ...getComputedStyle(element, part), ...(element.matches('[data-pe-swatch]') ? { backgroundColor: 'rgb(200, 0, 0)' } : {}) });
	const coloured = (colour, words = '') => Object.assign(h(doc, 'td', { style: `background: ${colour}` }, words), { getClientRects: () => [{}], getBoundingClientRect: () => ({ width: 40, height: 28 }) });
	const colours = put({ head: ['Colour', 'Name'], rows: [[coloured('#c00'), 'Red'], [coloured('#00c', '\u00a0'), 'Blue']] });
	const bar = put({ rows: [['', 'a word'], [coloured('#c00'), coloured('#0c0')]] });
	const squares = put({ rows: [[coloured('#eee'), coloured('#999', 'K')], [coloured('#999'), coloured('#eee')], ['', '']] });
	const old = put({ head: ['Colour', 'Name'], rows: [[Object.assign(h(doc, 'td', { bgcolor: 'red' }), { getClientRects: () => [{}], getBoundingClientRect: () => ({ width: 40, height: 28 }) }), 'Red']] });
	const before = pageText(doc);
	const ctx = apply();
	const swatches = (table) => table.querySelectorAll('td').flatMap((one, i) => (one.hasAttribute('data-pe-swatch') ? [i] : []));
	assert.deepEqual([colours, bar, squares, old].map(swatches), [[0, 2], [2, 3], [], [0]]);
	assert.deepEqual([colours, bar, squares, old].map(isForm), [false, false, false, false]);
	assert.deepEqual(marks(bar), {}, 'a row of colours is no empty row');
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a board keeps its empty ranks: where a sign stands in it is what it says', () => {
	const { put, apply } = sheet();
	const middle = put({ rows: [['', '', ''], ['', 'X', ''], ['', '', '']] });
	const opened = put({ head: ['a', 'b', 'c'], rows: [['', 'X', ''], ['', '', ''], ['', '', '']] });
	const full = put({ rows: [['X', 'O', 'X'], ['O', 'X', 'O'], ['', '', '']] });
	const all = (sign, n = 8) => Array.from({ length: n }, () => sign);
	const chess = put({ head: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], rows: [all('R'), all('p'), ...Array.from({ length: 4 }, () => all('')), all('P'), all('R')] });
	const stacked = put({ rows: [all('', 7), all('', 7), all('', 7), all('o', 7)] });
	const scattered = put({ rows: [all('', 4), ['', '', 'o', '']] });
	apply();
	assert.deepEqual([middle, opened, full, chess, stacked, scattered].map(marks), [[0, 2], [2, 3], [2], [3, 4, 5, 6], [0, 1, 2], [0]].map((rank) => ({ rank })));
	assert.deepEqual([middle, opened, full, chess, stacked, scattered].map(isForm), Array.from({ length: 6 }, () => false));
});

test('what is no board: words in a cell or over a column, one column of labels, a grid of signs that only runs short at its end', () => {
	const { put, apply } = sheet();
	const words = put({ rows: [['', ''], ['one', ''], ['', 'X']] });
	const named = put({ head: ['Day', 'Km'], rows: [['', '5'], ['2', ''], NONE] });
	const signs = put({ rows: [['p', 'q'], ['r', ''], NONE] });
	const labels = put({ head: ['', 'a'], rows: [['1', ''], ['2', ''], NONE] });
	const blank = put({ rows: [['', '', ''], ['', '', ''], ['', '', '']] });
	apply();
	assert.deepEqual([words, named, signs].map(marks), [{ hide: [0], last: [2], first: [1] }, { hide: [3], last: [2] }, { hide: [2], last: [1] }]);
	assert.deepEqual([labels, blank].map((table) => [marks(table), table.getAttribute('data-pe-form')]), [[{}, '1'], [{}, '']], 'these are to be written on');
});

test('a table with a caption and nothing else keeps its caption', () => {
	const { put, apply } = sheet();
	const planned = put({ rows: [NONE], caption: 'Table 4: to come' });
	const bare = put({ rows: [NONE], caption: ' ' });
	const none = put({ rows: [], caption: 'Table 5' });
	const headed = put({ head: ['A', 'B'], rows: [NONE], caption: 'Table 6' });
	apply();
	assert.deepEqual([planned, bare, none, headed].map((table) => ['hide', 'titled'].filter((name) => table.hasAttribute(`data-pe-${name}`)).join()), ['titled', 'hide', 'titled', '']);
	assert.deepEqual(marks(planned), { hide: [0] }, 'its empty row goes, as any table\'s last');
});

test('all tables are read before the first is marked', () => {
	const { doc, put, cell, apply } = sheet();
	const seen = [];
	for (let k = 0; k < 3; k += 1) {
		const sign = h(doc, 'span', { class: 'tick' });
		sign.getClientRects = () => {
			seen.push(doc.querySelectorAll('[data-pe-form], [data-pe-hide], [data-pe-last]').length);
			return [];
		};
		put({ head: ['A word', 'B'], rows: [['one', cell(sign)], NONE] });
	}
	apply();
	assert.ok(seen.length >= 3);
	assert.deepEqual(new Set(seen), new Set([0]), 'a box asked for after a mark has the page laid out again');
});

test('a cell without a letter is asked about once in an enter, whichever piece asks, and again in the next', () => {
	const { view, put, cell, shown } = sheet();
	const { getComputedStyle } = view.win;
	let asked = 0;
	view.win.getComputedStyle = (...what) => {
		asked += 1;
		return getComputedStyle(...what);
	};
	const styles = {};
	const bare = shown(cell(), 100, 28, styles);
	put({ rows: [[bare, 'a word']] });
	const ctx = view.contextFor({});
	assert.equal(filled(ctx, bare), false);
	const once = asked;
	assert.ok(once > 0);
	assert.deepEqual([filled(ctx, bare), asked], [false, once], 'a month of forty habits was asked about twice, 1240 cells in 11ms');
	styles.backgroundColor = 'rgb(200, 0, 0)';
	assert.equal(filled(view.contextFor({}), bare), true, 'with other options the stylesheet may draw something there');
});
