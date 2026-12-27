/**
 * columns.test.mjs: how a table shares the sheet's width among its columns (../fit/columns.js): how many lines a
 * cell takes in so many px (fill), the widths that cost the fewest (chooseWidths), what is read off a cell
 * (readCell), and the piece itself on a fake page: the table it helps, the ones it passes over, the widths that
 * tables of one shape share, the table that comes near the sheet's width, a choice the page does not bear out, what
 * an option clicked costs, the log, and the page given back to the letter. Last, what of it is the stylesheet's.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   words(), code() and cellOf() write a cell by hand, as readCell() gives it. browser() is a small typesetter behind
 *   the fake page, so that the whole piece runs as it does in a browser: every letter is 10px wide and a space 3
 *   (in code 10), a line is broken at white space, after a hyphen and at a <wbr>, and a piece of code wider than its
 *   column (or any word, in a cell marked data-pe-break) is cut anywhere. What stands in an element of the class `kept`
 *   is on one line (white-space: nowrap). table() makes a table under a heading row, record() one whose rows are named by
 *   their first cell; the widths they are given are the browser's own. A new thing a cell can hold gets a case in 'what is
 *   read off a cell'.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseWidths, CODE_WHOLE, fill, MATHS_WHOLE, readCell, tableColumns, WIDTHS_MARK } from '../fit/columns.js';
import { rangeOf } from '../measure/paginate.js';
import { FURNITURE } from '../registry.js';
import { said } from './cascade.mjs';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const LETTER = 10;
const SPACE = 3;
const SIZE = 12;
const LEADING = 16;
/** A row's padding and its rule, over and under its lines. */
const AROUND = 12;
/** The right padding of every cell but a row's last. */
const GUTTER = 13;
const ROOM = 660;

const run = (w, more) => ({ w, gap: SPACE, code: 0, goesOn: false, solid: 0, ...more });
const code = (parts, more) => run(parts.reduce((all, part) => all + part, 0), { code: parts.reduce((all, part) => all + part, 0), ...(parts.length > 1 ? { parts } : {}), ...more });
const lineOf = (runs, indent = 0) => {
	const own = runs.map((one, i) => (i === 0 ? { ...one, gap: 0 } : one));
	return { indent, runs: own, wide: own.reduce((all, one) => all + one.gap + one.w, indent) };
};
const cellOf = (...runs) => ({ lines: [lineOf(runs)], seen: Infinity });
const words = (...widths) => cellOf(...widths.map((w) => run(w)));
const many = (n, w) => words(...Array.from({ length: n }, () => w));

test('a cell takes as many lines as its words need, the space at a line\'s end not counted', () => {
	assert.deepEqual(fill(words(40, 40), 83), { lines: 1, cuts: 0 });
	assert.deepEqual(fill(words(40, 40), 82), { lines: 2, cuts: 0 });
	assert.deepEqual(fill(words(40, 40, 40), 90), { lines: 2, cuts: 0 });
	assert.deepEqual(fill({ lines: [lineOf([run(40)]), lineOf([]), lineOf([run(40)])], seen: 3 }, 90), { lines: 3, cuts: 0 }, 'the author\'s lines, an empty one too');
	assert.deepEqual(fill({ lines: [lineOf([run(40), run(40)], 20)], seen: 1 }, 90), { lines: 2, cuts: 0 }, 'a list item is set in');
	assert.deepEqual(fill(words(200), 90), { lines: 1, cuts: 0 }, 'a word of running text is never cut');
	assert.deepEqual(fill({ lines: [], seen: 0 }, 90), { lines: 0, cuts: 0 }, 'an empty cell');
});

test('a piece of code wider than its column is cut at its joints, and only where it has none anywhere', () => {
	const joined = cellOf(code([60, 60, 60]));
	assert.deepEqual(fill(joined, 180), { lines: 1, cuts: 0 });
	assert.deepEqual(fill(joined, 130), { lines: 2, cuts: 1 });
	assert.deepEqual(fill(joined, 70), { lines: 3, cuts: 2 });
	assert.deepEqual(fill(cellOf(code([180])), 130), { lines: 2, cuts: 2 }, 'the reader cannot tell it from the end of a word: it costs twice as much');
	assert.deepEqual(fill(cellOf(run(40), code([60, 60])), 130), { lines: 2, cuts: 0 }, 'whole on the next line rather than cut on this one');
	assert.deepEqual(fill(cellOf(code([60]), code([60], { goesOn: true, gap: 0 })), 80), { lines: 2, cuts: 1 }, 'a break the browser makes itself, after a hyphen');
});

/** The widths chosen for rows of cells, in whole px. */
const chosen = (rows, now, more = {}) => chooseWidths({ rows, now, pads: now.map((_, i) => (i < now.length - 1 ? GUTTER : 0)), low: now.map(() => 60), ...more });

test('a word in a cell that may break anywhere is cut like a piece of code without joints', () => {
	const loose = cellOf(run(500, { loose: true }));
	assert.deepEqual(fill(loose, 500), { lines: 1, cuts: 0 });
	assert.deepEqual(fill(loose, 260), { lines: 2, cuts: 2 });
	assert.deepEqual(fill(cellOf(run(500)), 260), { lines: 1, cuts: 0 }, 'in any other cell it sticks out');
});

test('prose starved by a long name gets its room, and the name is cut at its joints', () => {
	const name = () => cellOf(code([90, 90, 90]));
	const rows = [[words(40), words(40)], [name(), many(12, 50)], [name(), many(12, 50)]];
	const { widths, lines, cuts, worse } = chosen(rows, [283, 77], { low: [120, 60] });
	assert.equal(Math.round(widths[0] + widths[1]), 360, 'the table stays as wide');
	assert.ok(widths[1] > 150, `the prose has ${widths[1]}px`);
	assert.ok(widths[0] >= 120);
	assert.equal(lines[0], 25, 'twelve lines of one word each, twice, and the heading');
	assert.ok(lines[1] <= 13, `${lines[1]} lines`);
	assert.equal(cuts[0], 0);
	assert.ok(cuts[1] > 0);
	assert.equal(worse, 2, 'the two names');
});

test('a label of two words comes to stand on one line, at the cost of nobody', () => {
	const label = words(60, 40);
	const rows = [[words(60), many(4, 80)], [label, words(20)], [words(80), many(4, 80)]];
	const { widths, lines, worse } = chosen(rows, [90, 570]);
	assert.deepEqual([Math.round(widths[0]), Math.round(widths[1])], [118, 542], 'as wide as the label, its gutter and two px to spare');
	assert.deepEqual(lines, [4, 3]);
	assert.equal(worse, 0);
});

