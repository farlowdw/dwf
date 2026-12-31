/**
 * scripts/lib/print/proofAgainst.mjs: what --against finds: this run's prints held against an earlier run's, print by
 * print, so a change to the print edition reads as the list of the prints it moved. An earlier run is what it left in
 * its out folder: a line per print, and the summary, which names its Chrome and its display scale.
 *
 * Two lines are one print when page, tone, paper and variant are the same (and, for a print --options asked for, the
 * options). FACTS are what they are compared by: numbers, true or false, and the word for how the print went, never
 * words of a page, so what is found on a private site may be shown. A fact that either run did not read (an older proof
 * counted no cut boxes, a site without pdfjs-dist has no scans) is left out and named, never taken for the same. A
 * print that only one of the runs has is on the list too: it may be a page that stopped printing. One that neither run
 * printed, such as a page the site switches off, has a status and no other fact: it is counted apart from the same.
 *
 * Nothing here is a failure: a fix is allowed to move prints. What fails a run is proofJudge.mjs's.
 *
 * HOW TO CHANGE IT
 *   Another fact: a line in FACTS, the path of its field in a print's line (proofRun.mjs > printedLine), with a test in
 *   __tests__/proofAgainst.test.mjs. A field that can hold words of a page never goes in. What the two runs say of
 *   themselves and may differ in: RUN_FACTS. The times added up: TIMES. The wording: againstWords.
 */

import fs from 'node:fs';
import path from 'node:path';
import { EXIT, ScriptError } from '../exitCodes.mjs';
import { capped, counted } from '../phrases.mjs';
import { printName } from './proofJudge.mjs';
import { LINES_FILE, SUMMARY_FILE } from './proofSettings.mjs';

/** What two prints are compared by, each as the path of its field in a print's line. */
export const FACTS = Object.freeze([
  'status', 'sheets', 'counted', 'count.rounds', 'count.converged', 'text.chars', 'text.onPaper', 'text.share',
  'contents.numbered', 'contents.right', 'scans.headings', 'scans.lastUsed', 'scans.blankSheets', 'scans.earlyBreaks',
  'scans.thinLast', 'studio.blocks', 'studio.same', 'restore.pass', 'boxes.cut', 'boxes.frames',
]);

/** The times added up over the prints both runs made, in ms: the engine's own of its count, then the proof's steps. */
const TIMES = Object.freeze(['count.ms', 'ms.count', 'ms.enter', 'ms.settle', 'ms.pdf', 'ms.studio', 'ms.total']);

/** What a run's summary says of the run itself that can move a print, by the word a person reads. */
const RUN_FACTS = Object.freeze({
  Chrome: (run) => run.chrome,
  // A proof that wrote no scale down had no option for one: its Chrome was at 1.
  'display scale': (run) => run.scale ?? 1,
  'pdfjs-dist': (run) => run.pdfjs ?? 'none',
  pin: (run) => run.pin,
  offline: (run) => run.offline,
});

const MS_PER_S = 1000;

/** What a run says of itself in its summary, or null: a run that was stopped wrote none. */
function runOf(folder) {
  const file = path.join(folder, SUMMARY_FILE);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).run ?? null;
  } catch {
    throw new ScriptError(`--against: ${file} is not JSON, so it is no run's summary. Nothing was printed.`, EXIT.USAGE);
  }
}

/** An earlier run as its out folder holds it: { folder, lines, run }. A file that is not a run's is a usage error. */
export function readRun(folder) {
  const file = path.join(folder, LINES_FILE);
  const lines = fs.readFileSync(file, 'utf8').split('\n').flatMap((text, index) => {
    if (text.trim() === '') return [];
    try {
      return [JSON.parse(text)];
    } catch {
      throw new ScriptError(`--against: line ${index + 1} of ${file} is not JSON, so it is no print's line. Nothing was printed.`, EXIT.USAGE);
    }
  }).filter((line) => line?.type === 'print');
  if (lines.length === 0) throw new ScriptError(`--against: ${file} holds no print. Nothing was printed.`, EXIT.USAGE);
  return { folder, lines, run: runOf(folder) };
}

