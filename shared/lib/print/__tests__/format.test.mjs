/**
 * format.test.mjs: the diagnostic report's text (../diagnostics/format.js), both ways:
 *   - written and read back, every record comes back as it went in (round trip);
 *   - the first line, the order of the tags, comments, unknown tags and broken lines;
 *   - a file cut short is known by its end line;
 *   - the caps: a block's snippet, any other text, the lines of a tag, the whole file;
 *   - a report without text holds no word of a page whose words are known, its ids included;
 *   - the file name a report is saved under, and an address as a report holds it.
 * HOW TO CHANGE IT: a new tag or cap gets a line in the round trip or in the caps test. Run on its
 * own with `node --test shared/lib/print/__tests__/format.test.mjs` from a site.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMITS, REPORT_FIRST_LINE, TAGS, formatReport, idToken, keepIssues, keepSteps, parseReport, pathOf, reportFileName } from '../diagnostics/format.js';

/** A report with one record of every kind, as report.js gathers it. */
function sample() {
	return {
		env: { reportVersion: 1, feature: '0.1.0', engine: 'chromium', exactCount: true, viewport: [1280, 900], textArea: [663, 879], fontsReady: true },
		page: { permalink: '/docs/sample', kind: 'doc', title: 'Sample', elements: 120, headings: 6, words: 900, anchors: 8 },
		options: { effective: { tone: 'dark', paper: 'a4', tabsOff: ['Linux'] }, changed: ['tone'], defaults: { tone: 'light' }, preset: null, stored: true },
		note: { text: 'The table on sheet 2 is cut.' },
		flags: [{ sheet: 2, block: 4, name: '#first/table[1]', at: [120, 40] }],
		issues: [{ code: 'gap', severity: 'warn', sheet: 1, blocks: [3, 4], data: { free: 330, chain: ['#first'] }, count: 1 }],
		steps: [{ name: 'enter', ms: 12.3, data: { studio: true, changes: 40 }, run: 1 }],
		forms: [{ id: 'tabs', found: 1, applied: 1, failed: 0, notReady: 0, items: [{ block: 6, el: '/div[2]', what: 'all panels' }] }],
		sheets: [{ n: 1, used: 540, free: 339, first: 0, last: 3, landscape: false, why: 'keep', next: 4, chain: [3, 4] }],
		blocks: [
			{ i: 0, name: '/p[1]', tag: 'p', sheet: 1, spans: 1, x: 0, y: 0, w: 663, h: 48.256, why: 'flow', text: 'Opening words.' },
			{ i: 4, name: '#first/table[1]', tag: 'table', sheet: 2, spans: 1, x: 0, y: 0, w: 700, h: 300, why: 'keep', fit: { kind: 'table', scale: 0.9 } },
		],
		styles: [{ block: 4, el: '#first/table[1]', computed: { display: 'table', overflowX: 'visible' }, ancestors: [{ name: '#__docusaurus', display: 'block' }] }],
		console: [{ level: 'error', text: 'Failed to load /img/x.png (404)' }],
	};
}

test('a report read back gives every record that was written, in the order of the tags', () => {
	const report = sample();
	const text = formatReport(report, { ms: 4.254 });
	const lines = text.trimEnd().split('\n');
	assert.equal(lines[0], REPORT_FIRST_LINE);
	const order = TAGS.map((entry) => entry.tag);
	const tags = lines.slice(1).map((line) => line.slice(0, line.indexOf('\t')));
	assert.deepEqual(tags, [...tags].sort((a, b) => order.indexOf(a) - order.indexOf(b)), 'tags in their order');
	const read = parseReport(text);
	assert.equal(read.isReport, true);
	assert.equal(read.version, 1);
	assert.equal(read.complete, true);
	assert.deepEqual(read.env, { ...report.env, pageText: true });
	const { preset, ...options } = report.options;
	assert.equal(preset, null);
	assert.deepEqual(read.options, options, 'a null field is left out');
	for (const key of ['page', 'note']) assert.deepEqual(read[key], report[key], key);
	for (const key of ['flags', 'issues', 'steps', 'forms', 'sheets', 'styles', 'console']) assert.deepEqual(read[key], report[key], key);
	assert.equal(read.blocks[0].h, 48.26, 'numbers are kept to hundredths');
	assert.deepEqual(read.blocks[1], report.blocks[1]);
	assert.deepEqual(read.end, { lines: lines.length - 1, ms: 4.25 });
	assert.deepEqual([read.other, read.bad, read.comments], [[], [], []]);
});