test('a label on two lines is a reason by itself, and a heading or a longer text on two is none', () => {
	const beside = many(9, 250);
	const rows = (first, more) => [[words(40), words(40)], [{ ...words(...first), ...more }, beside]];
	const low = [40, 200];
	const broken = chosen(rows([30, 30], { seen: 2 }), [56, 604], { low, gain: 1 });
	assert.deepEqual(broken.lines, [6, 6], 'the text beside it is the higher in any case');
	assert.deepEqual(broken.labels, [1, 0]);
	assert.equal(Math.round(broken.widths[0]), 78, 'its two words, their space, the gutter and two px to spare');
	assert.equal(chosen(rows([30, 30], { seen: 2, head: true }), [56, 604], { low, gain: 1 }), null, 'a heading is often set on two');
	assert.equal(chosen(rows([90, 90], { seen: 2 }), [120, 540], { low: [100, 200], gain: 1 }), null, 'a quarter of the table and more is no label');
});

test('the rows of several tables are judged as one table, each cell as it was seen in its own', () => {
	const at = (cell, width, seen = 1) => ({ ...cell, at: width, seen });
	const label = () => words(60);
	// Two tables: in one the text has 587px and stands on two lines, in the other it is short and has all it asks for.
	const rows = [[at(label(), 73.4), at(many(14, 80), 586.6, 2)], [at(label(), 73.4), at(words(80), 80)]];
	const { widths, lines, worse } = chosen(rows, [90, 570], { low: [73.4, 80] });
	assert.deepEqual(widths.map((width) => width.toFixed(2)), ['73.45', '586.55'], 'what was read of a label is enough for it, to the hair');
	assert.deepEqual([lines, worse], [[3, 3], 0], 'by its letters alone the long text would take a third line');
});

test('where nothing is to be gained nothing is searched, and no column goes under its least', () => {
	const rows = [[words(40), words(40)], [words(50), many(20, 60)]];
	assert.equal(chosen(rows, [70, 590], { gain: 1 }), null, 'the best there could be is what there is');
	const { widths, lines } = chosen(rows, [70, 590]);
	assert.equal(lines[0], lines[1]);
	const starved = [[words(40), many(12, 50)], [many(6, 50), many(12, 50)]];
	for (const low of [[60, 60], [200, 60], [60, 300]]) {
		const after = chosen(starved, [330, 330], { low }).widths;
		after.forEach((width, i) => assert.ok(width >= low[i] - 1e-6, `${width} is under ${low[i]}`));
	}
	assert.equal(widths.length, 2);
});

test('what the page shows goes before what is reckoned: a cell seen on one line is not cut', () => {
	const tight = { ...cellOf(code([140])), seen: 1 };
	const rows = [[words(40), words(40)], [tight, words(40)]];
	const { cuts, lines } = chosen(rows, [GUTTER + 139, 400]);
	assert.deepEqual([cuts[0], lines[0]], [0, 2], 'half a px too narrow by the sum of its letters');
});

/** A typesetter behind a fake page (the header says how it sets type). */
function browser() {
	const view = fakeView();
	const { doc, win } = view;
	for (const own of view.text.querySelectorAll('table')) own.remove();
	const counts = { read: 0 };
	const isCode = (node) => Boolean(node.parentElement.closest('code'));
	const isKept = (node) => Boolean(node.parentElement.closest('.kept'));
	const mayBreak = (node) => !isKept(node) && (isCode(node) || Boolean(node.parentElement.closest('[data-pe-break]')));

	/** Every letter of a cell in so many px: { node, at, line, x, w }. */
	const setIn = (cell, room) => {
		const placed = [];
		let unit = [];
		let line = 0;
		let x = 0;
		const newLine = () => {
			for (let k = placed.length - 1; k >= 0 && placed[k].line === line && placed[k].char === ' '; k -= 1) placed[k].w = 0;
			line += 1;
			x = 0;
		};
		const flush = () => {
			const wide = unit.reduce((all, { node, char }) => all + (char !== ' ' ? LETTER : isKept(node) && SPACE), 0);
			if (x > 0 && x + wide > room) newLine();
			for (const letter of unit) {
				if (letter.char !== ' ' && mayBreak(letter.node) && wide > room && x > 0 && x + LETTER > room) newLine();
				const w = letter.char === ' ' && !isCode(letter.node) ? SPACE : LETTER;
				placed.push({ ...letter, line, x, w });
				x += w;
			}
			unit = [];
		};
		const walk = (parent) => {
			for (const node of parent.childNodes) {
				if (node.nodeType === 3) {
					Array.from(node.nodeValue).forEach((char, at, all) => {
						unit.push({ node, at, char });
						if (!isKept(node) && (char === ' ' || (char === '-' && at > 0 && /\w/.test(all[at + 1] || '')))) flush();
					});
				} else {
					if (node.localName === 'br' || node.localName === 'wbr') flush();
					if (node.localName === 'br') newLine();
					walk(node);
				}
			}
		};
		walk(cell);
		flush();
		return placed;
	};

	const tableOf = (element) => element.closest('table');
	const widthsOf = (table) => {
		if (!table.hasAttribute(WIDTHS_MARK)) return table.widths;
		const whole = Math.min(ROOM, parseFloat(table.style.getPropertyValue('--pe-table-width')) || ROOM);
		return table.querySelectorAll('col').map((col) => (parseFloat(col.style.getPropertyValue('--pe-col')) * whole) / 100);
	};
	const columnOf = (cell) => cell.parentElement.children.indexOf(cell);
	const isLast = (cell) => cell.nextElementSibling === null;
	const lettersOf = (cell) => setIn(cell, widthsOf(tableOf(cell))[columnOf(cell)] - (isLast(cell) ? 0 : GUTTER));
	const linesOf = (cell) => Math.max(1, ...lettersOf(cell).map((letter) => letter.line + 1));
	const heightOf = (row) => Math.max(...row.children.map(linesOf)) * LEADING + AROUND;

	win.getComputedStyle = (element) => {
		const inCell = element.localName === 'td' || element.localName === 'th';
		return {
			display: 'block', fontSize: `${SIZE}px`, lineHeight: `${LEADING}px`,
			paddingTop: '6px', paddingBottom: '5px', borderBottomWidth: '1px',
			paddingLeft: '0px', paddingRight: inCell && !isLast(element) ? `${GUTTER}px` : '0px',
			textAlign: element.style.getPropertyValue('text-align') || 'left',
			whiteSpace: element.closest('.kept') ? 'nowrap' : 'normal',
			getPropertyValue: () => '',
		};
	};
	doc.createRange = () => {
		let has = () => false;
		return {
			setStart(node, at) { this.start = at; has = (letter) => letter.node === node && letter.at >= this.start && letter.at < this.end; this.own = node; },
			setEnd(node, at) { this.end = at; },
			selectNodeContents(node) { has = (letter) => node.contains(letter.node); this.own = node; },
			getClientRects() {
				counts.read += 1;
				const at = this.own.nodeType === 3 ? this.own.parentElement : this.own;
				const boxes = new Map();
				for (const { line, x, w } of lettersOf(at.closest('td, th')).filter(has)) {
					const box = boxes.get(line) || { left: x, right: x, top: line * LEADING, bottom: (line + 1) * LEADING };
					boxes.set(line, { ...box, left: Math.min(box.left, x), right: Math.max(box.right, x + w) });
				}
				return Array.from(boxes.values(), (box) => ({ ...box, width: box.right - box.left, height: LEADING }));
			},
			getBoundingClientRect() {
				return { width: Math.max(0, ...this.getClientRects().map((box) => box.width)) };
			},
		};
	};

	const dress = (table, widths) => {
		table.widths = widths;
		table.rows = table.querySelectorAll('tr');
		for (const row of table.rows) {
			row.cells = row.children;
			Object.defineProperty(row, 'offsetHeight', { get: () => heightOf(row), configurable: true });
			for (const cell of row.cells) {
				cell.colSpan = Number(cell.getAttribute('colspan') || 1);
				cell.rowSpan = Number(cell.getAttribute('rowspan') || 1);
				cell.getBoundingClientRect = () => ({ left: 0, width: widthsOf(table)[columnOf(cell)] });
			}
		}
		const height = () => table.stubborn || table.rows.reduce((all, row) => all + row.offsetHeight, 0);
		table.getBoundingClientRect = () => ({ left: 0, width: widthsOf(table).reduce((all, width) => all + width, 0), height: height() });
		table.clientWidth = ROOM;
		table.scrollWidth = ROOM;
		if (table.parentElement) table.parentElement.clientWidth = ROOM;
		return table;
	};
	const row = (tag, cells) => h(doc, 'tr', {}, cells.map((cell) => (typeof cell === 'string' ? h(doc, tag, {}, cell) : cell)));
	/** A table of these columns, as the browser's own layout left them, put into the text (or into `into`). */
	const table = (widths, [head, ...body], { into = view.text } = {}) => dress(into.appendChild(h(doc, 'table', {}, h(doc, 'thead', {}, row('th', head)), h(doc, 'tbody', {}, body.map((cells) => row('td', cells))))), widths);
	/** One without a heading row, as JSX leaves it: its rows straight in it, each named by its first cell. */
	const record = (widths, body, { into = view.text } = {}) => dress(into.appendChild(h(doc, 'table', {}, body.map(([name, ...cells]) => row('td', [h(doc, 'td', {}, h(doc, 'strong', {}, name)), ...cells])))), widths);
	/** The widths of its columns as they stand now, in whole px. */
	const stands = (one) => widthsOf(one).map(Math.round);
	return { view, doc, table, record, dress, stands, counts, linesOf, read: (cell) => readCell(view.contextFor(), cell, { range: doc.createRange(), size: SIZE, leading: LEADING, codePad: 0 }) };
}

