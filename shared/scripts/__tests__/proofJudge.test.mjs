/**
 * scripts/__tests__/proofJudge.test.mjs: what `shared:print-proof` concludes, from plain values: the count in
 * both of its shapes, the contents numbers, the text on paper, the restore, the engine's report, the two ways into
 * the edition, the PDFs with and without the options step open, and the summary against the thresholds. No browser
 * and no PDF.
 *
 * HOW TO CHANGE IT
 *   A new rule in lib/print/proofJudge.mjs gets a test here. A print line for summarize starts from printed()
 *   with only the fields the test is about changed.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareDialog, comparePaths, coverage, docPageOnPaper, issuesOf, judgeContents, missedChecks, readCount, reportBlocks, restoreProblems,
  squash, summarize,
} from '../lib/print/proofJudge.mjs';

const NO_ALLOWANCE = { count: 0, contents: 0, shrunk: 0, wide: 0, restore: 0, studio: 0, dialog: 0 };

/** What a PDF of a long page holds, as proofStructure.mjs counts it, and the same page printed from behind a modal dialog. */
const WHOLE = Object.freeze({ sheets: 17, bookmarks: 94, headings: 94 });
const BEHIND = Object.freeze({ sheets: 17, bookmarks: 0, headings: 0 });

/** A made-up engine report: its block lines, then the end line, cut or not. */
function reportOf(blocks, cut = null) {
  const lines = ['# print-edition-report 1', 'page\t{"kind":"doc"}', ...blocks.map((block) => `block\t${JSON.stringify(block)}`)];
  lines.push(`end\t${JSON.stringify({ lines: lines.length, ms: null, cut })}`);
  return `${lines.join('\n')}\n`;
}

/** Three blocks as a report names them; `change` replaces fields of block i. */
function blocks(change = {}) {
  const list = [
    { i: 0, name: 'h1', tag: 'h1', sheet: 1, spans: 1, h: 40.2, why: null },
    { i: 1, name: 'table[1]', tag: 'table', sheet: 2, spans: 2, h: 681.4, why: 'cut' },
    { i: 2, name: 'p[1]', tag: 'p', sheet: 3, spans: 1, h: 72, why: null },
  ];
  return list.map((block) => ({ ...block, ...(change[block.i] ?? {}) }));
}

/** A page's state as proofBrowser.mjs reads it, everything in order. */
function state(change = {}) {
  return {
    theme: 'dark', themeChoice: 'dark', storedTheme: 'dark', root: 'class=a data-theme=dark', title: 'T', focus: 'body',
    scroll: [0, 0], detailsOpen: 1, tabPanelsShown: 2, articleLength: 100, articleHash: 7, leftoverNodes: 0, leftoverAttributes: 0,
    ...change,
  };
}

/** One printed line that misses nothing. */
function printed(change = {}) {
  const line = {
    type: 'print', page: '/docs/a', tone: 'light', paper: 'letter', variant: 'complete', status: 'printed', sheets: 3, counted: 3,
    claimedExact: true, countExact: true, contents: judgeContents([{ id: 'x', page: '2' }], new Map([['x', 2]])),
    text: { share: 1, shownShare: 1 }, shrink: null, tooWide: [], restore: { pass: true, problems: [] },
    engine: { issues: null }, scans: null, ms: { total: 1000 }, ...change,
  };
  line.missed = missedChecks(line);
  return line;
}

test('readCount reads the prototype\'s count and the engine\'s alike', () => {
  const prototype = { measured: { sheets: 4, rough: false, exact: true, shrink: 1, passes: 2, settled: true, ms: 30 }, holes: [], error: null };
  assert.deepEqual(readCount(prototype), { sheets: 4, exact: true, shrink: null, ms: 30, rounds: 2, converged: true });
  const engine = { sheets: 5, exact: true, rounds: 1, converged: true, holes: [], ms: 12 };
  assert.deepEqual(readCount(engine), { sheets: 5, exact: true, shrink: null, ms: 12, rounds: 1, converged: true });
  const withSettle = { ...engine, measured: { sheets: 6, exact: false, rounds: 3, converged: false }, error: null };
  assert.deepEqual(readCount(withSettle), readCount(engine));
});

