/**
 * plugin.test.mjs: the print plugin (../index.js) without a build. Docusaurus is played by hand: the
 * plugin is called with a context and its entry, and allContentLoaded with a fake allContent and fake
 * actions. Covered:
 *   - the options: handed over as printPlugin()'s function, defaults filled, an unknown or ill-shaped one
 *     refused by name;
 *   - its place: the last entry of plugins, nothing in themes, resolved from the config's folder;
 *   - the texts: the shared defaults where the site gives none, its own where it does, one message for every
 *     text that cannot be used, and every key the shell itself uses in the engine's list;
 *   - the lists: an entry that names no page of its kind, a React page in allowedPrintPagePaths, a list of
 *     the wrong type, an excludeDocsPlugins id no docs instance has; onBadEntry: 'warn' warns instead;
 *   - what the browser gets: the global data every page carries, and the engine's data file, with no path
 *     of this machine; the names the wrapper and engine.js use to read them;
 *   - the pdfs option: read by the rules shared:print-pdfs applies (shared/lib/print/pdfs.js), the same
 *     verdict and the same sentence for every value; the browser gets false or { dir };
 *   - the bundle: the options step's stylesheet and the edition's (engine.js imports it) are left out of the
 *     site's one stylesheet file, and only they; _print.scss keeps only the icon's partial, and the edition's
 *     stylesheet reads every other partial in the order _print.scss lists them;
 *   - fetchEngine: 'idle' by default, 'icon' taken, anything else refused; every page gets it as global data.
 * HOW TO CHANGE IT  A new check or option of index.js gets its case here. Run with `npm run test:shared`.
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
const rules = await import('../../../components/PrintEdition/rules.js');
const { KEYS } = await import('../../../lib/print/words.js');
const { DEFAULT_WORDS } = await import('../../../lib/print/defaultWords.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED = path.resolve(HERE, '..', '..', '..');

/** A config file in this folder: from it, '../index.js' is the plugin itself. */
const CONFIG_PATH = path.join(HERE, 'docusaurus.config.js');
const OWN_ENTRY = '../index.js';

/** One usable word for every key of the engine's list. */
const WORDS = Object.freeze(Object.fromEntries(Object.entries(KEYS).map(([key, spec]) => [
	key, spec.plural ? { one: `${key} one`, other: `${key} other` } : `${key} word`,
])));

/** A site with two docs instances, a blog, an MDX page and a React page. */
const ALL_CONTENT = Object.freeze({
	'docusaurus-plugin-content-docs': {
		default: { loadedVersions: [{ docs: [{ permalink: '/docs/intro' }, { permalink: '/docs/lab/text/' }] }] },
		second: { loadedVersions: [{ docs: [{ permalink: '/second/next/alpha' }] }, { docs: [{ permalink: '/second/alpha' }] }] },
	},
	'docusaurus-plugin-content-blog': { default: { blogPosts: [{ metadata: { permalink: '/blog/a-post' } }] } },
	'docusaurus-plugin-content-pages': { default: [{ type: 'mdx', permalink: '/an-mdx-page' }, { type: 'jsx', permalink: '/' }] },
});

/** The edition's stylesheet (in shared/css/), which engine.js imports, and the icon's partial, which stays in _print.scss. */
const EDITION_STYLES = 'print-edition.scss';
const ICON_PARTIAL = 'print/button';

/** The `@use` lines of a stylesheet, comments left out, in order. */
const usesOf = (text) => [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^@use '([^']+)';/gm)].map((match) => match[1]);

/** The entry Docusaurus passes the plugin for printPlugin(options). */
const entryOf = (options) => ({ options: () => options, id: 'default' });

/** A context: the site's config with the plugin last, unless `plugins` says otherwise. */
function contextOf({ customFields = {}, plugins = [[OWN_ENTRY, {}]], themes = [] } = {}) {
	return {
		siteConfigPath: CONFIG_PATH,
		siteConfig: {
			title: 'Lab site', url: 'https://site.test', baseUrl: '/', customFields, plugins, themes,
			themeConfig: { navbar: { logo: { src: 'img/logo.svg', alt: 'Logo' } } },
		},
	};
}

