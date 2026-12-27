/**
 * scripts/lib/print/pdfsManifest.mjs: the folder of ready-made PDFs inside a build, and its manifest.json, the
 * contract with the options step: it offers a page's PDF for download when the manifest lists the page.
 *
 * THE MANIFEST, <build>/<dir>/manifest.json
 *   {
 *     "version": 1,                          this shape; a change a reader would trip on moves it
 *     "made": "2026-12-15T10:00:00.000Z",    when it was last written: a run writes it after every page
 *     "chrome": "Chrome/156.0.8078.74",      the browser that printed the PDFs, as it names itself
 *     "pages": [                             sorted by path; a page is listed only while its PDF is there and
 *       {                                      passed both checks (pdfsCheck.mjs)
 *         "path": "/docs/intro",             the page, as its build folder spells it: decoded, no trailing slash
 *         "permalink": "/docs/intro",        the page's permalink, from its canonical link: baseUrl included, decoded
 *         "address": "/pdf/docs/intro.pdf",  the PDF's address on the site: baseUrl, dir, the path percent-encoded
 *         "bytes": 123456,
 *         "sheets": 4,                       the PDF's pages
 *         "preset": "complete",              the presets the options amount to, as the engine names them (one, or
 *                                            several joined by "+": "screen+compact"), or null where none holds
 *         "options": { "tone": "light", ... }, the options the edition printed with, the site's defaults applied
 *         "engine": "0.1.0",                 the engine's version (null from the prototype's handle)
 *         "sha256": "9f2c..."                of the file
 *       }
 *     ]
 *   }
 *   A reader finds its page's entry by `permalink`, both sides through rules.js's normalisePath (the lists the
 *   site's print rules read are permalinks too), and offers `address`.
 *
 * THE FOLDER
 *   This command alone writes in <build>/<dir>: one PDF per printable page, <dir>/<path>.pdf (the home page is
 *   index.pdf), and the manifest. A file there that the manifest does not list is someone else's (a folder of the
 *   site's static/ of the same name, say): the run refuses before it prints, and deletes nothing. A listed PDF
 *   whose page no longer prints, or whose file was changed, is deleted; so is a page's PDF when the page's new print
 *   failed or held a listed word. The manifest is written again after every page, through a .part file, so the
 *   folder and the manifest agree after a stop too. A page's new print that is the same print as the file there
 *   (samePrint) leaves the file as it is.
 *
 * HOW TO CHANGE IT
 *   A new field of a page: pageEntry, the shape above, and MANIFEST_VERSION when a reader must know. Where a
 *   page's PDF goes: pdfPathOf and addressOf, together.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MANIFEST_FILE, MANIFEST_VERSION } from '../../../lib/print/pdfs.js';
import { EXIT, ScriptError } from '../exitCodes.mjs';

/** The manifest's file and shape: the options step reads them, so shared/lib/print/pdfs.js holds both. */
export { MANIFEST_FILE, MANIFEST_VERSION };

/** The manifest is written here first, then renamed over the old one. */
const PART_FILE = `${MANIFEST_FILE}.part`;

const PDF_EXTENSION = '.pdf';

/** "docs/intro.pdf" for /docs/intro, "index.pdf" for /: where a page's PDF goes under the folder. */
export function pdfPathOf(page) {
  const parts = page.split('/').filter(Boolean);
  return `${parts.length === 0 ? 'index' : parts.join('/')}${PDF_EXTENSION}`;
}

/** The PDF's address on the site: "/pdf/docs/intro.pdf" for baseUrl /, dir pdf and /docs/intro. */
export function addressOf(baseUrl, dir, page) {
  const encoded = pdfPathOf(page).split('/').map(encodeURIComponent).join('/');
  return `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}${dir}/${encoded}`;
}

export function sha256Of(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

/** A page's line in the manifest. */
export function pageEntry({ page, permalink, address, bytes, sheets, preset, options, engine }) {
  return {
    path: page, permalink: permalink ?? page, address, bytes: bytes.length, sheets, preset: preset ?? null, options, engine: engine ?? null,
    sha256: sha256Of(bytes),
  };
}

/** The manifest in a folder, or null when there is none. One that cannot be read is a refusal. */
export function readManifest(folder) {
  const file = path.join(folder, MANIFEST_FILE);
  if (!fs.existsSync(file)) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (manifest.version !== MANIFEST_VERSION || !Array.isArray(manifest.pages)) throw new Error(`it is not version ${MANIFEST_VERSION} of the shape`);
    return manifest;
  } catch (error) {
    throw new ScriptError(`${file} cannot be read (${error.message}), so which files there are this command's is not known. ` +
      'Nothing was printed. Delete the folder if it is this command\'s, or name another dir in the pdfs option.', EXIT.REFUSED);
  }
}

