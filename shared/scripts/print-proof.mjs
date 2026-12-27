#!/usr/bin/env node
/**
 * scripts/print-proof.mjs: `npm run shared:print-proof`, the proof of the print edition. For every printable page
 * of a built site, in each tone, on each paper and with each preset asked for, it loads the page in headless
 * Chrome, has the edition count its sheets, prints the page to PDF the way the print dialog would (never to a
 * printer), reads the PDF back and leaves the edition again. Per print it reports:
 *   - the sheets in the PDF against the edition's count, and whether the count called itself exact;
 *   - every numbered contents entry against the sheet the PDF's own named destination puts that heading on;
 *   - how much of the page's own text reached paper: all of it, and the part the reader saw on screen;
 *   - anything Chrome shrank, and anything wider than the sheet;
 *   - the page set up again the way the options step sets it up: the same sheets, block by block (--no-studio-path
 *     leaves it out);
 *   - once for each kind of page (doc, post, page), the page printed from its open options step, as a reader prints
 *     it: the same sheets, bookmarks and heading tags in the PDF as with no dialog open (--no-dialog-print leaves it
 *     out);
 *   - the restore: the page after leaving the edition against the page before it, and a second round;
 *   - the issues the engine logged (its report() when it has one; else its facts, as counts);
 *   - timings, and the sheet scans: stranded headings, early breaks, ink in the margins, blank sheets.
 *
 *     npm run shared:print-proof -- --tones light --papers letter --presets complete
 *     npm run shared:print-proof -- --pages /docs/intro --options '{"ink":"gray"}' --presets ''
 *     npm run shared:print-proof -- --build build --url http://127.0.0.1:4100 --only '/docs/*' --jobs 2
 *
 * Output: one JSON line per print on stdout, then one summary line; the same lines in <out>/prints.jsonl and
 * <out>/summary.json, and every PDF in <out>/pdf. A line per print on stderr says how it went. It exits 0 when
 * every threshold held (--allow sets them; by default every count exact, every contents number right, nothing
 * shrunk, nothing too wide, every page restored, both ways in alike, nothing lost from the PDF with the options step
 * open) and 3 when one did not or a print failed; other codes are in lib/exitCodes.mjs.
 *
 * It installs nothing. Chrome and puppeteer-core are shared:compare's (the cache folder and the three
 * DOCUSAURUS_SHARED_ variables of lib/compareSettings.mjs). PDFs are read with the site's own pdfjs-dist, or
 * one named by --pdfjs-from; a site without it still gets the sheet count, the restore and the engine's report.
 * It takes the machine's sweep lock first, refuses to start under the disk floor, puts a time limit on every
 * step and stops the run when nothing has moved for STALL_MS, and leaves no server or browser behind. A run
 * stopped by a signal or the stall watch keeps the lines of the prints it finished and writes no summary.
 *
 * HOW TO CHANGE IT
 *   A new option: lib/print/proofOptions.mjs. Every number: lib/print/proofSettings.mjs. How a page is driven:
 *   lib/print/proofBrowser.mjs; how a PDF is read: lib/print/proofPdf.mjs, and its bookmarks and tags counted:
 *   lib/print/proofStructure.mjs; what is concluded: lib/print/proofJudge.mjs and lib/print/proofScan.mjs; the order
 *   of the prints: lib/print/proofRun.mjs.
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
import { launchBrowser } from './lib/print/proofBrowser.mjs';
import { summarize } from './lib/print/proofJudge.mjs';
import { FLAGS, USAGE, parseProofArgs, resolveProof } from './lib/print/proofOptions.mjs';
import { buildPages, pickPages } from './lib/print/proofPages.mjs';
import { loadPdfjs } from './lib/print/proofPdf.mjs';
import { progressLine, runPrints } from './lib/print/proofRun.mjs';
import { checkDisk, makeStops, makeWatch, stopOnSignals } from './lib/print/proofSafety.mjs';
import { STALL_MS } from './lib/print/proofSettings.mjs';
import { startSource } from './lib/print/proofServe.mjs';
import { decidePages, siteRules } from './lib/print/proofSite.mjs';
import { BUILD_ENTRY } from './lib/settings.mjs';

const LINES_FILE = 'prints.jsonl';
const SUMMARY_FILE = 'summary.json';

/** puppeteer-core from the cache, or a refusal in this command's words with the line that fills the cache. */
async function loadDriver(env) {
  try {
    return await loadPuppeteer(env);
  } catch (error) {
    if (!(error instanceof ScriptError)) throw error;
    const message = `shared:print-proof drives Chrome with puppeteer-core ${PUPPETEER_VERSION} from the cache, as shared:compare does, ` +
      `and the cache does not hold it. Nothing was printed. Run:\n  ${cacheInstallLine(env)}`;
    throw new ScriptError(message, error.code);
  }
}