test('a null field is left out, and an element or a function never reaches the text', () => {
	const fakeElement = { nodeType: 1, localName: 'p', ownerDocument: {} };
	const text = formatReport({ page: { permalink: '/x', title: null, el: fakeElement, run: () => 1 }, blocks: [{ i: 0, fit: null, why: 'flow' }] });
	assert.match(text, /^page\t\{"permalink":"\/x"\}$/m);
	assert.match(text, /^block\t\{"i":0,"why":"flow"\}$/m);
});

test('comments, unknown tags and broken lines are kept and stop nothing', () => {
	const text = [REPORT_FIRST_LINE, '# a comment', 'page\t{"kind":"doc"}', 'newtag\t{"a":1}', 'issue\tnot json', 'no tab here',
		'issue\t{"code":"gap","severity":"warn"}', 'end\t{"lines":7}'].join('\r\n');
	const read = parseReport(`﻿${text}\r\n`);
	assert.equal(read.isReport, true);
	assert.deepEqual(read.comments, ['# a comment']);
	assert.deepEqual(read.other, [{ tag: 'newtag', value: { a: 1 } }]);
	assert.deepEqual(read.bad.map((entry) => entry.line), [5, 6]);
	assert.deepEqual(read.issues, [{ code: 'gap', severity: 'warn' }]);
	assert.equal(read.complete, true);
});

test('a file cut short is known: no end line, or one that does not count the lines before it', () => {
	const text = formatReport(sample());
	const lines = text.trimEnd().split('\n');
	assert.equal(parseReport(lines.slice(0, -1).join('\n')).complete, false, 'no end');
	assert.equal(parseReport([...lines.slice(0, 3), ...lines.slice(4)].join('\n')).complete, false, 'a line missing');
	assert.equal(parseReport('hello\nworld').isReport, false);
	assert.equal(parseReport(null).isReport, false);
	const later = parseReport('# print-edition-report 2\npage\t{"kind":"doc","newField":1}\n');
	assert.deepEqual([later.isReport, later.version, later.page.newField], [true, 2, 1], 'a later version is still read');
});

test('the caps: a snippet, any other text, a list, the lines of a tag', () => {
	const long = 'x'.repeat(1000);
	const issues = Array.from({ length: 600 }, (_, i) => ({ code: 'gap', severity: 'warn', sheet: i, data: i > 0 ? null : { message: long, list: Array.from({ length: 500 }, (__, j) => j) } }));
	const read = parseReport(formatReport({ blocks: [{ i: 0, text: long }], note: { text: long }, issues }));
	assert.equal(read.blocks[0].text.length, LIMITS.snippet);
	assert.equal(read.note.text.length, LIMITS.text);
	assert.equal(read.issues.length, TAGS.find((entry) => entry.tag === 'issue').most);
	assert.equal(read.issues[0].data.message.length, LIMITS.text);
	assert.equal(read.issues[0].data.list.length, LIMITS.list);
	assert.equal(read.end.cut.issue, 100);
	assert.equal(read.complete, true);
});

test('a flood of one code does not bury the others: its repeats are cut first, one line per sheet stays first, the end line counts the cut by code', () => {
	const most = TAGS.find((entry) => entry.tag === 'issue').most;
	// 760 lines of one code on 100 sheets (several on each), as report.js sorts them, with a few true notes of other codes after them
	const flood = Array.from({ length: 760 }, (_, i) => ({ code: 'overflow', severity: 'warn', sheet: (i % 100) + 1, blocks: [i] }));
	const few = [
		{ code: 'gap', severity: 'warn', sheet: 43 },
		{ code: 'gap', severity: 'warn', sheet: 56 },
		{ code: 'stranded-heading', severity: 'warn', sheet: 63, blocks: [900, 901] },
		{ code: 'slow', severity: 'info', sheet: 2 },
	];
	const read = parseReport(formatReport({ issues: [...flood, ...few] }));
	assert.equal(read.complete, true);
	assert.equal(read.issues.length, most);
	for (const one of few) assert.ok(read.issues.some((x) => x.code === one.code && x.sheet === one.sheet), `${one.code} on sheet ${one.sheet} kept`);
	const kept = read.issues.filter((x) => x.code === 'overflow');
	assert.equal(kept.length, most - few.length);
	assert.equal(new Set(kept.map((x) => x.sheet)).size, 100, 'the flood keeps a line on every sheet it was on');
	assert.deepEqual(read.end.cut, { issue: 760 + few.length - most, issueCodes: { overflow: 760 + few.length - most } });
	assert.deepEqual(read.issues.slice(-4).map((x) => x.code), ['gap', 'gap', 'stranded-heading', 'slow'], 'the order stays as written');
	// two floods: the larger is cut down to the other's size before the other loses a line
	const two = keepIssues([...Array.from({ length: 30 }, () => ({ code: 'a', sheet: 1 })), ...Array.from({ length: 10 }, () => ({ code: 'b', sheet: 1 })), { code: 'c', sheet: 1 }], 21);
	assert.deepEqual(two.cut, { a: 20 });
	assert.deepEqual(keepIssues([{ code: 'a' }], 5), { kept: [{ code: 'a' }], cut: {} });
});

