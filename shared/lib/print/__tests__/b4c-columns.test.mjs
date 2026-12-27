/**
 * b4c-columns.test.mjs: attacks on how tables share the sheet's width (../fit/columns.js), beside the cases of its own
 * test (columns.test.mjs): an odd table among others, families put in another order or parted by what is not shown, a
 * table that is to be filled in where its labels are long or its box is small, what is put into a cell after its width is
 * fixed, the one Range that all tables are read with, and the page given back.
 * A case marked todo shows a fault that stands: the reason says what is seen on the sheet. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   sheet() is a small typesetter behind the fake page: every letter is 10px wide and a space 3, lines are broken at
 *   spaces only, and a piece of code wider than its column is cut anywhere. put() makes a table with the widths the
 *   browser gave its columns. Unlike the fake page's own, its getComputedStyle refuses what is no element, as a browser's
 *   does. When a fault is cured its case goes on without the todo.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { tableColumns, WIDTHS_MARK } from '../fit/columns.js';
import { piecesFor } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { furnitureView } from './furniturePage.mjs';

const LETTER = 10;
const SPACE = 3;
const LEADING = 16;
const AROUND = 12;
const GUTTER = 13;
const ROOM = 660;
/** An inch, in px: the least a column to write a word in can be. */
const INCH = 96;

