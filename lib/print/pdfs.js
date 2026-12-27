/**
 * pdfs.js: the ready-made PDFs (the owner's decision 24) in one place for all who read them. The rules of the
 * print plugin's `pdfs` option, which the plugin applies when the site builds (shared/plugins/print/index.js)
 * and shared:print-pdfs applies before it prints (shared/scripts/lib/print/pdfsSite.mjs > pdfsSettings); what
 * the browser is given of it; and the lookup of a page's PDF in the manifest that command writes (its shape is
 * in the header of shared/scripts/lib/print/pdfsManifest.mjs, which takes MANIFEST_FILE and MANIFEST_VERSION
 * from here). Plain ES, no import but the edition's own options: Node loads it at build time, the options step
 * in the browser. __tests__/pdfs.test.mjs covers it.
 *
 * THE OPTION (readPdfs)
 *   false (the default) makes nothing; true makes them with every default; an object sets any of
 *   PDFS_DEFAULTS' keys: dir, a folder under the build (pdf); paper, one of the edition's papers (letter);
 *   preset, a name the edition's PRESETS may hold, or null (complete); options, the edition's options over the
 *   preset, never tone or paper ({}). A PDF is always printed in PDF_TONE.
 *
 * WHAT THE BROWSER IS GIVEN (clientPdfs)
 *   false, or { dir }: the options step finds the manifest at <baseUrl><dir>/manifest.json (manifestAddress).
 *
 * THE LOOKUP
 *   findReadyPdf(win, ...) is what the options step calls when it opens: the manifest is fetched once per
 *   window (loadManifest keeps the answer, a failure as null, so no later opening asks again), and the page's
 *   entry is the one whose permalink equals the page's, both through rules.js's normalisePath, which the
 *   caller hands in (the engine imports nothing of the shell). An entry is offered only when it reads right:
 *   the manifest's version, an address inside the PDFs' own folder, whole numbers of sheets and bytes.
 *   Anything else, a failed fetch included, is null, quietly: no error, nothing in the console.
 *
 * HOW TO CHANGE IT
 *   What the option may set: PDFS_DEFAULTS and readPdfs (every message names the option and the rule; the
 *   command's tests in shared/scripts/__tests__/print-pdfs.test.mjs read them too). What the browser gets:
 *   clientPdfs, and the reading of it in Studio/Studio.jsx. A new field of the manifest a reader needs: pdfFor,
 *   and MANIFEST_VERSION when an older reader would trip on it.
 */

import { optionOf } from './options.js';

/** The manifest's file in the PDFs' folder, and the shape this reader knows (pdfsManifest.mjs writes both). */
export const MANIFEST_FILE = 'manifest.json';
export const MANIFEST_VERSION = 1;

/** What the pdfs option may set, with the value each takes when it is left out. */
export const PDFS_DEFAULTS = Object.freeze({
	dir: 'pdf',
	paper: 'letter',
	preset: 'complete',
	options: Object.freeze({}),
});

/** A ready-made PDF is printed light, whatever the option says. */
export const PDF_TONE = 'light';

/** How the option is named in every message. */
const SUBJECT = 'The print plugin\'s pdfs option';

/** A folder under the build: plain names, one or more, no dots alone. */
const DIR_PART = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** A preset is a name the edition's PRESETS may hold; whether it does is the edition's to say. */
const PRESET_NAME = /^[A-Za-z][\w-]*$/;

/** The end of every PDF's address (pdfsManifest.mjs > pdfPathOf). */
const PDF_ENDING = '.pdf';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const holds = (record, key) => Object.prototype.hasOwnProperty.call(record, key);
const isCount = (value) => Number.isInteger(value) && value > 0;

/**
 * The pdfs option read: { settings, problem }. settings is null when the option is off, else { dir, paper,
 * preset, options } with the defaults filled in; problem is null, or a sentence that names the option and the
 * rule it breaks (settings is then null).
 */
