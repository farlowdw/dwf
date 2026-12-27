/**
 * Panel.jsx — what the options dialog's panel holds under its head, drawn from the option schema and the
 * state Studio.jsx keeps: the choices (the tone, the starting points, then every group of rows that applies
 * to this page, in the schema's order), the place of the report tool when it is asked for (under the
 * choices, which keep their place and scroll above it), and the foot (the sheet count with the line that
 * sums the choice up, the paper beside it, Print and the note under it). The prototype's buildPanel and
 * syncPanel in one render: its classes, attributes and order are kept. The preview is not here: its place
 * is the dialog's stage, beside the panel (Studio.jsx). Pure: __tests__/studioRows.test.mjs renders it on
 * the server.
 *
 * PROPS
 *   base         the dialog's id; every id inside is made from it
 *   t            the words (engine.t); every text comes from a key
 *   schema       the options (shared/lib/print/options.js > OPTIONS); a test may hand in more
 *   options      the options in force (edition.options); facts the edition's facts (facts.has: the page's counts)
 *   siteDefaults the plugin's `defaults` option (config.defaults)
 *   sections     the page's sections [{ id, n, label }]; original the address of the embedded PDF's file, or null
 *   count        the last count (edition.count()) or null; pending: a count of these choices is on its way
 *   exactBrowser the browser counts sheets exactly (ctx.caps.exactCount); elsewhere a note under the count
 *                says the count and the breaks are approximate (approxNote), and the count reads "about"
 *   stacked      the keys of the rows whose control sits under the label; sectionsOpen: the long section
 *                list is unfolded
 *   diagnostics  the report tool's node, or null
 *   pdf          the page's ready-made PDF (ReadyPdf.jsx): a link under Print's note, or null
 *   act          { choose(patch), preset(id), reset(), print(), foldSections(), scrolled() }
 *
 * HOW TO CHANGE IT
 *   What a row is drawn with: rows.jsx. Which rows show and where: schema.js. The head: Studio.jsx. The
 *   look: styles.module.css.
 */

import React from 'react';
import { OPTIONS } from '../../../lib/print/options.js';
import { BLOCKS, ORIGINAL_UNDER, START, chosenOf, countState, footEntries, groupsOf, heldPresets, presetsOf, resetShown, summaryOf } from './schema.js';
import { Checklist, ROW_OF, SegmentGroup, Tiles } from './rows.jsx';

/** The count line, with the number set apart (the slot {n} of the words). */
function CountLine({ t, state }) {
	return t.parts(state.key, { n: state.sheets }).map((piece, at) => (
		<React.Fragment key={at}>{typeof piece === 'number' ? <b data-est>{piece}</b> : piece}</React.Fragment>
	));
}

/** The starting points: a heading with "Custom" and "Reset" at its end, then one tile each; every one that holds is lit. */
function Presets({ base, t, held, reset, act }) {
	const label = `${base}-g-${START}`;
	return (
		<>
			<div className="pe-s-label pe-s-label-row">
				<span id={label}>{t('presets')}</span>
				<span className="pe-s-aside">
					<span data-custom="" hidden={held.length > 0}>
						{t('presetCustom')}
					</span>
					<button type="button" className="pe-s-link" data-reset="" hidden={!reset} onClick={act.reset}>
						{t('presetReset')}
					</button>
				</span>
			</div>
			<div className="pe-s-presets" role="group" aria-labelledby={label}>
				{presetsOf().map((preset) => {
					const name = `${base}-p-${preset.id}`;
					return (
						<button
							key={preset.id}
							type="button"
							className="pe-s-preset"
							data-preset={preset.id}
							aria-pressed={held.includes(preset.id) ? 'true' : 'false'}
							aria-labelledby={name}
							aria-describedby={`${name}-h`}
							onClick={() => act.preset(preset.id)}>
							<span className="pe-s-thumb" data-thumb={preset.id} aria-hidden="true">
								{Array.from(preset.thumb).map((line, at) => (
									<i key={at} className={line} />
								))}
							</span>
							<span>
								<b id={name}>{t(preset.labelKey)}</b>
								<span id={`${name}-h`}>{t(preset.hintKey)}</span>
							</span>
						</button>
					);
				})}
			</div>
		</>
	);
}

