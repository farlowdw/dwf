/**
 * scripts/lib/print/proofJudge.mjs: what `shared:print-proof` concludes from what it read, with no browser and no
 * PDF in sight, so every rule here has a plain test. It reads the edition's count in both of its shapes, judges
 * the sheet numbers of the contents list against the PDF's named destinations, measures how much of the page's
 * text reached paper, lists what the restore did not put back, holds the page set up the way the options step
 * sets it up against the print's own run, holds a PDF printed from the open options step against one printed
 * without it, and adds the prints up against the thresholds.
 *
 * HOW TO CHANGE IT
 *   A new field of the count: readCount. What the restore compares: RESTORED_KEYS (the state itself is read in
 *   proofBrowser.mjs > pageState). A new check that can fail a run: its name in CHECKS (proofSettings.mjs) and
 *   its rule in missedChecks. What text counts as the same on paper: squash; right-to-left text: RIGHT_TO_LEFT
 *   and LOOK_ALIKES; an embedded document's pages: docPageOnPaper. What the two ways into the edition must
 *   share: BLOCK_FIELDS and comparePaths. What the PDFs with and without the options step open must share:
 *   STRUCTURE_FIELDS and compareDialog. Whether Chrome is at the run's display scale: scaleProblem.
 */

import { parseReport } from '../../../lib/print/diagnostics/format.js';
import {
  CHECKS, DOC_PAGES_MAX, MISSING_CHARS, MISSING_SAMPLES, SCALE_SLACK, SHRINK_EPSILON, STUDIO_HEIGHT_SLACK_PX,
} from './proofSettings.mjs';

/**
 * Whether a run's Chrome lays pages out at the display scale the run is for: null when it does, else what it does
 * instead, in words. `read` is the scale read from a layout (proofBrowser.mjs > layoutScale). A switch Chrome dropped
 * would otherwise read as a pass, because the edition prints the same at every scale when nothing is wrong.
 */
export function scaleProblem(asked, read) {
  if (Math.abs(read - asked) <= SCALE_SLACK) return null;
  const found = Number.isFinite(read) ? `at a display scale of ${Number(read.toFixed(3))}` : 'at a display scale that cannot be read';
  return `Chrome lays pages out ${found}, and this run is for a scale of ${asked}`;
}

/**
 * The edition's count in one shape: { sheets, exact, shrink, ms, rounds, converged } or null. The engine answers
 * { sheets, exact, rounds, converged, holes, ms }, and its handle may add what the settle found under `measured`:
 * its own answer wins. The prototype answered { measured: { sheets, rough, exact, shrink, passes, ms, ... },
 * holes, error }. A count that carries an error is no count; one that calls itself rough is not exact.
 */
export function readCount(raw) {
  if (raw === null || typeof raw !== 'object' || raw.error) return null;
  const measured = Number.isInteger(raw.sheets) ? raw : raw.measured;
  if (measured === null || typeof measured !== 'object' || !Number.isInteger(measured.sheets)) return null;
  const shrink = typeof measured.shrink === 'number' && measured.shrink > 1 + SHRINK_EPSILON ? measured.shrink : null;
  return {
    sheets: measured.sheets,
    exact: measured.exact === true && measured.rough !== true,
    shrink,
    ms: typeof measured.ms === 'number' ? measured.ms : null,
    rounds: measured.rounds ?? measured.passes ?? null,
    converged: measured.converged ?? measured.settled ?? null,
  };
}

/**
 * The sheet numbers a contents list printed, held against the sheet the PDF's own named destination puts each
 * heading on. `entries` are { id, page } as the page wrote them; `sheetOf` maps a heading id to its sheet, or is
 * null when the PDF could not be read for destinations (then nothing is judged, and `judged` says so).
 */
export function judgeContents(entries, sheetOf) {
  const numbered = entries.filter((entry) => entry.page !== null && entry.page !== undefined && String(entry.page).trim() !== '');
  const check = { listed: entries.length, numbered: numbered.length, checked: 0, right: 0, wrong: [], notJudged: 0, judged: sheetOf !== null };
  if (sheetOf === null) {
    check.notJudged = numbered.length;
    return check;
  }
  for (const entry of numbered) {
    const real = sheetOf.get(entry.id);
    if (real === undefined) {
      check.notJudged += 1;
    } else {
      check.checked += 1;
      if (String(real) === String(entry.page).trim()) check.right += 1;
      else check.wrong.push({ id: entry.id, printed: Number(entry.page), real });
    }
  }
  return check;
}

