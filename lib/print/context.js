/**
 * context.js: builds `ctx`, the one object every module of the print engine receives. A paper
 * form, a fitting rule, a piece of furniture and the measure all work from it and from nothing
 * else: no module reads a global, the page's roots, the options or the site's words any other
 * way. __tests__/context.test.mjs covers safe().
 *
 * WHAT IS IN IT
 *   win, doc         the window and its document
 *   root             the page's article
 *   text             the element whose children are the page's blocks (page.js says which)
 *   header           the header that holds the page title, or null
 *   page, site       what the plugin knows of the page and of the site
 *   config           the site's print settings: { forms, defaults, diagnostics, pdfs }; pdfs is false or
 *                    { dir }, where the ready-made PDFs are (pdfs.js > clientPdfs)
 *   options          the options of this enter, complete and frozen (options.js)
 *   t(key, params)   the site's words (words.js); t.parts() for text with markup in its slots
 *   caps             what the browser's engine can do (caps.js)
 *   sel              other people's selectors and hooks (selectors.js)
 *   ledger           the only way to change the page (ledger.js); null while preparing at
 *                    idle, when nothing may be changed
 *   cache            a Map kept for this page view only: what ready() made, with its sizes
 *   log              what was done and what went wrong (log.js)
 *   bridge           what only the site's own code can do: bridge.load('pdfjs') gives a library
 *   safe(name, fn, fallback)   runs fn; see below
 *   facts            what the edition found and did, being filled
 *
 * SAFE
 *   safe() is how a failure stays where it happened. When fn throws, every change it made
 *   through the ledger is taken back, the issue `failed:<name>` is logged with the message,
 *   and `fallback` is returned: the piece is left as it was and the rest goes on. When fn
 *   returns a promise that fails, the issue is logged and the promise gives `fallback`.
 *
 * HOW TO CHANGE IT
 *   A new thing every module needs is one more field in createContext(), named in the list
 *   above and in the maintainer's guide (shared/lib/README.md). Keep it small: what only one
 *   module needs belongs in that module or in ctx.cache.
 */

import { messageOf } from './log.js';
import { sel } from './selectors.js';

/**
 * The context for one enter (with a ledger) or for preparing at idle (ledger null).
 * `engine` holds what lasts as long as the page is open: { win, doc, env, caps, t }.
 */
export function createContext({ engine, view, roots, options, ledger, facts }) {
	const { win, doc, env, caps, t } = engine;
	const ctx = {
		win,
		doc,
		root: roots.article,
		text: roots.text,
		header: roots.header,
		page: view.page,
		site: env.site,
		config: env.config,
		options,
		t,
		caps,
		sel,
		ledger,
		cache: view.cache,
		log: view.log,
		bridge: env.bridge,
		facts,
	};

	ctx.safe = (name, fn, fallback) => {
		const mark = ledger ? ledger.mark() : null;
		const failed = (error) => view.log.issue(`failed:${name}`, 'error', { message: messageOf(error) });
		try {
			const result = fn();
			if (result && typeof result.then === 'function') {
				return result.then(undefined, (error) => {
					failed(error);
					return fallback;
				});
			}
			return result;
		} catch (error) {
			if (ledger) ledger.rollback(mark);
			failed(error);
			return fallback;
		}
	};

	return ctx;
}
