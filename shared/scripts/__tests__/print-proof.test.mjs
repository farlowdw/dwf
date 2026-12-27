/**
 * scripts/__tests__/print-proof.test.mjs: `shared:print-proof` up to the browser: its help (which runs with an
 * empty environment), its options and refusals, which pages it picks from a build, the order and names of its
 * prints, Chrome's PDF settings, what is waited for in the page, which prints get the dialog check, the order of its
 * steps, their time limits and what it reads, the summary's words on it, the inject harness's arguments, and the
 * safety pieces (time limits, the disk floor, the stall watch, the stops). Nothing here starts a browser or a server:
 * the browser half of the proof is proved on real builds, and its report says how.
 *
 * HOW TO CHANGE IT
 *   A new option gets a line in the options tests and, when it can be refused, one in the refusals. A build for
 *   the page tests is written by buildWith(); `root` is a folder of the test's own, as findRoot would give. A new
 *   step of the dialog check: its place in the test of the order and its limit in the test of the limits
 *   (chromeStandIn() writes down what a tab is asked for). A new number read from a PDF: pdfjsStandIn().
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { fakeWindow, h } from '../../lib/print/__tests__/fakeDom.mjs';
import { EXIT, ScriptError } from '../lib/exitCodes.mjs';
import { neverPrint, optionsAtRest, pdfSettings, printWithDialog, settlePage, textWidthPx } from '../lib/print/proofBrowser.mjs';
import { FLAGS, USAGE, namedPages, onlyTest, parseProofArgs, resolveProof, variantsOf } from '../lib/print/proofOptions.mjs';
import { buildPages, kindOfHtml, pickPages } from '../lib/print/proofPages.mjs';
import { summarize } from '../lib/print/proofJudge.mjs';
import { dialogDue, dialogReading, pdfName, printedLine, printsOf, progressLine, runPrints } from '../lib/print/proofRun.mjs';
import { StepError, checkDisk, makeStops, makeWatch, withLimit } from '../lib/print/proofSafety.mjs';
import { harnessArgs } from '../lib/print/proofServe.mjs';
import { BYTES_PER_GIB, CHECKS, MIN_FREE_GIB, sheetMargins } from '../lib/print/proofSettings.mjs';
import { pagesOf, summaryWords } from '../print-proof.mjs';

const SCRIPT = fileURLToPath(new URL('../print-proof.mjs', import.meta.url));

/** A time limit that is gone would leave its test waiting for good: after this long (ms) the test fails instead. */
const HANG_LIMIT = Object.freeze({ timeout: 10_000 });

/** A folder for one test, removed when it ends. */
function folderFor(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-print-proof-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}

