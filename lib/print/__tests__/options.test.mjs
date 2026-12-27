/**
 * options.test.mjs: the one list of the print edition's options (../options.js) held to its own
 * rules: every entry complete, the agreed keys, values and defaults, normalize() that never
 * throws whatever it is given, the starting points, the choices that belong to one page, the
 * `heads` shorthand, and the root attributes made from the list. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new option needs no new case: the loops below hold it to the rules. A changed default or
 *   a changed starting point is a changed line in AGREED or in the starting points' cases, on
 *   purpose: these are choices the site owner made, and a test that moves with them by itself
 *   would not notice an accident.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, GROUPS, OPTIONS, PER_PAGE, PER_VISIT, PRESETS, PRESET_WORDS, RESET_KEEPS, changed, defaultsFor, normalize, optionOf, paperFor, presetOf, presetsOf, rootAttributes, storable, withPatch, withPreset, withoutPreset } from '../options.js';
import { KEYS } from '../words.js';

const TYPES = ['choice', 'number', 'list', 'map'];
const CONTROLS = ['tiles', 'segments', 'switch', 'chips', 'checklist', 'none'];

/** The options whose values and default were agreed one by one: key, values (in any order), default. */
const AGREED = [
	['details', ['open', 'asis'], 'asis'],
	['tabs', ['all', 'active'], 'active'],
	['face', ['classic', 'site'], 'classic'],
	['density', ['regular', 'compact'], 'regular'],
	['wide', ['fit', 'landscape'], 'fit'],
	['date', ['on', 'off'], 'on'],
	['pageNumbers', ['bottom-right', 'bottom-center', 'top-right', 'off'], 'bottom-right'],
	['footUrl', ['on', 'off'], 'on'],
	['headTitle', ['on', 'off'], 'on'],
	['pin', ['on', 'off'], 'on'],
	['qrLogo', ['on', 'off'], 'on'],
];

/** Things nobody should hand to normalize(), and which it must take all the same. */
function hostileInputs() {
	const throwing = {};
	Object.defineProperty(throwing, 'size', { enumerable: true, get() { throw new Error('a getter that throws'); } });
	const refusing = new Proxy({}, {
		get() { throw new Error('get refused'); },
		has() { throw new Error('has refused'); },
		ownKeys() { throw new Error('ownKeys refused'); },
		getOwnPropertyDescriptor() { throw new Error('descriptor refused'); },
	});
	const circular = { size: 'l' };
	circular.self = circular;
	return [
		undefined, null, 0, 42, NaN, '', 'text', true, Symbol('x'), 10n, [], [1, 2], () => {}, new Map(), new Date(0),
		Object.create(null), Object.freeze({ size: 'l' }), throwing, refusing, circular,
		{ size: null, tone: undefined, paper: 7, keep: 'many', sections: 'a', pages: [], turned: {}, tabsOff: 3 },
		{ size: { toString() { throw new Error('no text'); } }, keep: { valueOf() { throw new Error('no number'); } } },
		{ heads: { toString() { throw new Error('no text'); } } },
		{ keep: Infinity }, { keep: -Infinity }, { keep: NaN }, { keep: 1e99 }, { keep: -3 }, { keep: '' }, { keep: ' ' },
		{ sections: [1, null, {}, '', 'a', 'a'] }, { pages: { a: 0, b: -1, c: 1.5, d: '2', e: 3 } },
		{ constructor: 'x', toString: 'y', hasOwnProperty: 'z' },
	];
}

/** Fails unless `options` is a complete, valid, frozen set. */
function assertComplete(options, label) {
	assert.equal(Object.isFrozen(options), true, `${label}: frozen`);
	assert.deepEqual(Object.keys(options).sort(), OPTIONS.map((entry) => entry.key).sort(), `${label}: exactly the keys of OPTIONS`);
	for (const entry of OPTIONS) {
		const value = options[entry.key];
		if (entry.type === 'choice') assert.ok(entry.values.includes(value), `${label}: ${entry.key} is ${String(value)}`);
		else if (entry.type === 'number') assert.ok(Number.isInteger(value) && value >= 0 && value <= 200, `${label}: ${entry.key} is ${String(value)}`);
		else if (entry.type === 'list') assert.ok(value === null || (Array.isArray(value) && value.every((item) => typeof item === 'string' && item !== '')), `${label}: ${entry.key}`);
		else assert.ok(value === null || Object.values(value).every((sheet) => Number.isInteger(sheet) && sheet > 0), `${label}: ${entry.key}`);
	}
}

