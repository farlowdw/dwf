/**
 * Preview.jsx — the preview pane of the options step: the sheets the reader is about to print, every one of
 * them, one under the other, in a pane that scrolls. The engine side (shared/lib/print/preview/pager.js) lays
 * the sheets out, draws the papers, their turn buttons and the desk into this component's pane and moves them
 * with its scroll; this file is its React face: the bar under the pane (previous, next, the caption with the
 * field that jumps to a sheet, the fit button), the keys and the swipe of the paged fall-back, and the one
 * polite live region.
 *
 * PROPS (the contract)
 *   edition    the engine's edition for this page (engine.getEdition()), already entered by the options
 *              step with { studio: true }; never null while the pane is mounted
 *   t          the words function (engine.t): every label comes from a key
 *   changeKey  a number the options step raises after every new count: when it changes (and the step is not
 *              settling), the preview sees to it that the sheets are shown (pager.keep(): laid out again
 *              unless they are already), with the reader's text where it stood
 *   settling   (optional) true from a choice until its count is made: the step is about to count, so the
 *              sheets are not laid out meanwhile (the papers stay blank until changeKey rises with settling
 *              false). Left out, the sheets are shown at every changeKey, as before the prop came.
 *   onPager    called with the engine-side pager once it is open, with null when it closes, and with
 *              the pager again each time it has laid the sheets out afresh (after a count, whoever
 *              counted): the options step hands it to the diagnostics tool and reads the count again
 *   onOptions  (optional) called with a patch of options when the reader turns a wide piece ({ turned }):
 *              the options step applies it, counts again and raises changeKey. Without it the preview
 *              applies and counts itself (edition.apply, edition.count) and lays the sheets out again.
 *   moving     (optional) a function that says whether the options step is moving its dialog just now
 *              (Studio/dom.js > printLift: out of its modal state as a print begins, and back). The focus
 *              leaves the number field and comes back in such a move, which is not the reader leaving it:
 *              the number being typed is kept as typed. Left out, nobody moves the dialog.
 *
 * WHAT THE READER CAN DO
 *   The stack (pager.js MODES.stack, where the browser can lay it out and it matches the count): the pane
 *   scrolls as any page does, by the wheel, a finger, the scroll bar and, with the focus in the pane (it is in
 *   the Tab order), the keys (arrows, PageUp, PageDown, Home, End, Space). Previous and next scroll by one
 *   sheet; the caption names the sheet at the middle of the pane, and its number is a field: type a number and
 *   press Enter (the number then stands selected, so the next one typed replaces it). The fit button sets the
 *   papers as wide as the pane (never larger than life) and back to every sheet whole; a narrow pane starts
 *   fitted to its width (the pager decides). Once the reader stops scrolling, the live region says the sheet's
 *   caption, when the sheet is another than the one said last.
 *   The paged fall-back (MODES.sheets: no wrapped columns in this browser, or the stack did not match the
 *   count): one sheet at a time; the buttons, the keys anywhere in the preview (the jump field keeps the
 *   arrows, Home and End for its caret), a swipe across the pane and the wheel (one sheet per gesture, the
 *   pager's) turn it, and the live region says the sheet turned to once the reader stops.
 *   Where the browser cannot count sheets exactly (MODES.scroll), the edition shows as one long column (the
 *   buttons, the wheel and a drag move it by about a sheet) under the note that says so; no sheet number.
 *   Each wide piece that gains from a landscape sheet (a table, a diagram, a picture, a code block, a formula:
 *   shared/lib/print/measure/landscape.js finds them at every count) has a turn button in the right margin of
 *   its paper, drawn by the pager and named here (previewTurn: the piece by its kind and its number on that
 *   sheet, and the sheet), pressed while the piece has a landscape sheet of its own. Pressing it changes the
 *   option `turned` (the page's own list, remembered for the session); the sheets are counted and laid out
 *   again, the preview brings the piece's sheet into view, gives the focus back to its button and says what
 *   happened. Where the browser has no named pages there are no turn buttons (the engine offers no piece).
 *
 * HOW TO CHANGE IT
 *   The paging and the stack are in shared/lib/print/preview/pager.js; the look in
 *   shared/css/print/_preview.scss (the class names below); the words are the site's (previewLabel,
 *   previewPrevious, previewNext, previewGoTo, previewFit, sheetOf, sheetNumber, approxNote; the turn
 *   buttons: previewTurn, previewTurned, previewTurnBack and the pieces' names, pieceTable and the four after
 *   it). How long the reader must pause before the caption is said: SAY_AFTER_MS.
 */