export function readPdfs(option) {
	const refused = (problem) => ({ settings: null, problem });
	if (option === undefined || option === false) return { settings: null, problem: null };
	if (option === true) return { settings: { ...PDFS_DEFAULTS, options: {} }, problem: null };
	if (!isObject(option)) return refused(`${SUBJECT} is true, false or an object, and reads ${JSON.stringify(option)}.`);
	const unknown = Object.keys(option).filter((key) => !holds(PDFS_DEFAULTS, key));
	if (unknown.length > 0) return refused(`${SUBJECT} has no key ${unknown.join(', ')}: it takes ${Object.keys(PDFS_DEFAULTS).join(', ')}.`);
	const settings = { ...PDFS_DEFAULTS, ...option };
	const parts = typeof settings.dir === 'string' ? settings.dir.split('/') : [];
	if (parts.length === 0 || !parts.every((part) => DIR_PART.test(part))) {
		return refused(`${SUBJECT}: dir is a folder under the build, such as pdf, and reads ${JSON.stringify(settings.dir)}.`);
	}
	const papers = optionOf('paper').values;
	if (!papers.includes(settings.paper)) return refused(`${SUBJECT}: paper is ${papers.join(' or ')}, and reads ${JSON.stringify(settings.paper)}.`);
	if (settings.preset !== null && !(typeof settings.preset === 'string' && PRESET_NAME.test(settings.preset))) {
		return refused(`${SUBJECT}: preset is the name of one of the edition's presets, or null, and reads ${JSON.stringify(settings.preset)}.`);
	}
	if (!isObject(settings.options)) return refused(`${SUBJECT}: options is an object of the edition's options, and reads ${JSON.stringify(settings.options)}.`);
	if (holds(settings.options, 'tone')) return refused(`${SUBJECT}: options sets tone, and a ready-made PDF is always ${PDF_TONE}.`);
	if (holds(settings.options, 'paper')) return refused(`${SUBJECT}: options sets paper, which is a key of its own.`);
	return { settings: { ...settings, options: { ...settings.options } }, problem: null };
}

/** What the browser is given of the settings (readPdfs): false, or { dir }. */
export function clientPdfs(settings) {
	return settings ? { dir: settings.dir } : false;
}

/** The PDFs' folder on the site, '/pdf/' for baseUrl '/' and dir 'pdf': every PDF's address starts with it. */
export function folderAddress(baseUrl, dir) {
	const base = typeof baseUrl === 'string' && baseUrl !== '' ? baseUrl : '/';
	return `${base.endsWith('/') ? base : `${base}/`}${dir}/`;
}

/** The manifest's address on the site: '/pdf/manifest.json' for baseUrl '/' and dir 'pdf'. */
export function manifestAddress(baseUrl, dir) {
	return `${folderAddress(baseUrl, dir)}${MANIFEST_FILE}`;
}

/** The manifests asked for, by window, then by address: each a promise of the manifest or null. */
const asked = new WeakMap();

/**
 * The manifest at `address`, or null when it cannot be had (no fetch, a failed request, an answer that is not
 * OK, text that is not JSON). Fetched once per window: every later call gets the first answer.
 */
export function loadManifest(win, address) {
	let byAddress = asked.get(win);
	if (!byAddress) {
		byAddress = new Map();
		asked.set(win, byAddress);
	}
	if (!byAddress.has(address)) {
		byAddress.set(address, Promise.resolve()
			.then(() => win.fetch(address, { credentials: 'same-origin' }))
			.then((response) => (response && response.ok ? response.json() : null))
			.catch(() => null));
	}
	return byAddress.get(address);
}

/**
 * The page's ready-made PDF in a manifest: { address, sheets, bytes }, or null. `permalink` is the page's own;
 * `folder` the PDFs' folder (folderAddress), inside which every address must lie; `normalise` rules.js's
 * normalisePath.
 */
export function pdfFor(manifest, permalink, { folder, normalise }) {
	if (!isObject(manifest) || manifest.version !== MANIFEST_VERSION || !Array.isArray(manifest.pages)) return null;
	if (typeof permalink !== 'string' || typeof normalise !== 'function') return null;
	const wanted = normalise(permalink);
	const entry = manifest.pages.find((page) => isObject(page) && typeof page.permalink === 'string' && normalise(page.permalink) === wanted);
	if (!entry) return null;
	const { address, sheets, bytes } = entry;
	const inside = typeof address === 'string' && address.startsWith(folder) && address.endsWith(PDF_ENDING)
		&& !address.slice(folder.length).split('/').some((part) => ['', '.', '..'].includes(part.replace(/%2e/gi, '.')));
	return inside && isCount(sheets) && isCount(bytes) ? { address, sheets, bytes } : null;
}

/**
 * The page's ready-made PDF, for the options step: a promise of { address, sheets, bytes } or null. `pdfs` is
 * what the browser was given (clientPdfs); nothing is asked for when it is false.
 */
export function findReadyPdf(win, { pdfs, baseUrl, permalink, normalise }) {
	if (!isObject(pdfs) || typeof pdfs.dir !== 'string') return Promise.resolve(null);
	return loadManifest(win, manifestAddress(baseUrl, pdfs.dir))
		.then((manifest) => pdfFor(manifest, permalink, { folder: folderAddress(baseUrl, pdfs.dir), normalise }))
		.catch(() => null);
}

/** The words for a file's size, as the embedded document's card says it: { key, n } of fileSizeKB or fileSizeMB. */
export function sizeWords(bytes) {
	const KILOBYTE = 1024;
	const MEGABYTE = 1048576;
	if (bytes < MEGABYTE) return { key: 'fileSizeKB', n: Math.max(1, Math.round(bytes / KILOBYTE)) };
	return { key: 'fileSizeMB', n: Math.round((bytes / MEGABYTE) * 10) / 10 };
}
