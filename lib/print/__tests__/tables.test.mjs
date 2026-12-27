/**
 * tables.test.mjs: the fitting rule for tables and boxes that scroll sideways (../fit/tables.js)
 * on a fake page whose widths the test sets by hand: a table that fits is left alone, one that
 * does not is measured at two type sizes and marked for the stylesheet, one too wide even at the
 * floor may break its long runs, an empty heading row and a closing cell, the rows with nothing in
 * them, a table that is to be filled in by hand, a scrolling box opened and made smaller or made to
 * wrap, what is fitted elsewhere left alone, the log, and the page given back to the letter (the
 * measuring included). Last, what is the stylesheet's (css/print/_tables.scss).
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   table() builds a table with what a browser gives one (tHead, tBodies, rows, rowSpan); its
 *   narrowest width is `perEm` px for each px of type plus `fixed` px, read from the style the
 *   rule sets while it measures. A new mark gets a case with the widths that call for it.
 *   declared() gives what the stylesheet says of a selector under the edition's text.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import tables from '../fit/tables.js';
import { said } from './cascade.mjs';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The type size of a table, in px, as the stylesheet sets it (0.88 of 16px). */
const TABLE_PX = 14;

const RULES = Array.from(
	readFileSync(new URL('../../../css/print/_tables.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g),
	([, selectors, body]) => ({ selectors: selectors.split(/,(?![^(]*\))/).map((one) => one.trim()), body: body.trim() }),
);
/** What the stylesheet declares for a selector under the edition's text. */
const declared = (selector) => RULES.filter(({ selectors }) => selectors.includes(`html[data-pe] .theme-doc-markdown ${selector}`)).map(({ body }) => body).join(' ');

/** A browser's styles for the fake page: `set` gives an element its own. Nothing is shown unless a case says so. */
function layOut(view) {
	const styles = new Map();
	const base = { display: 'block', fontSize: `${TABLE_PX}px`, overflowX: 'visible' };
	view.win.getComputedStyle = (element) => ({ ...base, ...styles.get(element), getPropertyValue: () => '' });
	const prototype = Object.getPrototypeOf(view.doc.body);
	prototype.getClientRects = () => [];
	view.text.clientWidth = 663;
	return (element, values) => styles.set(element, { ...styles.get(element), ...values });
}

/**
 * A table with a heading row and body rows, as a browser gives it to script. Its narrowest width
 * with every word whole is perEm px per px of type plus `fixed`; at other widths it is 600px.
 */
function table(doc, { head = ['A', 'B'], rows = [['1', '2']], perEm = 20, fixed = 10 } = {}) {
	const cellOf = (tag) => (cell) => (typeof cell === 'string' ? h(doc, tag, {}, cell) : cell);
	const thead = head ? h(doc, 'thead', {}, h(doc, 'tr', {}, head.map(cellOf('th')))) : null;
	const tbody = h(doc, 'tbody', {}, rows.map((cells) => h(doc, 'tr', {}, cells.map(cellOf('td')))));
	const element = h(doc, 'table', {}, thead, tbody);
	element.tHead = thead;
	element.tBodies = [tbody];
	element.rows = element.querySelectorAll('tr');
	for (const row of element.rows) row.cells = row.children;
	if (thead) thead.rows = thead.children;
	tbody.rows = tbody.children;
	tbody.rows.forEach((row, at) => {
		row.sectionRowIndex = at;
	});
	for (const cell of element.querySelectorAll('td, th')) cell.rowSpan = Number(cell.getAttribute('rowspan') || 1);
	element.getClientRects = () => [{}];
	element.getBoundingClientRect = function boxOf() {
		const size = parseFloat(this.style.getPropertyValue('font-size')) || TABLE_PX;
		const width = this.style.getPropertyValue('width') === 'min-content' ? size * perEm + fixed : 600;
		return { left: 0, top: 0, right: width, bottom: 0, width, height: 0 };
	};
	return element;
}

/** A box that scrolls sideways (or not, by `flow`), `client` px wide holding `scroll` px. */
function scroller(view, set, { client, scroll, flow = 'auto' }) {
	const box = h(view.doc, 'div', {}, h(view.doc, 'span', {}, 'wide'));
	box.clientWidth = client;
	box.scrollWidth = scroll;
	set(box, { overflowX: flow });
	return box;
}

/** The rule's log entry for this enter. */
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:tables').data;

test('a table that fits is left alone, one that does not is measured at two sizes for the stylesheet', () => {
	const view = fakeView();
	layOut(view);
	const narrow = view.text.appendChild(table(view.doc));
	const wide = table(view.doc, { perEm: 50, fixed: 30 });
	const holder = view.text.appendChild(h(view.doc, 'div', {}, wide));
	tables.apply(view.contextFor({}));

	assert.equal(narrow.hasAttribute('data-pe-fit'), false, '20.7 em of its own type fits');
	assert.equal(narrow.getAttribute('style'), null, 'measuring it left no style behind');
	assert.equal(wide.hasAttribute('data-pe-fit'), true, '52 em does not');
	assert.equal(holder.hasAttribute('data-pe-box'), true, 'its parent is the container its type fits');
	assert.equal(wide.style.getPropertyValue('--pe-table-em'), '50.25', '50px wider per px of type, and a slack');
	assert.equal(wide.style.getPropertyValue('--pe-table-fixed'), '31px', 'what does not grow with the type');
	assert.equal(wide.style.getPropertyValue('width'), '', 'the measuring width is taken back');
	assert.equal(wide.style.getPropertyValue('font-size'), '');
	assert.equal(wide.querySelectorAll('[data-pe-break]').length, 0);
	assert.deepEqual(logged(view).tables.map(({ em, fit }) => [em, fit]), [[20.71, undefined], [52.14, true]]);
});

test('the narrowest widths of all tables are read in one go: every table set to it before the first is read', () => {
	const view = fakeView();
	layOut(view);
	const several = Array.from({ length: 5 }, (_, k) => view.text.appendChild(table(view.doc, { perEm: 20 + k })));
	const narrow = () => several.filter((one) => one.style.getPropertyValue('width') === 'min-content').length;
	const seen = [];
	for (const one of several) {
		const { getBoundingClientRect } = one;
		one.getBoundingClientRect = function boxOf() {
			seen.push(narrow());
			return getBoundingClientRect.call(this);
		};
	}
	tables.apply(view.contextFor({}));
	assert.deepEqual(seen, [5, 5, 5, 5, 5], 'one after the other they took two layouts of the page each');
	assert.equal(narrow(), 0, 'and all of it is taken back');
	assert.deepEqual(logged(view).tables.map(({ em }) => em), [20.71, 21.71, 22.71, 23.71, 24.71], 'to each its own');
});

test('a table too wide even at the floor may break its long runs; short words stay whole', () => {
	const view = fakeView();
	layOut(view);
	const hash = 'a1b2c3d4e5f6a7b8c9d0';
	const wide = view.text.appendChild(table(view.doc, { rows: [[hash, 'short words only']], perEm: 80, fixed: 0 }));
	tables.apply(view.contextFor({}));
	const [first, second] = wide.querySelectorAll('td');
	assert.equal(first.hasAttribute('data-pe-break'), true, `${hash.length} characters in one run`);
	assert.equal(second.hasAttribute('data-pe-break'), false);
	assert.equal(logged(view).tables[0].breaks, 1);
});

test('an empty heading row is no heading row, and a cell spanning down to the last row closes the table', () => {
	const view = fakeView();
	layOut(view);
	const symbols = view.text.appendChild(table(view.doc, { head: ['', ''], rows: [['α', 'β']] }));
	const spanning = h(view.doc, 'td', { rowspan: '2' }, 'both');
	const notLast = h(view.doc, 'td', { rowspan: '2' }, 'top two');
	const spans = view.text.appendChild(table(view.doc, { rows: [[notLast, 'a'], ['b'], [spanning, 'c'], ['d']] }));
	tables.apply(view.contextFor({}));
	assert.equal(symbols.hasAttribute('data-pe-nohead'), true);
	assert.equal(spans.hasAttribute('data-pe-nohead'), false);
	assert.equal(spanning.hasAttribute('data-pe-last'), true);
	assert.equal(notLast.hasAttribute('data-pe-last'), false);
});

/** The rows of a table, by number from its heading row, that carry each mark of a row with nothing in it. */
const marked = (one) => Object.fromEntries(['hide', 'last', 'first', 'gap'].flatMap((name) => {
	const at = one.rows.flatMap((row, i) => (row.hasAttribute(`data-pe-${name}`) ? [i] : []));
	return at.length ? [[name, at]] : [];
}));

test('a row with nothing in it is left out at a table\'s end, where the row before it closes the table, and parts two groups inside', () => {
	const view = fakeView();
	layOut(view);
	const put = (options) => view.text.appendChild(table(view.doc, options));
	const drawn = (tag) => h(view.doc, 'td', {}, h(view.doc, tag, {}));
	const nothing = ['', ' '];
	const before = pageText(view.doc);
	const tier = put({ rows: [['S', 'x'], nothing, ['A', 'y'], nothing] });
	const unwritten = put({ rows: [nothing] });
	const bare = put({ rows: [] });
	const opened = put({ head: null, rows: [nothing, ['a', 'b'], ['c', 'd']] });
	const symbols = put({ head: ['', ''], rows: [nothing, ['a', 'b']] });
	const blank = put({ head: null, rows: [nothing] });
	const full = put({ rows: [['a', 'b'], ['c', '']] });
	const ticks = put({ rows: [['a', 'b'], [drawn('input'), drawn('img')]] });
	const spans = put({ rows: [[h(view.doc, 'td', { rowspan: '2' }, 'both'), 'a'], ['']] });
	const own = pageText(view.doc);
	const ctx = view.contextFor({});
	tables.apply(ctx);

	assert.deepEqual(marked(tier), { hide: [4], last: [3], gap: [2] });
	assert.deepEqual(marked(unwritten), { hide: [1], last: [0] }, 'nothing written under its head yet: the head closes itself');
	assert.deepEqual(marked(bare), { last: [0] });
	assert.deepEqual(marked(opened), { hide: [0], last: [2], first: [1] }, 'without a heading row the next one has the opening rule as well');
	assert.deepEqual(marked(symbols), { hide: [1], last: [2], first: [2] });
	assert.equal(blank.getAttribute('data-pe-hide'), '', 'a table with nothing in it at all is left out');
	for (const one of [full, ticks, spans]) assert.deepEqual(marked(one), {}, 'a row that holds anything, or that a cell runs on into, stays');
	assert.equal(view.text.querySelectorAll('[data-pe-form]').length, 0);
	assert.deepEqual(logged(view).tables[0].empty, { out: 1, gaps: 1 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), own);
	for (const one of view.text.querySelectorAll('table')) one.remove();
	assert.notEqual(before, own);
});

test('a table to be filled in by hand is told by what it holds, and keeps all its rows', () => {
	const view = fakeView();
	layOut(view);
	const put = (options) => view.text.appendChild(table(view.doc, options));
	const head = ['Question', 'First', 'Second'];
	const matrix = put({ head, rows: [['One', '', ''], ['Two', '', ''], ['', '', '']] });
	const scores = put({ head: ['Part', 'Criterion', 'Score'], rows: [['Part A', '', ''], ['', 'one', ''], ['', 'two', '']] });
	const lines = put({ head, rows: [['One', 'x', 'y'], ['', '', ''], ['', '', '']] });
	// Not one: a list that lacks something; a matrix of which a part is written; no heading over what is empty; nothing but a heading.
	const others = [
		put({ head, rows: [['One', 'x', ''], ['Two', 'y', '']] }),
		put({ head, rows: [['One', '', ''], ['Two', 'y', '']] }),
		put({ head: ['Question', '', ''], rows: [['One', '', ''], ['Two', '', '']] }),
		put({ head: null, rows: [['One', '', ''], ['Two', '', '']] }),
		put({ head, rows: [['', '', '']] }),
	];
	tables.apply(view.contextFor({}));
	assert.deepEqual([matrix, scores, lines].map((one) => one.getAttribute('data-pe-form')), ['1 2', '2', ''], 'the columns for the pen; none where it is whole rows');
	for (const one of [matrix, scores, lines]) assert.deepEqual(marked(one), {});
	for (const one of others) assert.equal(one.hasAttribute('data-pe-form'), false);
	assert.deepEqual(logged(view).tables.slice(0, 3).map(({ form }) => form), [[1, 2], [2], []]);
});

test('a box that scrolls sideways is opened: made smaller when a little is enough, else made to wrap', () => {
	const view = fakeView();
	const set = layOut(view);
	const little = view.text.appendChild(scroller(view, set, { client: 600, scroll: 800 }));
	const much = view.text.appendChild(scroller(view, set, { client: 600, scroll: 2000 }));
	const tiny = view.text.appendChild(scroller(view, set, { client: 50, scroll: 60 }));
	const fits = view.text.appendChild(scroller(view, set, { client: 600, scroll: 601 }));
	const clipped = view.text.appendChild(scroller(view, set, { client: 600, scroll: 800, flow: 'hidden' }));
	const inListing = scroller(view, set, { client: 600, scroll: 800 });
	view.text.appendChild(h(view.doc, 'pre', {}, inListing));
	tables.apply(view.contextFor({}));

	assert.equal(little.getAttribute('data-pe-unscroll'), 'fit');
	assert.equal(little.style.getPropertyValue('--pe-fit'), '0.720', 'A4\'s column less what is beside the box, over what it holds');
	assert.equal(much.getAttribute('data-pe-unscroll'), 'wrap');
	assert.equal(much.style.getPropertyValue('--pe-fit'), '');
	assert.equal(tiny.getAttribute('data-pe-unscroll'), 'fit', 'given its least room it needs no zoom');
	assert.equal(tiny.style.getPropertyValue('--pe-fit'), '');
	for (const box of [fits, clipped, inListing]) assert.equal(box.hasAttribute('data-pe-unscroll'), false);
	assert.deepEqual(logged(view).boxes.map((entry) => entry.unscroll), ['fit', 'wrap', 'fit']);
});

test('a measure that fails gives its measuring style back before the failure goes on', () => {
	const view = fakeView();
	layOut(view);
	const wide = view.text.appendChild(table(view.doc, { perEm: 50, fixed: 30 }));
	wide.getBoundingClientRect = () => {
		throw new Error('no layout');
	};
	assert.throws(() => tables.apply(view.contextFor({})), /no layout/);
	assert.equal(wide.getAttribute('style'), null, 'width: min-content is taken back in finally');
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	const set = layOut(view);
	view.text.appendChild(h(view.doc, 'div', {}, table(view.doc, { head: ['', ''], perEm: 80, fixed: 3, rows: [['a1b2c3d4e5f6a7b8c9d0', 'x']] })));
	view.text.appendChild(scroller(view, set, { client: 600, scroll: 800 }));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	tables.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

/** A cell of a table under the edition's text, for said(). */
function cellWith(doc, attributes, ...inside) {
	const own = h(doc, 'td', attributes, ...inside);
	h(doc, 'html', { 'data-pe': '' }, h(doc, 'div', { class: 'theme-doc-markdown' }, h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, own)))));
	return own;
}

test('no sign stands alone on the last line of a cell: its text is broken as the running text is, where it is broken at all', () => {
	const { doc } = fakeView();
	const inside = [h(doc, 'p', {}, 'one'), h(doc, 'li', {}, 'two')];
	const cell = cellWith(doc, {}, inside[0], h(doc, 'ul', {}, inside[1]));
	assert.equal(said(cell, 'text-wrap-style'), 'pretty');
	// (`text-wrap` says too that the lines are broken: a class that keeps a cell on one line was outweighed by it)
	assert.deepEqual(['text-wrap', 'text-wrap-mode', 'white-space'].map((name) => said(cell, name)), [null, null, null]);
	assert.deepEqual(inside.map((block) => said(block, 'text-wrap')), ['inherit', 'inherit'], 'as the running text\'s own they would break in a cell kept on one line');
	cell.closest('table').setAttribute('data-pe-rewrap', '');
	assert.equal(said(cell, 'text-wrap'), 'pretty');
	assert.match(declared('table[data-pe-rewrap] td'), /^text-wrap: pretty !important;$/, 'whatever a style of its own says');
	assert.equal(declared('table[data-pe-rewrap] th'), declared('table[data-pe-rewrap] td'));
});

test('cells kept on one line stay on it where their table has room for them; a table that would run out of its column for them wraps', () => {
	/** A table whose cells are kept on one line by `whiteSpace`: `kept` px for each px of type as long as they are, `perEm` once they wrap. */
	const keeping = (view, set, { kept, perEm = 20, whiteSpace = 'nowrap', on = 'td' }) => {
		const one = view.text.appendChild(table(view.doc, { perEm, rows: [['a b c', 'x'], ['d', 'y']] }));
		const { getBoundingClientRect } = one;
		one.getBoundingClientRect = function boxOf() {
			const box = getBoundingClientRect.call(this);
			if (this.style.getPropertyValue('width') !== 'min-content' || this.hasAttribute('data-pe-rewrap')) return box;
			return { ...box, width: (parseFloat(this.style.getPropertyValue('font-size')) || TABLE_PX) * kept + 10 };
		};
		set(one.querySelector(on), { whiteSpace });
		return one;
	};
	const marked = (cases) => {
		const view = fakeView();
		const set = layOut(view);
		const all = cases.map((one) => keeping(view, set, one));
		const before = pageText(view.doc);
		const ctx = view.contextFor({});
		tables.apply(ctx);
		const marks = all.map((one) => ['data-pe-rewrap', 'data-pe-fit'].map((mark) => one.hasAttribute(mark)));
		const told = logged(view).tables.map(({ em, rewrap }) => [Math.round(em), rewrap]);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
		return { marks, told };
	};
	// (the column is 663px wide, 46.6 of the table's em and 10px)
	const { marks, told } = marked([{ kept: 46 }, { kept: 90 }, { kept: 90, on: 'th' }, { kept: 90, whiteSpace: 'pre' }, { kept: 90, perEm: 50 }]);
	assert.deepEqual(marks, [[false, true], [true, false], [true, false], [true, false], [true, true]], 'one that fits its column, three that do so once they wrap, one that does not even then');
	assert.deepEqual(told, [[47, undefined], [21, true], [21, true], [21, true], [51, true]], 'measured again as it is then');
	// (too wide for another reason: its words, or what is in it; its type is made smaller, as ever)
	assert.deepEqual(marked([{ kept: 90, whiteSpace: 'normal' }, { kept: 90, whiteSpace: 'pre-wrap' }, { kept: 90, whiteSpace: 'pre-line' }]).marks, Array(3).fill([false, true]));
});

test('a table in a narrow box wraps where the box has no room for its kept lines, whatever the sheet has', () => {
	const view = fakeView();
	const set = layOut(view);
	const inBox = (clientWidth, padding) => {
		const one = table(view.doc, { perEm: 25 });
		const box = view.text.appendChild(h(view.doc, 'div', {}, one));
		box.clientWidth = clientWidth;
		set(box, { paddingLeft: `${padding}px`, paddingRight: `${padding}px` });
		set(one.querySelector('td'), { whiteSpace: 'nowrap' });
		return one;
	};
	const all = [inBox(361, 0), inBox(361, 1), inBox(359, 0)];
	tables.apply(view.contextFor({}));
	assert.deepEqual(all.map((one) => one.hasAttribute('data-pe-rewrap')), [false, true, true], '360px wide at the least, under the 40 em that call for smaller type');
});

test('a list or a paragraph in a cell is set as the cell\'s own text is, and the last thing in it leaves nothing under it', () => {
	for (const text of ['p', 'li']) assert.match(declared(`table ${text}`), /\bline-height: inherit;/, text);
	const { doc } = fakeView();
	const blocks = () => [h(doc, 'p', {}, 'a'), h(doc, 'ul', {}, h(doc, 'li', {}, 'a')), h(doc, 'ol', {}, h(doc, 'li', {}, 'a')), h(doc, 'pre', {}, 'a'), h(doc, 'div', { class: 'theme-code-block' }, 'a')];
	for (const last of blocks()) {
		cellWith(doc, {}, h(doc, 'p', {}, 'before it'), last);
		assert.equal(said(last, 'margin-bottom'), '0', last.localName);
	}
	assert.match(declared('table li:last-child'), /\bmargin-bottom: 0 !important;/, 'nor does the last item of the list');
	// (words that stand under it are no element: the engine marks it, and it has its space again)
	for (const last of blocks()) {
		last.setAttribute('data-pe-words', 'under');
		cellWith(doc, {}, last, ' and so on');
		assert.equal(said(last, 'margin-bottom'), last.matches('pre, div') ? '9pt' : '3pt', last.localName);
	}
	for (const first of blocks()) {
		cellWith(doc, {}, 'such as', first);
		const without = said(first, 'margin-top');
		first.setAttribute('data-pe-words', 'over under');
		assert.match(`${without} ${said(first, 'margin-top')}`, /^(?:0|2pt) [23]pt$/, first.localName);
	}
});

test('bare words over the first block of a cell and under its last one are pointed out, no others', () => {
	const view = fakeView();
	layOut(view);
	const { doc } = view;
	const list = () => h(doc, 'ul', {}, h(doc, 'li', {}, 'one'));
	const cell = (...inside) => h(doc, 'td', {}, ...inside);
	const cases = [
		[cell(list(), ' and so on'), 'under'], [cell('such as ', list()), 'over'], [cell('such as', list(), 'and so on'), 'over under'],
		[cell(h(doc, 'p', {}, 'a'), ' and'), 'under'], [cell(h(doc, 'pre', {}, 'a'), ' and'), 'under'], [cell(h(doc, 'div', { class: 'theme-code-block' }, 'a'), ' and'), 'under'],
		[cell(list(), ' \n '), null], [cell(list(), h(doc, 'em', {}, 'and')), null], [cell(h(doc, 'code', {}, 'a'), ' such as ', list()), null],
		[cell(list(), h(doc, 'br'), 'and'), null], [cell(h(doc, 'p', {}, 'a')), null],
	];
	view.text.appendChild(table(doc, { rows: cases.map(([one]) => [one, 'x']) }));
	view.text.appendChild(h(doc, 'div', {}, list(), ' outside'));
	const before = pageText(doc);
	const ctx = view.contextFor({});
	tables.apply(ctx);
	assert.deepEqual(cases.map(([one]) => one.children.map((block) => block.getAttribute('data-pe-words')).find(Boolean) || null), cases.map(([, mark]) => mark));
	assert.equal(doc.querySelectorAll('[data-pe-words]').length, 6);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('the text of a table ends where its rules end, in a table fitted to the column too', () => {
	for (const table of ['table', 'table[data-pe-fit]']) {
		for (const cell of ['th', 'td']) assert.equal(declared(`${table} ${cell}:last-child`), 'padding-right: 0 !important;', `${table} ${cell}`);
	}
});

test('after a column set flush right a heading begins where its cells do, though its type is smaller', () => {
	const flush = ":is([style*='text-align:right'], [style*='text-align: right'])";
	const [, size] = declared('table thead th').match(/font-size: ([\d.]+)em;/);
	const gutter = (selector) => {
		const [, em = 0, by = 1] = declared(selector).match(/padding-left: (?:calc\()?([\d.]+)em(?: \/ ([\d.]+)\))? !important;$/) || [];
		return em / by;
	};
	const cells = gutter(`table :is(th, td)${flush} + td`);
	assert.ok(cells > 0.4, 'the cells take a gutter of their own');
	assert.ok(Math.abs(gutter(`table thead :is(th, td)${flush} + th`) * size - cells) < 0.001, 'the heading takes as much');
});

test('a piece of code in a line of a cell never makes the line higher, in no size a table can have; what a formula takes is said in one place, for a quotation too', () => {
	const { doc } = fakeView();
	const code = h(doc, 'code', {}, 'a_name');
	cellWith(doc, {}, 'see ', code);
	const own = Number(said(code, 'line-height'));
	const size = Number(/^([\d.]+)em$/.exec(said(code, 'font-size'))[1]);
	const tokens = readFileSync(new URL('../../../css/print/_tokens.scss', import.meta.url), 'utf8');
	const leadings = Array.from(tokens.matchAll(/--pe-table-leading: ([\d.]+);/g), ([, leading]) => Number(leading));
	assert.ok(leadings.length >= 2 && own >= 1, `${own} in lines of ${leadings}`);
	// How Chrome seats a run of type in its line: what the face has over and under the baseline (both faces of the edition
	// have 1.025 and 0.275 of their size) is rounded, and half of what the line has more or less goes over it, rounded down.
	const seat = (px, line) => {
		const [over, under] = [Math.round(px * 1.025), Math.round(px * 0.275)];
		const top = over + Math.floor((line - over - under) / 2);
		return [top, line - top];
	};
	const higher = [];
	for (const leading of leadings) {
		for (let px = 7; px < 14; px += 0.01) {
			const [words, name] = [seat(px, Math.round(px * leading)), seat(px * size, px * size * own)];
			if (name.some((part, k) => part > words[k] + 1e-9)) higher.push(px.toFixed(2));
		}
	}
	assert.deepEqual(higher, [], 'px of the table\'s type');
	// (set as a block of its own it has lines, and a listing's leading for them)
	code.setAttribute('data-pe-block', '');
	assert.match(said(code, 'line-height'), /^round\(nearest, calc\(1\.42 \* 1em\), 1px\)$/);
	// (_maths.scss, and maths.test.mjs: a second rule here, of the same weight, was outweighed by that one or outweighed it, by the order of the files)
	const formulas = RULES.flatMap(({ selectors }) => selectors).filter((selector) => /\.(?:katex|katex-html|base|vbox)(?::[\w-]+(?:\([^)]*\))?)*$/.test(selector));
	assert.deepEqual(formulas, []);
});

test('a piece of code that is a block of its own in a cell is pointed out: its lines need a leading', () => {
	const view = fakeView();
	const set = layOut(view);
	const { doc } = view;
	const codes = ['inline', 'block', 'inline-block', 'inline'].map((display) => {
		const code = h(doc, 'code', {}, 'one\ntwo');
		set(code, { display });
		return code;
	});
	const listing = h(doc, 'code', {}, 'one');
	view.text.appendChild(table(doc, { rows: [[...codes.slice(0, 3).map((code) => h(doc, 'td', {}, code)), h(doc, 'td', {}, h(doc, 'pre', {}, listing))]] }));
	view.text.appendChild(h(doc, 'p', {}, codes[3]));
	const before = pageText(doc);
	const ctx = view.contextFor({});
	tables.apply(ctx);
	assert.deepEqual([...codes, listing].map((code) => code.hasAttribute('data-pe-block')), [false, true, true, false, false]);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('no colour stands under the words of a cell; a swatch keeps its own, and an empty box with a ground its width', () => {
	const { doc } = fakeView();
	const cell = (attributes, ...inside) => cellWith(doc, attributes, ...inside);
	assert.equal(said(cell({}), 'background'), 'none');
	assert.equal(said(cell({ 'data-pe-swatch': '' }), 'background'), null);
	const widthOf = (attributes, words) => {
		const box = h(doc, 'div', attributes, words);
		cell({}, box);
		return said(box, 'width');
	};
	assert.equal(widthOf({ style: 'width: 300px' }, 'Heading'), 'auto', 'a width that held a column open on the screen');
	assert.equal(widthOf({ style: 'width: 300px' }), 'auto');
	assert.equal(widthOf({ style: 'width: 1em; height: 1em; background: red' }), '1em', 'without it the swatch is gone');
	assert.equal(widthOf({ style: 'width: 300px; background: red' }, 'Words'), 'auto');
});

test('what the marks do is the stylesheet\'s: the closing rule, the space without one, rows a pen can write in', () => {
	for (const cell of ['td', 'th']) {
		// (a row's own heading cell as any other: the closing rule began beside it, and under it stood a hairline)
		for (const closing of [`table tbody tr:last-child ${cell}`, `table > tr:last-of-type > ${cell}`, `table tbody ${cell}[data-pe-last]`, `table tr[data-pe-last] > ${cell}`]) {
			assert.match(declared(closing), /^border-bottom: 1\.5pt solid var\(--pe-ink\) !important;$/, closing);
		}
		assert.match(declared(`table tr[data-pe-first] > ${cell}`), /^border-top: 1\.5pt solid var\(--pe-ink\) !important;$/);
		assert.match(declared(`table tr[data-pe-gap] > ${cell}`), /^border-bottom-color: transparent !important;$/);
	}
	assert.match(declared('table tr[data-pe-gap]'), /break-before: avoid;/, 'the space never opens a sheet');
	for (const cell of ['td', 'th']) assert.equal(declared(`table tr[data-pe-rank] > ${cell}::before`), "content: '\\a0';", 'an empty rank of a board is a line high');
	for (const part of ['table[data-pe-titled]', 'table[data-pe-titled] > caption']) assert.match(declared(part), /^display: block !important;/, 'a caption alone is a line of text, not as narrow as its table');
	const [, height] = declared('table[data-pe-form] > tbody > tr > td').match(/height: (\d+)pt;/);
	const apart = (height * 25.4) / 72;
	assert.ok(apart > 7.1 && apart < 8.7, `${apart}mm: as far apart as the lines of ruled paper (7.1 to 8.7mm)`);
});
