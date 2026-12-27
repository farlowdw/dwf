/**
 * tone.js: the edition's tone, light or dark, whatever the reader's own colour mode is. On a real
 * site the engine never writes the theme's attribute itself: it asks the site's shell, whose
 * ToneBridge (shared/components/PrintEdition/ToneBridge.jsx) switches Docusaurus's own colour mode
 * without saving it, so everything on the page that follows the mode (code colours, diagrams, the
 * PDF viewer, MUI) follows it for the print as well. This file is the engine's half of it.
 *
 * THE TWO WAYS
 *   bridge     a shell is there (env.bridge has setTone and restoreTone). restoreTone() is
 *              recorded as the undo first, so a switch that failed half way is still put back;
 *              then setTone(tone) must answer true. A shell that cannot switch (its guard found
 *              Docusaurus's private option gone, or no printable page is mounted) makes enter
 *              fail: the browser prints the page as it is, in the reader's own tone, and the log
 *              holds failed:tone and failed:enter.
 *   fallback   no shell (the inject harness, a test page): the colour mode is written on <html>
 *              through the ledger, as the prototype did.
 *
 * AFTER THE SWITCH
 *   A bare Ctrl/Cmd+P: everything happens inside beforeprint. The shell's switch commits at once
 *   (flushSync), and settleTone(), from a second beforeprint listener (lifecycle.js), commits
 *   once more what the browser's microtasks finished between the two listeners (the theme's own
 *   Mermaid redraw, for one). afterprint mirrors it.
 *   The options step: the switch starts watchQuiet(); print() waits until nothing in the article
 *   or on <html> has changed for QUIET_MS (QUIET_LIMIT_MS at most), then counts and prints.
 *
 * HOW TO CHANGE IT
 *   How long the page must be still before a print from the options step: QUIET_MS; the longest
 *   wait: QUIET_LIMIT_MS; what is watched: watchQuiet(). The shell's side: ToneBridge.jsx.
 *   Tests: __tests__/tone.test.mjs.
 */

/** No change for this long (ms) and the page is quiet: what the lab's recipe waits after a switch. */
export const QUIET_MS = 600;

/** The longest wait for a quiet page (ms): a page that never stops changing prints after this. */
export const QUIET_LIMIT_MS = 15000;

/** The edition's tone from its options. */
export function toneOf(options) {
	return options.tone === 'dark' ? 'dark' : 'light';
}

/** True when the site's shell can switch the colour mode. */
function hasShell(bridge) {
	return Boolean(bridge) && typeof bridge.setTone === 'function' && typeof bridge.restoreTone === 'function';
}

/**
 * Watches `article` (all of it) and `html` (its attributes) and resolves `promise` once neither
 * changed for QUIET_MS, or after QUIET_LIMIT_MS, or when stop() is called. `done` says whether it
 * has. Where the browser has no MutationObserver it is done at once.
 */
export function watchQuiet(win, article, html) {
	let finish;
	const promise = new Promise((resolve) => {
		finish = resolve;
	});
	const watch = { promise, done: false, stop: null };
	let observer = null;
	let quietTimer = null;
	let limitTimer = null;
	watch.stop = () => {
		if (watch.done) return;
		watch.done = true;
		if (observer) observer.disconnect();
		win.clearTimeout(quietTimer);
		win.clearTimeout(limitTimer);
		finish();
	};
	if (typeof win.MutationObserver !== 'function') {
		watch.stop();
		return watch;
	}
	const restart = () => {
		win.clearTimeout(quietTimer);
		quietTimer = win.setTimeout(watch.stop, QUIET_MS);
	};
	observer = new win.MutationObserver(restart);
	observer.observe(article, { subtree: true, childList: true, attributes: true, characterData: true });
	observer.observe(html, { attributes: true });
	restart();
	limitTimer = win.setTimeout(watch.stop, QUIET_LIMIT_MS);
	return watch;
}

/**
 * Sets the edition's tone (part of the frame: frame.js calls it). Returns { tone, quiet }: tone is
 * 'bridge' when the site's shell switched the colour mode, 'fallback' when it was written on <html>
 * here; quiet is the watch the options step waits on before it prints (null for the fallback).
 * Throws when a shell is there and cannot switch: the edition is then not entered at all.
 */
export function setTone(ctx) {
	const { win, doc, root, ledger, options, bridge, sel } = ctx;
	const tone = toneOf(options);
	if (!hasShell(bridge)) {
		ledger.attr(doc.documentElement, sel.hooks.docusaurus.themeAttribute, tone);
		return { tone: 'fallback', quiet: null };
	}
	// The undo is recorded first: a shell that failed half way is still asked to put things back.
	ledger.undo(() => bridge.restoreTone());
	const switched = ctx.safe('tone', () => {
		if (bridge.setTone(tone) !== true) throw new Error(`the colour mode did not turn ${tone}`);
		return true;
	}, false);
	if (!switched) throw new Error('tone: the page keeps the reader\'s own colour mode, so the browser prints it as it is');
	const quiet = watchQuiet(win, root, doc.documentElement);
	ledger.undo(() => quiet.stop());
	return { tone: 'bridge', quiet };
}

/** One more synchronous commit of the page's React tree, where the shell offers it (the recipe's second listeners). */
export function settleTone(bridge) {
	if (bridge && typeof bridge.settleTone === 'function') bridge.settleTone();
}
