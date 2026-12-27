/**
 * rows.jsx — the options step's controls: one generic component per control kind of the option schema
 * (shared/lib/print/options.js > control), each drawing one option from its entry alone (its values, its
 * word keys) and the value in use. They keep the prototype's classes and attributes (pe-s-row, pe-seg,
 * pe-sw, pe-s-tones, pe-chip, pe-s-sections; data-opt on every input), every word comes from a key
 * through t, and a change is handed up as a patch for edition.apply (schema.js makes it). Pure renders:
 * __tests__/studioRows.test.mjs renders them on the server through the hub's render hooks.
 *
 * THE KINDS
 *   tiles      a radio group of large tiles with a little sheet each, one Tab stop, arrows move the choice
 *   segments   a radio group of segments (a short form shown where the name is spoken: S, M, L)
 *   switch     an on/off switch; the whole row is its label, so a tap anywhere on the row turns it
 *   chips      the page's tab names, each ticked while its panels print (tabsOff lists the others)
 *   checklist  the page's sections, ticked when chosen, with All and None; a long list starts folded
 *
 * HOW TO CHANGE IT
 *   A new control kind: a component here, its name in ROW_OF (or drawn by Panel.jsx as tiles and blocks
 *   are) and in schema.js > CONTROLS. The look: styles.module.css.
 */

import React from 'react';
import {
	FOLD_SECTIONS,
	SUB_ROWS,
	checklistPatch,
	chipsPatch,
	choicePatch,
	chosenOf,
	nextValue,
	switchPatch,
	valueWords,
} from './schema.js';

/** The ids of an option's label and of the line under it, inside the dialog `base`. */
export function idsOf(base, key) {
	return { label: `${base}-l-${key}`, note: `${base}-n-${key}` };
}

/** The arrow keys of a radio group of tiles, as steps. */
const ARROW_STEPS = Object.freeze({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 });

/** A row's label and the line under it, as the first child of every row. */
function RowLabel({ base, entry, t }) {
	const { label, note } = idsOf(base, entry.key);
	return (
		<span>
			<span id={label}>{t(entry.labelKey)}</span>
			{entry.noteKey && <small id={note}>{t(entry.noteKey)}</small>}
		</span>
	);
}

/** A row's classes: a row of its own, part of the row above it, or with its control under the label. */
function rowClass(entry, stacked) {
	return ['pe-s-row', SUB_ROWS.includes(entry.key) && 'pe-s-sub', stacked && 'pe-s-stack'].filter(Boolean).join(' ');
}

/**
 * The radio group of a choice among a few. In a row it is named by the row's label; in the foot (`named`)
 * it carries its name itself, with the option's note as its tooltip.
 */
export function SegmentGroup({ base, entry, value, t, onChoose, named = false }) {
	const { label, note } = idsOf(base, entry.key);
	return (
		<div
			className="pe-seg"
			role="radiogroup"
			aria-labelledby={named ? undefined : label}
			aria-describedby={!named && entry.noteKey ? note : undefined}
			aria-label={named ? t(entry.labelKey) : undefined}
			title={named && entry.noteKey ? t(entry.noteKey) : undefined}
			data-key={named ? entry.key : undefined}>
			{entry.values.map((each) => {
				const { name, shown } = valueWords(entry, each, t);
				return (
					<label key={each}>
						<input
							type="radio"
							name={`pe-${entry.key}`}
							data-opt={entry.key}
							value={each}
							checked={value === each}
							aria-label={shown === name ? undefined : name}
							onChange={() => onChoose(choicePatch(entry, each))}
						/>
						<span data-t={shown}>{shown}</span>
					</label>
				);
			})}
		</div>
	);
}

/** A choice among a few, as a row: the label, then the segments beside it (or under it, when stacked). */
export function Segments({ base, entry, value, t, onChoose, stacked = false }) {
	return (
		<div className={rowClass(entry, stacked)} data-key={entry.key}>
			<RowLabel base={base} entry={entry} t={t} />
			<SegmentGroup base={base} entry={entry} value={value} t={t} onChoose={onChoose} />
		</div>
	);
}

/** An option that is on or off. The row is the switch's label: a tap anywhere on it turns the switch. */
export function Switch({ base, entry, value, t, onChoose }) {
	const { label, note } = idsOf(base, entry.key);
	const [on, off] = entry.values;
	return (
		<label className={rowClass(entry, false)} data-key={entry.key}>
			<RowLabel base={base} entry={entry} t={t} />
			<span className="pe-sw">
				<input
					type="checkbox"
					role="switch"
					data-opt={entry.key}
					data-on={on}
					data-off={off}
					checked={value === on}
					aria-labelledby={label}
					aria-describedby={entry.noteKey ? note : undefined}
					onChange={(event) => onChoose(switchPatch(entry, event.target.checked))}
				/>
				<i aria-hidden="true" />
			</span>
		</label>
	);
}

/**
 * Large tiles, one per value, as one radio group named by `labelledBy`: one Tab stop (the chosen tile),
 * the arrow keys move the choice and the focus with it (build-rules R12).
 */
