/**
 * words.test.mjs: the word keys of the print feature (../words.js): every key says where its
 * text shows and which slots it has, the site this folder is mounted in keeps exactly these
 * keys in its words file, slots are filled, a count picks its form, and a key without a text
 * is seen and reported, never silently empty. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new key needs no new case. The site's file is read from where the site keeps it
 *   (SITE_WORDS, from the site's root); in the hub, or in a site without the print feature,
 *   that one case is skipped. A new plural rule or a new way to mark a missing text is a case
 *   beside the ones below.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { KEYS, checkWords, makeT } from '../words.js';
import { hostSite } from '../../../__tests__/sharedTree.mjs';

/** Where a site keeps its words for the print feature, from its root. */
const SITE_WORDS = ['src', 'print', 'words.js'];

/** The site's words file, or null in the hub and in a site that has none. */
function siteWordsFile() {
	const site = hostSite();
	if (site === null) return null;
	const file = path.join(site, ...SITE_WORDS);
	return fs.existsSync(file) ? file : null;
}

const SLOT_NAME = /^[A-Za-z][A-Za-z0-9]*$/;

test('every key says where its text shows, which slots it has, whether it counts, and where it is read', () => {
	const keys = Object.keys(KEYS);
	assert.ok(keys.length > 100);
	assert.equal(Object.isFrozen(KEYS), true);
	for (const key of keys) {
		const entry = KEYS[key];
		assert.match(key, /^[a-z][A-Za-z0-9]*$/, key);
		assert.deepEqual(Object.keys(entry).sort(), ['onPaper', 'params', 'plural', 'purpose', 'required'], key);
		assert.ok(typeof entry.purpose === 'string' && /\w{2,}.*\.$/.test(entry.purpose), `${key}: purpose, a sentence`);
		assert.ok(Array.isArray(entry.params) && entry.params.every((slot) => SLOT_NAME.test(slot)), `${key}: params`);
		assert.equal(new Set(entry.params).size, entry.params.length, `${key}: no slot twice`);
		assert.ok(entry.plural === false || entry.params.includes(entry.plural), `${key}: the slot that counts is one of its slots`);
		assert.equal(typeof entry.onPaper, 'boolean', `${key}: onPaper`);
		assert.equal(typeof entry.required, 'boolean', `${key}: required`);
		assert.equal(Object.isFrozen(entry), true, key);
	}
	assert.ok(keys.some((key) => KEYS[key].plural), 'some key counts');
	assert.ok(keys.some((key) => KEYS[key].onPaper) && keys.some((key) => !KEYS[key].onPaper));
	assert.ok(keys.some((key) => !KEYS[key].required));
});