/** Every file under a folder, as paths relative to it with / between parts. */
export function filesUnder(folder) {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() || entry.isSymbolicLink())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
}

/** The files under the folder that the manifest does not list, and that are not the manifest's own. */
export function strangersIn(folder, manifest) {
  const ours = new Set([MANIFEST_FILE, PART_FILE, ...(manifest?.pages ?? []).map((entry) => pdfPathOf(entry.path))]);
  return filesUnder(folder).filter((file) => !ours.has(file));
}

/** Deletes a page's PDF when it is there. */
export function deletePdf(folder, page) {
  fs.rmSync(path.join(folder, pdfPathOf(page)), { force: true });
}

/**
 * The previous run's lines that still hold, as a Map from path: the page still prints, its PDF is there, and the
 * file is the one the line describes. Every other line's PDF is deleted. `deleted` counts those.
 */
export function stillGood(folder, manifest, printable) {
  const prints = new Set(printable);
  const kept = new Map();
  let deleted = 0;
  for (const entry of manifest?.pages ?? []) {
    const file = path.join(folder, pdfPathOf(entry.path));
    const intact = prints.has(entry.path) && fs.existsSync(file) && sha256Of(fs.readFileSync(file)) === entry.sha256;
    if (intact) {
      kept.set(entry.path, entry);
    } else if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
      deleted += 1;
    }
  }
  return { kept, deleted };
}

/**
 * What two prints of one page in one Chrome differ in, apart from a page that draws itself differently each time
 * (measured on the lab's builds, Chrome 156; the PDFs have no /ID):
 *   - the two dates Chrome writes into the document information from the clock;
 *   - the names of tagged structure elements that others point at (a table's header cells, "node" and 8 digits,
 *     with the /Headers of its cells and the ID tree), which Chrome takes from its own count of the page's DOM
 *     nodes, and that count depends on the order the page's scripts ran in.
 */
const CLOCK_DATES = /\/(CreationDate|ModDate) \(D:[0-9Z+\-']*\)/g;
const NODE_NAMES = /node\d{8,}/g;

/** A PDF's bytes with the clock's dates blanked and the node names renamed in the order they first appear. */
function printOf(bytes) {
  const names = new Map();
  return Buffer.from(bytes).toString('latin1')
    .replace(CLOCK_DATES, (whole) => '0'.repeat(whole.length))
    .replace(NODE_NAMES, (name) => {
      if (!names.has(name)) names.set(name, `node${String(names.size).padStart(8, '0')}`);
      return names.get(name);
    });
}

/**
 * True when two PDFs are one print: the same bytes once the clock's dates are set aside and the node names are
 * renamed the same way in both, so each points where the other's does.
 */
export function samePrint(one, other) {
  return one.length === other.length && printOf(one) === printOf(other);
}

/**
 * Writes a page's PDF where it belongs, unless the file there is the same print (samePrint): then the old file
 * stays, so a second run on the same build rewrites only the PDFs of pages that drew differently. Returns
 * { bytes, unchanged }, `bytes` being what the file now holds.
 */
export function writePdf(folder, page, bytes) {
  const file = path.join(folder, pdfPathOf(page));
  if (fs.existsSync(file)) {
    const old = fs.readFileSync(file);
    if (samePrint(old, bytes)) return { bytes: old, unchanged: true };
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
  return { bytes, unchanged: false };
}

/** The manifest's text for these lines. */
export function manifestText({ made, chrome, entries }) {
  const pages = [...entries.values()].sort((a, b) => (a.path < b.path ? -1 : Number(a.path > b.path)));
  return `${JSON.stringify({ version: MANIFEST_VERSION, made, chrome, pages }, null, 2)}\n`;
}

/** Writes the manifest through its .part file, so a reader never meets half of one. */
export function writeManifest(folder, text) {
  fs.mkdirSync(folder, { recursive: true });
  const part = path.join(folder, PART_FILE);
  fs.writeFileSync(part, text);
  fs.renameSync(part, path.join(folder, MANIFEST_FILE));
}

/** Removes the folders under `folder` that hold nothing, deepest first, and the folder itself when it is empty. */
export function removeEmptyFolders(folder) {
  if (!fs.existsSync(folder)) return;
  const folders = fs.readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isDirectory()).map((entry) => path.join(entry.parentPath, entry.name))
    .sort((a, b) => b.length - a.length);
  for (const dir of [...folders, folder]) {
    if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  }
}