test('every option is complete: a key, a kind, values that hold its default, a group, a control', () => {
	const keys = OPTIONS.map((entry) => entry.key);
	assert.equal(new Set(keys).size, keys.length, 'no key twice');
	for (const entry of OPTIONS) {
		assert.match(entry.key, /^[a-z][A-Za-z]*$/, entry.key);
		assert.ok(TYPES.includes(entry.type), `${entry.key}: type`);
		assert.ok(GROUPS.includes(entry.group) && entry.group !== 'start', `${entry.key}: group`);
		assert.ok(CONTROLS.includes(entry.control), `${entry.key}: control`);
		assert.equal(typeof entry.css, 'boolean', `${entry.key}: css`);
		assert.equal(typeof entry.perPage, 'boolean', `${entry.key}: perPage`);
		assert.equal(typeof entry.when, 'function', `${entry.key}: when`);
		assert.equal(Object.isFrozen(entry), true, `${entry.key}: frozen`);
		if (entry.type === 'choice') {
			assert.ok(Array.isArray(entry.values) && entry.values.length >= 2, `${entry.key}: values`);
			assert.ok(entry.values.every((value) => typeof value === 'string'), `${entry.key}: values are text`);
			assert.ok(entry.values.includes(entry.default), `${entry.key}: the default is one of the values`);
		} else if (entry.type === 'number') {
			assert.ok(Number.isInteger(entry.default), `${entry.key}: default`);
		} else {
			assert.equal(entry.default, null, `${entry.key}: a list or a map starts empty`);
		}
		if (entry.control === 'switch') assert.equal(entry.values.length, 2, `${entry.key}: a switch has two values`);
		if (entry.control !== 'none') assert.equal(typeof entry.labelKey, 'string', `${entry.key}: a row has a label`);
		if (entry.control === 'tiles' || entry.control === 'segments') {
			assert.deepEqual(Object.keys(entry.valueKeys).sort(), [...entry.values].sort(), `${entry.key}: a name for every value`);
		}
		for (const names of [entry.hintKeys, entry.shortKeys]) {
			if (names) assert.ok(Object.keys(names).every((value) => entry.values.includes(value)), `${entry.key}: hints and short names belong to values`);
		}
	}
});

test('every word key an option or a starting point names is a key of the word list', () => {
	const named = [];
	for (const entry of OPTIONS) {
		named.push(entry.labelKey, entry.noteKey);
		for (const names of [entry.valueKeys, entry.hintKeys, entry.shortKeys]) named.push(...Object.values(names || {}));
	}
	for (const words of Object.values(PRESET_WORDS)) named.push(words.labelKey, words.hintKey);
	const unknown = named.filter((key) => key !== null && !Object.prototype.hasOwnProperty.call(KEYS, key));
	assert.deepEqual(unknown, []);
});

test('the agreed options keep their values and their defaults', () => {
	for (const [key, values, fallback] of AGREED) {
		const entry = optionOf(key);
		assert.ok(entry, key);
		assert.deepEqual([...entry.values].sort(), [...values].sort(), `${key}: values`);
		assert.equal(entry.default, fallback, `${key}: default`);
	}
	assert.equal(optionOf('turned').type, 'list');
	assert.equal(optionOf('turned').default, null);
	assert.equal(optionOf('nothing'), undefined);
	assert.deepEqual(GROUPS, ['tone', 'start', 'content', 'paperForms', 'code', 'page', 'headFoot', 'more']);
});

test('the choices that belong to one page are sections, tabsOff, pages and turned', () => {
	assert.deepEqual([...PER_PAGE].sort(), ['pages', 'sections', 'tabsOff', 'turned']);
	assert.equal(Object.isFrozen(PER_PAGE), true);
});