/** Runs allContentLoaded with fake actions; returns what it gave the browser. */
async function load(instance) {
	const given = { globalData: null, files: {} };
	await instance.allContentLoaded({
		allContent: ALL_CONTENT,
		actions: {
			setGlobalData: (data) => { given.globalData = data; },
			createData: async (name, text) => { given.files[name] = text; return name; },
		},
	});
	return given;
}

test('the options come from printPlugin()\'s function, with every default filled', () => {
	assert.deepEqual(plugin.readOptions(entryOf({ words: WORDS })), { ...plugin.DEFAULT_OPTIONS, words: WORDS });
	assert.deepEqual(plugin.readOptions(entryOf({})), plugin.DEFAULT_OPTIONS);
	assert.throws(() => plugin.readOptions({ words: WORDS, id: 'default' }), /printPlugin\(\{ … \}\) from shared\/wiring\/index\.cjs/);
	assert.throws(() => plugin.readOptions({ options: () => 'words', id: 'default' }), /takes one object of options/);
});

test('an unknown option, a value of the wrong kind and a second instance are refused by name', () => {
	assert.throws(() => plugin.readOptions(entryOf({ word: {} })), /unknown option word/);
	assert.throws(() => plugin.readOptions(entryOf({ words: 'Print' })), /option words must be an object, the site's own texts by key \(src\/print\/words\.js\); got "Print"/);
	assert.throws(() => plugin.readOptions(entryOf({ diagnostics: 'all' })), /option diagnostics must be 'owner', 'everyone' or false/);
	assert.throws(() => plugin.readOptions(entryOf({ excludeDocsPlugins: 'second' })), /option excludeDocsPlugins must be a list/);
	assert.throws(() => plugin.readOptions(entryOf({ forms: { video: 'off' } })), /option forms must be/);
	assert.throws(() => plugin.readOptions(entryOf({ onBadEntry: 'ignore' })), /option onBadEntry must be/);
	assert.throws(() => plugin.readOptions(entryOf({ fetchEngine: 'load' })), /option fetchEngine must be 'idle' or 'icon'/);
	assert.throws(() => plugin.readOptions(entryOf({ fetchEngine: false })), /option fetchEngine must be 'idle' or 'icon'/);
	assert.throws(() => plugin.readOptions({ options: () => ({}), id: 'second' }), /one print plugin, without an id/);
	assert.equal(plugin.readOptions(entryOf({ diagnostics: false })).diagnostics, false);
});

test('its place: last in plugins with nothing in themes passes, anything after it is named', () => {
	const check = (siteConfig) => plugin.orderProblem(siteConfig, CONFIG_PATH);
	assert.equal(check({ plugins: ['a-plugin', [OWN_ENTRY, {}]], themes: [] }), null);
	assert.equal(check({ plugins: [[OWN_ENTRY, {}], false, null] }), null, 'switched-off entries do not count');
	const after = check({ plugins: [[OWN_ENTRY, {}], '@docusaurus/theme-mermaid', () => ({ name: 'inline' })] });
	assert.match(after, /must be the last entry of plugins/);
	assert.match(after, /'@docusaurus\/theme-mermaid', a plugin given as a function after it in plugins/);
	assert.match(check({ plugins: [[OWN_ENTRY, {}]], themes: ['a-theme'] }), /'a-theme' in themes, which load after every plugin.*and those themes into plugins/s);
	assert.equal(check({ plugins: ['@docusaurus/theme-mermaid'] }), null, 'a config without it is not this check\'s business');
});

test('its place is found by where an entry resolves, not by its text', (t) => {
	const site = fs.mkdtempSync(path.join(os.tmpdir(), 'print-order-'));
	t.after(() => fs.rmSync(site, { recursive: true, force: true }));
	fs.mkdirSync(path.join(site, 'plugins', 'print'), { recursive: true });
	fs.writeFileSync(path.join(site, 'plugins', 'print', 'package.json'), '{ "main": "index.js" }\n');
	fs.writeFileSync(path.join(site, 'plugins', 'print', 'index.js'), '');
	const own = path.join(site, 'plugins', 'print', 'index.js');
	const configPath = path.join(site, 'docusaurus.config.js');
	assert.match(plugin.orderProblem({ plugins: [['./plugins/print', {}], 'after'] }, configPath, own), /'after' after it/);
	assert.equal(plugin.orderProblem({ plugins: [['./plugins/print/', {}]] }, configPath, own), null);
});

test('the constructor stops on its place, then on the texts: one message names each that cannot be used, and the file to change', async () => {
	const words = { sheetCount: 'Sheets: {n}', studioPrnt: 'Print', button: 'Print this page' };
	await assert.rejects(plugin(contextOf({ plugins: [[OWN_ENTRY, {}], 'after'] }), entryOf({ words })), /last entry of plugins/);
	await assert.rejects(plugin(contextOf(), entryOf({ words })), { message: [
		'print plugin: 2 texts of the print edition cannot be used. Each line names the file to change:',
		'  src/print/words.js: sheetCount wants { one: \'…\', other: \'…\' }, each with a text; got "Sheets: {n}". The count of sheets where it is exact.',
		'  src/print/words.js: studioPrnt is no key; the nearest is studioPrint. The button that opens the browser\'s print dialog.',
	].join('\n') });
	await assert.rejects(plugin(contextOf(), entryOf({ words: { button: ' ' } })), /^Error: print plugin: 1 text of the print edition cannot be used\. Each line names the file to change:\n  src\/print\/words\.js: button wants a text; got " "\./);
	await assert.rejects(plugin(contextOf(), entryOf({ words: { button: 10n } })), /^Error: print plugin: 1 text [^\n]*\n  src\/print\/words\.js: button wants a text; got bigint\./, 'a value JSON cannot write too');
});

test('without words of the site\'s own the browser gets the defaults: no option, nothing given, an empty object', async () => {
	const files = [];
	for (const options of [undefined, {}, { words: undefined }, { words: {} }]) {
		const given = await load(await plugin(contextOf(), entryOf(options)));
		assert.equal(given.globalData.label, DEFAULT_WORDS[plugin.BUTTON_WORD]);
		assert.deepEqual(JSON.parse(given.files[plugin.DATA_FILE]).words, { ...DEFAULT_WORDS });
		files.push(given.files[plugin.DATA_FILE]);
	}
	assert.equal(new Set(files).size, 1, 'the same file each time');
});

test('a text of the site\'s own replaces that default alone, in the engine\'s file and, for the icon, on every page', async () => {
	const button = 'Print this page';
	const own = await load(await plugin(contextOf(), entryOf({ words: { button } })));
	assert.equal(own.globalData.label, button);
	assert.equal(JSON.stringify(JSON.parse(own.files[plugin.DATA_FILE]).words), JSON.stringify({ ...DEFAULT_WORDS, button }), 'the other texts as they were, in the keys\' order');
	const counted = await load(await plugin(contextOf(), entryOf({ words: { sheetCount: { one: 'One', other: '{n}' } } })));
	assert.equal(counted.globalData.label, DEFAULT_WORDS.button);
	assert.deepEqual(JSON.parse(counted.files[plugin.DATA_FILE]).words.sheetCount, { one: 'One', other: '{n}' });
});

test('a site that gives every text gets its own table to the letter, and the defaults given whole change nothing', async () => {
	const { files } = await load(await plugin(contextOf(), entryOf({ words: WORDS })));
	assert.ok(files[plugin.DATA_FILE].startsWith(`{"words":${JSON.stringify(WORDS)},`));
	const whole = await load(await plugin(contextOf(), entryOf({ words: { ...DEFAULT_WORDS } })));
	const none = await load(await plugin(contextOf(), entryOf({})));
	assert.deepEqual(whole, none);
});

test('every word key the shell uses is in the engine\'s list, and required', () => {
	const folder = path.join(SHARED, 'components', 'PrintEdition');
	// The icon and every file of the options step: one test holds the rule for all of them. The report
	// tool's words and the ready-made PDF's are the exception: only a site that shows that tool, or makes
	// PDFs, needs them, so they must be in the list, not required.
	const OPTIONAL = ['Studio/Diagnostics.jsx', 'Studio/ReadyPdf.jsx'];
	const keysOf = (files) => {
		const sources = files.map((file) => fs.readFileSync(path.join(folder, file), 'utf8')).join('\n');
		return [...sources.matchAll(/\bt\('([\w-]+)'/g)].map((match) => match[1]);
	};
	const studio = fs.readdirSync(path.join(folder, 'Studio')).filter((file) => /\.jsx?$/.test(file)).map((file) => `Studio/${file}`);
	const used = new Set([plugin.BUTTON_WORD, ...keysOf(['PrintButton.jsx', ...studio.filter((file) => !OPTIONAL.includes(file))])]);
	assert.ok(used.size > 1, 'the shell\'s keys were read');
	for (const key of used) assert.equal(KEYS[key]?.required, true, key);
	const optional = new Set(keysOf(OPTIONAL));
	assert.ok(optional.size > 1, 'the report tool\'s keys were read');
	for (const key of optional) assert.ok(KEYS[key], key);
});

test('the pdfs option is read by the command\'s own rules: the same verdict and sentence, and the browser gets false or { dir }', async () => {
	const { pdfsSettings } = await import('../../../scripts/lib/print/pdfsSite.mjs');
	const values = [
		undefined, false, true, { dir: 'files/pdf', paper: 'a4', preset: null, options: { ink: 'gray' } }, {},
		'yes', 1, null, [], { folder: 'pdf' }, { dir: '../up' }, { dir: '' }, { paper: 'legal' }, { preset: 'two words' },
		{ options: [] }, { options: { tone: 'dark' } }, { options: { paper: 'a4' } },
	];
	for (const value of values) {
		const label = JSON.stringify(value) ?? 'undefined';
		let command;
		try {
			command = { settings: pdfsSettings(value) };
		} catch (error) {
			command = { refused: error.message };
		}
		const options = value === undefined ? { words: WORDS } : { words: WORDS, pdfs: value };
		if (command.refused) {
			// The command adds what it did not do; the sentence before that is the plugin's whole message.
			const sentence = command.refused.replace(/ Nothing was printed\.$/, '');
			assert.match(sentence, /^The print plugin's pdfs option/, label);
			await assert.rejects(plugin(contextOf(), entryOf(options)), (error) => error.message === sentence, label);
			continue;
		}
		const given = await load(await plugin(contextOf(), entryOf(options)));
		const expected = command.settings === null ? false : { dir: command.settings.dir };
		assert.deepEqual(JSON.parse(given.files[plugin.DATA_FILE]).config.pdfs, expected, label);
	}
});

test('a list of the wrong type always stops the constructor', async () => {
	await assert.rejects(plugin(contextOf({ customFields: { forbiddenPrintDocPaths: '/docs/intro' } }), entryOf({ words: WORDS, onBadEntry: 'warn' })),
		/customFields\.forbiddenPrintDocPaths must be a list of page addresses/);
	await assert.rejects(plugin(contextOf({ customFields: { printEnabled: 'yes' } }), entryOf({ words: WORDS })), /printEnabled must be true or false/);
});

test('every entry must name a page of its kind that can print', () => {
	const pages = plugin.collectPages(ALL_CONTENT, rules.normalisePath);
	const settings = rules.readSettings({
		forbiddenPrintDocPaths: ['/docs/intro/', '/docs/lab/text', '/blog/a-post', '/second/alpha'],
		forbiddenPrintBlogPaths: ['/blog/a-post', '/docs/intro'],
		allowedPrintPagePaths: ['/an-mdx-page/', '/', '/no-page'],
	});
	assert.deepEqual(plugin.listProblems(settings, pages, rules), [
		"customFields.forbiddenPrintDocPaths: '/blog/a-post' names no doc",
		"customFields.forbiddenPrintBlogPaths: '/docs/intro' names no blog post",
		"customFields.allowedPrintPagePaths: '/' is a page written as a React component: only Markdown and MDX pages pass through the print wrapper, so it can never carry the icon",
		"customFields.allowedPrintPagePaths: '/no-page' names no standalone page",
	]);
	assert.deepEqual(pages.docsPluginIds, ['default', 'second']);
	assert.deepEqual(plugin.instanceProblems(['second'], pages.docsPluginIds), []);
	assert.match(plugin.instanceProblems(['secnd'], pages.docsPluginIds)[0], /'secnd' is the id of no docs plugin instance \(they are 'default', 'second'\)/);
});

test('a bad entry stops the build, or with onBadEntry: \'warn\' only warns; an unknown docs id always stops', async (t) => {
	const customFields = { forbiddenPrintDocPaths: ['/docs/gone'] };
	const stopping = await plugin(contextOf({ customFields }), entryOf({ words: WORDS }));
	await assert.rejects(load(stopping), /1 entry of the print lists[\s\S]*'\/docs\/gone' names no doc[\s\S]*onBadEntry: 'warn'/);
	const warnings = [];
	t.mock.method(console, 'warn', (line) => warnings.push(line));
	const warning = await plugin(contextOf({ customFields }), entryOf({ words: WORDS, onBadEntry: 'warn' }));
	const given = await load(warning);
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /^\[WARNING\] print plugin: 1 entry/);
	assert.notEqual(given.globalData, null, 'a warning still gives the browser its data');
	const unknownId = await plugin(contextOf(), entryOf({ words: WORDS, onBadEntry: 'warn', excludeDocsPlugins: ['secnd'] }));
	await assert.rejects(load(unknownId), /excludeDocsPlugins: 'secnd'/);
});

test('every page gets the settings and the icon\'s name; the engine\'s file gets the rest, with no path of this machine', async () => {
	const customFields = { printEnabled: true, forbiddenPrintDocPaths: ['/docs/intro'], allowedPrintPagePaths: ['/an-mdx-page'] };
	const options = { words: WORDS, excludeDocsPlugins: ['second'], forms: { video: false }, diagnostics: 'everyone' };
	const given = await load(await plugin(contextOf({ customFields }), entryOf(options)));
	assert.deepEqual(given.globalData, {
		settings: rules.readSettings(customFields, ['second']),
		label: WORDS[plugin.BUTTON_WORD],
		fetchEngine: 'idle',
	});
	const data = JSON.parse(given.files[plugin.DATA_FILE]);
	assert.deepEqual(data, {
		words: WORDS,
		config: { forms: { video: false }, defaults: {}, diagnostics: 'everyone', pdfs: false },
		site: { title: 'Lab site', url: 'https://site.test', baseUrl: '/', logo: { src: '/img/logo.svg', alt: 'Logo' } },
	});
	assert.equal(given.files[plugin.DATA_FILE].includes(os.homedir()), false);
	assert.equal(JSON.stringify(given.globalData).includes(os.homedir()), false);
});

test('the logo keeps an address with a scheme, takes the base URL on a site path, and may be absent', () => {
	const site = (logo, baseUrl = '/base/') => plugin.siteFacts({ title: 't', url: 'https://site.test', baseUrl, themeConfig: { navbar: { logo } } });
	assert.deepEqual(site({ src: 'img/a.svg' }).logo, { src: '/base/img/a.svg', alt: '' });
	assert.deepEqual(site({ src: '/img/a.svg', alt: 'A' }).logo, { src: '/base/img/a.svg', alt: 'A' });
	assert.equal(site({ src: 'https://cdn.test/a.svg' }).logo.src, 'https://cdn.test/a.svg');
	assert.equal(site(undefined).logo, null);
});

test('the plugin hands Docusaurus its theme folder and client module, and PrintEntry.jsx and engine.js read its name and file', async () => {
	const instance = await plugin(contextOf(), entryOf({ words: WORDS }));
	assert.equal(instance.name, plugin.PLUGIN_NAME);
	assert.equal(fs.existsSync(path.join(instance.getThemePath(), 'MDXContent', 'index.jsx')), true);
	assert.deepEqual(instance.getClientModules().map((file) => fs.existsSync(file)), [true, true]);
	assert.deepEqual(instance.getClientModules().map((file) => path.basename(file)), ['holdClient.js', 'client.js'], 'the hold of the width listeners first, by default');
	const unheld = await plugin(contextOf(), entryOf({ words: WORDS, holdWidthListeners: false }));
	assert.deepEqual(unheld.getClientModules().map((file) => path.basename(file)), ['client.js']);
	assert.throws(() => plugin.readOptions(entryOf({ holdWidthListeners: 'yes' })), /option holdWidthListeners must be true or false/);
	const entry = fs.readFileSync(path.join(SHARED, 'components', 'PrintEdition', 'PrintEntry.jsx'), 'utf8');
	assert.match(entry, new RegExp(`const PLUGIN_NAME = '${plugin.PLUGIN_NAME}';`), 'PrintEntry.jsx reads the global data under the plugin\'s name');
	const engine = fs.readFileSync(path.join(SHARED, 'components', 'PrintEdition', 'engine.js'), 'utf8');
	assert.ok(engine.includes(`from '@generated/${plugin.PLUGIN_NAME}/default/${plugin.DATA_FILE}';`), 'engine.js imports the file the plugin writes');
});

test('the options step\'s stylesheet and the edition\'s are left out of the one file every page loads, and nothing else is', async () => {
	const instance = await plugin(contextOf(), entryOf({ words: WORDS }));
	const styles = () => ({ name: 'styles', type: 'css/mini-extract', chunks: 'all', enforce: true, priority: 50 });
	const browser = { optimization: { splitChunks: { cacheGroups: { common: { name: 'common' }, styles: styles() } } } };
	const added = instance.configureWebpack(browser, false);
	assert.deepEqual(Object.keys(added.optimization.splitChunks.cacheGroups), ['styles'], 'only the styles group is touched');
	assert.deepEqual(Object.keys(added.optimization.splitChunks.cacheGroups.styles), ['test'], 'and only its test: Docusaurus merges the rest in');
	const { test: takes } = added.optimization.splitChunks.cacheGroups.styles;
	assert.ok(takes instanceof RegExp, 'a regular expression: webpack and Rspack both read it against the stylesheet\'s path');
	const step = fs.readdirSync(path.join(SHARED, 'components', 'PrintEdition', 'Studio')).filter((name) => name.endsWith('.css'));
	assert.ok(step.length >= 1, 'the step has a stylesheet of its own');
	for (const name of step) assert.equal(takes.test(path.join(SHARED, 'components', 'PrintEdition', 'Studio', name)), false, `${name} stays with the step's chunk`);
	assert.equal(takes.test('C:\\site\\shared\\components\\PrintEdition\\Studio\\styles.module.css'), false, 'on Windows paths too');
	assert.equal(takes.test(path.join(SHARED, 'css', EDITION_STYLES)), false, `${EDITION_STYLES} stays with the engine's chunk`);
	assert.equal(takes.test(`C:\\site\\shared\\css\\${EDITION_STYLES}`), false, 'on Windows paths too');
	for (const other of ['shared/css/shared.scss', 'shared/css/custom.scss', 'shared/css/_print.scss', 'shared/css/print/_button.scss', 'shared/components/PrintEdition/styles.module.css', 'shared/components/Studio/x.css', 'src/css/custom.scss', 'src/css/print-edition.css', 'node_modules/infima/dist/css/default/default.css']) {
		assert.equal(takes.test(path.join('/site', other)), true, `${other} stays in the one file`);
	}
	// Nothing is added where there is no such group to refine: the server's bundle, another way of gathering styles.
	assert.deepEqual(instance.configureWebpack(browser, true), {});
	assert.deepEqual(instance.configureWebpack({ optimization: { splitChunks: false } }, false), {});
	assert.deepEqual(instance.configureWebpack({ optimization: { splitChunks: { cacheGroups: {} } } }, false), {});
	assert.deepEqual(instance.configureWebpack({ optimization: { splitChunks: { cacheGroups: { styles: { ...styles(), type: 'css' } } } } }, false), {});
	assert.deepEqual(instance.configureWebpack({ optimization: { splitChunks: { cacheGroups: { styles: { ...styles(), test: /x/ } } } } }, false), {}, 'a group that has a test already is left as it is');
	assert.deepEqual(instance.configureWebpack({}, false), {});
});

test('_print.scss keeps only the icon\'s partial; the edition\'s stylesheet, which engine.js imports, reads every other one in _print.scss\'s order', () => {
	const print = fs.readFileSync(path.join(SHARED, 'css', '_print.scss'), 'utf8');
	const edition = fs.readFileSync(path.join(SHARED, 'css', EDITION_STYLES), 'utf8');
	assert.deepEqual(usesOf(print), [ICON_PARTIAL], 'the stylesheet every page loads holds the icon\'s rules alone');
	const listed = [...print.matchAll(/^\s+print\/_([\w-]+)\.scss\s/gm)].map((match) => `print/${match[1]}`);
	assert.ok(listed.length > 10 && listed.at(-1) === ICON_PARTIAL, `_print.scss lists the partials, the icon's last (${listed.join(', ')})`);
	assert.deepEqual(usesOf(edition), listed.slice(0, -1), 'the edition reads the others in the listed order');
	for (const name of fs.readdirSync(path.join(SHARED, 'css', 'print'))) {
		assert.ok(listed.includes(`print/${name.replace(/^_/, '').replace(/\.scss$/, '')}`), `${name} is in _print.scss's list`);
	}
	const engine = fs.readFileSync(path.join(SHARED, 'components', 'PrintEdition', 'engine.js'), 'utf8');
	assert.match(engine, new RegExp(`^import '\\.\\./\\.\\./css/${EDITION_STYLES.replace('.', '\\.')}';$`, 'm'), 'engine.js imports the edition\'s stylesheet');
	// A chunk's stylesheet joins <head> when the chunk is asked for: the icon asks for the engine first, so the
	// step's stylesheet follows the edition's, as it followed the one file before (a tie of weight between the
	// two, .pe-studio * against .pe-preview-field, is decided by that place).
	const button = fs.readFileSync(path.join(SHARED, 'components', 'PrintEdition', 'PrintButton.jsx'), 'utf8');
	const [, warm = ''] = /function warm\(\) \{([\s\S]*?)\n\t\}/.exec(button) ?? [];
	assert.ok(warm.includes('importStudio()') && warm.indexOf('load()') !== -1 && warm.indexOf('load()') < warm.indexOf('importStudio()'), 'warm() asks for the engine before the step');
	assert.ok(button.includes('Promise.all([load(), importStudio()])'), 'and so does a click');
});

test('fetchEngine: \'idle\' unless the site says \'icon\', and every page is given it', async () => {
	assert.equal(plugin.DEFAULT_OPTIONS.fetchEngine, 'idle');
	assert.equal(plugin.readOptions(entryOf({ fetchEngine: 'icon' })).fetchEngine, 'icon');
	assert.equal(plugin.readOptions(entryOf({ fetchEngine: 'idle' })).fetchEngine, 'idle');
	const { FETCH_ENGINE } = await import('../../../components/PrintEdition/loader.js');
	assert.deepEqual(Object.values(FETCH_ENGINE).sort(), ['icon', 'idle'], 'the loader knows the same two values');
	for (const fetchEngine of ['idle', 'icon']) {
		const given = await load(await plugin(contextOf(), entryOf({ words: WORDS, fetchEngine })));
		assert.equal(given.globalData.fetchEngine, fetchEngine);
		assert.equal(JSON.parse(given.files[plugin.DATA_FILE]).config.fetchEngine, undefined, 'the engine\'s file does not need it');
	}
	const entry = fs.readFileSync(path.join(SHARED, 'components', 'PrintEdition', 'PrintEntry.jsx'), 'utf8');
	assert.match(entry, /showPage\(page, fetchEngine\)/, 'PrintEntry.jsx hands it to the loader');
});
