/**
 * scripts/__tests__/print-pdfs.test.mjs: `shared:print-pdfs` up to the browser. Its help (run with an empty
 * environment), its options and refusals; what it takes from a site (the pdfs option, the print plugin's entry,
 * each built page's facts, the pages rules.js calls printable); the folder and its manifest (where a PDF goes, its
 * address, what a second run keeps, what it deletes, what it refuses to touch); the two checks a PDF passes (the
 * local address, the word list through check-public's code); how links to this machine are pointed at the site;
 * and the summary. readPdf's words choice is tested on a PDF written here, with the site's pdfjs-dist; on a site
 * without it that test is skipped, with the reason. Nothing here starts a browser or a server: the browser half is
 * proved on real builds, and the report says how.
 *
 * Every word list here is made up and written to a temp folder; none of its words is real.
 *
 * HOW TO CHANGE IT
 *   A new option: a line in the options tests, and one in the refusals when it can be refused. A new field of the
 *   manifest: the manifest tests. A build for the page tests is written by buildWith().
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { EXIT, ScriptError } from '../lib/exitCodes.mjs';
import { publicLinks, urlPathOf } from '../lib/print/pdfsBrowser.mjs';
import { loadWords, localTraces, pdfText, shown, shownMessage, wordHits } from '../lib/print/pdfsCheck.mjs';
import {
  MANIFEST_FILE, addressOf, filesUnder, manifestText, pageEntry, pdfPathOf, readManifest, removeEmptyFolders, samePrint,
  sha256Of, stillGood, strangersIn, writeManifest, writePdf,
} from '../lib/print/pdfsManifest.mjs';
import { FLAGS, RUN_LIMIT_MINUTES, USAGE, parsePdfsArgs, resolvePdfs } from '../lib/print/pdfsOptions.mjs';
import { checkPdf, jobOf, progressLine, textOnPaper } from '../lib/print/pdfsRun.mjs';
import { PDFS_DEFAULTS, pageFacts, pdfsSettings, printPluginOptions, printablePages, siteFacts } from '../lib/print/pdfsSite.mjs';
import { loadPdfjs, readPdf } from '../lib/print/proofPdf.mjs';
import { runPdfs, summaryOf } from '../print-pdfs.mjs';

const SCRIPT = fileURLToPath(new URL('../print-pdfs.mjs', import.meta.url));
const SHARED_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PDFJS = loadPdfjs(path.dirname(fileURLToPath(import.meta.url)));

/** Made-up words: a single one, one with parts, and one allowed in a tracked path. */
const WORD = 'zorblatt';
const PARTS_WORD = 'glimmer-snoot';
const ALLOWED_WORD = 'quibbleton';
const WORD_LIST = ['# made up for this test', WORD, PARTS_WORD, `${ALLOWED_WORD}\tdocs/a.md`, ''].join('\n');

/** A folder for one test, removed when it ends. */
function folderFor(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-print-pdfs-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}

/** The usage error a function throws, or a failure when it throws none. */
function errorOf(work, code = EXIT.USAGE) {
  try {
    work();
  } catch (error) {
    assert.ok(error instanceof ScriptError, `not a ScriptError: ${error.message}`);
    assert.equal(error.code, code, error.message);
    return error.message;
  }
  return assert.fail('no error');
}

/** A built page: <html> with these classes, a canonical link when given, and a body. */
function pageHtml(classes, { canonical = null, body = '' } = {}) {
  const link = canonical === null ? '' : `<link data-rh="true" rel="canonical" href="${canonical}">`;
  return `<!doctype html><html lang="en" dir="ltr" class="${classes}"><head><title>T</title>${link}</head><body>${body}</body></html>`;
}

/** A build folder: { '/docs/a': html, ... }, each page's index.html. */
function buildWith(folder, pages) {
  for (const [page, html] of Object.entries(pages)) {
    const dir = path.join(folder, ...page.split('/').filter(Boolean));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  }
  return folder;
}

/** A word list file of made-up words, and the words option that reads it. */
function wordsFor(t, text = WORD_LIST) {
  const file = path.join(folderFor(t), 'words.txt');
  fs.writeFileSync(file, text);
  return { wordFile: file, wordFileShown: 'words.txt', allowMissingWordFile: false };
}

