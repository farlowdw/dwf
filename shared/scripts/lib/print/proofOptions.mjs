/**
 * scripts/lib/print/proofOptions.mjs: the options of `shared:print-proof`, read and checked before anything
 * starts. parseProofArgs reads argv; resolveProof turns that into a plan: where the pages come from, which
 * prints to make, the thresholds. Every mistake here is a usage error that names the option.
 *
 * HOW TO CHANGE IT
 *   A new option gets a line in VALUE_FLAGS or SWITCHES, a line in USAGE, and its reading in resolveProof.
 *   Its test goes in scripts/__tests__/print-proof.test.mjs. The numbers it defaults to: proofSettings.mjs. The
 *   checks --allow can name: CHECKS (proofSettings.mjs).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isSameFolder } from '../checkout.mjs';
import { portsInRange } from '../compareServers.mjs';
import { LOCK_WAIT_SECONDS } from '../compareSettings.mjs';
import { EXIT, ScriptError } from '../exitCodes.mjs';
import { AGAINST_FILE, CHECKS, DEFAULT_PRESETS, LINES_FILE, PAPERS, PIN_MODES, SCALES, TONES } from './proofSettings.mjs';

export const HELP_FLAG = '--help';

const VALUE_FLAGS = Object.freeze({
  '--build': 'build',
  '--url': 'url',
  '--inject': 'inject',
  '--pages': 'pages',
  '--pages-file': 'pagesFile',
  '--only': 'only',
  '--limit': 'limit',
  '--tones': 'tones',
  '--papers': 'papers',
  '--presets': 'presets',
  '--options': 'options',
  '--pin': 'pin',
  '--scale': 'scale',
  '--allow': 'allow',
  '--against': 'against',
  '--out': 'out',
  '--jobs': 'jobs',
  '--ports': 'ports',
  '--lock-wait': 'lockWait',
  '--pdfjs-from': 'pdfjsFrom',
});

const SWITCHES = Object.freeze({
  '--offline': 'offline',
  '--no-studio-path': 'noStudioPath',
  '--no-dialog-print': 'noDialogPrint',
  [HELP_FLAG]: 'help',
});

/** Every option, for refuseNpmKeptOptions. */
export const FLAGS = Object.freeze([...Object.keys(VALUE_FLAGS), ...Object.keys(SWITCHES)]);