function sheet() {
	const view = fakeView();
	const { doc, win } = view;
	for (const own of view.text.querySelectorAll('table')) own.remove();
	const widthsOf = (table) => {
		if (!table.hasAttribute(WIDTHS_MARK)) return table.widths;
		const whole = Math.min(ROOM, parseFloat(table.style.getPropertyValue('--pe-table-width')) || ROOM);
		return table.querySelectorAll('col').map((col) => (parseFloat(col.style.getPropertyValue('--pe-col')) * whole) / 100);
	};
	/** The columns a cell stands in: the number of its first, and of the one after its last. */
	const columnsOf = (cell) => {
		const before = cell.parentElement.children.slice(0, cell.parentElement.children.indexOf(cell));
		const from = before.reduce((all, one) => all + (one.colSpan || 1), 0);
		return [from, from + (cell.colSpan || 1)];
	};
	const acrossOf = (cell) => widthsOf(cell.closest('table')).slice(...columnsOf(cell)).reduce((all, width) => all + width, 0);
	const isLast = (cell) => cell.nextElementSibling === null;

	/** Every letter of a cell where it stands: { node, at, line, x }. */
	const lettersOf = (cell) => {
		const room = acrossOf(cell) - (isLast(cell) ? 0 : GUTTER);
		const placed = [];
		let line = 0;
		let x = 0;
		const walk = (parent) => {
			for (const node of parent.childNodes) {
				if (node.nodeType !== 3) {
					walk(node);
					continue;
				}
				const cut = Boolean(node.parentElement.closest('code'));
				for (const { 0: word, index } of node.nodeValue.matchAll(/\S+/g)) {
					const wide = word.length * LETTER;
					if (x > 0 && index > 0) x += SPACE;
					if (x > 0 && x + wide > room) [line, x] = [line + 1, 0];
					Array.from(word).forEach((_, k) => {
						if (cut && x > 0 && x + LETTER > room) [line, x] = [line + 1, 0];
						placed.push({ node, at: index + k, line, x });
						x += LETTER;
					});
				}
			}
		};
		walk(cell);
		return placed;
	};
	const linesOf = (cell) => Math.max(1, ...lettersOf(cell).map((letter) => letter.line + 1));

	win.getComputedStyle = (element) => {
		if (!element || element.nodeType !== 1) throw new TypeError('Failed to execute \'getComputedStyle\' on \'Window\': parameter 1 is not of type \'Element\'.');
		return {
			display: 'block', fontSize: '12px', lineHeight: `${LEADING}px`, paddingTop: '6px', paddingBottom: '5px', borderBottomWidth: '1px',
			paddingLeft: '0px', paddingRight: /^t[dh]$/.test(element.localName) && !isLast(element) ? `${GUTTER}px` : '0px',
			textAlign: element.style.getPropertyValue('text-align') || 'left', getPropertyValue: () => '',
		};
	};
	doc.createRange = () => ({
		setStart(node, at) { this.has = (letter) => letter.node === node && letter.at >= at && letter.at < this.end; this.own = node; },
		setEnd(node, at) { this.end = at; },
		selectNodeContents(node) { this.has = (letter) => node.contains(letter.node); this.own = node; },
		getClientRects() {
			const lines = new Map();
			const at = this.own.nodeType === 3 ? this.own.parentElement : this.own;
			for (const { line, x } of lettersOf(at.closest('td, th')).filter(this.has)) {
				const box = lines.get(line) || { left: x, right: x };
				lines.set(line, { left: Math.min(box.left, x), right: Math.max(box.right, x + LETTER) });
			}
			return Array.from(lines, ([line, { left, right }]) => ({ left, right, top: line * LEADING, bottom: (line + 1) * LEADING, width: right - left, height: LEADING }));
		},
		getBoundingClientRect() { return { width: Math.max(0, ...this.getClientRects().map((box) => box.width)) }; },
	});

	/** A table under a heading row (`head: false`: without one), its columns as wide as the browser made them. */
	const put = (widths, rows, { head = true, form = null, shown = true, into = view.text } = {}) => {
		const [first, ...rest] = rows.map((cells, r) => h(doc, 'tr', {}, cells.map((cell) => (typeof cell === 'string' ? h(doc, head && r === 0 ? 'th' : 'td', {}, cell) : cell))));
		const table = into.appendChild(head ? h(doc, 'table', {}, h(doc, 'thead', {}, first), h(doc, 'tbody', {}, rest)) : h(doc, 'table', {}, h(doc, 'tbody', {}, first, rest)));
		if (form !== null) table.setAttribute('data-pe-form', form);
		table.widths = widths;
		table.rows = table.querySelectorAll('tr');
		for (const row of table.rows) {
			row.cells = row.children;
			// (Chrome gives a row without a cell the height of a line where the row over it spans down to it)
			Object.defineProperty(row, 'offsetHeight', { get: () => Math.max(1, ...row.children.map(linesOf)) * LEADING + AROUND });
			for (const cell of row.cells) {
				cell.colSpan = Number(cell.getAttribute('colspan') || 1);
				cell.rowSpan = Number(cell.getAttribute('rowspan') || 1);
				cell.getBoundingClientRect = () => ({ left: 0, width: acrossOf(cell) });
			}
		}
		table.getBoundingClientRect = () => (shown
			? { left: 0, width: widthsOf(table).reduce((all, width) => all + width, 0), height: table.rows.reduce((all, row) => all + row.offsetHeight, 0) }
			: { left: 0, width: 0, height: 0 });
		table.clientWidth = ROOM;
		table.scrollWidth = ROOM;
		table.parentElement.clientWidth = ROOM;
		return table;
	};
	/** The widths of a table's columns as they stand now, in whole px. */
	const stands = (table) => widthsOf(table).map(Math.round);
	return { view, doc, put, stands, linesOf };
}

const words = (n, letters = 9) => Array.from({ length: n }, () => 'w'.repeat(letters)).join(' ');
const nameOf = (letters) => 'n'.repeat(letters);

/** A table with long names of code beside prose, the prose starved by them: `k` makes it another table. */
const starved = (doc, k) => {
	const name = () => h(doc, 'td', {}, h(doc, 'code', {}, `packages/engine/widthOf${'Column'.repeat(1 + k)}s.js`));
	const wide = 340 + 40 * (k % 3);
	return [[wide, 90, 230 - 40 * (k % 3)], [[`Name ${'x'.repeat(k + 1)}`, 'What', 'Note'], [name(), words(12, 4 + (k % 3)), 'short'], [name(), words(10 + k, 5), 'a note']]];
};

