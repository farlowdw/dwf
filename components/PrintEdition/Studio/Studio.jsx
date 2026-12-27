/**
 * Studio.jsx — the options step: the dialog a reader meets after clicking the print icon. It is one lazy
 * chunk ("print-studio") that PrintButton.jsx fetches when the icon is reached, so no page loads any of it
 * before. It puts the page in the print edition, shows the sheets that will print (Preview.jsx) beside the
 * choices drawn from the option schema (Panel.jsx), keeps the sheet count up to date, hosts the report
 * tool when asked for (Diagnostics.jsx), and gives the page back to the letter on every way out.
 *
 * WHAT THE READER SEES
 *   The dialog is as large as the window and holds two things: the stage (.pe-s-preview), where the preview
 *   shows one sheet at a time on a desk, and the panel (.pe-s-panel) with the head, the choices and the foot
 *   (the count, the paper, Print). In a wide window the stage is at the left and the panel a column at the
 *   right; in a narrow one the stage is above and the panel is docked to the foot of the window. Nothing of
 *   the page shows as a page behind them: what the reader sees of it is the sheet it prints as. Which of the
 *   two layouts, and whether targets are sized for a finger, is decided here from the real window
 *   (dom.js > layoutOf) and written on the dialog as data-layout, data-short and data-touch: the stylesheet
 *   has no width query (styles.module.css says why).
 *
 * WHAT IT DOES, IN ORDER (the prototype's openStudio, apply, countSoon, countNow and closeStudio)
 *   Open      in three beats, each drawn before the next begins (afterPaint), so that the press on the icon is
 *             answered at once however long the page is. (1) showModal(): the dialog with its heading, the
 *             stage as plain desk, busy (the bar runs); the page behind is inert and the dialog sits in the
 *             top layer, out of the edition's way; the focus goes to the heading, never to Print. (While
 *             the browser prints, and only then, the dialog is not modal: see Print.) (2)
 *             Where the icon was pressed in the first instant of a visit, what the engine prepares at the
 *             page's load may not be there yet (the mark of the codes, a poster, the diagrams): the step
 *             waits for it with the bar running, a second and a half at the most (edition.prepared():
 *             lib/print/registry.js, PUT ON EARLY), so that the page is dressed once, with what came. At
 *             every other opening nothing is waited for. Then
 *             edition.enter(null, { studio, focus }) with the session's choices: the page is dressed for
 *             paper, which on a long page takes a third of a second (by test: before this order the dialog
 *             showed only after it). `focus` is the element that had the focus before the dialog took it,
 *             the icon: the edition gives it back. The window goes to the top, the panel shows its choices.
 *             (3) the first count: its layout is the first the preview shows (the preview lays nothing out
 *             of its own before it). No edition, or an enter that fails: onClose() at once.
 *   Faces     every count but a print's waits for the faces the edition calls for (edition.faces(): its
 *             type can need a face the screen never used, and the browser fetches it only once a layout
 *             asks; counted before it is there, a page is counted in its stand-in's widths), and for the
 *             pictures of the article that are on their way. Nothing is waited for where none is on its
 *             way, which is most counts but the first of a page view. A face or a picture that arrives
 *             after a count even so has the sheets counted once more (countAgain), however late: the step
 *             waits for the first file to come, a moment longer for the others
 *             (edition.faces({ patient: true })), counts, and waits for the rest in turn; the same for
 *             what the engine prepares beside the page and that came after the page was dressed (the
 *             answer's `pieces`). A wait that ends with nothing arrived (a file failed, the faces let go)
 *             counts nothing: the sheets shown are right as they are. So the number the step shows is the
 *             number of the page as it prints. The same for a part of the page that the site draws late
 *             (edition.changed(): lib/print/lifecycle.js, THE PAGE CHANGED UNDER THE EDITION).
 *             ONE wait stands at a time (waitOn): every count the step makes begins a new one, for the
 *             files and for the page together, and what an older one hears is dropped. (With a wait
 *             begun by each of the two, every arrival was counted by both, and each of those counts
 *             began two more: a page whose pictures came one by one was counted 25 times in 24 s.)
 *             Files that come without end are counted AGAIN_MOST times as they come, and after that
 *             only once nothing more has come for AGAIN_QUIET_MS: a page that never rests is not
 *             counted without end, and one that does rest shows its own number in the end.
 *   A choice  shows in the panel AT ONCE (view.chosen: the options as they will be), the dialog is marked
 *             busy (data-busy: a bar runs along the stage, the papers stay blank) and the count dims; the
 *             engine's work follows once the browser has drawn that (dom.js > afterPaint), because it holds
 *             the page for its length (over a second on a long page, by test: a control that only moved
 *             when the work was done read as stuck). Choices made meanwhile wait together and are applied
 *             as one. The work: the preview's sheets come down first (pager.down(): they must be gone
 *             before the engine takes the page's changes back), then edition.apply(patch): the engine lays
 *             the edition out again and keeps the choice for the session (it never keeps the choices that
 *             belong to one page). The count follows a moment later (dom.js > countTimer), unless a newer
 *             choice came first; meanwhile the last count stands dimmed and unspoken (data-pending,
 *             aria-busy): no stale number passes for current. The sheets are shown once, from the
 *             count's own layout (the edition hands it to the preview's pager: lifecycle.js count(),
 *             preview/pager.js take()); the preview's prop `settling` keeps it from laying them out
 *             before that.
 *   The count one number everywhere: the count line shows the engine's count of the choices in force
 *             (edition.count()), the preview pages through the sheets of the page as counted, and when
 *             someone else counts while the dialog is open (window.__pe.count(), a print) the preview says
 *             so (onPager) and the count line reads the engine's count again.
 *   Print     the count of these choices, made now if it is still due, then edition.print(), which waits
 *             for what the choices asked for and for faces on their way (with their limit) before it counts
 *             and prints. When the browser's print dialog closes (this print, or any other while the step
 *             is open) the focus goes back to the control that had it, else to Print (dom.js >
 *             focusAfterPrint), and the preview puts its sheets back (preview/pager.js > A PRINT).
 *             For the length of a print the dialog leaves its modal state and stays in the top layer,
 *             where the browser has popovers (dom.js > printLift): a modal dialog makes the page inert, and
 *             a browser writes no tags for an inert page into the PDF (nor bookmarks, where a PDF is made
 *             with those). The dialog looks the same meanwhile; its `open` is false then (shown()), and
 *             the close event that the move sends closes nothing. A print already on its way as the step
 *             opens is taken as one that begins then. Whoever listens for a print asks shown(), never the
 *             dialog's `open`: browsers differ in which listener of a print they call first.
 *             A press made while a print held the thread (its count, the browser's dialog) is that
 *             same wish come late, and is dropped: it would open a second dialog as the first closes.
 *   Close     the Close button, Escape (not while the dialog is out of its modal state for a print), or
 *             the page going away (a new page view, the edition gone): edition.exit() (the page as it was,
 *             the scroll and the mark of the open step included), the dialog closes, then onClose(), which
 *             gives the focus back to the icon (PrintButton.jsx: after a print the dialog itself gives it
 *             to the control it was shown from last, which is one of its own).
 *   Keys      Tab and Shift+Tab stay inside; Enter turns a switch or a tick box as Space does; the tone
 *             tiles move with the arrows. Ctrl/Cmd+P stays the browser's: the engine prints the edition.
 *   Phone     the handle in the head makes the panel taller and back (data-tall on the dialog; edition.tall()
 *             tells the engine, whose mark html[data-pe-studio] then reads 'tall'), by a tap, a drag up or
 *             down, or Enter and Space.
 *
 * PROPS (from PrintButton.jsx)
 *   id           the dialog's id: the icon's aria-controls
 *   engine       { setPage, getEdition, t, config } (engine.js > start)
 *   diagnostics  the icon was clicked with Option or Alt held; the plugin's `diagnostics` option decides
 *   onClose      called on every close
 *
 * HOW TO CHANGE IT
 *   What the dialog shows: Panel.jsx, rows.jsx, and its head here (Head). Which rows and where: schema.js.
 *   The count's timing, the tab order, the stacking of rows, where the layout turns narrow: dom.js. The
 *   look: styles.module.css. The preview's own look, and the page while its sheets are shown:
 *   shared/css/print/_preview.scss; the page while the step is open: shared/css/print/_studio.scss.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useLocation } from '@docusaurus/router';
import { handOf } from '../../../lib/print/measure/landscape.js';
import { defaultsFor, withPatch } from '../../../lib/print/options.js';
import { findReadyPdf } from '../../../lib/print/pdfs.js';
import { normalisePath } from '../rules.js';
import Diagnostics from './Diagnostics.jsx';
import Panel from './Panel.jsx';
import Preview from './Preview.jsx';
import ReadyPdf from './ReadyPdf.jsx';
import { afterPaint, countTimer, edges, findMark, focusAfterPrint, focusMark, layoutOf, printLift, readerMode, runBar, sectionsOf, stackedRows, tabbables, toolFolded, wrapTarget } from './dom.js';
import { heldPresets, originalOf, tilePatch } from './schema.js';
import './styles.module.css';

/** The close button's cross, on a 10 by 10 grid (the prototype's). */
const CROSS = 'M1 1l8 8M9 1l-8 8';

