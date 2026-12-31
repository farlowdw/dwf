/**
 * scripts/__tests__/proofAgainst.test.mjs: what `shared:print-proof -- --against <folder>` finds, on made-up runs: two
 * equal ones, a fact apart, a print only one of them has, an earlier run of an older proof, one without pdfjs-dist, two
 * Chromes and two display scales, and an out folder that is no run's. And that no word of a page is ever shown.
 *
 * HOW TO CHANGE IT
 *   A new fact in FACTS: its field in lineOf(), then a line in the test that moves each fact alone. A field of a
 *   print's line that can hold words of a page: a WORDS there, which the last test looks for in everything shown.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EXIT, ScriptError } from '../lib/exitCodes.mjs';
import { FACTS, againstWords, compareRuns, readRun } from '../lib/print/proofAgainst.mjs';
import { notPrintableLine } from '../lib/print/proofRun.mjs';
import { LINES_FILE, SUMMARY_FILE } from '../lib/print/proofSettings.mjs';
import { withoutGroupBy } from './fixture.mjs';

/** Stands in every field of a line that can hold words of a page. */
const WORDS = 'words-of-a-private-page';

/** A printed page's line as proofRun.mjs writes it, with `over` laid over it, a part of it at a time. */
function lineOf(page, over = {}) {
  const line = {
    type: 'print', page, kind: 'doc', tone: 'light', paper: 'letter', variant: 'complete', preset: 'complete', options: {}, pin: 'on',
    status: 'printed', sheets: 12, counted: 12, claimedExact: true, countExact: true, count: { ms: 100, rounds: 2, converged: true },
    contents: { listed: 9, numbered: 9, checked: 9, right: 9, wrong: [{ id: WORDS, printed: 1, real: 2 }], notJudged: 0, judged: true },
    boxes: { cut: 3, frames: 1234 },
    text: { chars: 5000, onPaper: 5000, share: 1, shownShare: 1, missing: 1, missingSample: [WORDS] },
    tooWide: [{ what: `table.${WORDS}`, overBy: 3, width: 700 }], restore: { pass: true, problems: [`title: ${WORDS}`] },
    engine: { issues: [], reportError: WORDS, facts: {} }, studio: { same: true, blocks: 40, first: { name: WORDS } },
    scans: { headings: 9, lastUsed: 0.5, blankSheets: [], earlyBreaks: [{ sheet: 3, empty: 0.4 }], thinLast: false },
    refused: { [WORDS]: 1 }, ms: { count: 110, enter: 50, settle: 40, pdf: 900, studio: 200, total: 2000 },
  };
  for (const [name, value] of Object.entries(over)) {
    const inside = value !== null && typeof value === 'object' && !Array.isArray(value) && line[name] !== null && typeof line[name] === 'object';
    line[name] = inside ? { ...line[name], ...value } : value;
  }
  return line;
}

/** The line of a page that gave no PDF: the one proofRun.mjs writes for a page the site does not print, or with another `status`. */
function unmade(page, status = 'not-printable') {
  const { kind, tone, paper, variant, preset, options, pin } = lineOf(page);
  return { ...notPrintableLine({ page, kind, tone, paper, variant: { label: variant, preset, options }, pin }), status };
}

const RUN = Object.freeze({ chrome: 'Chrome/159.0.8154.113', scale: 1, pdfjs: '3.11.174', pin: 'on', offline: true });

/** A run of `lines` that says of itself what RUN does, but for `over`. */
function runOf(lines, over = {}) {
  return { folder: '/keep/proof', lines, run: { ...RUN, ...over } };
}

/** The line without a part of it, as a proof that did not have it yet wrote it. */
function without(line, name) {
  const { [name]: left, ...rest } = line;
  return rest;
}

test('two equal runs: every print the same in all the facts, nothing to read', () => {
  const lines = [lineOf('/docs/a'), lineOf('/docs/b')];
  const found = compareRuns(runOf(lines), runOf([...lines].reverse()));
  assert.deepEqual([found.toRead, found.both, found.same, found.apart, found.onlyEarlier, found.onlyNow, found.notRead], [false, 2, 2, [], [], [], {}]);
  assert.deepEqual(found.runsApart, []);
  const words = againstWords(found);
  assert.equal(words[0], 'held against /keep/proof, 2 prints:');
  assert.equal(words.at(-1), `against the earlier run: 2 of 2 prints the same in all ${FACTS.length} facts`);
});

test('the facts are the eighteen a print is known by, and the two numbers of the boxes a sheet cuts', () => {
  assert.deepEqual([FACTS.length, new Set(FACTS).size], [20, 20]);
  assert.deepEqual(FACTS.filter((fact) => fact.startsWith('boxes.')), ['boxes.cut', 'boxes.frames']);
});