test('one table with a row that has no cell leaves the other tables of the page their widths', () => {
	const { put, stands, view, doc } = sheet();
	const helped = put(...starved(doc, 0));
	const odd = put([113, 113], [['d', 'e'], [], ['one', 'two']]);
	const ctx = view.contextFor();
	ctx.safe('columns', () => tableColumns.apply(ctx));
	assert.equal(helped.hasAttribute(WIDTHS_MARK), true);
	assert.deepEqual(stands(odd), [113, 113]);
	assert.deepEqual(view.log.read().issues, []);
});

test('odd tables are left as they are, fail nothing, and take the widths off no other', () => {
	const { put, view, doc } = sheet();
	const cell = (attributes, ...inside) => h(doc, 'td', attributes, ...inside);
	const two = () => put([73, 100], [['Name', 'Kind'], ['n', 'k']]);
	const empty = (...inside) => {
		const table = view.text.appendChild(h(doc, 'table', {}, ...inside));
		Object.assign(table, { rows: [], clientWidth: ROOM, scrollWidth: ROOM });
		table.getBoundingClientRect = () => ({ left: 0, width: 40, height: 16 });
		return table;
	};
	const odd = {
		'no rows': empty(),
		'a caption and no row': empty(h(doc, 'caption', {}, 'Some words')),
		'a first row without a cell': put([113, 113], [[], ['one', 'two']]),
		'no row has a cell': put([], [[], []]),
		'a row of heading cells and nothing else': put([113, 113], [['one', 'two']]),
		'a cell over all columns in the heading': put([113, 113], [[h(doc, 'th', { colspan: '2' }, 'both')], ['one', 'two']]),
		'a cell over all columns under a heading': put([113, 113], [['a', 'b'], [cell({ colspan: '2' }, 'both')]]),
		'a table in a cell': put([113, 113], [['a', 'b'], ['one', cell({}, h(doc, 'table', {}, h(doc, 'tr', {}, cell({}, 'x'))))]]),
		'no heading row': put([113, 113], [['one', 'two'], ['three', 'four']], { head: false }),
		'a row longer than the others': put([113, 113, 60], [['a', 'b'], ['one', 'two', 'three'], ['four', 'five']]),
	};
	const outer = odd['a table in a cell'];
	const inner = outer.querySelector('table');
	Object.assign(inner, { widths: [20], rows: inner.querySelectorAll('tr') });
	inner.getBoundingClientRect = () => ({ left: 0, width: 20, height: 16 });
	outer.rows = outer.rows.filter((row) => !inner.contains(row));
	const helped = put(...starved(doc, 0));
	const family = [two(), put([113, 60], [['Name', 'Kind'], ['nnnnnn', 'k']])];
	const own = pageText(doc);
	const ctx = view.contextFor();
	ctx.safe('columns', () => tableColumns.apply(ctx));
	assert.deepEqual(view.log.read().issues, []);
	for (const [what, table] of Object.entries(odd)) assert.equal(table.hasAttribute(WIDTHS_MARK), false, what);
	for (const table of [helped, ...family]) assert.equal(table.hasAttribute(WIDTHS_MARK), true);
	ctx.ledger.restore();
	assert.equal(pageText(doc), own);
});

test('a table that cannot be read costs itself its widths, and a family no more than its own', () => {
	const { put, stands, view, doc } = sheet();
	const helped = put(...starved(doc, 0));
	const broken = put([113, 113], [['d', 'e'], ['one', 'two']]);
	broken.getBoundingClientRect = () => { throw new Error('no box'); };
	const family = [put([73, 100], [['Name', 'Kind'], ['n', 'k']]), put([113, 60], [['Name', 'Kind'], ['nnnnnn', 'k']])];
	const next = put(...starved(doc, 1));
	const ctx = view.contextFor();
	ctx.safe('columns', () => tableColumns.apply(ctx));
	assert.deepEqual([helped, broken, ...family, next].map((table) => table.hasAttribute(WIDTHS_MARK)), [true, false, true, true, true]);
	assert.equal(new Set(family.map((one) => stands(one).join())).size, 1);
	assert.deepEqual(view.log.read().issues.map(({ code }) => code), ['failed:columns'], 'said once');
	ctx.ledger.restore();

	// (and one whose cells cannot be read, once it is known that it could gain)
	const [name] = helped.querySelector('code').childNodes;
	const { createRange } = doc;
	doc.createRange = () => {
		const range = createRange();
		const { setStart } = range;
		return Object.assign(range, { setStart(node, at) { if (node === name) throw new Error('no text'); setStart.call(this, node, at); } });
	};
	helped.widths = [360, 90, 210];
	const again = view.contextFor();
	again.safe('columns', () => tableColumns.apply(again));
	assert.deepEqual([helped, ...family, next].map((table) => table.hasAttribute(WIDTHS_MARK)), [false, true, true, true]);
});