/** A piece's step in the log, the last one. */
const logged = (view) => view.log.read().steps.filter((step) => step.name === 'fit:columns').pop();
const PROSE = 'some plain words that go on and on until they have filled a good many lines of a column';

test('what is read off a cell: its words, what holds together, its pieces of code and their joints', () => {
	const { doc, table, read } = browser();
	const el = (tag, ...inside) => h(doc, tag, {}, ...inside);
	const at = (...inside) => {
		const cell = h(doc, 'td', {}, ...inside);
		table([300, 360], [['a', 'b'], [cell, 'x']]);
		return read(cell);
	};
	const runs = (cell) => cell.lines.map((line) => line.runs.map(({ w, gap }) => (gap ? `${gap}+${w}` : `${w}`)).join(' '));
	assert.deepEqual(runs(at('one two')), ['30 3+30']);
	assert.deepEqual(runs(at('one ', el('strong', 'two'), ', three')), ['30 3+40 3+50'], 'a comma stays with its word');
	assert.deepEqual(runs(at('bow-ties a--b -y')), ['40 40 3+20 10 10 3+10 10'], 'broken after a hyphen');
	assert.deepEqual(runs(at('one', el('br'), 'two', el('br'), el('br'), 'three')), ['30', '30', '', '50']);
	assert.deepEqual(runs(at(el('p', 'one'), el('p', 'two'))), ['30', '30']);
	assert.equal(at('one', el('br'), 'two').seen, 2);
	assert.equal(at(PROSE).seen, 3, 'as many lines as it takes now, read off the page');
	assert.deepEqual([at().lines, at(el('code')).lines, at(el('code', 'one', el('br'))).lines.length], [[], [], 1], 'an empty cell, an empty piece of code, one that ends with its line');

	const long = at(el('code', 'packages/engine/widthOfColumns.js')).lines[0].runs[0];
	assert.equal(long.code, long.w);
	assert.deepEqual(long.parts.map(Math.round), [90, 70, 150, 20], 'after a slash and a dot');
	assert.deepEqual(long.at, [9, 16, 31]);
	assert.deepEqual(at(el('code', 'widthOfManyColumnsHere')).lines[0].runs[0].at, [5, 7, 11, 18], 'before its capitals where there is nothing better');
	assert.equal(at(el('code', 'widthOfColumns')).lines[0].runs[0].parts, undefined, 'a short one stands in any column');
	const [first, second] = at(el('code', 'a-hyphen-in-an-option-of-28-l')).lines[0].runs;
	assert.deepEqual([first.goesOn, second.goesOn], [false, true], 'the piece goes on after its hyphen');
});

/** Something drawn of this width, as a part of a formula is, with so many signs in it. */
const partOf = (doc, width, signs = 0) => {
	const one = h(doc, 'span', { class: 'base' }, 'x'.repeat(signs));
	one.getBoundingClientRect = () => ({ left: 0, top: 0, width, height: LEADING });
	return one;
};
const formulaOf = (doc, ...parts) => h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, 'its source'), h(doc, 'span', { class: 'katex-html' }, ...parts));

test('a short piece of code and a short formula are one run, whatever stands in them: no line ends in one', () => {
	const { doc, table, read } = browser();
	const el = (tag, ...inside) => h(doc, tag, {}, ...inside);
	const inCell = (cell) => {
		table([460, 200], [['a', 'b'], [cell, 'x']]);
		return read(cell);
	};
	const runs = (cell) => cell.lines.map((line) => line.runs.map(({ w, gap }) => (gap ? `${gap}+${Math.round(w)}` : `${Math.round(w)}`)).join(' '));
	const at = (...inside) => inCell(el('td', ...inside));
	assert.deepEqual(runs(at('or ', el('code', 'a - b'), ', so')), ['20 3+60 3+20'], 'its spaces and its signs, and the comma that stands against it');
	assert.deepEqual(runs(at(el('code', 'a b'), ' ', el('code', 'c d'))), ['30 3+30'], 'two pieces are two');
	assert.deepEqual(runs(at(el('kbd', 'Alt Z'))), ['43'], 'a key too: its letters are the text\'s');
	const letters = (n) => 'f(a, b) '.repeat(4).slice(0, n - 1).padEnd(n, 'c');
	assert.equal(at(el('code', letters(CODE_WHOLE))).lines[0].runs.length, 1);
	assert.ok(at(el('code', letters(CODE_WHOLE + 1))).lines[0].runs.length > 4, 'a longer one is divided where the browser ends a line');

	// What is held says what it is divided between where it has no room after all.
	const [held] = at(el('code', 'one two three')).lines[0].runs;
	assert.deepEqual([held.parts.map(Math.round), held.at], [[30, 40, 60], null]);
	assert.deepEqual(fill(cellOf(held), 80), { lines: 2, cuts: 1 }, 'cheaper than a cut inside a word');

	const signs = (n) => formulaOf(doc, partOf(doc, 50, n - 2), partOf(doc, 30, 2));
	assert.deepEqual(runs(at('so (', signs(MATHS_WHOLE), ') is')), ['20 3+100 3+20']);
	assert.deepEqual(runs(at('so (', signs(MATHS_WHOLE + 1), ') is')), ['20 3+60 40 3+20'], 'a longer one is divided between its parts');
	assert.deepEqual(runs(at(formulaOf(doc, partOf(doc, 50, 1), h(doc, 'span', { class: 'newline' }), partOf(doc, 30, 1)))), ['50 30'], 'and one with a line end of its own');

	const loose = inCell(h(doc, 'td', { 'data-pe-break': '' }, el('code', 'a - b'), ' ', signs(4)));
	assert.deepEqual(runs(loose), ['10 10+10 10+10 3+50 30'], 'where a cell may break anywhere nothing is held');
});