/** A PDF as readPdf with words gives it. */
function readOf({ texts = ['Hello'], links = [], outline = [], title = 'A page' } = {}) {
  return {
    sheets: texts.length, title, outline: outline.map((item) => ({ depth: 0, title: item, sheet: 1 })),
    pages: texts.map((text, index) => ({ width: 612, height: 792, items: [], text, links: index === 0 ? links : [] })),
  };
}

test('--help runs with an empty environment and lists every option', () => {
  const run = spawnSync(process.execPath, [SCRIPT, '--help'], { env: {}, encoding: 'utf8' });
  assert.equal(run.status, EXIT.OK, run.stderr);
  for (const flag of FLAGS) assert.ok(run.stdout.includes(flag), `--help leaves out ${flag}`);
});

test('an unknown option, or one without its value, is a usage error that prints the usage', () => {
  const run = spawnSync(process.execPath, [SCRIPT, '--colour', 'red'], { env: {}, encoding: 'utf8' });
  assert.equal(run.status, EXIT.USAGE);
  assert.match(run.stderr, /Unknown option '--colour'/);
  assert.ok(run.stderr.includes(USAGE.split('\n')[0]));
  assert.match(errorOf(() => parsePdfsArgs(['--jobs'])), /--jobs/);
  assert.match(errorOf(() => parsePdfsArgs(['--build', '--offline'])), /--build/);
  assert.match(errorOf(() => parsePdfsArgs(['stray'])), /stray/);
});

test('parsePdfsArgs reads values and switches into names a plan reads', () => {
  assert.deepEqual(parsePdfsArgs(['--even-if-off', '--jobs', '2', '--word-file', 'w.txt', '--allow-missing-word-file']), {
    evenIfOff: true, jobs: '2', wordFile: 'w.txt', allowMissingWordFile: true,
  });
});

test('resolvePdfs: the defaults', (t) => {
  const root = folderFor(t);
  const plan = resolvePdfs(root, {});
  assert.equal(plan.build, path.join(root, 'build'));
  assert.deepEqual(plan.source, { folder: path.join(root, 'build') });
  assert.deepEqual([plan.only, plan.limit, plan.jobs, plan.offline, plan.evenIfOff], [null, null, 1, false, false]);
  assert.equal(plan.words.wordFile, path.join(os.homedir(), '.config/docusaurus-shared/private-words.txt'));
  assert.equal(plan.words.wordFileShown, '~/.config/docusaurus-shared/private-words.txt');
  assert.equal(plan.words.allowMissingWordFile, false);
  assert.equal(plan.runLimitMs, RUN_LIMIT_MINUTES * 60_000);
  assert.equal(plan.ports, undefined);
  assert.equal(plan.pdfjsFrom, root);
});

test('resolvePdfs: every option read', (t) => {
  const root = folderFor(t);
  const plan = resolvePdfs(root, parsePdfsArgs([
    '--build', 'out/site', '--url', 'http://127.0.0.1:4100', '--only', '/docs/*', '--limit', '3', '--jobs', '4', '--offline',
    '--even-if-off', '--word-file', 'w.txt', '--allow-missing-word-file', '--run-limit', '30', '--lock-wait', '5', '--pdfjs-from', 'elsewhere',
  ]));
  assert.deepEqual(plan.source, { url: 'http://127.0.0.1:4100', folder: path.join(root, 'out/site') });
  assert.equal(plan.only('/docs/a'), true);
  assert.equal(plan.only('/blog/a'), false);
  assert.deepEqual([plan.limit, plan.jobs, plan.offline, plan.evenIfOff, plan.runLimitMs, plan.lockWait], [3, 4, true, true, 1_800_000, 5]);
  assert.deepEqual(plan.words, { wordFile: path.join(root, 'w.txt'), wordFileShown: 'w.txt', allowMissingWordFile: true });
  assert.equal(plan.pdfjsFrom, path.join(root, 'elsewhere'));
  assert.deepEqual(resolvePdfs(root, parsePdfsArgs(['--ports', '9320-9321'])).ports, [9320, 9321]);
});

