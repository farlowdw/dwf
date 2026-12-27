/**
 * report.test.mjs: the diagnostic report (../diagnostics/report.js) gathered from a fake page,
 * through the engine's own edition.report() and with a made-up settle in the SPEC's shape (5.6):
 *   - a page the edition is not on: the browser, the page, the options, every block with no sheet;
 *   - an entered page: why each sheet ends, where each block starts, the issues on their blocks,
 *     the flags with their sheets, the options that differ from the defaults, the steps (among them that a
 *     count was settled on top of a page something had changed);
 *   - Shift: no word of the page, ids as tokens;
 *   - a part that fails is told and the rest is written;
 *   - the parts the options step can flag, and the one under a point;
 *   - what watchConsole keeps of the page's errors, and that it lets go.
 * Layout is the browser's: the readers that need it run in the proof, in Chrome.
 * HOW TO CHANGE IT: a new record or field gets an assertion in the test of the page it shows on.
 * Run on its own with `node --test shared/lib/print/__tests__/report.test.mjs` from a site.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReport } from '../diagnostics/format.js';
import { buildReport, partAt, partsOf, watchConsole } from '../diagnostics/report.js';
import { createEngine } from '../lifecycle.js';
import { createLog } from '../log.js';
import { textArea } from '../measure/constants.js';
import { settle as realSettle } from '../measure/settle.js';
import { DEFAULTS, normalize } from '../options.js';
import { findRoots, nameOf } from '../page.js';
import { SESSION_KEY } from '../session.js';
import { docsPage, fakeWindow } from './fakeDom.mjs';
import { paperView } from './t2-paper.mjs';

const PAGE = Object.freeze({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false });

/**
 * The sheet each block of the sample page starts on (fakeDom.mjs, docsPage: header, p, h2#first,
 * p, table, code, table, h2#second, details, h3#second-part, p), and why where it is not 'flow'.
 */
const SHEETS = [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3];
const WHY = { 5: 'keep', 6: 'nofit' };

/** A made-up settle over the page's own blocks: sheet 1 ends with a heading and is half empty. */
function settle(ctx) {
	const blocks = Array.from(ctx.text.children, (el, i) => ({ el, i, tag: el.localName, sheet: SHEETS[i], x: 0, y: i * 60, w: 600, h: 50, spans: 1, why: WHY[i] || 'flow' }));
	const perSheet = [1, 2, 3].map((n) => {
		const on = blocks.filter((block) => block.sheet === n);
		return { n, used: n === 1 ? 420 : 800, free: n === 1 ? 459 : 79, first: on[0].i, last: on[on.length - 1].i, landscape: false };
	});
	return { exact: true, paper: 'a4', textArea: { w: 641, h: 945 }, sheets: 3, blocks, headings: new Map(), perSheet, ms: 3, rounds: 2, converged: true, holes: { before: 0, closed: [], left: [] } };
}

/** A fake page with an engine on it whose forms, fits and furniture do nothing; the detectors are real. */
function setUp() {
	const win = fakeWindow();
	const parts = docsPage(win);
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en', url: 'https://site.test', baseUrl: '/' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture: [] },
		settle,
	});
	const edition = engine.setPage(PAGE);
	return { win, edition, ...parts };
}

test('a page the edition is not on: the browser, the page, the options, every block with no sheet', () => {
	const { edition, text } = setUp();
	const read = parseReport(edition.report());
	assert.equal(read.isReport, true);
	assert.equal(read.complete, true);
	assert.deepEqual(read.bad, []);
	assert.equal(read.env.entered, false);
	assert.equal(read.env.engine, 'chromium');
	assert.equal(read.env.exactCount, true);
	assert.equal(read.env.pageText, true);
	assert.equal(read.env.site, 'https://site.test/');
	const area = textArea(read.options.effective);
	assert.deepEqual(read.env.textArea, [area.w, area.h], 'the text area of the paper in use');
	assert.equal(read.page.permalink, '/docs/sample');
	assert.equal(read.page.kind, 'doc');
	assert.equal(read.page.headings, 4);
	assert.equal(read.page.anchors, 3);
	assert.ok(read.page.words > 10);
	assert.deepEqual(read.options.changed, []);
	assert.equal(read.options.stored, false);
	assert.equal(read.options.effective.paper, DEFAULTS.paper);
	assert.equal(read.blocks.length, text.children.length);
	assert.deepEqual(read.blocks.map((block) => block.name).slice(0, 4), ['/header[1]', '/p[1]', '#first', '#first/p[1]']);
	assert.equal(read.blocks.some((block) => 'sheet' in block), false, 'no measure, no sheet');
	assert.equal(read.blocks[1].text, 'Opening words.');
	assert.deepEqual(read.issues, []);
	assert.deepEqual(read.sheets, []);
});