import React, { useLayoutEffect, useRef, useState } from 'react';
import { handOf, piecesOf, toggled } from '../../../lib/print/measure/landscape.js';
import { MODES, SIZES, clampSheet, createPager, moveOfKey, moveOfSwipe } from '../../../lib/print/preview/pager.js';

/** How long the reader must stop turning or scrolling before the caption is said, in ms. */
const SAY_AFTER_MS = 400;

/** What the pager says before it has shown anything. */
const NOTHING = Object.freeze({ mode: null, sheet: null, sheets: 0, exact: false, open: false, scroll: null, ms: null, size: null });

/** The keys the jump field keeps for its caret. */
const FIELD_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/** Where the field goes in the caption's sentence. */
const FIELD_SLOT = Object.freeze({ field: true });

/** A wide piece's name, from its kind and its number among the pieces of its kind on its sheet, from the top. */
function pieceName(t, kind, n) {
	const params = { n };
	if (kind === 'table') return t('pieceTable', params);
	if (kind === 'diagram') return t('pieceDiagram', params);
	if (kind === 'picture') return t('piecePicture', params);
	if (kind === 'code') return t('pieceCode', params);
	return t('pieceFormula', params);
}

/** The arrow of a button, hidden from assistive technology (the button has its name). */
function Arrow({ back }) {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
		</svg>
	);
}

/** The fit button's sign: two arrows out to the edges. */
function Fit() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" />
		</svg>
	);
}

/** Nobody moves the dialog: the answer where the step gives none. */
const NOT_MOVING = () => false;