test('readCount: a rough count is not exact, a shrink is kept, and no count or a failed one is null', () => {
  assert.equal(readCount({ measured: { sheets: 4, rough: true, exact: true } }).exact, false);
  assert.equal(readCount({ sheets: 2, exact: true, shrink: 1.2 }).shrink, 1.2);
  assert.equal(readCount(null), null);
  assert.equal(readCount({ measured: null, error: 'no article' }), null);
  assert.equal(readCount({ sheets: 0, exact: false, measured: null, error: 'failed:settle' }), null);
  assert.equal(readCount({ sheets: 'two' }), null);
});

test('judgeContents holds each printed number against the PDF\'s destination', () => {
  const entries = [
    { id: 'intro', page: '2' }, { id: 'more', page: ' 3 ' }, { id: 'later', page: '4' }, { id: 'gone', page: '5' }, { id: 'plain', page: '' },
  ];
  const sheetOf = new Map([['intro', 2], ['more', 3], ['later', 5]]);
  assert.deepEqual(judgeContents(entries, sheetOf), {
    listed: 5, numbered: 4, checked: 3, right: 2, wrong: [{ id: 'later', printed: 4, real: 5 }], notJudged: 1, judged: true,
  });
});

test('judgeContents judges nothing without the PDF\'s destinations, and says so', () => {
  const check = judgeContents([{ id: 'a', page: '1' }], null);
  assert.equal(check.judged, false);
  assert.equal(check.notJudged, 1);
  assert.equal(check.checked, 0);
});

test('squash: spaces, case, soft hyphens, curly quotes and emoji selectors do not matter', () => {
  assert.equal(squash('Don’t  Wrap\nthis\u00ADword'), squash("don't wrapthisword"));
  assert.equal(squash('“quoted”'), '"quoted"');
  assert.equal(squash('\u{1F4C4}\uFE0F Doc'), '\u{1F4C4}doc');
});

test('squash drops the marks without a width: the zero width space, non-joiner and joiner, the word joiner and the byte order mark', () => {
  assert.equal(squash('a\u200Bb\u200Cc\u200Dd\u2060e\uFEFFf'), 'abcdef');
});

test('coverage counts text found whole, in two pieces across a sheet, and missing', () => {
  const paper = 'The first paragraph.\nA sentence that is cut RUNNING HEAD across two sheets.';
  const nodes = ['The first paragraph.', 'A sentence that is cut across two sheets.', 'Never printed.'].map((text) => ({ text, shown: true }));
  const found = coverage(nodes, paper);
  assert.equal(found.inTwoPieces, 1);
  assert.equal(found.missing, 1);
  assert.deepEqual(found.missingSample, ['Never printed.']);
  assert.equal(found.chars, squash('The first paragraph.A sentence that is cut across two sheets.Never printed.').length);
  assert.equal(found.share, Number((found.onPaper / found.chars).toFixed(4)));
  assert.equal(found.shownShare, found.share);
  assert.equal(coverage([], '').share, 1);
});

test('coverage: the share of the text shown on screen leaves hidden text out', () => {
  const found = coverage([{ text: 'Shown on screen', shown: true }, { text: 'In a closed detail', shown: false }], 'Shown on screen');
  assert.equal(found.shownShare, 1);
  assert.equal(found.share, Number((squash('Shown on screen').length / squash('Shown on screenIn a closed detail').length).toFixed(4)));
});

test('coverage finds a text that begins with a joiner, which the PDF reader leaves out', () => {
  const found = coverage([{ text: '\u200DA paragraph of the page.', shown: true }], 'A paragraph of the page.');
  assert.deepEqual([found.share, found.missing, found.inTwoPieces], [1, 0, 0]);
});

test('coverage finds an emoji made of two, whether or not the paper keeps the joiner between them', () => {
  const parts = ['\u{1F469}', '\u{1F4BB}'];
  const nodes = [{ text: `Drawn ${parts.join('\u200D')} as one`, shown: true }];
  for (const [joiner, paper] of [['kept', parts.join('\u200D')], ['left out', parts.join('')]]) {
    const found = coverage(nodes, `Drawn ${paper} as one`);
    assert.deepEqual([found.share, found.missing, found.inTwoPieces], [1, 0, 0], `the joiner ${joiner}`);
  }
});