test('an entered page: why each sheet ends, where each block starts, the issues on their blocks, the flags', () => {
	const { win, edition, tables, text } = setUp();
	win.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ size: 'l' }));
	edition.enter({ tone: 'dark', size: 'l' }, { studio: true });
	// (The sentence before the first table is one the break rules hold to it: measure/keeps.js marks such a
	// paragraph in a browser, by its lines; this engine's pieces do nothing, so the mark is set here.)
	text.children[3].setAttribute('data-pe-next', '');
	edition.count();
	const read = parseReport(edition.report({ note: '  the second table is cut  ', flags: [{ el: tables[1], at: [10, 20] }, { el: '#second', sheet: 3 }, { el: '#gone' }] }));
	assert.equal(read.complete, true);
	assert.equal(read.env.entered, true);
	assert.equal(read.env.sheets, 3);
	assert.equal(read.env.rounds, 2);
	assert.equal(read.env.converged, true);
	assert.deepEqual(read.note, { text: 'the second table is cut' });
	assert.deepEqual(read.flags, [
		{ sheet: 3, block: 6, name: '#first/table[2]', at: [10, 20] },
		{ sheet: 3, block: 7, name: '#second' },
		{ name: '#gone' },
	]);
	assert.deepEqual(read.sheets.map(({ n, why, next, chain }) => [n, why, next, chain]), [[1, 'flow', 3, [3, 4]], [2, 'nofit', 6, [6]], [3, 'end', undefined, []]], 'the sentence before a table went over with it');
	assert.deepEqual(read.blocks[5], { i: 5, name: '#first/div[1]', tag: 'div', cls: 'theme-code-block', sheet: 2, spans: 1, x: 0, y: 300, w: 600, h: 50, why: 'keep', keepWith: 6, text: 'let a = 1;' });
	const codes = read.issues.map(({ code, severity, sheet, blocks }) => [code, severity, sheet, blocks]);
	assert.deepEqual(codes, [['gap', 'warn', 1, [3, 4]], ['stranded-heading', 'warn', 1, [2]]]);
	assert.equal(read.issues[0].data.why, 'flow');
	assert.equal(read.issues[1].data.el, '#first');
	assert.deepEqual(read.options.changed, ['tone', 'size']);
	assert.deepEqual(read.options.defaults, { tone: DEFAULTS.tone, size: DEFAULTS.size });
	assert.equal(read.options.effective.size, 'l');
	assert.equal(read.options.stored, true);
	assert.deepEqual(read.steps.map((step) => step.name), ['forms', 'fit', 'furniture', 'enter', 'settle']);
	assert.equal(read.steps[4].data.sheets, 3);
});

test('a count that was settled on top of a changed page is told among the report\'s steps, with why, in a report without text too; a count that was not is not', () => {
	// (measure/settle.js > startFresh: "the diagnostic report tells steps, not notes, and whoever reads it has to see why this
	//  count did not start from the page as enter left it")
	const view = paperView([{ p: 16 }, { p: 9 }, { p: 12 }, { end: true }]);
	const engine = createEngine(view.win, { site: { title: 'Site', lang: 'en', url: 'https://site.test', baseUrl: '/' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture: [] },
		settle: (ctx, deps) => realSettle(ctx, { ...deps, standing: view.standing }),
		afterEnter() {},
		beforeCount: () => null,
		afterCount() {},
	});
	const edition = engine.setPage(PAGE);
	edition.enter({ paper: 'letter' }, { studio: true });
	const onTop = (how) => {
		const read = parseReport(edition.report(how));
		assert.deepEqual([read.complete, read.bad], [true, []]);
		return read.steps.filter((step) => step.name === 'on-top').map((step) => step.data);
	};
	edition.count();
	edition.count({ fresh: true });
	assert.deepEqual(onTop(), []);
	edition.ctx.ledger.attr(view.block(0), 'data-other', '');
	edition.count({ fresh: true });
	assert.deepEqual([onTop(), onTop({ text: false })], Array(2).fill([{ why: 'the page changed since the last count' }]));
});

