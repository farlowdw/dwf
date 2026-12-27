/**
 * Diagnostics.jsx — the report tool of the options step, shown when the print icon was clicked with
 * Option or Alt held (or Alt+Enter) and the plugin's `diagnostics` option allows it: point at what looks
 * wrong, type one line, then download or copy ONE text file to send. Nothing is sent anywhere: the
 * report is made in the browser (edition.report(), the same text window.__pe.report() gives) and only
 * saved or copied.
 *
 * PROPS (the contract)
 *   edition    the engine's edition for this page (engine.getEdition()), entered by the options step
 *   t          the words function (engine.t): every label comes from a key
 *   pager      the preview's engine-side pager (shared/lib/print/preview/pager.js) or null while the
 *              preview is closed: pager.elementAt(x, y) says what is drawn at a point of the sheet shown,
 *              pager.where(element) which sheet a marked part is on, pager.sheet which sheet it shows,
 *              pager.go(n) turns to sheet n, pager.host is the pane and pager.paper where the paper is
 *   folded     the tool starts folded to its heading (a narrow or a low window: the choices keep their
 *              room; dom.js > toolFolded)
 *
 * WHAT IT DOES
 *   Point: with the switch on, a click on the sheet in the preview flags the block drawn under it, and a
 *   second click on it takes the flag off (a click anywhere else in the dialog is that control's own). By
 *   keyboard: Previous and Next move through the blocks one by one (the arrow keys too, inside that
 *   group), the toggle flags the one moved to, and a live region names it. The blocks are the report's own
 *   (report.js, partsOf), so a flag names the block the report describes. Each flag is drawn as a box
 *   over the sheet, from a layer fixed over the paper inside the tool, so nothing is written to the page;
 *   the layer is cut at the paper's edge, so a flag on another sheet shows only when that sheet is turned
 *   to. Download saves print-report-<page>-<time>.txt (Shift held: no word of the page in it), Copy puts
 *   the same text on the clipboard; a status line says which happened. The heading folds the tool away.
 *
 * HOW TO CHANGE IT
 *   What a report holds: shared/lib/print/diagnostics/report.js. Its text format and file name: format.js
 *   beside it. What counts as an issue: detectors.js. This file is only the tool's React face; its words
 *   are the diag* keys of shared/lib/print/words.js; its look is the options step's (styles.module.css,
 *   the pe-diag* classes), in the reader's own colour mode like the rest of the dialog.
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { LIMITS, reportFileName } from '../../../lib/print/diagnostics/format.js';
import { partAt, partsOf } from '../../../lib/print/diagnostics/report.js';

/** How long a saved report's address stays valid, so the browser has time to start saving it (ms). */
const KEEP_ADDRESS_MS = 10000;

/** The marks' colours: Infima's, so both colour modes follow. */
const FLAG_COLOUR = 'var(--ifm-color-danger)';
const CURRENT_COLOUR = 'var(--ifm-color-primary)';

/** The sheet a part is on: the preview's answer where it has one, else the measure's. */
function sheetOf(pager, part) {
	const shown = pager && typeof pager.where === 'function' ? pager.where(part.el) : null;
	return Number.isInteger(shown) ? shown : part.sheet;
}

/** The sheet the preview shows, or null without one. */
function shownSheet(pager) {
	return pager && pager.sheets > 0 && Number.isInteger(pager.sheet) ? pager.sheet : null;
}

/** The part of the report that holds an element of the page, or null. */
function partOf(edition, element) {
	if (!element) return null;
	return partsOf(edition).find((part) => part.el === element || part.el.contains(element)) || null;
}

/**
 * The part under a click: what the preview draws at that point of the sheet shown (the page under the
 * dialog is inert and moved, so the pager answers), or, with no sheets shown, the report's own answer.
 */
function partUnder(edition, pager, x, y) {
	if (pager && pager.sheets > 0 && typeof pager.elementAt === 'function') return partOf(edition, pager.elementAt(x, y));
	return partAt(edition, x, y, shownSheet(pager));
}

/** Where the marks' layer lies: the paper of the sheet shown, or the whole window while no sheet is shown. */
function paperOf(pager) {
	const paper = pager && pager.sheets > 0 ? pager.paper : null;
	return paper ? { left: Math.round(paper.left), top: Math.round(paper.top), width: Math.round(paper.width), height: Math.round(paper.height) } : null;
}

