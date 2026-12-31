/**
 * words.test.mjs: the word keys of the print feature (../words.js) and their default texts
 * (../defaultWords.js): every key says where its text shows and which slots it has, and has a
 * default of that shape; a site's own texts replace their defaults, and one that cannot be used is
 * named with the file to change; the site this folder is mounted in has none of those; slots are
 * filled, a count picks its form, and a key without a text is seen and reported, never silently
 * empty. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new key needs no new case, only its text in defaultWords.js. The site's own texts are read
 *   from where the site keeps them (SITE_WORDS, from the site's root); in the hub, or in a site
 *   without that file, the same case holds the defaults alone, so it is never skipped. A new rule
 *   of the merge, a new plural rule or a new way to mark a missing text is a case beside the ones
 *   below. Who may import the defaults: TAKES_DEFAULTS.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as defaults from '../defaultWords.js';
import { KEYS, makeT, mergeWords } from '../words.js';
import { hostSite, readShared, sharedFiles, stripComments } from '../../../__tests__/sharedTree.mjs';

const { DEFAULT_WORDS } = defaults;

/** Where a site keeps its own texts for the print feature, from its root, and the config that hands them over. */
const SITE_WORDS = 'src/print/words.js';
const SITE_CONFIG = 'docusaurus.config.js';

/** The files that import the defaults: the plugin, at build time, and the harness's entry, which has no plugin. */
const TAKES_DEFAULTS = ['lib/print/dev-entry.js', 'plugins/print/index.js'];
const DEFAULTS_IMPORT = /['"]\.{1,2}\/(?:[^'"]*\/)?defaultWords\.js['"]/;

/** The site's own texts, or null in the hub and in a site that has no file of them. */
function siteWords() {
	const site = hostSite();
	const file = site === null ? null : path.join(site, SITE_WORDS);
	return file !== null && fs.existsSync(file) ? { site, own: createRequire(import.meta.url)(file) } : null;
}