test('the paper is guessed from the reader\'s language: Letter in the regions that use it, A4 elsewhere', () => {
	for (const language of ['en-US', 'en_US', 'es-MX', 'fr-CA', 'en-us', 'es-419-CO']) assert.equal(paperFor(language), 'letter', language);
	for (const language of ['en-GB', 'de', 'de-DE', 'fr', 'en', '', null, undefined, 'en-AU', 'pt-BR', 'usa']) assert.equal(paperFor(language), 'a4', String(language));
	assert.equal(normalize({}, null, 'en-US').paper, 'letter');
	assert.equal(normalize({}, null, 'en-GB').paper, 'a4');
	assert.equal(normalize({ paper: 'a4' }, null, 'en-US').paper, 'a4', 'the reader\'s own choice wins');
	assert.equal(normalize({}, { paper: 'letter' }, 'de').paper, 'letter', 'the site\'s default wins over the guess');
});

test('the defaults are the page as it stands on screen', () => {
	assertComplete(DEFAULTS, 'DEFAULTS');
	assert.equal(presetOf(DEFAULTS), 'screen');
	assert.equal(DEFAULTS.details, 'asis');
	assert.equal(DEFAULTS.tabs, 'active');
	assert.equal(DEFAULTS.anim, 'still');
	assert.equal(DEFAULTS.docs, 'card', 'an embedded document is not printed unless asked for: its card leads to it');
	assert.equal(DEFAULTS.links, 'notes', 'paper has no links: their addresses are listed');
	for (const key of ['toc', 'refs', 'qr']) assert.equal(DEFAULTS[key], 'on', `${key}: the edition's own furniture stays on`);
	assert.deepEqual(normalize(undefined, null, 'en-GB'), defaultsFor(null, 'en-GB'));
	assert.deepEqual(normalize({}, null, 'en-GB'), defaultsFor(null, 'en-GB'));
});

test('normalize never throws and always gives a complete, valid, frozen set', () => {
	const inputs = hostileInputs();
	for (const [at, input] of inputs.entries()) {
		let options;
		assert.doesNotThrow(() => { options = normalize(input, null, 'en-GB'); }, `input ${at}`);
		assertComplete(options, `input ${at}`);
	}
	for (const [at, site] of inputs.entries()) {
		let options;
		assert.doesNotThrow(() => { options = normalize({ size: 'l' }, site, 'en-GB'); }, `site defaults ${at}`);
		assertComplete(options, `site defaults ${at}`);
		assert.equal(options.size, 'l');
	}
	for (const [at, language] of inputs.entries()) {
		let options;
		assert.doesNotThrow(() => { options = normalize({ size: 'l' }, null, language); }, `language ${at}`);
		assertComplete(options, `language ${at}`);
	}
	assert.doesNotThrow(() => normalize());
});

test('unknown keys are dropped and a bad value leaves the default', () => {
	const options = normalize({ nope: 1, zoom: 'x', size: 'xl', tone: 'dark', density: 7, ink: 'gray', Size: 'l' }, null, 'en-GB');
	assert.equal('nope' in options, false);
	assert.equal('zoom' in options, false);
	assert.equal('Size' in options, false);
	assert.equal(options.size, 'm');
	assert.equal(options.density, 'regular');
	assert.equal(options.tone, 'dark');
	assert.equal(options.ink, 'gray');
});

test('a choice is also taken as a number, a number as digits, and a number is kept within bounds', () => {
	assert.equal(normalize({ tocDepth: 1 }).tocDepth, '1');
	assert.equal(normalize({ tocDepth: '2' }).tocDepth, '2');
	assert.equal(normalize({ tocDepth: 3 }).tocDepth, 'auto');
	assert.equal(normalize({ keep: '12' }).keep, 12);
	assert.equal(normalize({ keep: 12.6 }).keep, 13);
	assert.equal(normalize({ keep: -4 }).keep, 0);
	assert.equal(normalize({ keep: 100000 }).keep, 200);
	assert.equal(normalize({ keep: 'eight' }).keep, 11);
});