function chromeOf(env) {
  const found = chromePath(env);
  if (found === null) throw new ScriptError(`No Chrome found. Nothing was printed. Set ${CHROME_ENV} to its path.`, EXIT.REFUSED);
  return found;
}

/** The pages to print: those named, or every printable page of the build, after --only and --limit. */
export function pagesOf(plan) {
  const folder = plan.source.folder;
  const built = fs.existsSync(path.join(folder, BUILD_ENTRY));
  if (!built && (plan.pages === null || plan.source.url === undefined)) {
    throw new ScriptError(`${folder} has no ${BUILD_ENTRY}. Build the site first, or name a server with --url and the pages with --pages.`, EXIT.USAGE);
  }
  if (plan.pages !== null) return { pages: pickPages(plan.pages.map((page) => ({ page, kind: null })), plan), other: 0 };
  const { printable, other } = buildPages(folder);
  return { pages: pickPages(printable, plan), other };
}

/**
 * The summary's line on the pages printed from their open options step: on how many the PDF held what it holds with
 * no dialog open, and for each page that lost or gained something, the numbers apart, or the step that failed. A run
 * in which no PDF had a bookmark checked nothing, and the line says so rather than "0 of 0".
 */
function dialogWords({ dialog, run }) {
  const start = 'printed from the options step: ';
  if (run?.dialogPrint === false) return `${start}not checked (${run.inject ? 'an --inject harness has none' : '--no-dialog-print'})`;
  if (dialog.checked === 0) return `${start}not checked (no PDF of this run has a bookmark to go by)`;
  const apart = dialog.differ.map(({ print, error, ...numbers }) => {
    const unlike = Object.entries(numbers).filter(([, both]) => both.dialog !== both.bare);
    return `${print} (${error ?? unlike.map(([name, both]) => `${name} ${both.dialog} against ${both.bare}`).join(', ')})`;
  });
  return `${start}the same bookmarks and headings on ${dialog.same} of ${dialog.checked}${apart.length > 0 ? `, apart on ${apart.join('; ')}` : ''}`;
}

/** A few plain lines on how the run went, for the person watching. */
export function summaryWords(summary) {
  const { count, contents, text, scans, studio, thresholds } = summary;
  const missed = Object.entries(thresholds).filter(([, threshold]) => !threshold.held)
    .map(([check, threshold]) => `${check} (${threshold.missed} prints, ${threshold.allowed} allowed)`);
  const perPrint = summary.ms.perPrint;
  return [
    `printed ${summary.printed} of ${summary.prints}: ${summary.notPrintable.length} not printable, ${summary.failed.length} failed; ${summary.sheets} sheets`,
    `count exact on ${count.exact} of ${count.of} (called exact on ${count.claimedExact})`,
    `contents: ${contents.right} of ${contents.checked} numbers right, ${contents.notJudged} not judged`,
    `text on paper complete on ${text.complete} of ${text.of}, the text shown on screen on ${text.shownComplete}`,
    `shrunk ${summary.shrunk.length}, too wide ${summary.wide.length}, not restored ${summary.notRestored.length}`,
    summary.run?.studioPath === false ? 'the options step\'s way in: not checked (--no-studio-path)'
      : `the options step's way in: the same sheets on ${studio.same} of ${studio.checked}` +
        (studio.differ.length > 0 ? `, apart on ${studio.differ.map((apart) => apart.print).join('; ')}` : ''),
    dialogWords(summary),
    `scans of ${scans.read}: ${scans.blankSheets} blank sheets, ${scans.earlyBreaks} early breaks in ${scans.earlyBreakPrints} prints, ` +
      `${scans.marginInkSheets} sheets with ink in a margin, ${scans.thinLast} thin last sheets, ${scans.strandedHeadings} stranded headings ` +
      `(${scans.headingRuns} runs of headings)`,
    `${Math.round(summary.ms.total / 1000)} s${perPrint === null ? '' : `, a print ${perPrint.min} to ${perPrint.max} ms (median ${perPrint.median})`}`,
    summary.pass ? 'every threshold held' : `MISSED: ${[...missed, ...(summary.failed.length > 0 ? [`${summary.failed.length} prints failed`] : [])].join('; ')}`,
  ];
}

