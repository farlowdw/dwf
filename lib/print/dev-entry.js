/**
 * dev-entry.js: starts the print engine on a page of a BUILT site that knows nothing of it:
 * the inject harness adds this file to every page it serves, straight from source, so a change
 * to the engine shows on the next reload with no build. A site's real pages never load it; there
 * the print plugin's client module does the same three calls.
 *
 * WHAT IT EXPECTS FROM THE HARNESS
 *   window.__PE_ENV = { site, config, words, page }, set before this module runs: the same
 *   things the plugin hands the engine, with `page` null on a page that does not print. `words`
 *   holds the texts to try, or nothing: they lie over the defaults (defaultWords.js), as in the plugin.
 *   /__pe/modules/<package path>: the site's node_modules, read only. The engine itself imports
 *   relative files only; a library it needs comes through the bridge below.
 *
 * WHAT IS DIFFERENT FROM A REAL PAGE
 *   The bridge has no tone functions: the engine then writes the colour mode on <html> itself
 *   and says so (facts.tone is 'fallback'). There is no options step: __pe.openStudio() shows
 *   the edition on screen without a panel. After a click to another page of the site, reload:
 *   the harness describes the page that was loaded.
 *
 * HOW TO CHANGE IT
 *   To add a library the engine may load, add its loader to LIBRARIES under the name the engine
 *   asks for (ctx.bridge.load(name)); the shell's bridge needs the same name. To try a change
 *   in the engine, edit the file and reload the page: nothing here needs to change.
 */

import { DEFAULT_WORDS } from './defaultWords.js';
import { boot, getEdition, installPrintListeners, setPage } from './index.js';
import { HOOKS } from './selectors.js';

/** The harness's route to the site's node_modules. */
const MODULES = '/__pe/modules/';

/** pdf.js as the site's package ships it: a script that hangs itself on the global object, and its worker. */
const PDFJS = Object.freeze({ script: 'pdfjs-dist/build/pdf.min.js', worker: 'pdfjs-dist/build/pdf.worker.min.js' });

/** How long the browser gets to become idle before the engine prepares the page anyway, in ms. */
const IDLE_FALLBACK_MS = 600;

/** Loads pdf.js through the harness and points it at its worker. */
function loadPdfjs() {
	const address = `${MODULES}${PDFJS.script}`;
	return import(address).then(() => {
		const library = HOOKS.pdfjs.globalNames.map((name) => globalThis[name]).find(Boolean);
		if (!library) throw new Error(`pdf.js did not load from ${address}`);
		if (!library.GlobalWorkerOptions.workerSrc) library.GlobalWorkerOptions.workerSrc = `${MODULES}${PDFJS.worker}`;
		return library;
	});
}

/** The libraries the engine may ask for, by the name it asks with. */
const LIBRARIES = Object.freeze({ pdfjs: loadPdfjs });

/** The inject harness's bridge: libraries only. Each is loaded once; one that fails is tried again at the next call, as the shell's bridge does (components/PrintEdition/engine.js). */
const loaded = new Map();
const bridge = Object.freeze({
	load(name) {
		if (!LIBRARIES[name]) return Promise.reject(new Error(`the print engine knows no library named ${name}`));
		if (!loaded.has(name)) {
			loaded.set(name, LIBRARIES[name]().catch((error) => {
				loaded.delete(name);
				throw error;
			}));
		}
		return loaded.get(name);
	},
});

const given = window.__PE_ENV;
if (given) {
	boot({ site: given.site, words: { ...DEFAULT_WORDS, ...given.words }, config: given.config, bridge });
	setPage(given.page);
	installPrintListeners();
	const whenIdle = window.requestIdleCallback || ((run) => window.setTimeout(run, IDLE_FALLBACK_MS));
	whenIdle(() => {
		const edition = getEdition();
		if (edition) edition.ready();
	});
}
