#!/usr/bin/env node
/**
 * scripts/print-report.mjs: reads a print edition's diagnostic report, the text file a reader saves from the
 * options step (or what `__pe.report()` gives in the console), and answers from that file alone: the page and
 * the browser, the options that differ from the defaults, the reader's note, the issues by severity, and each
 * flagged part with its sheet, its block and the issues near it. It runs nothing, loads no page, needs no site.
 *
 *     node shared/scripts/print-report.mjs <file>                what it holds, most severe first
 *     node shared/scripts/print-report.mjs <file> --sheet 3      why sheet 3 ends where it does, and what is on it
 *     node shared/scripts/print-report.mjs <file> --block 12     block 12 in full, with its neighbours; a name works too
 *     node shared/scripts/print-report.mjs <file> --replay       the proof command for the same page and options
 *     node shared/scripts/print-report.mjs <file> --json         the same answer as JSON, for a tool
 *
 * Exit codes (lib/exitCodes.mjs): 0 read; 2 usage: no file, an option it does not know, a file that is no
 * report, a sheet or a block the report does not hold. A command line it cannot follow prints the usage text after its
 * sentence; a file or a question the report cannot answer prints the sentence alone. A report cut short is read as far
 * as it goes, and says so.
 *
 * HOW TO CHANGE IT
 *   The format and its reader are diagnostics/format.js in shared/lib/print/: a new field of the report shows
 *   here once a line below prints it. A new question: an option in OPTIONS and USAGE, a function that answers
 *   it with plain data and one that writes that data as lines, both called from answerOf. What a sheet's ending
 *   means: ENDINGS. What an issue's code means: shared/lib/README.md, Read a diagnostic report.
 */

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parseReport } from '../lib/print/diagnostics/format.js';
import { EXIT, ScriptError, runScript } from './lib/exitCodes.mjs';
import { counted, shellWord } from './lib/phrases.mjs';

export const USAGE = [
  'Usage: node shared/scripts/print-report.mjs <file> [options]',
  'Reads a print edition report and answers from it alone. With no option: the page, the browser, the options',
  'that differ from the defaults, the note, the issues by severity and each flagged part.',
  '  --sheet <n>        why sheet n ends where it does, the blocks on it, its issues and the sheets beside it',
  '  --block <i|name>   one block in full: its record, its style, its issues, the forms that touched it',
  '                     and its neighbours. A name, or a part of one that only one block has, works too',
  '  --replay           the proof command that prints the same page with the same options',
  '  --json             the answer as JSON',
  '  --help             this list',
].join('\n');

const OPTIONS = Object.freeze({
  sheet: { type: 'string' },
  block: { type: 'string' },
  replay: { type: 'boolean' },
  json: { type: 'boolean' },
  help: { type: 'boolean' },
});

const WHOLE_NUMBER = /^\d+$/;

/** How many blocks on each side of one count as near it. */
const NEAR = 3;

/** The most issues printed beside a flag. */
const NEAR_MOST = 5;

/** The options the proof sets from its own axes (lib/print/proofOptions.mjs), never through --options. */
const AXES = Object.freeze(['tone', 'paper', 'pin']);

/** The options a report without text cannot give back: they hold the page's ids or its tab labels. */
const PAGE_WORD_OPTIONS = Object.freeze(['tabsOff', 'sections', 'turned', 'pages']);

/** What each way a sheet can end means (detectors.js, sheetEnding). */
const ENDINGS = Object.freeze({
  end: 'the last sheet',
  split: 'a block runs on from it to the next sheet',
  flow: 'it was full: the next block did not fit in what was left',
  forced: 'a break rule starts the next block on a new sheet',
  keep: 'the next block is held whole, or with the block before it, and did not fit in what was left',
  nofit: 'the next block cannot break and did not fit in what was left',
  hole: 'the next block did not fit, and left a hole here',
  landscape: 'the next block is on a landscape sheet',
});

/** What an edition that is off had measured (diagnostics/report.js, env.measure). */
const EDITION_OFF = Object.freeze({
  last: ' (the sheets and blocks below are the last stay\'s, from before it was left; nothing the laid-out page shows: no shrunk, wrapped-code, clipped, fits or styles)',
  none: ' and NOTHING MEASURED: no sheets, no block placed, no issue of the layout',
});

