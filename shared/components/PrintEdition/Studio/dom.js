/**
 * dom.js — what the options step reads from the browser and does there itself: the page's sections (for
 * the section list), the rows whose control must sit under its label, the fades at the scrolling edges,
 * the order Tab moves in, the reader's own colour mode, the timer of the sheet count, the focus given
 * back after the browser's print dialog (focusAfterPrint), and the dialog taken out of its modal state for
 * the length of a print, so that the PDF keeps its tags, and its bookmarks where it is made with them (printLift). Studio.jsx calls
 * these; nothing here writes to the reader's page (the dialog's own elements only), and every name of
 * someone else's markup comes from the engine's selectors (ctx.sel). __tests__/studioDom.test.mjs drives
 * the parts that need no layout with the engine's fake DOM, and __tests__/studioLift.test.mjs the dialog's
 * moves for a print (printLift) with a dialog that moves as a browser's does; the rest is proven in a browser.
 *
 * HOW TO CHANGE IT
 *   When the count runs after a choice: COUNT_DELAY_MS, IDLE_TIMEOUT_MS, IDLE_FALLBACK_MS (the
 *   prototype's countSoon). When a row stacks: STACK_ROOM. What counts as a place Tab stops: TABBABLE.
 *   Where the dialog turns to its narrow layout, and to its short one: NARROW_UP_TO, SHORT_UP_TO; from
 *   which width a low window keeps the sheet beside the panel: BESIDE_FROM. Below which window height the
 *   report tool starts folded: TOOL_OPEN_FROM. How long after a print the focus is looked after: FOCUS_FRAMES.
 *   How the dialog is shown while the browser prints, and when it is modal again: printLift.
 */

import { PRINT_WAIT_MS } from '../../../lib/print/faces.js';
import { isOurs } from '../../../lib/print/page.js';

/** After a choice, the count waits this long for the next one (ms)... */
export const COUNT_DELAY_MS = 90;

/** ...then for the browser to be idle, at most this long (ms)... */
export const IDLE_TIMEOUT_MS = 400;

/** ...or, where the browser has no idle wait, this long (ms). */
export const IDLE_FALLBACK_MS = 60;

/** A control beside its label may take half the row less this much (px) before it goes under the label. */
const STACK_ROOM = 24;

/** Elements Tab may stop at, before the checks in tabbables(). */
const TABBABLE = 'button, [href], input, select, textarea, summary, [tabindex]';

/** A window up to this wide (px) gets the narrow layout: the sheet above, the panel docked to the foot. */
export const NARROW_UP_TO = 860;

/** A narrow window up to this high (px) gives the panel all of it (a laptop screen at 200 % zoom). */
export const SHORT_UP_TO = 560;

/**
 * A window that low keeps the sheet beside the panel from this width (px) on, however narrow it counts
 * otherwise (a phone held sideways): stacked, there would be no room for a sheet at all.
 */
export const BESIDE_FROM = 600;

/** A window lower than this (px) gets the report tool folded to its heading at first. */
export const TOOL_OPEN_FROM = 760;

/**
 * How the dialog is laid out in this window: { narrow, short, touch }. Studio.jsx writes it on the dialog
 * as attributes and the stylesheet hangs its layouts on those, never on a width query: while the sheets
 * are shown, and during every count, the measure answers every width and height query of every stylesheet
 * for the paper, the dialog's own included. Narrow is a window up to NARROW_UP_TO wide, except a low one
 * that is BESIDE_FROM wide or more; short is a narrow window that is low. `touch` sizes the targets for a
 * finger: a narrow window, or a pointer that is coarse (that query the measure leaves to the browser).
 */
export function layoutOf(win) {
	const low = win.innerHeight <= SHORT_UP_TO;
	const narrow = win.innerWidth <= NARROW_UP_TO && !(low && win.innerWidth >= BESIDE_FROM);
	const coarse = typeof win.matchMedia === 'function' && Boolean(win.matchMedia('(pointer: coarse)').matches);
	return { narrow, short: narrow && low, touch: narrow || coarse };
}