/** A build folder of index.html files: { '/docs/a': 'docs-doc-page', ... }, each page's <html> class. */
function buildWith(folder, pages) {
  for (const [page, htmlClass] of Object.entries(pages)) {
    const dir = path.join(folder, ...page.split('/').filter(Boolean));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="en" dir="ltr" class="${htmlClass} plugin-x"><head></head><body></body></html>`);
  }
  return folder;
}

/** The usage error a function throws, or a failure when it throws none. */
function usageErrorOf(work) {
  try {
    work();
  } catch (error) {
    assert.ok(error instanceof ScriptError, `not a ScriptError: ${error.message}`);
    assert.equal(error.code, EXIT.USAGE);
    return error.message;
  }
  return assert.fail('no usage error');
}

/** A printed page as printedLine takes it, nothing wrong with it; `dialog` is what the dialog check read, or null. */
function dialogLine(dialog, page = '/docs/a') {
  const state = { theme: 'dark', root: 'a', articleHash: 1, articleLength: 1 };
  const raw = {
    handle: { version: 'x', ready: true, report: true, kind: 'doc' }, count: { sheets: 2, exact: true, rounds: 1, converged: true, ms: 5 },
    measures: { shrink: 1, wide: [] }, nodes: [], entries: [], before: state, after: state, roundBefore: state, roundAfter: state,
    engine: { report: null, reportError: null, facts: null, reportAfter: null }, refused: {}, bytes: new Uint8Array(4), docs: 'first', studio: null,
  };
  const job = { page, kind: 'doc', tone: 'light', paper: 'letter', variant: { label: 'complete', preset: 'complete', options: {} }, pin: 'on' };
  const read = { sheets: 2, sheetOf: null, outline: null, pages: null };
  return printedLine({ job, raw, read, dialog, file: '/out/pdf/0001.pdf', out: '/out', ms: { total: 10 } });
}

/**
 * A stand-in for Chrome with one tab: `asked` is what the tab was asked for, in order, `settings` the arguments of its
 * PDFs, whose bytes are their number. The step called `failing` fails, the one at place `hangsAt` in `asked` never
 * answers, and `answer(name, page)` is what a function run in the page gives back.
 */
function chromeStandIn({ failing = null, hangsAt = null, answer = () => undefined } = {}) {
  const asked = [];
  const settings = [];
  let page = null;
  const step = (named, result = () => undefined) => async (...given) => {
    const name = named(...given);
    asked.push(name);
    if (name === failing) throw new Error('it did not work');
    if (asked.length - 1 === hangsAt) return new Promise(() => {});
    return result(...given);
  };
  const tab = {
    on: () => {},
    setViewport: step(({ width, height }) => `window ${width} by ${height}`),
    setRequestInterception: step(() => 'requests refused'),
    emulateMediaType: step((type) => `media ${type}`),
    evaluateOnNewDocument: step((work) => `before any script: ${work.name}`),
    goto: step((url) => `load ${url}`, (url) => {
      page = new URL(url).pathname;
      return null;
    }),
    waitForFunction: step((work) => `wait for ${work.name}`),
    evaluate: step((work) => `run ${work.name || work}`, (work) => answer(work.name, page)),
    waitForSelector: step((selector, { visible }) => `wait for ${selector}${visible ? ' in sight' : ''}`),
    click: step((selector) => `click ${selector}`),
    pdf: step(() => 'PDF', (given) => Uint8Array.of(settings.push(given))),
  };
  const browser = { connected: true, createBrowserContext: async () => ({ newPage: async () => tab, close: step(() => 'closed') }) };
  return { asked, settings, browser };
}

/**
 * A stand-in for pdf.js that reads the PDFs of chromeStandIn(): `holds(number)` says what the PDF of that number has,
 * { sheets, bookmarks, headings }, or null for one that is never done opening.
 */
function pdfjsStandIn(holds) {
  const listOf = (length, entry) => Array.from({ length }, () => entry);
  const documentOf = ({ sheets, bookmarks, headings }) => ({
    numPages: sheets,
    getPage: async (number) => ({
      ref: { num: number, gen: 0 }, view: [0, 0, 612, 792], getTextContent: async () => ({ items: [] }), getOperatorList: async () => ({ fnArray: [], argsArray: [] }),
      getStructTree: async () => ({ role: 'Root', children: number === 1 ? listOf(headings, { role: 'H2', children: [] }) : [] }), cleanup: () => {},
    }),
    getOutline: async () => (bookmarks === 0 ? null : listOf(bookmarks, { title: 'x', dest: null, items: [] })),
    getDestinations: async () => ({}),
    destroy: async () => {},
  });
  const open = async (held) => (held === null ? new Promise(() => {}) : documentOf(held));
  return { OPS: {}, getDocument: ({ data: [number] }) => ({ promise: open(holds(number)) }) };
}

/**
 * A run of two docs and a post through both stand-ins, one print each, on a disk with room: its lines, the number of
 * its PDFs, and what its tabs were asked for.
 */
async function runOfThree(t, { dialogPrint = true, offline = false, holds = () => ({ sheets: 2, bookmarks: 3, headings: 3 }) }) {
  t.mock.method(fs, 'statfsSync', () => ({ bavail: MIN_FREE_GIB + 1, bsize: BYTES_PER_GIB }));
  const state = { theme: 'dark', root: 'a', articleHash: 1, articleLength: 1 };
  const answers = {
    pageState: state, articleText: [], editionOptions: { options: {} }, enterEdition: { entered: true, options: { density: 'regular' } },
    countEdition: { sheets: 2, exact: true, rounds: 1, converged: true, ms: 5 }, contentsEntries: [], printMeasures: { wide: [], shrink: 1 },
    engineFacts: { report: null, reportError: null, facts: null },
  };
  const handleOf = (page) => ({ version: 'x', hasKind: true, kind: page.startsWith('/docs/') ? 'doc' : 'post', ready: true, report: true });
  const { asked, settings, browser } = chromeStandIn({ answer: (name, page) => (name === 'handleFacts' ? handleOf(page) : answers[name]) });
  const pages = [{ page: '/docs/a', kind: 'doc' }, { page: '/docs/b', kind: 'doc' }, { page: '/blog/c', kind: 'post' }];
  const variants = [{ label: 'screen', preset: 'screen', options: {} }];
  const plan = { tones: ['light'], papers: ['letter'], variants, pin: 'on', jobs: 1, offline, studioPath: false, dialogPrint };
  const lines = await runPrints({
    browser, origin: 'http://127.0.0.1:1', pages, plan, pdfjs: pdfjsStandIn(holds), out: folderFor(t), emit: () => {}, beat: () => {}, stopped: () => false,
  });
  return { lines, pdfs: settings.length, asked };
}

test('--help runs with an empty environment and lists every option and every check', () => {
  const run = spawnSync(process.execPath, [SCRIPT, '--help'], { env: {}, encoding: 'utf8' });
  assert.equal(run.status, EXIT.OK, run.stderr);
  for (const flag of FLAGS) assert.ok(run.stdout.includes(flag), `--help leaves out ${flag}`);
  assert.ok(run.stdout.includes(`Checks: ${CHECKS.join(', ')}.`), '--help lists the checks --allow takes');
});

test('an unknown option is a usage error that prints the usage', () => {
  const run = spawnSync(process.execPath, [SCRIPT, '--colour', 'red'], { env: {}, encoding: 'utf8' });
  assert.equal(run.status, EXIT.USAGE);
  assert.match(run.stderr, /Unknown option --colour/);
  assert.ok(run.stderr.includes(USAGE.split('\n')[0]));
});

test('parseProofArgs reads values and switches, and an empty value', () => {
  assert.deepEqual(parseProofArgs(['--tones', 'dark', '--offline', '--presets', '']), { tones: 'dark', offline: true, presets: '' });
  assert.match(usageErrorOf(() => parseProofArgs(['--jobs'])), /--jobs needs a value/);
  assert.match(usageErrorOf(() => parseProofArgs(['--out', '--offline'])), /--out needs a value/);
});

test('resolveProof: the defaults', (t) => {
  const root = folderFor(t);
  const plan = resolveProof(root, {});
  assert.deepEqual(plan.source, { folder: path.join(root, 'build') });
  assert.equal(plan.pages, null);
  assert.deepEqual(plan.tones, ['light', 'dark']);
  assert.deepEqual(plan.papers, ['letter', 'a4']);
  assert.deepEqual(plan.variants, [{ label: 'screen', preset: 'screen', options: {} }, { label: 'complete', preset: 'complete', options: {} }]);
  assert.equal(plan.pin, 'on');
  assert.deepEqual(plan.allow, { count: 0, contents: 0, shrunk: 0, wide: 0, restore: 0, studio: 0, dialog: 0 });
  assert.equal(plan.jobs, 1);
  assert.equal(plan.offline, false);
  assert.equal(plan.studioPath, true);
  assert.equal(plan.dialogPrint, true);
  assert.equal(plan.pdfjsFrom, root);
  assert.ok(plan.out.startsWith(os.tmpdir()), plan.out);
});

test('resolveProof: every option read', (t) => {
  const root = folderFor(t);
  const plan = resolveProof(root, parseProofArgs([
    '--build', 'out/site', '--url', 'http://127.0.0.1:4100', '--pages', '/docs/a,/docs/b', '--only', '/docs/*', '--limit', '1',
    '--tones', 'dark', '--papers', 'a4', '--presets', 'complete', '--options', '{"ink":"gray"}', '--pin', 'off',
    '--allow', 'count=2,wide=1,studio=1,dialog=1', '--out', 'proof', '--jobs', '3', '--offline', '--lock-wait', '5', '--no-studio-path',
    '--no-dialog-print',
  ]));
  assert.deepEqual(plan.source, { url: 'http://127.0.0.1:4100', folder: path.join(root, 'out/site') });
  assert.deepEqual(plan.pages, ['/docs/a', '/docs/b']);
  assert.equal(plan.only('/docs/a'), true);
  assert.equal(plan.limit, 1);
  assert.deepEqual([plan.tones, plan.papers, plan.pin], [['dark'], ['a4'], 'off']);
  assert.deepEqual(plan.variants.map((variant) => variant.label), ['complete', 'options-1']);
  assert.deepEqual(plan.allow, { count: 2, contents: 0, shrunk: 0, wide: 1, restore: 0, studio: 1, dialog: 1 });
  assert.deepEqual([plan.out, plan.jobs, plan.offline, plan.lockWait], [path.join(root, 'proof'), 3, true, 5]);
  assert.deepEqual([plan.studioPath, plan.dialogPrint], [false, false]);
});

test('resolveProof leaves the dialog check out with --inject, whose pages have no options step', (t) => {
  const root = folderFor(t);
  fs.writeFileSync(path.join(root, 'serve.mjs'), '');
  const plan = resolveProof(root, parseProofArgs(['--inject', 'serve.mjs']));
  assert.deepEqual([plan.dialogPrint, plan.studioPath], [false, true]);
});

test('resolveProof refuses what cannot run, naming the option', (t) => {
  const root = folderFor(t);
  const refusals = [
    [['--url', 'http://127.0.0.1:1', '--inject', 'x.mjs'], /--url or --inject, not both/],
    [['--url', 'http://127.0.0.1:1/docs'], /--url wants an origin/],
    [['--url', 'http://127.0.0.1:1', '--ports', '9000-9001'], /with --url nothing is served/],
    [['--inject', 'missing.mjs'], /--inject names .*missing\.mjs/],
    [['--tones', 'sepia'], /--tones takes light, dark/],
    [['--papers', 'legal'], /--papers takes letter, a4/],
    [['--pin', 'on,off'], /--pin takes on or off/],
    [['--jobs', '9'], /--jobs wants a whole number from 1 to 8/],
    [['--limit', '0'], /--limit wants a whole number from 1/],
    [['--allow', 'speed=1'], /--allow takes <check>=<prints>/],
    [['--options', '{"tone":"dark"}'], /sets tone, which is an axis of the run: use --tones/],
    [['--options', '[1]'], /--options wants an object or a list of objects/],
    [['--options', '{nope'], /--options is not JSON/],
    [['--presets', ''], /there is nothing to print/],
    [['--presets', 'a b'], /--presets takes names/],
    [['--pages', 'docs/a'], /starts with \//],
    [['--pdfjs-from', 'nowhere'], /--pdfjs-from names .*nowhere/],
  ];
  for (const [argv, message] of refusals) assert.match(usageErrorOf(() => resolveProof(root, parseProofArgs(argv))), message, argv.join(' '));
});

test('variantsOf: the presets first, then one print per object of --options', () => {
  assert.deepEqual(variantsOf('screen', '[{"ink":"gray"},{"details":"asis"}]'), [
    { label: 'screen', preset: 'screen', options: {} },
    { label: 'options-1', preset: null, options: { ink: 'gray' } },
    { label: 'options-2', preset: null, options: { details: 'asis' } },
  ]);
  assert.deepEqual(variantsOf('', '{"ink":"gray"}').map((variant) => variant.label), ['options-1']);
});

test('onlyTest matches whole paths, with * for any run of characters', () => {
  const only = onlyTest('/docs/*, /blog/2026/*/intro');
  assert.equal(only('/docs/a/b'), true);
  assert.equal(only('/blog/2026/12/intro'), true);
  assert.equal(only('/blog/2026/12/intro-two'), false);
  assert.equal(only('/about'), false);
  assert.equal(onlyTest('/a.b')('/axb'), false);
  assert.equal(onlyTest(undefined), null);
});

test('namedPages reads --pages and --pages-file, once each, comments and blank lines left out', (t) => {
  const root = folderFor(t);
  fs.writeFileSync(path.join(root, 'pages.txt'), '# fixtures\n/docs/b\n\n/docs/a\n/docs/c\n');
  assert.deepEqual(namedPages(root, { pages: '/docs/a', pagesFile: 'pages.txt' }), ['/docs/a', '/docs/b', '/docs/c']);
  assert.equal(namedPages(root, {}), null);
  assert.match(usageErrorOf(() => namedPages(root, { pagesFile: 'none.txt' })), /--pages-file names/);
});

test('kindOfHtml reads the kind of page from the class on <html>', () => {
  assert.equal(kindOfHtml('<html lang="en" class="docs-wrapper docs-doc-page plugin-docs">'), 'doc');
  assert.equal(kindOfHtml('<html class="blog-wrapper blog-post-page">'), 'post');
  assert.equal(kindOfHtml('<html class="mdx-page plugin-pages">'), 'page');
  assert.equal(kindOfHtml('<html class="blog-wrapper blog-list-page">'), null);
  assert.equal(kindOfHtml('<p>no html tag</p>'), null);
});

test('buildPages lists the printable pages of a build, sorted, and counts the rest', (t) => {
  const folder = buildWith(folderFor(t), {
    '/': 'plugin-pages', '/docs/b': 'docs-doc-page', '/docs/a': 'docs-doc-page', '/docs/assets': 'docs-doc-page',
    '/blog': 'blog-list-page', '/blog/2026/post': 'blog-post-page', '/about': 'mdx-page', '/assets/js': 'docs-doc-page',
  });
  const { printable, other } = buildPages(folder);
  assert.deepEqual(printable, [
    { page: '/about', kind: 'page' }, { page: '/blog/2026/post', kind: 'post' }, { page: '/docs/a', kind: 'doc' },
    { page: '/docs/assets', kind: 'doc' }, { page: '/docs/b', kind: 'doc' },
  ]);
  assert.equal(other, 2);
  assert.deepEqual(pickPages(printable, { only: onlyTest('/docs/*'), limit: 2 }).map(({ page }) => page), ['/docs/a', '/docs/assets']);
});

test('pagesOf: named pages, or the build\'s, and a refusal for a folder with no build', (t) => {
  const folder = buildWith(folderFor(t), { '/': 'plugin-pages', '/docs/a': 'docs-doc-page' });
  const plan = { source: { folder }, pages: null, only: null, limit: null };
  assert.deepEqual(pagesOf(plan), { pages: [{ page: '/docs/a', kind: 'doc' }], other: 1 });
  assert.deepEqual(pagesOf({ ...plan, pages: ['/x'] }).pages, [{ page: '/x', kind: null }]);
  const empty = folderFor(t);
  assert.throws(() => pagesOf({ ...plan, source: { folder: empty } }), (error) => error.code === EXIT.USAGE);
  assert.deepEqual(pagesOf({ ...plan, source: { folder: empty, url: 'http://127.0.0.1:1' }, pages: ['/x'] }).pages, [{ page: '/x', kind: null }]);
});

test('printsOf orders a page\'s prints by tone, paper, then preset; pdfName names each', () => {
  const plan = { tones: ['light', 'dark'], papers: ['letter', 'a4'], variants: [{ label: 'screen' }, { label: 'complete' }], pin: 'on' };
  const prints = printsOf({ page: '/docs/a', kind: 'doc' }, plan);
  assert.deepEqual(prints.map((job) => `${job.tone} ${job.paper} ${job.variant.label}`), [
    'light letter screen', 'light letter complete', 'light a4 screen', 'light a4 complete',
    'dark letter screen', 'dark letter complete', 'dark a4 screen', 'dark a4 complete',
  ]);
  assert.equal(pdfName(7, prints[5]), '0007-docs_a-dark-letter-complete.pdf');
  assert.equal(pdfName(1, { ...prints[0], page: '/' }), '0001-home-light-letter-screen.pdf');
});

test('progressLine says how each print went', () => {
  const base = { page: '/docs/a', tone: 'light', paper: 'letter', variant: 'complete' };
  assert.equal(progressLine({ ...base, status: 'failed', error: { step: 'pdf', message: 'late' } }, 1, 2), '1/2 /docs/a light letter complete: FAILED at pdf: late');
  assert.equal(progressLine({ ...base, status: 'not-printable' }, 2, 2), '2/2 /docs/a light letter complete: not-printable');
  const printed = {
    ...base, status: 'printed', sheets: 3, counted: 3, contents: { judged: true, right: 2, checked: 2 }, text: { share: 1, shownShare: 1 },
    ms: { total: 900 }, missed: ['wide'],
  };
  assert.equal(progressLine(printed, 1, 1), '1/1 /docs/a light letter complete: 3 sheets, counted 3, contents 2/2, text 1, 900 ms MISSED wide');
  const screen = { ...printed, variant: 'screen', text: { share: 0.5, shownShare: 1 }, missed: [] };
  assert.equal(progressLine(screen, 1, 1), '1/1 /docs/a light letter screen: 3 sheets, counted 3, contents 2/2, text 0.5 (shown 1), 900 ms');
  const unread = { ...printed, contents: { judged: false }, text: null, missed: [] };
  assert.equal(progressLine(unread, 1, 1), '1/1 /docs/a light letter complete: 3 sheets, counted 3, contents not judged, text not read, 900 ms');
});

test('pdfSettings: the paper and margins of the print dialog; with the pin on, the page\'s CSS size wins', () => {
  const settings = pdfSettings({ paper: 'a4', pin: 'on', file: '/tmp/x.pdf' });
  assert.deepEqual([settings.width, settings.height, settings.margin.top, settings.preferCSSPageSize], ['8.27in', '11.69in', '0.4in', true]);
  assert.deepEqual([settings.printBackground, settings.displayHeaderFooter, settings.outline, settings.tagged], [false, true, true, true]);
  assert.equal(pdfSettings({ paper: 'letter', pin: 'off', file: '/tmp/x.pdf' }).preferCSSPageSize, false);
  const regular = sheetMargins({ density: 'regular' });
  assert.deepEqual([textWidthPx('letter', regular), textWidthPx('a4', regular)], [662, 640]);
  const compact = sheetMargins({ density: 'compact' });
  assert.deepEqual([textWidthPx('letter', compact), textWidthPx('a4', compact)], [662, 640], 'compact keeps the sides');
});

test('harnessArgs passes --offline on only when asked', () => {
  const args = { script: '/tools/serve.mjs', folder: '/b', root: '/s', port: 9130 };
  assert.deepEqual(harnessArgs({ ...args, offline: false }), ['/tools/serve.mjs', '--build', '/b', '--site', '/s', '--port', '9130']);
  assert.equal(harnessArgs({ ...args, offline: true }).at(-1), '--offline');
});

test('withLimit passes a result through, and names the step that ran over', async () => {
  assert.equal(await withLimit(Promise.resolve(4), 1000, 'count'), 4);
  await assert.rejects(withLimit(new Promise(() => {}), 10, 'pdf'), (error) => error instanceof StepError && error.step === 'pdf');
});

test('checkDisk refuses under the floor and says how much is free', () => {
  assert.equal(checkDisk('/x', () => MIN_FREE_GIB + 1), MIN_FREE_GIB + 1);
  assert.throws(() => checkDisk('/x', () => MIN_FREE_GIB - 0.5), (error) => error.code === EXIT.REFUSED && /GiB free, under the floor/.test(error.message));
});

test('makeStops runs every stop once, newest first, a failing one too', async () => {
  const stops = makeStops();
  const ran = [];
  stops.add(async () => ran.push('server'));
  stops.add(async () => {
    ran.push('browser');
    throw new Error('already gone');
  });
  stops.add(async () => ran.push('lock'));
  const quiet = console.error;
  console.error = () => {};
  try {
    await Promise.all([stops.run(), stops.run()]);
  } finally {
    console.error = quiet;
  }
  assert.deepEqual(ran, ['lock', 'browser', 'server']);
});

test('makeWatch calls out a stall with the last step that finished, and a beat puts it off', async () => {
  let stalled = null;
  // Wide margins on purpose: on a busy machine a 40 ms timer can fire 30 ms late, and with a 60 ms stall
  // limit that made this test fail once in a full run of the suite (2026-12-15).
  const watch = makeWatch({ stallMs: 600, checkMs: 20, onStall: (doing) => { stalled = doing; } });
  watch.beat('/docs/a pdf');
  await new Promise((resolve) => { setTimeout(resolve, 100); });
  watch.beat('/docs/a read');
  await new Promise((resolve) => { setTimeout(resolve, 150); });
  assert.equal(stalled, null);
  await new Promise((resolve) => { setTimeout(resolve, 900); });
  assert.equal(stalled, '/docs/a read');
  watch.stop();
});

test('a print\'s line carries the options step\'s way in, and the summary counts and lists it', () => {
  const report = (sheet) => `# print-edition-report 1\nblock\t${JSON.stringify({ i: 0, name: 'table[1]', sheet, spans: 1, h: 600 })}\nend\t{"lines":2}\n`;
  const state = { theme: 'dark', root: 'a', articleHash: 1, articleLength: 1 };
  const raw = {
    handle: { version: 'x', ready: true, report: true, kind: 'doc' }, count: { sheets: 2, exact: true, rounds: 1, converged: true, ms: 5 },
    measures: { shrink: 1, wide: [] }, nodes: [], entries: [], before: state, after: state, roundBefore: state, roundAfter: state,
    engine: { report: report(2), reportError: null, facts: null, reportAfter: null }, refused: {}, bytes: new Uint8Array(4), docs: 'first',
    studio: { count: { sheets: 3, exact: true }, report: report(3) },
  };
  const job = { page: '/docs/a', kind: 'doc', tone: 'light', paper: 'letter', variant: { label: 'complete', preset: 'complete', options: {} }, pin: 'on' };
  const read = { sheets: 2, sheetOf: null, outline: null, pages: null };
  const line = printedLine({ job, raw, read, file: '/out/pdf/0001.pdf', out: '/out', ms: { total: 10 } });
  assert.deepEqual(line.studio, {
    same: false, sheets: { direct: 2, studio: 3 }, blocks: 1,
    first: { i: 0, name: 'table[1]', direct: { sheet: 2, h: 600, spans: 1 }, studio: { sheet: 3, h: 600, spans: 1 } },
  });
  assert.deepEqual(line.missed, ['studio']);
  const off = printedLine({ job, raw: { ...raw, studio: null }, read, file: '/out/pdf/0001.pdf', out: '/out', ms: { total: 10 } });
  assert.equal(off.studio, null);
  const summary = summarize([line, off], { count: 0, contents: 0, shrunk: 0, wide: 0, restore: 0, studio: 0 }, 20);
  assert.deepEqual(summary.studio, { checked: 1, same: 0, differ: [{ print: '/docs/a light letter complete', sheets: line.studio.sheets, first: line.studio.first }] });
  assert.deepEqual(summary.thresholds.studio, { missed: 1, allowed: 0, held: false });
  assert.equal(summary.pass, false);
});

