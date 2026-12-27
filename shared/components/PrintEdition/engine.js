/**
 * engine.js — starts the print engine (shared/lib/print) in the browser. loader.js fetches this file as
 * one lazy chunk ("print-engine") together with what it imports: the engine, and the site's words, options
 * and facts, which the print plugin writes at build time into .docusaurus/print/default/edition.json
 * (shared/plugins/print/index.js > DATA_FILE). A page that never prints never loads any of it.
 * The edition's stylesheet (shared/css/print-edition.scss) is imported here too: it becomes a stylesheet of
 * this chunk, and webpack runs this module only after that stylesheet has loaded, so the engine (and with it
 * window.__pe and the print listeners) never starts without its rules.
 *
 * WHAT start() DOES (once per tab)
 *   Builds the engine's env (SPEC 5.2): site = the plugin's facts plus the build id from the page's meta
 *   and the page's language; words; config = the plugin's forms, defaults, diagnostics and pdfs options;
 *   bridge = the tone part from ToneBridge.jsx, and load(name) for a package the engine needs. Then
 *   boot(env) and installPrintListeners(printSince): `printSince` is when a print began that the browser has on
 *   its way as the engine starts, which loader.js notes until then (null for none). It returns what the shell
 *   uses: { setPage, getEdition, t, config }.
 *
 * load(name)
 *   'pdfjs': a promise of pdf.js, fetched on the first call as a chunk of its own, with its worker set;
 *   of null where the site does not have it. The plugin decides which at build time and writes the
 *   module that says so beside the data file (shared/plugins/print/index.js > pdfjsModule, PDFJS_FILE).
 *   A fetch that fails rejects, and the next call tries again. Any other name rejects.
 *
 * HOW TO CHANGE IT
 *   Another field of env: start(). A package the engine may ask for: an entry in OFFERED, from a module
 *   the plugin writes as it writes PDFJS_FILE when the package is optional, or an import with its RANGES
 *   entry and the print row's packages in shared/requirements.cjs when every site has it. The data file's path
 *   names the plugin and its id: rename it with PLUGIN_NAME and DATA_FILE in shared/plugins/print/index.js
 *   (its test compares them).
 */

import data from '@generated/print/default/edition.json';
import loadPdfjs from '@generated/print/default/pdfjs.js';
import { boot, getEdition, installPrintListeners, setPage } from '../../lib/print/index.js';
import { makeT } from '../../lib/print/words.js';
import { BUILD_ID_META_NAME } from '../../lib/pageReload/decide.js';
import { toneBridge } from './ToneBridge.jsx';
import '../../css/print-edition.scss';

/** The started engine, once start() has run. */
let started = null;

/** The packages the shell offers the engine (SPEC 5.2 bridge.load): a function that fetches one, or null. */
const OFFERED = Object.freeze({ pdfjs: loadPdfjs });

/** The fetches made so far, by name. */
const loading = new Map();

/** A package the engine asks for: a promise of it, or of null where the site does not have it. */
function load(name) {
	if (!Object.prototype.hasOwnProperty.call(OFFERED, name)) {
		return Promise.reject(new Error(`print shell: no package "${name}" is offered to the engine (shared/components/PrintEdition/engine.js > load).`));
	}
	if (OFFERED[name] === null) return Promise.resolve(null);
	if (!loading.has(name)) {
		loading.set(name, OFFERED[name]().catch((error) => {
			loading.delete(name);
			throw error;
		}));
	}
	return loading.get(name);
}

export function start(printSince = null) {
	if (started) return started;
	const lang = document.documentElement.lang || 'en';
	const buildId = document.querySelector(`meta[name="${BUILD_ID_META_NAME}"]`)?.getAttribute('content') ?? null;
	boot({
		site: { ...data.site, buildId, lang },
		words: data.words,
		config: data.config,
		bridge: { ...toneBridge, load },
	});
	installPrintListeners(printSince);
	started = { setPage, getEdition, t: makeT(data.words, { lang }), config: data.config };
	return started;
}
