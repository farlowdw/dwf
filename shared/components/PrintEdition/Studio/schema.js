/**
 * schema.js — what the options step shows, worked out from the engine's option schema
 * (shared/lib/print/options.js) and the facts of the page in front of the reader: the groups in the
 * schema's order with the rows that apply to this page, the starting point the choices still are, the
 * line that sums the choice up, the words of the sheet count, and the change each control asks of the
 * engine (a patch for edition.apply). Pure: no window, no React; __tests__/studioSchema.test.mjs covers it.
 *
 * HOW TO CHANGE IT
 *   A new option needs nothing here: its entry in OPTIONS draws its row (its control, group, `when` and
 *   word keys). A new group needs its word key group<Name> in words.js (the first two groups use the keys
 *   in GROUP_WORDS). Where a row is drawn apart from its group: IN_FOOT (the paper, beside the count) and
 *   BLOCKS (a list with a heading of its own). A row drawn as part of the row above it: SUB_ROWS. The row
 *   the embedded PDF's own file is named under: ORIGINAL_UNDER. A starting point's little sheet: THUMBS.
 *   When the section list folds: FOLD_SECTIONS.
 */

import { GROUPS, OPTIONS, PER_PAGE, PRESETS, PRESET_WORDS, changed, presetsOf as presetsHeld, withPreset, withoutPreset } from '../../../lib/print/options.js';

/** The group that holds the starting points; no option is drawn there by itself. */
export const START = 'start';

/** The word keys of the groups whose label is not group<Name>. */
const GROUP_WORDS = Object.freeze({ tone: 'tone', [START]: 'presets' });

/** The control kinds the step draws. An entry with another control ('none' among them) has no row. */
export const CONTROLS = Object.freeze(['tiles', 'segments', 'switch', 'chips', 'checklist']);

/** Options drawn in the foot, beside the sheet count, instead of in their group: the paper the sheets are counted on. */
export const IN_FOOT = Object.freeze(['paper']);

/** Controls drawn as a block of their own after their group's rows: a heading with links, then a list. */
export const BLOCKS = Object.freeze(['checklist']);

/** Rows drawn as part of the row above them, with no line between (the depth of the contents, under the contents). */
export const SUB_ROWS = Object.freeze(['tocDepth']);

/** The row under which the line about the embedded PDF's own file stands (when the page names that file). */
export const ORIGINAL_UNDER = 'docs';

/** From this many sections on, the section list starts folded (build-rules R16: no long list in the way). */
export const FOLD_SECTIONS = 14;

/**
 * The lines of each starting point's little sheet (the stylesheet draws them): t a title, b body text,
 * d a dropdown, c code, g grey. A starting point with none of its own gets THUMB_PLAIN.
 */
export const THUMBS = Object.freeze({ screen: 'tbdbb', complete: 'tbdcbcb', compact: 'tbbbdbbb', ink: 'tgbcg', large: 'tbb' });
const THUMB_PLAIN = 'tbb';

/** The word key of a group's label. */
export function groupWord(group) {
	return GROUP_WORDS[group] || `group${group.charAt(0).toUpperCase()}${group.slice(1)}`;
}

/** Whether an entry's row applies to this page: always without a `when`; a `when` that throws hides its row. */
function applies(entry, facts, options) {
	if (typeof entry.when !== 'function') return true;
	try {
		return Boolean(entry.when(facts, options));
	} catch {
		return false;
	}
}

/**
 * The groups to draw, in the schema's order: [{ group, labelKey, entries }]. A group of the schema that
 * GROUPS does not name comes last; a group with no row left on this page is left out, except the
 * starting points, which every page has.
 */
export function groupsOf({ schema = OPTIONS, facts, options }) {
	const order = [...new Set([...GROUPS, ...schema.map((entry) => entry.group)])];
	return order
		.map((group) => ({
			group,
			labelKey: groupWord(group),
			entries: schema.filter((entry) => entry.group === group && CONTROLS.includes(entry.control) && !IN_FOOT.includes(entry.key) && applies(entry, facts, options)),
		}))
		.filter(({ group, entries }) => group === START || entries.length > 0);
}

/** The entries drawn in the foot, beside the count, that apply to this page. */
export function footEntries({ schema = OPTIONS, facts, options }) {
	return schema.filter((entry) => IN_FOOT.includes(entry.key) && entry.control === 'segments' && applies(entry, facts, options));
}

/** The starting points with their words and little sheets, in the order of PRESETS (one without words is left out). */
export function presetsOf() {
	return Object.keys(PRESETS)
		.filter((id) => PRESET_WORDS[id])
		.map((id) => ({ id, labelKey: PRESET_WORDS[id].labelKey, hintKey: PRESET_WORDS[id].hintKey, thumb: THUMBS[id] || THUMB_PLAIN }));
}