test('lists and maps keep only what they can hold; null empties them', () => {
	assert.deepEqual(normalize({ sections: ['a', 'b', 'a', '', 4, null] }).sections, ['a', 'b']);
	assert.equal(Object.isFrozen(normalize({ sections: ['a'] }).sections), true);
	assert.equal(normalize({ sections: 'a' }).sections, null);
	assert.deepEqual(normalize({ sections: [] }).sections, []);
	assert.deepEqual(normalize({ pages: { intro: 2, end: 9, bad: 0, worse: 'x', half: 1.5 } }).pages, { intro: 2, end: 9 });
	assert.equal(normalize({ pages: [] }).pages, null);
	assert.equal(normalize({ turned: null }).turned, null);
	assert.deepEqual(normalize({ turned: ['#fig/table[1]'] }).turned, ['#fig/table[1]']);
});

test('`heads` is read as a shorthand for the three head and foot options', () => {
	const off = normalize({ heads: 'off' });
	assert.deepEqual([off.pageNumbers, off.footUrl, off.headTitle], ['off', 'off', 'off']);
	assert.equal('heads' in off, false);
	const on = normalize({ heads: 'on' }, { pageNumbers: 'top-right' });
	assert.deepEqual([on.pageNumbers, on.footUrl, on.headTitle], ['top-right', 'on', 'on'], 'on means the defaults in effect');
	const mixed = normalize({ heads: 'off', pageNumbers: 'bottom-center' });
	assert.deepEqual([mixed.pageNumbers, mixed.footUrl, mixed.headTitle], ['bottom-center', 'off', 'off'], 'an option named beside it wins');
	const unknown = normalize({ heads: 'maybe' });
	assert.deepEqual([unknown.pageNumbers, unknown.footUrl, unknown.headTitle], ['bottom-right', 'on', 'on']);
});

test('a site\'s defaults count where they are valid, and never for a choice that belongs to one page', () => {
	const site = { size: 'l', tone: 'neon', nope: 1, sections: ['a'], turned: ['#x'], keep: 20 };
	const options = normalize({}, site, 'en-GB');
	assert.equal(options.size, 'l');
	assert.equal(options.keep, 20);
	assert.equal(options.tone, 'light');
	assert.equal(options.sections, null);
	assert.equal(options.turned, null);
	assert.equal(normalize({ size: 's' }, site).size, 's', 'the reader\'s choice wins over the site\'s');
	assert.equal(defaultsFor(site, 'en-GB').size, 'l');
	assert.equal(Object.isFrozen(defaultsFor(site)), true);
});

test('there are five starting points, each a patch of valid values', () => {
	assert.deepEqual(Object.keys(PRESETS), ['screen', 'complete', 'compact', 'ink', 'large']);
	assert.deepEqual(Object.keys(PRESET_WORDS), Object.keys(PRESETS));
	for (const [id, patch] of Object.entries(PRESETS)) {
		for (const [key, value] of Object.entries(patch)) {
			const entry = optionOf(key);
			assert.ok(entry && entry.values.includes(value), `${id}: ${key} = ${value}`);
			assert.equal(entry.perPage, false, `${id}: ${key} is not a page's own choice`);
		}
	}
	assert.deepEqual(PRESETS.screen, { details: 'asis', tabs: 'active', anim: 'still', docs: 'card' });
	assert.deepEqual(PRESETS.complete, { details: 'open', tabs: 'all', anim: 'frames' }, 'an embedded document stays a card: its pages are for the reader who asks for them');
	assert.deepEqual(PRESETS.compact, { density: 'compact', size: 's' });
	assert.deepEqual(PRESETS.large, { density: 'regular', size: 'l' }, 'large and compact each say the size and the density: one takes the place of the other');
	assert.equal(PRESETS.ink.ink, 'gray');
	assert.equal('toc' in PRESETS.screen, false, 'as on screen leaves the contents list on');
});

