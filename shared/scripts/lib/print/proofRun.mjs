/**
 * scripts/lib/print/proofRun.mjs: every print of a run, in order, `jobs` pages at a time, each page in a tab of
 * its own. For each print it calls proofBrowser.mjs, reads the PDF (proofPdf.mjs), judges it (proofJudge.mjs and
 * proofScan.mjs) and hands one line on: a JSON object with everything the proof found for that print. A print
 * that fails is a line too, with the step it failed at; only a refusal (the disk floor) or a browser that went
 * away stops the run. The first print of each kind of page also gets the dialog check, which prints that page twice
 * more, with and without its options step open (dialogDue, dialogReading).
 *
 * HOW TO CHANGE IT
 *   What a line holds: printedLine (`studio`: the options step's way against the print's, proofJudge.mjs >
 *   comparePaths; `dialog`: the PDF from the open options step against the one without, proofJudge.mjs >
 *   compareDialog; `boxes`: the boxes a sheet cuts, proofBrowser.mjs > cutBoxes). A field that --against should compare
 *   is named in proofAgainst.mjs > FACTS too. Which prints get the dialog check: dialogDue. The order of the prints of
 *   one page: printsOf. How a PDF is named: pdfName.
 */

import fs from 'node:fs';
import path from 'node:path';
import { EXIT, ScriptError } from '../exitCodes.mjs';
import { printOne, printWithDialog } from './proofBrowser.mjs';
import {
  compareDialog, comparePaths, coverage, issuesOf, joinIssues, judgeContents, missedChecks, readCount, restoreProblems,
} from './proofJudge.mjs';
import { readPdf, sheetCountFromBytes, shrinkOfScale } from './proofPdf.mjs';
import { checkDisk, StepError, withLimit } from './proofSafety.mjs';
import { paperText, scanSheets } from './proofScan.mjs';
import { LIMITS_MS, SHRINK_EPSILON, sheetMargins } from './proofSettings.mjs';
import { structureOf } from './proofStructure.mjs';

/** The folder of the out folder that holds the PDFs. */
export const PDF_FOLDER = 'pdf';

/** Every print of one page, in order: each tone, each paper, each preset or option set. */
export function printsOf(page, plan) {
  return plan.tones.flatMap((tone) => plan.papers.flatMap((paper) => plan.variants.map((variant) => ({
    page: page.page, kind: page.kind ?? null, tone, paper, variant, pin: plan.pin,
  }))));
}

/** "0007-docs_intro-light-letter-complete.pdf". */
export function pdfName(number, job) {
  const word = job.page.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'home';
  return `${String(number).padStart(4, '0')}-${word}-${job.tone}-${job.paper}-${job.variant.label}.pdf`;
}

/** What every line of a print holds, whatever became of it. */
function lineStart(job) {
  return {
    type: 'print', page: job.page, kind: job.kind, tone: job.tone, paper: job.paper, variant: job.variant.label,
    preset: job.variant.preset, options: job.variant.options, pin: job.pin,
  };
}

/** The PDF read with pdfjs-dist, or only its sheet count from the page tree when the site has none. */
async function readSheets(pdfjs, bytes) {
  if (pdfjs !== null) return readPdf(pdfjs, bytes);
  return { sheets: sheetCountFromBytes(bytes), sheetOf: null, outline: null, pages: null };
}

/**
 * The shrink of a print, from whichever source saw one: the edition's own count, the page laid out in print media
 * at the sheet's width (wider than the window means Chrome shrinks it), and the scale the PDF's text is drawn at.
 */
function shrinkOf(count, measures, read) {
  const page = measures.shrink > 1 + SHRINK_EPSILON ? Number(measures.shrink.toFixed(4)) : null;
  const pdf = read.pages === null ? null : shrinkOfScale(mostCommon(read.pages.map((sheet) => sheet.textScale)));
  const by = { count: count?.shrink ?? null, page, pdf };
  const seen = Object.values(by).filter((value) => value !== null);
  return { shrink: seen.length === 0 ? null : Math.max(...seen), by };
}