test('what is short is what the ends of the lines hold after the widths are set', () => {
	const source = readFileSync(new URL('../fit/line-ends.js', import.meta.url), 'utf8');
	const said = (name) => Number(new RegExp(`^const ${name} = (\\d+);`, 'm').exec(source)[1]);
	assert.deepEqual([CODE_WHOLE, MATHS_WHOLE], [said('CODE_SHORT'), said('MATHS_SHORT')]);
});

test('a formula is taken as it is drawn, with the marks that stand against it; a link carries the number of its section, or of its note', () => {
	const { doc, table, read } = browser();
	const formula = formulaOf(doc, partOf(doc, 50, MATHS_WHOLE), partOf(doc, 30, 1));
	const numbered = (mark) => {
		const link = h(doc, 'a', { [mark]: '4' }, 'there');
		link.getClientRects = () => {
			const inside = doc.createRange();
			inside.selectNodeContents(link);
			return inside.getClientRects().map((box) => ({ ...box, right: box.right + 24, width: box.width + 24 }));
		};
		return link;
	};
	const cell = h(doc, 'td', {}, 'so (', formula, ') is ', numbered('data-pe-sec'));
	table([300, 360], [['a', 'b'], [cell, 'x']]);
	const { runs } = read(cell).lines[0];
	assert.deepEqual(runs.map((one) => [one.w, one.gap, one.solid]), [[20, 0, 0], [60, 3, 50], [40, 0, 30], [20, 3, 0], [74, 3, 0]]);
	const outside = h(doc, 'td', {}, numbered('data-pe-ref'));
	table([300, 360], [['a', 'b'], [outside, 'x']]);
	assert.deepEqual(read(outside).lines[0].runs.map((one) => one.w), [74], 'as much as the word and the number take');
});

test('what its author keeps on one line is one run, its spaces and its code too: no line ends in it, and nothing in it is cut', () => {
	const { doc, table, read } = browser();
	const el = (tag, ...inside) => h(doc, tag, {}, ...inside);
	const kept = (tag, ...inside) => h(doc, tag, { class: 'kept' }, ...inside);
	const inCell = (cell) => {
		table([300, 360], [['a', 'b'], [cell, 'x']]);
		return read(cell);
	};
	const runs = (cell) => cell.lines.map((line) => line.runs.map(({ w, gap }) => (gap ? `${gap}+${w}` : `${w}`)).join(' '));
	assert.deepEqual(runs(inCell(kept('td', 'one two-three'))), ['123']);
	const mixed = inCell(kept('td', el('strong', 'one'), ' or ', el('code', 'packages/engine/widthOfColumns.js'), '.'));
	assert.deepEqual(runs(mixed), ['396']);
	assert.deepEqual([mixed.lines[0].runs[0].code, mixed.lines[0].runs[0].parts, mixed.seen], [0, undefined, 1]);
	assert.deepEqual(fill(mixed, 100), { lines: 1, cuts: 0 }, 'it would stick out: no width under it is chosen');
	assert.deepEqual(runs(inCell(kept('td', 'one two', el('br'), 'three four'))), ['63', '93'], 'its author\'s own lines are');
	assert.deepEqual(runs(inCell(kept('td', el('p', 'one two'), el('p', 'three four')))), ['63', '93']);
	// (a part of a cell: the words before and after it are broken as ever, but for a sign that stands against it)
	assert.deepEqual(runs(inCell(el('td', 'so (', kept('span', 'one two'), ') and ', kept('span', 'a b'), ' c'))), ['20 3+83 3+30 3+23 3+10']);
	assert.deepEqual(runs(inCell(el('td', kept('span', 'one'), ' ', kept('span', 'two')))), ['30 3+30'], 'two that stand side by side are two');
});

test('no column is made narrower than a line its author keeps whole, in a table by itself and in a family', () => {
	const KEYS = { long: 'Ctrl + K then Ctrl + S', short: 'Alt + Z' };
	const wide = { long: 16 * LETTER + 6 * SPACE + GUTTER, short: 5 * LETTER + 2 * SPACE + GUTTER };
	/** Tables whose first column holds keys, `keptAs` one line or not, beside prose that gains lines from every px it is given. */
	const widthsOf = (kinds, keptAs) => {
		const { view, doc, table, stands } = browser();
		const all = kinds.map((kind) => {
			const first = wide[kind] + 9;
			const rest = (ROOM - first) / 2;
			return table([first, rest, rest], [['Key', 'What', 'In'], [h(doc, 'td', keptAs, KEYS[kind]), `${PROSE} ${PROSE}`, 'a few words'], [h(doc, 'td', keptAs, KEYS.short), PROSE, 'here']]);
		});
		tableColumns.apply(view.contextFor());
		assert.ok(all.some((one) => one.hasAttribute(WIDTHS_MARK)), 'the piece has a say in them');
		return all.map((one) => stands(one)[0]);
	};
	const kept = { class: 'kept' };
	const [alone] = widthsOf(['long'], kept);
	assert.ok(alone >= wide.long, `${alone}px for ${wide.long}`);
	const [broken] = widthsOf(['long'], {});
	assert.ok(broken < wide.long, `${broken}px: what may wrap gives its room to the text beside it`);
	for (const kinds of [['long', 'short'], ['short', 'long', 'short']]) {
		widthsOf(kinds, kept).forEach((width, k) => assert.ok(width >= wide[kinds[k]], `${kinds}: ${width}px for ${wide[kinds[k]]}`));
	}
});

