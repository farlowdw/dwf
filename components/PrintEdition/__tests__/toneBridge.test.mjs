/**
 * toneBridge.test.mjs: the tone switch of ../ToneBridge.jsx (createToneSwitch), driven with a fake colour mode
 * that behaves as Docusaurus's does (it writes data-theme and data-theme-choice, and saves the choice unless
 * told { persist: false }), and THE GUARD: what the switch relies on in the installed @docusaurus/theme-common,
 * read from its source. When an upgrade changes any of it, the guard fails here, loudly, before a reader's
 * print can: the run-time guard in ToneBridge.jsx is only the second line.
 *   - nothing is mounted, or the tone is not light or dark: every call answers false and nothing changes;
 *   - setTone switches without saving, inside flushSync, commits once more, and remembers the reader's choice
 *     (as <html data-theme-choice> holds it) and the stored one; restoreTone puts them back, once;
 *   - a choice another tab saved during the print is followed afterwards, read as Docusaurus reads it;
 *   - while a tone is held, another tab's choice reaching this page is undone at once (follow);
 *   - a setter that saves after all trips the run-time guard: everything goes back and switching stops;
 *   - a page that goes away with a tone held puts the reader's choice back;
 *   - whenPrintable and onRestore, which the Mermaid follower uses.
 *
 * HOW TO CHANGE IT
 *   After a Docusaurus upgrade that fails THE GUARD: read the new contexts/colorMode.js. If setColorMode still
 *   has an option that skips saving, adapt ToneBridge.jsx and the patterns below together; if it has none,
 *   the tone cannot be switched without saving, and tone.js's fallback (the page printed as it is) is all
 *   that is left. Run with `npm run test:shared`, or on its own with
 *   `node --test shared/components/PrintEdition/__tests__/toneBridge.test.mjs` in a site.
 */

import { register } from 'node:module';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);

const { STORAGE_KEY, createToneSwitch, readChoice } = await import('../ToneBridge.jsx');

/** The installed theme-common's colour mode source and its index, found the way the site's webpack finds them. */
const THEME_COMMON_ENTRY = createRequire(import.meta.url).resolve('@docusaurus/theme-common');
const COLOR_MODE_SOURCE = fs.readFileSync(path.join(path.dirname(THEME_COMMON_ENTRY), 'contexts', 'colorMode.js'), 'utf8');
const INDEX_SOURCE = fs.readFileSync(THEME_COMMON_ENTRY, 'utf8');