/**
 * Text as it is compared with paper: no spaces, no case, no hyphens, one form of each quote, no variation
 * selectors, no mark without a width (U+200B to U+200D, U+2060, U+FEFF: the zero width space, non-joiner and joiner,
 * the word joiner, the byte order mark). A line that wraps on paper, a word broken at a line's end and a title set in
 * capitals are all still the same text; so is an emoji, whose selector (U+FE0F) the PDF reader leaves out, and a
 * paragraph that begins with a joiner (U+200D), which it leaves out too.
 */
export function squash(text) {
  return text.normalize('NFKD').toLowerCase().replace(/[\s\u00AD\u200B-\u200D\u2060\uFEFF\u2010\u2011\-\uFE00-\uFE0F]+/g, '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

/** Whether a needle is on paper: 'whole', 'split' (its longest opening is, and so is the rest), or null. */
function foundOn(hay, needle) {
  if (hay.includes(needle)) return 'whole';
  let low = 0;
  let high = needle.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (hay.includes(needle.slice(0, mid))) low = mid;
    else high = mid - 1;
  }
  return low > 0 && hay.includes(needle.slice(low)) ? 'split' : null;
}

/** Letters written right to left: Hebrew, Arabic and the scripts beside them, and their presentation forms. */
const RIGHT_TO_LEFT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;

/** Letters the PDF reader gives as another code point of the same shape: Farsi yeh for yeh, heh doachashmee for heh. */
const LOOK_ALIKES = Object.freeze({ '\u06CC': '\u064A', '\u06BE': '\u0647' });

function foldLookAlikes(text) {
  return text.replace(/[\u06CC\u06BE]/g, (letter) => LOOK_ALIKES[letter]);
}

/**
 * Whether a right-to-left run is on paper in any order: some stretch of the paper as long as the run holds the
 * same letters, as many of each. The PDF reader gives such a run in the order it was drawn (words or letters
 * reversed), so the order cannot be compared; every letter still must be there, side by side.
 */
function foundInAnyOrder(hay, needle) {
  const length = needle.length;
  if (length === 0 || length > hay.length) return false;
  const want = new Map();
  for (let index = 0; index < length; index += 1) want.set(needle[index], (want.get(needle[index]) ?? 0) + 1);
  const have = new Map();
  let matching = 0;
  const add = (letter, by) => {
    const was = have.get(letter) ?? 0;
    have.set(letter, was + by);
    const wanted = want.get(letter);
    if (wanted === undefined) return;
    if (was === wanted) matching -= 1;
    if (was + by === wanted) matching += 1;
  };
  for (let index = 0; index < hay.length; index += 1) {
    add(hay[index], 1);
    if (index >= length) add(hay[index - length], -1);
    if (index >= length - 1 && matching === want.size) return true;
  }
  return false;
}

/**
 * Whether the print carries a text node of an embedded PDF (`docPage`, its page's index from 0): the edition draws
 * the first DOC_PAGES_MAX pages with docs "pages", the first with "first", none with "card". A node of no
 * document, or a print whose docs option is not known, is judged as any other text.
 */
export function docPageOnPaper(node, docs) {
  if (!Number.isInteger(node.docPage)) return true;
  if (docs === 'pages') return node.docPage < DOC_PAGES_MAX;
  if (docs === 'first') return node.docPage === 0;
  return docs !== 'card';
}

/**
 * How much of the page's own text is on paper. `nodes` are the article's text nodes, { text, shown, docPage? },
 * read before the edition touched the page; `paper` is the text of every sheet, in order. `share` is over all of
 * them, as a print of everything must carry; `shownShare` over those the reader saw on screen, as a print of the
 * screen must. A node split over two sheets, with a running head between its halves, counts as found. `docs` is
 * the print's docs option: an embedded document's page it leaves off paper is not looked for (`docPagesLeftOut`
 * counts those nodes). A node with right-to-left letters that is not found in order is looked for in any order
 * (`anyOrder` counts those found so); every other node only in order.
 */
export function coverage(nodes, paper, { docs = null } = {}) {
  const hay = squash(paper);
  let folded = null;
  const all = { chars: 0, onPaper: 0 };
  const shown = { chars: 0, onPaper: 0 };
  let inTwoPieces = 0;
  let docPagesLeftOut = 0;
  let anyOrder = 0;
  const missing = [];
  for (const node of nodes) {
    const needle = squash(node.text);
    if (needle === '') continue;
    if (!docPageOnPaper(node, docs)) {
      docPagesLeftOut += 1;
      continue;
    }
    let found = foundOn(hay, needle);
    if (found === null && RIGHT_TO_LEFT.test(needle)) {
      folded ??= foldLookAlikes(hay);
      if (foundInAnyOrder(folded, foldLookAlikes(needle))) {
        found = 'any-order';
        anyOrder += 1;
      }
    }
    for (const tally of node.shown ? [all, shown] : [all]) {
      tally.chars += needle.length;
      if (found !== null) tally.onPaper += needle.length;
    }
    if (found === 'split') inTwoPieces += 1;
    if (found === null) missing.push(node.text.slice(0, MISSING_CHARS));
  }
  const shareOf = ({ chars, onPaper }) => (chars === 0 ? 1 : Number((onPaper / chars).toFixed(4)));
  return {
    chars: all.chars, onPaper: all.onPaper, share: shareOf(all), shownShare: shareOf(shown), inTwoPieces, anyOrder, docPagesLeftOut,
    missing: missing.length, missingSample: missing.slice(0, MISSING_SAMPLES),
  };
}

/** What the two ways into the edition must agree on for each block of the page, besides its height. */
const BLOCK_FIELDS = Object.freeze(['name', 'sheet', 'spans']);

/**
 * The blocks of an engine's report, { cut, blocks: [{ i, name, sheet, h, spans }] } with h in whole px, or null
 * for no report. `cut`: the report left blocks or lines out to keep its size, so a block one of two reports
 * lacks is not a difference.
 */
export function reportBlocks(report) {
  if (typeof report !== 'string') return null;
  const reading = parseReport(report);
  if (!reading.isReport) return null;
  const cut = !reading.complete || Boolean(reading.end?.cut);
  const blocks = reading.blocks.filter((block) => Number.isInteger(block.i)).map((block) => ({
    i: block.i, name: block.name ?? null, sheet: block.sheet ?? null, h: typeof block.h === 'number' ? Math.round(block.h) : null, spans: block.spans ?? null,
  }));
  return { cut, blocks };
}

/** A block as a line names it: where it starts, how tall it is, how many sheets it spans. */
function blockFacts(block) {
  return block ? { sheet: block.sheet, h: block.h, spans: block.spans } : null;
}

/** The first block, in page order, that the two readings do not agree on, and how many were compared. */
function firstBlockApart(direct, studio) {
  const other = new Map(studio.blocks.map((block) => [block.i, block]));
  const indexes = [...new Set([...direct.blocks.map((block) => block.i), ...studio.blocks.map((block) => block.i)])].sort((a, b) => a - b);
  const mine = new Map(direct.blocks.map((block) => [block.i, block]));
  let compared = 0;
  for (const i of indexes) {
    const a = mine.get(i);
    const b = other.get(i);
    if (!a || !b) {
      if ((!a && direct.cut) || (!b && studio.cut)) continue;
    } else {
      compared += 1;
      const apart = BLOCK_FIELDS.some((field) => a[field] !== b[field])
        || (a.h === null) !== (b.h === null) || Math.abs((a.h ?? 0) - (b.h ?? 0)) > STUDIO_HEIGHT_SLACK_PX;
      if (!apart) continue;
    }
    return { compared, first: { i, name: (a ?? b).name, direct: blockFacts(a), studio: blockFacts(b) } };
  }
  return { compared, first: null };
}

/**
 * The page set up the way the options step sets it up (enter with { studio: true }, then count), held against the
 * print's own run: the sheet count, then block by block the sheet each starts on, its height and the sheets it
 * spans. `direct` and `studio` are { sheets, report } (the count's sheets and the engine's report text);
 * `studio` is null when the check is off, or { error } when that way could not be taken. The line's field:
 * { same, sheets: { direct, studio }, blocks, first }, `blocks` the number compared (null with no reports) and
 * `first` the first block apart with both its readings; null when the check is off.
 */
export function comparePaths(direct, studio) {
  if (studio === null || studio === undefined) return null;
  const sheets = { direct: direct.sheets ?? null, studio: studio.error ? null : studio.sheets ?? null };
  if (studio.error) return { same: false, sheets, blocks: null, first: null, error: studio.error };
  const mine = reportBlocks(direct.report);
  const other = reportBlocks(studio.report);
  const apart = mine === null || other === null ? null : firstBlockApart(mine, other);
  const first = apart === null ? null : apart.first;
  return { same: sheets.direct === sheets.studio && first === null, sheets, blocks: apart === null ? null : apart.compared, first };
}

/** What a PDF printed from the open options step must share with one printed without it: proofStructure.mjs counts them. */
const STRUCTURE_FIELDS = Object.freeze(['sheets', 'bookmarks', 'headings']);

/**
 * A page printed from its open options step, held against the same page printed with no dialog open. `read` is
 * { bare, dialog }, the numbers of the two PDFs (structureOf), or { error } when a step of the check failed, or null
 * where the check was not made for this print. The line's field: { same, sheets, bookmarks, headings }, each number
 * as { bare, dialog }, or { same: false, error }, or null. The check is made for a page with headings, so a PDF
 * without bookmarks and with no dialog open fails it too: held against that one, nothing could be missing.
 */
export function compareDialog(read) {
  if (read === null || read === undefined) return null;
  if (read.error) return { same: false, error: read.error };
  const { bare, dialog } = read;
  if (bare.bookmarks === 0) return { same: false, error: 'the PDF printed with no dialog open has no bookmarks to hold the other against' };
  const same = STRUCTURE_FIELDS.every((field) => bare[field] === dialog[field]);
  return { same, ...Object.fromEntries(STRUCTURE_FIELDS.map((field) => [field, { bare: bare[field], dialog: dialog[field] }])) };
}

/**
 * What a page's state holds that leaving the edition must give back, field for field: the colour mode and its
 * stored choice, the root's attributes, the title, focus and scroll, what is open, and how many nodes and
 * attributes of the edition's own there are (an icon the server drew may carry some before the edition starts).
 */
const RESTORED_KEYS = Object.freeze([
  'theme', 'themeChoice', 'storedTheme', 'root', 'title', 'focus', 'scroll', 'detailsOpen', 'tabPanelsShown',
  'leftoverNodes', 'leftoverAttributes',
]);

/** "a -> b" for a value, short enough for one line. */
function change(before, after) {
  const text = (value) => (typeof value === 'string' ? value : JSON.stringify(value));
  return `${text(before)} -> ${text(after)}`;
}

/**
 * What the restore did not put back: the state before the edition against the state after it left, then a second
 * round (on and off again with nothing between) whose two states must be the same to the letter. The article as
 * first loaded is compared too, but only reported (`sameAsLoaded`): a picture or a diagram that arrived while
 * the proof ran changes it without any fault of the edition.
 */
export function restoreProblems({ before, after, roundBefore, roundAfter }) {
  const problems = RESTORED_KEYS.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((key) => `${key}: ${change(before[key], after[key])}`);
  if (roundBefore.articleHash !== roundAfter.articleHash || roundBefore.articleLength !== roundAfter.articleLength) {
    problems.push(`a second round changed the article: ${roundBefore.articleLength} -> ${roundAfter.articleLength} characters`);
  }
  if (roundBefore.root !== roundAfter.root) problems.push(`a second round changed the root: ${change(roundBefore.root, roundAfter.root)}`);
  const sameAsLoaded = before.articleHash === after.articleHash && before.articleLength === after.articleLength;
  return { pass: problems.length === 0, problems, sameAsLoaded };
}

/**
 * The issues in an engine's report, read by the reader the engine writes it with (diagnostics/format.js): each
 * `issue` line as { code, severity, sheet }, and an `issue` line that cannot be read as the issue
 * `unreadable-issue-line`. Null for no report.
 */
export function issuesOf(report) {
  if (typeof report !== 'string') return null;
  const reading = parseReport(report);
  const issues = reading.issues.map(({ code, severity, sheet }) => ({ code, severity, sheet: sheet ?? null }));
  for (const line of reading.bad) {
    if (line.text.startsWith('issue\t')) issues.push({ code: 'unreadable-issue-line', severity: 'warn', sheet: null });
  }
  return issues;
}

/** Several readings of the issues as one list, each issue once; null when no reading had a report. */
export function joinIssues(...lists) {
  const read = lists.filter(Array.isArray);
  if (read.length === 0) return null;
  const seen = new Set();
  return read.flat().filter(({ code, severity, sheet }) => {
    const key = `${code}|${severity}|${sheet}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The checks one printed page missed, by name. A check that could not be judged is not missed. */
export function missedChecks(line) {
  const missed = {
    count: line.counted === null || line.counted !== line.sheets,
    contents: line.contents.wrong.length > 0,
    shrunk: line.shrink !== null,
    wide: line.tooWide.length > 0,
    restore: !line.restore.pass,
    studio: line.studio !== null && line.studio !== undefined && line.studio.same === false,
    dialog: line.dialog?.same === false,
  };
  return CHECKS.filter((check) => missed[check]);
}

/** The smallest, middle and largest of a list of numbers, or null for none. */
function spread(numbers) {
  if (numbers.length === 0) return null;
  const sorted = [...numbers].sort((a, b) => a - b);
  return { min: sorted[0], median: sorted[Math.floor(sorted.length / 2)], max: sorted.at(-1) };
}

/** "page tone paper variant": which print a line of the summary names. */
export function printName(line) {
  return `${line.page} ${line.tone} ${line.paper} ${line.variant}`;
}

/** Adds up a scan's findings over every printed page. */
function scanTotals(printed) {
  const scans = printed.map((line) => line.scans).filter(Boolean);
  const sum = (pick) => scans.reduce((total, scan) => total + pick(scan), 0);
  return {
    read: scans.length,
    blankSheets: sum((scan) => scan.blankSheets.length),
    earlyBreaks: sum((scan) => scan.earlyBreaks.length),
    earlyBreakPrints: scans.filter((scan) => scan.earlyBreaks.length > 0).length,
    marginInkSheets: sum((scan) => scan.marginInk.length),
    thinLast: scans.filter((scan) => scan.thinLast).length,
    strandedHeadings: sum((scan) => scan.stranded.length),
    headingRuns: sum((scan) => scan.headingRuns),
  };
}

/** The engine's issues over every printed page, by code. */
function issueTotals(printed) {
  const codes = {};
  for (const line of printed) for (const issue of line.engine?.issues ?? []) codes[issue.code] = (codes[issue.code] ?? 0) + 1;
  return codes;
}

/**
 * Every print added up, and the thresholds held against it. `allow` says how many prints may miss each check.
 * A print that failed (an error, a time limit) fails the run whatever the thresholds say.
 */
export function summarize(lines, allow, ms) {
  const printed = lines.filter((line) => line.status === 'printed');
  const failed = lines.filter((line) => line.status === 'failed');
  const missedBy = (check) => printed.filter((line) => line.missed.includes(check));
  const thresholds = Object.fromEntries(CHECKS.map((check) => {
    const missed = missedBy(check).length;
    const allowed = allow[check] ?? 0;
    return [check, { missed, allowed, held: missed <= allowed }];
  }));
  const contents = printed.map((line) => line.contents);
  const add = (pick) => contents.reduce((total, check) => total + pick(check), 0);
  const pass = failed.length === 0 && Object.values(thresholds).every((threshold) => threshold.held);
  return {
    type: 'summary',
    pass,
    prints: lines.length,
    printed: printed.length,
    notPrintable: lines.filter((line) => line.status === 'not-printable').map(printName),
    failed: failed.map((line) => ({ print: printName(line), step: line.error.step, message: line.error.message })),
    sheets: printed.reduce((total, line) => total + line.sheets, 0),
    count: {
      exact: printed.filter((line) => line.countExact).length,
      claimedExact: printed.filter((line) => line.claimedExact).length,
      of: printed.length,
      wrong: printed.filter((line) => !line.countExact).map((line) => ({ print: printName(line), counted: line.counted, sheets: line.sheets })),
    },
    contents: {
      numbered: add((check) => check.numbered),
      checked: add((check) => check.checked),
      right: add((check) => check.right),
      notJudged: add((check) => check.notJudged),
      wrong: printed.filter((line) => line.contents.wrong.length > 0).map((line) => ({ print: printName(line), wrong: line.contents.wrong })),
    },
    text: {
      complete: printed.filter((line) => line.text?.share === 1).length,
      shownComplete: printed.filter((line) => line.text?.shownShare === 1).length,
      of: printed.filter((line) => line.text !== null).length,
      short: printed.filter((line) => line.text !== null && line.text.share < 1)
        .map((line) => ({ print: printName(line), share: line.text.share, shownShare: line.text.shownShare })),
    },
    shrunk: missedBy('shrunk').map((line) => ({ print: printName(line), shrink: line.shrink })),
    wide: missedBy('wide').map((line) => ({ print: printName(line), worst: line.tooWide[0] })),
    notRestored: missedBy('restore').map((line) => ({ print: printName(line), problems: line.restore.problems })),
    studio: {
      checked: printed.filter((line) => line.studio !== null && line.studio !== undefined).length,
      same: printed.filter((line) => line.studio?.same === true).length,
      differ: missedBy('studio').map((line) => ({
        print: printName(line), sheets: line.studio.sheets, first: line.studio.first, ...(line.studio.error ? { error: line.studio.error } : {}),
      })),
    },
    dialog: {
      checked: printed.filter((line) => line.dialog !== null && line.dialog !== undefined).length,
      same: printed.filter((line) => line.dialog?.same === true).length,
      differ: missedBy('dialog').map((line) => {
        const { same, ...apart } = line.dialog;
        return { print: printName(line), ...apart };
      }),
    },
    scans: scanTotals(printed),
    issues: issueTotals(printed),
    ms: { total: ms, perPrint: spread(printed.map((line) => line.ms.total)) },
    thresholds,
  };
}