test('no column is made narrower than a short piece of code or a short formula, and a longer one gives its room', () => {
	/** The width of the first column, of a table that gains lines from every px its prose is given. */
	const widthOf = (makePiece) => {
		const { view, doc, table, stands } = browser();
		const [piece, wide] = makePiece(doc);
		const first = wide + GUTTER + 9;
		const rest = (ROOM - first) / 2;
		const one = table([first, rest, rest], [['Call', 'What', 'In'], [h(doc, 'td', {}, piece), `${PROSE} ${PROSE}`, 'a few words'], [h(doc, 'td', {}, 'f'), PROSE, 'here']]);
		tableColumns.apply(view.contextFor());
		assert.ok(one.hasAttribute(WIDTHS_MARK), 'the piece has a say in it');
		return [stands(one)[0], wide + GUTTER];
	};
	const code = (text) => (doc) => [h(doc, 'code', {}, text), text.length * LETTER];
	const formula = (signs) => (doc) => [formulaOf(doc, partOf(doc, 120, signs - 2), partOf(doc, 90, 2)), 210];
	for (const [what, makePiece, isHeld] of [
		['code of 24 letters', code('replace(a, b, "c", "de")'), true],
		['code of 32', code('replace(a, b, "c", "de", "f, g")'), false],
		['a formula of 20 signs', formula(MATHS_WHOLE), true],
		['a formula of 21', formula(MATHS_WHOLE + 1), false],
	]) {
		const [width, needs] = widthOf(makePiece);
		assert.equal(width >= needs, isHeld, `${what}: ${width}px for ${needs}`);
	}
});

/** A table with a long name of code beside prose, as the browser shares it: the name whole, the prose starved. */
const starved = (doc) => {
	const name = () => h(doc, 'td', {}, h(doc, 'code', {}, 'packages/engine/widthOfColumns.js'));
	return [[340, 90, 230], [['Name', 'What', 'Note'], [name(), PROSE, 'short'], [name(), PROSE, 'a note']]];
};

test('the piece sets the widths, lets the long names break at their joints, and gives the page back to the letter', () => {
	const { view, doc, table, linesOf } = browser();
	const before = pageText(doc);
	const helped = table(...starved(doc));
	const own = pageText(doc);
	const { height } = helped.getBoundingClientRect();
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.equal(helped.getAttribute(WIDTHS_MARK), '3');
	const [group] = helped.children;
	assert.deepEqual([group.localName, group.className, group.children.length], ['colgroup', 'pe-widths', 3], 'first in the table');
	const shares = group.children.map((col) => parseFloat(col.style.getPropertyValue('--pe-col')));
	assert.ok(Math.abs(shares.reduce((all, share) => all + share, 0) - 100) < 0.01, 'the columns take the whole width');
	assert.ok(shares[1] > 25, `the prose had 14% and has ${shares[1]}`);
	assert.equal(helped.querySelectorAll('wbr.pe-joint').length, 6);
	assert.ok(helped.getBoundingClientRect().height < height * 0.7);
	assert.ok(helped.querySelectorAll('td').every((cell) => linesOf(cell) < 9));
	assert.equal(helped.textContent.includes('packages/engine/widthOfColumns.js'), true, 'what is copied stays whole');
	view.text.appendChild(h(doc, 'ul', { 'data-pe-cols': '3' }));
	assert.deepEqual(tableColumns.facts(ctx), { set: 1 }, 'a list set in columns is another piece\'s');
	view.text.childNodes[view.text.childNodes.length - 1].remove();
	const { data } = logged(view);
	assert.deepEqual({ looked: data.looked, judged: data.judged, failed: data.failed, tables: data.tables.length }, { looked: 1, judged: 1, failed: 0, tables: 1 });
	assert.deepEqual(data.tables[0].from, [340, 90, 230]);
	ctx.ledger.restore();
	assert.equal(pageText(doc), own);
	helped.remove();
	assert.equal(pageText(doc), before);
});

/** A record as the browser sets it: its label's 60px and the gutter, and its text on one line, `wide` px. */
const NAMES = ['Syntax', 'Effect', 'Sample'];
const recordOf = (record, wide, names = NAMES) => record([73, wide], names.map((name, k) => [name, k ? 'x' : 'y'.repeat(wide / LETTER)]));

test('records that follow each other are one family: the same columns, and the rules of all end at one place', () => {
	const { view, doc, record, stands, counts } = browser();
	const before = pageText(doc);
	const family = [300, 540, 230, 586].map((wide) => recordOf(record, wide - (wide % LETTER)));
	const own = pageText(doc);
	assert.deepEqual(family.map((one) => stands(one)[1]), [300, 540, 230, 580], 'each to what it holds');
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.deepEqual(family.map(stands), family.map(() => [74, 586]), 'the label\'s column as wide as it asks, the rest to the text, the whole sheet');
	const { data } = logged(view);
	assert.deepEqual([data.looked, data.failed, data.tables.length, data.tables[0].tables, data.tables[0].to], [4, 0, 1, 4, [74, 586]], 'told once for the four');
	assert.equal(counts.read, 0, 'none is read: every cell stands on its one line, and gets the width it asks for');
	assert.deepEqual(tableColumns.facts(ctx), { set: 4 });
	ctx.ledger.restore();
	assert.equal(pageText(doc), own);
	family.forEach((one) => one.remove());
	assert.equal(pageText(doc), before);
});

test('a heading row without a row under it yet is of one family with the table after it', () => {
	const { view, table, stands } = browser();
	const names = ['Name', 'What'];
	const [unwritten, list] = [table([53, 40], [names]), table([113, 420], [names, ['n'.repeat(10), 'k'.repeat(42)]])];
	// (its cells are set in the smaller type of a heading; what counts is the type its rows would have)
	const { getComputedStyle } = view.win;
	view.win.getComputedStyle = (element) => ({ ...getComputedStyle(element), ...(element.localName === 'th' ? { fontSize: '10px', lineHeight: '14px' } : {}) });
	tableColumns.apply(view.contextFor());
	assert.deepEqual([unwritten, list].map(stands), [[114, 421], [114, 421]]);
});

test('a family no member of which comes near the sheet\'s width is as wide as it asks, one like the other', () => {
	const { view, table, stands } = browser();
	const rows = (first, second) => [['Name', 'Kind'], ['n'.repeat(first), 'k'.repeat(second)]];
	const family = [table([73, 100], rows(6, 10)), table([113, 40], rows(10, 4)), table([53, 60], rows(4, 6))];
	tableColumns.apply(view.contextFor());
	assert.deepEqual(family.map(stands), family.map(() => [114, 101]));
	assert.deepEqual(family.map((one) => one.style.getPropertyValue('--pe-table-width')), ['215px', '215px', '215px']);
	const near = [table([73, 500], [['Name', 'What'], ['n'.repeat(6), 'k'.repeat(50)]]), table([113, 40], [['Name', 'What'], ['n'.repeat(10), 'k'.repeat(4)]])];
	tableColumns.apply(view.contextFor());
	assert.deepEqual(near.map(stands), near.map(() => [114, 546]), 'together they come within a tenth of it, and take all of it');
});