test('Shift: a report without text holds no word of the page, its ids as tokens', () => {
	const { edition, tables } = setUp();
	edition.enter({});
	edition.count();
	const text = edition.report({ noText: true, note: 'the folded part', flags: [{ el: tables[0] }] });
	for (const word of ['Opening', 'Closing', 'Folded text', 'Area given', 'let a', 'Sample', 'second-part']) {
		assert.equal(text.includes(word), false, `${word} left out`);
	}
	const read = parseReport(text);
	assert.equal(read.env.pageText, false);
	assert.equal(read.note.text, 'the folded part');
	assert.equal(read.page.permalink, '/docs/sample', 'the address stays');
	for (const block of read.blocks) assert.match(block.name, /^(?:#~[0-9a-z]+|)(?:[/>][\w:-]+\[\d+\])?$/);
	assert.equal(read.flags[0].block, 4);
	assert.equal(read.blocks.some((block) => 'text' in block), false);
});

test('a part that fails is told, and the rest is written', () => {
	const win = fakeWindow();
	docsPage(win);
	const doc = win.document;
	const roots = findRoots(doc);
	const log = createLog({ nameOf: (element) => nameOf(element, roots.text), now: () => win.performance.now() });
	const source = {
		version: '0.0.0', win, doc, site: { title: 'Site' }, config: { defaults: {} }, caps: { engine: 'chromium', exactCount: true },
		get page() {
			throw new Error('no page here');
		},
		roots, options: normalize({}, null, 'en-GB'), preset: 'default', facts: null, log, measured: null, nameOf: log.el,
		console: [{ level: 'error', kind: 'error', text: 'boom', src: '/a.js:3' }],
	};
	const read = parseReport(buildReport(source));
	assert.equal(read.complete, true);
	assert.equal(read.page, null);
	assert.deepEqual(read.issues.map(({ code, data }) => [code, data.part, data.message]), [['failed:report', 'page', 'no page here']]);
	assert.equal(read.env.engine, 'chromium');
	assert.deepEqual(read.console, [{ level: 'error', kind: 'error', text: 'boom', src: '/a.js:3' }]);
	assert.equal(read.blocks.length, roots.text.children.length);
});

test('the parts the options step can flag, and the one under a point of the window', () => {
	const { edition, article, text } = setUp();
	assert.deepEqual(partsOf(edition), [], 'nothing to flag while the edition is off');
	edition.enter({}, { studio: true });
	edition.count();
	const box = (top, height, left = 0, width = 600) => () => ({ top, bottom: top + height, left, right: left + width, width, height });
	article.getBoundingClientRect = box(0, 1100);
	text.getBoundingClientRect = box(0, 1100);
	Array.from(text.children).forEach((child, i) => {
		child.getBoundingClientRect = box(i * 100, 80);
	});
	const parts = partsOf(edition);
	assert.equal(parts.length, 11);
	assert.deepEqual(parts[2], { el: text.children[2], i: 2, name: '#first', sheet: 1, spans: 1 });
	assert.equal(partAt(edition, 50, 250).i, 2);
	assert.equal(partAt(edition, 50, 285).i, 2, 'between two blocks: the nearer');
	assert.equal(partAt(edition, 50, 295).i, 3);
	assert.equal(partAt(edition, 700, 250), null, 'beside the article');
	assert.equal(partAt(edition, 50, 250, 2).i, 3, 'only the blocks of the sheet shown');
});

test('watchConsole keeps the page\'s errors, refused promises, failed loads, capped, and lets go', () => {
	const win = fakeWindow();
	const seen = watchConsole(win);
	const image = win.document.createElement('img');
	image.setAttribute('src', 'https://site.test/img/missing.png?v=1');
	win.dispatchEvent({ type: 'error', target: win, error: new Error('boom'), filename: 'https://site.test/assets/main.js?x=1', lineno: 7 });
	win.dispatchEvent({ type: 'error', target: image });
	win.dispatchEvent({ type: 'unhandledrejection', reason: new Error('refused') });
	win.clock = 1234.6;
	win.dispatchEvent({ type: 'error', target: win, message: 'Script error.' });
	assert.deepEqual(seen.read(), [
		{ level: 'error', kind: 'error', text: 'boom', src: '/assets/main.js:7', at: 1000 },
		{ level: 'error', kind: 'load', what: 'img', src: '/img/missing.png', at: 1000 },
		{ level: 'error', kind: 'rejection', text: 'refused', at: 1000 },
		{ level: 'error', kind: 'error', text: 'Script error.', src: null, at: 1235 },
	]);
	for (let n = 0; n < 70; n += 1) win.dispatchEvent({ type: 'unhandledrejection', reason: `r${n}` });
	const capped = seen.read();
	assert.equal(capped.length, 61);
	assert.deepEqual(capped[60], { level: 'warn', kind: 'missed', count: 14 });
	seen.stop();
	assert.equal(win.listening('error'), 0);
	assert.equal(win.listening('unhandledrejection'), 0);
});

test('watchConsole keeps the browser\'s own reports, with what a refused load was', () => {
	const win = fakeWindow();
	const observers = [];
	win.ReportingObserver = class {
		constructor(callback, settings) {
			Object.assign(this, { callback, settings, observing: false });
			observers.push(this);
		}

		observe() {
			this.observing = true;
		}

		disconnect() {
			this.observing = false;
		}
	};
	const seen = watchConsole(win);
	assert.deepEqual([observers.length, observers[0].settings, observers[0].observing], [1, { buffered: true }, true]);
	observers[0].callback([
		{ type: 'csp-violation', url: 'https://site.test/docs/a?q=1', body: { blockedURL: 'https://fonts.example.test/css2?family=X', effectiveDirective: 'font-src' } },
		{ type: 'deprecation', url: 'https://site.test/docs/a', body: { message: 'Old call', sourceFile: 'https://site.test/assets/main.js' } },
	]);
	assert.deepEqual(seen.read(), [
		{ level: 'warn', kind: 'csp-violation', text: undefined, src: '/docs/a', blocked: 'fonts.example.test/css2', directive: 'font-src', at: 1000 },
		{ level: 'warn', kind: 'deprecation', text: 'Old call', src: '/assets/main.js', at: 1000 },
	]);
	seen.stop();
	assert.equal(observers[0].observing, false);
});

test('after exit the last stay\'s sheets and blocks stay readable, and the report says the edition is off; with no stay, that nothing was measured', () => {
	const { edition } = setUp();
	const never = edition.report();
	assert.match(never.split('\n')[1], /^# edition off and nothing measured/, 'the second line says it');
	assert.equal(parseReport(never).env.measure, 'none');
	edition.enter({ tone: 'dark' });
	edition.count();
	const on = parseReport(edition.report());
	assert.equal(on.env.measure, 'on');
	assert.deepEqual(on.comments, []);
	edition.exit();
	const text = edition.report();
	const read = parseReport(text);
	assert.equal(read.complete, true);
	assert.match(text.split('\n')[1], /^# edition off: sheets and blocks are the last stay's/);
	assert.equal(read.env.entered, false);
	assert.equal(read.env.measure, 'last');
	assert.equal(read.env.sheets, 3);
	assert.deepEqual(read.sheets.map(({ n, why }) => [n, why]), [[1, 'flow'], [2, 'nofit'], [3, 'end']]);
	assert.deepEqual(read.blocks.map((block) => block.sheet), SHEETS);
	const codes = read.issues.map(({ code }) => code);
	assert.ok(codes.includes('gap') && codes.includes('stranded-heading'), `the last stay's logged issues: ${codes}`);
	assert.equal(read.options.effective.tone, 'dark', 'the options the sheets were measured with, not the session\'s');
	assert.equal(read.blocks.some((block) => 'fit' in block), false, 'no fit read from the screen\'s layout');
	assert.deepEqual(read.styles, []);
	edition.enter({});
	const again = parseReport(edition.report());
	assert.equal(again.env.measure, 'none', 'a new enter, not counted yet');
	assert.deepEqual(again.sheets, []);
});

test('an issue on an element inside a block that runs over several sheets says it is somewhere on them', () => {
	const win = fakeWindow();
	docsPage(win);
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en', url: 'https://site.test', baseUrl: '/' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture: [] },
		settle: (ctx) => {
			const measured = settle(ctx);
			measured.blocks[5].spans = 2;
			return measured;
		},
	});
	const edition = engine.setPage(PAGE);
	edition.enter({});
	edition.count();
	const { text } = findRoots(win.document);
	const inner = text.children[5].firstElementChild;
	assert.ok(inner, 'the code block holds an element');
	// As inspect() names a listing it found wrapped (pg-exercises: a tab set over sheets 143 to 162, the listing on 157).
	edition.log.issue('wrapped-code', 'warn', { el: nameOf(inner, text), lines: 6, wrapped: 5 });
	const read = parseReport(edition.report());
	const wrapped = read.issues.find((one) => one.code === 'wrapped-code');
	assert.deepEqual([wrapped.sheet, wrapped.lastSheet, wrapped.blocks], [2, 3, [5]]);
	const stranded = read.issues.find((one) => one.code === 'stranded-heading');
	assert.equal('lastSheet' in stranded, false, 'an issue that names its sheet keeps it alone');
});

test('an issue on an element inside a block over several sheets gets the exact sheet the edition gives: as shown while the sheets are, else by a measure now', () => {
	const win = fakeWindow();
	docsPage(win);
	const asked = [];
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en', url: 'https://site.test', baseUrl: '/' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture: [] },
		settle: (ctx) => {
			const measured = settle(ctx);
			measured.blocks[5].spans = 3;
			return measured;
		},
		// A measure now: the part is on the block's second sheet.
		measure: (ctx, { read }) => ({ answer: read({ textSheetOf: (element) => (asked.push(element), 3) }) }),
	});
	const edition = engine.setPage(PAGE);
	edition.enter({});
	edition.count();
	const { text } = findRoots(win.document);
	const inner = text.children[5].firstElementChild;
	edition.log.issue('wrapped-code', 'warn', { el: nameOf(inner, text), lines: 6, wrapped: 5 });
	const wrappedIn = (report) => parseReport(report).issues.find((one) => one.code === 'wrapped-code');
	const measured = wrappedIn(edition.report());
	assert.deepEqual([measured.sheet, 'lastSheet' in measured], [3, false], 'by a measure, one sheet');
	assert.deepEqual(asked, [inner], 'the measure is asked once, for the part');
	// While the options step shows the sheets: its pager answers, and no measure is made.
	win.document.documentElement.setAttribute('data-pe-pager', 'sheets');
	edition.showing((element) => (element === inner ? 4 : null));
	const shown = wrappedIn(edition.report());
	assert.deepEqual([shown.sheet, 'lastSheet' in shown, asked.length], [4, false, 1], 'as shown');
	// An answer outside the block's sheets is not taken; no pager while sheets are shown: the range.
	edition.showing(() => 9);
	assert.deepEqual([wrappedIn(edition.report()).sheet, wrappedIn(edition.report()).lastSheet], [2, 4]);
	edition.showing(null);
	assert.deepEqual([wrappedIn(edition.report()).sheet, wrappedIn(edition.report()).lastSheet], [2, 4]);
	win.document.documentElement.removeAttribute('data-pe-pager');
	// Off: the last stay's sheets, nothing laid out to ask: the range.
	edition.exit();
	const off = wrappedIn(edition.report());
	assert.deepEqual([off.sheet, off.lastSheet, asked.length], [2, 4, 1]);
});