/** A drag of the phone's handle longer than this (px) sets the height by its direction; a shorter one is a tap. */
const DRAG_PX = 16;

/** A click on the handle this soon (ms) after a touch or a press on it ended is that same gesture's: already handled. */
const SAME_GESTURE_MS = 700;

/** Inputs that Enter turns, as Space does. */
const TURNED_BY_ENTER = 'input[type="checkbox"], input[type="radio"]';

/** The step's Print button (Panel.jsx), where the focus goes after a print when the control that had it is gone. */
const PRINT_BUTTON = '.pe-s-print';

/**
 * How many times the sheets are counted once more for the same choices as files come, each as it comes: a page
 * whose own script asks for a failing file again from its error handler has a file "come" without end, each one
 * a whole count, and the thread was never free (295 counts in 35 s on a short page). A page of 32 animations
 * that come one by one on a slow line needs about a dozen. The next choice, and a print, count as ever.
 */
const AGAIN_MOST = 24;

/**
 * Past AGAIN_MOST, what has come is counted only once nothing more has come for this long (ms): the page above
 * is then not counted at all while its files keep failing, and a page whose many files do come in the end (more
 * than AGAIN_MOST arrivals, a slow line) shows its own number once they have. (Stopped for good at AGAIN_MOST, the
 * step kept a number that was no longer the page's.)
 */