test('resolvePdfs refuses what cannot run, naming the option', (t) => {
  const root = folderFor(t);
  const refusals = [
    [['--url', 'http://127.0.0.1:1/docs'], /--url wants an origin/],
    [['--url', 'http://127.0.0.1:1', '--ports', '9320-9321'], /with --url nothing is served/],
    [['--jobs', '9'], /--jobs wants a whole number from 1 to 8/],
    [['--jobs', 'two'], /--jobs wants a whole number/],
    [['--limit', '0'], /--limit wants a whole number from 1/],
    [['--run-limit', '0'], /--run-limit wants a whole number from 1/],
    [['--only', ' , '], /--only names no pattern/],
    [['--ports', 'many'], /--ports wants <from>-<to>/],
  ];
  for (const [argv, message] of refusals) {
    const text = errorOf(() => resolvePdfs(root, parsePdfsArgs(argv)));
    assert.match(text, message, argv.join(' '));
    assert.ok(text.includes(USAGE.split('\n')[0]) || /--ports/.test(argv[0]), `${argv.join(' ')} does not print this command's usage`);
  }
});

test('pdfsSettings: off, on with the defaults, or an object over them', () => {
  assert.equal(pdfsSettings(undefined), null);
  assert.equal(pdfsSettings(false), null);
  assert.deepEqual(pdfsSettings(true), { dir: 'pdf', paper: 'letter', preset: 'complete', options: {} });
  assert.deepEqual(pdfsSettings({ dir: 'files/pdf', paper: 'a4', preset: 'complete', options: { ink: 'gray' } }), {
    dir: 'files/pdf', paper: 'a4', preset: 'complete', options: { ink: 'gray' },
  });
  assert.deepEqual(pdfsSettings({ preset: null }), { ...PDFS_DEFAULTS, preset: null, options: {} });
});

test('pdfsSettings refuses a value it cannot use, naming the key, before anything is printed', () => {
  const refusals = [
    ['yes', /true, false or an object/],
    [{ folder: 'pdf' }, /no key folder/],
    [{ dir: '../up' }, /dir is a folder under the build/],
    [{ dir: '/abs' }, /dir is a folder under the build/],
    [{ dir: '' }, /dir is a folder under the build/],
    [{ dir: 'a//b' }, /dir is a folder under the build/],
    [{ paper: 'legal' }, /paper is letter or a4/],
    [{ preset: 'two words' }, /preset is the name/],
    [{ options: [] }, /options is an object/],
    [{ options: { tone: 'dark' } }, /always light/],
    [{ options: { paper: 'a4' } }, /options sets paper/],
  ];
  for (const [option, message] of refusals) {
    const text = errorOf(() => pdfsSettings(option), EXIT.REFUSED);
    assert.match(text, message, JSON.stringify(option));
    assert.match(text, /Nothing was printed\.$/);
  }
});

test('pageFacts reads a built page as rules.js asks: kind, permalink, docs plugin, unlisted, Markdown page', () => {
  const doc = pageFacts(pageHtml('docs-wrapper plugin-docs plugin-id-second docs-doc-page docs-doc-id-guide/a', {
    canonical: 'https://example.com/second/guide/caf%C3%A9', body: '<div class="theme-admonition theme-unlisted-banner"></div>',
  }), '/second/guide/café');
  assert.deepEqual(doc, { kind: 'doc', permalink: '/second/guide/café', pluginId: 'second', unlisted: true, pageType: undefined });
  assert.equal(pageFacts(pageHtml('docs-wrapper plugin-docs plugin-id-default docs-doc-page'), '/docs/category'), null);
  assert.equal(pageFacts(pageHtml('blog-wrapper blog-list-page plugin-id-default'), '/blog'), null);
  assert.equal(pageFacts(pageHtml('plugin-pages plugin-id-default'), '/resume'), null);
  assert.deepEqual(pageFacts(pageHtml('blog-wrapper blog-post-page plugin-blog plugin-id-default'), '/blog/p'), {
    kind: 'post', permalink: '/blog/p', pluginId: 'default', unlisted: false, pageType: undefined,
  });
  assert.equal(pageFacts(pageHtml('mdx-wrapper mdx-page plugin-pages plugin-id-default', { canonical: 'https://example.com/' }), '/').permalink, '/');
  assert.equal(pageFacts(pageHtml('mdx-wrapper mdx-page plugin-pages plugin-id-default'), '/about').pageType, 'mdx');
});