test('a table that is not shown, or that the edition made, does not part two of one family', () => {
	const { put, stands, view } = sheet();
	const two = (first, more) => put([first * LETTER + GUTTER, 100], [['Name', 'Kind'], [nameOf(first), 'k'.repeat(10)]], more);
	const one = two(6);
	put([73, 100], [['Other', 'Names'], ['a', 'b']], { shown: false });
	const next = two(10);
	put([73, 100], [['Other', 'Names'], ['a', 'b']]).setAttribute('data-pe-gen', '');
	const last = two(4);
	tableColumns.apply(view.contextFor());
	assert.deepEqual([one, next, last].map(stands), [[114, 101], [114, 101], [114, 101]]);
});

test('a family comes to the same widths in whatever order its tables stand', () => {
	const made = [[6, 10], [12, 40], [4, 6], [9, 22]];
	const widthsIn = (order) => {
		const { put, stands, view } = sheet();
		const family = order.map((k) => put([made[k][0] * LETTER + GUTTER, made[k][1] * LETTER], [['Name', 'What'], [nameOf(made[k][0]), 'k'.repeat(made[k][1])]]));
		tableColumns.apply(view.contextFor());
		const all = new Set(family.map((one) => stands(one).join()));
		assert.equal(all.size, 1);
		return [...all][0];
	};
	const first = widthsIn([0, 1, 2, 3]);
	for (const order of [[3, 2, 1, 0], [1, 0, 3, 2], [2, 3, 0, 1]]) assert.equal(widthsIn(order), first);
});

test('tables read one after the other with the one Range come out as each does on a page of its own', () => {
	const several = sheet();
	const all = [0, 1, 2, 3, 4].map((k) => several.put(...starved(several.doc, k)));
	tableColumns.apply(several.view.contextFor());
	const alone = [0, 1, 2, 3, 4].map((k) => {
		const own = sheet();
		const table = own.put(...starved(own.doc, k));
		tableColumns.apply(own.view.contextFor());
		return [own.stands(table), table.querySelectorAll('wbr').length];
	});
	assert.deepEqual(all.map((table) => [several.stands(table), table.querySelectorAll('wbr').length]), alone);
	assert.ok(new Set(alone.map(String)).size > 2, 'and they are not all alike');
});

test('entered, left and entered again, with another option between, the widths are the same and nothing stays behind', () => {
	const { put, stands, view, doc } = sheet();
	const family = [[6, 10], [12, 40], [4, 6]].map(([a, b]) => put([a * LETTER + GUTTER, b * LETTER], [['Name', 'What'], [nameOf(a), 'k'.repeat(b)]]));
	const long = put(...starved(doc, 1));
	const form = put([73, 43, 60], [['Name', 'One', 'Second'], ['first', '', ''], ['x', '', '']], { form: '1 2' });
	const own = pageText(doc);
	const seen = [{}, { density: 'compact' }, {}].map((options) => {
		const ctx = view.contextFor(options);
		tableColumns.apply(ctx);
		const widths = [...family, long, form].map(stands);
		ctx.ledger.restore();
		assert.equal(pageText(doc), own);
		return widths;
	});
	assert.deepEqual(seen[2], seen[0]);
	assert.notDeepEqual(seen[0], [...family, long, form].map(stands));
});

