#!/usr/bin/env node
/**
 * scripts/print-pdfs.mjs: `npm run shared:print-pdfs`, the ready-made PDFs (the owner's decision 24). After a
 * site's build it prints the print edition of every page the site calls printable to a PDF inside the build, so a
 * reader can download a page as a PDF without printing it, and writes a manifest of them that the options step
 * reads to offer the download.
 *
 *     npm run build && npm run shared:print-pdfs
 *     npm run shared:print-pdfs -- --only '/docs/*' --jobs 4
 *     npm run shared:print-pdfs -- --build build --url http://127.0.0.1:4100 --even-if-off
 *
 * The site decides everything a reader sees, in its docusaurus.config.js:
 *   - which pages: rules.js with the site's print lists, as the site's own print icon decides (a page that is
 *     switched off gets no PDF), read from what each built page shows (lib/print/pdfsSite.mjs);
 *   - whether, and how: the print plugin's pdfs option. false (the default) makes nothing and exits 0. true, or an
 *     object { dir, paper, preset, options }: the PDFs go to <build>/<dir> (pdf), on that paper (letter), from that
 *     preset of the edition (complete: everything opened) with those options over it; the tone is always light.
 * Each PDF goes to <build>/<dir>/<page path>.pdf, and <build>/<dir>/manifest.json lists every page that has one
 * (its shape: lib/print/pdfsManifest.mjs).
 *
 * Before a PDF is kept it is read back with the site's pdfjs-dist: its text, outline, title and links against the
 * machine's word list, with check-public's own code, and for the address of the local server. A PDF that holds a
 * listed word is not kept (its page's old PDF is deleted too), the run names it and exits 3. The run never
 * prints a listed word: a hit is a line of the word list.
 *
 * Output: one JSON line per page on stdout, then one summary line; a line per page on stderr says how it went.
 * Exit 0 when every page has its PDF, 3 when a page failed, a PDF held a listed word or the run's time limit left
 * pages unprinted, 4 when it refused before printing (no Chrome, no pdfjs-dist, no word list, the disk floor, the
 * lock, a folder of someone else's); the rest are in lib/exitCodes.mjs. A second run prints every page again: a
 * page whose new PDF is the same print as its old one (the same bytes but for Chrome's clock dates and its names
 * of table header cells, lib/print/pdfsManifest.mjs: samePrint) keeps the old file, so a second run on the same
 * build changes only the manifest's time and the PDFs of pages that draw themselves differently each time.
 *
 * It installs nothing. Chrome and puppeteer-core are shared:compare's (the cache folder and the three
 * DOCUSAURUS_SHARED_ variables of lib/compareSettings.mjs). It takes the machine's sweep lock, refuses to start
 * under the disk floor, puts a time limit on every step of a page, on each page and on the run, stops when nothing
 * has moved for STALL_MS, and leaves no server or browser behind. It drives the edition with the proof's own
 * pieces (lib/print/proofBrowser.mjs and the files beside it).
 *
 * HOW TO CHANGE IT
 *   An option: lib/print/pdfsOptions.mjs. What the site decides and how a page's facts are read:
 *   lib/print/pdfsSite.mjs. How a page is printed: lib/print/pdfsBrowser.mjs; checked: lib/print/pdfsCheck.mjs;
 *   the run's order: lib/print/pdfsRun.mjs; the folder and the manifest: lib/print/pdfsManifest.mjs.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRoot } from './lib/checkout.mjs';
import { PUPPETEER_VERSION, cacheInstallLine, loadPuppeteer, stopBrowser } from './lib/compareBrowser.mjs';
import { releaseLock, waitForLock } from './lib/compareLock.mjs';
import { CHROME_ENV, chromePath, sweepLockPath } from './lib/compareSettings.mjs';
import { EXIT, ScriptError, runScript } from './lib/exitCodes.mjs';
import { refuseNpmKeptOptions } from './lib/npmArgs.mjs';
import { counted } from './lib/phrases.mjs';
import { loadWords, shown, wordHits } from './lib/print/pdfsCheck.mjs';
import {
  MANIFEST_FILE, deletePdf, manifestText, readManifest, removeEmptyFolders, sha256Of, stillGood, strangersIn, writeManifest, writePdf,
} from './lib/print/pdfsManifest.mjs';
import { FLAGS, USAGE, parsePdfsArgs, resolvePdfs } from './lib/print/pdfsOptions.mjs';
import { makePdfs, progressLine } from './lib/print/pdfsRun.mjs';
import { PDF_TONE, loadSiteConfig, pdfsSettings, printablePages, siteFacts } from './lib/print/pdfsSite.mjs';
import { launchBrowser } from './lib/print/proofBrowser.mjs';
import { pickPages } from './lib/print/proofPages.mjs';
import { loadPdfjs } from './lib/print/proofPdf.mjs';
import { checkDisk, makeStops, makeWatch, stopOnSignals } from './lib/print/proofSafety.mjs';
import { STALL_MS } from './lib/print/proofSettings.mjs';
import { startSource } from './lib/print/proofServe.mjs';
import { BUILD_ENTRY } from './lib/settings.mjs';

const COMMAND = 'print-pdfs';

/** A PDF this big may be too big for a host to take in one file (the design's note on Netlify): the summary names it. */
const LARGE_PDF_BYTES = 10 * 1024 * 1024;