/** Runs every print of the plan, stops everything it started, and returns the exit code. */
export async function runProof({ root, plan, env = process.env, emit = (line) => process.stdout.write(`${JSON.stringify(line)}\n`), say = (text) => console.error(text) }) {
  checkDisk(plan.out);
  const { pages: picked, other } = pagesOf(plan);
  const pages = decidePages(plan.source.folder, picked, await siteRules(root, say));
  if (pages.length === 0) throw new ScriptError('No page is left to print: check --pages, --only and --limit.', EXIT.USAGE);
  const puppeteer = await loadDriver(env);
  const executablePath = chromeOf(env);
  const pdf = loadPdfjs(plan.pdfjsFrom);
  if (pdf === null) {
    say(`pdfjs-dist is not in ${plan.pdfjsFrom}: the sheet count, the restore and the engine's report are checked, ` +
      'and the contents numbers, the text on paper, the sheet scans and the print from the options step are not. ' +
      '--pdfjs-from names a folder that has it.');
  }
  const stops = makeStops();
  let stoppedBy = null;
  const stopListening = stopOnSignals(stops, (signal) => { stoppedBy = signal; });
  const started = performance.now();
  try {
    fs.mkdirSync(plan.out, { recursive: true });
    const lockPath = sweepLockPath(env);
    await waitForLock({ lockPath, waitSeconds: plan.lockWait, note: `shared:print-proof ${path.basename(root)}`, print: say });
    stops.add(async () => releaseLock({ lockPath }));
    // The wait for the lock has its own limit (--lock-wait); the watch is on the run that follows it.
    const watch = makeWatch({
      stallMs: STALL_MS,
      onStall: (doing) => {
        say(`print-proof: no step finished for ${STALL_MS / 60_000} min, the last one done was "${doing}". Stopping the run.`);
        stoppedBy = 'the stall watch';
        stops.run().then(() => process.exit(EXIT.UNEXPECTED));
      },
    });
    stops.add(async () => watch.stop());
    const origin = await startSource({ source: plan.source, root, ports: plan.ports, offline: plan.offline, stops });
    const browser = await launchBrowser(puppeteer, executablePath);
    stops.add(() => stopBrowser(browser));
    const chrome = await browser.version();
    const prints = pages.length * plan.tones.length * plan.papers.length * plan.variants.length;
    say(`${path.basename(root)}: ${counted(pages.length, 'page')} (${other} other pages of the build left out), ${counted(prints, 'print')}, ` +
      `${chrome}, pdfjs-dist ${pdf?.version ?? 'absent'}, from ${origin}, into ${plan.out}`);
    const linesFile = path.join(plan.out, LINES_FILE);
    fs.writeFileSync(linesFile, '');
    const lines = await runPrints({
      browser, origin, pages, plan, pdfjs: pdf?.pdfjs ?? null, out: plan.out, beat: watch.beat, stopped: () => stoppedBy !== null,
      emit: (line, number, total) => {
        fs.appendFileSync(linesFile, `${JSON.stringify(line)}\n`);
        emit(line);
        say(progressLine(line, number, total));
      },
    });
    if (stoppedBy !== null) {
      say(`print-proof: stopped by ${stoppedBy} after ${counted(lines.length, 'print')}; their lines are in ${linesFile}. No summary was written.`);
      return EXIT.UNEXPECTED;
    }
    const run = {
      chrome, puppeteer: PUPPETEER_VERSION, pdfjs: pdf?.version ?? null, node: process.version, origin, pages: pages.length,
      tones: plan.tones, papers: plan.papers, variants: plan.variants.map((variant) => variant.label), pin: plan.pin, offline: plan.offline,
      studioPath: plan.studioPath !== false, dialogPrint: plan.dialogPrint !== false, inject: plan.source.inject !== undefined, out: plan.out,
    };
    const summary = { ...summarize(lines, plan.allow, Math.round(performance.now() - started)), run };
    fs.writeFileSync(path.join(plan.out, SUMMARY_FILE), `${JSON.stringify(summary, null, 2)}\n`);
    emit(summary);
    summaryWords(summary).forEach((words) => say(words));
    return summary.pass ? EXIT.OK : EXIT.CHECKS;
  } finally {
    await stops.run();
    stopListening();
  }
}

/** The script's entry point. */
async function main() {
  refuseNpmKeptOptions({ flags: FLAGS, script: 'shared:print-proof', example: 'npm run shared:print-proof -- --pages /docs/intro' });
  const args = parseProofArgs(process.argv.slice(2));
  if (args.help) {
    console.log(USAGE);
    return EXIT.OK;
  }
  const root = findRoot();
  return runProof({ root, plan: resolveProof(root, args) });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runScript(main);
}