/**
 * Whether the report tool starts folded to its heading in this window: a narrow one or a low one, where
 * the open tool would leave the choices too little room. The reader opens it with its heading.
 */
export function toolFolded(win) {
	return win.innerWidth <= NARROW_UP_TO || win.innerHeight < TOOL_OPEN_FROM;
}

/** The text of a heading as a reader sees it: no anchor link, nothing the edition added, a formula as its TeX. */
export function headingText(heading, sel) {
	let text = '';
	const visit = (node) => {
		if (node.nodeType === 3) {
			text += node.nodeValue;
			return;
		}
		if (node.nodeType !== 1 || isOurs(node) || node.matches(sel.docusaurus.hashLink)) return;
		if (node.matches(sel.katex.inline)) {
			const source = node.querySelector(sel.katex.source);
			text += source ? source.textContent : '';
			return;
		}
		for (const child of Array.from(node.childNodes)) visit(child);
	};
	for (const child of Array.from(heading.childNodes)) visit(child);
	return text.replace(/\s+/g, ' ').trim();
}

/**
 * The page's sections, for the section list: [{ id, n, label }], one per second-level heading of the text
 * that has an id (the option names sections by id). `ctx` is the edition's context while it is on.
 */
export function sectionsOf(ctx) {
	if (!ctx || !ctx.text) return [];
	const headings = Array.from(ctx.text.querySelectorAll(ctx.sel.html.sections)).filter((heading) => !isOurs(heading));
	return headings.map((heading, at) => ({ id: heading.id, n: at + 1, label: headingText(heading, ctx.sel) })).filter((section) => section.id);
}

/** The reader's own colour mode: the edition's record of it while on, else the page's (Docusaurus's data-theme). */
export function readerMode(doc) {
	const html = doc.documentElement;
	const mode = html.getAttribute('data-pe-ui') || html.getAttribute('data-theme');
	return mode === 'dark' ? 'dark' : 'light';
}

/**
 * The keys of the rows whose control is too wide to sit beside its label (it takes more than half the row,
 * or the label wraps): the prototype's stackRows, decided by measuring, since every word is the site's.
 * A row is measured beside its label: one drawn stacked loses its class for the measure and gets it back.
 */
export function stackedRows(dialog) {
	const keys = [];
	for (const row of dialog.querySelectorAll('.pe-s-body .pe-s-row[data-key]')) {
		const control = row.querySelector('.pe-seg');
		const label = row.firstElementChild && row.firstElementChild.firstElementChild;
		if (!control || !label || row.getClientRects().length === 0) continue;
		const was = row.classList.contains('pe-s-stack');
		if (was) row.classList.remove('pe-s-stack');
		const tooWide = control.offsetWidth > (row.clientWidth - STACK_ROOM) / 2 || label.getClientRects().length > 1;
		if (was) row.classList.add('pe-s-stack');
		if (tooWide) keys.push(row.getAttribute('data-key'));
	}
	return keys;
}

/** Marks whether more of the scrolling body lies above or below what shows: the stylesheet fades that edge. */
export function edges(dialog) {
	for (const box of dialog.querySelectorAll('.pe-s-body')) {
		box.toggleAttribute('data-above', box.scrollTop > 1);
		box.toggleAttribute('data-more', box.scrollTop + box.clientHeight < box.scrollHeight - 1);
	}
}

/** True for a radio Tab stops at: the checked one of its group, or the first while none is checked. */
function radioStop(radio, within) {
	if (radio.checked) return true;
	const group = Array.from(within.querySelectorAll('input[type="radio"]')).filter((each) => each.name === radio.name);
	return !group.some((each) => each.checked) && group[0] === radio;
}