const BYTES_PER_MB = 1024 * 1024;

/** puppeteer-core from the cache, or a refusal in this command's words with the line that fills the cache. */
async function driverFrom(env) {
  try {
    return await loadPuppeteer(env);
  } catch (error) {
    if (!(error instanceof ScriptError)) throw error;
    throw new ScriptError(`shared:print-pdfs drives Chrome with puppeteer-core ${PUPPETEER_VERSION} from the cache, as shared:compare ` +
      `does, and the cache does not hold it. Nothing was printed. Run:\n  ${cacheInstallLine(env)}`, error.code);
  }
}

function chromeFrom(env) {
  const found = chromePath(env);
  if (found === null) throw new ScriptError(`No Chrome found, so no PDF was printed. Set ${CHROME_ENV} to its path.`, EXIT.REFUSED);
  return found;
}

/** "12.3 MB". */
function megabytes(bytes) {
  return `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
}

/** The middle value of a list of numbers, or null. */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length === 0 ? null : sorted[Math.floor(sorted.length / 2)];
}

/**
 * What the run came to, from its lines and the manifest's entries. `show` names a page as the lines do (a path
 * that holds a listed word is not printed); `ms` is { total, waited, printing }.
 */
export function summaryOf({ lines, entries, notStarted, manifestWords, facts, ms, show = (page) => page }) {
  const written = lines.filter((line) => line.status === 'written');
  const listed = [...entries.values()];
  const largest = listed.reduce((big, entry) => (big === null || entry.bytes > big.bytes ? entry : big), null);
  const totals = written.map((line) => line.ms.total);
  const failed = lines.filter((line) => line.status === 'failed').map((line) => ({ page: line.page, step: line.error.step, message: line.error.message }));
  const notKept = lines.filter((line) => line.status === 'word').map((line) => ({ page: line.page, pdf: line.pdf, words: line.words }));
  return {
    type: 'summary',
    ...facts,
    printed: lines.length,
    written: written.length,
    unchanged: written.filter((line) => line.unchanged).length,
    failed,
    notKept,
    notStarted: notStarted.map(show),
    manifestWords,
    listed: listed.length,
    bytes: listed.reduce((sum, entry) => sum + entry.bytes, 0),
    largest: largest === null ? null : { path: show(largest.path), bytes: largest.bytes },
    large: listed.filter((entry) => entry.bytes > LARGE_PDF_BYTES).map((entry) => ({ path: show(entry.path), bytes: entry.bytes })),
    count: { of: written.length, exact: written.filter((line) => line.countExact).length },
    text: {
      of: written.length,
      complete: written.filter((line) => line.text.share === 1).length,
      shownComplete: written.filter((line) => line.text.shownShare === 1).length,
    },
    ms: { ...ms, perPage: totals.length === 0 ? null : { min: Math.min(...totals), median: median(totals), max: Math.max(...totals) } },
    pass: failed.length === 0 && notKept.length === 0 && notStarted.length === 0 && manifestWords.length === 0,
  };
}

/** A few plain lines on how the run went, for the person watching. */
function summaryWords(summary) {
  const perPage = summary.ms.perPage;
  const largest = summary.largest === null ? '' : `, the largest ${megabytes(summary.largest.bytes)} (${summary.largest.path})`;
  const problems = [
    ...(summary.failed.length > 0 ? [`${counted(summary.failed.length, 'page')} failed`] : []),
    ...(summary.notKept.length > 0 ? [`${counted(summary.notKept.length, 'PDF')} held a listed word and ${summary.notKept.length === 1 ? 'was' : 'were'} not kept`] : []),
    ...(summary.notStarted.length > 0 ? [`the run's time limit left ${counted(summary.notStarted.length, 'page')} unprinted`] : []),
    ...(summary.manifestWords.length > 0 ? [`the manifest held ${summary.manifestWords.join(', ')} and was deleted`] : []),
  ];
  return [
    `${COMMAND}: ${summary.written} of ${counted(summary.printed, 'page')} printed and kept (${summary.unchanged} the same print as the file ` +
      `already there, which stays); the manifest lists ${counted(summary.listed, 'PDF')}, ${megabytes(summary.bytes)} in all${largest}`,
    ...(summary.large.length > 0 ? [`over ${megabytes(LARGE_PDF_BYTES)}, which a host may not take in one file: ${summary.large.map((entry) => entry.path).join(', ')}`] : []),
    `the edition's count matched the PDF on ${summary.count.exact} of ${summary.count.of}; all of the page's text reached paper on ` +
      `${summary.text.complete} of ${summary.text.of}, all the text shown on screen on ${summary.text.shownComplete}`,
    `${Math.round(summary.ms.total / 1000)} s in all, ${Math.round(summary.ms.waited / 1000)} s of it waiting for the lock, ` +
      `${Math.round(summary.ms.printing / 1000)} s printing${perPage === null ? '' : `, a page ${perPage.min} to ${perPage.max} ms (median ${perPage.median})`}`,
    summary.pass ? 'every page has its PDF' : `NOT DONE: ${problems.join('; ')}`,
  ];
}