export function Tiles({ base, entry, value, t, onChoose, labelledBy }) {
	const onKeyDown = (event) => {
		const step = ARROW_STEPS[event.key];
		if (!step) return;
		event.preventDefault();
		const next = nextValue(entry, value, step);
		const group = event.currentTarget.parentElement;
		onChoose(choicePatch(entry, next));
		const tile = Array.from(group.children).find((each) => each.getAttribute('data-tone') === next);
		if (tile) tile.focus();
	};
	return (
		<div className="pe-s-tones" role="radiogroup" aria-labelledby={labelledBy} data-key={entry.key}>
			{entry.values.map((each) => {
				const chosen = each === value;
				const name = `${base}-v-${entry.key}-${each}`;
				const hintKey = entry.hintKeys && entry.hintKeys[each];
				return (
					<button
						key={each}
						type="button"
						className="pe-s-tone"
						role="radio"
						data-tone={each}
						aria-checked={chosen ? 'true' : 'false'}
						aria-labelledby={name}
						aria-describedby={hintKey ? `${name}-h` : undefined}
						tabIndex={chosen ? 0 : -1}
						onClick={() => onChoose(choicePatch(entry, each))}
						onKeyDown={onKeyDown}>
						<i className="pe-s-tone-sheet" data-t={each} aria-hidden="true">
							<u />
							<u />
							<u />
							<u />
						</i>
						<span>
							<b id={name}>{valueWords(entry, each, t).name}</b>
							{hintKey && <small id={`${name}-h`}>{t(hintKey)}</small>}
						</span>
					</button>
				);
			})}
		</div>
	);
}

/**
 * The page's tab names, each a tick box in a pill, ticked while its panels print; the option lists the
 * names left out. `items` is the page's [{ label, count }] (the engine's facts.has.tabLabels).
 */
export function Chips({ base, entry, value, t, onChoose, items = [] }) {
	const { label } = idsOf(base, entry.key);
	const names = items.map((item) => item.label);
	const off = value || [];
	return (
		<div className="pe-s-chips" data-chips="" role="group" aria-labelledby={label} data-key={entry.key}>
			<small id={label}>{t(entry.labelKey)}</small>
			<div>
				{items.map((item) => (
					<label key={item.label} className="pe-chip">
						<input
							type="checkbox"
							data-tab={item.label}
							checked={!off.includes(item.label)}
							onChange={(event) => onChoose(chipsPatch(entry, names, off, item.label, event.target.checked))}
						/>
						<span>
							{item.label}
							<em aria-hidden="true">{item.count}</em>
						</span>
					</label>
				))}
			</div>
		</div>
	);
}

/**
 * The page's sections as a list of tick boxes, under a heading that says how many are chosen and holds All
 * and None. From FOLD_SECTIONS sections on, the heading is a button that unfolds the list (`open`, held
 * by the host, changed with onFold): no long list stands between the reader and the rest of the choices,
 * and the list scrolls with the panel, never inside it (build-rules R16). `items` is [{ id, n, label }].
 */
export function Checklist({ base, entry, value, t, onChoose, items = [], open = false, onFold }) {
	const { label } = idsOf(base, entry.key);
	const ids = items.map((item) => item.id);
	const chosen = chosenOf(value, ids);
	const folds = items.length >= FOLD_SECTIONS;
	const list = `${base}-list-${entry.key}`;
	const name = (
		<>
			<span id={label}>{t(entry.labelKey)}</span> <span data-count>{`${chosen.length} / ${ids.length}`}</span>
		</>
	);
	return (
		<>
			<div className="pe-s-label pe-s-label-row" data-key={entry.key}>
				{folds ? (
					<button type="button" className="pe-s-fold" aria-expanded={open ? 'true' : 'false'} aria-controls={list} onClick={onFold}>
						<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
							<path d="M3 1.5L6.5 5 3 8.5" />
						</svg>
						{name}
					</button>
				) : (
					<span>{name}</span>
				)}
				<span className="pe-s-aside">
					<button type="button" className="pe-s-link" data-sections="all" aria-label={t('optSectionsAllLabel')} onClick={() => onChoose({ [entry.key]: null })}>
						{t('optSectionsAll')}
					</button>
					<button type="button" className="pe-s-link" data-sections="none" aria-label={t('optSectionsNoneLabel')} onClick={() => onChoose({ [entry.key]: [] })}>
						{t('optSectionsNone')}
					</button>
				</span>
			</div>
			<div className="pe-s-group" id={list} hidden={folds && !open}>
				<small className="pe-s-hint">{t('optSectionsHint')}</small>
				<div className="pe-s-sections" role="group" aria-labelledby={label}>
					{items.map((item) => (
						<label key={item.id}>
							<input
								type="checkbox"
								data-section={item.id}
								checked={chosen.includes(item.id)}
								onChange={(event) => onChoose(checklistPatch(entry, ids, value, item.id, event.target.checked))}
							/>
							<b>{item.n}</b> {item.label}
						</label>
					))}
				</div>
			</div>
		</>
	);
}

/** The components that draw a row inside a group's box, by control kind. */
export const ROW_OF = Object.freeze({ segments: Segments, switch: Switch, chips: Chips });