test('dialogDue: the first print of each kind of page whose PDF has a heading in its outline, and no later one', () => {
  const due = dialogDue(true);
  const ask = (kind, headings) => due({ raw: { handle: { kind, ready: true } }, read: { outline: Array.from({ length: headings }, () => ({ title: 'x' })) } });
  assert.equal(ask('doc', 0), false, 'a page without a heading has no bookmark to lose');
  assert.equal(ask('doc', 3), true);
  assert.equal(ask('doc', 5), false);
  assert.deepEqual([ask('post', 1), ask('post', 1), ask('page', 2), ask('page', 2)], [true, false, true, false]);
});

test('dialogDue goes by the handle alone: the kind it gives counts, and one without a kind or without ready() is left out', () => {
  const due = dialogDue(true);
  const ask = (handle) => due({ raw: { handle }, read: { outline: [{ title: 'x' }] } });
  assert.deepEqual([ask({ kind: null, ready: true }), ask({ kind: 'doc', ready: false }), ask({ kind: 'doc', ready: true })], [false, false, true]);
});

test('dialogDue: no print when the run leaves the check out, and none whose PDF was read without pdfjs-dist', () => {
  const page = { raw: { handle: { kind: 'doc', ready: true } } };
  assert.equal(dialogDue(false)({ ...page, read: { outline: [{ title: 'x' }] } }), false);
  assert.equal(dialogDue(true)({ ...page, read: { outline: null } }), false);
});