test('restoreProblems names every field that did not come back', () => {
  const result = restoreProblems({
    before: state(), after: state({ theme: 'light', detailsOpen: 3, leftoverNodes: 2 }), roundBefore: state(), roundAfter: state(),
  });
  assert.equal(result.pass, false);
  assert.deepEqual(result.problems, ['theme: dark -> light', 'detailsOpen: 1 -> 3', 'leftoverNodes: 0 -> 2']);
});

test('restoreProblems: a second round that changes the article fails; a page that changed by itself is only noted', () => {
  const round = restoreProblems({ before: state(), after: state(), roundBefore: state(), roundAfter: state({ articleHash: 8 }) });
  assert.equal(round.pass, false);
  assert.match(round.problems[0], /second round changed the article/);
  const late = restoreProblems({ before: state(), after: state({ articleHash: 9 }), roundBefore: state(), roundAfter: state() });
  assert.equal(late.pass, true);
  assert.equal(late.sameAsLoaded, false);
});

test('issuesOf reads the issue lines of a report and nothing else', () => {
  const report = [
    '# print-edition-report 1', 'page\t{"kind":"doc"}', 'issue\t{"code":"wide-table","severity":"warn","sheet":3,"what":"x"}',
    'issue\t{"code":"no-sheet","severity":"info"}', 'issue\tnot json',
  ].join('\n');
  assert.deepEqual(issuesOf(report), [
    { code: 'wide-table', severity: 'warn', sheet: 3 }, { code: 'no-sheet', severity: 'info', sheet: null },
    { code: 'unreadable-issue-line', severity: 'warn', sheet: null },
  ]);
  assert.equal(issuesOf(null), null);
});

test('missedChecks names each check a print missed', () => {
  assert.deepEqual(printed().missed, []);
  const bad = printed({
    counted: 4, contents: { wrong: [{ id: 'x', printed: 2, real: 3 }] }, shrink: 1.1, tooWide: [{ what: 'table.x', overBy: 9, width: 700 }],
    restore: { pass: false, problems: ['theme: dark -> light'] },
    studio: { same: false, sheets: { direct: 3, studio: 4 }, blocks: 3, first: null },
    dialog: compareDialog({ bare: WHOLE, dialog: BEHIND }),
  });
  assert.deepEqual(bad.missed, ['count', 'contents', 'shrunk', 'wide', 'restore', 'studio', 'dialog']);
  assert.deepEqual(printed({ studio: null, dialog: null }).missed, []);
  assert.deepEqual(printed({ studio: { same: true, sheets: { direct: 3, studio: 3 }, blocks: 3, first: null } }).missed, []);
  assert.deepEqual(printed({ dialog: compareDialog({ bare: WHOLE, dialog: WHOLE }) }).missed, []);
  assert.deepEqual(printed({ counted: null }).missed, ['count']);
});

test('summarize adds the prints up and holds the thresholds', () => {
  const lines = [
    printed(), printed({ page: '/docs/b', counted: 2, countExact: false }),
    { type: 'print', page: '/blog', tone: 'light', paper: 'letter', variant: 'complete', status: 'not-printable' },
  ];
  const summary = summarize(lines, NO_ALLOWANCE, 5000);
  assert.equal(summary.pass, false);
  assert.equal(summary.printed, 2);
  assert.deepEqual(summary.notPrintable, ['/blog light letter complete']);
  assert.deepEqual(summary.count, { exact: 1, claimedExact: 2, of: 2, wrong: [{ print: '/docs/b light letter complete', counted: 2, sheets: 3 }] });
  assert.deepEqual(summary.thresholds.count, { missed: 1, allowed: 0, held: false });
  assert.deepEqual(summary.contents, { numbered: 2, checked: 2, right: 2, notJudged: 0, wrong: [] });
  assert.deepEqual(summary.ms, { total: 5000, perPrint: { min: 1000, median: 1000, max: 1000 } });
  assert.equal(summarize(lines, { ...NO_ALLOWANCE, count: 1 }, 5000).pass, true);
});