/** The elements of `within` that Tab stops at, in document order. */
export function tabbables(within) {
	const win = within.ownerDocument.defaultView;
	return Array.from(within.querySelectorAll(TABBABLE)).filter((element) => {
		if (element.disabled || element.tabIndex < 0 || element.closest('[hidden], [inert]')) return false;
		if (element.getClientRects().length === 0 || win.getComputedStyle(element).visibility === 'hidden') return false;
		return element.type !== 'radio' || radioStop(element, within);
	});
}

/**
 * Where Tab (or Shift+Tab) from `from` must go so that the focus stays inside: the first stop after the
 * last, the last before the first; null when the browser's own move stays inside.
 */
export function wrapTarget(stops, from, backwards) {
	if (stops.length === 0) return null;
	const FOLLOWING = 4;
	const after = (a, b) => (a.compareDocumentPosition(b) & FOLLOWING) !== 0;
	if (backwards) return stops.some((stop) => stop !== from && after(stop, from)) ? null : stops[stops.length - 1];
	return stops.some((stop) => stop !== from && after(from, stop)) ? null : stops[0];
}

/**
 * The count's timer (the prototype's countSoon): soon(run) runs `run` once the reader has stopped choosing
 * (COUNT_DELAY_MS) and the browser is idle; a new soon() or cancel() drops the one before.
 */
export function countTimer(win) {
	let delay = null;
	let idle = null;
	const cancel = () => {
		if (delay !== null) win.clearTimeout(delay);
		if (idle !== null) idle.cancel();
		delay = null;
		idle = null;
	};
	const whenIdle = (run) => {
		if (typeof win.requestIdleCallback === 'function') {
			const handle = win.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
			return { cancel: () => win.cancelIdleCallback(handle) };
		}
		const handle = win.setTimeout(run, IDLE_FALLBACK_MS);
		return { cancel: () => win.clearTimeout(handle) };
	};
	return {
		soon(run) {
			cancel();
			delay = win.setTimeout(() => {
				delay = null;
				idle = whenIdle(() => {
					idle = null;
					run();
				});
			}, COUNT_DELAY_MS);
		},
		cancel,
	};
}

/**
 * Runs `run` once the browser has drawn what was just changed: after the next frame, in a task of its own.
 * The options step shows a choice in the panel first; the engine's work, which holds the page for its
 * length, follows. Returns the way to call it off. Without requestAnimationFrame: a timer of no length.
 */