test('a family with a table that fills the sheet: that one is read, and the widths cost it no line', () => {
	const { view, doc, record, stands, linesOf, counts } = browser();
	const long = Array.from({ length: 16 }, (_, k) => 'word'.repeat(1 + (k % 3))).join(' ');
	const full = record([73, 587], [['Syntax', 'y'], ['Effect', long]]);
	const text = full.rows[1].cells[1];
	const lines = linesOf(text);
	const small = [300, 200].map((wide) => recordOf(record, wide));
	const two = record([133, 300], [['Syntax', 'y'.repeat(30)], ['Partialmode2', 'x']]);
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	const family = [full, ...small, two];
	assert.equal(new Set(family.map((one) => stands(one).join())).size, 1, 'one set of widths for the four');
	assert.ok(stands(full)[0] >= 133, 'no label of any of them is broken');
	assert.equal(linesOf(text), lines);
	assert.ok(counts.read > 0);
	assert.equal(logged(view).data.tables[0].tables, 4);
	ctx.ledger.restore();
	assert.equal(doc.querySelectorAll('colgroup').length, 0);
});

test('a table of a family whose long name in code would be cut stands by itself, and the others share', () => {
	const { view, doc, table, stands, linesOf } = browser();
	const long = Array.from({ length: 14 }, () => 'abcdefghi').join(' ');
	const rows = (label) => [['Part', 'What'], ['Summary', long], [label, 'x'], ['Frame', long]];
	const name = h(doc, 'td', {}, h(doc, 'code', {}, 'literal_positive_integer'));
	const [first, odd, second] = [table([103, 557], rows('window')), table([253, 407], rows(name)), table([113, 547], rows('partition'))];
	assert.equal(linesOf(name), 1);
	const own = stands(odd);
	tableColumns.apply(view.contextFor());
	assert.deepEqual(stands(first), stands(second), 'the two on both sides of it');
	assert.ok(stands(first)[0] < 120, `their labels' column has ${stands(first)[0]}px, as wide as the widest of the two needs`);
	assert.equal(linesOf(name), 1, 'the name is whole');
	assert.deepEqual(stands(odd), own);
	assert.deepEqual(logged(view).data.tables.map(({ tables }) => tables), [2]);
});

test('where the widths that the narrow tables of a family ask for do not do for the ones that fill the sheet, all are read', () => {
	const { view, record, stands, linesOf } = browser();
	// (the narrow ones have a px less for their label than its letters are taken to need, and one of them has no px over)
	const wide = record([116, 544], [['Syntax', 'y'], ['Partial mode', 'x'], ['Effect', PROSE]]);
	const narrow = [530, 200].map((width) => record([125, width + 2], [['Syntax', 'y'.repeat(width / LETTER)], ['Partial mode', 'x']]));
	assert.equal(linesOf(wide.rows[1].cells[0]), 2);
	tableColumns.apply(view.contextFor());
	const family = [wide, ...narrow];
	assert.equal(new Set(family.map((one) => stands(one).join())).size, 1);
	assert.deepEqual(family.map((one) => linesOf(one.rows[1].cells[0])), [1, 1, 1], 'every label on its one line');
	assert.equal(logged(view).data.tables[0].tables, 3);
});

test('a family whose one name costs the others lines: all are as wide as it asks where that is worth it, or it stands by itself', () => {
	/** Three tables, 110 rows: a name of 22 letters beside prose, and two whose longest text is of so many letters. */
	const familyWith = (letters) => {
		const { view, doc, table, stands, linesOf } = browser();
		const name = h(doc, 'td', {}, h(doc, 'code', {}, 'timestampdiff(a, b, c)'));
		const rows = (n, first, text) => [['Name', 'What'], [first, text], ...Array.from({ length: n - 1 }, () => ['label', 'a word'])];
		const text = `${'w'.repeat(letters / 2)} ${'w'.repeat(letters / 2)}`;
		const wide = letters * LETTER + SPACE;
		const long = table([234, 426], rows(40, name, Array.from({ length: 9 }, () => 'abcdefghi').join(' ')));
		const others = [table([63, wide], rows(40, 'label', text)), table([63, wide], rows(30, 'label', text.slice(6)))];
		tableColumns.apply(view.contextFor());
		assert.equal(linesOf(name), 1, 'the name is whole in any case');
		return { widths: [long, ...others].map((one) => stands(one)[0]), lines: others.map((one) => linesOf(one.rows[1].cells[1])) };
	};
	const near = familyWith(40);
	assert.equal(new Set(near.widths).size, 1, `${near.widths}: 403px of text beside the name, and there are 426`);
	assert.deepEqual(near.lines, [1, 1]);
	const far = familyWith(48);
	assert.ok(far.widths[0] >= 233 && far.widths[1] < 120, `${far.widths}: a line lost for a hundredth of the third table's height`);
	assert.equal(far.widths[1], far.widths[2], 'the others share what is left');
	assert.deepEqual(far.lines, [1, 1]);
});

/** Lists of names of so many letters with a price beside each, in this order, and the width of the first column of each. */
const pricesOf = (letters, { align = 'left', into = browser() } = {}) => {
	const { view, doc, table, stands } = into;
	const price = (text) => h(doc, 'td', { style: `text-align: ${align}` }, text);
	const lists = letters.map((n) => table([n * LETTER + GUTTER, 50], [['Item', 'Price'], ['n'.repeat(n), price('12.00')], ['mmmm', price('9.00')]]));
	tableColumns.apply(view.contextFor());
	return new Map(lists.map((one, k) => [letters[k], stands(one)[0]]));
};

test('a table that the others would pull apart leaves their family, with those like it, in whatever order they stand', () => {
	const third = ROOM / 3;
	const own = (letters) => letters * LETTER + GUTTER;
	for (const order of [[6, 8, 45], [45, 8, 6], [6, 45, 8]]) {
		const first = pricesOf(order);
		assert.deepEqual([first.get(6), first.get(8)], [own(8) + 1, own(8) + 1], `${order}: the two short lists share their widths`);
		assert.equal(first.get(45), own(45), 'and the long one has its own');
	}
	const most = Math.floor((own(8) + third - GUTTER - 1) / LETTER);
	assert.equal(new Set(pricesOf([8, most]).values()).size, 1, `${own(most) + 1 - own(8)}px more than its names need: a third of the sheet is not passed`);
	assert.equal(new Set(pricesOf([8, most + 1]).values()).size, 2, `${own(most + 1) + 1 - own(8)}px more`);
	// An option clicked finds what was decided.
	const into = browser();
	pricesOf([6, 45], { into });
	tableColumns.apply(into.view.contextFor());
	assert.equal(logged(into.view).data.judged, 0);
});

test('what is over in a last column pulls nothing apart, unless its text stands at the other side of it', () => {
	/** Two tables, one with a long text in its last column, set to this side: how many sets of widths they have. */
	const setsOf = (align) => {
		const { view, doc, table, stands } = browser();
		const cell = (text) => h(doc, 'td', { style: `text-align: ${align}` }, text);
		const both = [table([73, 40], [['Item', 'Note'], ['apple', cell('none')]]), table([73, 420], [['Item', 'Note'], ['peach', cell('k'.repeat(42))]])];
		tableColumns.apply(view.contextFor());
		return new Set(both.map((one) => stands(one).join())).size;
	};
	assert.deepEqual(['left', 'right', 'center'].map(setsOf), [1, 2, 2]);
	// (a list that no one has written in yet: its heading row stands over the columns of the next one)
	const { view, table, stands } = browser();
	const names = ['Trigger', 'Keywords', 'Description'];
	const [unwritten, list] = [table([83, 93, 110], [names]), table([153, 373, 120], [names, ['n'.repeat(14), 'k'.repeat(36), 'd'.repeat(12)]])];
	tableColumns.apply(view.contextFor());
	assert.ok(stands(unwritten)[1] > 93 + ROOM / 3);
	assert.deepEqual(stands(unwritten), stands(list));
});

