/**
 * scripts/lib/print/pdfsRun.mjs: every page's PDF, `jobs` pages at a time, each page in a tab of its own. For each
 * page it prints (pdfsBrowser.mjs), reads the PDF back with pdfjs-dist (proofPdf.mjs) and checks it
 * (pdfsCheck.mjs: the local address, the word list). Only a PDF that passes is handed on to be written. Each page
 * gives one line: a JSON object with the page, what became of it, and the proof's own measures of it (the sheets
 * against the edition's count, the share of the page's text on paper). A page that fails is a line too, with the
 * step it failed at; only a refusal (the disk floor), a browser that went away, the run's time limit or a stop
 * ends the run early, between pages.
 *
 * HOW TO CHANGE IT
 *   What a line holds: writtenLine and the lines in pageResult. What decides a PDF is not kept: checkPdf.
 */

import { EXIT, ScriptError } from '../exitCodes.mjs';
import { printPdf } from './pdfsBrowser.mjs';
import { localTraces, pdfText, shown, shownMessage, wordHits } from './pdfsCheck.mjs';
import { addressOf, pageEntry, pdfPathOf } from './pdfsManifest.mjs';
import { coverage, readCount } from './proofJudge.mjs';
import { readPdf } from './proofPdf.mjs';
import { checkDisk, StepError, withLimit } from './proofSafety.mjs';
import { paperText } from './proofScan.mjs';
import { LIMITS_MS, sheetMargins } from './proofSettings.mjs';

/**
 * What every line of a page holds, whatever became of it. The page and its PDF are named as check-public names a
 * path (shown): a path that holds a listed word is not printed.
 */
function lineStart(page, words, where) {
  return { type: 'pdf', page: shown(words, page.page), kind: page.kind, pdf: where };
}

/** Why a printed PDF is not kept, or null when it passes: the local server's address in it, or a word of the list. */
export function checkPdf({ read, origin, words, where }) {
  const traces = localTraces(read, origin);
  if (traces.links > 0 || traces.sheets > 0) {
    return { status: 'failed', error: { step: 'address', message: `the PDF names this machine's server (${traces.links} links, ${traces.sheets} sheets of text)` } };
  }
  const hits = wordHits(words, where, pdfText(read));
  return hits.length === 0 ? null : { status: 'word', words: hits };
}

/**
 * The proof's measure of the page's text on paper, without its samples of the text that did not reach paper: that
 * text is not in the PDF, so the word check never read it, and a line must not print it. `options` are the ones
 * the PDF was printed with: its density gives the text area read (sheetMargins).
 */
export function textOnPaper(nodes, pages, options) {
  const { chars, onPaper, share, shownShare, inTwoPieces, missing } = coverage(nodes, paperText(pages, sheetMargins(options)));
  return { chars, onPaper, share, shownShare, inTwoPieces, missing };
}

/** The line of a PDF that passed. */
function writtenLine({ page, words, where, raw, read, entry, ms }) {
  const count = readCount(raw.count);
  return {
    ...lineStart(page, words, where),
    status: 'written',
    address: entry.address,
    bytes: entry.bytes,
    sheets: read.sheets,
    counted: count?.sheets ?? null,
    countExact: count !== null && count.sheets === read.sheets,
    text: textOnPaper(raw.nodes, read.pages, raw.options),
    linksPointed: raw.links,
    refused: raw.refused,
    engine: raw.version,
    ms,
  };
}

/** A short line for the person watching: one per page, on stderr. */
export function progressLine(line, number, total) {
  const name = `${number}/${total} ${line.page}`;
  if (line.status === 'failed') return `${name}: FAILED at ${line.error.step}: ${line.error.message}`;
  if (line.status === 'word') return `${name}: NOT KEPT, ${line.pdf} holds ${line.words.join(', ')}`;
  const shownShare = line.text.shownShare === line.text.share ? '' : ` (shown ${line.text.shownShare})`;
  return `${name}: ${line.sheets} sheets, counted ${line.counted ?? 'nothing'}, text ${line.text.share}${shownShare}, ` +
    `${Math.round(line.bytes / 1024)} KB${line.unchanged ? ' (the same print as the file there, which stays)' : ''}, ${line.ms.total} ms`;
}

