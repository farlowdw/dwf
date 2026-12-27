/**
 * fakeView.mjs: one page view on a fake page, and the `ctx` objects the print engine would make
 * for it (../context.js): for the tests of what receives a ctx without the whole life cycle
 * around it, the registry and safe(). The contexts of one view share its cache and its log, as
 * the contexts of two enters on the same page do.
 *
 * HOW TO CHANGE IT
 *   When createContext() asks for something new, hand it over in fakeView(). A page of another
 *   kind is the `make` option (a builder of fakeDom.mjs).
 */

import { detectCaps } from '../caps.js';
import { createContext } from '../context.js';
import { createLedger } from '../ledger.js';
import { createLog } from '../log.js';
import { normalize } from '../options.js';
import { findRoots, nameOf } from '../page.js';
import { makeT } from '../words.js';
import { docsPage, fakeWindow } from './fakeDom.mjs';

/**
 * A page view: { win, doc, log, cache, contextFor, ...the page's named parts }.
 * contextFor(options) gives a ctx as enter makes it, with a ledger of its own and facts to fill;
 * contextFor(options, { idle: true }) gives the one ready() gets, which has no ledger.
 */
export function fakeView({ make = docsPage, config = {}, words = {}, bridge = {} } = {}) {
	const win = fakeWindow();
	const parts = make(win);
	const doc = win.document;
	const roots = findRoots(doc);
	const log = createLog({ nameOf: (element) => nameOf(element, roots.text), now: () => win.performance.now() });
	const env = { site: { title: 'Site', lang: 'en' }, words, config: { forms: {}, ...config }, bridge };
	const engine = { win, doc, env, caps: detectCaps(win), t: makeT(words, { lang: 'en' }) };
	const view = { page: { kind: roots.kind, permalink: '/docs/sample', title: 'Sample' }, cache: new Map(), log };
	const contextFor = (options = {}, { idle = false } = {}) => createContext({
		engine,
		view,
		roots,
		options: normalize(options, null, 'en-GB'),
		ledger: idle ? null : createLedger(),
		facts: { forms: {}, steps: {} },
	});
	return { win, doc, log, cache: view.cache, contextFor, ...parts };
}