/**
 * The starting points that hold for the options, in their order: each tile of these is lit. What prints and how it
 * looks are chosen apart, so two can hold ("complete" and "compact"); none does once the reader has changed a
 * choice of each ("Custom").
 */
export function heldPresets(options, siteDefaults) {
	return presetsHeld(options, siteDefaults);
}

/**
 * What a press on a starting point's tile applies. A tile is a button that stays pressed while its starting point
 * holds: pressed then, it lets go, and the choices it names go back to the defaults (a look is taken off without
 * Reset, which would take every other choice with it; "complete" let go is the page as on screen). Else it is taken.
 */
export function tilePatch(id, options, siteDefaults) {
	return heldPresets(options, siteDefaults).includes(id) ? withoutPreset(id, options, siteDefaults) : withPreset(id, options, siteDefaults);
}

/**
 * Whether "Reset" shows: when a choice differs from what Reset gives (the defaults, in the tone and on the paper in
 * use), and also while a choice that belongs to this page alone is made (sections, tab names, turned pieces). An
 * empty list of turned pieces is what Reset leaves (Studio.jsx resetPatch): the page as it first was.
 */
export function resetShown(options, siteDefaults) {
	return changed(options, siteDefaults) || PER_PAGE.some((key) => options[key] !== null && options[key] !== undefined && !(key === 'turned' && options[key].length === 0));
}

/**
 * The address of the embedded PDF's own file, from what the document form lists (facts.docs: the first
 * entry with a `url` that is a web or site address), or null: no line about it then.
 */
export function originalOf(facts) {
	const docs = facts && Array.isArray(facts.docs) ? facts.docs : [];
	const found = docs.find((doc) => doc && typeof doc.url === 'string' && /^(https?:\/\/|\/)/.test(doc.url));
	return found ? found.url : null;
}

/** The ids of the chosen sections: every one while the option is null. */
export function chosenOf(value, ids) {
	return value === null || value === undefined ? ids : ids.filter((id) => value.includes(id));
}

/** The words of a value: its name, and the short form shown where the name is only spoken. */
export function valueWords(entry, value, t) {
	const name = entry.valueKeys && entry.valueKeys[value] ? t(entry.valueKeys[value]) : String(value);
	const shown = entry.shortKeys && entry.shortKeys[value] ? t(entry.shortKeys[value]) : name;
	return { name, shown };
}

/** The sign between two starting points in the line under the count. It is not a word (words.js). */
const AND_SIGN = ' + ';

/** The line under the count: the tone, the starting points that hold (or "Custom"), and how many sections when not all. */
export function summaryOf({ t, schema = OPTIONS, options, held, chosen, total }) {
	const tone = valueWords(schema.find((entry) => entry.key === 'tone'), options.tone, t).name;
	const names = (Array.isArray(held) ? held : held ? [held] : []).filter((id) => PRESET_WORDS[id]).map((id) => t(PRESET_WORDS[id].labelKey));
	const preset = names.length ? names.join(AND_SIGN) : t('presetCustom');
	if (total > 0 && chosen < total) return t('summarySections', { tone, preset, chosen, total });
	return t('summary', { tone, preset });
}

/**
 * What the count line says: { known, exact, sheets, key }. A count is known when it holds a whole number of
 * sheets (a failed count, or the measure's stub with 0, shows no number). It is exact when the measure says
 * so and its rounds agreed; otherwise it reads "about".
 */
export function countState(count) {
	const known = Boolean(count) && !count.error && Number.isInteger(count.sheets) && count.sheets >= 1;
	const exact = known && count.exact === true && count.converged !== false;
	return { known, exact, sheets: known ? count.sheets : null, key: exact ? 'sheetCount' : 'sheetCountAbout' };
}

/** The patch a choice of one value makes. */
export function choicePatch(entry, value) {
	return { [entry.key]: value };
}

/** The patch a switch makes: its first value is "on". */
export function switchPatch(entry, on) {
	return { [entry.key]: on ? entry.values[0] : entry.values[1] };
}

/** The value `step` places from `value`, round the end (the tone tiles under the arrow keys). */
export function nextValue(entry, value, step) {
	const at = Math.max(0, entry.values.indexOf(value));
	const count = entry.values.length;
	return entry.values[(at + step + count) % count];
}

/** The patch a chip makes: the names left out, in the page's order; null when none is. */
export function chipsPatch(entry, names, off, name, printed) {
	const out = new Set(off || []);
	if (printed) out.delete(name);
	else out.add(name);
	const list = names.filter((each) => out.has(each));
	return { [entry.key]: list.length > 0 ? list : null };
}

/** The patch a tick in the section list makes: the chosen ids in the page's order; null when all are. */
export function checklistPatch(entry, ids, value, id, on) {
	const chosen = new Set(chosenOf(value, ids));
	if (on) chosen.add(id);
	else chosen.delete(id);
	const list = ids.filter((each) => chosen.has(each));
	return { [entry.key]: list.length === ids.length ? null : list };
}
