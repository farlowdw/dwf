/**
 * options.js: every option of the print edition, listed once. The options step draws its rows
 * from OPTIONS, the session memory stores what OPTIONS allows, the presets are patches over its
 * defaults, the root attributes the stylesheet reads are made from it, and the diagnostics and
 * the proof command read the same list. Pure: no `window`, no page; `node --test` covers it
 * (__tests__/options.test.mjs).
 *
 * AN ENTRY
 *   key        the option's name, as code and the session memory use it
 *   type       'choice' (one of `values`), 'number', 'list' (strings, or null) or 'map' (or null)
 *   values     what a choice may be. For a 'switch' control the first value is the "on" one.
 *   default    the value when neither the reader nor the site says otherwise
 *   group      where the options step shows it (GROUPS gives the order)
 *   control    how it is drawn: 'tiles', 'segments', 'switch', 'chips', 'checklist', or 'none'
 *              for an option without a row (a site or the proof may still set it)
 *   css        true when the stylesheet reads the option's root attribute
 *   perPage    true when the choice belongs to one page: never stored, never mirrored
 *   visit      true when the choice is made anew each time the edition opens: never stored, so that a
 *              print always starts from the page as the reader sees it (see STARTING AS ON SCREEN)
 *   when       (facts, options) => whether the row applies to this page. `facts.has` holds the
 *              counts page.js makes (describePage).
 *   labelKey   the word key of the row's label; noteKey the line under it, where there is one
 *   valueKeys  the word key of each value's name; hintKeys a second line per value; shortKeys
 *              the short form shown where the name is only spoken
 *
 * THE MIRROR RULE
 *   Every option that is not per page and holds one value is written on <html> for the length
 *   of the edition as data-pe-<key in lower case> (pageNumbers is data-pe-pagenumbers):
 *   rootAttributes() makes the list and lifecycle.js writes it.
 *
 * STARTING AS ON SCREEN
 *   What of the page is printed (its dropdowns, its tabs, an animation's frames, an embedded
 *   document's pages) is the reader's choice for one print: the options marked `visit`. The session
 *   keeps how the print looks (tone, paper, type, density, ink, the edges of the sheet, the lists
 *   at the end) and never these: the options step and a bare Ctrl/Cmd+P always start from what
 *   the page shows now, so nobody prints what they are not looking at without having said so in
 *   that very step. A choice's values are listed with the one that is "as on screen" first: the
 *   options step draws them in that order.
 *
 * HOW TO CHANGE IT
 *   A new option is one entry in OPTIONS, its word keys in words.js, their texts in
 *   defaultWords.js, and its effect: a rule in the stylesheet on the root attribute, or code that reads
 *   ctx.options. A new starting point is one entry in PRESETS (the choices it names) and one in PRESET_WORDS. A new
 *   default for every site is the entry's `default`; one site sets its own with the plugin's
 *   `defaults` option. Run the tests afterwards: they hold the list to these rules.
 */

/** The groups of the options step, in the order it shows them. */
export const GROUPS = Object.freeze(['tone', 'start', 'content', 'paperForms', 'code', 'page', 'headFoot', 'more']);

/** Language tags of the regions that print on Letter paper. Every other reader gets A4. */
const LETTER_REGIONS = /[-_](US|CA|MX|PH|CL|CO|VE|GT|CR|PA|DO|PR|SV|HN|NI)\b/i;

/** The most lines `keep` may ask to hold together: more than a sheet has. */
const KEEP_LIMIT = 200;

/** A row that every page gets. */
const always = () => true;

/** One count of the page's facts, 0 when the page was never described. */
function count(facts, name) {
	return Number(facts && facts.has && facts.has[name]) || 0;
}

/**
 * True when a landscape sheet would change something on this page: the browser knows named pages,
 * and at least one piece is too wide for the portrait column (measure/landscape.js counts them at
 * every count: facts.landscape).
 */
function wideNeeded(facts) {
	const land = facts && facts.landscape;
	return Boolean(land && land.namedPages && land.wide > 0);
}

/** How many different tab names the page has. */
function tabNames(facts) {
	const labels = facts && facts.has && facts.has.tabLabels;
	return Array.isArray(labels) ? labels.length : 0;
}