test('a count of many measures does not lose what it says last: the measures are cut from their middle, and the end line counts the cut by kind', () => {
	const most = TAGS.find((entry) => entry.tag === 'step').most;
	// (a count as the engine logs one: what was waited for, then the settle's measures and rounds, then what it tells)
	const lead = [{ name: 'enter', ms: 40 }, { name: 'faces', ms: 3 }];
	const measures = Array.from({ length: most + 150 }, (_, n) => ({ name: `measure#${n + 1}`, ms: 4, data: { sheets: 46 } }));
	const rounds = Array.from({ length: 12 }, (_, n) => ({ name: `round#${n + 1}`, ms: 0 }));
	const tail = [{ name: 'last-sheet', ms: 0, data: { saved: true } }, { name: 'spaces', ms: 0, data: { kept: 0.92 } }, { name: 'settle', ms: 1409, data: { sheets: 46 } }, { name: 'preview', ms: 12 }];
	const steps = [...lead, ...measures.slice(0, 300), ...rounds, ...measures.slice(300), ...tail];
	const read = parseReport(formatReport({ steps }));
	assert.equal(read.steps.length, most);
	assert.deepEqual(read.steps.slice(-4).map((step) => step.name), ['last-sheet', 'spaces', 'settle', 'preview'], 'what the count says last is there');
	assert.deepEqual(read.steps.slice(0, 3).map((step) => step.name), ['enter', 'faces', 'measure#1']);
	assert.equal(read.steps.filter((step) => step.name.startsWith('round#')).length, 12, 'a kind with few lines loses none');
	const over = steps.length - most;
	assert.deepEqual(read.end.cut, { step: over, stepNames: { measure: over } });
	const kept = read.steps.filter((step) => step.name.startsWith('measure#')).map((step) => Number(step.name.slice(8)));
	const stays = measures.length - over;
	assert.equal(kept.length, stays);
	assert.deepEqual([kept[0], kept.at(-1)], [1, measures.length], 'its first lines stay and its last ones');
	assert.deepEqual(kept, [...Array.from({ length: Math.ceil(stays / 2) }, (_, n) => n + 1), ...Array.from({ length: stays - Math.ceil(stays / 2) }, (_, n) => measures.length - (stays - Math.ceil(stays / 2)) + n + 1)], 'cut from the middle, in order');
	// under the cap nothing is chosen; two kinds over it: the larger comes down to the other's size first
	assert.deepEqual(keepSteps(steps.slice(0, 5), 10), { kept: steps.slice(0, 5), cut: {} });
	const two = keepSteps([...Array.from({ length: 30 }, (_, n) => ({ name: `a#${n}` })), ...Array.from({ length: 10 }, (_, n) => ({ name: `b#${n}` })), { name: 'c' }], 21);
	assert.deepEqual(two.cut, { a: 20 });
	assert.deepEqual(two.kept.map((step) => step.name).slice(0, 6), ['a#0', 'a#1', 'a#2', 'a#3', 'a#4', 'a#25']);
	assert.equal(two.kept.at(-1).name, 'c');
	// a step without a name is a kind of its own, and no trouble
	assert.equal(keepSteps([{}, null, { name: 'x#1' }, { name: 'x#2' }, { name: 'x#3' }], 4).kept.length, 4);
});

test('the whole file stays under its cap: far blocks go first, the flagged one and its neighbours stay', () => {
	const blocks = Array.from({ length: 6000 }, (_, i) => ({ i, name: `#section-${i}/p[1]`, tag: 'p', sheet: Math.floor(i / 20) + 1, text: `block ${i} ${'y'.repeat(80)}`, cls: 'z'.repeat(200) }));
	const text = formatReport({ flags: [{ sheet: 200, block: 4000 }], issues: [{ code: 'gap', severity: 'warn', blocks: [10] }], blocks });
	assert.ok(Buffer.byteLength(text) < LIMITS.bytes, `${Buffer.byteLength(text)} bytes`);
	const read = parseReport(text);
	assert.equal(read.complete, true);
	const kept = read.blocks.map((block) => block.i);
	for (const i of [3997, 4000, 4003, 7, 10, 13]) assert.ok(kept.includes(i), `block ${i} kept`);
	assert.equal(kept.includes(500), false);
	assert.equal(read.end.cut.block, 6000 - kept.length);
});