/** The line under the embedded PDF's row: the file itself is the sharpest copy. */
function Original({ t, address }) {
	return (
		<div className="pe-s-row pe-s-original">
			<span>
				<small>
					<b>{t('originalLead')}</b> {t('originalHint')}
				</small>
				<a className="pe-s-link" href={address} target="_blank" rel="noopener noreferrer">
					{t('originalOpen')}
					<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
						<path d="M3 1.5h5.5V7M8.5 1.5L1.5 8.5" />
					</svg>
				</a>
			</span>
		</div>
	);
}

/** One group: its label, its tiles, its rows in a box, then its blocks (the section list). */
function Group({ group, props }) {
	const { base, t, options, facts, sections, original, stacked, sectionsOpen, act } = props;
	const label = `${base}-g-${group.group}`;
	const tiles = group.entries.filter((entry) => entry.control === 'tiles');
	const rows = group.entries.filter((entry) => ROW_OF[entry.control]);
	const blocks = group.entries.filter((entry) => BLOCKS.includes(entry.control));
	const has = (facts && facts.has) || {};
	return (
		<>
			{(tiles.length > 0 || rows.length > 0) && (
				<div className="pe-s-label" id={label}>
					{t(group.labelKey)}
				</div>
			)}
			{tiles.map((entry) => (
				<Tiles key={entry.key} base={base} entry={entry} value={options[entry.key]} t={t} onChoose={act.choose} labelledBy={label} />
			))}
			{rows.length > 0 && (
				<div className="pe-s-group" role="group" aria-labelledby={label}>
					{rows.map((entry) => {
						const Row = ROW_OF[entry.control];
						return (
							<React.Fragment key={entry.key}>
								<Row
									base={base}
									entry={entry}
									value={options[entry.key]}
									t={t}
									onChoose={act.choose}
									stacked={stacked.includes(entry.key)}
									items={has.tabLabels || []}
								/>
								{entry.key === ORIGINAL_UNDER && original && <Original t={t} address={original} />}
							</React.Fragment>
						);
					})}
				</div>
			)}
			{blocks.map((entry) => (
				<Checklist
					key={entry.key}
					base={base}
					entry={entry}
					value={options[entry.key]}
					t={t}
					onChoose={act.choose}
					items={sections}
					open={sectionsOpen}
					onFold={act.foldSections}
				/>
			))}
		</>
	);
}

export default function Panel(props) {
	const { base, t, schema = OPTIONS, options, facts, siteDefaults, sections = [], count, pending, exactBrowser, diagnostics, pdf, act } = props;
	const held = heldPresets(options, siteDefaults);
	const groups = groupsOf({ schema, facts, options });
	const ids = sections.map((section) => section.id);
	const chosen = chosenOf(options.sections, ids).length;
	const state = countState(count);
	const full = { ...props, sections, stacked: props.stacked || [], sectionsOpen: Boolean(props.sectionsOpen), original: props.original || null };
	return (
		<>
			<div className="pe-s-body" onScroll={act.scrolled}>
				{groups.map((group) =>
					group.group === START ? (
						<React.Fragment key={group.group}>
							<Presets base={base} t={t} held={held} reset={resetShown(options, siteDefaults)} act={act} />
							<Group group={group} props={full} />
						</React.Fragment>
					) : (
						<Group key={group.group} group={group} props={full} />
					),
				)}
			</div>
			{diagnostics && <div className="pe-s-diag">{diagnostics}</div>}
			<div className="pe-s-foot">
				<div className="pe-s-est" data-exact={state.exact ? '' : undefined} data-pending={pending ? '' : undefined}>
					<span className="pe-s-count">
						<span role="status" aria-live="polite" aria-atomic="true" aria-busy={pending ? 'true' : 'false'}>
							{state.known && <CountLine t={t} state={state} />}
						</span>
						<small data-sum="">{summaryOf({ t, schema, options, held, chosen, total: ids.length })}</small>
					</span>
					{footEntries({ schema, facts, options }).map((entry) => (
						<SegmentGroup key={entry.key} base={base} entry={entry} value={options[entry.key]} t={t} onChoose={act.choose} named />
					))}
				</div>
				{!exactBrowser && <p className="pe-s-approx">{t('approxNote')}</p>}
				<button type="button" className="pe-s-print" onClick={act.print}>
					{t('studioPrint')}
				</button>
				<p className="pe-s-note">{t('studioNote')}</p>
				{pdf}
			</div>
		</>
	);
}