test('the dialog check takes window.print away before the page loads, has the edition on once, prints, opens the options step and prints again once that is at rest', async () => {
  const { asked, settings, browser } = chromeStandIn();
  const job = { page: '/docs/a', kind: 'doc', paper: 'a4', pin: 'on' };
  const pdfs = await printWithDialog({ browser, origin: 'http://127.0.0.1:1', job, offline: true, beat: () => {} });
  assert.deepEqual(asked, [
    'window 1280 by 900', 'requests refused', 'before any script: neverPrint', 'before any script: storeTheme', 'load http://127.0.0.1:1/docs/a',
    'wait for hydrated', 'run settlePage', 'run () => window.__pe.ready()', 'run enterEdition', 'run settlePage', 'run exitEdition',
    'wait for .pe-print-btn in sight', 'PDF', 'wait for .pe-print-btn in sight', 'click .pe-print-btn', 'wait for optionsAtRest', 'PDF', 'closed',
  ]);
  assert.deepEqual([pdfs.bare, pdfs.dialog], [Uint8Array.of(1), Uint8Array.of(2)]);
  assert.deepEqual(settings, [1, 2].map(() => pdfSettings({ paper: 'a4', pin: 'on' })), 'both as the proof prints, and to no file');
});

test('the dialog check reads both of its PDFs, the one with no dialog open and the one from the options step, each as its own', async () => {
  const bare = { sheets: 3, bookmarks: 5, headings: 4 };
  const dialog = { sheets: 2, bookmarks: 1, headings: 0 };
  const job = { page: '/docs/a', kind: 'doc', paper: 'letter', pin: 'on' };
  const pdfjs = pdfjsStandIn((number) => (number === 1 ? bare : dialog));
  assert.deepEqual(await dialogReading({ browser: chromeStandIn().browser, origin: 'http://127.0.0.1:1', job, pdfjs, offline: false, beat: () => {} }), { bare, dialog });
});