const AGAIN_QUIET_MS = 3000;

/**
 * What Reset applies: every row's default, the tone and the paper in use, and the page's own choices as the
 * page first had them. For the wide pieces the reader turned (the switches under the sheet) that is upright:
 * an empty list, not "none given", which would bring the page's turns back from the session's memory
 * (measure/landscape.js forgets a page whose list is given empty).
 */
export function resetPatch(options, siteDefaults) {
	const { tone, paper } = options;
	return { ...defaultsFor(siteDefaults), tone, paper, turned: [] };
}

/**
 * The options the panel is drawn from: the edition's, with the reader's turned pieces as the last count used
 * them (measure/landscape.js handOf). After a reload or a new opening those come from the session's memory, not
 * from the options (a page's own choice is never kept with them), and Reset must show while they are in force.
 */
export function panelOptions(options, hand) {
	return Array.isArray(hand) && hand.length && !(Array.isArray(options.turned) && options.turned.length) ? { ...options, turned: hand } : options;
}

/** The head of the dialog: the handle of the phone's taller panel, the heading that names the dialog, Close. */
export function Head({ base, t, tall, grab, onClose }) {
	return (
		<div className="pe-s-head">
			<button type="button" className="pe-s-grab" aria-label={t('studioTall')} aria-pressed={tall ? 'true' : 'false'} {...grab} />
			<h2 id={`${base}-title`} tabIndex={-1}>
				{t('studioTitle')}
			</h2>
			<button type="button" className="pe-s-close" aria-label={t('studioClose')} onClick={onClose}>
				<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
					<path d={CROSS} />
				</svg>
			</button>
		</div>
	);
}

