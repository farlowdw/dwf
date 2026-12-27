/**
 * pdfs.test.mjs: the ready-made PDFs' module (../pdfs.js) without a browser. Covered:
 *   - the pdfs option's rules: off, on, the object over the defaults, and every refusal as a sentence that
 *     names the option and the rule; what the browser is given of it;
 *   - the addresses: the PDFs' folder and the manifest under any baseUrl;
 *   - the lookup: a page found by its permalink through rules.js's normalisePath, from a manifest written the
 *     way shared:print-pdfs writes it (pdfsManifest.mjs > pageEntry); a page not listed, a manifest of another
 *     version, an address outside the folder, counts that are not whole numbers: no PDF;
 *   - the fetch: once per window, whatever the answer; a 404, text that is not JSON, a fetch that throws or a
 *     window without fetch give null and write nothing to the console; with pdfs off nothing is asked for.
 * HOW TO CHANGE IT  A new rule of the option or a new field the lookup reads gets its case here. Run with
 * `node --test` on this file in a site.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { normalisePath } from '../../../components/PrintEdition/rules.js';
import { PAPERS } from '../../../scripts/lib/print/proofSettings.mjs';
import { MANIFEST_FILE as WRITTEN_FILE, MANIFEST_VERSION as WRITTEN_VERSION, addressOf, pageEntry } from '../../../scripts/lib/print/pdfsManifest.mjs';
import {
	MANIFEST_FILE, MANIFEST_VERSION, PDFS_DEFAULTS, PDF_TONE, clientPdfs, findReadyPdf, folderAddress, loadManifest, manifestAddress, pdfFor, readPdfs, sizeWords,
} from '../pdfs.js';
import { optionOf } from '../options.js';

/** A manifest as the command writes it, one entry per page path (as the build folder spells it; the permalink adds baseUrl). */
function manifestOf(baseUrl, dir, paths) {
	const pages = paths.map((page, at) => pageEntry({
		page, permalink: `${baseUrl.replace(/\/$/, '')}${page}` || '/', address: addressOf(baseUrl, dir, page), bytes: Buffer.alloc(1000 * (at + 1)), sheets: at + 2,
		preset: 'complete', options: { tone: 'light' }, engine: '0.1.0',
	}));
	return { version: WRITTEN_VERSION, made: '2026-12-15T10:00:00.000Z', chrome: 'Chrome/156', pages };
}

/** A window whose fetch answers from `answers` (address => { status, text } or a function that throws), and counts. */
function fakeWindow(answers = {}) {
	const calls = [];
	return {
		calls,
		fetch(address, init) {
			calls.push({ address, init });
			const answer = answers[address];
			if (typeof answer === 'function') return answer();
			if (!answer) return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('not JSON')) });
			return Promise.resolve({ ok: answer.status === 200, status: answer.status, json: () => Promise.resolve().then(() => JSON.parse(answer.text)) });
		},
	};
}

/** Runs `fn` with console's writers counted; returns what it resolved to and the lines written. */
async function quietly(fn) {
	const written = [];
	const saved = {};
	for (const name of ['log', 'info', 'warn', 'error', 'debug']) {
		saved[name] = console[name];
		console[name] = (...args) => written.push(`${name}: ${args.join(' ')}`);
	}
	try {
		return { value: await fn(), written };
	} finally {
		Object.assign(console, saved);
	}
}

test('the option: off, on with every default, or an object over the defaults', () => {
	assert.deepEqual(readPdfs(undefined), { settings: null, problem: null });
	assert.deepEqual(readPdfs(false), { settings: null, problem: null });
	assert.deepEqual(readPdfs(true), { settings: { dir: 'pdf', paper: 'letter', preset: 'complete', options: {} }, problem: null });
	assert.deepEqual(readPdfs({ dir: 'files/pdf', paper: 'a4', preset: null, options: { ink: 'gray' } }).settings, { dir: 'files/pdf', paper: 'a4', preset: null, options: { ink: 'gray' } });
	assert.deepEqual(readPdfs({}).settings, { ...PDFS_DEFAULTS, options: {} });
	const given = { options: { ink: 'gray' } };
	readPdfs(given).settings.options.size = 'l';
	assert.deepEqual(given.options, { ink: 'gray' }, 'the settings are a copy: the site\'s object is not changed');
	assert.equal(PDF_TONE, 'light');
});