test('nothing the dialog check waits for can hold up the run: whatever never answers ends the check at its time limit, by name', HANG_LIMIT, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const job = { page: '/docs/a', kind: 'doc', paper: 'letter', pin: 'on' };
  /** What the check gives when the tab never answers what it is asked for at this place in the order, `seconds` later. */
  const heldAt = async (place, seconds) => {
    const { browser } = chromeStandIn({ hangsAt: place });
    const reading = dialogReading({ browser, origin: 'http://127.0.0.1:1', job, pdfjs: pdfjsStandIn(() => null), offline: false, beat: () => {} });
    // The stand-ins answer at once: some turns of the loop later the check stands where nothing answers.
    for (let turns = 0; turns < 50; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
    t.mock.timers.tick(seconds * 1000);
    return reading;
  };
  // One for each thing the tab is asked for, in order: its step's own limit, or the print's, which is round everything.
  const limits = [
    ['print', 420], ['print', 420], ['print', 420], ['load', 60], ['handle', 60], ['settle', 30], ['ready', 60], ['faces', 90], ['faces', 90], ['faces', 90],
    ['icon', 60], ['pdf', 240], ['exit', 30], ['options step', 120], ['options step', 120], ['pdf from the options step', 240], ['print', 420],
  ];
  for (const [place, [step, seconds]] of limits.entries()) {
    assert.deepEqual(await heldAt(place, seconds), { error: `${step} ran over its limit of ${seconds} s` }, `place ${place}`);
  }
  assert.deepEqual(await heldAt(limits.length, 120), { error: 'read ran over its limit of 120 s' }, 'a PDF that pdf.js never opens');
});