test('what is no family: other names, another number of columns, another place, a table between, no names at all', () => {
	const { view, doc, table, record, stands } = browser();
	const two = (names, wide, options) => table([73, wide], [names, ['n'.repeat(6), 'k'.repeat(wide / LETTER)]], options);
	const apart = [
		two(['Name', 'Kind'], 100), two(['Name', 'Sort'], 200), // other names
		table([73, 73, 100], [['Name', 'Sort', 'x'], ['a', 'b', 'c']]), // one column more
		two(['Name', 'Kind'], 100, { into: view.text.appendChild(h(doc, 'blockquote')) }),
		record([73, 100], [['Name', 'k']]), two(['Name', 'Kind'], 200), record([73, 200], [['Name', 'k']]),
		...[100, 200].map((wide) => table([73, wide], [['', ''], ['n', 'k']])),
	];
	const quoted = apart[3].parentElement;
	quoted.clientWidth = ROOM - 40;
	// (a grid of signs written with an empty heading row, which is left out on paper, names nothing)
	for (const one of apart.slice(-2)) Object.defineProperty(one.rows[0], 'offsetHeight', { get: () => 0 });
	const own = apart.map(stands);
	tableColumns.apply(view.contextFor());
	assert.deepEqual(apart.map(stands), own);
	assert.equal(logged(view).data.tables.length, 0);
});

test('tables whose shared widths would cost them lines are set one by one', () => {
	const { view, table, stands } = browser();
	const long = (n) => Array.from({ length: n }, () => 'abcdefghi').join(' ');
	// The names of the one are as wide as the text of the other needs to be: any width between breaks something in both.
	const names = table([460, 200], [['Name', 'What'], ['n'.repeat(44), long(6)], ['m'.repeat(44), long(6)]]);
	const texts = table([60, 600], [['Name', 'What'], ['n', long(24)], ['m', long(24)]]);
	const own = [names, texts].map(stands);
	tableColumns.apply(view.contextFor());
	assert.deepEqual([names, texts].map(stands), own);
	assert.equal(logged(view).data.tables.length, 0);
});

test('a table that comes near the sheet\'s width takes all of it, and what is over makes its last column wider', () => {
	const { view, doc, table, stands, counts } = browser();
	const right = (words) => h(doc, 'td', { style: 'text-align: right' }, words);
	const rows = (names, ...cells) => [names, cells, cells.map((cell) => (typeof cell === 'string' ? cell : right('9')))];
	const near = table([113, 113, 374], rows(['a', 'b', 'c'], 'one', 'two', 'three'));
	const counted = table([113, 413, 80], rows(['d', 'e', 'f'], 'one', 'two', right('12')));
	const figures = table([213, 413], rows(['g', 'h'], right('1'), right('2')));
	const narrow = table([113, 113, 360], rows(['i', 'j', 'k'], 'one', 'two', 'three'));
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.deepEqual(stands(near), [114, 114, 432], 'its rules grow longer and nothing moves apart');
	assert.deepEqual(stands(counted), [114, 465, 81], 'figures stay beside each other: the last column set flush left takes it');
	assert.deepEqual(stands(figures), [230, 430], 'where none is, each takes its part');
	assert.deepEqual([stands(narrow), narrow.hasAttribute(WIDTHS_MARK)], [[113, 113, 360], false], 'less than nine tenths is a narrow table');
	assert.equal(counts.read, 0);
	assert.equal(logged(view).data.tables.length, 3);
	ctx.ledger.restore();
	assert.equal(doc.querySelectorAll(`[${WIDTHS_MARK}], colgroup`).length, 0);
});

test('a table to be filled in by hand is as wide as the sheet, and what its labels leave of it goes to the pen', () => {
	const { view, doc, table, stands } = browser();
	const form = (blank, widths, rows) => {
		const one = table(widths, rows);
		one.setAttribute('data-pe-form', blank);
		return one;
	};
	const rows = (label) => [['Name', 'One', 'Second'], [label, '', ''], ['x', '', '']];
	const matrix = form('1 2', [73, 43, 60], rows('n'.repeat(6)));
	const again = form('1 2', [113, 43, 60], rows('n'.repeat(10)));
	const lines = form('', [73, 43, 60], [['Name', 'One', 'Second'], ['n'.repeat(6), 'one', 'two'], ['', '', ''], ['', '', '']]);
	const long = form('1 2', [113, 43, 401], [['Name', 'One', 'n'.repeat(40)], ['n'.repeat(10), '', '']]);
	const full = form('1', [617, 43], [['Name', 'One'], ['n'.repeat(60), '']]);
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.deepEqual(stands(matrix), [74, 293, 293], 'the labels keep their width, the columns for the pen are equal');
	assert.deepEqual(stands(again), [114, 273, 273], 'each form by itself, whatever stands before it');
	assert.deepEqual(stands(lines), [220, 220, 220], 'rows to write on: every column is for the pen');
	assert.deepEqual(stands(long), [114, 94, 452], 'a heading wider than an equal part: each its own, and as much more as the other');
	assert.deepEqual(stands(full), [614, 46], 'a label that is one long word keeps it, and the pen has what is over (b4c-columns.test.mjs: labels that can be broken)');
	ctx.ledger.restore();
	assert.equal(doc.querySelectorAll('colgroup').length, 0);
});

test('a label beside a cell that may break anywhere gets its one line', () => {
	const { view, doc, table, stands, linesOf } = browser();
	const hash = h(doc, 'td', { 'data-pe-break': '' }, 'a1b2'.repeat(40));
	// (the browser gives a column that can break anywhere all it can get, and the label no more than its longest word)
	const squeezed = table([45, 615], [['Name', 'Hash'], ['Row 1', hash], ['Row 2', 'short']]);
	const labels = [1, 2].map((r) => squeezed.rows[r].cells[0]);
	assert.deepEqual(labels.map(linesOf), [2, 2]);
	const { height } = squeezed.getBoundingClientRect();
	tableColumns.apply(view.contextFor());
	assert.deepEqual(labels.map(linesOf), [1, 1]);
	assert.ok(stands(squeezed)[0] < 70, 'and no more than that');
	assert.ok(squeezed.getBoundingClientRect().height < height);
});