export const USAGE = [
  'Usage: npm run shared:print-proof -- [options]',
  'Prints every printable page of a build as the print edition, to PDF in headless Chrome, and checks each PDF.',
  '  --build <folder>         the built site. Default: build',
  '  --url <origin>           a server already serving that build; --build then only lists its pages',
  '  --inject <script>        serve through an inject harness: node <script> --build <folder> --site <site> --port <n>',
  '  --pages /a,/b            these pages. Default: every page the build marks as a doc, a blog post or an MDX page',
  '  --pages-file <file>      these pages, one per line',
  '  --only <pattern>[,...]   keep pages that match a pattern; * matches anything, the rest letter for letter',
  '  --limit <n>              keep the first n pages',
  `  --tones <list>           ${TONES.join(',')} or one of them. Default: both`,
  `  --papers <list>          ${Object.keys(PAPERS).join(',')} or one of them. Default: both`,
  `  --presets <list>         the edition's presets to print. Default: ${DEFAULT_PRESETS.join(',')}; '' prints only --options`,
  '  --options <json>         one more print per object: {"ink":"gray"} or [{...},{...}]; tone, paper and pin are axes',
  `  --pin <on|off>           on: the edition pins the paper, Chrome prefers its CSS size. off: the paper goes to the`,
  '                           PDF call and the pin is off, as the prototype\'s baseline was made. Default: on',
  `  --scale <n>              the display scale Chrome lays pages out at: ${SCALES.join(', ')}. 2 is a dense screen's. A blank page`,
  '                           shows that it took hold before the first print, and the run stops when not. Default: 1',
  `  --allow <check>=<n>,...  prints that may miss a check before the run fails. Checks: ${CHECKS.join(', ')}. Default: 0`,
  '  --against <folder>       the --out folder of an earlier run: say which prints are not what they were there, fact by',
  `                           fact, and which only one of the two runs has. Also in <out>/${AGAINST_FILE}. Any at all: exit 8`,
  '  --out <folder>           where the PDFs, prints.jsonl and summary.json go. Default: a new temp folder',
  '  --jobs <n>               pages at a time, each in its own tab of one browser. Default: 1',
  '  --offline                refuse every request that leaves this machine (required for a private site)',
  '  --no-studio-path         leave out the check that the page set up the way the options step sets it up',
  '                           (enter with { studio: true }, count) breaks as the print did, block by block. The',
  '                           check costs one more setup and count per print: about a quarter more time (ten',
  '                           pages, one preset: 69 s against 87 s), half again on the longest of them',
  '  --no-dialog-print        leave out the check that a page printed from its open options step gives a PDF with the',
  '                           sheets, the bookmarks and the heading tags of one printed with no dialog open. The check',
  '                           is made once for each kind of page (doc, post, page), on the first with a heading, and',
  '                           costs 1.3 to 3.9 s each time (pages of 1 to 17 sheets). An --inject harness has no options',
  '                           step, so with it the check is left out',
  '  --ports <from>-<to>      serve on these ports. Default: a free port the system picks',
  `  --lock-wait <seconds>    how long to wait for the sweep lock. Default: ${LOCK_WAIT_SECONDS}`,
  '  --pdfjs-from <folder>    read pdfjs-dist from this folder\'s node_modules. Default: the site\'s',
  '  --help                   this list',
  'Output: one JSON line per print on stdout, then one summary line. Exit 3 when a threshold is missed or a print',
  'failed, else 8 when --against found something to read, else 0. The other exit codes are in scripts/lib/exitCodes.mjs.',
].join('\n');

const DEFAULT_BUILD = 'build';
const OUT_FOLDER = 'docusaurus-shared-print-proof';
const WEB_ORIGIN = /^https?:\/\/[^/]+$/;
const WHOLE_NUMBER = /^\d+$/;
const PRESET_NAME = /^[A-Za-z][\w-]*$/;

/** The most pages at a time: each is a tab of one browser, laying out and printing at once. */
const MAX_JOBS = 8;

/** The options each print sets itself from the run's axes, each with the option that sets it; --options may not. */
const AXIS_OPTIONS = Object.freeze({ tone: '--tones', paper: '--papers', pin: '--pin' });

function usageError(message) {
  return new ScriptError(`${message}\n${USAGE}`, EXIT.USAGE);
}

/** The options as { build, url, ... }, or a usage error for anything else, even a name every object has (constructor). */
export function parseProofArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (Object.hasOwn(SWITCHES, flag)) {
      args[SWITCHES[flag]] = true;
    } else if (!Object.hasOwn(VALUE_FLAGS, flag)) {
      throw usageError(`Unknown option ${flag}.`);
    } else {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) throw usageError(`${flag} needs a value.`);
      args[VALUE_FLAGS[flag]] = value;
      index += 1;
    }
  }
  return args;
}

/** "a,b" as ['a', 'b'], spaces and empty pieces left out. */
function listOf(text) {
  return text.split(',').map((piece) => piece.trim()).filter(Boolean);
}

/** A list where every piece is one of `allowed`, or the default. */
function choicesOf(flag, text, allowed, fallback) {
  if (text === undefined) return [...fallback];
  const picked = listOf(text);
  const unknown = picked.filter((piece) => !allowed.includes(piece));
  if (picked.length === 0 || unknown.length > 0) {
    throw usageError(`${flag} takes ${allowed.join(', ')}, and reads ${text}.`);
  }
  return [...new Set(picked)];
}