test('printablePages keeps what the site prints and counts what it switches off', (t) => {
  const build = buildWith(folderFor(t), {
    '/': pageHtml('plugin-pages plugin-id-default'),
    '/docs/a': pageHtml('plugin-id-default docs-doc-page docs-doc-id-a', { canonical: 'https://example.com/docs/a' }),
    '/docs/off': pageHtml('plugin-id-default docs-doc-page docs-doc-id-off', { canonical: 'https://example.com/docs/off/' }),
    '/docs/category': pageHtml('plugin-id-default docs-doc-page'),
    '/second/b': pageHtml('plugin-id-second docs-doc-page docs-doc-id-b'),
    '/blog/p': pageHtml('blog-post-page plugin-id-default'),
    '/about': pageHtml('mdx-page plugin-pages plugin-id-default'),
    '/allowed': pageHtml('mdx-page plugin-pages plugin-id-default'),
    '/assets/js': pageHtml('docs-doc-page docs-doc-id-js'),
  });
  const rules = {
    printEnabled: true, forbiddenPrintDocPaths: ['/docs/off'], forbiddenPrintBlogPaths: [], allowedPrintPagePaths: ['/allowed/'],
    excludeDocsPlugins: ['second'],
  };
  const { pages, off, other } = printablePages(build, rules);
  assert.deepEqual(pages, [
    { page: '/allowed', kind: 'page', permalink: '/allowed' },
    { page: '/blog/p', kind: 'post', permalink: '/blog/p' },
    { page: '/docs/a', kind: 'doc', permalink: '/docs/a' },
  ]);
  assert.equal(off, 3);
  assert.equal(other, 2);
  assert.deepEqual(printablePages(build, { ...rules, printEnabled: false }).pages, []);
});

test('printPluginOptions finds the print plugin by what its name resolves to, and calls its options', (t) => {
  const site = folderFor(t);
  fs.writeFileSync(path.join(site, 'package.json'), '{}');
  fs.symlinkSync(SHARED_ROOT, path.join(site, 'shared'));
  const options = { pdfs: true, words: {} };
  const plugins = ['./shared/plugins/build-id', ['./shared/plugins/print', { options: () => options }]];
  assert.equal(printPluginOptions(plugins, site), options);
  assert.equal(printPluginOptions(['./shared/plugins/build-id', () => ({ name: 'inline' })], site), null);
  assert.equal(printPluginOptions(undefined, site), null);
  const facts = siteFacts({ url: 'https://example.com', baseUrl: '/', plugins, customFields: { forbiddenPrintDocPaths: ['/docs/x'] } }, site);
  assert.equal(facts.origin, 'https://example.com');
  assert.deepEqual([facts.plugin, facts.pdfsOption, facts.pdfs.dir], [true, true, 'pdf']);
  assert.deepEqual(facts.rules.forbiddenPrintDocPaths, ['/docs/x']);
  assert.equal(siteFacts({ url: 'https://example.com', baseUrl: '/', plugins: [] }, site).plugin, false);
});

test('where a page\'s PDF goes, and its address on the site', () => {
  assert.equal(pdfPathOf('/'), 'index.pdf');
  assert.equal(pdfPathOf('/docs/intro'), 'docs/intro.pdf');
  assert.equal(addressOf('/', 'pdf', '/docs/intro'), '/pdf/docs/intro.pdf');
  assert.equal(addressOf('/sub/', 'files/pdf', '/'), '/sub/files/pdf/index.pdf');
  assert.equal(addressOf('/sub', 'pdf', '/docs/café #1'), '/sub/pdf/docs/caf%C3%A9%20%231.pdf');
  assert.equal(urlPathOf('/docs/café #1'), '/docs/caf%C3%A9%20%231');
});

test('pageEntry: a page\'s line in the manifest, and manifestText sorts the lines', () => {
  const bytes = Buffer.from('%PDF-1.4 one');
  const entry = pageEntry({
    page: '/b', permalink: '/sub/b', address: '/sub/pdf/b.pdf', bytes, sheets: 2, preset: 'screen', options: { tone: 'light' }, engine: '0.1.0',
  });
  assert.deepEqual(entry, {
    path: '/b', permalink: '/sub/b', address: '/sub/pdf/b.pdf', bytes: bytes.length, sheets: 2, preset: 'screen', options: { tone: 'light' }, engine: '0.1.0',
    sha256: sha256Of(bytes),
  });
  const bare = pageEntry({ page: '/a', address: '/pdf/a.pdf', bytes, sheets: 1, options: {} });
  assert.deepEqual([bare.permalink, bare.preset, bare.engine], ['/a', null, null]);
  const text = manifestText({ made: 'now', chrome: 'Chrome/1', entries: new Map([['/b', entry], ['/a', { ...entry, path: '/a' }]]) });
  const manifest = JSON.parse(text);
  assert.deepEqual([manifest.version, manifest.made, manifest.chrome], [1, 'now', 'Chrome/1']);
  assert.deepEqual(manifest.pages.map((page) => page.path), ['/a', '/b']);
});

