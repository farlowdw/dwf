/**
 * scripts/__tests__/proofSite.test.mjs: which of a proof's pages the site itself prints (../lib/print/proofSite.mjs),
 * and what becomes of a page it does not print (../lib/print/proofRun.mjs > notPrintableLine), with no browser:
 *   - a page the build holds and the site does not print (a doc in a print list, a generated category index, a
 *     Markdown page no list allows, a tag page named on the command line) is marked printable: false, decided
 *     as shared:print-pdfs decides it; a page the build does not hold, and every page without rules or without
 *     a build, is left to the edition; and the pages that are left, for a caller that prints none (printedPages);
 *   - each print of such a page is a not-printable line, listed as such in the summary, and fails nothing;
 *   - a site whose config cannot be read says why, in its caller's words, and leaves every page to the edition.
 * The browser half (such a page is never loaded, so it costs no wait) is proved on a real build.
 *
 * HOW TO CHANGE IT
 *   A new reason a page does not print is rules.js's and pdfsSite.mjs's, with their tests; here only how the proof
 *   uses the answer. Run with `node --test shared/scripts/__tests__/proofSite.test.mjs`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { readSettings } from '../../components/PrintEdition/rules.js';
import { summarize } from '../lib/print/proofJudge.mjs';
import { onlyTest } from '../lib/print/proofOptions.mjs';
import { notPrintableLine, printsOf, progressLine } from '../lib/print/proofRun.mjs';
import { CHECKS } from '../lib/print/proofSettings.mjs';
import { decidePages, printedPages, siteRules } from '../lib/print/proofSite.mjs';
import { pagesOf } from '../print-proof.mjs';

/** A folder for one test, removed when it ends. */
function folderFor(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-proof-site-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}

/** A build folder of index.html files: { '/docs/a': 'docs-doc-page docs-doc-id-a', ... }, each page's <html> class. */
function buildWith(folder, pages) {
  for (const [page, htmlClass] of Object.entries(pages)) {
    const dir = path.join(folder, ...page.split('/').filter(Boolean));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="en" dir="ltr" class="${htmlClass} plugin-x"><head></head><body></body></html>`);
  }
  return folder;
}

test('a page the build holds and the site does not print is marked, as shared:print-pdfs decides', (t) => {
  const folder = buildWith(folderFor(t), {
    '/': 'plugin-pages', '/docs/a': 'docs-doc-page docs-doc-id-a', '/docs/off': 'docs-doc-page docs-doc-id-off',
    '/docs/category': 'docs-doc-page', '/blog/p': 'blog-post-page', '/about': 'mdx-page', '/tags': 'blog-tags-list-page',
  });
  const plan = { source: { folder }, pages: null, only: null, limit: null };
  const rules = readSettings({ forbiddenPrintDocPaths: ['/docs/off'] });
  const { pages, other } = pagesOf(plan);
  assert.equal(other, 2);
  // A doc in a print list, a generated category index (no doc id) and a Markdown page no list allows do not print.
  assert.deepEqual(decidePages(folder, pages, rules), [
    { page: '/about', kind: 'page', printable: false }, { page: '/blog/p', kind: 'post' }, { page: '/docs/a', kind: 'doc' },
    { page: '/docs/category', kind: 'doc', printable: false }, { page: '/docs/off', kind: 'doc', printable: false },
  ]);
  assert.deepEqual(decidePages(folder, pagesOf({ ...plan, only: onlyTest('/docs/o*') }).pages, rules), [{ page: '/docs/off', kind: 'doc', printable: false }]);
  // A named page is decided when the build holds it, whatever its slash; one it does not hold is the edition's.
  const named = pagesOf({ ...plan, pages: ['/docs/off/', '/docs/a', '/tags', '/elsewhere'] }).pages;
  assert.deepEqual(decidePages(folder, named, rules), [
    { page: '/docs/off/', kind: null, printable: false }, { page: '/docs/a', kind: null },
    { page: '/tags', kind: null, printable: false }, { page: '/elsewhere', kind: null },
  ]);
  assert.deepEqual(printedPages(folder, rules), ['/blog/p', '/docs/a'], 'the pages a proof of this build prints');
  assert.deepEqual(printedPages(folder, null), pages.map(({ page }) => page), 'without rules, every page the build marks');
  assert.equal(decidePages(folder, pages, readSettings({ printEnabled: false })).every((page) => page.printable === false), true);
  assert.equal(decidePages(folder, pages, null), pages, 'without rules every page is the edition\'s to decide');
  assert.equal(decidePages(folderFor(t), named, rules), named, 'no build in the folder (a run against --url): nothing to decide by');
});

test('each print of a page the site does not print is a not-printable line, listed in the summary, and fails nothing', () => {
  const plan = { tones: ['light'], papers: ['letter', 'a4'], variants: [{ label: 'screen', preset: 'screen', options: null }], pin: 'on' };
  const lines = printsOf({ page: '/docs/off', kind: 'doc', printable: false }, plan).map(notPrintableLine);
  assert.deepEqual(lines[0], {
    type: 'print', page: '/docs/off', kind: 'doc', tone: 'light', paper: 'letter', variant: 'screen', preset: 'screen', options: null, pin: 'on',
    status: 'not-printable', handle: null, decidedBy: 'site', ms: { total: 0 },
  });
  assert.equal(progressLine(lines[1], 2, 2), '2/2 /docs/off light a4 screen: not-printable');
  const summary = summarize(lines, Object.fromEntries(CHECKS.map((check) => [check, 0])), 0);
  assert.deepEqual(summary.notPrintable, ['/docs/off light letter screen', '/docs/off light a4 screen']);
  assert.deepEqual([summary.pass, summary.prints, summary.printed, summary.failed], [true, 2, 0, []]);
});

test('a site whose config cannot be read says why, and leaves every page to the edition', async (t) => {
  const said = [];
  assert.equal(await siteRules(folderFor(t), (text) => said.push(text)), null);
  assert.equal(said.length, 1);
  assert.match(said[0], /^print-proof: The site's @docusaurus\/core could not be loaded .* So every page is loaded for the edition to decide\.$/);
  assert.equal(said[0].includes('Nothing was printed'), false);
  assert.equal(await siteRules(folderFor(t), (text) => said.push(text), { script: 'shared:compare', instead: 'all of it is compared' }), null);
  assert.match(said[1], /^shared:compare: The site's @docusaurus\/core could not be loaded .* So all of it is compared\.$/);
});