test('a step of the dialog check that fails is that check\'s error and names the step, and its tab is closed', async () => {
  const job = { page: '/docs/a', kind: 'doc', paper: 'letter', pin: 'on' };
  const reading = (browser) => dialogReading({ browser, origin: 'http://127.0.0.1:1', job, pdfjs: null, offline: false, beat: () => {} });
  const { asked, browser } = chromeStandIn({ failing: 'wait for optionsAtRest' });
  assert.deepEqual(await reading(browser), { error: 'options step: it did not work' });
  assert.equal(asked.at(-1), 'closed');
  assert.equal(asked.includes('requests refused'), false, 'without --offline no request is refused');
  assert.deepEqual(await reading({ createBrowserContext: async () => { throw new Error('Chrome went away'); } }), { error: 'print: Chrome went away' });
  const late = { createBrowserContext: async () => { throw new StepError('icon', 'icon ran over its limit of 60 s'); } };
  assert.deepEqual(await reading(late), { error: 'icon ran over its limit of 60 s' }, 'a step over its limit is named once');
});

test('the marks the dialog check waits for are the ones the print icon and the options step carry', () => {
  const source = (file) => fs.readFileSync(new URL(`../../components/PrintEdition/${file}`, import.meta.url), 'utf8');
  assert.ok(source('PrintButton.jsx').includes('className="pe-print-btn"'), 'the icon');
  const condition = optionsAtRest.toString();
  for (const [mark, file, written] of [
    ['dialog.pe-studio[open]', 'Studio/Studio.jsx', 'className="pe-studio"'], ['[data-busy]', 'Studio/Studio.jsx', 'data-busy={busy'],
    ['.pe-s-est', 'Studio/Panel.jsx', 'className="pe-s-est"'], ['[data-pending]', 'Studio/Panel.jsx', 'data-pending={pending'],
  ]) {
    assert.ok(condition.includes(mark), `optionsAtRest reads ${mark}`);
    assert.ok(source(file).includes(written), `${file} writes ${written}`);
  }
});