/** What ToneBridge.jsx relies on: the pattern, what it means, and what a failure says changed. */
const GUARDED = [
	[/const \{ persist = true \} = options;/, 'setColorMode takes { persist } as its second argument', 'it no longer does'],
	[/if \(persist\) \{\s*persistColorModeChoice\(newColorModeChoice\);\s*\}/, 'setColorMode saves nothing when persist is false', 'it may save the print\'s tone'],
	[/ColorModeAttribute\.set\(newColorModeChoice\);\s*ColorModeChoiceAttribute\.set\(newColorModeChoice\);/, 'setColorMode writes data-theme and data-theme-choice at once', 'it no longer writes both at once'],
	[/const ColorModeStorageKey = 'theme';/, 'the stored choice is under the key \'theme\'', 'the key changed'],
	[/const ColorModeStorage = createStorageSlot\(ColorModeStorageKey\);/, 'the stored choice is kept in a storage slot', 'it is kept another way'],
	[/ColorModeStorage\.listen\(\(e\) => \{\s*setColorMode\(coerceToColorModeChoice\(e\.newValue\)\);/, 'another tab\'s choice is followed through coerceToColorModeChoice', 'it is followed another way'],
	[/const coerceToColorModeChoice = \(colorMode\) => colorMode === null \|\| colorMode === SystemAttribute\s*\? null\s*: coerceToColorMode\(colorMode\);/, 'a stored choice reads as null for none or \'system\'', 'it reads another way (readChoice in ToneBridge.jsx copies it)'],
];

for (const [pattern, what, changed] of GUARDED) {
	test(`THE GUARD: ${what}`, () => {
		assert.match(COLOR_MODE_SOURCE, pattern, `@docusaurus/theme-common changed: ${what} no more, ${changed} (${path.relative(process.cwd(), THEME_COMMON_ENTRY)}). The print edition's tone (ToneBridge.jsx) must be checked before this site is built: see this file's header.`);
	});
}

test('THE GUARD: createStorageSlot is still public, and the switch uses the same storage key', () => {
	assert.match(INDEX_SOURCE, /export \{ createStorageSlot,/, '@docusaurus/theme-common no longer exports createStorageSlot: ToneBridge.jsx reads the stored choice through it.');
	assert.equal(STORAGE_KEY, 'theme');
});

/** <html> with its attributes. */
function fakeHtml(attributes) {
	const held = new Map(Object.entries(attributes));
	return {
		getAttribute: (name) => (held.has(name) ? held.get(name) : null),
		setAttribute: (name, value) => held.set(name, String(value)),
	};
}

/** A storage slot as theme-common's createStorageSlot gives one. */
function fakeSlot(value = null) {
	const slot = {
		value,
		get: () => slot.value,
		set: (next) => {
			slot.value = next;
		},
		del: () => {
			slot.value = null;
		},
	};
	return slot;
}

/**
 * A page: <html>, a slot, a colour mode that behaves as Docusaurus's (defaultMode dark; `savesAlways` makes it
 * save whatever it is told, as an upgrade without the private option would), and a mounted ref.
 */
function fakePage({ choice = 'dark', stored = null, savesAlways = false } = {}) {
	const html = fakeHtml({ 'data-theme': choice ?? 'dark', 'data-theme-choice': choice ?? 'system' });
	const slot = fakeSlot(stored);
	const log = [];
	let modeChoice = readChoice(html.getAttribute('data-theme-choice'));
	const setColorMode = (next, options = {}) => {
		const { persist = true } = options;
		log.push(`set ${next} ${persist ? 'saved' : 'not saved'}`);
		html.setAttribute('data-theme', next ?? 'dark');
		html.setAttribute('data-theme-choice', next ?? 'system');
		modeChoice = next;
		if (persist || savesAlways) {
			if (next === null) slot.del();
			else slot.set(next);
		}
	};
	const ref = {
		get current() {
			return { colorModeChoice: modeChoice, setColorMode, bump: () => log.push('bump') };
		},
	};
	const tone = createToneSwitch({
		flush: (run) => {
			log.push('flush');
			run();
		},
		storage: () => slot,
		html: () => html,
	});
	return { html, slot, log, ref, tone, setColorMode };
}

const attributesOf = (html) => [html.getAttribute('data-theme'), html.getAttribute('data-theme-choice')];

test('a choice as Docusaurus reads one: null for none or system', () => {
	assert.equal(readChoice(null), null);
	assert.equal(readChoice('system'), null);
	assert.equal(readChoice('dark'), 'dark');
	assert.equal(readChoice('light'), 'light');
	assert.equal(readChoice('anything'), 'light');
});

test('nothing mounted, or a tone that is not light or dark: every call answers false and nothing changes', () => {
	const page = fakePage();
	assert.equal(page.tone.setTone('light'), false);
	assert.equal(page.tone.restoreTone(), false);
	assert.equal(page.tone.settleTone(), false);
	page.tone.mount(page.ref);
	assert.equal(page.tone.setTone('sepia'), false);
	assert.deepEqual(page.log, []);
});

test('setTone switches without saving, inside flushSync, commits once more; restoreTone puts the choice back once', () => {
	const page = fakePage({ choice: 'dark', stored: null });
	page.tone.mount(page.ref);
	assert.equal(page.tone.setTone('light'), true);
	assert.deepEqual(page.log, ['flush', 'set light not saved', 'flush', 'bump']);
	assert.deepEqual(attributesOf(page.html), ['light', 'light']);
	assert.equal(page.slot.value, null, 'nothing was saved');
	page.log.length = 0;
	assert.equal(page.tone.restoreTone(), true);
	assert.deepEqual(page.log, ['flush', 'set dark not saved', 'flush', 'bump']);
	assert.deepEqual(attributesOf(page.html), ['dark', 'dark'], 'data-theme-choice is the reader\'s again');
	assert.equal(page.slot.value, null);
	assert.equal(page.tone.restoreTone(), false, 'nothing is held any more');
});

test('the same tone as the reader\'s still switches (the recipe), and a reader on system gets system back', () => {
	const page = fakePage({ choice: null, stored: null });
	page.tone.mount(page.ref);
	assert.deepEqual(attributesOf(page.html), ['dark', 'system']);
	assert.equal(page.tone.setTone('dark'), true);
	assert.deepEqual(attributesOf(page.html), ['dark', 'dark']);
	page.tone.restoreTone();
	assert.deepEqual(attributesOf(page.html), ['dark', 'system']);
	assert.equal(page.slot.value, null);
});

test('only the first switch remembers: a second setTone during a hold keeps the reader\'s choice', () => {
	const page = fakePage({ choice: 'light', stored: 'light' });
	page.tone.mount(page.ref);
	page.tone.setTone('dark');
	page.tone.setTone('light');
	page.tone.setTone('dark');
	page.tone.restoreTone();
	assert.deepEqual(attributesOf(page.html), ['light', 'light']);
	assert.equal(page.slot.value, 'light');
});

test('a choice another tab saved during the print is followed afterwards, as Docusaurus reads it', () => {
	for (const [saved, expected] of [['light', ['light', 'light']], ['dark', ['dark', 'dark']], [null, ['dark', 'system']]]) {
		const page = fakePage({ choice: 'light', stored: 'light' });
		page.tone.mount(page.ref);
		page.tone.setTone('dark');
		page.slot.value = saved;
		page.tone.restoreTone();
		assert.deepEqual(attributesOf(page.html), expected, `another tab saved ${saved}`);
		assert.equal(page.slot.value, saved, 'and nothing here saves over it');
	}
});

test('while a tone is held, another tab\'s choice reaching this page is undone at once; after the restore it is not', () => {
	const page = fakePage({ choice: 'dark', stored: 'dark' });
	page.tone.mount(page.ref);
	page.tone.setTone('light');
	page.tone.follow(page.ref);
	assert.equal(page.log.filter((line) => line.startsWith('set')).length, 1, 'nothing to undo while the mode is the tone');
	page.setColorMode('dark');
	page.log.length = 0;
	page.tone.follow(page.ref);
	assert.deepEqual(page.log, ['set light not saved'], 'the held tone is put back, without flushSync (it runs in an effect)');
	assert.deepEqual(attributesOf(page.html), ['light', 'light']);
	page.tone.restoreTone();
	page.setColorMode('light');
	page.log.length = 0;
	page.tone.follow(page.ref);
	assert.deepEqual(page.log, [], 'with nothing held a change is the reader\'s');
});

test('a setter that saves after all trips the run-time guard: all goes back, setTone answers false from then on', () => {
	const page = fakePage({ choice: 'dark', stored: null, savesAlways: true });
	page.tone.mount(page.ref);
	assert.equal(page.tone.setTone('light'), false);
	assert.deepEqual(attributesOf(page.html), ['dark', 'dark']);
	assert.equal(page.slot.value, null, 'the stored choice is put back: none');
	assert.equal(page.tone.restoreTone(), false, 'nothing is held');
	page.log.length = 0;
	assert.equal(page.tone.setTone('light'), false);
	assert.deepEqual(page.log, [], 'the setter is not called again');
	const stored = fakePage({ choice: 'light', stored: 'light', savesAlways: true });
	stored.tone.mount(stored.ref);
	assert.equal(stored.tone.setTone('dark'), false);
	assert.equal(stored.slot.value, 'light');
	assert.deepEqual(attributesOf(stored.html), ['light', 'light']);
});

test('a page that goes away with a tone held puts the reader\'s choice back at once, without flushSync', () => {
	const page = fakePage({ choice: 'dark', stored: null });
	page.tone.mount(page.ref);
	page.tone.setTone('light');
	page.log.length = 0;
	page.tone.unmount(page.ref);
	assert.deepEqual(page.log, ['set dark not saved']);
	assert.deepEqual(attributesOf(page.html), ['dark', 'dark']);
	assert.equal(page.tone.restoreTone(), false);
});

test('settleTone commits once more; whenPrintable waits for a mounted ToneBridge; onRestore follows every restore', () => {
	const page = fakePage();
	const told = [];
	const cancel = page.tone.whenPrintable(() => told.push('dropped'));
	cancel();
	page.tone.whenPrintable(() => told.push('printable'));
	assert.deepEqual(told, []);
	page.tone.mount(page.ref);
	assert.deepEqual(told, ['printable']);
	page.tone.whenPrintable(() => told.push('at once'));
	assert.deepEqual(told, ['printable', 'at once']);
	const stop = page.tone.onRestore(() => told.push('restored'));
	page.tone.onRestore(() => {
		throw new Error('a follower that fails');
	});
	page.log.length = 0;
	assert.equal(page.tone.settleTone(), true);
	assert.deepEqual(page.log, ['flush', 'bump']);
	page.tone.setTone('light');
	page.tone.restoreTone();
	assert.deepEqual(told, ['printable', 'at once', 'restored']);
	stop();
	page.tone.setTone('light');
	page.tone.restoreTone();
	assert.deepEqual(told, ['printable', 'at once', 'restored']);
});