test('a starting point sets what it names and nothing else: what prints and how it looks are chosen apart', () => {
	const mine = normalize({ tone: 'dark', paper: 'letter', sections: ['a'], turned: ['#t'], size: 'l', links: 'off', docs: 'pages', ink: 'gray', date: 'off' }, null, 'en-GB');
	const complete = withPreset('complete', mine, null, 'en-GB');
	assertComplete(complete, 'complete');
	assert.deepEqual([complete.details, complete.tabs, complete.anim, complete.docs], ['open', 'all', 'frames', 'pages'], 'a document the reader asked the pages of keeps them');
	// (every choice it does not name is as it was: the look a reader set once is not taken back by asking for the whole page)
	for (const key of Object.keys(mine).filter((one) => !(one in PRESETS.complete))) assert.deepEqual(complete[key], mine[key], key);
	assert.deepEqual([complete.size, complete.links, complete.ink, complete.date, complete.tone, complete.paper], ['l', 'off', 'gray', 'off', 'dark', 'letter']);
	// (and back: "as on screen" names the four choices of what prints, and those only)
	const screen = withPreset('screen', complete, null, 'en-GB');
	assert.deepEqual([screen.details, screen.tabs, screen.anim, screen.docs], ['asis', 'active', 'still', 'card']);
	for (const key of Object.keys(mine).filter((one) => !(one in PRESETS.screen))) assert.deepEqual(screen[key], mine[key], key);
	// (a look leaves what prints alone, and one look takes the place of another where both say the same choice)
	const compact = withPreset('compact', complete, null, 'en-GB');
	assert.deepEqual([compact.density, compact.size, compact.details, compact.tabs, compact.links], ['compact', 's', 'open', 'all', 'off']);
	const large = withPreset('large', compact, null, 'en-GB');
	assert.deepEqual([large.density, large.size, large.details, large.tabs], ['regular', 'l', 'open', 'all']);
	const ink = withPreset('ink', compact, null, 'en-GB');
	assert.deepEqual([ink.tone, ink.ink, ink.video, ink.anim, ink.docs, ink.density, ink.details], ['light', 'gray', 'card', 'still', 'card', 'compact', 'open'], 'the ink saver names its own tone, and what costs ink');
	assert.deepEqual(withPreset('nothing', mine, null, 'en-GB'), mine, 'an unknown starting point changes nothing');
	assert.deepEqual(withPreset('toString', mine, null, 'en-GB'), mine);
	// (taken from the defaults a starting point is its choices over them, as the proof and the ready-made PDFs use it)
	for (const id of Object.keys(PRESETS)) assert.deepEqual(withPreset(id, DEFAULTS), normalize({ ...DEFAULTS, ...PRESETS[id] }), id);
});

test('a starting point taken back: what it names is the default again, every other choice stays, and so do the tone and the paper', () => {
	const mine = normalize({ tone: 'dark', paper: 'letter', sections: ['a'], links: 'off', date: 'off' }, null, 'en-GB');
	const both = withPreset('compact', withPreset('complete', mine, null, 'en-GB'), null, 'en-GB');
	const look = withoutPreset('complete', both, null, 'en-GB');
	assertComplete(look, 'complete taken back');
	assert.deepEqual([look.details, look.tabs, look.anim], ['asis', 'active', 'still'], 'the page as on screen');
	for (const key of Object.keys(both).filter((one) => !(one in PRESETS.complete))) assert.deepEqual(look[key], both[key], key);
	assert.deepEqual(presetsOf(look, null, 'en-GB'), ['screen', 'compact']);
	const plain = withoutPreset('compact', both, null, 'en-GB');
	assert.deepEqual([plain.density, plain.size, plain.details, plain.tabs, plain.links, plain.date], ['regular', 'm', 'open', 'all', 'off', 'off']);
	assert.deepEqual(presetsOf(plain, null, 'en-GB'), ['complete']);
	// (the ink saver names the light tone: taken back, the tone stays, as it does for Reset)
	const ink = withPreset('ink', mine, null, 'en-GB');
	assert.equal(ink.tone, 'light');
	const off = withoutPreset('ink', ink, null, 'en-GB');
	assert.deepEqual([off.tone, off.ink, off.video, off.paper], ['light', DEFAULTS.ink, DEFAULTS.video, 'letter']);
	assert.equal(presetsOf(off, null, 'en-GB').includes('ink'), false);
	const dark = { tone: 'dark' };
	assert.equal(withoutPreset('ink', withPreset('ink', normalize({}, dark), dark), dark).tone, 'light', 'also where the site\'s own default is the dark one');
	// (taken and taken back from the defaults is the defaults, for every one; a site's own default is what it goes back to)
	for (const id of Object.keys(PRESETS)) assert.deepEqual(withoutPreset(id, withPreset(id, DEFAULTS)), DEFAULTS, id);
	assert.equal(withoutPreset('compact', withPreset('compact', normalize({}, { size: 'l' })), { size: 'l' }).size, 'l');
	assert.deepEqual(withoutPreset('nothing', mine, null, 'en-GB'), mine, 'an unknown starting point changes nothing');
	assert.deepEqual(withoutPreset('toString', mine, null, 'en-GB'), mine);
});

