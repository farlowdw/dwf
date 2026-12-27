/**
 * scripts/__tests__/print-report.test.mjs: print-report.mjs answers from a report file alone. A made-up report is
 * written with the engine's own writer (shared/lib/print/diagnostics/format.js) into a temporary folder, then:
 *   - --help prints before anything is read, with an empty environment;
 *   - a missing file, an unknown option, two questions, a file that is no report, a sheet or block the report
 *     lacks: each exits 2 and says why;
 *   - the overview: the page, the browser, the options not at their defaults beside their defaults, the note,
 *     the issues most severe first, each flag with its block and the issues near it, a cut-off file named so;
 *   - --sheet: why the sheet ends, the block that opens the next and what went over with it;
 *   - --block by number, by name and by a part of one, and a part two blocks share;
 *   - --replay: the proof command, quoted for a shell, and what a report without text cannot give back;
 *   - --json gives the same answer as data.
 * HOW TO CHANGE IT: a new question gets a test of its text and of its refusal. From a site:
 * node --test shared/scripts/__tests__/print-report.test.mjs
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatReport } from '../../lib/print/diagnostics/format.js';
import { EXIT } from '../lib/exitCodes.mjs';
import { USAGE, readArgs, replayView } from '../print-report.mjs';

const SCRIPT = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'print-report.mjs');

/** A report as report.js gathers it: three sheets, a heading left at the foot of the first, a table too wide. */
function sample() {
  const block = (i, tag, name, sheet, more = {}) => ({ i, name, tag, sheet, spans: 1, x: 0, y: i * 50, w: 600, h: 40, why: 'flow', text: `words of block ${i}`, ...more });
  return {
    env: {
      reportVersion: 1, feature: '0.1.0', buildId: 'b1', userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.74 Safari/537.36',
      engine: 'chromium', exactCount: true, dpr: 2, zoom: 1, viewport: [1280, 900], lang: 'en-GB', colorMode: 'dark', paper: 'a4', pin: 'on',
      textArea: [641, 945], fontsReady: true, entered: true, studio: true, sheets: 3, rounds: 2, converged: true,
    },
    page: { permalink: '/docs/sql/window-functions', kind: 'doc', elements: 400, headings: 3, words: 900, anchors: 5 },
    options: {
      effective: { tone: 'dark', paper: 'a4', pin: 'on', code: 'wrap', tabsOff: ["Bob's tab"], sections: null },
      changed: ['tone', 'code', 'tabsOff'], defaults: { tone: 'light', code: 'fit', tabsOff: null }, preset: null, stored: true,
    },
    note: { text: 'the frame table is cut' },
    flags: [{ sheet: 2, block: 4, name: '#frame/table[1]', at: [12, 30] }],
    issues: [
      { code: 'overflow', severity: 'error', sheet: 2, blocks: [4], data: { el: '#frame/table[1]', by: 37 }, count: 1 },
      { code: 'stranded-heading', severity: 'warn', sheet: 1, blocks: [2], data: { el: '#frame' }, count: 2 },
      { code: 'gap', severity: 'warn', sheet: 1, blocks: [3, 4], data: { el: '#frame/p[1]', chain: ['#frame/p[1]', '#frame/table[1]'], why: 'nofit', free: 400, share: 0.42 }, count: 1 },
      { code: 'slow', severity: 'info', data: { step: 'settle', ms: 5000, limit: 4400 }, count: 1 },
    ],
    steps: [{ name: 'enter', ms: 12, run: 1 }, { name: 'settle', ms: 30, run: 1, data: { sheets: 3, rounds: 2, converged: true } }],
    forms: [{ id: 'tables', found: 1, applied: 1, failed: 0, notReady: 0, items: [{ block: 4, el: '#frame/table[1]', what: 'heading row repeated' }] }],
    sheets: [
      { n: 1, used: 545, free: 400, first: 0, last: 2, landscape: false, why: 'nofit', next: 3, chain: [3, 4] },
      { n: 2, used: 900, free: 45, first: 3, last: 5, landscape: false, why: 'flow', next: 6, chain: [6] },
      { n: 3, used: 100, free: 845, first: 6, last: 6, landscape: false, why: 'end', chain: [] },
    ],
    blocks: [
      block(0, 'p', '/p[1]', 1),
      block(1, 'p', '/p[2]', 1),
      block(2, 'h2', '#frame', 1),
      block(3, 'p', '#frame/p[1]', 2, { why: 'nofit' }),
      block(4, 'table', '#frame/table[1]', 2, { w: 678, fit: { kind: 'table', scale: 0.8 }, form: 'tables' }),
      block(5, 'p', '#frame/p[2]', 2),
      block(6, 'h2', '#other', 3),
    ],
    styles: [{ block: 4, el: '#frame/table[1]', computed: { display: 'table', width: '678px', overflowX: 'visible' }, ancestors: [{ name: '#frame/div[1]', display: 'block', overflowX: 'auto' }] }],
    console: [
      { level: 'error', kind: 'load', what: 'img', src: '/img/gone.png' },
      { level: 'warn', kind: 'csp-violation', src: '/docs/sql/window-functions', blocked: 'fonts.example.test/css2', directive: 'style-src-elem' },
    ],
  };
}