test('summarize: a failed print fails the run whatever the thresholds allow', () => {
  const failed = { type: 'print', page: '/docs/c', tone: 'dark', paper: 'a4', variant: 'screen', status: 'failed', error: { step: 'pdf', message: 'pdf ran over its limit' } };
  const summary = summarize([printed(), failed], { count: 9, contents: 9, shrunk: 9, wide: 9, restore: 9 }, 1);
  assert.equal(summary.pass, false);
  assert.deepEqual(summary.failed, [{ print: '/docs/c dark a4 screen', step: 'pdf', message: 'pdf ran over its limit' }]);
});

test('comparePaths: the same sheets and blocks are the same; a height within a pixel of rounding too', () => {
  const direct = { sheets: 3, report: reportOf(blocks()) };
  assert.deepEqual(comparePaths(direct, { sheets: 3, report: reportOf(blocks()) }), { same: true, sheets: { direct: 3, studio: 3 }, blocks: 3, first: null });
  assert.equal(comparePaths(direct, { sheets: 3, report: reportOf(blocks({ 1: { h: 682.3 } })) }).same, true);
});

test('comparePaths names the first block apart with both readings: its sheet, its height, its spans', () => {
  const direct = { sheets: 76, report: reportOf(blocks()) };
  const moved = comparePaths(direct, { sheets: 78, report: reportOf(blocks({ 1: { sheet: 3, spans: 1, h: 612 }, 2: { sheet: 4 } })) });
  assert.deepEqual(moved, {
    same: false, sheets: { direct: 76, studio: 78 }, blocks: 2,
    first: { i: 1, name: 'table[1]', direct: { sheet: 2, h: 681, spans: 2 }, studio: { sheet: 3, h: 612, spans: 1 } },
  });
  // The same count with one block apart is still apart: the count alone would not see it.
  const taller = comparePaths({ sheets: 3, report: reportOf(blocks()) }, { sheets: 3, report: reportOf(blocks({ 2: { h: 75 } })) });
  assert.equal(taller.same, false);
  assert.deepEqual(taller.first, { i: 2, name: 'p[1]', direct: { sheet: 3, h: 72, spans: 1 }, studio: { sheet: 3, h: 75, spans: 1 } });
  const spans = comparePaths({ sheets: 3, report: reportOf(blocks()) }, { sheets: 3, report: reportOf(blocks({ 1: { spans: 1 } })) });
  assert.equal(spans.first.i, 1);
  // Only the count apart: no block is named.
  assert.deepEqual(comparePaths({ sheets: 3, report: reportOf(blocks()) }, { sheets: 4, report: reportOf(blocks()) }).first, null);
  assert.equal(comparePaths({ sheets: 3, report: reportOf(blocks()) }, { sheets: 4, report: reportOf(blocks()) }).same, false);
});

test('comparePaths: a block one report lacks is apart, unless that report was cut to its size', () => {
  const direct = { sheets: 3, report: reportOf(blocks()) };
  const lacking = comparePaths(direct, { sheets: 3, report: reportOf(blocks().slice(0, 2)) });
  assert.deepEqual(lacking.first, { i: 2, name: 'p[1]', direct: { sheet: 3, h: 72, spans: 1 }, studio: null });
  const cut = comparePaths(direct, { sheets: 3, report: reportOf(blocks().slice(0, 2), { block: 1 }) });
  assert.deepEqual([cut.same, cut.blocks], [true, 2]);
  assert.equal(reportBlocks(reportOf(blocks(), { block: 4 })).cut, true);
  assert.equal(reportBlocks(reportOf(blocks())).cut, false);
  assert.equal(reportBlocks('not a report'), null);
});

test('comparePaths: off is null, a way that could not be taken is apart, no report compares the count alone', () => {
  const direct = { sheets: 3, report: reportOf(blocks()) };
  assert.equal(comparePaths(direct, null), null);
  assert.deepEqual(comparePaths(direct, { error: 'the edition did not enter' }), {
    same: false, sheets: { direct: 3, studio: null }, blocks: null, first: null, error: 'the edition did not enter',
  });
  assert.deepEqual(comparePaths({ sheets: 3, report: null }, { sheets: 3, report: null }), { same: true, sheets: { direct: 3, studio: 3 }, blocks: null, first: null });
});

