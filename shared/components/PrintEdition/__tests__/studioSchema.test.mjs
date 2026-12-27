/**
 * studioSchema.test.mjs: what the options step works out from the option schema (../Studio/schema.js), with no
 * browser and no React:
 *   - the groups come in the schema's order, each with the rows that apply to this page (`when`), the paper in
 *     the foot, and nothing for an option without a control;
 *   - an option made up here, in a known group or a new one, is drawn with no change to the step's code;
 *   - the starting points, "Custom" and "Reset" follow the core's presets;
 *   - each control's change is the patch edition.apply takes; the count line and the summary say what they must.
 * To change it: a new rule of schema.js gets a test here. Run with `node --test` on this file in a site.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, OPTIONS, PRESETS, normalize, withPatch, withPreset } from '../../../lib/print/options.js';
import {
	BLOCKS,
	CONTROLS,
	IN_FOOT,
	START,
	checklistPatch,
	chipsPatch,
	choicePatch,
	chosenOf,
	countState,
	footEntries,
	groupWord,
	groupsOf,
	heldPresets,
	nextValue,
	originalOf,
	presetsOf,
	resetShown,
	summaryOf,
	switchPatch,
	tilePatch,
	valueWords,
} from '../Studio/schema.js';

/**
 * A page that has one of everything the rows ask about (`landscape`: a piece too wide for the upright
 * sheet in a browser that can turn one, which is what the landscape row asks once the engine reports it).
 */
const FULL = Object.freeze({
	has: {
		details: 2, tabs: 3, sections: 3, subsections: 2, cited: 1, links: 4, animations: 1, videos: 1, documents: 1, code: 3, editors: 0,
		tabLabels: [{ label: 'page:One', count: 2 }, { label: 'page:Two', count: 1 }, { label: 'page:Three', count: 1 }],
	},
	landscape: { namedPages: true, wide: 1 },
});

/** A page of plain text: one section, nothing else. */
const PLAIN = Object.freeze({ has: { sections: 1, subsections: 0, tabLabels: [] } });

/** The options of a reader on Letter paper with no site defaults. */
const options = (patch = {}) => normalize(patch, null, 'en-US');

/** The keys of the rows drawn in each group. */
const rowsOf = (groups) => Object.fromEntries(groups.map((group) => [group.group, group.entries.map((entry) => entry.key)]));

/** A t that writes the key and its slots, so a test can read what was asked. */
const t = (key, params) => (params ? `${key}(${Object.entries(params).map(([name, value]) => `${name}=${value}`).join(',')})` : key);

test('the groups come in the schema\'s order, the starting points among them', () => {
	const groups = groupsOf({ facts: FULL, options: options({ tabs: 'all' }) });
	assert.deepEqual(groups.map((group) => group.group), GROUPS);
	assert.deepEqual(groups.map((group) => group.labelKey), ['tone', 'presets', 'groupContent', 'groupPaperForms', 'groupCode', 'groupPage', 'groupHeadFoot', 'groupMore']);
	assert.deepEqual(groups.find((group) => group.group === START).entries, [], 'no option is drawn among the starting points by itself');
});

test('every row of a page that has everything, in the schema\'s order inside its group', () => {
	const rows = rowsOf(groupsOf({ facts: FULL, options: options({ tabs: 'all' }) }));
	assert.deepEqual(rows, {
		tone: ['tone'],
		start: [],
		content: ['details', 'tabs', 'tabsOff', 'toc', 'tocDepth', 'refs', 'links', 'sections'],
		paperForms: ['anim', 'video', 'docs', 'qr'],
		code: ['code'],
		page: ['size', 'face', 'density', 'ink', 'wide'],
		headFoot: ['date', 'pageNumbers', 'footUrl', 'headTitle'],
		more: ['breaks', 'holes'],
	});
	const drawn = Object.values(rows).flat();
	for (const entry of OPTIONS.filter((one) => !CONTROLS.includes(one.control))) assert.equal(drawn.includes(entry.key), false, `${entry.key} has no control and no row`);
});