/** The job of one page: the site's pdfs settings, the run's tone, and the pin the edition defaults to. */
export function jobOf(page, site, tone) {
  const { preset, options, paper } = site.pdfs;
  return { page: page.page, preset, options, tone, paper, pin: options.pin ?? 'on' };
}

/**
 * One page: { page, line, entry, bytes }, `page` its path, the entry and the bytes only for a PDF that passed. A
 * ScriptError stops the run; any other failure is this page's.
 */
async function pageResult({ browser, origin, page, plan, site, pdfjs, words, beat }) {
  const started = performance.now();
  const total = () => Math.round(performance.now() - started);
  const where = shown(words, `${plan.buildName}/${site.pdfs.dir}/${pdfPathOf(page.page)}`);
  const result = (line, entry = null, bytes = null) => ({ page: page.page, line, entry, bytes });
  try {
    const job = jobOf(page, site, plan.tone);
    const raw = await withLimit(printPdf({ browser, origin, publicOrigin: site.origin, job, offline: plan.offline, beat }), LIMITS_MS.print, 'print');
    const reading = performance.now();
    const read = await withLimit(readPdf(pdfjs, raw.bytes, { ink: false, words: true }), LIMITS_MS.read, 'read');
    beat(`${page.page} read`);
    const ms = { ...raw.ms, read: Math.round(performance.now() - reading) };
    const refusedBy = checkPdf({ read, origin, words, where });
    if (refusedBy !== null) return result({ ...lineStart(page, words, where), ...refusedBy, ms: { ...ms, total: total() } });
    const entry = pageEntry({
      page: page.page, permalink: page.permalink, address: addressOf(site.baseUrl, site.pdfs.dir, page.page), bytes: raw.bytes, sheets: read.sheets,
      preset: raw.preset, options: raw.options, engine: raw.version,
    });
    return result(writtenLine({ page, words, where, raw, read, entry, ms: { ...ms, total: total() } }), entry, raw.bytes);
  } catch (error) {
    if (error instanceof ScriptError) throw error;
    const step = error instanceof StepError ? error.step : 'print';
    return result({ ...lineStart(page, words, where), status: 'failed', error: { step, message: shownMessage(words, error.message) }, ms: { total: total() } });
  }
}

/**
 * Every page's PDF. `keep(result, number, total)` gets each page's { page, line, entry, bytes } as it is made, and
 * writes what passed. Stops early, between pages, when `stopped()` says so, when the run's time limit has passed
 * (`late()`), when the disk falls under its floor, or when the browser has gone. A page that a stop cut short is no
 * result, so it is not handed on. Returns the lines and the pages never started.
 */
export async function makePdfs({ browser, origin, pages, plan, site, pdfjs, words, keep, beat, stopped, late }) {
  const queue = [...pages];
  const lines = [];
  let started = 0;
  let halt = null;
  const worker = async () => {
    while (queue.length > 0 && halt === null && !stopped() && !late()) {
      const page = queue.shift();
      try {
        checkDisk(plan.build);
        if (!browser.connected) throw new ScriptError('Chrome went away during the run. The PDFs kept so far are in the manifest.', EXIT.UNEXPECTED);
        started += 1;
        const number = started;
        const result = await pageResult({ browser, origin, page, plan, site, pdfjs, words, beat });
        if (stopped() && result.entry === null) return;
        lines.push(result.line);
        keep(result, number, pages.length);
      } catch (error) {
        halt ??= error;
        return;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(plan.jobs, pages.length) }, worker));
  if (halt !== null) throw halt;
  return { lines, notStarted: queue.map((page) => page.page) };
}