test('a table that cannot gain is passed over', () => {
	const { view, doc, table, dress, counts } = browser();
	const cell = (attributes, ...inside) => h(doc, 'td', attributes, ...inside);
	const rows = (...inside) => { const [, [head, one, two]] = starved(doc); return [head, one, [...two.slice(0, 2), cell({}, ...inside)]]; };
	const alone = [
		table([240, 90, 200], starved(doc)[1]), // narrower than its column
		table([340, 90, 230], [['a', 'b', 'c'], [cell({ colspan: '2' }, PROSE), 'x'], ['a', PROSE, 'x']]),
		table([340, 90, 230], [['a', 'b', 'c'], [cell({ rowspan: '2' }, 'a'), PROSE, 'x'], [PROSE, 'x']]),
		table([340, 90, 230], rows(h(doc, 'img', { src: 'a.png' }))),
		table([340, 90, 230], rows(h(doc, 'pre', {}, 'x'))),
		table([340, 90, 230], [['a', 'b', h(doc, 'th', { width: '40%' }, 'c')], ...starved(doc)[1].slice(1)]),
	];
	const ours = table(...starved(doc));
	ours.setAttribute('data-pe-gen', '');
	const outer = table([340, 90, 230], rows('x'));
	const inner = dress(outer.rows[1].cells[2].appendChild(h(doc, 'table', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'a'), h(doc, 'td', {}, PROSE)))), [340, 320]);
	const plain = table([200, 460], [['a', 'b'], ['one', 'two'], ['three', 'four']]);
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	for (const one of [...alone, ours, outer, inner, plain]) assert.equal(one.hasAttribute(WIDTHS_MARK), false);
	assert.equal(counts.read, 0, 'and not one of them is read cell by cell');
	assert.equal(ctx.ledger.size, 0);
	const empty = browser().view;
	tableColumns.apply(empty.contextFor());
	assert.equal(logged(empty), undefined, 'a page without tables says nothing');
});

test('a choice the page does not bear out is taken back, and not made again', () => {
	const { view, doc, table, counts } = browser();
	const good = table(...starved(doc));
	const between = () => view.text.appendChild(table([73, 100], [['Name', 'Kind'], ['n', 'k']]));
	between();
	const bad = table(...starved(doc));
	const { height } = bad.getBoundingClientRect();
	bad.stubborn = height;
	const own = pageText(doc);
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.equal(good.hasAttribute(WIDTHS_MARK), true);
	assert.equal(bad.hasAttribute(WIDTHS_MARK), false);
	assert.equal(bad.querySelectorAll('colgroup, wbr').length, 0);
	assert.equal(logged(view).data.failed, 1);
	ctx.ledger.restore();
	assert.equal(pageText(doc), own);
	const { read } = counts;
	tableColumns.apply(view.contextFor());
	assert.equal(counts.read, read, 'nothing is read again');
	assert.deepEqual([logged(view).data.judged, logged(view).data.failed], [0, 0]);
	between();
	const wide = table(...starved(doc));
	wide.scrollWidth = ROOM + 5;
	tableColumns.apply(view.contextFor());
	assert.equal(wide.hasAttribute(WIDTHS_MARK), false, 'nor is one kept that something sticks out of');
});

test('a family that the page does not bear out is set table by table', () => {
	const { view, doc, table, stands } = browser();
	const one = table(...starved(doc));
	const two = table([83, 203, 60], [['Name', 'What', 'Note'], ['n'.repeat(7), 'w'.repeat(19), 'c']]);
	two.scrollWidth = ROOM + 5;
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.deepEqual([one, two].map((each) => each.hasAttribute(WIDTHS_MARK)), [true, false], 'the one that gains by itself still does');
	assert.deepEqual(stands(two), [83, 203, 60]);
	assert.equal(logged(view).data.failed, 1);
	ctx.ledger.restore();
	assert.equal(doc.querySelectorAll('colgroup, wbr').length, 0);
});

test('an option that leaves a table as it was costs a look at it; another width is judged afresh', () => {
	const { view, doc, table, counts } = browser();
	const helped = table(...starved(doc));
	const first = view.contextFor();
	tableColumns.apply(first);
	const set = pageText(doc);
	first.ledger.restore();
	const { read } = counts;
	const second = view.contextFor({ urls: 'links' });
	tableColumns.apply(second);
	assert.equal(pageText(doc), set, 'the same widths and joints');
	assert.equal(counts.read, read, 'without a cell read');
	assert.equal(logged(view).data.judged, 0);
	second.ledger.restore();
	helped.widths = [330, 90, 240];
	tableColumns.apply(view.contextFor());
	assert.equal(logged(view).data.judged, 1);
	assert.ok(counts.read > read);
});

test('all the tables that are read, however many, take the one Range of their enter', () => {
	const { view, doc, table, counts } = browser();
	const { createRange } = doc;
	let made = 0;
	doc.createRange = () => { made += 1; return createRange.call(doc); };
	// (no two of them of one shape, so each is read for itself)
	const five = Array.from({ length: 5 }, (_, k) => {
		const [widths, [, ...rows]] = starved(doc);
		return table(widths, [[`Name ${k}`, 'What', 'Note'], ...rows]);
	});
	const ctx = view.contextFor();
	tableColumns.apply(ctx);
	assert.equal(five.filter((one) => one.hasAttribute(WIDTHS_MARK)).length, 5);
	assert.ok(counts.read > 5);
	assert.equal(made, 1);
	rangeOf(ctx);
	assert.equal(made, 1, 'and what the engine reads after them takes the same');
	ctx.ledger.restore();
	five.forEach((one, k) => { one.widths = [330 - k, 90, 240 + k]; });
	tableColumns.apply(view.contextFor());
	assert.equal(made, 2, 'the next enter has one of its own');
});

test('the piece runs in the furniture: after the section numbers, before the rows are read', () => {
	const ids = FURNITURE.map((piece) => piece.id);
	assert.ok(ids.indexOf('numbering') < ids.indexOf('columns'));
	assert.equal(ids[ids.indexOf('columns') + 1], 'rows');
	assert.equal(tableColumns.order, 33);
});

test('the stylesheet sets the widths, and leaves a landscape sheet to the browser, but for a table to be filled in', () => {
	const { doc } = fakeView();
	const [table, col, joint] = [h(doc, 'table', { [WIDTHS_MARK]: '2' }), h(doc, 'col', { style: '--pe-col: 36%' }), h(doc, 'wbr', { class: 'pe-joint' })];
	table.appendChild(h(doc, 'colgroup', { class: 'pe-widths' }, col));
	table.appendChild(h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, h(doc, 'code', {}, 'a', joint, 'b')))));
	const box = h(doc, 'div', {}, table);
	h(doc, 'html', { 'data-pe': '' }, h(doc, 'div', { class: 'theme-doc-markdown' }, box));
	const stands = () => [said(table, 'table-layout'), said(table, 'width'), said(col, 'width'), said(joint, 'display')];
	const chosen = ['fixed', 'min(100%, 100%)', '36%', null];
	assert.deepEqual(stands(), chosen);
	box.setAttribute('class', 'pe-land');
	assert.deepEqual(stands(), [null, 'auto', null, 'none']);
	table.setAttribute('data-pe-form', '1');
	assert.deepEqual(stands(), chosen, 'the shares chosen for the pen are right on any sheet, and so are the joints of its labels');
	table.removeAttribute(WIDTHS_MARK);
	assert.deepEqual(stands().slice(0, 3), [null, 'auto', null], 'a list to tick has none, and is no wider than it is');
});
