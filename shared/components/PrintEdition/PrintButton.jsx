/**
 * PrintButton.jsx — the print icon on a printable page's title line: a real button, an icon without a word
 * (the owner's decision 1), named by the site's word for it (the `label` prop, which the print plugin
 * hands every page from the words key `button`). Its place on the title line is the stylesheet's alone:
 * shared/css/print/_button.scss.
 *
 * WHAT IT DOES
 *   The pointer or the focus reaching it fetches the engine (loader.js > load) and the options step's
 *   chunk at once. A click opens the options step (Studio/Studio.jsx); Option/Alt+click, or Alt+Enter
 *   while it has the focus, opens it with the diagnostics tool asked for (the plugin's `diagnostics`
 *   option decides whether it shows). When the engine or the step cannot load (offline, say), a click
 *   gives the browser's plain print, once the faces that are on their way have come (plainPrint): one print
 *   for the last press, however many came before it, and none once the icon has left the page. On close
 *   the focus comes back here. aria-haspopup, aria-expanded
 *   and, while open, aria-controls say what it opens. The server renders it as the browser's first render
 *   does, closed, so hydration has nothing to change.
 *
 * HOW TO CHANGE IT
 *   The drawing: ICON_PATH. What a click opens: openStudio(). The look: _button.scss. Its render test:
 *   __tests__/printButton.test.mjs.
 */

import React, { useId, useRef, useState } from 'react';
import { load } from './loader.js';

/** Fetches the options step's chunk; later calls reuse the first fetch. */
const importStudio = () => import(/* webpackChunkName: "print-studio" */ './Studio/Studio.jsx');

/** A printer on a 24 by 24 grid (the prototype's icon). */
const ICON_PATH = 'M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z';

/** The longest the plain print waits for faces that are on their way, in ms: as long as a browser itself waits (lib/print/faces.js > PRINT_WAIT_MS). */
export const FACES_WAIT_MS = 3000;

/**
 * The browser's plain print, for where the step cannot open. A print that a script calls for pauses the page
 * (lib/print/paused.js), and a face still on its way cannot arrive in that pause: where the stylesheet shows
 * no stand-in for it (the faces of the maths), its words were missing from the paper, by test. A print the
 * browser begins itself waits for such a face. So the call waits too, where a face is on its way, and no
 * longer than FACES_WAIT_MS; with none on its way it is made at once. `holds()` is asked as the wait ends:
 * false, and nothing is printed (the icon says so where the press is no longer the reader's wish: openStudio).
 */
export function plainPrint(win = window, holds = () => true) {
	const fonts = win.document.fonts;
	if (!fonts || fonts.status !== 'loading' || !fonts.ready || typeof fonts.ready.then !== 'function') {
		win.print();
		return;
	}
	let called = false;
	const call = () => {
		if (called) return;
		called = true;
		if (holds()) win.print();
	};
	fonts.ready.then(call, call);
	win.setTimeout(call, FACES_WAIT_MS);
}

export default function PrintButton({ label }) {
	const button = useRef(null);
	const studioId = useId();
	const [open, setOpen] = useState(null);
	/** How often the icon was pressed: only the last press may still print, and only while the icon is on the page. */
	const presses = useRef(0);

	/** The pointer or the focus is on the icon: fetch what a click needs now (a failure here is the click's to meet). */
	function warm() {
		// The engine first: each chunk's stylesheet joins <head> when it is asked for, and the step's must follow
		// the edition's (shared/css/print-edition.scss), which holds rules of the preview it draws on.
		load().catch(() => {});
		importStudio().catch(() => {});
	}

	/**
	 * Opens the options step once the engine and the step's chunk are there; `diagnostics` = the report tool
	 * was asked for. If either cannot load, the reader gets the browser's plain print (SPEC 6, rule 1).
	 * (The step is drawn as the component the fetched chunk holds, with no lazy component and no Suspense
	 * around it: React shows a Suspense fallback first even for a chunk already fetched, and then holds the
	 * content back for 300 ms so that the two do not flicker. Every opening was that much slower, by test.)
	 * The plain print is the last press's alone, and only while the icon is on the page (holds): a fetch can
	 * take its time to fail and the print may wait for faces, and by then the reader may have pressed again,
	 * have the step open after all, or have gone to another page. Without it each press brought a print dialog
	 * of its own, one came up over the open step, and one printed the page gone to: by test.
	 */
	function openStudio(diagnostics) {
		const press = (presses.current += 1);
		const holds = () => presses.current === press && button.current !== null;
		Promise.all([load(), importStudio()]).then(
			([engine, step]) => {
				if (engine) setOpen({ engine, Studio: step.default, diagnostics });
			},
			() => {
				if (holds()) plainPrint(window, holds);
			},
		);
	}

	function close() {
		setOpen(null);
		// (without a scroll, as a dialog gives the focus back: the reader may have read on since the icon had it)
		button.current?.focus({ preventScroll: true });
	}

	function onKeyDown(event) {
		if (event.key !== 'Enter' || !event.altKey) return;
		event.preventDefault();
		openStudio(true);
	}

	return (
		<>
			<button
				ref={button}
				type="button"
				className="pe-print-btn"
				aria-label={label}
				aria-haspopup="dialog"
				aria-expanded={open ? 'true' : 'false'}
				aria-controls={open ? studioId : undefined}
				onPointerEnter={warm}
				onFocus={warm}
				onClick={(event) => openStudio(event.altKey)}
				onKeyDown={onKeyDown}>
				<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
					<path d={ICON_PATH} />
				</svg>
			</button>
			{open && <open.Studio id={studioId} engine={open.engine} diagnostics={open.diagnostics} onClose={close} />}
		</>
	);
}
