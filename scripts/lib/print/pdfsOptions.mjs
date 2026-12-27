/**
 * scripts/lib/print/pdfsOptions.mjs: the options of `shared:print-pdfs`, read and checked into one plan before
 * anything starts. What the PDFs look like is the site's to say (the print plugin's pdfs option, pdfsSite.mjs);
 * these options say only where the build is, which of its pages to print, how fast, and how safely. Every
 * mistake here is a usage error that names the option and prints the usage.
 *
 * HOW TO CHANGE IT
 *   A new option: a line in OPTIONS and in USAGE, its reading in resolvePdfs, and a test in
 *   scripts/__tests__/print-pdfs.test.mjs. The limits it defaults to: RUN_LIMIT_MINUTES, MAX_JOBS, and the proof's
 *   own (proofSettings.mjs) for every step of a page.
 */

import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { WORD_FILE_SHOWN } from '../../check-public.mjs';
import { portsInRange } from '../compareServers.mjs';
import { LOCK_WAIT_SECONDS } from '../compareSettings.mjs';
import { EXIT, ScriptError } from '../exitCodes.mjs';
import { WORD_LIST_FROM_HOME } from '../settings.mjs';
import { onlyTest } from './proofOptions.mjs';

/** The options, by their names after --. */
const OPTIONS = Object.freeze({
  build: { type: 'string' },
  url: { type: 'string' },
  only: { type: 'string' },
  limit: { type: 'string' },
  jobs: { type: 'string' },
  offline: { type: 'boolean' },
  'even-if-off': { type: 'boolean' },
  'word-file': { type: 'string' },
  'allow-missing-word-file': { type: 'boolean' },
  'run-limit': { type: 'string' },
  ports: { type: 'string' },
  'lock-wait': { type: 'string' },
  'pdfjs-from': { type: 'string' },
  help: { type: 'boolean' },
});

/** Every option as typed, for refuseNpmKeptOptions and the help's test. */
export const FLAGS = Object.freeze(Object.keys(OPTIONS).map((name) => `--${name}`));

/** The most pages at a time: each is a tab of one Chrome, laying out and printing at once. */
const MAX_JOBS = 8;

/** The whole run's limit, in minutes, unless --run-limit says otherwise. Each page has its own (proofSettings.mjs). */
export const RUN_LIMIT_MINUTES = 240;

export const USAGE = [
  'Usage: npm run shared:print-pdfs -- [options]',
  'After a build: prints the edition of every printable page to <build>/<dir>/<page>.pdf, in headless Chrome and never',
  'to a printer, checks each PDF\'s text against the word list, and writes <build>/<dir>/manifest.json. The print',
  'plugin\'s pdfs option decides: off makes nothing; its dir, paper, preset and options shape the PDFs.',
  '  --build <folder>            the built site, printed and written into. Default: build',
  '  --url <origin>              a server already serving that build; --build then lists the pages and takes the PDFs',
  '  --only <pattern>[,...]      keep pages that match a pattern; * matches anything, the rest letter for letter',
  '  --limit <n>                 keep the first n pages',
  `  --jobs <n>                  pages at a time, each in its own tab of one Chrome, 1 to ${MAX_JOBS}. Default: 1`,
  '  --offline                   refuse every request that leaves this machine (use it for a private site)',
  '  --even-if-off               print although the pdfs option is off: a trial run',
  `  --word-file <file>          the word list the PDFs' text is checked against. Default: ${WORD_FILE_SHOWN}`,
  '  --allow-missing-word-file   print when there is no word list; the word check is then not made',
  `  --run-limit <minutes>       stop starting pages after this long. Default: ${RUN_LIMIT_MINUTES}`,
  '  --ports <from>-<to>         serve on these ports. Default: a free port the system picks',
  `  --lock-wait <seconds>       how long to wait for the sweep lock. Default: ${LOCK_WAIT_SECONDS}`,
  '  --pdfjs-from <folder>       read pdfjs-dist from this folder\'s node_modules. Default: the site\'s',
  '  --help                      this list',
  'Output: one JSON line per page on stdout, then one summary line. Exit 3 when a page failed or a PDF held a listed',
  'word (that PDF is not kept), 0 when every page has its PDF. The other exit codes are in scripts/lib/exitCodes.mjs.',
].join('\n');

const DEFAULT_BUILD = 'build';
const WEB_ORIGIN = /^https?:\/\/[^/]+$/;
const DIGITS = /^\d+$/;
const MS_PER_MINUTE = 60_000;

function usageError(message) {
  return new ScriptError(`${message}\n${USAGE}`, EXIT.USAGE);
}

/** The options as { build, url, evenIfOff, ... }, or a usage error for anything else. */
export function parsePdfsArgs(argv) {
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: OPTIONS, strict: true, allowPositionals: false }));
  } catch (error) {
    throw usageError(`${error.message.split('\n')[0]}`);
  }
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), value]));
}

/** --only as the proof reads it, its refusal in this command's usage. */
function onlyOf(text) {
  try {
    return onlyTest(text);
  } catch (error) {
    throw usageError(error.message.split('\n')[0]);
  }
}

/** A whole number from `min` to `max`, or a usage error that names the option. */
function countOf(flag, text, min, max = Infinity) {
  const number = DIGITS.test(text) ? Number(text) : NaN;
  if (!(number >= min && number <= max)) {
    throw usageError(`${flag} wants a whole number from ${min}${max === Infinity ? '' : ` to ${max}`}, and reads ${text}.`);
  }
  return number;
}

/** Everything a run needs from its arguments, or a usage error before anything starts. */
export function resolvePdfs(root, args) {
  if (args.url !== undefined && !WEB_ORIGIN.test(args.url)) throw usageError(`--url wants an origin such as http://127.0.0.1:4100, and reads ${args.url}.`);
  if (args.url !== undefined && args.ports !== undefined) throw usageError('--ports says where to serve, and with --url nothing is served here.');
  const build = path.resolve(root, args.build ?? DEFAULT_BUILD);
  const wordFile = args.wordFile === undefined ? path.join(os.homedir(), WORD_LIST_FROM_HOME) : path.resolve(root, args.wordFile);
  return {
    build,
    source: args.url === undefined ? { folder: build } : { url: args.url, folder: build },
    only: onlyOf(args.only),
    limit: args.limit === undefined ? null : countOf('--limit', args.limit, 1),
    jobs: args.jobs === undefined ? 1 : countOf('--jobs', args.jobs, 1, MAX_JOBS),
    offline: args.offline === true,
    evenIfOff: args.evenIfOff === true,
    words: { wordFile, wordFileShown: args.wordFile ?? WORD_FILE_SHOWN, allowMissingWordFile: args.allowMissingWordFile === true },
    runLimitMs: (args.runLimit === undefined ? RUN_LIMIT_MINUTES : countOf('--run-limit', args.runLimit, 1)) * MS_PER_MINUTE,
    ports: args.ports === undefined ? undefined : portsInRange(args.ports),
    lockWait: args.lockWait === undefined ? LOCK_WAIT_SECONDS : countOf('--lock-wait', args.lockWait, 0),
    pdfjsFrom: args.pdfjsFrom === undefined ? root : path.resolve(root, args.pdfjsFrom),
  };
}