/** A browser's name and version from its user agent, most specific first. */
const BROWSERS = Object.freeze([
  ['Edge', /Edg\/([\d.]+)/],
  ['Firefox', /Firefox\/([\d.]+)/],
  ['Headless Chrome', /HeadlessChrome\/([\d.]+)/],
  ['Chrome', /Chrome\/([\d.]+)/],
  ['Safari', /Version\/([\d.]+).*Safari/],
]);

/** A command line it cannot follow: the sentence, then the usage text. */
function usageError(sentence) {
  return new ScriptError(`${sentence}\n${USAGE}`, EXIT.USAGE);
}

/** A file or a question the report cannot answer (no report, no such sheet or block): one sentence, the same exit code. */
function answerError(sentence) {
  return new ScriptError(sentence, EXIT.USAGE);
}

/** The share a browser zoom may be off 1 and still read as 100% (diagnostics/detectors.js LIMIT.zoom). */
const ZOOM_SLACK = 0.05;

/** True for a report whose env line has `measure` (and with it a trusted zoom and the faces' own font states). */
function newerEnv(env) {
  return typeof env.measure === 'string';
}

/**
 * The zoom a report's env line can be trusted for, or null. Older reports wrote the window's outer
 * width against its inner one as the zoom, also where a headless window or a side panel made them
 * differ; only a pixel ratio that is no whole number confirmed it.
 */
function trustedZoom(env) {
  if (typeof env.zoom !== 'number') return null;
  if (newerEnv(env)) return env.zoom;
  return Math.abs(env.zoom - 1) <= ZOOM_SLACK || !Number.isInteger(env.dpr) ? env.zoom : null;
}

/**
 * Whether the page's fonts were ready, as far as the report can tell: true, false (faces still
 * loading, named in env.fontsLoading), or null. Older reports wrote the font set's own status,
 * which also reads 'loading' while Chrome swaps a face with nothing to wait for: their false is
 * not known.
 */
function fontsState(env) {
  if (newerEnv(env) || env.fontsReady === true) return typeof env.fontsReady === 'boolean' ? env.fontsReady : null;
  return null;
}

/** The command line as { file, sheet, block, replay, json } or { help }; a usage error for anything else. */
export function readArgs(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  } catch (error) {
    throw usageError(error.message);
  }
  const { values, positionals } = parsed;
  if (values.help) return { help: true };
  if (positionals.length !== 1) throw usageError(positionals.length === 0 ? 'Name the report file.' : `Name one report file, not ${positionals.length}.`);
  const asked = ['sheet', 'block', 'replay'].filter((key) => values[key] !== undefined);
  if (asked.length > 1) throw usageError(`Ask one question at a time: ${asked.map((key) => `--${key}`).join(' or ')}.`);
  if (values.sheet !== undefined && !WHOLE_NUMBER.test(values.sheet)) throw usageError(`--sheet takes a sheet's number, and reads ${values.sheet}.`);
  return {
    file: positionals[0],
    sheet: values.sheet === undefined ? null : Number(values.sheet),
    block: values.block ?? null,
    replay: values.replay === true,
    json: values.json === true,
  };
}

/** The report in a file, read back; a usage error for a file that cannot be read or is no report. */
export function readReport(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    throw answerError(`${file} cannot be read: ${error.code ?? error.message}.`);
  }
  const reading = parseReport(text);
  if (!reading.isReport) throw answerError(`${file} is no print edition report: its first line is not "# print-edition-report <version>".`);
  return reading;
}

/** The block with index i, or null. */
function blockAt(reading, i) {
  return Number.isInteger(i) ? reading.blocks.find((block) => block.i === i) ?? null : null;
}

/** How far an issue is from a block (0: it names the block), or NEAR + 1 for one on the same sheet; null when far. */
function distanceTo(issue, block, sheet) {
  if (Number.isInteger(block) && Array.isArray(issue.blocks) && issue.blocks.length > 0) {
    const nearest = Math.min(...issue.blocks.map((i) => Math.abs(i - block)));
    if (nearest <= NEAR) return nearest;
  }
  return Number.isInteger(sheet) && issueOnSheet(issue, sheet) ? NEAR + 1 : null;
}