test('optionsAtRest, as it runs in the page: the options step is at rest once every mark is there, and not while one is missing', (t) => {
  const before = globalThis.document;
  t.after(() => { if (before === undefined) delete globalThis.document; else globalThis.document = before; });
  const atRest = ({ edition = true, dialog = { open: '' }, count = {} } = {}) => {
    const { document } = fakeWindow();
    if (edition) document.documentElement.setAttribute('data-pe', '');
    const line = count === null ? null : h(document, 'div', { class: 'pe-s-est', ...count });
    document.body.appendChild(h(document, 'dialog', { class: 'pe-studio', ...dialog }, h(document, 'div', {}, line)));
    globalThis.document = document;
    return optionsAtRest();
  };
  assert.equal(atRest(), true);
  assert.equal(atRest({ edition: false }), false, 'the edition is not on yet');
  assert.equal(atRest({ dialog: {} }), false, 'the dialog is not open');
  assert.equal(atRest({ dialog: { open: '', 'data-busy': '' } }), false, 'its first preview is on its way');
  assert.equal(atRest({ count: null }), false, 'its choices are not there yet');
  assert.equal(atRest({ count: { 'data-pending': '' } }), false, 'a count is due');
});

test('neverPrint, as it runs in the page, leaves a print that does nothing', (t) => {
  const before = globalThis.window;
  t.after(() => { if (before === undefined) delete globalThis.window; else globalThis.window = before; });
  let printed = 0;
  globalThis.window = { print: () => { printed += 1; } };
  neverPrint();
  window.print();
  assert.equal(printed, 0);
});

test('a print\'s line carries the PDF from the open options step against the one without it, and the summary counts and lists it', () => {
  const whole = { sheets: 2, bookmarks: 6, headings: 6 };
  const lines = [
    dialogLine({ bare: whole, dialog: whole }), dialogLine({ bare: whole, dialog: { sheets: 2, bookmarks: 0, headings: 0 } }, '/blog/b'), dialogLine(null, '/docs/c'),
  ];
  const apart = { sheets: { bare: 2, dialog: 2 }, bookmarks: { bare: 6, dialog: 0 }, headings: { bare: 6, dialog: 0 } };
  assert.deepEqual(lines.map((line) => line.dialog?.same ?? null), [true, false, null]);
  assert.deepEqual(lines[1].dialog, { same: false, ...apart });
  assert.deepEqual(lines.map((line) => line.missed), [[], ['dialog'], []]);
  const allow = resolveProof(os.tmpdir(), {}).allow;
  const summary = summarize(lines, allow, 20);
  assert.deepEqual(summary.dialog, { checked: 2, same: 1, differ: [{ print: '/blog/b light letter complete', ...apart }] });
  assert.equal(summary.pass, false);
  assert.equal(summarize(lines, resolveProof(os.tmpdir(), { allow: 'dialog=1' }).allow, 20).pass, true);
});

test('runPrints makes the dialog check for the first page of each kind, and that print\'s line carries what it read', async (t) => {
  // The PDFs in the order made: the first doc's own and the check's two, the second doc's, the post's and the check's two.
  const holds = (number) => (number === 7 ? { sheets: 2, bookmarks: 0, headings: 0 } : { sheets: 2, bookmarks: 3, headings: 3 });
  const { lines, pdfs } = await runOfThree(t, { holds });
  assert.equal(pdfs, 7);
  assert.deepEqual(lines.map((line) => [line.page, line.dialog?.same ?? null, line.missed]), [['/docs/a', true, []], ['/docs/b', null, []], ['/blog/c', false, ['dialog']]]);
  assert.deepEqual(lines.map((line) => Number.isInteger(line.ms.dialog)), [true, false, true], 'and its time');
});

test('runPrints with the dialog check left out prints every page once', async (t) => {
  const { lines, pdfs } = await runOfThree(t, { dialogPrint: false });
  assert.equal(pdfs, 3);
  assert.deepEqual(lines.map((line) => line.dialog), [null, null, null]);
});

test('with --offline every tab of a run refuses what leaves the machine before it loads its page, the dialog check\'s tabs too', async (t) => {
  const { asked } = await runOfThree(t, { offline: true });
  const steps = asked.filter((step) => step === 'requests refused' || step.startsWith('load '));
  assert.deepEqual(steps, ['/docs/a', '/docs/a', '/docs/b', '/blog/c', '/blog/c'].flatMap((page) => ['requests refused', `load http://127.0.0.1:1${page}`]));
});