test('readManifest: none is null; one that cannot be read refuses, since which files are this command\'s is unknown', (t) => {
  const folder = folderFor(t);
  assert.equal(readManifest(folder), null);
  fs.writeFileSync(path.join(folder, MANIFEST_FILE), '{ not json');
  assert.match(errorOf(() => readManifest(folder), EXIT.REFUSED), /cannot be read/);
  fs.writeFileSync(path.join(folder, MANIFEST_FILE), JSON.stringify({ version: 99, pages: [] }));
  assert.match(errorOf(() => readManifest(folder), EXIT.REFUSED), /not version 1/);
  writeManifest(folder, manifestText({ made: 'now', chrome: null, entries: new Map() }));
  assert.deepEqual(readManifest(folder).pages, []);
  assert.deepEqual(filesUnder(folder), [MANIFEST_FILE], 'the .part file is gone');
});

test('strangersIn names every file the manifest does not list; stillGood keeps only what still holds', (t) => {
  const folder = folderFor(t);
  const keep = Buffer.from('%PDF keep');
  const changed = Buffer.from('%PDF changed');
  writePdf(folder, '/docs/keep', keep);
  writePdf(folder, '/docs/changed', changed);
  writePdf(folder, '/gone', Buffer.from('%PDF gone'));
  fs.writeFileSync(path.join(folder, 'theirs.pdf'), 'not ours');
  const entries = ['/docs/keep', '/docs/changed', '/gone', '/missing'].map((page) => pageEntry({ page, address: '', bytes: keep, sheets: 1, options: {} }));
  const manifest = { version: 1, pages: entries };
  fs.writeFileSync(path.join(folder, MANIFEST_FILE), JSON.stringify(manifest));
  assert.deepEqual(strangersIn(folder, manifest), ['theirs.pdf']);
  assert.deepEqual(strangersIn(folder, null).sort(), ['docs/changed.pdf', 'docs/keep.pdf', 'gone.pdf', 'theirs.pdf']);
  fs.rmSync(path.join(folder, 'theirs.pdf'));
  const { kept, deleted } = stillGood(folder, manifest, ['/docs/keep', '/docs/changed', '/missing']);
  assert.deepEqual([...kept.keys()], ['/docs/keep']);
  assert.equal(deleted, 2, 'the changed file and the page that no longer prints');
  assert.deepEqual(filesUnder(folder), ['docs/keep.pdf', MANIFEST_FILE]);
  fs.rmSync(path.join(folder, 'docs/keep.pdf'));
  removeEmptyFolders(folder);
  assert.equal(fs.existsSync(path.join(folder, 'docs')), false);
  assert.equal(fs.existsSync(folder), true, 'the folder still holds the manifest');
});

test('samePrint sets aside the clock\'s dates and Chrome\'s node names, nothing else; writePdf keeps such a file', (t) => {
  const pdfAt = (stamp, body = 'stream') => Buffer.from(`%PDF-1.4\n1 0 obj\n<</Producer (Skia/PDF m156)\n/CreationDate (D:${stamp}+00'00')\n/ModDate (D:${stamp}+00'00')>>\nendobj\n${body}`, 'latin1');
  const first = pdfAt('20261215084847');
  const later = pdfAt('20261215094913');
  assert.equal(samePrint(first, later), true);
  assert.equal(samePrint(first, pdfAt('20261215094913', 'streaM')), false);
  assert.equal(samePrint(first, pdfAt('20261215094913', 'stream!')), false);
  // A table's header cells, named after Chrome's count of DOM nodes, and the cells that point at them.
  const table = (th1, th2, td1, td2) => `<</S /TH /ID (${th1})>> <</S /TH /ID (${th2})>> <</S /TD /A [<</Headers [(${td1})]>>]>> <</S /TD /A [<</Headers [(${td2})]>>]>>`;
  const named = pdfAt('20261215084847', table('node00000457', 'node00000029', 'node00000457', 'node00000029'));
  assert.equal(samePrint(named, pdfAt('20261215094913', table('node00000458', 'node00000031', 'node00000458', 'node00000031'))), true);
  assert.equal(samePrint(named, pdfAt('20261215094913', table('node00000458', 'node00000031', 'node00000031', 'node00000458'))), false, 'the cells point at the other header');
  assert.equal(samePrint(named, pdfAt('20261215094913', table('node00000458', 'node00000458', 'node00000458', 'node00000458'))), false, 'two headers became one');
  const folder = folderFor(t);
  assert.deepEqual(writePdf(folder, '/a', first), { bytes: first, unchanged: false });
  const again = writePdf(folder, '/a', later);
  assert.equal(again.unchanged, true);
  assert.ok(fs.readFileSync(path.join(folder, 'a.pdf')).equals(first), 'the old file stays');
  assert.equal(writePdf(folder, '/a', pdfAt('20261215094913', 'other!')).unchanged, false);
});