test('summarize counts the prints whose two ways in were compared, lists those apart, and holds the threshold', () => {
  const apart = { same: false, sheets: { direct: 76, studio: 78 }, blocks: 9, first: { i: 8, name: 't', direct: { sheet: 2, h: 681, spans: 2 }, studio: { sheet: 3, h: 612, spans: 1 } } };
  const lines = [printed({ studio: { same: true, sheets: { direct: 3, studio: 3 }, blocks: 3, first: null } }), printed({ page: '/docs/w', studio: apart }), printed({ page: '/docs/off', studio: null })];
  const summary = summarize(lines, NO_ALLOWANCE, 1);
  assert.deepEqual(summary.studio, { checked: 2, same: 1, differ: [{ print: '/docs/w light letter complete', sheets: apart.sheets, first: apart.first }] });
  assert.deepEqual(summary.thresholds.studio, { missed: 1, allowed: 0, held: false });
  assert.equal(summary.pass, false);
  assert.equal(summarize(lines, { ...NO_ALLOWANCE, studio: 1 }, 1).pass, true);
  // An allowance that names no studio check holds it at 0.
  assert.deepEqual(summarize(lines, { count: 0, contents: 0, shrunk: 0, wide: 0, restore: 0 }, 1).thresholds.studio, { missed: 1, allowed: 0, held: false });
});

test('compareDialog: a PDF from the open options step that holds what the one without it holds is the same', () => {
  assert.deepEqual(compareDialog({ bare: WHOLE, dialog: { ...WHOLE } }), {
    same: true, sheets: { bare: 17, dialog: 17 }, bookmarks: { bare: 94, dialog: 94 }, headings: { bare: 94, dialog: 94 },
  });
});

test('compareDialog: a PDF without the bookmarks and tags of the other is apart, with every number both ways', () => {
  assert.deepEqual(compareDialog({ bare: WHOLE, dialog: BEHIND }), {
    same: false, sheets: { bare: 17, dialog: 17 }, bookmarks: { bare: 94, dialog: 0 }, headings: { bare: 94, dialog: 0 },
  });
});

test('compareDialog: any one number apart, by one either way, is enough', () => {
  for (const field of Object.keys(WHOLE)) {
    for (const by of [-1, 1]) {
      const other = { ...WHOLE, [field]: WHOLE[field] + by };
      assert.equal(compareDialog({ bare: WHOLE, dialog: other }).same, false, `${field} ${by}`);
    }
  }
});

test('compareDialog: a print without the check is null, and a step of it that failed is apart, with its reason', () => {
  assert.equal(compareDialog(null), null);
  assert.equal(compareDialog(undefined), null);
  assert.deepEqual(compareDialog({ error: 'icon: it never showed' }), { same: false, error: 'icon: it never showed' });
});

test('compareDialog: two PDFs without bookmarks are not the same, since nothing could be missing', () => {
  const both = compareDialog({ bare: BEHIND, dialog: BEHIND });
  assert.equal(both.same, false);
  assert.match(both.error, /with no dialog open has no bookmarks/);
});

test('compareDialog: heading tags that the PDF reader finds in neither PDF leave the bookmarks to judge', () => {
  const unseen = { ...WHOLE, headings: 0 };
  assert.equal(compareDialog({ bare: unseen, dialog: unseen }).same, true);
  assert.equal(compareDialog({ bare: unseen, dialog: BEHIND }).same, false);
});