/** True for an issue on sheet n: its sheet, or one of the sheets of the block it is somewhere in (lastSheet). */
function issueOnSheet(issue, n) {
  return Number.isInteger(issue.sheet) && issue.sheet <= n && n <= (Number.isInteger(issue.lastSheet) ? issue.lastSheet : issue.sheet);
}

/** The issues near a flagged part, nearest first, each with its distance in blocks. */
function nearIssues(reading, { block, sheet }) {
  return reading.issues
    .map((issue) => ({ ...issue, distance: distanceTo(issue, block, sheet) }))
    .filter((issue) => issue.distance !== null)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, NEAR_MOST);
}

/** A browser's name and version, from its user agent. */
function browserOf(agent) {
  for (const [name, pattern] of BROWSERS) {
    const match = pattern.exec(agent ?? '');
    if (match) return `${name} ${match[1]}`;
  }
  return agent ? 'an unknown browser' : null;
}

/** The answer with no option: what a reader of the report wants first. */
export function overview(reading) {
  const env = reading.env ?? {};
  const options = reading.options ?? {};
  return {
    file: { version: reading.version, complete: reading.complete, cut: reading.end?.cut ?? null, unread: reading.bad.length, unknown: reading.other.length },
    page: { permalink: reading.page?.permalink ?? env.url ?? null, kind: reading.page?.kind ?? null, blocks: reading.blocks.length, headings: reading.page?.headings ?? null },
    browser: {
      name: browserOf(env.userAgent), engine: env.engine ?? null, exactCount: env.exactCount ?? null, viewport: env.viewport ?? null,
      zoom: trustedZoom(env), dpr: env.dpr ?? null, lang: env.lang ?? null, colorMode: env.colorMode ?? null, fontsReady: fontsState(env),
      fontsLoading: env.fontsLoading ?? [],
    },
    edition: {
      entered: env.entered ?? null, measure: env.measure ?? null, studio: env.studio ?? null, sheets: env.sheets ?? null, paper: env.paper ?? null, pin: env.pin ?? null,
      textArea: env.textArea ?? null, rounds: env.rounds ?? null, converged: env.converged ?? null, shrink: env.shrink ?? null,
      feature: env.feature ?? null, buildId: env.buildId ?? null, pageText: env.pageText ?? null,
    },
    changed: (options.changed ?? []).map((key) => ({ key, value: options.effective?.[key] ?? null, default: options.defaults?.[key] ?? null })),
    note: reading.note?.text ?? null,
    issues: reading.issues,
    flags: reading.flags.map((flag) => ({ ...flag, record: blockAt(reading, flag.block), near: nearIssues(reading, flag) })),
    console: reading.console,
  };
}

/** True for a block with a part on sheet n. */
function onSheet(block, n) {
  return Number.isInteger(block.sheet) && block.sheet <= n && n <= block.sheet + Math.max(1, block.spans ?? 1) - 1;
}

/** The answer to --sheet n: why it ends where it does, what is on it, its issues and the sheets beside it. */
export function sheetView(reading, n) {
  const sheet = reading.sheets.find((one) => one.n === n);
  if (!sheet) {
    throw answerError(reading.sheets.length === 0
      ? 'The report holds no sheets: the edition had not counted them when it was made.'
      : `The report holds sheets 1 to ${reading.sheets.length}, not ${n}.`);
  }
  return {
    sheet,
    of: reading.sheets.length,
    height: reading.env?.textArea?.[1] ?? null,
    ending: { why: sheet.why ?? null, means: ENDINGS[sheet.why] ?? null, next: blockAt(reading, sheet.next), chain: (sheet.chain ?? []).map((i) => blockAt(reading, i)).filter(Boolean) },
    blocks: reading.blocks.filter((block) => onSheet(block, n)),
    issues: reading.issues.filter((issue) => issueOnSheet(issue, n)),
    before: reading.sheets.find((one) => one.n === n - 1) ?? null,
    after: reading.sheets.find((one) => one.n === n + 1) ?? null,
  };
}