test('loadWords reads the list with check-public\'s reader; a missing list refuses unless allowed', (t) => {
  const words = loadWords(wordsFor(t));
  assert.equal(words.entries.length, 3);
  assert.equal(words.scanned.length, 2, 'the word with an allow line is not scanned, as in built files');
  const missing = { wordFile: path.join(folderFor(t), 'none.txt'), wordFileShown: 'none.txt', allowMissingWordFile: false };
  assert.match(errorOf(() => loadWords(missing), EXIT.REFUSED), /The word check cannot run: no word list at none\.txt.*Nothing was printed\./);
  assert.equal(loadWords({ ...missing, allowMissingWordFile: true }), null);
  assert.match(errorOf(() => loadWords(wordsFor(t, 'a\tb\tc\n')), EXIT.REFUSED), /line 1: more than one tab/);
});

test('wordHits finds a listed word in a PDF\'s text as check-public finds one in a built file, and names only its line', (t) => {
  const words = loadWords(wordsFor(t));
  const where = 'build/pdf/docs/a.pdf';
  assert.deepEqual(wordHits(words, where, `Some text with ${WORD.toUpperCase()} in it`), ['word list line 2']);
  assert.deepEqual(wordHits(words, where, `a longer word: pre${WORD}post`), []);
  assert.deepEqual(wordHits(words, where, 'glimmer\nsnoot, over a line break'), ['word list line 3']);
  assert.deepEqual(wordHits(words, where, `allowed somewhere: ${ALLOWED_WORD}`), []);
  assert.deepEqual(wordHits(null, where, WORD), []);
  assert.equal(shown(words, `build/pdf/${WORD}/a.pdf`), '(a path that holds a listed word)');
  assert.equal(shown(words, where), where);
  assert.equal(shown(null, where), where);
});

test('pdfText holds what a reader sees or follows; checkPdf refuses the local address and a listed word', (t) => {
  const words = loadWords(wordsFor(t));
  const origin = 'http://127.0.0.1:9320';
  const read = readOf({ texts: ['first sheet', 'second sheet'], links: ['https://example.com/x'], outline: ['A heading'], title: 'The title' });
  assert.equal(pdfText(read), 'first sheet\nsecond sheet\nA heading\nThe title\nhttps://example.com/x');
  assert.equal(checkPdf({ read, origin, words, where: 'p.pdf' }), null);
  const linked = readOf({ links: ['http://127.0.0.1:9320/docs/b'] });
  assert.deepEqual(localTraces(linked, origin), { links: 1, sheets: 0 });
  assert.equal(checkPdf({ read: linked, origin, words, where: 'p.pdf' }).error.step, 'address');
  assert.deepEqual(localTraces(readOf({ texts: ['seen at 127.0.0.1:9320/docs'] }), origin), { links: 0, sheets: 1 });
  assert.deepEqual(checkPdf({ read: readOf({ outline: [`About ${WORD}`] }), origin, words, where: 'p.pdf' }), { status: 'word', words: ['word list line 2'] });
  assert.equal(checkPdf({ read: readOf({ title: WORD }), origin, words: null, where: 'p.pdf' }), null);
});