/** One entry of OPTIONS with the fields it leaves out filled in, frozen. */
function option(entry) {
	return Object.freeze({
		type: 'choice',
		values: null,
		css: false,
		perPage: false,
		visit: false,
		when: always,
		labelKey: null,
		noteKey: null,
		valueKeys: null,
		hintKeys: null,
		shortKeys: null,
		...entry,
	});
}

/** The two values of an option that is switched on or off. */
const ON_OFF = Object.freeze(['on', 'off']);

/** Every option, in the order the options step shows them inside each group. */
export const OPTIONS = Object.freeze([
	option({
		key: 'tone', values: ['light', 'dark'], default: 'light', group: 'tone', control: 'tiles', css: true,
		labelKey: 'tone', valueKeys: { light: 'toneLight', dark: 'toneDark' }, hintKeys: { light: 'toneLightHint', dark: 'toneDarkHint' },
	}),

	// Content: what of the page is printed.
	option({
		key: 'details', values: ['asis', 'open'], default: 'asis', group: 'content', control: 'segments', css: true, visit: true,
		when: (facts) => count(facts, 'details') > 0,
		labelKey: 'optDetails', valueKeys: { open: 'optDetailsOpen', asis: 'optDetailsAsis' },
	}),
	option({
		key: 'tabs', values: ['active', 'all'], default: 'active', group: 'content', control: 'segments', css: true, visit: true,
		when: (facts) => count(facts, 'tabs') > 0,
		labelKey: 'optTabs', valueKeys: { all: 'optTabsAll', active: 'optTabsActive' },
	}),
	option({
		// The tab names whose panels are left out ("print the questions, not the answers").
		key: 'tabsOff', type: 'list', default: null, group: 'content', control: 'chips', perPage: true,
		when: (facts, options) => options.tabs === 'all' && tabNames(facts) >= 2 && tabNames(facts) <= 12,
		labelKey: 'optTabsOff',
	}),
	option({
		key: 'toc', values: ON_OFF, default: 'on', group: 'content', control: 'switch',
		when: (facts) => count(facts, 'sections') > 0,
		labelKey: 'optToc',
	}),
	option({
		key: 'tocDepth', values: ['auto', '1', '2'], default: 'auto', group: 'content', control: 'segments',
		when: (facts, options) => options.toc === 'on' && count(facts, 'subsections') > 0 && count(facts, 'sections') + count(facts, 'subsections') >= 3,
		labelKey: 'optTocDepth', valueKeys: { auto: 'optTocDepthAuto', 1: 'optTocDepth1', 2: 'optTocDepth2' },
	}),
	option({
		key: 'refs', values: ON_OFF, default: 'on', group: 'content', control: 'switch',
		when: (facts) => count(facts, 'cited') > 0,
		labelKey: 'optRefs', noteKey: 'optRefsNote',
	}),
	option({
		// On by default (the owner's choice): paper has no links, so their addresses are listed at the end.
		key: 'links', values: ['notes', 'off'], default: 'notes', group: 'content', control: 'switch',
		when: (facts) => count(facts, 'links') > 0,
		labelKey: 'optLinks', noteKey: 'optLinksNote',
	}),
	option({
		// The ids of the second-level headings whose sections are printed; null prints them all.
		key: 'sections', type: 'list', default: null, group: 'content', control: 'checklist', perPage: true,
		when: (facts) => count(facts, 'sections') >= 2,
		labelKey: 'optSections',
	}),

	// Paper forms: what paper cannot show as the screen does.
	option({
		key: 'anim', values: ['still', 'frames'], default: 'still', group: 'paperForms', control: 'segments', visit: true,
		when: (facts) => count(facts, 'animations') > 0,
		labelKey: 'optAnim', valueKeys: { frames: 'optAnimFrames', still: 'optAnimStill' },
	}),
	option({
		key: 'video', values: ['poster', 'card'], default: 'poster', group: 'paperForms', control: 'segments', css: true,
		when: (facts) => count(facts, 'videos') > 0,
		labelKey: 'optVideo', valueKeys: { poster: 'optVideoPoster', card: 'optVideoCard' },
	}),
	option({
		// An embedded document is not printed by default (the owner's choice): its card leads to its place on the
		// live page. Its first page, or all of them, are for the reader who asks.
		key: 'docs', values: ['card', 'first', 'pages'], default: 'card', group: 'paperForms', control: 'segments', visit: true,
		when: (facts) => count(facts, 'documents') > 0,
		labelKey: 'optDocs', valueKeys: { pages: 'optDocsPages', first: 'optDocsFirst', card: 'optDocsCard' },
	}),
	option({
		key: 'qr', values: ON_OFF, default: 'on', group: 'paperForms', control: 'switch', css: true,
		labelKey: 'optQr', noteKey: 'optQrNote',
	}),
	// The site's mark in the middle of the title block's code.
	option({ key: 'qrLogo', values: ON_OFF, default: 'on', group: 'paperForms', control: 'none' }),

	// Code.
	option({
		key: 'code', values: ['fit', 'wrap'], default: 'fit', group: 'code', control: 'segments', css: true,
		when: (facts) => count(facts, 'code') > 0 || count(facts, 'editors') > 0,
		labelKey: 'optCode', valueKeys: { fit: 'optCodeFit', wrap: 'optCodeWrap' },
	}),
	// A listing of this many lines or fewer is never split across two sheets. (11: a split listing keeps six
	// lines on each sheet, css/print/_code.scss, so one of up to eleven has no place to split at all; marked
	// whole, it also says so to the holes step. It was 8 with three lines either side: listings of 10 to 23
	// lines were cut 3 to 6 lines from their head or foot on one sheet in six.)
	option({ key: 'keep', type: 'number', default: 11, group: 'code', control: 'none' }),

	// Page: the sheet itself.
	option({
		// The default here is only what a reader of no known region gets: paperFor() guesses.
		key: 'paper', values: ['letter', 'a4'], default: 'a4', group: 'page', control: 'segments',
		labelKey: 'optPaper', noteKey: 'optPaperNote', valueKeys: { letter: 'optPaperLetter', a4: 'optPaperA4' },
	}),
	option({
		key: 'size', values: ['s', 'm', 'l'], default: 'm', group: 'page', control: 'segments', css: true,
		labelKey: 'optSize', valueKeys: { s: 'optSizeS', m: 'optSizeM', l: 'optSizeL' },
		shortKeys: { s: 'optSizeSShort', m: 'optSizeMShort', l: 'optSizeLShort' },
	}),
	option({
		// The face the text is set in: a classic book face of the reader's own system (css/print/_tokens.scss:
		// --pe-serif; no file is fetched for it), or the site's own. The edition's furniture and its listings
		// keep their faces either way.
		key: 'face', values: ['classic', 'site'], default: 'classic', group: 'page', control: 'segments', css: true,
		labelKey: 'optFace', valueKeys: { classic: 'optFaceClassic', site: 'optFaceSite' },
	}),
	option({
		key: 'density', values: ['regular', 'compact'], default: 'regular', group: 'page', control: 'segments', css: true,
		labelKey: 'optDensity', valueKeys: { regular: 'optDensityRegular', compact: 'optDensityCompact' },
	}),
	option({
		key: 'ink', values: ['color', 'gray'], default: 'color', group: 'page', control: 'segments', css: true,
		labelKey: 'optInk', valueKeys: { color: 'optInkColor', gray: 'optInkGray' },
	}),
	option({
		// 'landscape' gives every piece too wide for the sheet a landscape sheet of its own.
		key: 'wide', values: ['landscape', 'fit'], default: 'fit', group: 'page', control: 'switch', css: true,
		when: wideNeeded,
		labelKey: 'optWide',
	}),
	// The paper size is written into the print itself, so counted paper is printed paper.
	option({ key: 'pin', values: ON_OFF, default: 'on', group: 'page', control: 'none' }),

	// Head and foot: what runs along the edges of every sheet.
	option({ key: 'date', values: ON_OFF, default: 'on', group: 'headFoot', control: 'switch', css: true, labelKey: 'optDate' }),
	option({
		key: 'pageNumbers', values: ['bottom-right', 'bottom-center', 'top-right', 'off'], default: 'bottom-right', group: 'headFoot', control: 'segments',
		labelKey: 'optPageNumbers',
		valueKeys: { 'bottom-right': 'optPageNumbersBottomRight', 'bottom-center': 'optPageNumbersBottomCenter', 'top-right': 'optPageNumbersTopRight', off: 'optPageNumbersOff' },
	}),
	option({ key: 'footUrl', values: ON_OFF, default: 'on', group: 'headFoot', control: 'switch', labelKey: 'optFootUrl' }),
	option({ key: 'headTitle', values: ON_OFF, default: 'on', group: 'headFoot', control: 'switch', labelKey: 'optHeadTitle' }),

	// More.
	option({
		key: 'breaks', values: ['section', 'flow'], default: 'flow', group: 'more', control: 'switch', css: true,
		when: (facts) => count(facts, 'sections') >= 2,
		labelKey: 'optBreaks',
	}),
	option({ key: 'holes', values: ['fit', 'off'], default: 'fit', group: 'more', control: 'switch', labelKey: 'optHoles', noteKey: 'optHolesNote' }),
	// Sheet numbers in the contents list (only where the count is exact).
	option({ key: 'pagenums', values: ON_OFF, default: 'on', group: 'more', control: 'none' }),
	// Heading id to sheet number, given from outside (the proof): the contents list prints these.
	option({ key: 'pages', type: 'map', default: null, group: 'more', control: 'none', perPage: true }),
	// The names (page.js, nameOf) of the single pieces the reader turned to a landscape sheet.
	option({ key: 'turned', type: 'list', default: null, group: 'more', control: 'none', perPage: true }),
]);