/** A temporary folder with one file per report text, removed after the test. */
function files(t, texts) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'print-report-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return Object.fromEntries(Object.entries(texts).map(([name, text]) => {
    const file = path.join(folder, name);
    fs.writeFileSync(file, text);
    return [name, file];
  }));
}

/** The script run on its own: { status, stdout, stderr }. */
function run(...args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: {} });
}

test('--help prints the options before anything is read, with an empty environment', () => {
  const result = run('--help');
  assert.equal(result.status, EXIT.OK);
  assert.equal(result.stdout.trim(), USAGE);
  for (const option of ['--sheet', '--block', '--replay', '--json']) assert.ok(USAGE.includes(option), option);
});

test('what it cannot answer exits 2 and says why', (t) => {
  const { report, other } = files(t, { report: formatReport(sample()), other: 'just some text\n' });
  const refusals = [
    [[], /Name the report file/],
    [[report, '--nope'], /Unknown option '--nope'/],
    [[report, '--sheet', '2', '--replay'], /one question at a time: --sheet or --replay/],
    [[report, '--sheet', 'two'], /--sheet takes a sheet's number/],
    [[path.join(path.dirname(report), 'missing.txt')], /cannot be read: ENOENT/],
    [[other], /is no print edition report/],
    [[report, '--sheet', '9'], /holds sheets 1 to 3, not 9/],
    [[report, '--block', '40'], /no block 40: its blocks run from 0 to 6/],
    [[report, '--block', '#nowhere'], /No block of the report has #nowhere in its name/],
    [[report, '--block', 'frame/p'], /2 blocks have frame\/p in their name: 3 #frame\/p\[1\], 5 #frame\/p\[2\]/],
  ];
  for (const [args, message] of refusals) {
    const result = run(...args);
    assert.equal(result.status, EXIT.USAGE, args.join(' '));
    assert.match(result.stderr, message);
    assert.equal(result.stdout, '');
  }
});

test('the overview: page, browser, options beside their defaults, note, issues most severe first, flags with what is near', (t) => {
  const { report } = files(t, { report: formatReport(sample()) });
  const result = run(report);
  assert.equal(result.status, EXIT.OK, result.stderr);
  const lines = result.stdout.split('\n');
  const line = (start) => lines.find((one) => one.startsWith(start)) ?? '';
  assert.match(line('Report'), /version 1, complete/);
  assert.match(line('Page'), /\/docs\/sql\/window-functions \(doc\), 7 blocks, 3 headings/);
  assert.match(line('Browser'), /Chrome 156\.0\.8078\.74 \(chromium, count exact\), window 1280 900, zoom 1, dpr 2, en-GB, mode dark/);
  assert.match(line('Edition'), /on in the options step, 3 sheets, a4 pinned, text area 641 945, settled in 2 rounds/);
  assert.match(line('Options'), /tone dark \(default light\), code wrap \(default fit\), tabsOff Bob's tab \(default null\)/);
  assert.match(line('Note'), /the frame table is cut/);
  assert.match(line('Issues'), /1 error, 2 warn, 1 info/);
  const issues = lines.slice(lines.findIndex((one) => one.startsWith('Issues')) + 1, lines.findIndex((one) => one.startsWith('Flags')));
  assert.deepEqual(issues.map((one) => one.trim().split(/\s+/)[1]), ['overflow', 'stranded-heading', 'gap', 'slow']);
  assert.match(issues[1], /stranded-heading \(2 times\)  sheet 1  block 2  #frame/);
  assert.match(issues[2], /blocks 3, 4  #frame\/p\[1\]  chain #frame\/p\[1\] #frame\/table\[1\], why nofit, free 400, share 0\.42/);
  assert.match(line('Flags'), /1/);
  const flag = lines.findIndex((one) => one.startsWith('  1. '));
  assert.match(lines[flag], /4  table  #frame\/table\[1\]  sheet 2  at 0,200 678x40  flow  fit table at 0\.8  "words of block 4"  \(clicked at 12 30\)/);
  assert.match(lines[flag + 1], /here: error overflow/);
  assert.match(lines[flag + 2], /here: warn  gap/, 'the gap\'s chain holds the flagged table');
  assert.match(lines[flag + 3], /2 away: warn  stranded-heading/);
  assert.match(line('Console'), /2 entries/);
  assert.ok(lines.includes('  error  load  img  /img/gone.png'));
  assert.ok(lines.includes('  warn  csp-violation  /docs/sql/window-functions  refused fonts.example.test/css2  style-src-elem'));
});

test('a file cut short is read as far as it goes, and says so', (t) => {
  const whole = formatReport(sample());
  const { cut } = files(t, { cut: whole.split('\n').slice(0, 12).join('\n') });
  const result = run(cut);
  assert.equal(result.status, EXIT.OK);
  assert.match(result.stdout, /CUT SHORT/);
});

test('--sheet: why it ends, the block that opens the next and what went over with it, what is on it', (t) => {
  const { report } = files(t, { report: formatReport(sample()) });
  const result = run(report, '--sheet', '1');
  assert.equal(result.status, EXIT.OK, result.stderr);
  const lines = result.stdout.split('\n');
  assert.equal(lines[0], 'Sheet 1 of 3: used 545 px, free 400 px of 945 (42% empty), blocks 0 to 2');
  assert.equal(lines[1], 'Why it ends: nofit, the next block cannot break and did not fit in what was left');
  assert.equal(lines[2], 'Next block: 3 #frame/p[1] (p), opens sheet 2, with 4 #frame/table[1]');
  const on = lines.slice(lines.indexOf('Blocks on it') + 1, lines.indexOf('Issues on it'));
  assert.deepEqual(on.map((one) => one.trim().split(/\s+/)[0]), ['0', '1', '2']);
  const issues = lines.slice(lines.indexOf('Issues on it') + 1, lines.indexOf('Beside it'));
  assert.deepEqual(issues.map((one) => one.trim().split(/\s+/)[1]), ['stranded-heading', 'gap']);
  assert.match(lines[lines.indexOf('Beside it') + 1], /sheet 2: used 900 px, free 45 px \(5% empty\), blocks 3 to 5, ends: flow/);
});

test('--block by number, by name and by a part of one: the record, style, issues, forms and neighbours', (t) => {
  const { report } = files(t, { report: formatReport(sample()) });
  for (const wanted of ['4', '#frame/table[1]', 'table']) {
    const result = run(report, '--block', wanted);
    assert.equal(result.status, EXIT.OK, result.stderr);
    const lines = result.stdout.split('\n');
    assert.equal(lines[0], 'Block 4 of 7: #frame/table[1] (table)');
    assert.equal(lines[1], '  sheet 2; at x 0, y 200, 678 x 40 px; starts there: flow; fitted: table at 0.8; form tables');
    assert.equal(lines[2], '  text "words of block 4"');
    assert.ok(lines.includes('  display table, width 678px, overflowX visible'));
    assert.ok(lines.includes('  in #frame/div[1]: display block, overflowX auto'));
    assert.ok(lines.some((one) => /error overflow {2}sheet 2 {2}block 4/.test(one)));
    assert.ok(lines.some((one) => /warn {2}gap/.test(one)), 'the gap names block 4 in its chain');
    assert.ok(lines.includes('  flagged at 12 30'));
    assert.ok(lines.includes('  tables: what heading row repeated'));
    const near = lines.slice(lines.indexOf('Neighbours') + 1).filter(Boolean);
    assert.deepEqual(near.map((one) => one.slice(2, 7)), ['    1', '    2', '    3', '>   4', '    5', '    6']);
  }
});

test('--replay: the proof command for the same page and options, quoted for a shell', (t) => {
  const { report } = files(t, { report: formatReport(sample()) });
  const result = run(report, '--replay');
  assert.equal(result.status, EXIT.OK, result.stderr);
  assert.equal(result.stdout.trim(),
    "npm run shared:print-proof -- --pages /docs/sql/window-functions --tones dark --papers a4 --pin on --presets '' " +
    `--options '{"code":"wrap","tabsOff":["Bob'\\''s tab"]}'`);
  const wordless = replayView({ env: { pageText: false }, page: { permalink: '/x' }, options: { effective: { tone: 'light', paper: 'letter', pin: 'off', tabsOff: 1, size: 'l' }, changed: ['pin', 'tabsOff', 'size'] } });
  assert.equal(wordless.command, `npm run shared:print-proof -- --pages /x --tones light --papers letter --pin off --presets '' --options '{"size":"l"}'`);
  assert.deepEqual(wordless.left, ['tabsOff']);
});

test('--json gives the same answer as data', (t) => {
  const { report } = files(t, { report: formatReport(sample()) });
  const overview = JSON.parse(run(report, '--json').stdout);
  assert.equal(overview.page.permalink, '/docs/sql/window-functions');
  assert.deepEqual(overview.changed[0], { key: 'tone', value: 'dark', default: 'light' });
  assert.equal(overview.flags[0].record.name, '#frame/table[1]');
  const sheet = JSON.parse(run(report, '--sheet', '1', '--json').stdout);
  assert.deepEqual(sheet.ending.chain.map((block) => block.i), [3, 4]);
  assert.deepEqual(readArgs(['f', '--block', '4', '--json']), { file: 'f', sheet: null, block: '4', replay: false, json: true });
});

test('a sheet, a block or a file the report cannot answer: its sentence alone, exit 2; a command line it cannot follow: the usage too', (t) => {
  const { report, other } = files(t, { report: formatReport(sample()), other: 'just some text\n' });
  for (const args of [[report, '--sheet', '4'], [report, '--sheet', '77'], [report, '--block', '40'], [report, '--block', '#nowhere'], [other]]) {
    const result = run(...args);
    assert.equal(result.status, EXIT.USAGE, args.join(' '));
    assert.equal(result.stderr.trim().split('\n').length, 1, `${args.join(' ')}: one sentence, no usage text`);
  }
  assert.equal(run(report, '--sheet', '4').stderr.trim(), 'The report holds sheets 1 to 3, not 4.');
  assert.ok(run(report, '--nope').stderr.includes(USAGE), 'an option it does not know shows the usage');
});

test('the env line as far as it can be trusted, and an edition that is off says what it had measured', (t) => {
  const old = sample();
  old.env = { ...old.env, zoom: 0.59, dpr: 1, fontsReady: false };
  const newer = sample();
  newer.env = { ...newer.env, measure: 'on', zoom: null, windowRatio: 0.59, dpr: 1, fontsReady: false, fontsLoading: ['IBM Plex Mono 400 normal'] };
  const none = sample();
  none.env = { ...none.env, entered: false, studio: null, measure: 'none', sheets: null, rounds: null };
  none.sheets = [];
  const last = sample();
  last.env = { ...last.env, entered: false, studio: null, measure: 'last' };
  const paths = files(t, { old: formatReport(old), newer: formatReport(newer), none: formatReport(none, { comments: ['# edition off and nothing measured'] }), last: formatReport(last) });
  const line = (file, start) => run(file).stdout.split('\n').find((one) => one.startsWith(start)) ?? '';
  assert.match(line(paths.old, 'Browser'), /zoom not known, dpr 1, en-GB, mode dark$/, 'an older report: a headless ratio and the font set\'s status are not trusted');
  assert.match(line(paths.newer, 'Browser'), /zoom not known, dpr 1, .*fonts still loading: IBM Plex Mono 400 normal$/);
  assert.match(line(paths.none, 'Edition'), /^Edition {3}off and NOTHING MEASURED: no sheets, no block placed, no issue of the layout, a4 pinned/);
  assert.match(line(paths.last, 'Edition'), /^Edition {3}off \(the sheets and blocks below are the last stay's, from before it was left; .*\), 3 sheets/);
  assert.match(line(paths.newer, 'Edition'), /^Edition {3}on in the options step, 3 sheets/);
});

test('an issue somewhere in a block over several sheets is shown with those sheets, and --sheet finds it on each', (t) => {
  const spread = sample();
  spread.issues.push({ code: 'wrapped-code', severity: 'warn', sheet: 2, lastSheet: 3, blocks: [5], data: { el: '#frame/div[3]', lines: 6, wrapped: 5 }, count: 1 });
  const { report } = files(t, { report: formatReport(spread) });
  assert.match(run(report).stdout, /warn  wrapped-code  somewhere on sheets 2 to 3  block 5  #frame\/div\[3\]  lines 6, wrapped 5/);
  assert.match(run(report, '--sheet', '3').stdout, /Issues on it\n {2}warn  wrapped-code  somewhere on sheets 2 to 3/);
});

test('--block says which option decided a form, and a picture left out is an issue of the sheet it would have been on', (t) => {
  // The faults fixture (docs/print-lab/faults): a part left closed, at the defaults; a picture that failed to load.
  const faults = sample();
  faults.options = { effective: { tone: 'light', paper: 'letter', pin: 'on', details: 'asis', tabs: 'active' }, changed: [], defaults: {}, preset: 'screen', stored: false };
  faults.forms.push({ id: 'details', found: 1, applied: 1, failed: 0, notReady: 0, items: [{ block: 5, el: '#frame/p[2]', what: 'closed, with the note' }] });
  faults.issues.push({ code: 'broken-picture', severity: 'warn', sheet: 2, blocks: null, data: { el: '#frame/img[1]', src: '/img/print-lab-no-such-picture.png', left: true }, count: 1 });
  const { report } = files(t, { report: formatReport(faults) });
  const block = run(report, '--block', '5');
  assert.equal(block.status, 0);
  assert.match(block.stdout, /Forms that touched it\n {2}details: what closed, with the note, as the option details asis says \(its default\)\n/);
  assert.match(run(report, '--block', '4').stdout, /tables: what heading row repeated\n/, 'a form no option decides says nothing of one');
  assert.match(run(report).stdout, /warn {2}broken-picture {2}sheet 2 {2}#frame\/img\[1\] {2}src \/img\/print-lab-no-such-picture\.png, left true/);
  assert.match(run(report, '--sheet', '2').stdout, /broken-picture/);
});

test('--block names the steps that speak of the block, and a part that is no block points to the issue that names it', (t) => {
  // The faults fixture: the table too wide is in the step fit:tables (98.95 em, drawn at 8.8 pt); the picture left out is no block.
  const faults = sample();
  faults.steps.push({ name: 'fit:tables', ms: 2, run: 1, data: { tables: [{ el: '#frame/table[1]', em: 98.95, fit: true, breaks: 12, pt: 8.8 }], boxes: [] } });
  faults.issues.push({ code: 'broken-picture', severity: 'warn', sheet: 2, blocks: null, data: { el: '#frame/img[1]', src: '/img/print-lab-no-such-picture.png', left: true }, count: 1 });
  const { report } = files(t, { report: formatReport(faults) });
  assert.match(run(report, '--block', '4').stdout, /Steps that name it\n {2}fit:tables: em 98\.95, fit true, breaks 12, pt 8\.8\n/);
  assert.match(run(report, '--block', '0').stdout, /Steps that name it\n {2}none\n/);
  const picture = run(report, '--block', '#frame/img[1]');
  assert.equal(picture.status, 2);
  assert.equal(picture.stderr.trim(), 'No block of the report has #frame/img[1] in its name; the issue broken-picture names #frame/img[1], on sheet 2 (see the issues).');
});