export function afterPaint(win, run) {
	let frame = null;
	let task = null;
	const go = () => {
		frame = null;
		task = win.setTimeout(() => {
			task = null;
			run();
		}, 0);
	};
	if (typeof win.requestAnimationFrame === 'function') frame = win.requestAnimationFrame(go);
	else go();
	return () => {
		if (frame !== null && typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(frame);
		if (task !== null) win.clearTimeout(task);
		frame = null;
		task = null;
	};
}

/** How long the bar along the stage takes from one side to the other, ms. */
export const BAR_MS = 1050;

/**
 * Moves the bar that runs along the stage while a choice is worked in: the stage's ::before, which the
 * stylesheet draws as a still line. From one side to the other, over and over, by transform alone, which a
 * browser animates off the page's thread: the bar keeps moving while the engine holds the page. By script,
 * and not by a named animation of the stylesheet: a site's build gives the keyframes of each of its
 * stylesheets short names of its own (a, b, ...), and this sheet, which is loaded after the site's, would put
 * its `a` in the place of the site's `a` for the rest of the page view (on the public site a code editor's
 * flash, by test). Returns the way to stop it, or null where nothing moves and the line stands still: a
 * reader who asks for no motion, a browser that cannot animate a pseudo-element.
 */
export function runBar(win, stage) {
	if (!stage || typeof stage.animate !== 'function') return null;
	if (typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
	let run = null;
	try {
		run = stage.animate(
			[{ transform: 'translateX(-100%)', opacity: 1 }, { transform: 'translateX(100%)', opacity: 1 }],
			{ duration: BAR_MS, iterations: Infinity, easing: 'linear', pseudoElement: '::before' },
		);
	} catch {
		return null;
	}
	if (!run || typeof run.cancel !== 'function') return null;
	// (a browser that does not know `pseudoElement` would move the stage itself)
	if (!run.effect || run.effect.pseudoElement !== '::before') {
		run.cancel();
		return null;
	}
	return () => run.cancel();
}

/**
 * Where the focus is in the options step, as something to find again: the element, and its tag, class and
 * text or spoken name. The preview draws its switches and buttons afresh around a print (its sheets come
 * down for the browser's print and go up again after it), so the element itself may be gone by then. Null
 * for an element outside `within`, or `within` itself.
 */
export function focusMark(element, within) {
	if (!element || !within || element === within || !within.contains(element)) return null;
	return { element, tag: element.localName, cls: element.getAttribute('class') || '', name: element.getAttribute('aria-label') || element.textContent.trim() };
}

/** The element a focus mark names now: itself while it is on the page, else the one drawn in its place; null when there is none. */
export function findMark(mark, within) {
	if (!mark || !within) return null;
	if (mark.element.isConnected) return mark.element;
	const same = (element) => (element.getAttribute('class') || '') === mark.cls && (element.getAttribute('aria-label') || element.textContent.trim()) === mark.name;
	return Array.from(within.querySelectorAll(mark.tag)).find(same) || null;
}

/** For this many frames after the browser's afterprint the focus is looked after (the preview draws afresh meanwhile). */
export const FOCUS_FRAMES = 30;

/**
 * After the browser's print dialog closes the focus goes back to the control that had it when the print
 * started (the step's Print button, by a click or the keyboard; a switch of the preview for Ctrl/Cmd+P):
 * while the page is laid out for paper the preview's switches are drawn afresh, and the focus they held
 * falls to the page's body. `find()` gives that control (or `find` is the control); `fallback()` the one to
 * take when it is not there by the last frame. On the browser's afterprint, and on each of the FOCUS_FRAMES
 * frames after it, whenever the focus is on the body (or nowhere) the control gets it. Returns cancel(); a
 * later call should cancel the one before.
 */
export function focusAfterPrint(win, find, fallback = () => null) {
	const doc = win.document;
	const target = typeof find === 'function' ? find : () => find;
	let frame = null;
	let left = FOCUS_FRAMES;
	const give = (control) => {
		if (!control || control === doc.body || !control.isConnected || typeof control.focus !== 'function') return false;
		control.focus({ preventScroll: true });
		return true;
	};
	const back = () => {
		const now = doc.activeElement;
		if (now && now !== doc.body) return;
		if (!give(target()) && left === 0) give(fallback());
	};
	const step = () => {
		frame = null;
		left -= 1;
		back();
		if (left > 0) frame = win.requestAnimationFrame(step);
	};
	const after = () => {
		win.removeEventListener('afterprint', after);
		back();
		frame = win.requestAnimationFrame(step);
	};
	win.addEventListener('afterprint', after);
	return () => {
		win.removeEventListener('afterprint', after);
		if (frame !== null) win.cancelAnimationFrame(frame);
		frame = null;
	};
}

/**
 * OUT OF THE MODAL STATE WHILE THE BROWSER PRINTS
 *   A modal dialog makes everything behind it inert, and a browser leaves what is inert out of the tree it
 *   writes a PDF's structure from. A PDF made while the options step was open so had no tags, and no
 *   bookmarks where the browser writes those (Chrome, by test: asked through its tool interface, none of
 *   the 94 bookmarks and none of the 2381 tags of a page of 17 sheets, and every one with no step open; the
 *   document its own print dialog holds for "Save as PDF" has tags and never bookmarks, and had no tags.
 *   In Firefox the step made no difference to either, by test). For the length of a print the dialog is
 *   therefore shown another way, as a popover (popover="manual": no press beside it and no key closes it,
 *   only this code). It stays in the top layer, where it looks the same to the pixel (the page under it is
 *   scaled for the preview, and only the top layer is out of that), and the page behind it is not inert.
 *   When the print is over the dialog is modal again.
 *
 *   beforeprint: out of the modal state, in one go, before the browser lays the page out. Only the
 *   browser's own event counts: the engine sends a pair of its own to make a code editor refresh its print
 *   copy, which is no print (lib/print/forms/editor.js). afterprint: modal again. A browser that sends no
 *   afterprint: modal again at the reader's next press or key, `waitMs` or more after the print began (a
 *   print dialog lets neither through to the page; faces.js > PRINT_WAIT_MS says why not sooner). A print
 *   that was already on its way as the step opened (`printing`: the browser may still be waiting for a
 *   face, and lays the page out under the dialog when that wait is over) is taken as one that begins now.
 *   (Browsers differ in the order they call a window's listeners in: Chrome in the order they were added,
 *   Firefox and Safari the capturing ones first. What the engine does at a print's two events so runs
 *   with the dialog still modal in the one and already out of that state in the others; both are proven.)
 *
 *   A dialog takes the focus to its first stop every time it is shown, either way. Each move here leaves
 *   the focus on the element that had it, the dialog itself included (a press on empty room of the panel
 *   puts it there). Where that element cannot take it back just then (a turn button of the preview, hidden
 *   while the sheets are down for the print), the focus is left on none, never on the stop the browser
 *   chose: the step's care for the focus after a print (focusAfterPrint) gives it back once the control can
 *   take it. The dialog's close event, which the first move sends, is nobody's wish to close the step:
 *   lifted() says so while the dialog is out of the modal state (its `open` is false then), and moving()
 *   while a move is under way (the focus changes it makes are not the reader's).
 *   Where a browser has no popovers, or will not show the dialog as one, the dialog is modal as it was and
 *   the focus where it was: that print has no structure, and nothing else is lost. Where the dialog cannot
 *   be made modal again as the print ends, nothing shows the step any more and no event of the dialog's
 *   says so: `lost()` is called, for the step to close (the reader would else be left with the edition on
 *   the page and no way out of it). The same where the first move left the dialog down, the browser having
 *   refused both to show it as a popover and to make it modal again: the step is told as that print ends.
 *   (Its close event, on its way since the first step of the move, would say so too, but a page that the
 *   browser has paused for a print a script began hears no event of the page's own until the pause is over,
 *   and the step's own Print is such a print: the reader had no dialog, no icon and the edition on, by test.)
 *   A VIEW PINCHED LARGER: the browser brings what it focuses as it shows a dialog into view, and a pinched
 *   view jumped to the dialog's first stop at every print; the focus given back without a scroll does not
 *   bring it back. For the length of a move in a pinched view the browser is given a stop of no size to
 *   focus, in the middle of what is in view.
 *
 *   Returns { lifted(), moving(), release() }. release() takes the listeners off; a dialog still out of
 *   the modal state is taken down and not shown again (the step is closing).
 */
export function printLift(win, box, { waitMs = PRINT_WAIT_MS, printing = false, lost = null } = {}) {
	const doc = win.document;
	const able = Boolean(box) && ['showModal', 'close', 'showPopover', 'hidePopover'].every((name) => typeof box[name] === 'function');
	/** When the print began that took the dialog out of the modal state (the window's clock); null while it is modal. */
	let since = null;
	let moving = false;
	/** True from a first move that left the dialog down (the browser refused both states) until the step is told. */
	let fallen = false;
	const is = (state) => {
		try {
			return box.matches(state);
		} catch {
			// (a browser that does not know the state by this name is not in it)
			return false;
		}
	};
	/**
	 * One move of the dialog, with the focus left where it was: on the element that had it, or on none. (What
	 * the browser focused as it showed the dialog never keeps it: a control that cannot take the focus back
	 * just now leaves it on nothing. One whose focus() itself throws, which no control of the step does, is the
	 * limit: the blur after it is not reached, and the focus stays where the browser put it; the dialog is right
	 * in both of its states all the same, and the step is not taken for lost: by test.)
	 */
	const keeping = (move) => {
		const had = doc.activeElement;
		moving = true;
		// (A VIEW PINCHED LARGER, see above: a stop of no size for the browser to focus, where the reader looks)
		const seen = win.visualViewport;
		const stand = seen && seen.scale > 1 ? doc.createElement('span') : null;
		if (stand) {
			stand.tabIndex = -1;
			stand.setAttribute('autofocus', '');
			stand.style.cssText = `position:fixed;width:1px;height:1px;left:${seen.offsetLeft + seen.width / 2}px;top:${seen.offsetTop + seen.height / 2}px`;
			box.append(stand);
		}
		try {
			try {
				move();
			} finally {
				if (stand) stand.remove();
			}
			if (doc.activeElement === had) return;
			if (had && had !== doc.body && had.isConnected && box.contains(had) && typeof had.focus === 'function') had.focus({ preventScroll: true });
			const has = doc.activeElement;
			if (has !== had && has && has !== doc.body && box.contains(has) && typeof has.blur === 'function') has.blur();
		} finally {
			moving = false;
		}
	};
	/** The dialog modal, from whichever state a move left it in. */
	const modal = () => {
		if (is(':popover-open')) box.hidePopover();
		box.removeAttribute('popover');
		if (!box.open) box.showModal();
	};
	const out = () => {
		if (!able || since !== null || !box.open || !is(':modal')) return;
		try {
			keeping(() => {
				try {
					box.close();
					box.setAttribute('popover', 'manual');
					box.showPopover();
					since = win.performance.now();
				} catch {
					// (a browser that will not show it so: modal again within the same move, the focus too as it was)
					modal();
				}
			});
		} catch {
			// (nothing more to try: the dialog is as the browser left it. If it is down, its close event, on its
			// way since the first step of the move, finds it so and closes the step; where the page is paused for
			// this print and does not hear that event, the step is told as the print ends: after(). A dialog that
			// stands as a popover is not down: there only the focus could not be put back, and it is made modal
			// again as after any print.)
			fallen = since === null && !box.open;
		}
	};
	const back = () => {
		if (since === null) return;
		since = null;
		try {
			keeping(modal);
		} catch {
			// (the dialog is gone from the page, or the browser will not show it again)
			if (typeof lost === 'function') lost();
		}
	};
	const before = (event) => {
		if (event && event.isTrusted === false) return;
		// (a second print before the first one's end was told: waited for from its own beginning)
		if (since !== null) since = win.performance.now();
		else out();
	};
	const after = (event) => {
		if (event && event.isTrusted === false) return;
		if (fallen) {
			fallen = false;
			if (typeof lost === 'function') lost();
			return;
		}
		back();
	};
	const moved = (event) => {
		if (since === null || (event && event.isTrusted === false)) return;
		if (win.performance.now() - since < waitMs) return;
		back();
	};
	win.addEventListener('beforeprint', before, true);
	win.addEventListener('afterprint', after, true);
	win.addEventListener('pointerdown', moved, true);
	win.addEventListener('keydown', moved, true);
	if (printing) out();
	return {
		lifted: () => since !== null,
		moving: () => moving,
		release() {
			win.removeEventListener('beforeprint', before, true);
			win.removeEventListener('afterprint', after, true);
			win.removeEventListener('pointerdown', moved, true);
			win.removeEventListener('keydown', moved, true);
			if (since === null) return;
			since = null;
			try {
				if (is(':popover-open')) box.hidePopover();
			} catch {
				// (already down)
			}
			box.removeAttribute('popover');
		},
	};
}