/** The block a --block names: its index, its name, or a part of a name only one block has. */
function findBlock(reading, wanted) {
  const text = String(wanted).trim();
  const { blocks } = reading;
  if (WHOLE_NUMBER.test(text)) {
    const found = blockAt(reading, Number(text));
    if (found) return found;
    throw answerError(blocks.length === 0 ? 'The report holds no blocks.' : `The report holds no block ${text}: its blocks run from ${blocks[0].i} to ${blocks[blocks.length - 1].i}.`);
  }
  const exact = blocks.find((block) => block.name === text);
  if (exact) return exact;
  const named = blocks.filter((block) => typeof block.name === 'string' && block.name.includes(text));
  if (named.length === 1) return named[0];
  if (named.length === 0) {
    // A part that takes no room (a picture left out) is no block, but an issue may name it.
    const issue = reading.issues.find((one) => typeof one.data?.el === 'string' && one.data.el.includes(text));
    const where = issue ? `; the issue ${issue.code} names ${issue.data.el}${Number.isInteger(issue.sheet) ? `, on sheet ${issue.sheet}` : ''} (see the issues)` : '';
    throw answerError(`No block of the report has ${text} in its name${where}.`);
  }
  const some = named.slice(0, NEAR_MOST).map((block) => `${block.i} ${block.name}`).join(', ');
  throw answerError(`${counted(named.length, 'block')} have ${text} in their name: ${some}${named.length > NEAR_MOST ? ', …' : ''}. Name one by its number.`);
}

/**
 * The option that decides what a form does with a part (the engine's forms read these keys), so
 * --block says why a part is as it is on paper: a part left closed is closed by `details`.
 */
const FORM_OPTION = { details: 'details', tabs: 'tabs', animation: 'anim', video: 'video', document: 'docs' };

/** The option of a form's item as --block shows it: { key, value, changed }, or null for a form no option decides. */
function formOption(reading, form) {
  const key = FORM_OPTION[form];
  const effective = reading.options?.effective;
  if (!key || !effective || !(key in effective)) return null;
  return { key, value: effective[key], changed: (reading.options.changed ?? []).includes(key) };
}

/** The facts of a step's data about one element: every object in it whose `el` is that name, less the name. */
function stepFacts(data, name, depth = 0) {
  if (!data || typeof data !== 'object' || depth > 3) return [];
  if (Array.isArray(data)) return data.flatMap((one) => stepFacts(one, name, depth + 1));
  if (data.el === name) return [Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'el'))];
  return Object.values(data).flatMap((one) => stepFacts(one, name, depth + 1));
}

/** The answer to --block: the block's record, its style, its issues, flags and forms, and its neighbours. */
export function blockView(reading, wanted) {
  const block = findBlock(reading, wanted);
  const names = (issue) => (Array.isArray(issue.blocks) && issue.blocks.includes(block.i)) || issue.data?.el === block.name;
  return {
    block,
    of: reading.blocks.length,
    styles: reading.styles.filter((style) => style.block === block.i),
    issues: reading.issues.filter(names),
    flags: reading.flags.filter((flag) => flag.block === block.i),
    forms: reading.forms.flatMap((form) => (form.items ?? []).filter((item) => item.block === block.i).map((item) => ({ form: form.id, ...item, option: formOption(reading, form.id) }))),
    steps: block.name ? reading.steps.flatMap((step) => stepFacts(step.data, block.name).map((facts) => ({ step: step.name, facts }))) : [],
    neighbours: reading.blocks.filter((other) => Math.abs(other.i - block.i) <= NEAR),
  };
}

