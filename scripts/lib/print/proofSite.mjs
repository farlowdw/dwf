/**
 * scripts/lib/print/proofSite.mjs: which of the pages a proof picked the site itself prints, decided as
 * `shared:print-pdfs` decides it (pdfsSite.mjs: the site's config, its print lists and printEnabled, and
 * printablePages over the build). A page the build holds and the site does not print (a doc in
 * forbiddenPrintDocPaths, a generated category index, a Markdown page no list allows) is marked
 * printable: false: the proof reports it as not printable and never loads it, so it costs no wait for an
 * edition that never comes. A page the build does not hold is left to the edition, as is every page when the
 * site's config cannot be read. `shared:compare -- --pages printable` reads the same pages (printedPages).
 *
 * HOW TO CHANGE IT
 *   Which pages print is rules.js's and pdfsSite.mjs's, never this file's. What a page the site does not
 *   print becomes in the run: proofRun.mjs > notPrintableLine. Tests: __tests__/proofSite.test.mjs.
 */

import fs from 'node:fs';
import path from 'node:path';
import { normalisePath } from '../../../components/PrintEdition/rules.js';
import { ScriptError } from '../exitCodes.mjs';
import { BUILD_ENTRY } from '../settings.mjs';
import { htmlFileOf, loadSiteConfig, printablePages, siteFacts } from './pdfsSite.mjs';
import { buildPages } from './proofPages.mjs';

/** What the proof says when the site's config does not load, and does then. */
const PROOF_WORDS = Object.freeze({ script: 'print-proof', instead: 'every page is loaded for the edition to decide' });

/**
 * The site's print rules, read from its config as shared:print-pdfs reads them (a site with no print plugin
 * prints no page), or null when the config does not load: `say` is told why, in the caller's words.
 */
export async function siteRules(root, say, { script, instead } = PROOF_WORDS) {
  try {
    const site = siteFacts(await loadSiteConfig(root), root);
    return site.plugin ? site.rules : { ...site.rules, printEnabled: false };
  } catch (error) {
    if (!(error instanceof ScriptError)) throw error;
    say(`${script}: ${error.message.replace(/\s*Nothing was printed\.\s*$/, '')} So ${instead}.`);
    return null;
  }
}

/**
 * The pages ({ page, kind }) with each one the build in `folder` holds and the site does not print marked
 * printable: false. Without rules, or without a build in `folder` (a run against --url), they are as given.
 */
export function decidePages(folder, pages, rules) {
  if (rules === null || !fs.existsSync(path.join(folder, BUILD_ENTRY))) return pages;
  const prints = new Set(printablePages(folder, rules).pages.map(({ page }) => normalisePath(page)));
  const siteSaysNo = ({ page }) => fs.existsSync(htmlFileOf(folder, page)) && !prints.has(normalisePath(page));
  return pages.map((page) => (siteSaysNo(page) ? { ...page, printable: false } : page));
}

/** The path of every page a proof of the build in `folder` would print: the build's printable pages, less those the site does not print. */
export function printedPages(folder, rules) {
  return decidePages(folder, buildPages(folder).printable, rules).filter(({ printable }) => printable !== false).map(({ page }) => page);
}