test('a row shows only where it matters on this page: no code row on a page with no code', () => {
	const rows = rowsOf(groupsOf({ facts: PLAIN, options: options() }));
	assert.deepEqual(Object.keys(rows), ['tone', 'start', 'content', 'paperForms', 'page', 'headFoot', 'more'], 'no group of code, nothing to say about it');
	assert.deepEqual(rows.content, ['toc'], 'one section: a contents list, but no list of sections and no depth');
	assert.deepEqual(rows.paperForms, ['qr']);
	assert.deepEqual(rows.more, ['holes'], 'no breaks between sections with one section');
	const shown = rowsOf(groupsOf({ facts: { has: { ...FULL.has, code: 0, editors: 1 } }, options: options() }));
	assert.deepEqual(shown.code, ['code'], 'a code editor counts as code');
});

test('a row that depends on another choice follows it', () => {
	const active = rowsOf(groupsOf({ facts: FULL, options: options({ tabs: 'active' }) }));
	assert.equal(active.content.includes('tabsOff'), false, 'the tab names only while every tab prints');
	const off = rowsOf(groupsOf({ facts: FULL, options: options({ tabs: 'all', toc: 'off' }) }));
	assert.equal(off.content.includes('tocDepth'), false, 'no depth without a contents list');
});

test('the paper is drawn in the foot, beside the count, not in its group', () => {
	const groups = groupsOf({ facts: FULL, options: options() });
	assert.equal(rowsOf(groups).page.includes('paper'), false);
	assert.deepEqual(footEntries({ facts: FULL, options: options() }).map((entry) => entry.key), IN_FOOT);
});

test('an option made up here is drawn with no change to the step: in its group, or in a new group last', () => {
	const madeUp = [
		...OPTIONS,
		{ key: 'gutter', type: 'choice', values: ['narrow', 'wide'], default: 'narrow', group: 'page', control: 'segments', when: () => true, labelKey: 'lab' },
		{ key: 'stamp', type: 'choice', values: ['on', 'off'], default: 'off', group: 'extra', control: 'switch', when: () => true, labelKey: 'lab' },
		{ key: 'hidden', type: 'choice', values: ['a', 'b'], default: 'a', group: 'page', control: 'segments', when: () => false, labelKey: 'lab' },
		{ key: 'broken', type: 'choice', values: ['a', 'b'], default: 'a', group: 'page', control: 'segments', when: () => { throw new Error('a when that fails'); }, labelKey: 'lab' },
		{ key: 'plain', type: 'choice', values: ['a', 'b'], default: 'a', group: 'page', control: 'segments', labelKey: 'lab' },
	];
	const groups = groupsOf({ schema: madeUp, facts: FULL, options: options() });
	assert.deepEqual(rowsOf(groups).page, ['size', 'face', 'density', 'ink', 'wide', 'gutter', 'plain'], 'after the rows before it, in the schema\'s order; with no `when`, always');
	assert.deepEqual(groups.at(-1), { group: 'extra', labelKey: 'groupExtra', entries: [madeUp.at(-4)] }, 'a group GROUPS does not name comes last');
	assert.equal(groups.some((group) => group.entries.some((entry) => entry.key === 'hidden' || entry.key === 'broken')), false, 'a `when` that says no, or that throws, hides only its own row');
});

test('the starting points are the core\'s, in its order, with their words and little sheets', () => {
	const presets = presetsOf();
	assert.deepEqual(presets.map((preset) => preset.id), Object.keys(PRESETS));
	assert.deepEqual(presets.map((preset) => preset.labelKey), ['presetScreen', 'presetComplete', 'presetCompact', 'presetInk', 'presetLarge']);
	for (const preset of presets) assert.match(preset.thumb, /^t[bcdg]+$/, `${preset.id}: a title line, then lines of known kinds`);
});