test('the number of a link\'s note stands in its cell before the widths of the tables are read', () => {
	const view = furnitureView();
	const ctx = view.contextFor({ links: 'notes' });
	for (const piece of piecesFor({}).furniture) {
		if (piece.id === 'columns') break;
		piece.apply(ctx);
	}
	assert.ok(view.text.querySelectorAll('[data-pe-ref]').length > 0, 'no link has its number yet');
});

test('a table is read again when the numbers after its links are others, or longer', () => {
	// (the widths of an earlier look are kept for the page view, and a look is known by how the table stands: with its links as notes, without, and with ten more links before it)
	const { put, view, doc } = sheet();
	const link = () => {
		const one = h(doc, 'a', { href: 'https://elsewhere.test/' }, words(3));
		one.getClientRects = () => [];
		return h(doc, 'td', {}, one);
	};
	const [widths, rows] = starved(doc, 0);
	const table = put(widths, rows.map((row, r) => (r === 0 ? row : [row[0], link(), row[2]])));
	let read = 0;
	const createRange = doc.createRange;
	doc.createRange = () => {
		const range = createRange();
		const { getClientRects } = range;
		return Object.assign(range, { getClientRects() { read += 1; return getClientRects.call(this); } });
	};
	const enter = (number) => {
		const ctx = view.contextFor();
		for (const one of table.querySelectorAll('a')) if (number) ctx.ledger.attr(one, 'data-pe-ref', number);
		const before = read;
		tableColumns.apply(ctx);
		ctx.ledger.restore();
		return read > before;
	};
	assert.deepEqual([enter(''), enter(''), enter('9'), enter('10'), enter('9'), enter('')], [true, false, true, true, false, false]);
});

test('a form whose labels fill the sheet still leaves the pen a column to write in, and the labels take the lines that costs', () => {
	const { put, stands, view, linesOf } = sheet();
	const form = put([568, 49, 43], [['Question', 'Score', 'Who'], [words(16), '', ''], [words(9), '', '']], { form: '1 2' });
	const two = put([253, 378, 29], [['Part', 'Criterion', 'Score'], [words(8), '', ''], ['', words(12), ''], ['', words(5), '']], { form: '2' });
	const near = put([480, 80, 80], [['Task', 'First', 'Second'], [words(4), '', ''], [words(5), '', '']], { form: '1 2' });
	const lines = form.rows.map((row) => linesOf(row.cells[0]));
	tableColumns.apply(view.contextFor());
	assert.deepEqual(stands(form), [ROOM - 2 * INCH, INCH, INCH]);
	assert.deepEqual(form.rows.map((row) => linesOf(row.cells[0])), [lines[0], lines[1] + 1, lines[2] + 1], 'each question on a line more');
	const [part, criterion, score] = stands(two);
	assert.equal(score, INCH);
	assert.ok(part > 180 && criterion > part, `${part} and ${criterion}px: each label column has its part, by what stands in it`);
	assert.deepEqual(stands(near), [ROOM - 2 * INCH, INCH, INCH], 'also where the sheet is not full, but the pen has less than an inch');
});

test('where the labels are single words that leave no inch the pen gets what is there, and nothing under the height of a row', () => {
	const { put, stands, view } = sheet();
	const some = put([597, 43, 20], [['A', 'B', 'C'], [nameOf(54), '', ''], ['n', '', '']], { form: '1 2' });
	const none = put([617, 23, 20], [['A', 'B', 'C'], [nameOf(60), '', ''], ['n', '', '']], { form: '1 2' });
	const long = put([500, 160], [['Task', nameOf(15)], [words(14), ''], ['n', '']], { form: '1' });
	tableColumns.apply(view.contextFor());
	assert.deepEqual(stands(some), [554, 53, 53]);
	assert.deepEqual(stands(none), [617, 23, 20], '22px each is no room for a pen');
	assert.deepEqual(stands(long), [500, 160], 'a heading that has more than an inch keeps it');
});