test('presetsOf names every starting point that holds: all it names is so; presetOf is their one name for a report', () => {
	assert.deepEqual(presetsOf(DEFAULTS), ['screen'], 'the defaults are the page as on screen, in no look by name');
	assert.deepEqual(presetsOf(withPreset('complete', DEFAULTS)), ['complete']);
	assert.deepEqual(presetsOf(withPreset('compact', DEFAULTS)), ['screen', 'compact']);
	assert.deepEqual(presetsOf(withPreset('ink', DEFAULTS)), ['screen', 'ink']);
	assert.deepEqual(presetsOf(withPreset('large', DEFAULTS)), ['screen', 'large']);
	assert.deepEqual(presetsOf(withPreset('compact', withPreset('complete', DEFAULTS))), ['complete', 'compact'], 'what prints and how it looks, both');
	assert.deepEqual(presetsOf(withPreset('ink', withPreset('compact', DEFAULTS))), ['screen', 'compact', 'ink'], 'two looks that say nothing of each other');
	assert.deepEqual(presetsOf(withPreset('large', withPreset('compact', DEFAULTS))), ['screen', 'large'], 'one that takes the place of the other');
	assert.deepEqual(presetsOf(withPreset('ink', withPreset('complete', DEFAULTS))), ['ink'], 'the ink saver stills the animations: not the whole page any more, nor the page as on screen');
	// (a choice no starting point names does not count: the tone and the paper, a page's own, the lists at the end)
	assert.deepEqual(presetsOf(normalize({ tone: 'dark', paper: 'letter' })), ['screen']);
	assert.deepEqual(presetsOf(normalize({ sections: ['a'], turned: ['#t'], tabsOff: ['x'] })), ['screen']);
	assert.deepEqual(presetsOf(normalize({ links: 'off', date: 'off', face: 'site' })), ['screen']);
	assert.deepEqual(presetsOf(withPatch(withPreset('complete', DEFAULTS), { size: 'l' })), ['complete', 'large']);
	// (none holds once a choice of each is changed: "Custom")
	assert.deepEqual(presetsOf(normalize({ details: 'open' })), []);
	assert.deepEqual(presetsOf(normalize({ tabs: 'all', size: 's' })), []);
	const site = { details: 'open' };
	assert.deepEqual(presetsOf(normalize({}, site), site), [], 'a site with defaults of its own starts from none of the five');
	assert.equal(withPreset('screen', normalize({}, site), site).details, 'asis', 'and "as on screen" still means the page as it stands');
	// (the one name)
	assert.equal(presetOf(DEFAULTS), 'screen');
	assert.equal(presetOf(withPreset('complete', DEFAULTS)), 'complete');
	assert.equal(presetOf(withPreset('compact', withPreset('complete', DEFAULTS))), 'complete+compact');
	assert.equal(presetOf(normalize({ details: 'open' })), null);
});