export default function Preview({ edition, t, changeKey, settling, onPager, onOptions, moving = NOT_MOVING }) {
	const pane = useRef(null);
	const pagerRef = useRef(null);
	const reported = useRef(null);
	const laidSeen = useRef(0);
	const reportTo = useRef(onPager);
	const words = useRef(t);
	const optionsTo = useRef(onOptions);
	const turnTo = useRef(null);
	const sayTimer = useRef(null);
	/** The sheet the live region said last (or that was shown when the sheets were laid out). */
	const saidSheet = useRef(null);
	/**
	 * What was shown last: while the sheets are down for a count (a choice, a turn) the pane keeps its keys and
	 * its place in the Tab order, and the bar its field and buttons as they were, so nothing under the blank
	 * papers jumps or flickers; the count's own numbers come with the sheets. (The total does not stay: no total
	 * passes for the count before it is one. The caption keeps its width meanwhile: captionWidth.)
	 */
	const lastShown = useRef(null);
	/** The caption, and its width in px the last time it gave a total (held while the total is unknown). */
	const captionRef = useRef(null);
	const captionWidth = useRef(0);
	const stroke = useRef(null);
	/** The jump field, and whether its number is to be selected again once the sheet it named is shown. */
	const fieldRef = useRef(null);
	const reselect = useRef(false);
	/** True from a blur of the number field that was the window's own (the field still the document's active element) until its focus is back. */
	const away = useRef(false);
	const [, setJumps] = useState(0);
	const turning = useRef(null);
	const [state, setState] = useState(NOTHING);
	const [said, setSaid] = useState('');
	const [typed, setTyped] = useState(null);
	const [turnKey, setTurnKey] = useState(0);
	reportTo.current = onPager;
	words.current = t;
	optionsTo.current = onOptions;
	if (state.open) lastShown.current = state;

	/** Tells the options step which pager is open (null: none), once per change and once per fresh layout. */
	function report(pager) {
		const laid = pager ? pager.laid : 0;
		if (reported.current === pager && laidSeen.current === laid) return;
		reported.current = pager;
		laidSeen.current = laid;
		if (typeof reportTo.current === 'function') reportTo.current(pager);
	}

	// One pager for the pane's life with this edition; closing it leaves nothing on the page.
	useLayoutEffect(() => {
		const pager = createPager(edition, {
			onChange(next) {
				setState(next);
				// (the sheets put up afresh by the pager itself, after a count: the options step hears of it)
				if (next.open && pagerRef.current === pager) report(pager);
			},
			turnLabel(piece, { n, sheet }) {
				const say = words.current;
				return say('previewTurn', { piece: pieceName(say, piece.kind, n), sheet });
			},
			onTurn(piece) {
				if (turnTo.current) turnTo.current(piece);
			},
		});
		pagerRef.current = pager;
		// (the report asks the pager which sheet a part is on while the sheets are shown: lifecycle.js > sheetsOf)
		if (typeof edition.showing === 'function') edition.showing((element) => pager.where(element));
		// (a count hands the pager its own layout, so the sheets are shown without laying the page out again)
		if (typeof edition.taking === 'function') edition.taking(pager);
		return () => {
			clearTimeout(sayTimer.current);
			pagerRef.current = null;
			if (typeof edition.showing === 'function') edition.showing(null);
			if (typeof edition.taking === 'function') edition.taking(null);
			pager.close();
			report(null);
		};
	}, [edition]);

	// Shown after every count (laid out again unless the pager has done so already), never while the step is
	// settling (it is about to count: the sheets of the choices before would be laid out for nothing); the pager
	// keeps the reader's text where it stood. After a turn, the piece's sheet is brought into view, the focus goes
	// back to its button and what happened is said: once the choices in force are counted (edition.measured), as
	// only a count turns the piece (measure/landscape.js).
	useLayoutEffect(() => {
		const pager = pagerRef.current;
		if (!pager || !pane.current) return;
		// (the pane is the pager's from the first render: the count that is on its way shows its sheets in it)
		if (settling === true) {
			if (typeof pager.stand === 'function') pager.stand(pane.current);
			return;
		}
		const now = pager.keep(edition.ctx, pane.current);
		report(now.open ? pager : null);
		if (now.open && now.mode !== MODES.scroll) saidSheet.current = now.sheet;
		const turned = turning.current;
		if (turned && !edition.measured) return;
		turning.current = null;
		if (!turned || !now.open) return;
		const at = pager.pieceAt(turned.name);
		if (!at) return;
		pager.show(at.sheet);
		// (a piece turned back that a landscape sheet no longer helps has no button: the focus stays in the pane)
		if (!pager.focusTurn(turned.name)) pane.current.focus({ preventScroll: true });
		saidSheet.current = at.sheet;
		const piece = piecesOf(edition.ctx).find((one) => one.name === turned.name);
		const params = { piece: pieceName(t, at.kind, at.n), sheet: at.sheet };
		clearTimeout(sayTimer.current);
		setSaid(piece && piece.turned ? t('previewTurned', params) : t('previewTurnBack', params));
	}, [edition, changeKey, turnKey, settling]);

	// The caption's width while it gives a total: held while it does not, so that the buttons after it stay put.
	useLayoutEffect(() => {
		const caption = captionRef.current;
		if (known && caption && typeof caption.getBoundingClientRect === 'function') captionWidth.current = caption.getBoundingClientRect().width;
	});

	// After Enter in the jump field the sheet's number stands selected again: the next number typed replaces it.
	// (Enter always draws once more, by its count of jumps, so the mark below never waits for a later change.)
	useLayoutEffect(() => {
		if (!reselect.current) return;
		reselect.current = false;
		const input = fieldRef.current;
		if (input && input.ownerDocument.activeElement === input) input.select();
	});

	const view = state.open || !lastShown.current ? state : lastShown.current;
	const mode = view.mode;
	const stack = mode === MODES.stack;
	const scroll = mode === MODES.scroll;
	// The sheets are counted in the stack and in the paged mode: the caption and the field are there.
	const counted = mode === MODES.sheets || mode === MODES.stack;
	// The total is the count's: before the choices in force are counted, the sheet's number stands alone. That
	// is also so from a choice until its count is made (the step settling, the sheets down): the old total would
	// pass for the new one.
	const known = Boolean(edition.measured) && state.open && settling !== true;
	const captionOf = (now) => (known ? t('sheetOf', { n: now.sheet, total: now.sheets }) : t('sheetNumber', { n: now.sheet }));
	const caption = counted ? captionOf(view) : '';
	const atStart = !view.open || (counted ? view.sheet <= 1 : view.scroll.at <= 0);
	const atEnd = !view.open || (counted ? view.sheet >= view.sheets : view.scroll.at >= view.scroll.end);

	/** Says the caption of the sheet shown, once the reader stops turning or scrolling, when the sheet is another. */
	function sayLater() {
		clearTimeout(sayTimer.current);
		sayTimer.current = setTimeout(() => {
			const now = pagerRef.current ? pagerRef.current.state : NOTHING;
			if (!now.open || now.mode === MODES.scroll || now.sheet === saidSheet.current) return;
			saidSheet.current = now.sheet;
			setSaid(edition.measured ? words.current('sheetOf', { n: now.sheet, total: now.sheets }) : words.current('sheetNumber', { n: now.sheet }));
		}, SAY_AFTER_MS);
	}

	/** A move by its name ('previous', 'next', 'first', 'last'). */
	function turn(move) {
		const pager = pagerRef.current;
		if (!pager || !pager.state.open) return;
		pager.move(move);
		setTyped(null);
		sayLater();
	}

	/** The number typed into the field: the sheet it names, if it names one. */
	function jump(text) {
		setTyped(null);
		const pager = pagerRef.current;
		const wanted = Number.parseInt(text, 10);
		if (!pager || !pager.state.open || !counted || !Number.isFinite(wanted)) return;
		pager.show(clampSheet(wanted, pager.state.sheets));
		sayLater();
	}

	function onKeyDown(event) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		const move = moveOfKey(event.key);
		if (!move || (event.target.tagName === 'INPUT' && FIELD_KEYS.has(event.key))) return;
		// (in the stack the keys scroll the pane, the browser's own way, while the focus is in it)
		if (stack && pane.current && pane.current.contains(event.target)) return;
		event.preventDefault();
		turn(move);
	}

	function onFieldKeyDown(event) {
		if (event.key === 'Enter') {
			event.preventDefault();
			reselect.current = true;
			setJumps((count) => count + 1);
			jump(typed !== null ? typed : String(view.sheet));
		} else if (event.key === 'Escape' && typed !== null) {
			// (the first Escape gives up the number being typed; the next one is the dialog's)
			event.preventDefault();
			event.stopPropagation();
			setTyped(null);
		}
	}

	function onPointerDown(event) {
		if (event.pointerType === 'mouse' || !event.isPrimary || stack) return;
		stroke.current = { id: event.pointerId, x: event.clientX, y: event.clientY, lastY: event.clientY };
	}

	function onPointerMove(event) {
		const begun = stroke.current;
		if (!begun || begun.id !== event.pointerId || !scroll) return;
		pagerRef.current?.scrollBy(begun.lastY - event.clientY);
		begun.lastY = event.clientY;
	}

	function onPointerUp(event) {
		const begun = stroke.current;
		stroke.current = null;
		if (!begun || begun.id !== event.pointerId || scroll || stack) return;
		const move = moveOfSwipe(event.clientX - begun.x, event.clientY - begun.y);
		if (move) turn(move);
	}

	function onWheel(event) {
		if (scroll) pagerRef.current?.scrollBy(event.deltaY);
		// (In the paged view the pager turns the sheet at the wheel by itself: said as every other turn is.)
		else if (!stack) sayLater();
	}

	/** The papers fitted to the pane's width, or every sheet whole again. */
	function toggleFit() {
		const pager = pagerRef.current;
		if (!pager || !pager.state.open) return;
		pager.setSize(pager.state.size === SIZES.width ? SIZES.whole : SIZES.width);
	}

	/** Turns one wide piece over: the option changes, the sheets are counted and laid out again. */
	function turnPiece(piece) {
		const ctx = edition && edition.ctx;
		if (!ctx) return;
		const patch = { turned: toggled(handOf(ctx), piece, ctx.options.wide) };
		turning.current = { name: piece.name };
		if (typeof optionsTo.current === 'function') {
			optionsTo.current(patch);
			return;
		}
		edition.apply(patch);
		edition.count();
		setTurnKey((key) => key + 1);
	}
	turnTo.current = turnPiece;

	const field = (
		<input
			key="field"
			ref={fieldRef}
			className="pe-preview-field"
			type="text"
			inputMode="numeric"
			autoComplete="off"
			enterKeyHint="go"
			aria-label={t('previewGoTo')}
			size={Math.max(2, String(view.sheets).length)}
			value={typed !== null ? typed : String(view.sheet)}
			onChange={(event) => setTyped(event.target.value.replace(/[^0-9]/g, ''))}
			// (the focus leaving and coming back as the dialog is moved for a print is not the reader's: the number
			// being typed stays as it is, the caret too. Nor is a blur that is the window's own, as the browser's
			// print dialog or another window takes the keyboard: the field is still the document's active element
			// then. Taken for the reader's, a number typed before Ctrl/Cmd+P was gone after the print: by test.)
			onFocus={(event) => {
				if (away.current) away.current = false;
				else if (!moving()) event.target.select();
			}}
			onBlur={(event) => {
				away.current = event.target.ownerDocument.activeElement === event.target;
				if (typed !== null && !moving() && !away.current) jump(typed);
			}}
			onKeyDown={onFieldKeyDown}
		/>
	);
	// The sheet's number in the caption is the field, where the words function can say where it goes.
	const pieces = counted && typeof t.parts === 'function' ? (known ? t.parts('sheetOf', { n: FIELD_SLOT, total: view.sheets }) : t.parts('sheetNumber', { n: FIELD_SLOT })) : null;
	const fitWord = t('previewFit');
	const held = !known && captionWidth.current > 0 ? { minWidth: `${captionWidth.current}px` } : undefined;

	return (
		<section className="pe-preview" onKeyDown={onKeyDown}>
			<div
				ref={pane}
				className="pe-preview-pane"
				data-mode={mode || undefined}
				data-empty={state.open ? undefined : ''}
				role="region"
				aria-label={t('previewLabel')}
				tabIndex={stack ? 0 : -1}
				onScroll={stack ? sayLater : undefined}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={() => {
					stroke.current = null;
				}}
				onWheel={onWheel}
			/>
			<div className="pe-preview-bar">
				<button type="button" className="pe-preview-button" aria-label={t('previewPrevious')} aria-disabled={atStart} onClick={() => !atStart && turn('previous')}>
					<Arrow back />
				</button>
				{counted && pieces ? (
					<p ref={captionRef} className="pe-preview-caption" style={held}>
						{pieces.map((piece, at) => (piece === FIELD_SLOT ? field : <span key={at}>{piece}</span>))}
					</p>
				) : null}
				{counted && !pieces ? (
					<p ref={captionRef} className="pe-preview-caption" style={held}>
						{caption}
					</p>
				) : null}
				{counted && !pieces ? field : null}
				<button type="button" className="pe-preview-button" aria-label={t('previewNext')} aria-disabled={atEnd} onClick={() => !atEnd && turn('next')}>
					<Arrow />
				</button>
				{stack ? (
					<button type="button" className="pe-preview-button" aria-label={fitWord} title={fitWord} aria-pressed={view.size === SIZES.width} onClick={toggleFit}>
						<Fit />
					</button>
				) : null}
				{scroll ? <p className="pe-preview-note">{t('approxNote')}</p> : null}
			</div>
			<div className="pe-preview-live" role="status">
				{said}
			</div>
		</section>
	);
}