/** The options by key. */
const BY_KEY = new Map(OPTIONS.map((entry) => [entry.key, entry]));

/** The keys of the options that belong to one page. */
export const PER_PAGE = Object.freeze(OPTIONS.filter((entry) => entry.perPage).map((entry) => entry.key));

/** The keys of the options that are chosen anew each time the edition opens (STARTING AS ON SCREEN). */
export const PER_VISIT = Object.freeze(OPTIONS.filter((entry) => entry.visit).map((entry) => entry.key));

/**
 * The starting points, in the order the options step shows them. Each names a few choices, and taking one sets
 * those and nothing else (withPreset): the first two say WHAT of the page prints, the others HOW it looks, and
 * neither kind undoes the other; one that holds is taken back the same way (withoutPreset), its choices to the
 * defaults and no other. So a reader who sets a look once and asks for the whole page at every opening
 * keeps the look: when a starting point was the defaults with its patch over them, "complete" put the size, the
 * density, the ink and the lists at the end back to the defaults each time it was taken, and that was what the
 * session then kept. More than one can hold at once (presetsOf: "complete" and "compact").
 * `screen` is the default itself, spelled out so that it still means "as on screen" on a site that sets defaults
 * of its own. `complete` opens what the page keeps closed; it leaves an embedded document as it is (a card by
 * default: the owner's choice, the pages are for the reader who asks for them by name). `compact` and `large`
 * each say the size and the density, so one takes the place of the other.
 */