test('changed says whether Reset would take anything back: any choice but the tone and the paper, a page\'s own apart', () => {
	assert.equal(changed(DEFAULTS), false);
	assert.equal(changed(normalize({ tone: 'dark', paper: 'letter' }, null, 'en-GB'), null, 'en-GB'), false);
	assert.equal(changed(normalize({ sections: ['a'], turned: ['#t'] })), false, 'a page\'s own choices are asked of the page');
	for (const patch of [{ links: 'off' }, { details: 'open' }, { size: 's' }, { face: 'site' }, { date: 'off' }, { docs: 'pages' }]) assert.equal(changed(withPatch(DEFAULTS, patch)), true, JSON.stringify(patch));
	for (const id of Object.keys(PRESETS).filter((one) => one !== 'screen')) assert.equal(changed(withPreset(id, DEFAULTS)), true, id);
	assert.equal(changed(normalize({}, { size: 'l' }), { size: 'l' }), false, 'a site\'s own default is what Reset gives there');
	assert.deepEqual(RESET_KEEPS, ['tone', 'paper']);
});

test('the root attributes are every option that is not per page and holds one value', () => {
	const options = normalize({ pageNumbers: 'top-right', sections: ['a'], keep: 12 }, null, 'en-GB');
	const pairs = rootAttributes(options);
	const expected = OPTIONS.filter((entry) => !entry.perPage);
	assert.equal(pairs.length, expected.length);
	assert.equal(pairs.length, 28);
	const names = pairs.map(([name]) => name);
	assert.equal(new Set(names).size, names.length);
	for (const [name, value] of pairs) {
		assert.match(name, /^data-pe-[a-z]+$/, name);
		assert.equal(typeof value, 'string', name);
	}
	const byName = Object.fromEntries(pairs);
	assert.equal(byName['data-pe-pagenumbers'], 'top-right');
	assert.equal(byName['data-pe-keep'], '12');
	assert.equal(byName['data-pe-tocdepth'], 'auto');
	for (const key of PER_PAGE) assert.equal(`data-pe-${key.toLowerCase()}` in byName, false, key);
	for (const name of ['data-pe', 'data-pe-kind', 'data-pe-view', 'data-pe-studio', 'data-pe-ui']) assert.equal(name in byName, false, `${name} belongs to the frame, not to an option`);
});

test('storable keeps the valid choices and never one that belongs to a page', () => {
	const kept = storable({ size: 'l', tone: 'neon', nope: 1, sections: ['a'], tabsOff: ['b'], pages: { a: 1 }, turned: ['#t'], keep: '9' });
	assert.deepEqual(kept, { size: 'l', keep: 9 });
	assert.deepEqual(storable(normalize({ sections: ['a'] })).sections, undefined);
	assert.equal(Object.keys(storable(DEFAULTS)).length, 24);
	for (const junk of [null, undefined, 'text', 4, []]) assert.deepEqual(storable(junk), {});
});

test('what of the page is printed is chosen anew at every opening: the session never keeps it', () => {
	assert.deepEqual([...PER_VISIT].sort(), ['anim', 'details', 'docs', 'tabs']);
	assert.deepEqual([...PER_VISIT].sort(), Object.keys(PRESETS.screen).sort(), 'exactly what "as on screen" names');
	const complete = withPreset('complete', withPatch(DEFAULTS, { size: 'l', ink: 'gray', docs: 'pages' }));
	assert.deepEqual(storable(complete), storable(withPatch(DEFAULTS, { size: 'l', ink: 'gray' })), 'the look stays and is kept; nothing of "complete" is stored');
	const chosen = withPatch(DEFAULTS, { details: 'open', tabs: 'all', anim: 'frames', docs: 'pages', size: 'l', links: 'off' });
	const kept = storable(chosen);
	for (const key of PER_VISIT) assert.equal(key in kept, false, key);
	assert.deepEqual([kept.size, kept.links], ['l', 'off'], 'how the print looks is kept');
	assert.equal(presetOf(normalize(kept)), 'screen+large', 'the next opening: the page as on screen, in the look that was kept');
	const next = normalize(storable({ details: 'open', tabs: 'all', anim: 'frames', docs: 'pages' }));
	assert.deepEqual([next.details, next.tabs, next.anim, next.docs], ['asis', 'active', 'still', 'card'], 'an entry an older build stored opens nothing');
	for (const entry of OPTIONS.filter((each) => each.visit)) {
		assert.equal(entry.values[0], PRESETS.screen[entry.key], `${entry.key}: the value that is as on screen is listed first`);
		assert.equal(entry.default, entry.values[0], `${entry.key}: and it is the default`);
		assert.equal(entry.perPage, false, `${entry.key}: it is mirrored and a starting point sets it`);
	}
});