/** --pin: one of PIN_MODES, on by default. */
function pinOf(text) {
  if (text === undefined) return 'on';
  if (!PIN_MODES.includes(text)) throw usageError(`--pin takes ${PIN_MODES.join(' or ')}, and reads ${text}.`);
  return text;
}

/** --scale: one of SCALES, 1 by default. */
function scaleOf(text) {
  if (text === undefined) return 1;
  const scale = SCALES.find((one) => String(one) === text);
  if (scale === undefined) throw usageError(`--scale takes ${SCALES.join(', ')}, and reads ${text}.`);
  return scale;
}

/** --against: the out folder of an earlier run, which holds its lines, or null. This run's own would write over them. */
function againstOf(root, text, out) {
  if (text === undefined) return null;
  const folder = path.resolve(root, text);
  if (!fs.existsSync(path.join(folder, LINES_FILE))) {
    throw usageError(`--against names ${folder}, which holds no ${LINES_FILE}: give the folder an earlier run had as its --out.`);
  }
  if (isSameFolder(folder, out)) throw usageError(`--against and --out are one folder, ${folder}, so this run would write over the earlier one.`);
  return folder;
}

function wholeNumberOf(flag, text, { min = 0, max = Infinity } = {}) {
  const number = WHOLE_NUMBER.test(text) ? Number(text) : NaN;
  if (!(number >= min && number <= max)) {
    const range = max === Infinity ? `a whole number from ${min}` : `a whole number from ${min} to ${max}`;
    throw usageError(`${flag} wants ${range}, and reads ${text}.`);
  }
  return number;
}

/** A page path starts with / and holds no origin, query or fragment. */
function checkedPage(page, where) {
  if (!page.startsWith('/') || /[?#\s]/.test(page)) {
    throw usageError(`A page is a path that starts with /, and ${where} holds ${page}.`);
  }
  return page;
}

/** The pages --pages and --pages-file name, in order, once each; null when neither is given. */
export function namedPages(root, args) {
  if (args.pages === undefined && args.pagesFile === undefined) return null;
  const named = args.pages === undefined ? [] : listOf(args.pages).map((page) => checkedPage(page, '--pages'));
  if (args.pagesFile !== undefined) {
    const file = path.resolve(root, args.pagesFile);
    if (!fs.existsSync(file)) throw usageError(`--pages-file names ${file}, which is not there.`);
    const lines = fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim());
    named.push(...lines.filter((line) => line !== '' && !line.startsWith('#')).map((line) => checkedPage(line, file)));
  }
  if (named.length === 0) throw usageError('--pages and --pages-file name no page.');
  return [...new Set(named)];
}