/**
 * The site, the pages and the checks that must hold before anything starts: { site, words, folder, printable,
 * picked, manifest, off, other, trial }, or { nothing: reason } when the site makes no PDFs. Refuses as early as it
 * can, before the lock is waited for.
 */
export async function preparePdfs({ root, plan }) {
  if (!fs.existsSync(path.join(plan.build, BUILD_ENTRY))) {
    throw new ScriptError(`${plan.build} has no ${BUILD_ENTRY}. Build the site first. Nothing was printed.`, EXIT.USAGE);
  }
  const site = siteFacts(await loadSiteConfig(root), root);
  if (!site.plugin) return { nothing: 'the site\'s config names no print plugin (printPlugin from shared/wiring), so no page prints' };
  if (!site.rules.printEnabled) return { nothing: 'printEnabled is false in the site\'s customFields, so no page prints' };
  const trial = site.pdfs === null;
  if (trial && !plan.evenIfOff) return { nothing: 'the print plugin\'s pdfs option is off. Turn it on in docusaurus.config.js, or try it with --even-if-off' };
  if (trial) site.pdfs = pdfsSettings(true);
  const words = loadWords(plan.words);
  const folder = path.join(plan.build, site.pdfs.dir);
  const manifest = readManifest(folder);
  const strangers = strangersIn(folder, manifest);
  if (strangers.length > 0) {
    const first = shown(words, `${path.basename(plan.build)}/${site.pdfs.dir}/${strangers[0]}`);
    throw new ScriptError(`${path.basename(plan.build)}/${site.pdfs.dir} holds ${counted(strangers.length, 'file')} this command did not write, ` +
      `${first} first. Nothing was printed or deleted. Name another folder with the pdfs option's dir.`, EXIT.REFUSED);
  }
  const { pages: printable, off, other } = printablePages(plan.build, site.rules);
  const picked = pickPages(printable, plan);
  if (printable.length > 0 && picked.length === 0) throw new ScriptError('No page is left to print: check --only and --limit.', EXIT.USAGE);
  return { site, words, folder, printable, picked, manifest, off, other, trial };
}

