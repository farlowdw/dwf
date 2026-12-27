/**
 * ToneBridge.jsx — the engine's way to the page's colour mode. It renders nothing. The print plugin's
 * wrapper mounts it on every printable page, inside Docusaurus's ColorModeProvider (under Layout), the only
 * place useColorMode() works; the engine holds `toneBridge` (env.bridge's tone part, handed over once by
 * engine.js), which works on the ToneBridge of the page shown now. The engine's side is
 * shared/lib/print/tone.js.
 *
 * WHAT THE ENGINE CAN ASK
 *   setTone(tone)    switches the colour mode to 'light' or 'dark' with Docusaurus's own setter, NOT saved
 *                    (its private second argument { persist: false }), inside flushSync, then commits once
 *                    more (flushSync of a state change of its own). The first switch remembers the reader's
 *                    choice as <html data-theme-choice> holds it and the stored choice (the setter rewrites
 *                    data-theme-choice too). Answers true when the page is in that tone.
 *   restoreTone()    puts the remembered choice back the same way. A choice another tab saved meanwhile
 *                    wins, read as Docusaurus reads it: the reader's mode follows it, as it would have.
 *   settleTone()     one more synchronous commit: the recipe's second listener on each side of a print.
 *   Every one answers false while no printable page is shown.
 *
 * THE GUARD
 *   The private option is guarded twice. __tests__/toneBridge.test.mjs reads the installed theme-common and
 *   fails when an upgrade changes it. Here, after every switch the stored choice must be what it was: if the
 *   setter saved the tone after all, everything is put back, setTone answers false for the rest of the
 *   page's life, and the engine leaves the page as it is: the browser prints it in the reader's own tone,
 *   and the engine's log says failed:tone.
 *
 * WHILE A TONE IS HELD
 *   A choice saved in another tab reaches this page through Docusaurus's own listener, which switches the
 *   mode: the held tone is put back at once (the layout effect below), and restoreTone() follows that
 *   choice later. A page that goes away while a tone is held puts the reader's choice back at once.
 *
 * FOR THE MERMAID FOLLOWER (shared/plugins/print/theme/Mermaid)
 *   whenPrintable(fn) runs fn once a ToneBridge is mounted, that is on a printable page; onRestore(fn) runs fn
 *   after every restoreTone(). Each returns the function that cancels it.
 *
 * HOW TO CHANGE IT
 *   The switch: createToneSwitch() below; it takes flushSync, the storage slot and <html> from outside, so
 *   __tests__/toneBridge.test.mjs drives it with fakes. The storage key and the private option the guard
 *   expects: STORAGE_KEY here and the patterns in that test. Its render test: __tests__/printButton.test.mjs.
 */

import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
// A namespace import: the render tests' stand-in for this package offers useColorMode only.
import * as themeCommon from '@docusaurus/theme-common';

/** Docusaurus's storage key for the reader's choice (theme-common, contexts/colorMode.js); the guard test reads it there. */
export const STORAGE_KEY = 'theme';

/** Where Docusaurus writes the mode on <html>, and the reader's choice ('light', 'dark' or 'system'). */
const MODE_ATTRIBUTE = 'data-theme';
const CHOICE_ATTRIBUTE = 'data-theme-choice';

/** A choice as Docusaurus reads one (theme-common's coerceToColorModeChoice): null for none or 'system'. */
export function readChoice(value) {
	if (value === null || value === undefined || value === 'system') return null;
	return value === 'dark' ? 'dark' : 'light';
}

/**
 * The switch, with what it needs from outside: `flush` runs a function inside flushSync, `storage()` gives
 * the colour mode's storage slot ({ get, set, del }), `html()` gives <html>. ToneBridges register here with
 * mount(ref) and unmount(ref); each ref's current is { colorModeChoice, setColorMode, bump }.
 */
