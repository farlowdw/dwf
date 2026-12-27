/**
 * pdfjs.test.mjs: pdf.js for the print edition, optional per site (../index.js > pdfjsOffer, pdfjsModule):
 *   - it is offered only where pdfjs-dist resolves from the site, the config names pdfjsWorkerPlugin() and the
 *     worker it serves is that very pdfjs-dist's; DOCUSAURUS_SHARED_PRINT_PDFJS=off hides it;
 *   - the module the plugin writes fetches pdf.js as a chunk of its own with the site's worker, or exports
 *     null, and holds no path of this machine;
 *   - allContentLoaded writes it beside the data file, and engine.js imports it by that name.
 * Run inside a site (`npm run test:shared`): the offered case needs the site's own pdfjs-dist and is skipped
 * where there is none. HOW TO CHANGE IT  A new condition for the offer gets its case here.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const plugin = require('../index.js');
const pdfjsWorker = require('../../pdfjs-worker/index.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED = path.resolve(HERE, '..', '..', '..');
const SITE = path.resolve(SHARED, '..');

/** The worker plugin named as a site's config names it, from a config file in the site's folder. */
const WORKER_ENTRY = './shared/plugins/pdfjs-worker';

/** Whether this folder is a site with pdfjs-dist (the hub alone has none). */
const SITE_HAS_PDFJS = (() => {
	try {
		pdfjsWorker.resolvePdfjs(SITE);
		pdfjsWorker.resolvePdfjs();
		return fs.existsSync(path.join(SITE, WORKER_ENTRY, 'index.js'));
	} catch {
		return false;
	}
})();

/** Docusaurus's context for a site folder and its plugins list. */
function contextOf({ siteDir = SITE, plugins = [WORKER_ENTRY], baseUrl = '/' } = {}) {
	return { siteDir, baseUrl, siteConfigPath: path.join(siteDir, 'docusaurus.config.js'), siteConfig: { plugins } };
}

test('the switch hides pdf.js, whatever the site has', () => {
	assert.deepEqual(plugin.pdfjsOffer(contextOf(), { [plugin.PDFJS_SWITCH]: 'off' }), { offered: false, why: `${plugin.PDFJS_SWITCH} is off` });
	assert.equal(plugin.PDFJS_SWITCH, 'DOCUSAURUS_SHARED_PRINT_PDFJS');
});

test('a site without pdfjs-dist, or a context without a site folder, is not offered pdf.js', () => {
	const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'print-pdfjs-'));
	try {
		assert.deepEqual(plugin.pdfjsOffer(contextOf({ siteDir: empty }), {}), { offered: false, why: 'the site has no pdfjs-dist' });
		assert.equal(plugin.pdfjsOffer({ siteConfig: { plugins: [] } }, {}).offered, false);
	} finally {
		fs.rmSync(empty, { recursive: true, force: true });
	}
});

test('a site with pdfjs-dist is offered it only when its config names the worker plugin', { skip: !SITE_HAS_PDFJS && 'this folder is no site with pdfjs-dist' }, () => {
	const without = plugin.pdfjsOffer(contextOf({ plugins: ['@docusaurus/theme-mermaid'] }), {});
	assert.equal(without.offered, false);
	assert.match(without.why, /pdfjsWorkerPlugin\(\)/);
	const offer = plugin.pdfjsOffer(contextOf({ baseUrl: '/base/', plugins: [false, WORKER_ENTRY] }), {});
	const { version } = pdfjsWorker.resolvePdfjs(SITE);
	assert.deepEqual(offer, { offered: true, version, workerUrl: `/base/vendor/pdfjs-dist-${version}/pdf.worker.min.js` });
});

test('the module fetches pdf.js as a chunk of its own with the site\'s worker, or exports null; no path of this machine', () => {
	const offered = plugin.pdfjsModule({ offered: true, version: '3.11.174', workerUrl: '/vendor/pdfjs-dist-3.11.174/pdf.worker.min.js' });
	assert.match(offered, /^export default function loadPdfjs\(\) \{$/m);
	assert.match(offered, /import\(\/\* webpackChunkName: "print-pdfjs" \*\/ 'pdfjs-dist'\)/);
	assert.match(offered, /if \(!pdfjs\.GlobalWorkerOptions\.workerSrc\) pdfjs\.GlobalWorkerOptions\.workerSrc = "\/vendor\/pdfjs-dist-3\.11\.174\/pdf\.worker\.min\.js";/);
	const none = plugin.pdfjsModule({ offered: false, why: 'the site has no pdfjs-dist' });
	assert.match(none, /^export default null;$/m);
	assert.equal(none.includes('import('), false, 'nothing of pdf.js is named where the site has none');
	for (const text of [offered, none]) assert.equal(/\/Users\/|\/home\/|[A-Z]:\\/.test(text), false);
});

test('allContentLoaded writes the module beside the data file, and engine.js imports it by that name', async () => {
	const words = Object.fromEntries(Object.entries((await import('../../../lib/print/words.js')).KEYS).map(([key, spec]) => [key, spec.plural ? { one: 'a', other: 'b' } : 'w']));
	const configPath = path.join(HERE, 'docusaurus.config.js');
	const instance = await plugin({ siteDir: SITE, baseUrl: '/', siteConfigPath: configPath, siteConfig: { title: 't', url: 'https://site.test', baseUrl: '/', plugins: [['../index.js', {}]] } }, { options: () => ({ words }) });
	const files = {};
	await instance.allContentLoaded({
		allContent: {},
		actions: { setGlobalData: () => {}, createData: async (name, text) => { files[name] = text; return name; } },
	});
	assert.deepEqual(Object.keys(files).sort(), [plugin.DATA_FILE, plugin.PDFJS_FILE].sort());
	assert.match(files[plugin.PDFJS_FILE], /^export default null;$/m, 'this config names no worker plugin');
	const engine = fs.readFileSync(path.join(SHARED, 'components', 'PrintEdition', 'engine.js'), 'utf8');
	assert.ok(engine.includes(`from '@generated/${plugin.PLUGIN_NAME}/default/${plugin.PDFJS_FILE}';`));
});