test('each fact alone makes a print apart, with both its values, and leaves the other print the same', () => {
  const moved = {
    status: { status: 'not-printable' }, sheets: { sheets: 13 }, counted: { counted: null }, 'count.rounds': { count: { rounds: 3 } },
    'count.converged': { count: { converged: false } }, 'text.chars': { text: { chars: 5001 } }, 'text.onPaper': { text: { onPaper: 4990 } },
    'text.share': { text: { share: 0.998 } }, 'contents.numbered': { contents: { numbered: 8 } }, 'contents.right': { contents: { right: 8 } },
    'scans.headings': { scans: { headings: 8 } }, 'scans.lastUsed': { scans: { lastUsed: 0.04 } }, 'scans.blankSheets': { scans: { blankSheets: [7] } },
    'scans.earlyBreaks': { scans: { earlyBreaks: [] } }, 'scans.thinLast': { scans: { thinLast: true } }, 'studio.blocks': { studio: { blocks: 41 } },
    'studio.same': { studio: { same: false } }, 'restore.pass': { restore: { pass: false } }, 'boxes.cut': { boxes: { cut: 2 } },
    'boxes.frames': { boxes: { frames: 99 } },
  };
  assert.deepEqual(Object.keys(moved).sort(), [...FACTS].sort(), 'every fact has its line here');
  for (const [fact, over] of Object.entries(moved)) {
    const found = compareRuns(runOf([lineOf('/docs/a'), lineOf('/docs/b')]), runOf([lineOf('/docs/a', over), lineOf('/docs/b')]));
    assert.deepEqual(found.apart.map(({ print, facts }) => [print, Object.keys(facts)]), [['/docs/a light letter complete', [fact]]], fact);
    assert.deepEqual([found.toRead, found.same], [true, 1], fact);
  }
  const [{ facts }] = compareRuns(runOf([lineOf('/docs/a')]), runOf([lineOf('/docs/a', moved.sheets)])).apart;
  assert.deepEqual(facts, { sheets: [12, 13] }, 'the earlier value first');
});

test('the words name a print that is apart, fact by fact, and the last line counts what is to be read', () => {
  const now = lineOf('/docs/a', { sheets: 13, counted: 13, scans: { earlyBreaks: [] }, status: 'printed' });
  const words = againstWords(compareRuns(runOf([lineOf('/docs/a'), lineOf('/docs/b')]), runOf([now, lineOf('/docs/b')])));
  assert.ok(words.includes('  /docs/a light letter complete: sheets 12 -> 13, counted 12 -> 13, scans.earlyBreaks [{"sheet":3,"empty":0.4}] -> []'), words.join('\n'));
  assert.equal(words.at(-1), 'against the earlier run: 1 of 2 prints the same in all 20 facts. A list to read: 1 apart, 0 only in the earlier run, 0 only in this one');
  const failed = { ...lineOf('/docs/a'), status: 'failed', error: { step: 'pdf', message: WORDS } };
  const stopped = compareRuns(runOf([lineOf('/docs/a')]), runOf([failed]));
  assert.deepEqual(stopped.apart, [{ print: '/docs/a light letter complete', facts: { status: ['printed', 'failed'] } }], 'a print that gave no PDF has a status alone');
});

test('a print only one of the runs has is to be read, on either side: it may be a page that stopped printing', () => {
  const both = lineOf('/docs/a');
  const lost = compareRuns(runOf([both, lineOf('/docs/gone')]), runOf([both]));
  assert.deepEqual([lost.toRead, lost.onlyEarlier, lost.onlyNow], [true, ['/docs/gone light letter complete'], []]);
  assert.ok(againstWords(lost).includes('  only the earlier run has 1 print: /docs/gone light letter complete'));
  const more = compareRuns(runOf([both]), runOf([both, lineOf('/docs/a', { tone: 'dark' })]));
  assert.deepEqual([more.toRead, more.onlyEarlier, more.onlyNow], [true, [], ['/docs/a dark letter complete']]);
  assert.ok(againstWords(more).includes('  only this run has 1 print: /docs/a dark letter complete'));
});