test('publicLinks points every link to this machine at the site, and a link within the page at its heading', (t) => {
  const links = ['/docs/b', '#intro', '/docs/a#part', '/docs/a', 'https://example.org/x', 'mailto:a@example.com', '/docs/c?q=1#h', 'http://[bad'].map((href) => {
    const attributes = { href };
    return { getAttribute: (name) => attributes[name], setAttribute: (name, value) => { attributes[name] = value; }, attributes };
  });
  const saved = { window: globalThis.window, document: globalThis.document };
  t.after(() => Object.assign(globalThis, saved));
  globalThis.window = { location: { href: 'http://127.0.0.1:9320/docs/a' } };
  globalThis.document = { baseURI: 'http://127.0.0.1:9320/docs/a', querySelectorAll: () => links };
  assert.equal(publicLinks({ publicOrigin: 'https://example.com' }), 4);
  assert.deepEqual(links.map((link) => link.attributes.href), [
    'https://example.com/docs/b', '#intro', '#part', 'https://example.com/docs/a', 'https://example.org/x', 'mailto:a@example.com',
    'https://example.com/docs/c?q=1#h', 'http://[bad',
  ]);
});

test('jobOf: the site\'s settings, the run\'s tone, and the pin on unless the options turn it off', () => {
  const site = { pdfs: { dir: 'pdf', paper: 'a4', preset: 'screen', options: {} } };
  assert.deepEqual(jobOf({ page: '/a' }, site, 'light'), { page: '/a', preset: 'screen', options: {}, tone: 'light', paper: 'a4', pin: 'on' });
  assert.equal(jobOf({ page: '/a' }, { pdfs: { ...site.pdfs, options: { pin: 'off' } } }, 'light').pin, 'off');
});

test('textOnPaper reads the text area of the density the PDF was printed in, and names none of the text it missed', () => {
  // A compact Letter sheet: a first line above the regular text area's top, a last one under its foot.
  const piece = (str, y) => ({ str, x: 57.6, y, width: 200, height: 10 });
  const pages = [{ width: 612, height: 792, items: [piece('SITE', 753.8), piece('First line', 730), piece('Middle', 400), piece('Last line', 62.3), piece('1 / 1', 38.3)] }];
  const nodes = ['First line', 'Middle', 'Last line'].map((text) => ({ text, shown: true }));
  const compact = textOnPaper(nodes, pages, { preset: 'compact', density: 'compact', size: 's' });
  assert.deepEqual(compact, { chars: 23, onPaper: 23, share: 1, shownShare: 1, inTwoPieces: 0, missing: 0 });
  const regular = textOnPaper(nodes, pages, { density: 'regular' });
  assert.deepEqual([regular.missing, regular.share], [2, 0.2609], 'read with the regular margins, the first and last lines are not on paper');
  assert.equal('missingSample' in regular, false);
});

test('progressLine and summaryOf say how the run went', () => {
  const written = {
    type: 'pdf', page: '/a', pdf: 'build/pdf/a.pdf', status: 'written', bytes: 2048, sheets: 3, counted: 3, countExact: true,
    text: { share: 0.5, shownShare: 1 }, ms: { total: 900 },
  };
  assert.equal(progressLine(written, 1, 3), '1/3 /a: 3 sheets, counted 3, text 0.5 (shown 1), 2 KB, 900 ms');
  assert.match(progressLine({ ...written, unchanged: true }, 1, 3), /the same print as the file there, which stays/);
  const failed = { type: 'pdf', page: '/b', status: 'failed', error: { step: 'load', message: 'the page answered 404' }, ms: { total: 5 } };
  assert.equal(progressLine(failed, 2, 3), '2/3 /b: FAILED at load: the page answered 404');
  const word = { type: 'pdf', page: '/c', pdf: 'build/pdf/c.pdf', status: 'word', words: ['word list line 2'], ms: { total: 5 } };
  assert.equal(progressLine(word, 3, 3), '3/3 /c: NOT KEPT, build/pdf/c.pdf holds word list line 2');
  const big = { path: '/a', bytes: 11 * 1024 * 1024 };
  const entries = new Map([['/a', big], ['/z', { path: '/z', bytes: 10 }]]);
  const ms = { total: 1000, waited: 400, printing: 500 };
  const summary = summaryOf({ lines: [written, failed, word], entries, notStarted: [], manifestWords: [], facts: { chrome: 'Chrome/1' }, ms });
  assert.deepEqual([summary.printed, summary.written, summary.unchanged, summary.listed, summary.bytes], [3, 1, 0, 2, big.bytes + 10]);
  assert.deepEqual(summary.largest, { path: '/a', bytes: big.bytes });
  assert.deepEqual(summary.large, [{ path: '/a', bytes: big.bytes }]);
  assert.deepEqual(summary.failed, [{ page: '/b', step: 'load', message: 'the page answered 404' }]);
  assert.deepEqual(summary.notKept, [{ page: '/c', pdf: 'build/pdf/c.pdf', words: ['word list line 2'] }]);
  assert.deepEqual([summary.count, summary.text.shownComplete, summary.pass, summary.chrome], [{ of: 1, exact: 1 }, 1, false, 'Chrome/1']);
  assert.deepEqual(summary.ms, { ...ms, perPage: { min: 900, median: 900, max: 900 } });
  const clean = summaryOf({ lines: [{ ...written, unchanged: true }], entries: new Map(), notStarted: [], manifestWords: [], facts: {}, ms });
  assert.deepEqual([clean.pass, clean.largest, clean.unchanged], [true, null, 1]);
  const hidden = summaryOf({ lines: [written], entries, notStarted: ['/x'], manifestWords: [], facts: {}, ms, show: (page) => (page === '/a' ? '(hidden)' : page) });
  assert.deepEqual([hidden.pass, hidden.largest.path, hidden.large[0].path, hidden.notStarted], [false, '(hidden)', '(hidden)', ['/x']]);
});