test('"As on screen" holds at first; a starting point sets what it names and keeps the rest; Reset shows once anything differs from the defaults', () => {
	const first = options();
	assert.deepEqual(heldPresets(first, null), ['screen']);
	assert.equal(resetShown(first, null), false, 'nothing to go back to');
	const compact = withPreset('compact', first, null, 'en-US');
	assert.deepEqual(heldPresets(compact, null), ['screen', 'compact'], 'what prints is as on screen still, in the compact look');
	assert.equal(compact.density, 'compact');
	assert.equal(resetShown(compact, null), true, 'a look is a change from the defaults: Reset takes it back');
	const gray = withPatch(compact, { ink: 'gray' }, null, 'en-US');
	assert.deepEqual(heldPresets(gray, null), ['screen', 'compact'], 'a choice no starting point holds against leaves them lit');
	const whole = withPreset('complete', gray, null, 'en-US');
	assert.deepEqual(heldPresets(whole, null), ['complete', 'compact'], 'the whole page, and the look is kept');
	assert.deepEqual([whole.density, whole.size, whole.ink], ['compact', 's', 'gray']);
	const own = withPatch(whole, { tabs: 'active', size: 'm' }, null, 'en-US');
	assert.deepEqual(heldPresets(own, null), [], 'Custom: a choice of each changed');
	assert.equal(resetShown(own, null), true);
	const back = withPreset('screen', whole, null, 'en-US');
	assert.deepEqual(heldPresets(back, null), ['screen', 'compact']);
	const sections = withPatch(first, { sections: ['a'] }, null, 'en-US');
	assert.deepEqual(heldPresets(sections, null), ['screen'], 'the page\'s own choices are no starting point\'s');
	assert.equal(resetShown(sections, null), true, 'but Reset takes them back');
	assert.equal(resetShown(normalize({ tone: 'dark', paper: 'a4' }, null, 'en-US'), null), false, 'the tone and the paper are not Reset\'s to change');
	assert.equal(resetShown(normalize({}, { size: 'l' }, 'en-US'), { size: 'l' }), false, 'a site\'s own default is what Reset gives');
});

test('a press on a tile takes its starting point, and lets go of one that holds: a look comes off without Reset', () => {
	const first = withPatch(options(), { links: 'off' }, null, 'en-US');
	const compact = tilePatch('compact', first, null);
	assert.deepEqual([compact.density, compact.size, compact.links], ['compact', 's', 'off']);
	assert.deepEqual(heldPresets(compact, null), ['screen', 'compact']);
	const whole = tilePatch('complete', compact, null);
	assert.deepEqual(heldPresets(whole, null), ['complete', 'compact']);
	const plain = tilePatch('compact', whole, null);
	assert.deepEqual([plain.density, plain.size, plain.links, plain.details, plain.tabs], ['regular', 'm', 'off', 'open', 'all'], 'pressed again: its choices go back, and no other');
	assert.deepEqual(heldPresets(plain, null), ['complete']);
	const shown = tilePatch('complete', plain, null);
	assert.deepEqual(heldPresets(shown, null), ['screen'], '"complete" let go is the page as on screen');
	assert.deepEqual(tilePatch('screen', shown, null), shown, 'and "as on screen", pressed while it holds, changes nothing');
	assert.deepEqual(heldPresets(tilePatch('large', compact, null), null), ['screen', 'large'], 'one look takes the place of the other');
	for (const preset of presetsOf()) assert.deepEqual(tilePatch(preset.id, tilePatch(preset.id, options(), null), null), options(), `${preset.id}: taken and let go from the defaults`);
});

test('each control\'s change is the patch edition.apply takes', () => {
	const size = OPTIONS.find((entry) => entry.key === 'size');
	const links = OPTIONS.find((entry) => entry.key === 'links');
	const tone = OPTIONS.find((entry) => entry.key === 'tone');
	assert.deepEqual(choicePatch(size, 'l'), { size: 'l' });
	assert.deepEqual(switchPatch(links, true), { links: 'notes' }, 'a switch\'s first value is "on"');
	assert.deepEqual(switchPatch(links, false), { links: 'off' });
	assert.equal(nextValue(tone, 'light', 1), 'dark');
	assert.equal(nextValue(tone, 'light', -1), 'dark', 'round the end');
	assert.equal(nextValue(size, 's', -1), 'l');
	const tabsOff = OPTIONS.find((entry) => entry.key === 'tabsOff');
	const names = ['One', 'Two', 'Three'];
	assert.deepEqual(chipsPatch(tabsOff, names, null, 'Three', false), { tabsOff: ['Three'] });
	assert.deepEqual(chipsPatch(tabsOff, names, ['Three'], 'One', false), { tabsOff: ['One', 'Three'] }, 'in the page\'s order');
	assert.deepEqual(chipsPatch(tabsOff, names, ['Three'], 'Three', true), { tabsOff: null }, 'none left out');
	const sections = OPTIONS.find((entry) => entry.key === 'sections');
	const ids = ['a', 'b', 'c'];
	assert.deepEqual(checklistPatch(sections, ids, null, 'b', false), { sections: ['a', 'c'] });
	assert.deepEqual(checklistPatch(sections, ids, ['c'], 'a', true), { sections: ['a', 'c'] }, 'in the page\'s order');
	assert.deepEqual(checklistPatch(sections, ids, ['a', 'c'], 'b', true), { sections: null }, 'every section: null');
	assert.deepEqual(checklistPatch(sections, ids, ['a'], 'a', false), { sections: [] }, 'none');
	assert.deepEqual(chosenOf(null, ids), ids);
	assert.deepEqual(chosenOf(['c', 'zz'], ids), ['c']);
	for (const patch of [choicePatch(size, 'l'), switchPatch(links, false), chipsPatch(tabsOff, names, null, 'Two', false), checklistPatch(sections, ids, null, 'a', false)]) {
		const [key] = Object.keys(patch);
		assert.deepEqual(withPatch(options(), patch, null, 'en-US')[key], patch[key], `${key}: the engine takes the patch as it is`);
	}
});