/** Which print a line is, in words that are its key too. The options stand in it only for a print --options asked for. */
function keyOf(line) {
  const options = Object.keys(line.options ?? {}).length === 0 ? '' : ` ${JSON.stringify(line.options)}`;
  return `${printName(line)}${options}`;
}

/** The value at a path of a line, undefined where a part of the path is not there. */
function valueAt(line, fieldPath) {
  return fieldPath.split('.').reduce((value, name) => (value === null || value === undefined ? undefined : value[name]), line);
}

/** One fact of a line, undefined when its run did not read it. Contents numbers no PDF was read for were not judged. */
function factOf(line, fact) {
  return fact === 'contents.right' && line.contents?.judged === false ? undefined : valueAt(line, fact);
}

/** Whether a line is of a print that gave a PDF. */
function isPrinted(line) {
  return line.status === 'printed';
}

/** Two lines of one print: { apart: { fact: [earlier, now] }, notRead: [fact] }. A print that gave no PDF has a status alone. */
function comparePrint(before, after) {
  const apart = {};
  const notRead = [];
  for (const fact of isPrinted(before) && isPrinted(after) ? FACTS : ['status']) {
    const pair = [factOf(before, fact), factOf(after, fact)];
    if (pair.includes(undefined)) notRead.push(fact);
    else if (JSON.stringify(pair[0]) !== JSON.stringify(pair[1])) apart[fact] = pair;
  }
  return { apart, notRead };
}

/** What both runs say of themselves, and not the same: [{ what, earlier, now }]; null when the earlier one says nothing. */
function runsApart(earlier, now) {
  if (earlier === null) return null;
  return Object.entries(RUN_FACTS).map(([what, read]) => ({ what, earlier: read(earlier), now: read(now) }))
    .filter((pair) => pair.earlier !== undefined && pair.now !== undefined && pair.earlier !== pair.now);
}

/**
 * Each of TIMES, and the sheets, added up over the pairs of lines that both hold a number, to a whole one:
 * { path: { earlier, now } }.
 */
function sumsOf(pairs, paths) {
  const sums = {};
  for (const name of paths) {
    const numbers = pairs.map((pair) => pair.map((line) => valueAt(line, name))).filter((pair) => pair.every(Number.isFinite));
    const sumOf = (run) => Math.round(numbers.reduce((sum, pair) => sum + pair[run], 0));
    if (numbers.length > 0) sums[name] = { earlier: sumOf(0), now: sumOf(1) };
  }
  return sums;
}

/**
 * This run against an earlier one, each as { lines, run } (`run`: what its summary says of it, or null). `toRead` is
 * true when a print is apart or only one of the two has it. Of the `both` prints that the two runs have, `notPrinted`
 * gave a PDF in neither, and `same` counts the others that are alike in every fact both read. `notRead` says on how
 * many prints a fact was left out, by fact.
 */
export function compareRuns(earlier, now) {
  const before = new Map(earlier.lines.map((line) => [keyOf(line), line]));
  const after = new Map(now.lines.map((line) => [keyOf(line), line]));
  const both = [...before.keys()].filter((key) => after.has(key)).sort();
  const apart = [];
  const notRead = {};
  let notPrinted = 0;
  let same = 0;
  for (const print of both) {
    const pair = [before.get(print), after.get(print)];
    const found = comparePrint(...pair);
    const isApart = Object.keys(found.apart).length > 0;
    if (isApart) apart.push({ print, facts: found.apart });
    if (!pair.some(isPrinted)) notPrinted += 1;
    else if (!isApart) same += 1;
    for (const fact of found.notRead) notRead[fact] = (notRead[fact] ?? 0) + 1;
  }
  const onlyEarlier = [...before.keys()].filter((key) => !after.has(key)).sort();
  const onlyNow = [...after.keys()].filter((key) => !before.has(key)).sort();
  const pairs = both.map((key) => [before.get(key), after.get(key)]);
  return {
    toRead: apart.length + onlyEarlier.length + onlyNow.length > 0,
    earlier: { folder: earlier.folder ?? null, prints: before.size, run: earlier.run },
    now: { folder: now.folder ?? null, prints: after.size, run: now.run },
    both: both.length, notPrinted, same, apart, onlyEarlier, onlyNow, notRead,
    runsApart: runsApart(earlier.run, now.run),
    sums: sumsOf(pairs, ['sheets', ...TIMES]),
  };
}