/** --only as one test of a path: a pattern matches the whole path, and * matches any run of characters. */
export function onlyTest(text) {
  if (text === undefined) return null;
  const patterns = listOf(text);
  if (patterns.length === 0) throw usageError('--only names no pattern.');
  const sources = patterns.map((pattern) => pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*'));
  const matcher = new RegExp(`^(?:${sources.join('|')})$`);
  return (page) => matcher.test(page);
}

/**
 * The extra prints --options asks for: each object is one print beside the presets, labelled options-1 and on.
 * The axes are not options: a tone, a paper or a pin in an object is a usage error that names the option to use.
 */
export function variantsOf(presetsText, optionsText) {
  const presets = presetsText === undefined ? [...DEFAULT_PRESETS] : listOf(presetsText);
  const badPreset = presets.find((name) => !PRESET_NAME.test(name));
  if (badPreset !== undefined) throw usageError(`--presets takes names, and reads ${badPreset}.`);
  const variants = [...new Set(presets)].map((preset) => ({ label: preset, preset, options: {} }));
  if (optionsText !== undefined) {
    let parsed;
    try {
      parsed = JSON.parse(optionsText);
    } catch (error) {
      throw usageError(`--options is not JSON: ${error.message}.`);
    }
    const objects = Array.isArray(parsed) ? parsed : [parsed];
    const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
    if (objects.length === 0 || !objects.every(isObject)) throw usageError('--options wants an object or a list of objects.');
    for (const [index, options] of objects.entries()) {
      const axis = Object.keys(AXIS_OPTIONS).find((key) => Object.hasOwn(options, key));
      if (axis !== undefined) throw usageError(`--options sets ${axis}, which is an axis of the run: use ${AXIS_OPTIONS[axis]}.`);
      variants.push({ label: `options-${index + 1}`, preset: null, options });
    }
  }
  if (variants.length === 0) throw usageError('--presets is empty and --options names nothing: there is nothing to print.');
  return variants;
}

/** --allow as { count: 0, contents: 0, ... }: how many prints may miss each check. */
export function allowancesOf(text) {
  const allow = Object.fromEntries(CHECKS.map((check) => [check, 0]));
  if (text === undefined) return allow;
  for (const pair of listOf(text)) {
    const [check, count, extra] = pair.split('=');
    if (!CHECKS.includes(check) || count === undefined || extra !== undefined) {
      throw usageError(`--allow takes <check>=<prints> with a check of ${CHECKS.join(', ')}, and reads ${pair}.`);
    }
    allow[check] = wholeNumberOf('--allow', count);
  }
  return allow;
}

/** A folder the site's git never sees, unique to this run. */
function defaultOut(root) {
  const stamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  return path.join(os.tmpdir(), OUT_FOLDER, `${path.basename(root)}-${stamp}-${process.pid}`);
}

/** Where the pages are served: { url }, { inject, folder } or { folder }. */
function sourceOf(root, args) {
  if (args.url !== undefined && args.inject !== undefined) throw usageError('Give --url or --inject, not both.');
  const folder = path.resolve(root, args.build ?? DEFAULT_BUILD);
  if (args.url !== undefined) {
    if (!WEB_ORIGIN.test(args.url)) throw usageError(`--url wants an origin such as http://127.0.0.1:4100, and reads ${args.url}.`);
    if (args.ports !== undefined) throw usageError('--ports says where to serve, and with --url nothing is served here.');
    return { url: args.url, folder };
  }
  if (args.inject !== undefined) {
    const inject = path.resolve(root, args.inject);
    if (!fs.existsSync(inject)) throw usageError(`--inject names ${inject}, which is not there.`);
    return { inject, folder };
  }
  return { folder };
}

/** Everything a run needs from its arguments, or a usage error before anything starts. */
export function resolveProof(root, args) {
  const source = sourceOf(root, args);
  const pdfjsFrom = args.pdfjsFrom === undefined ? root : path.resolve(root, args.pdfjsFrom);
  if (!fs.existsSync(pdfjsFrom)) throw usageError(`--pdfjs-from names ${pdfjsFrom}, which is not there.`);
  const out = path.resolve(root, args.out ?? defaultOut(root));
  return {
    source,
    pages: namedPages(root, args),
    only: onlyTest(args.only),
    limit: args.limit === undefined ? null : wholeNumberOf('--limit', args.limit, { min: 1 }),
    tones: choicesOf('--tones', args.tones, TONES, TONES),
    papers: choicesOf('--papers', args.papers, Object.keys(PAPERS), Object.keys(PAPERS)),
    variants: variantsOf(args.presets, args.options),
    pin: pinOf(args.pin),
    scale: scaleOf(args.scale),
    allow: allowancesOf(args.allow),
    against: againstOf(root, args.against, out),
    out,
    jobs: args.jobs === undefined ? 1 : wholeNumberOf('--jobs', args.jobs, { min: 1, max: MAX_JOBS }),
    offline: args.offline === true,
    studioPath: args.noStudioPath !== true,
    dialogPrint: args.noDialogPrint !== true && source.inject === undefined,
    ports: args.ports === undefined ? undefined : portsInRange(args.ports),
    lockWait: args.lockWait === undefined ? LOCK_WAIT_SECONDS : wholeNumberOf('--lock-wait', args.lockWait),
    pdfjsFrom,
  };
}