export default function Studio({ id, engine, diagnostics, onClose }) {
	const { t, config } = engine;
	const withDiagnostics = config.diagnostics === 'everyone' || (config.diagnostics === 'owner' && Boolean(diagnostics));
	const dialog = useRef(null);
	const stage = useRef(null);
	/** The edition this dialog holds, from its enter to its exit. */
	const held = useRef(null);
	const done = useRef(onClose);
	done.current = onClose;
	const closing = useRef(false);
	const timer = useRef(null);
	if (timer.current === null) timer.current = countTimer(window);
	/** The options a count is due for; null while none is. */
	const due = useRef(null);
	/** The reader's choices not yet given to the engine, as one patch (null: none), and the way to call their work off. */
	const waiting = useRef(null);
	const working = useRef(null);
	/** The way to call the opening count off (it waits for the dialog's first paint); null once it ran or was called off. */
	const opening = useRef(null);
	/** How many times the sheets were counted once more since the last count of the choices (AGAIN_MOST). */
	const again = useRef(0);
	/** The wait that stands (waitOn): every count the step makes begins the next, and what an older one hears is dropped. */
	const turn = useRef(0);
	/** The promise of the page's watch that the step listens to (watchOn): listened to once, whoever asks again. */
	const watched = useRef(null);
	/** Past AGAIN_MOST: the timer of the count that waits for the files to rest; null for none. */
	const resting = useRef(null);
	/** When the last print was over, by the clock of the events' time stamps: a press made before that is dropped (act.print). */
	const printedAt = useRef(0);
	/** Where a touch or press on the handle began (clientY), and when the last one ended (event time). */
	const downAt = useRef(null);
	const gestureAt = useRef(Number.NEGATIVE_INFINITY);
	const refocus = useRef(false);
	/** Gives the focus back once the browser's print dialog has closed (cancel(), or null); the control that had it last. */
	const printFocus = useRef(null);
	const lastFocus = useRef(null);
	/** The dialog out of its modal state while the browser prints (dom.js > printLift); null before the opening and after the close. */
	const lift = useRef(null);
	const measuredFor = useRef('');
	const [view, setView] = useState(null);
	const [count, setCount] = useState(null);
	const [pending, setPending] = useState(false);
	/** True from the opening, and from a choice, until the sheets of the count are shown: the stage's bar runs, the papers wait. */
	const [busy, setBusy] = useState(true);
	// (a print that waits for something that is on its way: act.print)
	const [waits, setWaits] = useState(false);
	const [tall, setTall] = useState(false);
	/** `tall` as it stands now, for the opening (the handle can be pulled before the edition is on). */
	const tallNow = useRef(false);
	tallNow.current = tall;
	const [stacked, setStacked] = useState([]);
	const [sectionsOpen, setSectionsOpen] = useState(false);
	const [changeKey, setChangeKey] = useState(0);
	const [pager, setPager] = useState(null);
	/** The page's ready-made PDF ({ address, sheets, bytes }) when the site makes them and lists the page; else null. */
	const [pdf, setPdf] = useState(null);
	/** The preview's pager, for what must happen before the next render sees it (down() before a change). */
	const pagerNow = useRef(null);
	const [layout, setLayout] = useState(() => layoutOf(window));
	/** Whether the report tool starts folded to its heading: decided once, from the window the dialog opened in. */
	const [toolStartsFolded] = useState(() => toolFolded(window));
	const [, setWidth] = useState(0);
	const [ui] = useState(() => readerMode(document));
	/** The tone the session holds, for the dialog as it is first drawn (the desk under a dark sheet): the edition says it once it is on. */
	const [toneFirst] = useState(() => {
		const edition = engine.getEdition();
		return edition && edition.options ? edition.options.tone : undefined;
	});
	const location = useLocation();

	/** The preview's sheets taken down, the reader's place kept: before anything of the edition is taken back. */
	function sheetsDown() {
		if (pagerNow.current) pagerNow.current.down();
	}

	/** Whether the dialog is on screen: open, or out of its modal state for a print (its `open` is false then). */
	function shown() {
		const box = dialog.current;
		return Boolean(box) && (box.open || Boolean(lift.current && lift.current.lifted()));
	}

	/** Whether the dialog is being moved between its two states just now: a change of focus then is not the reader's. */
	function liftMoving() {
		return Boolean(lift.current && lift.current.moving());
	}

	/** The dialog taken off the screen, from either state. */
	function boxDown() {
		if (lift.current) lift.current.release();
		lift.current = null;
		if (dialog.current && dialog.current.open) dialog.current.close();
	}

	/**
	 * When the browser's print dialog closes, the focus goes back to the control that had it as the print
	 * started (Print, or a control of the preview, found again if it was drawn afresh), else to Print: never
	 * left on the page's body behind the modal dialog. Asked on every print while the step is open (Print,
	 * Ctrl/Cmd+P, the browser's menu): `lastFocus` is the control that had the focus last in the dialog.
	 */
	function givePrintFocusBack() {
		const box = dialog.current;
		if (!box) return;
		// (The dialog itself is a place the focus can be, by a press on empty room of the panel, and is named as it
		// is: Firefox does not leave the focus on it through the dialog's move, and the control used last took it.)
		const at = document.activeElement;
		const mark = at === box ? { element: box } : focusMark(at, box) || lastFocus.current;
		if (printFocus.current) printFocus.current();
		printFocus.current = focusAfterPrint(window, () => findMark(mark, box), () => box.querySelector(PRINT_BUTTON));
	}

	/** Lets the edition go and gives the page back, once. */
	function leave() {
		timer.current.cancel();
		// (what a wait hears from now on is nobody's)
		turn.current += 1;
		watched.current = null;
		if (resting.current !== null) window.clearTimeout(resting.current);
		resting.current = null;
		if (opening.current) opening.current();
		opening.current = null;
		if (working.current) working.current();
		working.current = null;
		waiting.current = null;
		if (printFocus.current) printFocus.current();
		printFocus.current = null;
		due.current = null;
		const edition = held.current;
		held.current = null;
		if (!edition) return;
		sheetsDown();
		edition.exit();
	}

	/** Every way out: the page given back, the dialog closed, PrintButton told (it gives the focus back to the icon). */
	function close() {
		if (closing.current) return;
		closing.current = true;
		leave();
		boxDown();
		done.current();
	}

	/** The faces of the print type that are on their way, as a promise that is kept when they are there; null for none. */
	function facesOf(edition) {
		return typeof edition.faces === 'function' ? edition.faces() : null;
	}

	/**
	 * The faces that are on their way still, after a count made without them: a promise that is kept soon after
	 * the first of them has come or failed (lifecycle.js faces({ patient: true })), however long that takes; null
	 * for none. A file that never answers leaves the sheets as they were counted.
	 */
	function lateFacesOf(edition) {
		return typeof edition.faces === 'function' ? edition.faces({ patient: true }) : null;
	}

	/**
	 * The count of the choices in force, when one is due: now, or as soon as the faces the edition calls for
	 * are there (lifecycle.js faces(): a count made while one is on its way is a count of its stand-in's
	 * widths). `now`: counted with what is there (a print, and the count after that wait).
	 */
	function countNow(now = false) {
		const edition = held.current;
		if (!edition || due.current === null) return;
		const options = due.current;
		const wait = now ? null : facesOf(edition);
		if (wait) {
			wait.then(() => {
				if (held.current === edition && edition.entered && due.current === options) countNow(true);
			});
			return;
		}
		due.current = null;
		again.current = 0;
		const standing = edition.facts ? edition.facts.count : null;
		const counted = edition.count();
		setCount(counted);
		setPending(false);
		setBusy(false);
		setChangeKey((key) => key + 1);
		// (A face that is on its way even so, slower than the wait or called for by the count's own layout: the
		// sheets are counted once more when it is there, unless a choice or a count came first.)
		waitOn(edition, options);
		// (A count that someone else had made already, a print's or a tool's, is given back as it stands: no sheets
		// are put up for it, so heard() is not called, and when the sheets of that count came up this count was
		// still due and heard() began no watch. The page is watched from here, then, where those sheets are up.
		// A count made here has put its own sheets up, and heard() has begun the watch already.)
		if (counted === standing && sheetsUp()) watchOn(edition, options);
	}

	/** True while the preview's sheets are up, as its pager says (one that cannot say: as it was last heard of). */
	function sheetsUp() {
		const pager = pagerNow.current;
		return Boolean(pager) && (!pager.state || pager.state.open === true);
	}

	/**
	 * A page that changes under the edition while its sheets are shown (a part the site draws late, come after the
	 * edition was put on: lib/print/lifecycle.js, THE PAGE CHANGED UNDER THE EDITION) has the sheets counted once
	 * more, as for a face that came. The edition gives one promise while its watch stands, whoever asks: it is
	 * listened to once (`watched`), and what it tells is counted for the wait that stands THEN, not the one it was
	 * asked under (the watch can outlive a count that gave the standing number back). Asked each time the preview
	 * has put the sheets up (heard), and after a count of the step's that gave a standing number back while its
	 * sheets are up (countNow): only while sheets stand, as the watch goes by the height the text has under
	 * them, whoever counted (the step, a print, a tool). A count or a print ends the watch with the sheets it
	 * took down, and the page is watched on once they are up again.
	 */
	function watchOn(edition, options) {
		const moved = typeof edition.changed === 'function' ? edition.changed() : null;
		if (!moved || watched.current === moved) return;
		watched.current = moved;
		moved.then((changed) => {
			if (watched.current === moved) watched.current = null;
			if (changed) countAgain(edition, options, { came: [], pieces: 1 }, turn.current);
		});
	}

	/**
	 * After every count the step makes: ONE wait for the files that count did not have (lateFacesOf); the page's
	 * own late parts are told by its watch (watchOn). Whichever tells first has the sheets counted once more, and
	 * that count begins the next wait. What an older wait hears is dropped (`turn`): the count made since was of
	 * the page with it, and that count's own wait has whatever is on its way still.
	 */
	function waitOn(edition, options) {
		turn.current += 1;
		const mine = turn.current;
		if (resting.current !== null) window.clearTimeout(resting.current);
		resting.current = null;
		const late = lateFacesOf(edition);
		if (late) late.then((waited) => countAgain(edition, options, waited, mine, true));
	}

	/**
	 * The sheets counted once more for the same choices, after a wait for faces or pictures that the count before
	 * it did not have: only where one of them has come (`waited.came`, `waited.pictures.came`), or where more of
	 * what the engine prepares is there than the page was dressed with (`waited.pieces`: the count runs the pieces
	 * again). A wait that ended with nothing arrived, a
	 * file failed or the faces let go, changes nothing on the page: a whole count for it kept the step busy
	 * for one to three seconds on a long page, and showed the same sheets. Whatever is on its way still is
	 * waited for in turn.
	 * Counted AFRESH, whoever has counted since: the engine knows nothing of a face that only the layout of a
	 * count called for after that count's notes were taken, so a count that stands cannot be taken for one that
	 * had every file there. (The price, known and left: with two files late, a print that comes in the second
	 * and a half between the first arrival and the end of this wait has made that very count, and it is made
	 * once more. Asking for the standing count there would be right but for such a face, come unheard.)
	 * `mine`: the wait it was heard by; dropped where a newer count has begun another (waitOn). `files`: it was
	 * the wait for the files that told, which then goes on for what is on its way still. (Where the page's watch
	 * told, nothing goes on: the watch is asked again once the sheets are up, heard(), and a second wait for the
	 * files beside the one that stands was every arrival counted twice.)
	 */
	function countAgain(edition, options, waited, mine, files = false) {
		// (heard by a wait that a newer count has taken the place of: that count had it, or its own wait has)
		if (turn.current !== mine) return;
		if (held.current !== edition || !edition.entered || edition.options !== options) return;
		if (due.current !== null || waiting.current !== null || working.current !== null) return;
		// (a picture that has come or failed is an arrival as a face is: lifecycle.js > A COUNT WITHOUT A PICTURE;
		// and so is what the engine prepares, come after the pieces ran: `pieces`, WHAT CAME AFTER THE PIECES there)
		if (!waited || !Array.isArray(waited.came) || waited.came.length > 0 || (waited.pictures && waited.pictures.came > 0) || waited.pieces > 0) {
			if (again.current < AGAIN_MOST || (waited && waited.rested)) {
				again.current += 1;
				setCount(edition.count({ fresh: true }));
				setChangeKey((key) => key + 1);
				waitOn(edition, options);
				return;
			}
			// (AGAIN_MOST: files that come without end are not counted without end. What has come is counted once
			// nothing more has come for AGAIN_QUIET_MS; each arrival meanwhile starts that time anew.)
			if (resting.current !== null) window.clearTimeout(resting.current);
			resting.current = window.setTimeout(() => {
				resting.current = null;
				countAgain(edition, options, { came: [], pieces: 1, rested: true }, mine);
			}, AGAIN_QUIET_MS);
		}
		// (the wait for the files goes on, for what is on its way still: only where it was that wait that told)
		if (!files) return;
		const late = lateFacesOf(edition);
		if (late) late.then((next) => countAgain(edition, options, next, mine, true));
	}

	/** The count of the choices in force, once the reader has stopped choosing: only if they are still the same. */
	function countSoon() {
		const edition = held.current;
		const options = edition.options;
		due.current = options;
		setPending(true);
		timer.current.soon(() => {
			if (held.current === edition && edition.entered && edition.options === options && due.current === options) countNow();
		});
	}

	/**
	 * The preview's pager, when it opens, closes, or has laid the sheets out afresh after a count. A count
	 * the dialog did not ask for (window.__pe.count(), a print) is the engine's count all the same: the count
	 * line reads it, unless a count of newer choices is on its way. The panel is given the edition's facts as
	 * they are now.
	 */
	function heard(next) {
		pagerNow.current = next;
		setPager(next);
		const edition = held.current;
		const facts = edition && edition.entered ? edition.facts : null;
		const now = facts ? facts.count : null;
		if (now && due.current === null) setCount((before) => (before === now ? before : now));
		// (The engine puts the edition on again by itself once what a choice asked for by name is there
		// (lifecycle.js, askedFor): its facts are another object then, and what a count finds of the page, the wide
		// pieces a reader can turn, is written there. Read from the facts of the first dressing, their row was gone.)
		if (facts) setView((before) => (before && before.facts !== facts ? { ...before, facts, original: originalOf(facts) } : before));
		// (The sheets are up, after a count or after a print: from now on a page that changes under them is told.)
		if (next && facts && due.current === null && waiting.current === null && working.current === null) watchOn(edition, edition.options);
	}

	/** The options as the panel shows them: the engine's, with the choices that still wait. */
	function chosenOptions() {
		const edition = held.current;
		return waiting.current ? withPatch(edition.options, waiting.current, config.defaults) : edition.options;
	}

	/** The waiting choices given to the engine: the edition laid out again with them, then its count on its way. */
	function work() {
		working.current = null;
		const edition = held.current;
		const patch = waiting.current;
		waiting.current = null;
		if (!patch) return;
		if (edition && edition.entered) sheetsDown();
		const facts = edition && edition.entered ? edition.apply(patch) : null;
		if (!facts || !facts.entered) {
			close();
			return;
		}
		setView((before) => ({ ...before, facts, chosen: null, original: originalOf(facts) }));
		countSoon();
	}

	/**
	 * A reader's choice: shown in the panel at once, worked in after the browser has drawn that. A count
	 * of the choices before it is dropped; a choice made while another waits joins it.
	 */
	function apply(patch) {
		const edition = held.current;
		if (!edition || !edition.entered) {
			close();
			return;
		}
		waiting.current = { ...(waiting.current || {}), ...patch };
		timer.current.cancel();
		due.current = null;
		const chosen = chosenOptions();
		setView((before) => ({ ...before, chosen }));
		setPending(true);
		setBusy(true);
		if (working.current === null) working.current = afterPaint(window, work);
	}

	/** The waiting choices worked in now (before a print: what prints is what the panel shows). */
	function workNow() {
		if (working.current === null) return;
		working.current();
		work();
	}

	/** The phone's taller panel on or off; the edition carries the mark the page's rules read. */
	function setTallTo(on) {
		if (held.current) held.current.tall(on);
		setTall(on);
	}

	const act = {
		choose: apply,
		// (a tile whose starting point holds lets go: schema.js tilePatch)
		preset(preset) {
			if (held.current) apply(tilePatch(preset, chosenOptions(), config.defaults));
		},
		// Every row, every section and every tab name back as the page first had them; the tone and the paper
		// stay. The link goes once it is used, so the focus moves to the starting point that holds then.
		reset() {
			if (!held.current) return;
			refocus.current = true;
			apply(resetPatch(chosenOptions(), config.defaults));
		},
		print(event) {
			// (A press made before the last print was over: it waited in the browser's queue while that print's count
			// or the browser's dialog held the thread, and would open a second dialog as the first closes.)
			if (event && typeof event.timeStamp === 'number' && event.timeStamp < printedAt.current) return;
			const edition = held.current;
			if (!edition || !edition.entered) {
				close();
				return;
			}
			workNow();
			if (held.current !== edition || !edition.entered) return;
			timer.current.cancel();
			// (the focus goes back to Print when the browser's dialog closes: givePrintFocusBack, now and again on beforeprint)
			givePrintFocusBack();
			// What the choices ask for may still be on its way (a document's pages), or a face, or a picture: the print
			// waits for it, and the count with it. The bar runs until the print has gone out (data-waits: the bar
			// alone, the sheets stay as they are): at rest nothing else on the step would say that it is at work, and
			// a reader who sees nothing for a second or two presses again.
			const waits = edition.print();
			countNow(!waits);
			if (waits && typeof waits.then === 'function') {
				setWaits(true);
				const gone = () => {
					printedAt.current = performance.now();
					setWaits(false);
				};
				waits.then(gone, gone);
			} else printedAt.current = performance.now();
		},
		foldSections: () => setSectionsOpen((open) => !open),
		scrolled: () => edges(dialog.current),
	};

	// The handle: a touch or a press is read when it ends (a drag sets the height by its direction, a tap turns
	// it); a click is read only when no such gesture just ended on the handle: Enter, Space, a screen reader.
	const grab = {
		onPointerDown(event) {
			downAt.current = event.clientY;
			try {
				event.currentTarget.setPointerCapture(event.pointerId);
			} catch {
				// Without the capture a tap still works.
			}
		},
		onPointerUp(event) {
			if (downAt.current === null) return;
			const moved = event.clientY - downAt.current;
			downAt.current = null;
			gestureAt.current = event.timeStamp;
			setTallTo(Math.abs(moved) > DRAG_PX ? moved < 0 : !tall);
		},
		onPointerCancel() {
			downAt.current = null;
		},
		onClick(event) {
			if (event.timeStamp - gestureAt.current < SAME_GESTURE_MS) return;
			setTallTo(!tall);
		},
	};

	function onKeyDown(event) {
		if (event.key === 'Tab') {
			const target = wrapTarget(tabbables(dialog.current), document.activeElement, event.shiftKey);
			if (target) {
				event.preventDefault();
				target.focus();
			}
		} else if (event.key === 'Enter' && event.target.matches(TURNED_BY_ENTER)) {
			event.preventDefault();
			event.target.click();
		}
	}

	/**
	 * The second beat of the opening: the page dressed for paper with the session's choices, the panel drawn with
	 * its choices, and the first count on its way. `focusBefore` is what had the focus before the dialog took it.
	 */
	function putOn(edition, focusBefore) {
		const facts = edition.enter(null, { studio: tallNow.current ? 'tall' : true, focus: focusBefore });
		if (!facts || !facts.entered) {
			close();
			return;
		}
		held.current = edition;
		window.scrollTo(0, 0);
		const { ctx } = edition;
		const options = edition.options;
		due.current = options;
		// (rendered now, not when React next gets to it: the frame that afterPaint waits for must draw the
		// panel's choices, or the count, which holds the page for its length, would run before they show)
		flushSync(() => {
			setView({ facts, sections: sectionsOf(ctx), original: originalOf(facts), exactBrowser: Boolean(ctx && ctx.caps.exactCount) });
			setPending(true);
		});
		// The ready-made PDF: asked for only where the site makes them, the manifest once per window (pdfs.js).
		if (config.pdfs && ctx) {
			findReadyPdf(window, { pdfs: config.pdfs, baseUrl: ctx.site.baseUrl, permalink: ctx.page && ctx.page.permalink, normalise: normalisePath }).then((found) => {
				if (held.current === edition) setPdf(found);
			});
		}
		// The first count, as soon as the browser has drawn the panel's choices: there is no choosing to wait
		// out, and its layout is the first the preview shows. (A choice made before it drops it: due is then null.)
		opening.current = afterPaint(window, () => {
			opening.current = null;
			if (held.current === edition && edition.entered && edition.options === options && due.current === options) countNow();
		});
	}

	/**
	 * Runs `then` once what the engine prepares for the page is there: at once where it is, which is every opening
	 * but one in the first instant of a visit; else after edition.prepared(), which has its own limit (the dialog
	 * is up and its bar runs meanwhile). A close in between calls it off, as it calls the rest of the opening off.
	 */
	function whenPrepared(edition, then) {
		const early = typeof edition.prepared === 'function' ? edition.prepared() : null;
		if (!early || typeof early.then !== 'function') {
			then();
			return;
		}
		let off = false;
		opening.current = () => {
			off = true;
		};
		const go = () => {
			if (off) return;
			opening.current = null;
			then();
		};
		early.then(go, go);
	}

	// Open: the modal dialog and its heading first; the edition once the browser has drawn that; then the first count.
	useLayoutEffect(() => {
		closing.current = false;
		const edition = engine.getEdition();
		if (!edition) {
			closing.current = true;
			done.current();
			return undefined;
		}
		const box = dialog.current;
		// (what has the focus before the dialog takes it, the icon: the edition gives it back when it goes)
		const focusBefore = document.activeElement;
		try {
			box.showModal();
		} catch {
			// (a browser that will not show the dialog: the step closes and the page is as it was. Left to throw,
			// the whole page gave way to the site's own page for a crash: by test.)
			close();
			return undefined;
		}
		box.querySelector('h2').focus({ preventScroll: true });
		// The edition, as soon as the browser has drawn the dialog: dressing a long page holds it for a third of
		// a second, and a press that shows nothing for that long reads as not taken.
		opening.current = afterPaint(window, () => {
			opening.current = null;
			whenPrepared(edition, () => putOn(edition, focusBefore));
		});
		// Every print while the step is open gives the focus back after it (givePrintFocusBack), and has the dialog
		// out of its modal state for its length (printLift). The focus is noted before the dialog moves: the
		// listeners run in the order they are added here. (A change of focus that the move itself makes is not the
		// reader's, and is not noted.)
		const noteFocus = (event) => {
			if (liftMoving()) return;
			lastFocus.current = focusMark(event.target, box) || lastFocus.current;
		};
		box.addEventListener('focusin', noteFocus);
		window.addEventListener('beforeprint', givePrintFocusBack, true);
		// (While the dialog is out of its modal state for a print, the page behind it is not inert. The dialog's
		// own key handler keeps a Tab inside, but hears none while the focus is on nothing, as it is after a
		// control of the preview that had it was hidden for the print: Shift+Tab then went to the page behind, by
		// test. Such a Tab goes to the dialog's first stop, or to its last.)
		const tabIn = (event) => {
			if (event.key !== 'Tab' || !lift.current || !lift.current.lifted() || box.contains(document.activeElement)) return;
			const stops = tabbables(box);
			if (stops.length === 0) return;
			event.preventDefault();
			stops[event.shiftKey ? stops.length - 1 : 0].focus();
		};
		window.addEventListener('keydown', tabIn, true);
		// (A print can be on its way already: begun before the dialog was drawn, with the browser still waiting
		// for a face, it lays the page out under the dialog. The engine knows of it in two ways: an edition that
		// is on before the step has put it on is a print's own, until that print's end; and a print begun under
		// a step that has closed since is known by its age. Either is taken as a print that begins now. Where
		// the dialog cannot be shown again after a print, the step closes.)
		const printing = edition.entered === true || edition.printing === true;
		if (printing) givePrintFocusBack();
		lift.current = printLift(window, box, { printing, lost: close });
		return () => {
			box.removeEventListener('focusin', noteFocus);
			window.removeEventListener('beforeprint', givePrintFocusBack, true);
			window.removeEventListener('keydown', tabIn, true);
			leave();
			boxDown();
		};
	}, []);

	// While the step is busy the bar along the stage moves (dom.js > runBar): started as the dialog is first
	// drawn and as a choice is made, each time before the frame that the engine's work waits for.
	useLayoutEffect(() => {
		if (!busy && !waits) return undefined;
		return runBar(window, stage.current) || undefined;
	}, [busy, waits]);

	// After every render: the focus after Reset, the rows that stack (measured again only when the panel's
	// width or its rows change), and the fades at the scrolling edges.
	useLayoutEffect(() => {
		const box = dialog.current;
		if (!view || !box || !shown()) return;
		if (refocus.current && held.current) {
			refocus.current = false;
			const [preset] = heldPresets(view.chosen || held.current.options, config.defaults);
			const tile = box.querySelector(preset ? `[data-preset="${preset}"]` : '.pe-s-preset');
			if (tile) tile.focus({ preventScroll: true });
		}
		const rows = Array.from(box.querySelectorAll('.pe-s-body .pe-s-row[data-key]'), (row) => row.getAttribute('data-key')).join(' ');
		const panel = box.querySelector('.pe-s-panel');
		const width = panel ? panel.clientWidth : box.clientWidth;
		if (`${width} ${rows}` !== measuredFor.current) {
			measuredFor.current = `${width} ${rows}`;
			const next = stackedRows(box);
			if (next.join(' ') !== stacked.join(' ')) setStacked(next);
		}
		edges(box);
	});

	// A window that changes size: the layout is decided again, and the rows are measured again.
	useEffect(() => {
		const resized = () => {
			const next = layoutOf(window);
			setLayout((before) => (before.narrow === next.narrow && before.short === next.short && before.touch === next.touch ? before : next));
			setWidth(window.innerWidth);
		};
		window.addEventListener('resize', resized);
		return () => window.removeEventListener('resize', resized);
	}, []);

	// A new page view while open (the browser's Back, say): the engine has ended this edition; the dialog goes too.
	useEffect(() => {
		const edition = held.current;
		if (edition && (engine.getEdition() !== edition || !edition.entered)) close();
	}, [location]);

	const edition = held.current;
	return createPortal(
		<dialog
			ref={dialog}
			id={id}
			className="pe-studio"
			aria-labelledby={`${id}-title`}
			aria-modal="true"
			data-ui={ui}
			data-tone={view ? view.facts.options.tone : toneFirst}
			data-tall={tall ? '' : undefined}
			data-busy={busy ? '' : undefined}
			data-waits={waits ? '' : undefined}
			data-layout={layout.narrow ? 'narrow' : 'wide'}
			data-short={layout.short ? '' : undefined}
			data-touch={layout.touch ? '' : undefined}
			data-pe-diagnostics={withDiagnostics ? '' : undefined}
			onCancel={(event) => {
				event.preventDefault();
				close();
			}}
			// The browser closed it (an Escape it would not let be cancelled). A close event that finds the dialog
			// on screen is not the reader's: an older one's, from a mount React ran twice, or the one sent as the
			// dialog left its modal state for a print (shown()).
			onClose={() => {
				if (!shown()) close();
			}}
			onKeyDown={onKeyDown}>
			<div className="pe-s-shell">
				<div className="pe-s-preview" ref={stage}>{view && edition && <Preview edition={edition} t={t} changeKey={changeKey} settling={busy} onPager={heard} onOptions={apply} moving={liftMoving} />}</div>
				<div className="pe-s-panel">
					<Head base={id} t={t} tall={tall} grab={grab} onClose={close} />
					{view && edition && (
						<Panel
							base={id}
							t={t}
							options={panelOptions(view.chosen || view.facts.options, handOf(edition.ctx))}
							facts={view.facts}
							siteDefaults={config.defaults}
							sections={view.sections}
							original={view.original}
							count={count}
							pending={pending}
							exactBrowser={view.exactBrowser}
							stacked={stacked}
							sectionsOpen={sectionsOpen}
							diagnostics={withDiagnostics ? <Diagnostics edition={edition} t={t} pager={pager} folded={toolStartsFolded} /> : null}
							pdf={pdf ? <ReadyPdf base={id} t={t} pdf={pdf} /> : null}
							act={act}
						/>
					)}
				</div>
			</div>
		</dialog>,
		document.body,
	);
}
