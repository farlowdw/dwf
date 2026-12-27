/**
 * index.js: the print engine's public face. The site's shell (the print plugin's client module
 * and the options step) and the inject harness (dev-entry.js) call these four functions and the
 * edition they return, and nothing deeper. It also hangs the test and debugging handle on the
 * window: `window.__pe`.
 *
 * THE FOUR CALLS
 *   boot(env)                 once, when the engine has loaded: env = { site, words, config,
 *                             bridge }. Calling it again does nothing. It touches nothing on
 *                             the page; it puts `__pe` on the window.
 *   setPage(page)             on every page view: { kind, permalink, title, pluginId, unlisted,
 *                             frontMatter }, or null for a page that does not print. Returns
 *                             the page's edition or null.
 *   getEdition()              the current page's edition or null (lifecycle.js lists what an
 *                             edition can do)
 *   installPrintListeners()   once: a plain Ctrl/Cmd+P prints the edition too
 *
 * THE HANDLE (window.__pe)
 *   version, DEFAULTS, PRESETS, OPTIONS, selectors, load(name) (the shell's bridge.load, to see what
 *   a site offers), and, each for the current page's edition:
 *   ready() enter(options, how) apply(patch) faces() count() print() exit() report(extra) facts()
 *   openStudio() closeStudio() kind() root(). On a page that does not print they answer with
 *   `entered: false` and change nothing. faces() is always a promise here: await it between
 *   enter() and count(), as the options step does. It is kept once what a count should wait for is there:
 *   what the options ask for (an embedded document's pages), with which the page is dressed anew (facts()
 *   says how it stands after that, not what enter() answered), and the faces of the print type.
 *   count() settles afresh every time and adds `measured`
 *   (the settle's full result) and `error` to the edition's own answer; enter() takes `true`
 *   for how as { studio: true }, as the lab's older proof scripts pass it. `window.__peRoot`
 *   is the handle's root(), under the name those scripts know.
 *
 * HOW TO CHANGE IT
 *   What an edition can do is lifecycle.js; a new thing for the shell is a method there, not a
 *   new export here. A new field on the handle is one line in createHandle(): keep the handle a
 *   thin view of the edition, with no behaviour of its own.
 */

import { createEngine } from './lifecycle.js';
import { OPTIONS, PRESETS, defaultsFor } from './options.js';
import { findRoots } from './page.js';
import { sel } from './selectors.js';
import { VERSION } from './version.js';

/** The engine of this window, once boot() has run. */
let engine = null;

/** What the handle answers on a page that does not print. */
const NO_PAGE = Object.freeze({ entered: false, reason: 'no-page', error: null, kind: null, has: null });

/** The test and debugging handle for an engine: what `window.__pe` is. */
export function createHandle(of) {
	const edition = () => of.getEdition();
	const roots = () => findRoots(of.doc);
	const { bridge, config } = of.env;
	return {
		version: VERSION,
		DEFAULTS: defaultsFor(config.defaults),
		PRESETS,
		OPTIONS,
		selectors: sel,
		kind: () => (roots() || { kind: null }).kind,
		root: () => (roots() || { text: null }).text,
		ready: () => (edition() ? edition().ready() : Promise.resolve(null)),
		enter: (options, how) => (edition() ? edition().enter(options, how === true ? { studio: true } : how) : NO_PAGE),
		apply: (patch) => (edition() ? edition().apply(patch) : NO_PAGE),
		count() {
			if (!edition()) return { sheets: 0, exact: false, rounds: 0, converged: false, holes: { before: 0, closed: [], left: [] }, ms: 0, measured: null, error: 'no-page' };
			const counted = edition().count({ fresh: true });
			return { ...counted, measured: edition().measured, error: counted.error || null };
		},
		// (always a promise here, for a tool to await: the edition's own answers null where there is nothing to wait for)
		faces: (how) => Promise.resolve(edition() ? edition().faces(how) : null),
		print: () => (edition() ? edition().print() : of.win.print()),
		load: (name) => (typeof bridge.load === 'function' ? bridge.load(name) : Promise.reject(new Error('the shell offers no load()'))),
		exit: () => (edition() ? edition().exit() : false),
		report: (extra) => (edition() ? edition().report(extra) : ''),
		facts: () => (edition() ? edition().facts : NO_PAGE),
		// The options step is the shell's. Where the shell has handed its own way to open it, that
		// is used; without one (the inject harness) the edition is shown on screen with no panel.
		openStudio: () => {
			if (typeof bridge.openStudio === 'function') return bridge.openStudio();
			return edition() ? edition().enter(null, { studio: true }) : NO_PAGE;
		},
		closeStudio: () => {
			if (typeof bridge.closeStudio === 'function') return bridge.closeStudio();
			return edition() ? edition().exit() : false;
		},
	};
}

/** Starts the engine for this window. Calling it again does nothing. Returns the handle. */
export function boot(env) {
	if (!engine) {
		engine = createEngine(window, env);
		window.__pe = createHandle(engine);
		window.__peRoot = window.__pe.root;
	}
	return window.__pe;
}

/** Tells the engine which page is shown; null for a page that does not print. Returns its edition or null. */
export function setPage(page) {
	return engine ? engine.setPage(page) : null;
}

/** The current page's edition, or null. */
export function getEdition() {
	return engine ? engine.getEdition() : null;
}

/**
 * Makes a plain browser print give the edition. Calling it again does nothing. `since`: when a print began that
 * is still on its way as the engine starts (the window's clock, ms), where the shell has noted one; else null.
 */
export function installPrintListeners(since = null) {
	if (engine) engine.installPrintListeners(since);
}