test('the option: a value it cannot use is a sentence that names the option and the rule', () => {
	const refusals = [
		['yes', /is true, false or an object, and reads "yes"/],
		[null, /is true, false or an object, and reads null/],
		[['pdf'], /is true, false or an object/],
		[{ folder: 'pdf' }, /has no key folder: it takes dir, paper, preset, options/],
		[{ dir: '../up' }, /dir is a folder under the build/],
		[{ dir: '/abs' }, /dir is a folder under the build/],
		[{ dir: '' }, /dir is a folder under the build/],
		[{ dir: 'a//b' }, /dir is a folder under the build/],
		[{ dir: 3 }, /dir is a folder under the build/],
		[{ paper: 'legal' }, /paper is letter or a4, and reads "legal"/],
		[{ preset: 'two words' }, /preset is the name of one of the edition's presets, or null/],
		[{ options: [] }, /options is an object of the edition's options/],
		[{ options: { tone: 'dark' } }, /options sets tone, and a ready-made PDF is always light/],
		[{ options: { paper: 'a4' } }, /options sets paper, which is a key of its own/],
	];
	for (const [option, message] of refusals) {
		const { settings, problem } = readPdfs(option);
		assert.equal(settings, null, JSON.stringify(option));
		assert.match(problem, /^The print plugin's pdfs option/, JSON.stringify(option));
		assert.match(problem, message, JSON.stringify(option));
	}
});

test('the papers the option takes are the edition\'s, and the command can size every one of them', () => {
	assert.deepEqual([...optionOf('paper').values].sort(), Object.keys(PAPERS).sort());
});

test('the browser is given false or { dir }; the folder and the manifest sit under the base URL', () => {
	assert.equal(clientPdfs(null), false);
	assert.deepEqual(clientPdfs(readPdfs({ dir: 'files/pdf', paper: 'a4' }).settings), { dir: 'files/pdf' });
	assert.equal(folderAddress('/', 'pdf'), '/pdf/');
	assert.equal(folderAddress('/base/', 'files/pdf'), '/base/files/pdf/');
	assert.equal(folderAddress('/base', 'pdf'), '/base/pdf/');
	assert.equal(folderAddress(undefined, 'pdf'), '/pdf/');
	assert.equal(manifestAddress('/', 'pdf'), '/pdf/manifest.json');
	assert.equal(manifestAddress('/base/', 'pdf'), '/base/pdf/manifest.json');
	assert.equal(MANIFEST_FILE, WRITTEN_FILE, 'the command writes the file the step reads');
	assert.equal(MANIFEST_VERSION, WRITTEN_VERSION);
});

test('the lookup finds a page by its permalink, as the command wrote it, with or without a trailing slash', () => {
	const manifest = manifestOf('/base/', 'pdf', ['/docs/intro', '/docs/café', '/']);
	const at = { folder: folderAddress('/base/', 'pdf'), normalise: normalisePath };
	assert.deepEqual(pdfFor(manifest, '/base/docs/intro', at), { address: '/base/pdf/docs/intro.pdf', sheets: 2, bytes: 1000 });
	assert.deepEqual(pdfFor(manifest, '/base/docs/intro/', at), { address: '/base/pdf/docs/intro.pdf', sheets: 2, bytes: 1000 });
	assert.deepEqual(pdfFor(manifest, '/base/docs/café', at), { address: '/base/pdf/docs/caf%C3%A9.pdf', sheets: 3, bytes: 2000 });
	assert.deepEqual(pdfFor(manifest, '/base/', at), { address: '/base/pdf/index.pdf', sheets: 4, bytes: 3000 });
	assert.equal(pdfFor(manifest, '/base/docs/other', at), null, 'a page the manifest does not list');
	assert.equal(pdfFor(manifest, undefined, at), null);
});

test('the lookup offers nothing from a manifest it cannot read right', () => {
	const at = { folder: '/pdf/', normalise: normalisePath };
	const good = manifestOf('/', 'pdf', ['/docs/a']);
	const entry = good.pages[0];
	const withEntry = (change) => ({ ...good, pages: [{ ...entry, ...change }] });
	assert.ok(pdfFor(good, '/docs/a', at));
	for (const [what, manifest] of [
		['null', null], ['text', 'manifest'], ['a list', [entry]], ['no pages', { version: 1 }], ['another version', { ...good, version: 2 }],
		['an address elsewhere', withEntry({ address: 'https://elsewhere.test/a.pdf' })],
		['a script address', withEntry({ address: 'javascript:alert(1)' })],
		['an address that climbs out', withEntry({ address: '/pdf/../secret.pdf' })],
		['an address that climbs out, encoded', withEntry({ address: '/pdf/%2E%2E/secret.pdf' })],
		['an address that is not a PDF', withEntry({ address: '/pdf/docs/a.html' })],
		['sheets not a whole number', withEntry({ sheets: 2.5 })], ['no sheets', withEntry({ sheets: 0 })], ['bytes as text', withEntry({ bytes: '1000' })],
	]) {
		assert.equal(pdfFor(manifest, '/docs/a', at), null, what);
	}
	assert.equal(pdfFor(good, '/docs/a', { folder: '/pdf/' }), null, 'no normalise given');
});

test('the manifest is fetched once per window, whatever the answer, and a failure is null and silent', async () => {
	const manifest = manifestOf('/', 'pdf', ['/docs/a']);
	const win = fakeWindow({ '/pdf/manifest.json': { status: 200, text: JSON.stringify(manifest) } });
	const first = await loadManifest(win, '/pdf/manifest.json');
	const second = await loadManifest(win, '/pdf/manifest.json');
	assert.deepEqual(first, manifest);
	assert.equal(second, first);
	assert.equal(win.calls.length, 1, 'asked once');
	assert.deepEqual(win.calls[0].init, { credentials: 'same-origin' });
	const other = fakeWindow({ '/pdf/manifest.json': { status: 200, text: JSON.stringify(manifest) } });
	await loadManifest(other, '/pdf/manifest.json');
	assert.equal(other.calls.length, 1, 'another window asks for itself');

	for (const [what, win] of [
		['a 404', fakeWindow()],
		['text that is not JSON', fakeWindow({ '/pdf/manifest.json': { status: 200, text: '{ "version": 1, "pages": [' } })],
		['a fetch that fails', fakeWindow({ '/pdf/manifest.json': () => Promise.reject(new TypeError('Failed to fetch')) })],
		['a fetch that throws', fakeWindow({ '/pdf/manifest.json': () => { throw new Error('no'); } })],
		['a window without fetch', {}],
	]) {
		const { value, written } = await quietly(() => loadManifest(win, '/pdf/manifest.json'));
		assert.equal(value, null, what);
		assert.deepEqual(written, [], `${what}: nothing in the console`);
		if (win.calls) {
			await loadManifest(win, '/pdf/manifest.json');
			assert.equal(win.calls.length, 1, `${what}: not asked again`);
		}
	}
});

test('the options step\'s lookup: nothing is asked for with pdfs off; with it on, the page\'s PDF or null', async () => {
	const manifest = manifestOf('/base/', 'files/pdf', ['/docs/a']);
	const answers = { '/base/files/pdf/manifest.json': { status: 200, text: JSON.stringify(manifest) } };
	const off = fakeWindow(answers);
	for (const pdfs of [false, undefined, null, true, {}]) {
		assert.equal(await findReadyPdf(off, { pdfs, baseUrl: '/base/', permalink: '/base/docs/a', normalise: normalisePath }), null);
	}
	assert.equal(off.calls.length, 0, 'no request at all');
	const on = fakeWindow(answers);
	const found = await findReadyPdf(on, { pdfs: { dir: 'files/pdf' }, baseUrl: '/base/', permalink: '/base/docs/a/', normalise: normalisePath });
	assert.deepEqual(found, { address: '/base/files/pdf/docs/a.pdf', sheets: 2, bytes: 1000 });
	const { value, written } = await quietly(() => findReadyPdf(on, { pdfs: { dir: 'files/pdf' }, baseUrl: '/base/', permalink: '/base/docs/b', normalise: normalisePath }));
	assert.equal(value, null, 'a page not listed');
	assert.deepEqual(written, []);
	assert.deepEqual(on.calls.map((call) => call.address), ['/base/files/pdf/manifest.json'], 'one request for both pages');
});

test('a file\'s size in the words of the embedded document\'s card', () => {
	assert.deepEqual(sizeWords(1), { key: 'fileSizeKB', n: 1 });
	assert.deepEqual(sizeWords(150 * 1024), { key: 'fileSizeKB', n: 150 });
	assert.deepEqual(sizeWords(1048576), { key: 'fileSizeMB', n: 1 });
	assert.deepEqual(sizeWords(3645667), { key: 'fileSizeMB', n: 3.5 });
});
