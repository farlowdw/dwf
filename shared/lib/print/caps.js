/**
 * caps.js: which browser engine the page runs in, and what that engine can do for a print. The
 * rest of the engine asks `ctx.caps` and never reads the user agent itself. The window is passed
 * in, so `node --test` drives it with fakes (__tests__/caps.test.mjs).
 *
 * WHAT EACH ANSWER MEANS
 *   engine          'chromium', 'gecko' or 'webkit' (anything unknown counts as webkit, the
 *                   engine that is promised least)
 *   exactCount      the measure reproduces how this engine breaks sheets, so the sheet count,
 *                   the contents' sheet numbers and the closing of gaps may be built on it.
 *                   Proven against Chromium's PDFs only.
 *   marginBoxes     @page margin boxes are drawn (the running head and foot)
 *   pageBackground  a background on @page is painted to the sheet's edges (the dark sheet)
 *   namedPages      the CSS `page` property is known (a landscape sheet among portrait ones)
 *
 * HOW TO CHANGE IT
 *   When an engine learns something, change its line in detectCaps(); when the proof shows the
 *   measure exact in another engine, set exactCount there. MARGIN_BOX_CHROMIUM is the first
 *   Chromium that draws margin boxes.
 */

/** The first Chromium version that draws @page margin boxes and paints @page backgrounds. */
const MARGIN_BOX_CHROMIUM = 131;

/** A value read from the window, or `fallback` when reading it fails. */
function attempt(read, fallback) {
	try {
		return read();
	} catch {
		return fallback;
	}
}

/** True in a Chromium browser, by its brand list or by the older marks of one. */
function isChromium(win, agent) {
	const brands = attempt(() => win.navigator.userAgentData.brands, null);
	if (Array.isArray(brands) && brands.some((entry) => /Chromium/i.test(entry.brand))) return true;
	return Boolean(win.chrome) && /Chrom(e|ium)\//.test(agent);
}

/** Chromium's major version, or 0 when it cannot be read. */
function chromiumVersion(win, agent) {
	const brands = attempt(() => win.navigator.userAgentData.brands, null);
	const brand = Array.isArray(brands) ? brands.find((entry) => /Chromium/i.test(entry.brand)) : null;
	const fromAgent = /Chrom(?:e|ium)\/(\d+)/.exec(agent);
	return Number(brand ? brand.version : fromAgent ? fromAgent[1] : 0) || 0;
}

/** True when the engine knows a CSS declaration. */
function supports(win, property, value) {
	return attempt(() => Boolean(win.CSS.supports(property, value)), false);
}

/** The engine's name. */
function engineOf(win, agent) {
	if (isChromium(win, agent)) return 'chromium';
	if (supports(win, '-moz-appearance', 'none') || /Gecko\/\d/.test(agent)) return 'gecko';
	return 'webkit';
}

/** What this window's engine can do: { engine, exactCount, marginBoxes, pageBackground, namedPages }. */
export function detectCaps(win) {
	const agent = attempt(() => String(win.navigator.userAgent), '');
	const engine = engineOf(win, agent);
	const modern = engine === 'chromium' && chromiumVersion(win, agent) >= MARGIN_BOX_CHROMIUM;
	return Object.freeze({
		engine,
		exactCount: engine === 'chromium',
		marginBoxes: modern,
		pageBackground: modern,
		namedPages: supports(win, 'page', 'auto'),
	});
}