/** "count.ms 12.3 s -> 12.1 s (-1.6 %)" for the sums of one time. */
function timeWords(name, { earlier, now }) {
  const seconds = (ms) => `${(ms / MS_PER_S).toFixed(1)} s`;
  const change = earlier === 0 ? '' : ` (${now >= earlier ? '+' : ''}${(((now - earlier) / earlier) * 100).toFixed(1)} %)`;
  return `${name} ${seconds(earlier)} -> ${seconds(now)}${change}`;
}

/** The last line: whether every print is the same, or how many are to be read. The prints neither run made are named apart. */
function verdictWords({ both, notPrinted, same, apart, onlyEarlier, onlyNow, notRead, toRead }) {
  const facts = Object.keys(notRead).length === 0 ? `all ${FACTS.length} facts` : 'every fact both runs read';
  const others = notPrinted === 0 ? '' : `, ${notPrinted} not printed in either run`;
  const start = `against the earlier run: ${same} of ${counted(both - notPrinted, 'print')} the same in ${facts}${others}`;
  if (!toRead) return start;
  return `${start}. A list to read: ${apart.length} apart, ${onlyEarlier.length} only in the earlier run, ${onlyNow.length} only in this one`;
}

/** "sheets 12 -> 13, counted 12 -> 13" for the facts one print is apart in. */
function factWords(facts) {
  const value = (fact) => (typeof fact === 'string' ? fact : JSON.stringify(fact));
  return Object.entries(facts).map(([fact, [was, is]]) => `${fact} ${value(was)} -> ${value(is)}`).join(', ');
}

/** "boxes.cut, boxes.frames on 72 prints" for the facts left out, those left out on as many prints together. */
function notReadWords(notRead) {
  const byCount = new Map();
  for (const [fact, prints] of Object.entries(notRead)) byCount.set(prints, [...(byCount.get(prints) ?? []), fact]);
  return [...byCount].map(([prints, facts]) => `${facts.join(', ')} on ${counted(prints, 'print')}`).join('; ');
}

/** A line that names the prints only one of the runs has, or none. */
function onlyWords(whose, prints) {
  return prints.length === 0 ? [] : [`  only ${whose} has ${counted(prints.length, 'print')}: ${capped(prints).join('; ')}`];
}

/** What was found, in plain lines for the person watching: the prints apart, those only one run has, the times, the verdict last. */
export function againstWords(found) {
  const { earlier, apart, onlyEarlier, onlyNow, notRead, sums } = found;
  const { sheets, ...times } = sums;
  const ofRuns = found.runsApart === null
    ? [`the earlier run has no ${SUMMARY_FILE}, so its Chrome and its display scale are not known`]
    : found.runsApart.map(({ what, ...pair }) => `the two runs differ in ${what}: ${pair.earlier} then, ${pair.now} now`);
  return [
    `held against ${earlier.folder}, ${counted(earlier.prints, 'print')}:`,
    ...apart.map(({ print, facts }) => `  ${print}: ${factWords(facts)}`),
    ...onlyWords('the earlier run', onlyEarlier),
    ...onlyWords('this run', onlyNow),
    ...ofRuns,
    ...(Object.keys(notRead).length === 0 ? [] : [`not compared, because not read by both runs: ${notReadWords(notRead)}`]),
    ...(sheets === undefined ? [] : [`over the prints both runs made: sheets ${sheets.earlier} -> ${sheets.now}`]),
    ...(Object.keys(times).length === 0 ? [] : [`  times: ${Object.entries(times).map(([name, sum]) => timeWords(name, sum)).join(', ')}`]),
    verdictWords(found),
  ];
}