/**
 * The boxes of the marks against the paper (or the window): [{ key, left, top, width, height, current }],
 * one for each piece of a marked block (a block that runs over sheets has a piece on each).
 */
function boxesOf(paper, flags, current) {
	const origin = paper || { left: 0, top: 0 };
	const marked = flags.map((flag) => ({ el: flag.el, current: false }));
	if (current && !flags.some((flag) => flag.el === current.el)) marked.push({ el: current.el, current: true });
	const boxes = [];
	for (const { el, current: isCurrent } of marked) {
		for (const box of Array.from(el.getClientRects())) {
			if (box.width === 0 && box.height === 0) continue;
			boxes.push({ key: boxes.length, left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height, current: isCurrent });
		}
	}
	return boxes;
}

/** The chevron of the heading that folds the tool. */
const CHEVRON = 'M3.5 1.5L7 5 3.5 8.5';

export default function Diagnostics({ edition, t, pager, folded = false }) {
	const id = useId();
	const root = useRef(null);
	const link = useRef(null);
	const [open, setOpen] = useState(!folded);
	const [paper, setPaper] = useState(null);
	const [pointing, setPointing] = useState(false);
	const [flags, setFlags] = useState([]);
	const [current, setCurrent] = useState(null);
	const [note, setNote] = useState('');
	const [said, setSaid] = useState('');
	const [boxes, setBoxes] = useState([]);

	/** Flags a block, or takes its flag off. `at` is where it was clicked, in px from its corner. */
	function toggle(el, at = null) {
		setFlags((now) => (now.some((flag) => flag.el === el) ? now.filter((flag) => flag.el !== el) : [...now, { el, at }]));
		setSaid('');
	}

	// A click on the sheet in the preview flags the block drawn under it, while the switch is on. The dialog
	// says so (data-pointing: the pane's cursor). A click elsewhere in the dialog is that control's own.
	useEffect(() => {
		if (!pointing || !edition) return undefined;
		const dialog = root.current.closest('dialog');
		if (dialog) dialog.setAttribute('data-pointing', '');
		const onClick = (event) => {
			const pane = pager ? pager.host : null;
			if (pane ? !pane.contains(event.target) : dialog !== null && dialog !== event.target && dialog.contains(event.target)) return;
			const part = partUnder(edition, pager, event.clientX, event.clientY);
			if (!part) return;
			event.preventDefault();
			event.stopPropagation();
			const box = part.el.getBoundingClientRect();
			toggle(part.el, [Math.round(event.clientX - box.left), Math.round(event.clientY - box.top)]);
		};
		window.addEventListener('click', onClick, true);
		return () => {
			window.removeEventListener('click', onClick, true);
			if (dialog) dialog.removeAttribute('data-pointing');
		};
	}, [pointing, edition, pager]);

	// The marks follow their blocks, frame by frame, while there is anything to mark.
	useEffect(() => {
		if (flags.length === 0 && !current) {
			setBoxes([]);
			return undefined;
		}
		let frame = 0;
		let drawn = '';
		const draw = () => {
			const where = paperOf(pager);
			const next = boxesOf(where, flags, current);
			const text = JSON.stringify([where, next]);
			if (text !== drawn) {
				drawn = text;
				setPaper(where);
				setBoxes(next);
			}
			frame = window.requestAnimationFrame(draw);
		};
		draw();
		return () => window.cancelAnimationFrame(frame);
	}, [flags, current, pager]);

	if (!edition) return null;

	/** Moves the keyboard's part by `step` blocks, and shows it. */
	function move(step) {
		const parts = partsOf(edition);
		if (parts.length === 0) return;
		const at = current ? parts.findIndex((part) => part.el === current.el) : -1;
		const next = parts[Math.min(parts.length - 1, Math.max(0, at === -1 ? (step > 0 ? 0 : parts.length - 1) : at + step))];
		const sheet = sheetOf(pager, next);
		if (pager && typeof pager.go === 'function' && Number.isInteger(sheet)) pager.go(sheet);
		else next.el.scrollIntoView({ block: 'nearest' });
		setCurrent({ ...next, sheet });
	}

	/** The report as text, with the reader's line and flags. */
	function reportText(noText) {
		return edition.report({
			note,
			noText,
			flags: flags.map((flag) => {
				const sheet = sheetOf(pager, { el: flag.el, sheet: null });
				return { el: flag.el, at: flag.at, ...(Number.isInteger(sheet) ? { sheet } : {}) };
			}),
		});
	}

	function download(noText) {
		const address = URL.createObjectURL(new Blob([reportText(noText)], { type: 'text/plain;charset=utf-8' }));
		const page = edition.ctx ? edition.ctx.page.permalink : window.location.pathname;
		link.current.href = address;
		link.current.download = reportFileName(page, new Date());
		link.current.click();
		window.setTimeout(() => URL.revokeObjectURL(address), KEEP_ADDRESS_MS);
		setSaid(t('diagSaved'));
	}

	function copy() {
		const text = reportText(false);
		// A browser without a clipboard to write to refuses as one that says no does.
		Promise.resolve()
			.then(() => navigator.clipboard.writeText(text))
			.then(() => setSaid(t('diagCopied')), () => setSaid(t('diagCopyFailed')));
	}

	const flagged = current !== null && flags.some((flag) => flag.el === current.el);
	// The marks' layer lies over the paper and is cut at its edge; with no sheet shown, over the window.
	const over = paper ? { left: paper.left, top: paper.top, width: paper.width, height: paper.height, overflow: 'hidden' } : { inset: 0 };
	return (
		<section ref={root} className="pe-diag" aria-labelledby={`${id}-title`}>
			<h3 id={`${id}-title`}>
				<button type="button" className="pe-diag-fold" aria-expanded={open} aria-controls={`${id}-tool`} onClick={() => setOpen(!open)}>
					<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
						<path d={CHEVRON} />
					</svg>
					{t('diagTitle')}
				</button>
			</h3>
			<div id={`${id}-tool`} className="pe-diag-tool" hidden={!open}>
				<button type="button" className="pe-diag-button" aria-pressed={pointing} onClick={() => setPointing(!pointing)}>
					{t('diagPoint')}
				</button>
				<p>{t('diagFlagHint')}</p>
				<div
					role="group"
					aria-label={t('diagTitle')}
					className="pe-diag-parts"
					onKeyDown={(event) => {
						const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
						if (!step) return;
						event.preventDefault();
						move(step);
					}}>
					<button type="button" className="pe-diag-button" onClick={() => move(-1)}>
						{t('diagPrevious')}
					</button>
					<button type="button" className="pe-diag-button" aria-pressed={flagged} disabled={current === null} onClick={() => toggle(current.el)}>
						{t('diagToggle')}
					</button>
					<button type="button" className="pe-diag-button" onClick={() => move(1)}>
						{t('diagNext')}
					</button>
				</div>
				<p className="pe-diag-part" aria-live="polite">{current ? t('diagPart', { name: current.name, sheet: Number.isInteger(current.sheet) ? current.sheet : '–' }) : ''}</p>
				<p className="pe-diag-flags">{t('diagFlags', { n: flags.length })}</p>
				<label htmlFor={`${id}-note`}>{t('diagNoteLabel')}</label>
				<input id={`${id}-note`} type="text" value={note} maxLength={LIMITS.text} onChange={(event) => setNote(event.target.value)} />
				<div className="pe-diag-send">
					<button type="button" className="pe-diag-button pe-diag-main" onClick={(event) => download(event.shiftKey)}>
						{t('diagDownload')}
					</button>
					<button type="button" className="pe-diag-button" onClick={copy}>
						{t('diagCopy')}
					</button>
				</div>
				<p>{t('diagNoTextHint')}</p>
				<p className="pe-diag-said" role="status">{said}</p>
			</div>
			{/* The saved file's link, inside the panel so that it is not part of the inert page. */}
			<a ref={link} className="pe-diag-link" hidden aria-hidden="true" />
			<div className="pe-diag-marks" aria-hidden="true" style={{ position: 'fixed', ...over, pointerEvents: 'none', zIndex: 1 }}>
				{boxes.map((box) => (
					<div
						key={box.key}
						className="pe-diag-mark"
						style={{
							position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, boxSizing: 'border-box',
							outline: `3px ${box.current ? 'dashed' : 'solid'} ${box.current ? CURRENT_COLOUR : FLAG_COLOUR}`, outlineOffset: 2,
						}}
					/>
				))}
			</div>
		</section>
	);
}