test('summarize counts the pages printed from the open options step, lists those apart, and holds the threshold', () => {
  const lines = [
    printed({ dialog: compareDialog({ bare: WHOLE, dialog: WHOLE }) }),
    printed({ page: '/blog/b', dialog: compareDialog({ bare: WHOLE, dialog: BEHIND }) }),
    printed({ page: '/about', dialog: compareDialog({ error: 'icon: it never showed' }) }),
    printed({ page: '/docs/c', dialog: null }),
  ];
  const summary = summarize(lines, NO_ALLOWANCE, 1);
  assert.deepEqual(summary.dialog, {
    checked: 3, same: 1, differ: [
      { print: '/blog/b light letter complete', sheets: { bare: 17, dialog: 17 }, bookmarks: { bare: 94, dialog: 0 }, headings: { bare: 94, dialog: 0 } },
      { print: '/about light letter complete', error: 'icon: it never showed' },
    ],
  });
  assert.deepEqual(summary.thresholds.dialog, { missed: 2, allowed: 0, held: false });
  assert.equal(summary.pass, false);
  assert.equal(summarize(lines, { ...NO_ALLOWANCE, dialog: 1 }, 1).pass, false);
  assert.equal(summarize(lines, { ...NO_ALLOWANCE, dialog: 2 }, 1).pass, true);
});

test('summarize: a run without the dialog check holds its threshold with nothing checked', () => {
  const summary = summarize([printed()], NO_ALLOWANCE, 1);
  assert.deepEqual(summary.dialog, { checked: 0, same: 0, differ: [] });
  assert.deepEqual(summary.thresholds.dialog, { missed: 0, allowed: 0, held: true });
  assert.equal(summary.pass, true);
});

test('docPageOnPaper: an embedded document\'s page is looked for only when the print draws it', () => {
  const page = (docPage) => ({ text: 'x', shown: true, docPage });
  assert.deepEqual([0, 1, 11, 12].map((n) => docPageOnPaper(page(n), 'pages')), [true, true, true, false]);
  assert.deepEqual([0, 1].map((n) => docPageOnPaper(page(n), 'first')), [true, false]);
  assert.equal(docPageOnPaper(page(0), 'card'), false);
  assert.equal(docPageOnPaper(page(5), null), true);
  assert.equal(docPageOnPaper({ text: 'x', shown: true }, 'card'), true);
});

test('coverage judges an embedded document by the pages the print asks for, and counts those left out', () => {
  const nodes = [{ text: 'The article.', shown: true }, { text: 'Page one of the file.', shown: true, docPage: 0 }, { text: 'Page two of the file.', shown: true, docPage: 1 }];
  const paper = 'The article. Page one of the file.';
  const first = coverage(nodes, paper, { docs: 'first' });
  assert.deepEqual([first.share, first.shownShare, first.missing, first.docPagesLeftOut], [1, 1, 0, 1]);
  const all = coverage(nodes, paper, { docs: 'pages' });
  assert.deepEqual([all.missing, all.docPagesLeftOut], [1, 0]);
  assert.deepEqual(all.missingSample, ['Page two of the file.']);
  // With no docs option known every node is looked for, as before.
  assert.equal(coverage(nodes, paper).missing, 1);
});

test('coverage finds right-to-left text in any order, look-alike letters folded; other text only in order', () => {
  const hebrew = 'שלום עולם יפה';
  const arabic = 'هذا نص عربي';
  // The PDF reader's order: Hebrew words last first, Arabic letters reversed with two look-alikes.
  const paper = `Before. ${'יפה עולם שלום'} ${Array.from(arabic.replace(/\s+/g, '')).reverse().join('').replace(/ي/g, '\u06CC').replace(/ه/g, '\u06BE')} After.`;
  const found = coverage([{ text: 'Before.', shown: true }, { text: hebrew, shown: true }, { text: arabic, shown: true }, { text: 'After.', shown: true }], paper);
  assert.deepEqual([found.share, found.missing, found.anyOrder], [1, 0, 2]);
  // Text with no right-to-left letters is not looked for in any order.
  const latin = coverage([{ text: 'stressed', shown: true }], 'desserts');
  assert.deepEqual([latin.share, latin.missing, latin.anyOrder], [0, 1, 0]);
  // The letters must be side by side: the same letters spread over the paper are not the run.
  const spread = coverage([{ text: 'שלום', shown: true }], 'ש one ל two ו three ם');
  assert.deepEqual([spread.missing, spread.anyOrder], [1, 0]);
  // Found in order, it is not counted as found in any order.
  assert.equal(coverage([{ text: hebrew, shown: true }], hebrew).anyOrder, 0);
});