/** The answer to --replay: the proof command for the same page and options, and what it had to leave out. */
export function replayView(reading) {
  const effective = reading.options?.effective;
  const page = reading.page?.permalink ?? reading.env?.url;
  if (!effective || !page) throw answerError('The report holds no options or no page, so there is nothing to replay.');
  const changed = (reading.options.changed ?? []).filter((key) => !AXES.includes(key));
  const left = reading.env?.pageText === false ? changed.filter((key) => PAGE_WORD_OPTIONS.includes(key)) : [];
  const extra = Object.fromEntries(changed.filter((key) => !left.includes(key)).map((key) => [key, effective[key]]));
  const values = { '--pages': page, '--tones': effective.tone, '--papers': effective.paper, '--pin': effective.pin, '--presets': '', '--options': JSON.stringify(extra) };
  const command = ['npm run shared:print-proof --', ...Object.entries(values).map(([flag, value]) => `${flag} ${shellWord(String(value))}`)].join(' ');
  return { command, left };
}

/* ------------------------------------------------------------------ the answers as lines */

/** A value as short text. */
function plain(value) {
  if (Array.isArray(value)) return value.map(plain).join(' ');
  if (value !== null && typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** An issue on one line: severity, code, where, the element, the rest of its data. */
function issueLine(issue) {
  const { el, ...rest } = issue.data ?? {};
  const blocks = Array.isArray(issue.blocks) && issue.blocks.length > 0 ? `${issue.blocks.length > 1 ? 'blocks' : 'block'} ${issue.blocks.join(', ')}` : null;
  const parts = [
    `${issue.severity.padEnd(5)} ${issue.code}${issue.count > 1 ? ` (${issue.count} times)` : ''}`,
    Number.isInteger(issue.sheet) ? (issue.lastSheet > issue.sheet ? `somewhere on sheets ${issue.sheet} to ${issue.lastSheet}` : `sheet ${issue.sheet}`) : null,
    blocks,
    el ?? null,
    Object.entries(rest).map(([key, value]) => `${key} ${plain(value)}`).join(', ') || null,
  ];
  return parts.filter(Boolean).join('  ');
}

/** How a block was fitted, in words. */
function fitWords(fit) {
  return [fit.kind, fit.pt !== undefined ? `${fit.pt} pt` : null, fit.scale !== undefined ? `at ${fit.scale}` : null].filter(Boolean).join(' ');
}

/** A block on one line: index, tag, name, sheet, box, why, fit and the start of its text. */
function blockLine(block, mark = ' ') {
  const last = Number.isInteger(block.sheet) && block.spans > 1 ? `-${block.sheet + block.spans - 1}` : '';
  const parts = [
    `${mark}${String(block.i).padStart(4)}`,
    block.tag,
    block.name,
    Number.isInteger(block.sheet) ? `sheet ${block.sheet}${last}` : 'no sheet',
    block.w !== undefined ? `at ${block.x ?? 0},${block.y ?? 0} ${block.w}x${block.h}` : null,
    block.why ?? null,
    block.fit ? `fit ${fitWords(block.fit)}` : null,
    block.text ? `"${block.text}"` : null,
  ];
  return parts.filter(Boolean).join('  ');
}

/** A sheet on one line: how full, its blocks and how it ends. */
function sheetLine(sheet, height) {
  const share = height ? ` (${Math.round((sheet.free / height) * 100)}% empty)` : '';
  return `sheet ${sheet.n}: used ${sheet.used} px, free ${sheet.free} px${share}, blocks ${sheet.first} to ${sheet.last}, ends: ${sheet.why ?? 'not known'}${sheet.landscape ? ', landscape' : ''}`;
}

/** Lines under a heading, or "none". */
function headed(title, lines) {
  return [title, ...(lines.length > 0 ? lines.map((line) => `  ${line}`) : ['  none'])];
}

/** The default answer as lines. */
function overviewLines(answer) {
  const { file, page, browser, edition, changed, note, issues, flags } = answer;
  const state = file.complete ? 'complete' : 'CUT SHORT: the end line is missing or does not add up, so lines are missing';
  const extra = [file.cut ? `left out when made: ${plain(file.cut)}` : null, file.unread ? `${counted(file.unread, 'line')} it cannot read` : null,
    file.unknown ? `${counted(file.unknown, 'line')} of a later kind` : null].filter(Boolean);
  const severities = ['error', 'warn', 'info'].map((level) => [level, issues.filter((issue) => issue.severity === level).length]).filter(([, n]) => n > 0);
  const lines = [
    `Report    version ${file.version}, ${state}${extra.length > 0 ? `; ${extra.join('; ')}` : ''}`,
    `Page      ${page.permalink ?? 'not named'} (${page.kind ?? 'kind not known'}), ${counted(page.blocks, 'block')}${page.headings !== null ? `, ${counted(page.headings, 'heading')}` : ''}`,
    `Browser   ${browser.name ?? 'not known'} (${browser.engine ?? '?'}, count ${browser.exactCount ? 'exact' : 'approximate'}), window ${plain(browser.viewport ?? '?')}, zoom ${browser.zoom ?? 'not known'}, dpr ${browser.dpr ?? '?'}, ${browser.lang ?? '?'}, mode ${browser.colorMode ?? '?'}${browser.fontsReady === false ? `, fonts still loading: ${browser.fontsLoading.join(', ') || 'faces not named'}` : ''}`,
    `Edition   ${edition.entered ? `on${edition.studio ? ' in the options step' : ''}` : `off${EDITION_OFF[edition.measure] ?? ''}`}${edition.sheets !== null ? `, ${counted(edition.sheets, 'sheet')}` : ''}, ${edition.paper ?? '?'} ${edition.pin === 'off' ? 'not pinned' : 'pinned'}, text area ${plain(edition.textArea ?? '?')}${edition.rounds !== null ? `, settled in ${counted(edition.rounds, 'round')}${edition.converged === false ? ' WITHOUT AGREEING' : ''}` : ''}${edition.shrink > 1 ? `, every sheet shrunk by ${edition.shrink}` : ''}${edition.pageText === false ? ', no page text' : ''}`,
    `Options   ${changed.length === 0 ? 'every one at its default' : changed.map(({ key, value, default: was }) => `${key} ${plain(value)} (default ${plain(was)})`).join(', ')}`,
  ];
  if (note) lines.push(`Note      ${note}`);
  lines.push(`Issues    ${severities.length === 0 ? 'none' : severities.map(([level, n]) => `${n} ${level}`).join(', ')}`, ...issues.map((issue) => `  ${issueLine(issue)}`));
  lines.push(`Flags     ${flags.length === 0 ? 'none' : flags.length}`);
  flags.forEach((flag, k) => {
    const where = flag.record ? blockLine(flag.record).trim() : `${flag.name ?? 'a part'}: no block of the page`;
    lines.push(`  ${k + 1}. ${where}${flag.at ? `  (clicked at ${plain(flag.at)})` : ''}`);
    for (const issue of flag.near) lines.push(`       ${issue.distance === 0 ? 'here' : issue.distance > NEAR ? 'same sheet' : `${issue.distance} away`}: ${issueLine(issue)}`);
  });
  const seen = answer.console;
  if (seen.length > 0) lines.push(...headed(`Console   ${counted(seen.length, 'entry')}`, seen.map((entry) => [entry.level, entry.kind, entry.what, entry.status, entry.text, entry.src, entry.blocked && `refused ${entry.blocked}`, entry.directive].filter((part) => part !== undefined && part !== null).join('  '))));
  lines.push('More      --sheet <n>, --block <i|name>, --replay, --json');
  return lines;
}

/** The --sheet answer as lines. */
function sheetLines(answer) {
  const { sheet, of, height, ending } = answer;
  const chain = ending.chain.length > 1 ? `, with ${ending.chain.slice(1).map((block) => `${block.i} ${block.name}`).join(', ')}` : '';
  const lines = [
    `Sheet ${sheet.n} of ${of}: used ${sheet.used} px, free ${sheet.free} px${height ? ` of ${height} (${Math.round((sheet.free / height) * 100)}% empty)` : ''}, blocks ${sheet.first} to ${sheet.last}${sheet.landscape ? ', landscape' : ''}`,
    `Why it ends: ${ending.why ?? 'not known'}${ending.means ? `, ${ending.means}` : ''}`,
  ];
  if (ending.next) lines.push(`Next block: ${ending.next.i} ${ending.next.name} (${ending.next.tag}), opens sheet ${sheet.n + 1}${chain}`);
  if (sheet.hole) lines.push(`Hole: ${plain(sheet.hole)}`);
  lines.push(...headed('Blocks on it', answer.blocks.map((block) => blockLine(block).trim())));
  lines.push(...headed('Issues on it', answer.issues.map(issueLine)));
  lines.push(...headed('Beside it', [answer.before, answer.after].filter(Boolean).map((one) => sheetLine(one, height))));
  return lines;
}

/** The --block answer as lines. */
function blockLines(answer) {
  const { block } = answer;
  const facts = [
    Number.isInteger(block.sheet) ? `sheet ${block.sheet}${block.spans > 1 ? ` to ${block.sheet + block.spans - 1}` : ''}` : 'no sheet',
    block.w !== undefined ? `at x ${block.x ?? 0}, y ${block.y ?? 0}, ${block.w} x ${block.h} px` : null,
    block.why ? `starts there: ${block.why}` : null,
    block.fit ? `fitted: ${fitWords(block.fit)}` : null,
    block.form ? `form ${block.form}` : null,
    Number.isInteger(block.keepWith) ? `kept with ${block.keepWith}` : null,
  ].filter(Boolean);
  const lines = [`Block ${block.i} of ${answer.of}: ${block.name} (${block.tag}${block.cls ? `, class ${block.cls}` : ''})`, `  ${facts.join('; ')}`];
  if (block.text) lines.push(`  text "${block.text}"`);
  const styles = answer.styles.flatMap((style) => [
    Object.entries(style.computed ?? {}).map(([key, value]) => `${key} ${value}`).join(', '),
    ...(style.ancestors ?? []).map(({ name, ...rest }) => `in ${name}: ${Object.entries(rest).map(([key, value]) => `${key} ${value}`).join(', ')}`),
  ]);
  lines.push(...headed('Style', styles));
  lines.push(...headed('Issues naming it', answer.issues.map(issueLine)));
  lines.push(...headed('Flags on it', answer.flags.map((flag) => `flagged${flag.at ? ` at ${plain(flag.at)}` : ''}`)));
  const formFacts = (item) => [
    ...Object.entries(item).filter(([key]) => !['form', 'block', 'el', 'option'].includes(key)).map(([key, value]) => `${key} ${plain(value)}`),
    ...(item.option ? [`as the option ${item.option.key} ${plain(item.option.value)} says (${item.option.changed ? 'changed' : 'its default'})`] : []),
  ];
  lines.push(...headed('Forms that touched it', answer.forms.map((item) => `${item.form}: ${formFacts(item).join(', ')}`)));
  lines.push(...headed('Steps that name it', (answer.steps ?? []).map(({ step, facts }) => `${step}: ${Object.entries(facts).map(([key, value]) => `${key} ${plain(value)}`).join(', ')}`)));
  lines.push(...headed('Neighbours', answer.neighbours.map((other) => blockLine(other, other.i === block.i ? '>' : ' '))));
  return lines;
}

/** The --replay answer as lines. */
function replayLines(answer) {
  const lines = [answer.command];
  if (answer.left.length > 0) lines.push(`# left out: ${answer.left.join(', ')}; a report without page text does not hold their values`);
  return lines;
}

/** The answer to the question the arguments ask, as data and as lines. */
export function answerOf(reading, args) {
  if (args.sheet !== null) {
    const answer = sheetView(reading, args.sheet);
    return { answer, lines: sheetLines(answer) };
  }
  if (args.block !== null) {
    const answer = blockView(reading, args.block);
    return { answer, lines: blockLines(answer) };
  }
  if (args.replay) {
    const answer = replayView(reading);
    return { answer, lines: replayLines(answer) };
  }
  const answer = overview(reading);
  return { answer, lines: overviewLines(answer) };
}

/** The script's entry point. */
async function main() {
  const args = readArgs(process.argv.slice(2));
  if (args.help) {
    console.log(USAGE);
    return EXIT.OK;
  }
  const { answer, lines } = answerOf(readReport(args.file), args);
  console.log(args.json ? JSON.stringify(answer, null, 2) : lines.join('\n'));
  return EXIT.OK;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runScript(main);
}