test('a page, a PDF or a message that holds a listed word is named hidden', (t) => {
  const words = loadWords(wordsFor(t));
  assert.equal(shownMessage(words, `net::ERR_FAILED at http://127.0.0.1:9320/docs/${WORD}`), 'the message holds a listed word, so it is not printed');
  assert.equal(shownMessage(words, 'the page answered 404'), 'the page answered 404');
  assert.equal(shownMessage(null, WORD), WORD);
});

test('runPdfs refuses a folder with no build before anything starts', async (t) => {
  const root = folderFor(t);
  await assert.rejects(runPdfs({ root, plan: resolvePdfs(root, {}), say: () => {} }), (error) => error.code === EXIT.USAGE && /Build the site first/.test(error.message));
});

/** A PDF of numbered objects, with a correct cross-reference table. */
function pdfOf(objects) {
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => {
    const offset = Buffer.byteLength(out, 'latin1');
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

/** One Letter sheet of two lines, a link to a site, an outline of one heading, and a title. */
function linkedPdf() {
  const content = 'BT /F1 12 Tf 1 0 0 1 72 700 Tm (First line) Tj ET BT /F1 12 Tf 1 0 0 1 72 680 Tm (Second line) Tj ET';
  return pdfOf([
    '<< /Type /Catalog /Pages 2 0 R /Outlines 8 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R /Annots [6 0 R] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Annot /Subtype /Link /Rect [72 695 150 712] /A << /S /URI /URI (https://example.com/docs/b) >> >>',
    '<< /Title (A linked sheet) /CreationDate (D:20261215000000+00\'00\') >>',
    '<< /Type /Outlines /First 9 0 R /Last 9 0 R /Count 1 >>',
    '<< /Title (Only heading) /Parent 8 0 R /Dest [3 0 R /XYZ 0 792 0] >>',
  ]);
}

test('readPdf with words reads each sheet\'s laid-out text, its links and the title, and with ink off no boxes', { skip: PDFJS === null && 'pdfjs-dist is not installed in this site' }, async () => {
  const read = await readPdf(PDFJS.pdfjs, linkedPdf(), { ink: false, words: true });
  assert.equal(read.sheets, 1);
  assert.equal(read.title, 'A linked sheet');
  assert.deepEqual(read.outline, [{ depth: 0, title: 'Only heading', sheet: 1, top: 792 }]);
  const [sheet] = read.pages;
  assert.match(sheet.text, /^First line\s*\nSecond line/);
  assert.deepEqual(sheet.links, ['https://example.com/docs/b']);
  assert.equal(sheet.boxes, undefined);
  assert.equal(sheet.items.length, 2);
  const inked = await readPdf(PDFJS.pdfjs, linkedPdf());
  assert.deepEqual(inked.pages[0].boxes, []);
  assert.equal(inked.pages[0].text, undefined);
  assert.equal(inked.title, undefined);
});