/** Prints every picked page, keeps what passes, stops everything it started, and returns the exit code. */
export async function runPdfs({ root, plan, env = process.env, emit = (line) => process.stdout.write(`${JSON.stringify(line)}\n`), say = (text) => console.error(text) }) {
  const ready = await preparePdfs({ root, plan });
  if (ready.nothing !== undefined) {
    say(`${COMMAND}: ${ready.nothing}. No PDF was made.`);
    return EXIT.OK;
  }
  // Only a run that prints is held to the disk floor: a site whose PDFs are off builds whatever the disk holds.
  checkDisk(plan.build);
  const { site, words, folder, printable, picked, manifest, off, other, trial } = ready;
  if (words === null) say(`${COMMAND}: no word list at ${plan.words.wordFileShown}, so the PDFs' text is not checked (--allow-missing-word-file).`);
  if (trial) say(`${COMMAND}: the pdfs option is off; this is a trial with its defaults (--even-if-off).`);
  const pdf = picked.length === 0 ? null : loadPdfjs(plan.pdfjsFrom);
  if (picked.length > 0 && pdf === null) {
    throw new ScriptError(`pdfjs-dist is not in ${plan.pdfjsFrom}: every PDF is read back before it is kept (its sheets, its links, its text ` +
      'for the word check), and cannot be without it. Nothing was printed. --pdfjs-from names a folder that has it.', EXIT.REFUSED);
  }
  const puppeteer = picked.length === 0 ? null : await driverFrom(env);
  const executablePath = picked.length === 0 ? null : chromeFrom(env);
  const stops = makeStops(COMMAND);
  let stoppedBy = null;
  const stopListening = stopOnSignals(stops, (signal) => { stoppedBy = signal; });
  const started = performance.now();
  const shownFolder = `${path.basename(plan.build)}/${site.pdfs.dir}`;
  const show = (page) => shown(words, page);
  try {
    const lockPath = sweepLockPath(env);
    await waitForLock({ lockPath, waitSeconds: plan.lockWait, note: `shared:print-pdfs ${path.basename(root)}`, print: say });
    stops.add(async () => releaseLock({ lockPath }));
    const waited = Math.round(performance.now() - started);
    let printing = 0;
    const { kept, deleted } = stillGood(folder, manifest, printable.map((page) => page.page));
    const entries = new Map(kept);
    let chrome = manifest?.chrome ?? null;
    const rewrite = () => {
      if (entries.size === 0 && manifest === null) return;
      writeManifest(folder, manifestText({ made: new Date().toISOString(), chrome, entries }));
    };
    rewrite();
    if (deleted > 0) say(`${COMMAND}: deleted ${counted(deleted, 'PDF')} of an earlier run whose page no longer prints or whose file changed.`);
    let lines = [];
    let notStarted = [];
    if (picked.length > 0) {
      const watch = makeWatch({
        stallMs: STALL_MS,
        onStall: (doing) => {
          say(`${COMMAND}: no step finished for ${STALL_MS / 60_000} min, the last one done was "${doing}". Stopping the run.`);
          stoppedBy = 'the stall watch';
          stops.run().then(() => process.exit(EXIT.UNEXPECTED));
        },
      });
      stops.add(async () => watch.stop());
      const origin = await startSource({ source: plan.source, root, ports: plan.ports, offline: plan.offline, stops });
      const browser = await launchBrowser(puppeteer, executablePath, { offline: plan.offline, origin });
      stops.add(() => stopBrowser(browser));
      chrome = await browser.version();
      say(`${path.basename(root)}: ${counted(picked.length, 'page')} to print of ${printable.length} printable (${off} switched off by the site, ` +
        `${other} of no printing kind), ${site.pdfs.paper}, preset ${site.pdfs.preset ?? 'none'}, ${chrome}, pdfjs-dist ${pdf.version}, ` +
        `from ${origin}, into ${shownFolder}`);
      const printingFrom = performance.now();
      ({ lines, notStarted } = await makePdfs({
        browser, origin, pages: picked, plan: { ...plan, tone: PDF_TONE, buildName: path.basename(plan.build) }, site, pdfjs: pdf.pdfjs, words,
        beat: watch.beat, stopped: () => stoppedBy !== null, late: () => performance.now() - printingFrom > plan.runLimitMs,
        keep: ({ page, line, entry, bytes }, number, total) => {
          if (entry === null) {
            deletePdf(folder, page);
            entries.delete(page);
          } else {
            const onDisk = writePdf(folder, page, bytes);
            line.unchanged = onDisk.unchanged;
            entries.set(page, onDisk.unchanged ? { ...entry, bytes: onDisk.bytes.length, sha256: sha256Of(onDisk.bytes) } : entry);
          }
          rewrite();
          emit(line);
          say(progressLine(line, number, total));
        },
      }));
      printing = Math.round(performance.now() - printingFrom);
      if (stoppedBy !== null) {
        say(`${COMMAND}: stopped by ${stoppedBy} after ${counted(lines.length, 'page')}; the manifest lists the PDFs kept so far.`);
        return EXIT.UNEXPECTED;
      }
    }
    const manifestFile = path.join(folder, MANIFEST_FILE);
    const manifestWords = fs.existsSync(manifestFile) ? wordHits(words, `${shownFolder}/${MANIFEST_FILE}`, fs.readFileSync(manifestFile, 'utf8')) : [];
    if (manifestWords.length > 0) fs.rmSync(manifestFile, { force: true });
    removeEmptyFolders(folder);
    const facts = {
      printable: printable.length, off, other, picked: picked.length, kept: kept.size, deleted, trial, chrome, pdfjs: pdf?.version ?? null,
      settings: site.pdfs, manifest: manifestWords.length > 0 ? null : `${shownFolder}/${MANIFEST_FILE}`,
    };
    const summary = summaryOf({ lines, entries, notStarted, manifestWords, facts, show, ms: { total: Math.round(performance.now() - started), waited, printing } });
    emit(summary);
    summaryWords(summary).forEach((line) => say(line));
    return summary.pass ? EXIT.OK : EXIT.CHECKS;
  } finally {
    await stops.run();
    stopListening();
  }
}

/** The script's entry point. */
async function main() {
  refuseNpmKeptOptions({ flags: FLAGS, script: 'shared:print-pdfs', example: 'npm run shared:print-pdfs -- --only \'/docs/*\'' });
  const args = parsePdfsArgs(process.argv.slice(2));
  if (args.help) {
    console.log(USAGE);
    return EXIT.OK;
  }
  const root = findRoot();
  return runPdfs({ root, plan: resolvePdfs(root, args) });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runScript(main);
}