test('a report without text holds no word of the page, ids included, and the reader\'s own line stays', () => {
	// The page's words, chosen so that none of them is part of a key, a code or a number.
	const words = ['zebra', 'quokka', 'marmalade', 'tangerine', 'violin', 'harbour', 'Linux'];
	const report = sample();
	report.page.title = 'Zebra quokka';
	report.options.effective = { ...report.options.effective, sections: ['violin-solo'], turned: ['#violin-solo/table[1]'], pages: { 'violin-solo': 2 } };
	report.flags = [{ sheet: 1, block: 1, name: '#violin-solo' }];
	report.blocks = [
		{ i: 0, name: '/p[1]', tag: 'p', text: 'marmalade and tangerine' },
		{ i: 1, name: '#violin-solo', tag: 'h2', text: 'violin' },
	];
	report.forms = [{ id: 'video', items: [{ el: '#violin-solo>video[1]', title: 'harbour', label: 'harbour', what: 'poster' }] }];
	report.issues = [{ code: 'orphan-label', severity: 'warn', data: { el: '/p[1]', next: '#violin-solo', chain: ['#violin-solo/p[2]'], text: 'marmalade' } }];
	report.styles = [{ block: 1, el: '#violin-solo', computed: { display: 'block' }, ancestors: [{ name: '#violin-solo/div[1]', display: 'block' }] }];
	report.note = { text: 'the harbour box' };
	const withText = formatReport(report);
	const without = formatReport(report, { text: false });
	for (const word of words) assert.ok(withText.toLowerCase().includes(word.toLowerCase()), `the test can see ${word}`);
	const rest = without.replace(/^note\t.*$/m, '');
	for (const word of words) assert.equal(rest.toLowerCase().includes(word.toLowerCase()), false, `${word} left out`);
	const read = parseReport(without);
	const token = idToken('violin-solo');
	assert.match(token, /^~[0-9a-z]+$/);
	assert.equal(idToken('violin-solo'), token, 'the same id, the same token');
	assert.notEqual(idToken('violin-sol'), token);
	assert.equal(read.env.pageText, false);
	assert.equal(read.note.text, 'the harbour box', 'the reader\'s line is his own');
	assert.deepEqual(read.blocks.map((block) => block.name), ['/p[1]', `#${token}`], 'names keep their shape');
	assert.equal(read.flags[0].name, `#${token}`);
	assert.deepEqual(read.issues[0].data, { el: '/p[1]', next: `#${token}`, chain: [`#${token}/p[2]`] });
	assert.equal(read.forms[0].items[0].el, `#${token}>video[1]`);
	assert.equal(read.styles[0].ancestors[0].name, `#${token}/div[1]`);
	assert.equal(read.options.effective.tabsOff, 1, 'tab labels become their count');
	assert.deepEqual(read.options.effective.sections, [token]);
	assert.deepEqual(read.options.effective.turned, [`#${token}/table[1]`]);
	assert.deepEqual(read.options.effective.pages, { [token]: 2 });
	assert.equal(read.forms[0].items[0].what, 'poster');
	assert.equal(parseReport(withText).blocks[1].name, '#violin-solo', 'a report with text keeps the ids');
});

test('the file name: the page made of letters, digits and dashes, and the reader\'s time', () => {
	const at = new Date(2026, 11, 5, 9, 7);
	assert.equal(reportFileName('/docs/software-engineering/sql/window-functions/', at), 'print-report-docs-software-engineering-sql-window-functions-20261205-0907.txt');
	assert.equal(reportFileName('/blog/2026/12/14/Print Lab', at), 'print-report-blog-2026-12-14-print-lab-20261205-0907.txt');
	assert.equal(reportFileName('/', at), 'print-report-home-20261205-0907.txt');
	assert.equal(reportFileName(`/${'a'.repeat(200)}`, at).length, 'print-report--20261205-0907.txt'.length + 80);
});

test('an address as a report holds it: no origin, no query, only the start of a data address', () => {
	assert.equal(pathOf('https://site.test/img/x.png?v=2#top'), '/img/x.png');
	assert.equal(pathOf('/img/y.png'), '/img/y.png');
	assert.equal(pathOf(`data:image/png;base64,${'A'.repeat(400)}`), 'data:image/png;base64');
	assert.equal(pathOf(`data:${'x'.repeat(100)}`).length, 30);
	assert.equal(pathOf(null), '');
});