test('withPatch lays a reader\'s change over the options in use; a bad value changes nothing', () => {
	const start = normalize({ size: 'l', sections: ['a'] }, null, 'en-GB');
	const next = withPatch(start, { density: 'compact', size: 'huge', nope: 1, turned: ['#t'] }, null, 'en-GB');
	assertComplete(next, 'patched');
	assert.equal(next.density, 'compact');
	assert.equal(next.size, 'l');
	assert.deepEqual(next.sections, ['a']);
	assert.deepEqual(next.turned, ['#t']);
	assert.equal(withPatch(next, { sections: null }, null, 'en-GB').sections, null);
	assert.equal(withPatch(next, { heads: 'off' }, null, 'en-GB').footUrl, 'off');
	for (const junk of hostileInputs()) {
		let same;
		assert.doesNotThrow(() => { same = withPatch(start, junk, null, 'en-GB'); });
		assertComplete(same, 'a hostile patch');
		assert.equal(same.sections.length, 1);
	}
});

test('a row\'s `when` answers for any page, described or not', () => {
	const none = { has: { details: 0, tabs: 0, tabLabels: [], code: 0, animations: 0, documents: 0, editors: 0, videos: 0, grids: 0, cited: 0, links: 0, sections: 0, subsections: 0 } };
	for (const entry of OPTIONS) {
		for (const facts of [undefined, null, {}, { has: null }, none]) {
			assert.equal(typeof entry.when(facts, DEFAULTS), 'boolean', `${entry.key}`);
		}
	}
	const shownOnBarePage = OPTIONS.filter((entry) => entry.control !== 'none' && entry.when(none, DEFAULTS)).map((entry) => entry.key);
	assert.deepEqual(shownOnBarePage, ['tone', 'qr', 'paper', 'size', 'face', 'density', 'ink', 'date', 'pageNumbers', 'footUrl', 'headTitle', 'holes']);
	assert.equal(optionOf('wide').when({ landscape: { namedPages: true, wide: 2 } }, DEFAULTS), true, 'landscape sheets: where a piece is too wide');
	assert.equal(optionOf('wide').when({ landscape: { namedPages: false, wide: 2 } }, DEFAULTS), false, 'never where the browser has no named pages');
	assert.equal(optionOf('wide').when({ landscape: { namedPages: true, wide: 0 } }, DEFAULTS), false);
	assert.equal(optionOf('details').when({ has: { details: 2 } }, DEFAULTS), true);
	assert.equal(optionOf('code').when({ has: { code: 0, editors: 1 } }, DEFAULTS), true);
	const labels = (n) => ({ has: { tabs: 1, tabLabels: Array.from({ length: n }, (_, i) => ({ label: `t${i}`, count: 1 })) } });
	const allTabs = normalize({ tabs: 'all' });
	assert.equal(optionOf('tabsOff').when(labels(3), allTabs), true);
	assert.equal(optionOf('tabsOff').when(labels(3), DEFAULTS), false, 'only when every tab prints');
	assert.equal(optionOf('tabsOff').when(labels(1), allTabs), false);
	assert.equal(optionOf('tabsOff').when(labels(13), allTabs), false);
	assert.equal(optionOf('tocDepth').when({ has: { sections: 2, subsections: 1 } }, DEFAULTS), true);
	assert.equal(optionOf('tocDepth').when({ has: { sections: 2, subsections: 1 } }, normalize({ toc: 'off' })), false);
});