export const PRESETS = Object.freeze({
	screen: Object.freeze({ details: 'asis', tabs: 'active', anim: 'still', docs: 'card' }),
	complete: Object.freeze({ details: 'open', tabs: 'all', anim: 'frames' }),
	compact: Object.freeze({ density: 'compact', size: 's' }),
	ink: Object.freeze({ tone: 'light', ink: 'gray', anim: 'still', docs: 'card', video: 'card' }),
	large: Object.freeze({ density: 'regular', size: 'l' }),
});

/** The word keys of each starting point: its name and the line under it. */
export const PRESET_WORDS = Object.freeze({
	screen: Object.freeze({ labelKey: 'presetScreen', hintKey: 'presetScreenHint' }),
	complete: Object.freeze({ labelKey: 'presetComplete', hintKey: 'presetCompleteHint' }),
	compact: Object.freeze({ labelKey: 'presetCompact', hintKey: 'presetCompactHint' }),
	ink: Object.freeze({ labelKey: 'presetInk', hintKey: 'presetInkHint' }),
	large: Object.freeze({ labelKey: 'presetLarge', hintKey: 'presetLargeHint' }),
});

/** What Reset leaves as it is: the tone and the paper in use (the reader's screen and printer, not a look). */
export const RESET_KEEPS = Object.freeze(['tone', 'paper']);