test('the count line: no number until a count of whole sheets, "about" unless exact and settled', () => {
	assert.deepEqual(countState(null), { known: false, exact: false, sheets: null, key: 'sheetCountAbout' });
	assert.equal(countState({ sheets: 0, exact: false, converged: false }).known, false, 'the measure\'s stub counts nothing');
	assert.equal(countState({ sheets: 4, exact: true, error: 'failed:settle' }).known, false);
	assert.deepEqual(countState({ sheets: 4, exact: true, converged: true }), { known: true, exact: true, sheets: 4, key: 'sheetCount' });
	assert.equal(countState({ sheets: 4, exact: true, converged: false }).key, 'sheetCountAbout', 'rounds that never agreed');
	assert.equal(countState({ sheets: 4, exact: false, converged: true }).key, 'sheetCountAbout', 'a browser that cannot count exactly');
});

test('the line under the count: the tone, the starting point or Custom, and the sections when not all', () => {
	const light = options();
	assert.equal(summaryOf({ t, options: light, held: ['screen'], chosen: 3, total: 3 }), 'summary(tone=toneLight,preset=presetScreen)');
	assert.equal(summaryOf({ t, options: light, held: [], chosen: 2, total: 3 }), 'summarySections(tone=toneLight,preset=presetCustom,chosen=2,total=3)');
	assert.equal(summaryOf({ t, options: light, held: ['ink'], chosen: 0, total: 0 }), 'summary(tone=toneLight,preset=presetInk)');
	assert.equal(summaryOf({ t, options: light, held: ['complete', 'compact'], chosen: 0, total: 0 }), 'summary(tone=toneLight,preset=presetComplete + presetCompact)', 'what prints and how it looks, both named');
	assert.equal(summaryOf({ t, options: light, held: ['nothing'], chosen: 0, total: 0 }), 'summary(tone=toneLight,preset=presetCustom)', 'a name that is no starting point is none');
});

test('words: a group\'s label key, a value\'s name and its short form, the original file\'s address', () => {
	assert.equal(groupWord('tone'), 'tone');
	assert.equal(groupWord(START), 'presets');
	assert.equal(groupWord('headFoot'), 'groupHeadFoot');
	const size = OPTIONS.find((entry) => entry.key === 'size');
	assert.deepEqual(valueWords(size, 's', t), { name: 'optSizeS', shown: 'optSizeSShort' });
	const ink = OPTIONS.find((entry) => entry.key === 'ink');
	assert.deepEqual(valueWords(ink, 'gray', t), { name: 'optInkGray', shown: 'optInkGray' });
	assert.equal(originalOf({ docs: [{ url: '/files/a.pdf' }] }), '/files/a.pdf');
	assert.equal(originalOf({ docs: [{ url: 'javascript:alert(1)' }, { url: 'https://files.test/b.pdf' }] }), 'https://files.test/b.pdf', 'only a web or site address');
	assert.equal(originalOf({ docs: [] }), null);
	assert.equal(originalOf(null), null);
	assert.deepEqual(BLOCKS, ['checklist']);
});