test('the site\'s words file holds every key, no other, each in the shape and with the slots its key allows', { skip: siteWordsFile() === null && 'no site with a words file here' }, () => {
	const words = createRequire(import.meta.url)(siteWordsFile());
	assert.deepEqual(checkWords(words), { missing: [], unknown: [], misshapen: [], strangeSlots: [] });
	assert.deepEqual(Object.keys(words).filter((key) => !(key in KEYS)), [], 'keys the engine does not know');
	assert.deepEqual(Object.keys(KEYS).filter((key) => !(key in words)), [], 'keys the site has no text for, required or not');
	const t = makeT(words, { lang: 'en', onMissing: (key) => assert.fail(`${key} is missing`) });
	for (const key of Object.keys(KEYS)) {
		const params = Object.fromEntries(KEYS[key].params.map((slot) => [slot, 3]));
		const text = t(key, params);
		assert.ok(text.length > 0, key);
		assert.doesNotMatch(text, /\{[A-Za-z]/, `${key}: every slot the text uses was filled`);
	}
});

test('slots are filled by name; one nobody gave a value for stays as it is written', () => {
	const t = makeT({ line: '{shown} of {total} shown at {url}', plain: 'No slots.', twice: '{n} and {n}' });
	assert.equal(t('line', { shown: 2, total: 5, url: 'site.test/x' }), '2 of 5 shown at site.test/x');
	assert.equal(t('line', { shown: 2 }), '2 of {total} shown at {url}');
	assert.equal(t('line'), '{shown} of {total} shown at {url}');
	assert.equal(t('plain', { extra: 1 }), 'No slots.');
	assert.equal(t('twice', { n: 0 }), '0 and 0');
	assert.equal(t('line', { shown: '{total}', total: 9 }), '{total} of 9 shown at {url}', 'a value is never read as a slot');
});

test('a count picks its form: one, other, and whatever else the language has', () => {
	const words = { sheetCount: { one: '{n} sheet', other: '{n} sheets' }, cardDocumentMore: { one: 'Page {from}', other: 'Pages {from} to {to}' } };
	const t = makeT(words, { lang: 'en' });
	assert.equal(t('sheetCount', { n: 1 }), '1 sheet');
	assert.equal(t('sheetCount', { n: 0 }), '0 sheets');
	assert.equal(t('sheetCount', { n: 2 }), '2 sheets');
	assert.equal(t('sheetCount', { n: 1.5 }), '1.5 sheets');
	assert.equal(t('sheetCount'), '{n} sheets', 'no count: the form for the rest');
	assert.equal(t('sheetCount', { n: 'one' }), 'one sheets', 'a count that is no number takes the form for the rest');
	assert.equal(t('cardDocumentMore', { from: 4, to: 4, left: 1 }), 'Page 4', 'the slot that counts is the key\'s own, here `left`');
	assert.equal(t('cardDocumentMore', { from: 4, to: 9, left: 6 }), 'Pages 4 to 9');

	const polish = makeT({ sheetCount: { one: '{n} arkusz', few: '{n} arkusze', many: '{n} arkuszy', other: '{n} arkusza' } }, { lang: 'pl' });
	assert.deepEqual([1, 3, 5, 1.5].map((n) => polish('sheetCount', { n })), ['1 arkusz', '3 arkusze', '5 arkuszy', '1.5 arkusza']);
	const partial = makeT({ sheetCount: { one: '{n} arkusz', other: '{n} arkusza' } }, { lang: 'pl' });
	assert.equal(partial('sheetCount', { n: 3 }), '3 arkusza', 'a form the site left out falls to the one for the rest');

	const unknownKey = makeT({ made: { one: 'one thing', other: '{n} things' } });
	assert.equal(unknownKey('made', { n: 1 }), 'one thing', 'a key outside the list counts by `n`');
	const badLanguage = makeT(words, { lang: 'not a language tag' });
	assert.equal(badLanguage('sheetCount', { n: 1 }), '1 sheet', 'an unreadable language counts as English does');
	const whole = makeT({ sheetCount: 'Sheets: {n}' });
	assert.equal(whole('sheetCount', { n: 1 }), 'Sheets: 1', 'a plain text is taken as it is');
});

test('a key without a text comes back marked, and is reported', () => {
	const missing = [];
	const t = makeT({ here: 'Here', wrong: 7, empty: {}, half: { one: 'One' }, none: null }, { onMissing: (key) => missing.push(key) });
	assert.equal(t('here'), 'Here');
	for (const key of ['absent', 'wrong', 'empty', 'none', 'toString', 'constructor']) {
		assert.equal(t(key), `⟦${key}⟧`, key);
	}
	assert.equal(t('half', { n: 5 }), '⟦half⟧', 'a count without the form for the rest has no text');
	assert.deepEqual(missing, ['absent', 'wrong', 'empty', 'none', 'toString', 'constructor', 'half']);
	assert.equal(t('absent'), '⟦absent⟧');
	assert.equal(missing.length, 8, 'every use is reported; the log counts them');
	for (const junk of [null, undefined, 'text', 4, []]) {
		const bare = makeT(junk);
		assert.equal(bare('button'), '⟦button⟧');
	}
});

test('t.parts gives the text as pieces, with each slot\'s value left as it was given', () => {
	const t = makeT({ line: 'Read it at {url}, {n} times.', lone: '{url}' });
	const node = { nodeType: 1 };
	assert.deepEqual(t.parts('line', { url: node, n: 2 }), ['Read it at ', node, ', ', 2, ' times.']);
	assert.equal(t.parts('line', { url: node, n: 2 })[1], node);
	assert.deepEqual(t.parts('lone', { url: node }), [node]);
	assert.deepEqual(t.parts('line', {}), ['Read it at ', '{url}', ', ', '{n}', ' times.']);
	assert.deepEqual(t.parts('absent'), ['⟦absent⟧']);
});

test('checkWords tells what a site\'s file lacks, adds, misshapes, and which slots it invents', () => {
	const complete = {};
	for (const [key, entry] of Object.entries(KEYS)) {
		const text = entry.params.map((slot) => `{${slot}}`).join(' ') || 'text';
		complete[key] = entry.plural ? { one: text, other: text } : text;
	}
	assert.deepEqual(checkWords(complete), { missing: [], unknown: [], misshapen: [], strangeSlots: [] });

	const optional = Object.keys(KEYS).find((key) => !KEYS[key].required);
	const { button, [optional]: dropped, ...rest } = complete;
	assert.deepEqual(checkWords(rest).missing, ['button'], 'only a required key is missing');

	const changed = { ...complete, extra: 'x', button: { one: 'a', other: 'b' }, sheetCount: 'Sheets', studioTitle: 'Print {where}', sheetCountAbout: { one: '{n}', other: '{m}' }, tone: null };
	const result = checkWords(changed);
	assert.deepEqual(result.unknown, ['extra']);
	assert.deepEqual(result.misshapen.sort(), ['button', 'sheetCount']);
	assert.deepEqual(result.strangeSlots.sort(), ['sheetCountAbout', 'studioTitle']);
	assert.deepEqual(result.missing, ['tone'], 'a key set to nothing is missing');

	for (const junk of [null, undefined, 'text', []]) {
		const empty = checkWords(junk);
		assert.equal(empty.missing.length, Object.keys(KEYS).filter((key) => KEYS[key].required).length);
		assert.deepEqual(empty.unknown, []);
	}
});
