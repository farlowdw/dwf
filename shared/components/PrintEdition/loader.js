/**
 * loader.js — when the browser fetches the print engine, and which page the engine is told about. The
 * print wrapper's entry (PrintEntry.jsx, drawn by shared/plugins/print/theme/MDXContent) reports the
 * printable page it shows (showPage, hidePage), the plugin's client module reports every page view
 * (routeChanged), and the icon asks for the engine at once when the pointer or the focus reaches it (load).
 *
 * THE RULES
 *   The engine and its words come in one lazy chunk (engine.js). It is fetched when the browser is idle
 *   after a printable page is shown, at once from the icon, and never while no printable page is shown.
 *   With the print plugin's fetchEngine: 'icon' (PrintEntry.jsx hands it to showPage) there is no idle
 *   fetch: only the icon fetches it.
 *   Until it has loaded, nothing listens for a print: Ctrl/Cmd+P is the browser's plain print. The loader
 *   itself only notes when the browser begins and ends a print in that time, and hands a print that is still
 *   on its way to the engine as it starts (start(printSince)). The options step, opened under such a print in
 *   the first moments of a visit, asks the engine for it: unknown, its dialog stood modal under the print,
 *   and the paper was one sheet with a picture of the step (by test).
 *   The engine is told each new page view (setPage), null for a page that does not print, and asked to
 *   prepare a printable one (edition.ready()). A hash change is not a new page view.
 *
 * WHY THE ORDER HOLDS
 *   PrintEntry reports in layout effects. React runs them before the layout effect in which Docusaurus
 *   calls onRouteDidUpdate (its ClientLifecyclesDispatcher sits above every page), and a page that goes
 *   away takes its report back first. So when routeChanged() runs, `shown` is the new page, or null.
 *   A blog post's entry is a lazy chunk and may report after that: showPage() then tells a loaded engine
 *   itself, so the engine hears null for the page view first, then the post.
 *
 * HOW TO CHANGE IT
 *   When the engine is fetched: showPage() and load(), the idle wait (IDLE_TIMEOUT_MS,
 *   FALLBACK_DELAY_MS) and FETCH_ENGINE. What it is told: handOver(), and the print on its way in load(). Tests
 *   drive createLoader() with a fake engine, a fake idle wait and a fake window: __tests__/loader.test.js
 *   (`npm run test:shared`).
 */

/** The longest the browser's idle wait may last before the engine is fetched anyway (ms). */
const IDLE_TIMEOUT_MS = 2000;

/** Where the browser has no idle wait (Safari), the engine is fetched this long after the page is shown (ms). */
const FALLBACK_DELAY_MS = 600;

/** The print plugin's fetchEngine values: fetch the engine at idle after a printable page is shown, or only from the icon. */
export const FETCH_ENGINE = Object.freeze({ idle: 'idle', icon: 'icon' });

/** Runs fn when the browser is idle; returns a function that cancels the wait. */
function whenIdle(fn) {
	if (typeof window.requestIdleCallback === 'function') {
		const handle = window.requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS });
		return () => window.cancelIdleCallback(handle);
	}
	const handle = window.setTimeout(fn, FALLBACK_DELAY_MS);
	return () => window.clearTimeout(handle);
}

/**
 * A loader. `importEngine()` resolves to engine.js's module (its start(printSince) returns the started
 * engine: { setPage, getEdition, t, config }); `idle(fn)` runs fn later and returns a cancel function;
 * `win` is the window whose prints are noted until the engine has started (none on the server).
 */
export function createLoader({ importEngine, idle, win = typeof window === 'undefined' ? null : window }) {
	let shown = null;
	let told = null;
	let engine = null;
	let loading = null;
	let cancelIdle = null;
	/** When the print began that the browser has on its way (the window's clock, ms), while only the loader hears of it; else null. */
	let printSince = null;
	const hears = Boolean(win) && typeof win.addEventListener === 'function';
	// (the browser's own events only: a page's script may send print events of its own, which are no print)
	const printBegan = (event) => {
		if (event.isTrusted) printSince = win.performance.now();
	};
	const printEnded = (event) => {
		if (event.isTrusted) printSince = null;
	};
	if (hears) {
		win.addEventListener('beforeprint', printBegan, true);
		win.addEventListener('afterprint', printEnded, true);
	}

	/** Tells the engine the page now shown, once per page view. */
	function handOver() {
		if (!engine || told === shown) return;
		told = shown;
		engine.setPage(shown);
		if (shown) engine.getEdition()?.ready();
	}

	/** The started engine (a promise); nothing is fetched while no printable page is shown. */
	function load() {
		if (!shown && !engine) return Promise.resolve(null);
		loading ??= importEngine().then(
			(module) => {
				engine = module.start(printSince);
				// (from here on the engine hears the browser's prints itself)
				if (hears) {
					win.removeEventListener('beforeprint', printBegan, true);
					win.removeEventListener('afterprint', printEnded, true);
				}
				handOver();
				return engine;
			},
			(error) => {
				loading = null;
				throw error;
			},
		);
		return loading;
	}

	return {
		/** `fetchEngine`: FETCH_ENGINE.icon leaves the idle fetch out; anything else (the default) keeps it. */
		showPage(page, fetchEngine = FETCH_ENGINE.idle) {
			shown = page;
			if (engine) handOver();
			else if (fetchEngine !== FETCH_ENGINE.icon && !loading && !cancelIdle) {
				cancelIdle = idle(() => {
					cancelIdle = null;
					// A failed fetch here is left to the icon, whose load() tries again.
					if (shown) load().catch(() => {});
				});
			}
		},
		hidePage(page) {
			if (shown === page) shown = null;
		},
		routeChanged() {
			if (!shown && cancelIdle) {
				cancelIdle();
				cancelIdle = null;
			}
			handOver();
		},
		load,
	};
}

const live = createLoader({
	importEngine: () => import(/* webpackChunkName: "print-engine" */ './engine.js'),
	idle: whenIdle,
});

export const { showPage, hidePage, routeChanged, load } = live;