test('a print that neither run made has a status alone: it is never one of those that are the same in all the facts', () => {
  const lastOf = (earlier, now) => {
    const found = compareRuns(runOf(earlier), runOf(now));
    return [found.both, found.notPrinted, found.same, againstWords(found).at(-1).replace(/^against the earlier run: /, '')];
  };
  const [printed, off] = [lineOf('/docs/a'), unmade('/about')];
  assert.deepEqual(lastOf([printed, off], [printed, off]), [2, 1, 1, '1 of 1 print the same in all 20 facts, 1 not printed in either run']);
  assert.deepEqual(lastOf([printed, off], [lineOf('/docs/a', { sheets: 13 }), off]), [
    2, 1, 0, '0 of 1 print the same in all 20 facts, 1 not printed in either run. A list to read: 1 apart, 0 only in the earlier run, 0 only in this one',
  ]);
  assert.deepEqual(lastOf([printed, off], [printed, unmade('/about', 'failed')]), [
    2, 1, 1, '1 of 1 print the same in all 20 facts, 1 not printed in either run. A list to read: 1 apart, 0 only in the earlier run, 0 only in this one',
  ], 'its status alone can be apart');
  assert.deepEqual(lastOf([printed, off], [printed, lineOf('/about')]), [
    2, 0, 1, '1 of 2 prints the same in all 20 facts. A list to read: 1 apart, 0 only in the earlier run, 0 only in this one',
  ], 'printed by one of the runs, it counts with the others');
});

test('a print --options asked for is the same print only with the same options', () => {
  const asked = (options) => lineOf('/docs/a', { variant: 'options-1', preset: null, options });
  assert.equal(compareRuns(runOf([asked({ ink: 'gray' })]), runOf([asked({ ink: 'gray' })])).same, 1);
  const other = compareRuns(runOf([asked({ ink: 'gray' })]), runOf([asked({ density: 'compact' })]));
  assert.deepEqual([other.both, other.onlyEarlier, other.onlyNow], [
    0, ['/docs/a light letter options-1 {"ink":"gray"}'], ['/docs/a light letter options-1 {"density":"compact"}'],
  ]);
});

test('an earlier run of a proof that counted no cut boxes is compared in what both have, and one line says so', () => {
  const lines = [lineOf('/docs/a'), lineOf('/docs/b')];
  const older = compareRuns(runOf(lines.map((line) => without(line, 'boxes')), { scale: undefined }), runOf(lines));
  assert.deepEqual([older.toRead, older.same, older.notRead], [false, 2, { 'boxes.cut': 2, 'boxes.frames': 2 }]);
  assert.deepEqual(older.runsApart, [], 'a run that names no scale was made at 1, as this one was');
  const words = againstWords(older);
  assert.deepEqual(words.filter((line) => line.includes('boxes.')), ['not compared, because not read by both runs: boxes.cut, boxes.frames on 2 prints']);
  assert.equal(words.at(-1), 'against the earlier run: 2 of 2 prints the same in every fact both runs read');
  const moved = compareRuns(runOf(lines.map((line) => without(line, 'boxes'))), runOf([lineOf('/docs/a', { sheets: 13 }), lines[1]]));
  assert.deepEqual(moved.apart, [{ print: '/docs/a light letter complete', facts: { sheets: [12, 13] } }], 'and what both have still counts');
});

test('a run without pdfjs-dist read no text, no scans and no contents numbers: they are left out, never apart and never the same', () => {
  const blind = lineOf('/docs/a', { text: null, scans: null, contents: { checked: 0, right: 0, judged: false } });
  const found = compareRuns(runOf([lineOf('/docs/a')]), runOf([blind], { pdfjs: null }));
  assert.deepEqual([found.toRead, found.same], [false, 1]);
  assert.deepEqual(Object.keys(found.notRead).sort(), [...FACTS.filter((fact) => /^(?:text|scans)\./.test(fact)), 'contents.right'].sort());
  assert.deepEqual(found.runsApart, [{ what: 'pdfjs-dist', earlier: '3.11.174', now: 'none' }]);
  const neither = compareRuns(runOf([blind]), runOf([blind]));
  assert.equal(neither.notRead['text.chars'], 1, 'left out in both is left out too');
  const words = againstWords(neither);
  assert.equal(words.filter((line) => line.startsWith('not compared, because not read by both runs: text.chars, ')).length, 1, words.join('\n'));
  assert.match(words.at(-1), /1 of 1 print the same in every fact both runs read$/);
});

test('the facts left out are named on Node 20 too, which has no Map.groupBy, those left out on as many prints together', (t) => {
  withoutGroupBy(t);
  const lines = [lineOf('/docs/a'), lineOf('/docs/b')];
  const older = [without(lines[0], 'boxes'), without(without(lines[1], 'boxes'), 'studio')];
  const words = againstWords(compareRuns(runOf(older), runOf(lines))).find((line) => line.startsWith('not compared, '));
  assert.ok(words.endsWith(': boxes.cut, boxes.frames on 2 prints; studio.blocks, studio.same on 1 print'), words);
});