function mostCommon(values) {
  const tally = new Map();
  for (const value of values) if (value !== null) tally.set(value, (tally.get(value) ?? 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * The line of a printed page: what was read, judged. The text check and the scans read the text area of the sheets
 * this print's options made (raw.options, the options in use). `dialog` is what dialogReading gave, or null for a
 * print without the dialog check.
 */
export function printedLine({ job, raw, read, dialog = null, file, out, ms }) {
  const count = readCount(raw.count);
  const { shrink, by } = shrinkOf(count, raw.measures, read);
  const margins = sheetMargins(raw.options);
  const line = {
    ...lineStart(job),
    status: 'printed',
    handle: { version: raw.handle.version, ready: raw.handle.ready, report: raw.handle.report, kind: raw.handle.kind },
    sheets: read.sheets,
    counted: count?.sheets ?? null,
    claimedExact: count?.exact ?? false,
    countExact: count !== null && count.sheets === read.sheets,
    count: count === null ? null : { ms: count.ms, rounds: count.rounds, converged: count.converged },
    contents: judgeContents(raw.entries, read.sheetOf),
    boxes: raw.boxes ?? null,
    text: read.pages === null ? null : coverage(raw.nodes, paperText(read.pages, margins), { docs: raw.docs ?? null }),
    shrink,
    shrinkBy: by,
    tooWide: raw.measures.wide,
    restore: restoreProblems(raw),
    engine: { issues: joinIssues(issuesOf(raw.engine.report), issuesOf(raw.engine.reportAfter)), reportError: raw.engine.reportError, facts: raw.engine.facts },
    studio: comparePaths({ sheets: count?.sheets ?? null, report: raw.engine.report }, raw.studio === null || raw.studio === undefined ? null
      : { sheets: readCount(raw.studio.count)?.sheets ?? null, report: raw.studio.report ?? null, error: raw.studio.error }),
    dialog: compareDialog(dialog),
    scans: read.pages === null ? null : scanSheets(read.pages, read.outline, margins),
    refused: raw.refused,
    pdf: path.relative(out, file),
    bytes: raw.bytes.length,
    ms,
  };
  line.missed = missedChecks(line);
  return line;
}

/** The line of a print of a page the site does not print (proofSite.mjs marks it printable: false): nothing is loaded. */
export function notPrintableLine(job) {
  return { ...lineStart(job), status: 'not-printable', handle: null, decidedBy: 'site', ms: { total: 0 } };
}

/**
 * Which prints of a run get the dialog check: a function to ask of each printed page once its PDF is read. True for
 * the first of every kind of page (doc, post, page) whose PDF has a heading in its outline, so three times a run at
 * the most; never with `on` false. The kind is the handle's own answer, which a page named by --pages has too. A
 * handle without ready() is the prototype's, whose options step is another one: no print of its pages gets the check.
 */
export function dialogDue(on) {
  const checked = new Set();
  return ({ raw, read }) => {
    const { kind, ready } = raw.handle;
    if (!on || !ready || kind === null || checked.has(kind) || !read.outline?.length) return false;
    checked.add(kind);
    return true;
  };
}

/**
 * The dialog check of one print, read: what the PDFs with no dialog open and from the open options step hold, as
 * { bare, dialog }, or { error } that names the step which failed. It never throws: the print itself went well.
 */
export async function dialogReading({ browser, origin, job, pdfjs, offline, beat }) {
  const read = (bytes) => withLimit(structureOf(pdfjs, bytes), LIMITS_MS.read, 'read');
  try {
    const pdfs = await withLimit(printWithDialog({ browser, origin, job, offline, beat }), LIMITS_MS.print, 'print');
    return { bare: await read(pdfs.bare), dialog: await read(pdfs.dialog) };
  } catch (error) {
    // A step that ran over its limit says its own name already (withLimit).
    const step = error.step ?? 'print';
    return { error: error.message.startsWith(`${step} `) ? error.message : `${step}: ${error.message}` };
  }
}

/** One print, as a line. A ScriptError stops the run; any other failure is this print's. */
async function printLine({ browser, origin, job, number, pdfjs, out, offline, beat, studioPath, due }) {
  const started = performance.now();
  const file = path.join(out, PDF_FOLDER, pdfName(number, job));
  const total = () => Math.round(performance.now() - started);
  try {
    const raw = await withLimit(printOne({ browser, origin, job, file, offline, beat, studioPath }), LIMITS_MS.print, 'print');
    if (raw.status !== 'printed') return { ...lineStart(job), status: raw.status, handle: raw.handle, ms: { ...raw.ms, total: total() } };
    const reading = performance.now();
    const read = await withLimit(readSheets(pdfjs, raw.bytes), LIMITS_MS.read, 'read');
    beat(`${job.page} read`);
    if (read.sheets === null) throw new StepError('read', 'the PDF\'s page tree could not be read without pdfjs-dist');
    const ms = { ...raw.ms, read: Math.round(performance.now() - reading) };
    let dialog = null;
    if (due({ raw, read })) {
      const checking = performance.now();
      dialog = await dialogReading({ browser, origin, job, pdfjs, offline, beat });
      ms.dialog = Math.round(performance.now() - checking);
    }
    return printedLine({ job, raw, read, dialog, file, out, ms: { ...ms, total: total() } });
  } catch (error) {
    if (error instanceof ScriptError) throw error;
    return { ...lineStart(job), status: 'failed', error: { step: error.step ?? 'print', message: error.message }, ms: { total: total() } };
  }
}

/** A short line for the person watching: one per print, on stderr. */
export function progressLine(line, number, total) {
  const name = `${number}/${total} ${line.page} ${line.tone} ${line.paper} ${line.variant}`;
  if (line.status === 'failed') return `${name}: FAILED at ${line.error.step}: ${line.error.message}`;
  if (line.status !== 'printed') return `${name}: ${line.status}`;
  const contents = line.contents.judged ? `contents ${line.contents.right}/${line.contents.checked}` : 'contents not judged';
  const shown = line.text?.shownShare === line.text?.share ? '' : ` (shown ${line.text.shownShare})`;
  const text = line.text === null ? 'text not read' : `text ${line.text.share}${shown}`;
  const missed = line.missed.length === 0 ? '' : ` MISSED ${line.missed.join(', ')}`;
  return `${name}: ${line.sheets} sheets, counted ${line.counted ?? 'nothing'}, ${contents}, ${text}, ${line.ms.total} ms${missed}`;
}

/**
 * Every print of every page. `emit(line, number, total)` gets each line as it is made. Stops early, between
 * prints, when `stopped()` says so, when the disk falls under its floor, or when the browser has gone. A print
 * that a stop cut short is no result, so it makes no line.
 */
export async function runPrints({ browser, origin, pages, plan, pdfjs, out, emit, beat, stopped }) {
  fs.mkdirSync(path.join(out, PDF_FOLDER), { recursive: true });
  const queue = [...pages];
  const total = pages.length * plan.tones.length * plan.papers.length * plan.variants.length;
  const lines = [];
  const due = dialogDue(plan.dialogPrint !== false);
  let started = 0;
  let halt = null;
  const worker = async () => {
    while (queue.length > 0 && halt === null && !stopped()) {
      const page = queue.shift();
      for (const job of printsOf(page, plan)) {
        if (halt !== null || stopped()) return;
        try {
          checkDisk(out);
          if (!browser.connected) throw new ScriptError('Chrome went away during the run. The prints so far are written.', EXIT.UNEXPECTED);
          started += 1;
          const number = started;
          const line = page.printable === false ? notPrintableLine(job)
            : await printLine({ browser, origin, job, number, pdfjs, out, offline: plan.offline, beat, studioPath: plan.studioPath !== false, due });
          if (stopped()) return;
          lines.push(line);
          emit(line, number, total);
        } catch (error) {
          halt ??= error;
          return;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(plan.jobs, pages.length) }, worker));
  if (halt !== null) throw halt;
  return lines;
}
