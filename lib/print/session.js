/**
 * session.js: the reader's print choices, kept for the browser session and no longer. The
 * options step saves them as they change; a bare Ctrl/Cmd+P and the next page's options step
 * start from them. Choices that belong to one page (which sections, which tabs) are never stored
 * here, and neither is what of the page is printed (dropdowns opened, every tab, an animation's
 * frames, a document's pages): every print starts from the page as it shows (options.js, STARTING
 * AS ON SCREEN). (The pieces a reader turned to a landscape sheet are kept elsewhere, page by page,
 * for the session: measure/landscape.js. They change how a piece stands, not what is printed.)
 * The storage is passed in; __tests__/session.test.mjs.
 *
 * WHAT IS STORED
 *   One entry, SESSION_KEY, in sessionStorage: the valid options as JSON, without the per-page
 *   ones and the ones chosen at every opening (options.js, storable). What is read back goes through the same filter, so a value
 *   from an older build or a hand-edited entry cannot reach the edition. A browser that refuses
 *   storage simply remembers nothing: every failure here is swallowed, on purpose.
 *   The edition hands save() what the reader chose and not the whole set (lifecycle.js, with options.js chosen()):
 *   a default belongs to the build and the site, and one that changes must reach a tab that was open before. The
 *   builds that stored the whole set did so under another key (OLD_KEYS): such an entry is not read, and is removed
 *   when the choices are next read.
 *
 * HOW TO CHANGE IT
 *   To keep choices longer than the session, pass another storage to createSession() (index.js
 *   hands it the window's sessionStorage). What may be stored is decided in options.js: an
 *   option marked perPage or visit never is.
 */

import { storable } from './options.js';

/** The key the choices are stored under. */
export const SESSION_KEY = 'pe-chosen';

/** The keys of earlier builds, whose entries held a whole set of options with the defaults of their day in it. */
export const OLD_KEYS = Object.freeze(['pe-options']);

/**
 * The session's memory. `storageOf()` returns the storage to use; it is asked on every call
 * because reading `window.sessionStorage` itself throws where storage is blocked.
 */
export function createSession(storageOf) {
	return {
		/** The stored choices, valid and without per-page ones; {} when there are none. */
		load() {
			try {
				const storage = storageOf();
				for (const key of OLD_KEYS) storage.removeItem(key);
				return storable(JSON.parse(storage.getItem(SESSION_KEY)));
			} catch {
				return {};
			}
		},

		/** Stores a set of options. Returns whether the browser kept it. */
		save(options) {
			try {
				storageOf().setItem(SESSION_KEY, JSON.stringify(storable(options)));
				return true;
			} catch {
				return false;
			}
		},

		/** Forgets the stored choices. */
		clear() {
			try {
				storageOf().removeItem(SESSION_KEY);
			} catch {
				// Nothing was stored, or nothing can be.
			}
		},
	};
}