test('two Chromes, or two display scales, are said, and are nothing to read by themselves', () => {
  const lines = [lineOf('/docs/a')];
  const found = compareRuns(runOf(lines, { chrome: 'Chrome/156.0.8078.74' }), runOf(lines, { scale: 2 }));
  assert.equal(found.toRead, false);
  assert.deepEqual(found.runsApart, [
    { what: 'Chrome', earlier: 'Chrome/156.0.8078.74', now: 'Chrome/159.0.8154.113' }, { what: 'display scale', earlier: 1, now: 2 },
  ]);
  const words = againstWords(found);
  assert.ok(words.includes('the two runs differ in Chrome: Chrome/156.0.8078.74 then, Chrome/159.0.8154.113 now'), words.join('\n'));
  assert.ok(words.includes('the two runs differ in display scale: 1 then, 2 now'), words.join('\n'));
  const stopped = compareRuns({ folder: '/keep/proof', lines, run: null }, runOf(lines));
  assert.equal(stopped.runsApart, null);
  assert.ok(againstWords(stopped).some((line) => line.startsWith('the earlier run has no summary.json')), 'a run that was stopped wrote no summary');
});

test('the times are added up over the prints both runs made, and over no other', () => {
  const now = [lineOf('/docs/a', { ms: { total: 1000 }, count: { ms: 50.4 } }), lineOf('/docs/new', { ms: { total: 9000 } })];
  const { sums } = compareRuns(runOf([lineOf('/docs/a'), lineOf('/docs/gone')]), runOf(now));
  assert.deepEqual([sums.sheets, sums['count.ms'], sums['ms.total']], [{ earlier: 12, now: 12 }, { earlier: 100, now: 50 }, { earlier: 2000, now: 1000 }]);
  const unread = lineOf('/docs/b', { ms: { studio: undefined }, count: null });
  for (const [earlier, later] of [[lineOf('/docs/b'), unread], [unread, lineOf('/docs/b')]]) {
    const added = compareRuns(runOf([lineOf('/docs/a'), earlier]), runOf([lineOf('/docs/a'), later])).sums;
    assert.deepEqual([added['ms.studio'], added['count.ms'], added['ms.total']], [
      { earlier: 200, now: 200 }, { earlier: 100, now: 100 }, { earlier: 4000, now: 4000 },
    ], 'a time only one of the runs has is in neither sum');
  }
  const words = againstWords(compareRuns(runOf([lineOf('/docs/a')]), runOf([now[0]])));
  assert.ok(words.some((line) => line.includes('count.ms 0.1 s -> 0.1 s (-50.0 %)') && line.includes('ms.total 2.0 s -> 1.0 s (-50.0 %)')), words.join('\n'));
});

test('readRun reads an out folder: its prints, and what its summary says of the run; one that is no run\'s is a usage error', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-proof-against-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const write = (name, text) => fs.writeFileSync(path.join(folder, name), text);
  write(LINES_FILE, `${JSON.stringify(lineOf('/docs/a'))}\n\n${JSON.stringify({ type: 'summary', pass: true })}\n`);
  assert.deepEqual(readRun(folder), { folder, lines: [lineOf('/docs/a')], run: null });
  write(SUMMARY_FILE, JSON.stringify({ type: 'summary', run: RUN }));
  assert.deepEqual(readRun(folder).run, RUN);
  const refused = (pattern) => assert.throws(() => readRun(folder), (error) => error instanceof ScriptError && error.code === EXIT.USAGE && pattern.test(error.message));
  write(SUMMARY_FILE, '{"run"');
  refused(/summary\.json is not JSON/);
  write(LINES_FILE, `${JSON.stringify(lineOf('/docs/a'))}\n\n{"type":"pri`);
  refused(/line 3 of .*prints\.jsonl is not JSON/);
  write(LINES_FILE, '\n');
  refused(/prints\.jsonl holds no print/);
});

test('nothing that is shown or written holds a word of a page', () => {
  const now = lineOf('/docs/a', Object.fromEntries(['sheets', 'counted'].map((name) => [name, 13])));
  const failed = { ...lineOf('/docs/b'), status: 'failed', error: { step: 'pdf', message: WORDS } };
  const found = compareRuns(runOf([lineOf('/docs/a'), lineOf('/docs/b')]), runOf([now, failed]));
  assert.equal(found.apart.length, 2);
  assert.ok(JSON.stringify(lineOf('/docs/a')).includes(WORDS), 'the lines themselves hold them');
  assert.ok(!JSON.stringify(found).includes(WORDS), 'what is written');
  assert.ok(!againstWords(found).join('\n').includes(WORDS), 'what is shown');
});