/** Every key has a text in `words`, and each slot a text uses is one the engine fills. */
function assertComplete(words) {
	const t = makeT(words, { lang: 'en', onMissing: (key) => assert.fail(`${key} is missing`) });
	for (const key of Object.keys(KEYS)) {
		const params = Object.fromEntries(KEYS[key].params.map((slot) => [slot, 3]));
		const text = t(key, params);
		assert.ok(text.length > 0, key);
		assert.doesNotMatch(text, /\{[A-Za-z]/, `${key}: every slot the text uses was filled`);
	}
}

const SLOT_NAME = /^[A-Za-z][A-Za-z0-9]*$/;

/** Three keys as KEYS writes them, and a default for each: enough to show every rule of the merge. */
const SPECS = Object.freeze({
	title: { purpose: 'The title.', params: [], plural: false },
	line: { purpose: 'A line.', params: ['n', 'total'], plural: false },
	count: { purpose: 'The count.', params: ['n'], plural: 'n' },
});
const TEXTS = Object.freeze({ title: 'Title', line: '{n} of {total}', count: { one: '{n} sheet', other: '{n} sheets' } });

/** What the merge says of a site's own texts, over the three keys. */
const problemsOf = (own) => mergeWords(TEXTS, own, SPECS).problems;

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

test('every key has a default text, in the keys\' order, each in the shape and with the slots its key allows', () => {
	assert.deepEqual(Object.keys(defaults), ['DEFAULT_WORDS'], 'one named export: the loader of a site\'s config hands a default one on in another form');
	assert.equal(Object.isFrozen(DEFAULT_WORDS), true);
	assert.deepEqual(Object.keys(DEFAULT_WORDS), Object.keys(KEYS));
	for (const [key, value] of Object.entries(DEFAULT_WORDS)) {
		const forms = KEYS[key].plural ? value : { text: value };
		assert.deepEqual(Object.keys(forms), KEYS[key].plural ? ['one', 'other'] : ['text'], key);
		for (const text of Object.values(forms)) assert.ok(typeof text === 'string' && text.trim() === text && text !== '', key);
	}
	assert.deepEqual(mergeWords(DEFAULT_WORDS).problems, []);
	assertComplete(DEFAULT_WORDS);
});

test('the site\'s own texts, where it has a file of them, merge with no problem and reach the plugin', () => {
	const found = siteWords();
	const { words, problems } = mergeWords(DEFAULT_WORDS, found?.own);
	assert.deepEqual(problems, []);
	assertComplete(words);
	if (found === null) return;
	const config = stripComments(fs.readFileSync(path.join(found.site, SITE_CONFIG), 'utf8'));
	assert.ok(config.includes(`./${SITE_WORDS}`), `${SITE_CONFIG} must hand printPlugin() the texts of ${SITE_WORDS}, or they show nowhere`);
});

test('no browser file imports the defaults: a page would get the texts twice', () => {
	const importers = sharedFiles({ skipTemplate: true })
		.filter((file) => /\.(js|jsx|mjs|cjs)$/.test(file) && !file.includes('__tests__/'))
		.filter((file) => DEFAULTS_IMPORT.test(stripComments(readShared(file))));
	assert.deepEqual(importers, TAKES_DEFAULTS);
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

test('a site\'s text replaces its default whole; every other key keeps its default, in the keys\' order', () => {
	assert.deepEqual(mergeWords(TEXTS, {}, SPECS), { words: { ...TEXTS }, problems: [] });
	assert.deepEqual(mergeWords(TEXTS, undefined, SPECS), { words: { ...TEXTS }, problems: [] });
	const own = Object.freeze({ count: Object.freeze({ one: 'One', other: 'All {n}' }), title: 'Mine' });
	const { words, problems } = mergeWords(TEXTS, own, SPECS);
	assert.deepEqual(problems, []);
	assert.deepEqual(words, { title: 'Mine', line: '{n} of {total}', count: { one: 'One', other: 'All {n}' } });
	assert.deepEqual(Object.keys(words), Object.keys(SPECS), 'the order is the keys\', whatever order the site wrote');
	assert.deepEqual(mergeWords(TEXTS, { title: undefined }, SPECS), { words: { ...TEXTS }, problems: [] }, 'a key set to undefined is not given');
	assert.deepEqual(TEXTS, { title: 'Title', line: '{n} of {total}', count: { one: '{n} sheet', other: '{n} sheets' } }, 'the defaults are not changed');
	assert.deepEqual(mergeWords(DEFAULT_WORDS, { ...DEFAULT_WORDS }), { words: { ...DEFAULT_WORDS }, problems: [] }, 'a site may give every text');
});

test('a value of the wrong shape is a problem that names the key, the shape it wants and the file to change', () => {
	for (const value of [null, 7, true, '', '  ', [], ['x'], {}, { one: 'a', other: 'b' }]) {
		assert.deepEqual(problemsOf({ title: value }), [`src/print/words.js: title wants a text; got ${JSON.stringify(value)}. The title.`]);
	}
	for (const value of [null, 7, '', '{n} sheets', [], {}, { one: 'a' }, { other: 'b' }, { one: 'a', other: ' ' }, { one: null, other: 'b' }]) {
		assert.deepEqual(problemsOf({ count: value }), [`src/print/words.js: count wants { one: '…', other: '…' }, each with a text; got ${JSON.stringify(value)}. The count.`]);
	}
});

test('a value JSON cannot write is named by its kind, and the message still names the key and the file', () => {
	const holdsItself = {};
	holdsItself.one = holdsItself;
	for (const [value, kind] of [[() => 'Print', 'function'], [Symbol('Print'), 'symbol'], [10n, 'bigint'], [holdsItself, 'object']]) {
		assert.deepEqual(problemsOf({ title: value }), [`src/print/words.js: title wants a text; got ${kind}. The title.`]);
		assert.deepEqual(problemsOf({ count: value }), [`src/print/words.js: count wants { one: '…', other: '…' }, each with a text; got ${kind}. The count.`]);
	}
	assert.deepEqual(mergeWords(TEXTS, 10n, SPECS), { words: { ...TEXTS }, problems: ['src/print/words.js: wants an object of texts by key; got bigint.'] });
});

test('a text that counts may have every form a language has, each with a text, and no other', () => {
	const polish = { one: '{n} arkusz', few: '{n} arkusze', many: '{n} arkuszy', other: '{n} arkusza' };
	assert.deepEqual(mergeWords(TEXTS, { count: polish }, SPECS), { words: { ...TEXTS, count: polish }, problems: [] });
	assert.deepEqual(problemsOf({ count: { ...polish, zero: 'none', two: 'two' } }), []);
	assert.deepEqual(problemsOf({ count: { ...polish, few: '', many: null } }), ['src/print/words.js: count has no text for its form few, many. The count.']);
	assert.deepEqual(problemsOf({ count: { ...TEXTS.count, onee: 'a' } }),
		['src/print/words.js: count has the form onee, which no language has (the forms are zero, one, two, few, many, other). The count.']);
});

test('a slot the key does not have is a problem, in any form of the text; a slot left out is fine', () => {
	assert.deepEqual(problemsOf({ line: 'No slot at all', count: { one: 'One sheet', other: '{n} sheets' } }), []);
	assert.deepEqual(problemsOf({ line: '{n} of {all}, {page}, {all}' }), ['src/print/words.js: line uses {all}, {page}, which it does not have (its slots are {n}, {total}). A line.']);
	assert.deepEqual(problemsOf({ title: 'Print {n}' }), ['src/print/words.js: title uses {n}, which it does not have (it has no slots). The title.']);
	assert.deepEqual(problemsOf({ count: { one: '{m}', other: '{n}' } }), ['src/print/words.js: count uses {m}, which it does not have (its slots are {n}). The count.']);
});

test('a key the engine does not know is a problem, and the nearest key is named', () => {
	const nearest = (key) => mergeWords(DEFAULT_WORDS, { [key]: 'x' }).problems;
	assert.deepEqual(nearest('studioPrnt'), ['src/print/words.js: studioPrnt is no key; the nearest is studioPrint. The button that opens the browser\'s print dialog.']);
	for (const [typo, meant] of [['buton', 'button'], ['Button', 'button'], ['BUTTON', 'button'], ['optqr', 'optQr'], ['tnoe', 'tone'], ['presetComplte', 'presetComplete'], ['cardAnimationFrame', 'cardAnimationFrames']]) {
		assert.equal(nearest(typo)[0], `src/print/words.js: ${typo} is no key; the nearest is ${meant}. ${KEYS[meant].purpose}`);
	}
	for (const far of ['somethingElse', 'print', 'constructor', '__proto__', 'default']) {
		const own = JSON.parse(`{ "${far}": "x" }`);
		const { words, problems } = mergeWords(DEFAULT_WORDS, own);
		assert.deepEqual(problems, [`src/print/words.js: ${far} is no key; shared/lib/print/defaultWords.js lists them all.`], far);
		assert.deepEqual(words, { ...DEFAULT_WORDS }, 'the texts are not touched by it');
	}
});

test('a default that is missing or wrong is marked as one, and its message names defaultWords.js', () => {
	const { title, ...less } = TEXTS;
	const marked = 'shared/lib/print/defaultWords.js (a default, the same on every site)';
	assert.deepEqual(mergeWords(less, {}, SPECS).problems, [`${marked}: title wants a text; got undefined. The title.`]);
	assert.deepEqual(mergeWords({ ...TEXTS, line: '{m}' }, {}, SPECS).problems, [`${marked}: line uses {m}, which it does not have (its slots are {n}, {total}). A line.`]);
	assert.deepEqual(mergeWords(less, { title: 'Mine' }, SPECS), { words: { ...TEXTS, title: 'Mine' }, problems: [] }, 'the site\'s own text stands in its place');
});

test('every problem is listed: the keys\' in their order, then the keys nobody knows; what is no object of texts is one more', () => {
	const { words, problems } = mergeWords(TEXTS, { nothing: 'x', count: 'Sheets', title: 3 }, SPECS);
	assert.deepEqual(problems.map((line) => line.split(' ').slice(0, 2).join(' ')), ['src/print/words.js: title', 'src/print/words.js: count', 'src/print/words.js: nothing']);
	assert.deepEqual(Object.keys(words), Object.keys(SPECS));
	for (const junk of [null, 'text', 4, []]) {
		assert.deepEqual(mergeWords(TEXTS, junk, SPECS), { words: { ...TEXTS }, problems: [`src/print/words.js: wants an object of texts by key; got ${JSON.stringify(junk)}.`] });
	}
});