test('the summary says on how many pages the PDF from the options step was the same, what was apart, and why none was checked', () => {
  const whole = { sheets: 2, bookmarks: 6, headings: 6 };
  const wordsOf = (dialogs, run = { dialogPrint: true, inject: false }) => {
    const lines = dialogs.map((dialog, index) => dialogLine(dialog, `/docs/${index + 1}`));
    return summaryWords({ ...summarize(lines, {}, 1000), run }).filter((words) => words.startsWith('printed from the options step: '));
  };
  assert.deepEqual(wordsOf([{ bare: whole, dialog: whole }, { bare: whole, dialog: whole }, null]), [
    'printed from the options step: the same bookmarks and headings on 2 of 2',
  ]);
  assert.deepEqual(wordsOf([{ bare: whole, dialog: whole }, { bare: whole, dialog: { sheets: 2, bookmarks: 0, headings: 0 } }, { error: 'icon: it never showed' }]), [
    'printed from the options step: the same bookmarks and headings on 1 of 3, apart on /docs/2 light letter complete (bookmarks 0 against 6, headings 0 against 6); ' +
      '/docs/3 light letter complete (icon: it never showed)',
  ]);
  assert.deepEqual(wordsOf([null, null]), ['printed from the options step: not checked (no PDF of this run has a bookmark to go by)']);
  assert.deepEqual(wordsOf([null], { dialogPrint: false, inject: false }), ['printed from the options step: not checked (--no-dialog-print)']);
  assert.deepEqual(wordsOf([null], { dialogPrint: false, inject: true }), ['printed from the options step: not checked (an --inject harness has none)']);
});

test('a print\'s text check and scans read the text area of the sheets its options made', () => {
  // As a page of many chapters printed on Letter in density compact (2026-12-21): sheet 1 opens with a line above the
  // regular text area's top and ends with the heading "43 Chapter 42" at 62.3 pt, under the regular foot (64.8 pt)
  // and inside the compact one (54 pt); sheet 2 opens with the next heading and ends with a line at 60.8 pt.
  const state = { theme: 'dark', root: 'a', articleHash: 1, articleLength: 1 };
  const piece = (str, y) => ({ str, x: 57.6, y, width: 200, height: 10 });
  const sheet = (items) => ({ width: 612, height: 792, items, boxes: [], grey: 255, textScale: 0.75 });
  const pages = [
    sheet([piece('SITE', 753.8), piece('Opening words of the sheet', 730), piece('42 Chapter 41', 102.8), piece('43 Chapter 42', 62.3), piece('1 / 2', 38.3)]),
    sheet([piece('44 Chapter 43', 711), piece('More text', 600), piece('Interview Resources by Company', 60.8), piece('2 / 2', 38.3)]),
  ];
  const outline = [{ depth: 1, title: '42 Chapter 41', sheet: 1 }, { depth: 1, title: '43 Chapter 42', sheet: 1 }, { depth: 1, title: '44 Chapter 43', sheet: 2 }];
  const nodes = ['Opening words of the sheet', 'More text', 'Interview Resources by Company'].map((text) => ({ text, shown: true }));
  const raw = {
    handle: { version: 'x', ready: true, report: true, kind: 'doc' }, count: { sheets: 2, exact: true, rounds: 1, converged: true, ms: 5 },
    measures: { shrink: 1, wide: [] }, nodes, entries: [], before: state, after: state, roundBefore: state, roundAfter: state,
    engine: { report: null, reportError: null, facts: null, reportAfter: null }, refused: {}, bytes: new Uint8Array(4), docs: 'first', studio: null,
  };
  const job = { page: '/docs/a', kind: 'doc', tone: 'light', paper: 'letter', variant: { label: 'options-1', preset: null, options: { density: 'compact' } }, pin: 'on' };
  const read = { sheets: 2, sheetOf: new Map(), outline, pages };
  const lineWith = (options) => printedLine({ job, raw: { ...raw, options }, read, file: '/out/pdf/0001.pdf', out: '/out', ms: { total: 10 } });
  const compact = lineWith({ density: 'compact', size: 'm', paper: 'letter' });
  assert.deepEqual([compact.text.share, compact.text.missing], [1, 0]);
  assert.deepEqual([compact.scans.stranded, compact.scans.headingRuns, compact.scans.blankSheets], [[], 1, []]);
  assert.deepEqual(compact.missed, []);
  const regular = lineWith({ density: 'regular', size: 'm', paper: 'letter' });
  assert.equal(regular.text.missing, 2, 'read with the regular margins, the first and the last line are not on paper');
  assert.deepEqual(regular.scans.stranded, [{ sheet: 1, depth: 1 }], 'and the heading above the last line is stranded');
});

test('settlePage, as it runs in the page: what the options ask for comes before the fonts, the pictures and the frames; a handle without faces() is waited for no less', async (t) => {
  const calls = [];
  const page = (pe) => ({
    window: { __pe: pe },
    document: { images: [{ complete: true }], fonts: { get ready() { calls.push('fonts'); return Promise.resolve(); } } },
    requestAnimationFrame: (run) => { calls.push('frame'); setImmediate(run); },
  });
  const before = ['window', 'document', 'requestAnimationFrame'].map((name) => [name, globalThis[name]]);
  t.after(() => { for (const [name, value] of before) { if (value === undefined) delete globalThis[name]; else globalThis[name] = value; } });
  let kept = null;
  Object.assign(globalThis, page({ faces: () => { calls.push('asked'); return new Promise((resolve) => { kept = resolve; }); } }));
  const settled = settlePage(10);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, ['asked'], 'nothing else until it is there');
  kept();
  await settled;
  assert.deepEqual(calls, ['asked', 'fonts', 'frame', 'frame']);
  for (const pe of [{}, undefined]) {
    calls.length = 0;
    Object.assign(globalThis, page(pe));
    await settlePage(10);
    assert.deepEqual(calls, ['fonts', 'frame', 'frame']);
  }
});