/** The three options that replaced the prototype's single `heads`, which is still read as a shorthand. */
const HEADS = Object.freeze(['pageNumbers', 'footUrl', 'headTitle']);

/** The entry of one option, or undefined. */
export function optionOf(key) {
	return BY_KEY.get(key);
}

/** The paper a reader of this language tag most likely has: 'letter' or 'a4'. */
export function paperFor(language) {
	return LETTER_REGIONS.test(String(language || '')) ? 'letter' : 'a4';
}

/** The reader's language tag, or '' where there is none to ask (a build, a test). */
function readerLanguage() {
	try {
		return (globalThis.navigator && globalThis.navigator.language) || '';
	} catch {
		return '';
	}
}

/** True for a plain object: what a set of options, a patch or a `pages` map must be. */
function isRecord(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** True when a plain object holds the key itself. */
function holds(record, key) {
	return isRecord(record) && Object.prototype.hasOwnProperty.call(record, key);
}

/**
 * One value made valid for its option, or undefined when it cannot be. A choice also takes
 * its value as a number (tocDepth: 1), a number also as digits ('8').
 */
function clean(entry, value) {
	if (entry.type === 'choice') {
		const text = typeof value === 'number' ? String(value) : value;
		return entry.values.includes(text) ? text : undefined;
	}
	if (entry.type === 'number') {
		const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
		if (typeof number !== 'number' || !Number.isFinite(number)) return undefined;
		return Math.min(KEEP_LIMIT, Math.max(0, Math.round(number)));
	}
	if (value === null) return null;
	if (entry.type === 'list') {
		if (!Array.isArray(value)) return undefined;
		return Object.freeze([...new Set(value.filter((item) => typeof item === 'string' && item !== ''))]);
	}
	if (!isRecord(value)) return undefined;
	const sheets = Object.entries(value).filter(([, sheet]) => Number.isInteger(sheet) && sheet > 0);
	return Object.freeze(Object.fromEntries(sheets));
}

/** The valid values of a set of options: unknown keys and bad values are left out. */
function cleanAll(input) {
	const out = {};
	if (!isRecord(input)) return out;
	for (const entry of OPTIONS) {
		if (!holds(input, entry.key)) continue;
		const value = clean(entry, input[entry.key]);
		if (value !== undefined) out[entry.key] = value;
	}
	return out;
}

/**
 * The defaults in effect: each option's own, the paper guessed from the reader's language, then
 * the site's own defaults where they are valid. A site cannot set a default for a per-page option.
 * It never throws: a language or settings that cannot even be read leave each option's own default.
 */
export function defaultsFor(siteDefaults, language = readerLanguage()) {
	const out = {};
	for (const entry of OPTIONS) out[entry.key] = entry.default;
	try {
		out.paper = paperFor(language);
		const site = cleanAll(siteDefaults);
		for (const key of Object.keys(site)) {
			if (!BY_KEY.get(key).perPage) out[key] = site[key];
		}
	} catch {
		// What could be read stands; the rest keeps its own default.
	}
	return Object.freeze(out);
}

/** The defaults for this reader with no site in play: what `window.__pe.DEFAULTS` shows before boot. */
export const DEFAULTS = defaultsFor(null);

/** The prototype's `heads: 'on' | 'off'` as the three options it stands for, or {} when it is absent. */
function fromHeads(input, defaults) {
	if (!isRecord(input) || (input.heads !== 'on' && input.heads !== 'off')) return {};
	const out = {};
	for (const key of HEADS) out[key] = input.heads === 'off' ? 'off' : defaults[key];
	return out;
}

/**
 * A complete, valid, frozen set of options from whatever is given: the defaults in effect, then
 * the `heads` shorthand, then every valid value of `input`. Unknown keys are dropped. It never
 * throws: input that cannot even be read gives the defaults.
 */
export function normalize(input, siteDefaults, language = readerLanguage()) {
	const defaults = defaultsFor(siteDefaults, language);
	try {
		return Object.freeze({ ...defaults, ...fromHeads(input, defaults), ...cleanAll(input) });
	} catch {
		return defaults;
	}
}

/**
 * The root attributes of a set of options, as [name, value] pairs: every option that is not per
 * page and holds one value, under data-pe-<key in lower case>.
 */
export function rootAttributes(options) {
	return OPTIONS
		.filter((entry) => !entry.perPage && (entry.type === 'choice' || entry.type === 'number'))
		.map((entry) => [`data-pe-${entry.key.toLowerCase()}`, String(options[entry.key])]);
}

/**
 * What the session may keep of a set of options: its valid values, without the per-page ones and
 * without the ones chosen anew at every opening (STARTING AS ON SCREEN). It is also how stored
 * choices are read back, so nothing a browser's storage holds is trusted: an entry an older build
 * stored with "open every dropdown" in it no longer reaches a print.
 */
export function storable(options) {
	const valid = cleanAll(options);
	for (const key of PER_PAGE) delete valid[key];
	for (const key of PER_VISIT) delete valid[key];
	return valid;
}

/**
 * What of a set of options the reader chose: its storable values that are not the defaults in effect. This is what
 * the session keeps of a stay, and no more: what the reader never changed stays the build's and the site's to say.
 * (Stored whole, a set held the defaults of the build that stored it: a tab that was open before the addresses of
 * links became a default went on printing without them.)
 */
export function chosen(options, siteDefaults, language = readerLanguage()) {
	const defaults = defaultsFor(siteDefaults, language);
	const out = storable(options);
	for (const key of Object.keys(out)) {
		if (out[key] === defaults[key]) delete out[key];
	}
	return out;
}

/**
 * The options in use with a reader's change laid over them. Only the valid values of the patch
 * count (a bad value leaves the choice as it was), and `heads` is read as the shorthand it is.
 */
export function withPatch(options, patch, siteDefaults, language = readerLanguage()) {
	const current = normalize(options, siteDefaults, language);
	const defaults = defaultsFor(siteDefaults, language);
	try {
		return normalize({ ...current, ...fromHeads(patch, defaults), ...cleanAll(patch) }, siteDefaults, language);
	} catch {
		return current;
	}
}

/**
 * The options in use with a starting point taken: what it names is set, and every other choice stays as it is
 * (PRESETS says why). An unknown id gives the options back.
 */
export function withPreset(id, options, siteDefaults, language = readerLanguage()) {
	const current = normalize(options, siteDefaults, language);
	return holds(PRESETS, id) ? normalize({ ...current, ...PRESETS[id] }, siteDefaults, language) : current;
}

/**
 * The options in use with a starting point taken back: what it names is as the defaults have it again, and every
 * other choice stays. The tone and the paper stay too, as they do for Reset (RESET_KEEPS): the ink saver taken back
 * leaves the reader on the paper's tone it gave. An unknown id gives the options back.
 */
export function withoutPreset(id, options, siteDefaults, language = readerLanguage()) {
	const current = normalize(options, siteDefaults, language);
	if (!holds(PRESETS, id)) return current;
	const defaults = defaultsFor(siteDefaults, language);
	const back = {};
	for (const key of Object.keys(PRESETS[id])) {
		if (!RESET_KEEPS.includes(key)) back[key] = defaults[key];
	}
	return normalize({ ...current, ...back }, siteDefaults, language);
}

/**
 * The starting points that hold for a set of options, in the order of PRESETS: every choice one names is as it
 * names it. None holds once the reader has changed one choice of each ("Custom").
 */
export function presetsOf(options, siteDefaults, language = readerLanguage()) {
	const current = normalize(options, siteDefaults, language);
	return Object.keys(PRESETS).filter((id) => Object.keys(PRESETS[id]).every((key) => current[key] === PRESETS[id][key]));
}

/** The starting points that hold as one name, for a report ("screen", "complete+compact"), or null where none does. */
export function presetOf(options, siteDefaults, language = readerLanguage()) {
	return presetsOf(options, siteDefaults, language).join('+') || null;
}

/**
 * Whether a set of options differs from what Reset gives (the defaults, with the tone and the paper in use): a
 * choice of the reader's that Reset would take back, among those that are not one page's own.
 */
export function changed(options, siteDefaults, language = readerLanguage()) {
	const current = normalize(options, siteDefaults, language);
	const defaults = defaultsFor(siteDefaults, language);
	return OPTIONS.some((entry) => !entry.perPage && !RESET_KEEPS.includes(entry.key) && current[entry.key] !== defaults[entry.key]);
}