export function createToneSwitch({ flush, storage, html }) {
	/** The mounted ToneBridges, newest last. */
	const mounted = [];
	/** What the first switch replaced, until it is put back: { tone, choice, stored }. */
	let held = null;
	/** The setter saved a switch: no more switching on this page load. */
	let broken = false;
	const waiting = new Set();
	const restored = new Set();

	const newest = () => mounted[mounted.length - 1] || null;

	/** The setter, not saved, committed at once, then one more commit. */
	function switchTo(ref, choice) {
		flush(() => ref.current.setColorMode(choice, { persist: false }));
		flush(ref.current.bump);
	}

	/** The choice to put back: the remembered one, unless another tab saved one meanwhile. */
	function choiceFor(back) {
		const stored = storage().get();
		return stored === back.stored ? back.choice : readChoice(stored);
	}

	function tell(listeners) {
		for (const fn of Array.from(listeners)) {
			try {
				fn();
			} catch {
				// A follower's failure is its own; the tone is already set.
			}
		}
	}

	return {
		setTone(tone) {
			const ref = newest();
			if (!ref || broken || (tone !== 'light' && tone !== 'dark')) return false;
			const stored = storage().get();
			held ??= { choice: readChoice(html().getAttribute(CHOICE_ATTRIBUTE)), stored };
			held.tone = tone;
			switchTo(ref, tone);
			if (storage().get() === stored) return html().getAttribute(MODE_ATTRIBUTE) === tone;
			// The setter saved the tone: Docusaurus's private option is gone (the guard test says so first).
			broken = true;
			const back = held;
			held = null;
			switchTo(ref, back.choice);
			if (storage().get() !== stored) {
				if (stored === null) storage().del();
				else storage().set(stored);
			}
			return false;
		},

		restoreTone() {
			const back = held;
			const ref = newest();
			if (!back || !ref) return false;
			held = null;
			switchTo(ref, choiceFor(back));
			tell(restored);
			return true;
		},

		settleTone() {
			const ref = newest();
			if (!ref) return false;
			flush(ref.current.bump);
			return true;
		},

		mount(ref) {
			mounted.push(ref);
			const ready = Array.from(waiting);
			waiting.clear();
			tell(ready);
		},

		unmount(ref) {
			const at = mounted.indexOf(ref);
			if (at !== -1) mounted.splice(at, 1);
			if (held && mounted.length === 0) {
				// The page goes away with a tone held: the reader's choice goes back now (an effect: no flushSync).
				const back = held;
				held = null;
				ref.current.setColorMode(choiceFor(back), { persist: false });
			}
		},

		/** Another tab's choice reached this page while a tone is held: the held tone is put back. */
		follow(ref) {
			if (held && ref === newest() && ref.current.colorModeChoice !== held.tone) ref.current.setColorMode(held.tone, { persist: false });
		},

		whenPrintable(fn) {
			if (mounted.length > 0) {
				fn();
				return () => {};
			}
			waiting.add(fn);
			return () => waiting.delete(fn);
		},

		onRestore(fn) {
			restored.add(fn);
			return () => restored.delete(fn);
		},
	};
}

/** The colour mode's storage slot, made on first use (only ever in the browser). */
let slot = null;

const tone = createToneSwitch({
	flush: flushSync,
	storage: () => (slot ??= themeCommon.createStorageSlot(STORAGE_KEY)),
	html: () => document.documentElement,
});

/** env.bridge's tone part: stable for the engine's lifetime. */
export const toneBridge = Object.freeze({
	setTone: tone.setTone,
	restoreTone: tone.restoreTone,
	settleTone: tone.settleTone,
});

export const { whenPrintable, onRestore } = tone;

export default function ToneBridge() {
	const { colorModeChoice, setColorMode } = themeCommon.useColorMode();
	const [, setTick] = useState(0);
	const own = useRef(null);
	useLayoutEffect(() => {
		own.current = { colorModeChoice, setColorMode, bump: () => setTick((tick) => tick + 1) };
		tone.follow(own);
	});
	useLayoutEffect(() => {
		tone.mount(own);
		return () => tone.unmount(own);
	}, []);
	return null;
}