test('a form of one column is as wide as the sheet; one of very many shares what its labels leave', () => {
	const { put, stands, view } = sheet();
	const notes = put([50], [['Notes'], [''], [''], ['']], { form: '' });
	const days = (n) => Array.from({ length: n }, (_, i) => String(i + 1));
	const many = (n) => put([63, ...days(n).map((day) => day.length * LETTER + 1)], [['Habit', ...days(n)], ['Read', ...days(n).map(() => '')], ['Run', ...days(n).map(() => '')]], { form: days(n).join(' ') });
	const fifteen = many(15);
	const month = many(31);
	tableColumns.apply(view.contextFor());
	assert.deepEqual(stands(notes), [ROOM]);
	assert.deepEqual([Math.min(...stands(fifteen).slice(1)), Math.max(...stands(fifteen).slice(1)), stands(fifteen)[0]], [40, 40, 64]);
	const [habit, ...each] = stands(month);
	assert.equal(habit, 64);
	assert.ok(each.every((px, i) => px > month.widths[i + 1]) && Math.max(...each) - Math.min(...each) < 12, `${each}: a little more for each than its heading needs`);
});

test('a column to tick stands beside what is ticked, and only a column after the labels is given room', () => {
	const { put, stands, view } = sheet();
	const list = put([53, 150], [['Done', 'Task'], ['', 'write tests'], ['', 'read the log'], ['', 'ask why']], { form: '0' });
	const notes = put([53, 130, 50], [['Done', 'Task', 'Notes'], ['', 'write tests', ''], ['', 'ask why', '']], { form: '0 2' });
	const full = put([53, 547, 60], [['Done', 'Task', 'Notes'], ['', words(14), ''], ['', 'ask why', '']], { form: '0 2' });
	tableColumns.apply(view.contextFor());
	assert.deepEqual(stands(list), [53, 150], 'as wide as it is by itself');
	assert.deepEqual(stands(notes), [54, 131, ROOM - 54 - 131]);
	assert.deepEqual(stands(full), [53, ROOM - 53 - INCH, INCH]);
});

test('a heading over two columns to be filled in gives both their room; so does a row of whole lines with a title over them', () => {
	const { doc, put, stands, view } = sheet();
	const over = (n, text) => h(doc, 'th', { colspan: String(n) }, text);
	const scores = put([43, 40, 30], [['Name', over(2, 'Scores')], ['One', '', ''], ['Two', '', '']], { form: '1 2' });
	const parts = put([43, 53, 60], [['', over(2, 'Scores')], ['Name', 'First', 'Second'], ['One', '', ''], ['Two', '', '']], { form: '1 2' });
	const log = put([73, 73], [['When', 'What'], [h(doc, 'td', { colspan: '2' }, 'This week')], ['', ''], ['', '']], { form: '' });
	const short = put([73, 73], [['When', 'What'], ['a'], ['', ''], ['', '']], { form: '' });
	tableColumns.apply(view.contextFor());
	assert.deepEqual([scores, parts].map(stands), [[44, 308, 308], [44, 308, 308]]);
	assert.deepEqual(stands(log), [ROOM / 2, ROOM / 2]);
	assert.deepEqual(stands(short), [73, 73], 'a row that is short of a cell: left as it is');
});

// (it stood in one set of columns with a table of long names, and each price half a sheet from what it is the price of)
test('a short list is not pulled apart by a table under the same headings pages after it', () => {
	const { put, stands, view, doc } = sheet();
	const prices = put([83, 50], [['Item', 'Price'], ['apple', '1.20'], ['pear', '1.40'], ['plum', '2.10']]);
	view.text.appendChild(h(doc, 'h2', {}, 'Another section'));
	view.text.appendChild(h(doc, 'p', {}, words(80)));
	put([413, 50], [['Item', 'Price'], [nameOf(40), '9.00']]);
	tableColumns.apply(view.contextFor());
	const apart = stands(prices)[0] - 5 * LETTER;
	assert.ok(apart < 2 * INCH, `${apart}px between the longest name and the column beside it`);
});
