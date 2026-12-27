/**
 * shared/plugins/print — the print edition's Docusaurus plugin: the print icon on the title line of every
 * printable page, a check of the site's print lists against its real pages, and an engine
 * (shared/lib/print) that the browser fetches only on a printable page.
 *
 * WHAT IT DOES
 *   - Theme (getThemePath): theme/MDXContent wraps theme-classic's MDXContent. On a printable page
 *     (shared/components/PrintEdition/rules.js) its entry (PrintEntry.jsx) draws the icon (PrintButton.jsx)
 *     and mounts the tone bridge (ToneBridge.jsx); anywhere else it renders exactly what it wraps. Only real
 *     theme components live in theme/: Docusaurus makes every file there an @theme/ alias.
 *   - Client module (getClientModules): client.js tells the shell's loader
 *     (shared/components/PrintEdition/loader.js) about every page view; the loader fetches the engine
 *     when the browser is idle after a printable page is shown, or at once when the pointer or the focus
 *     reaches the icon. A print before that is the browser's plain print.
 *   - Checks, each of which stops `npm start` and `npm run build` with a message:
 *       its place (orderProblem): the LAST entry of the config's `plugins`, with no `themes` key. Theme
 *         files resolve later-wins, so an entry after it (theme-mermaid, say) could replace its wrapper
 *         or its Mermaid follower without an error. Docusaurus shows a plugin no other plugin, so the rule
 *         is "last", not "after every entry that has a theme";
 *       the options (readOptions) and the words (missingWords): every word the engine's KEYS
 *         (shared/lib/print/words.js, loaded with a dynamic import) marks required;
 *       the lists (listProblems), in allContentLoaded, which sees every doc, post and page with its kind
 *         and plugin id: an entry that names no page of its kind, or a React page in allowedPrintPagePaths
 *         (it can never carry the icon). With onBadEntry: 'warn' such an entry only warns. A list of the
 *         wrong type, and an excludeDocsPlugins id that no docs instance has (instanceProblems), always stop.
 *   - What the browser is given:
 *       on every page, as global data (usePluginData('print')): the rules' settings (rules.js >
 *         readSettings) and the icon's accessible name, the one word every page needs, and fetchEngine;
 *       with the engine only (a lazy chunk, fetched on printable pages): every word, the options and
 *         the site's title, address and mark, in .docusaurus/print/default/edition.json (DATA_FILE),
 *         which shared/components/PrintEdition/engine.js imports;
 *       pdf.js, for the embedded-document form, only where the site has it: .docusaurus/print/default/
 *         pdfjs.js (PDFJS_FILE, written by pdfjsModule) exports a function that fetches pdf.js as a chunk
 *         of its own ("print-pdfjs") with its worker, as the PDF viewer does, or null. It is offered
 *         when pdfjs-dist resolves from the site, the config names pdfjsWorkerPlugin() (which serves the
 *         worker, from the same pdfjs-dist) and DOCUSAURUS_SHARED_PRINT_PDFJS is not 'off' (PDFJS_SWITCH:
 *         a build with pdf.js hidden from the plugin, to see a site without it). engine.js > load('pdfjs')
 *         answers what it gives; nothing of pdf.js is fetched before that.
 *     None of them holds a path of this machine.
 *   - The options step's stylesheet stays with the options step (configureWebpack > lazyStyles):
 *     Docusaurus gathers every stylesheet of a site, those of lazy chunks included, into the one file every
 *     page loads. The step's own (shared/components/PrintEdition/Studio/) is left out of that file, so it
 *     is fetched with the step's chunk, when a reader reaches the icon, and no other page pays for it. The
 *     edition's (shared/css/print-edition.scss, which engine.js imports) likewise goes with the engine's chunk.
 *
 * OPTIONS (a site's docusaurus.config.js: printPlugin({ … }) from shared/wiring/index.cjs. The helper
 * hands them over as a function: Docusaurus writes every plugin's options into the main bundle of every
 * page, and JSON leaves a function out, so the words reach the browser only with the engine)
 *   words               the site's words, require('./src/print/words.js'): { key: 'text' | { one, other } }
 *   excludeDocsPlugins  ids of docs plugin instances whose docs never print (a second docs section); []
 *   forms               { <form id>: false } turns a paper form off (the element keeps the plain rules); {}
 *   defaults            the site's own default options (shared/lib/print/options.js keys); {}
 *   diagnostics         who gets the report tool: 'owner' (Option/Alt+click on the icon), 'everyone', false;
 *                       'owner'
 *   pdfs                whether ready-made PDFs are made for the site's pages (shared:print-pdfs, after the
 *                       build): false, true, or { dir, paper, preset, options }, read by the same rules as the
 *                       command's (shared/lib/print/pdfs.js > readPdfs) once that module is loaded; the
 *                       browser gets false or { dir } (clientPdfs), for the options step's link; false
 *   onBadEntry          'error' (stop) or 'warn', for a list entry that matches no page that can print; 'error'
 *   holdWidthListeners  whether the page's window-size listeners are held while it prints (holdClient.js, a client
 *                       module listed before client.js; shared/lib/print/hold.js); true
 *   fetchEngine         when a printable page fetches the engine (loader.js): 'idle', or 'icon' (only once the pointer
 *                       or the focus reaches the icon; a print before that is the browser's plain print); 'idle'
 *   An unknown option or a value of the wrong kind stops the build with a message naming it.
 *
 * HOW TO CHANGE IT
 *   A check: orderProblem, readOptions (OPTION_RULES, DEFAULT_OPTIONS), missingWords, settingsProblems,
 *   listProblems, instanceProblems. When pdf.js is offered: pdfjsOffer; the module: pdfjsModule. Which
 *   stylesheets stay out of the site's one file: NOT_LAZY_STYLES (the step's folder and the edition's file; keep
 *   it a regular expression, which webpack and Rspack both take). What
 *   the browser gets: the setGlobalData and createData calls in allContentLoaded; the global data reaches
 *   every page, so keep it to what the icon needs. The plugin's name is what usePluginData() takes in
 *   PrintEntry.jsx and the folder engine.js imports DATA_FILE from: rename all three together
 *   (__tests__/plugin.test.mjs compares them). Tests: __tests__/ (`npm run test:shared`).
 *   After an edit here, restart `npm start`: the dev server does not watch this file, and saving
 *   docusaurus.config.js reloads the site but keeps the old plugin. A new build takes it.
 */

const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const pdfjsWorker = require('../pdfjs-worker/index.js');

/** Name of this plugin = the key of usePluginData() and the folder of its generated data. */
const PLUGIN_NAME = 'print';

/** The generated file the engine's chunk imports (.docusaurus/<name>/default/<file>). */
const DATA_FILE = 'edition.json';

/** The generated module that offers pdf.js to the engine, or null (pdfjsModule), beside DATA_FILE. */
const PDFJS_FILE = 'pdfjs.js';

/** The environment switch that hides pdf.js from the plugin when it is 'off'. */
const PDFJS_SWITCH = 'DOCUSAURUS_SHARED_PRINT_PDFJS';

/** The worker plugin's entry, which a site's config names as pdfjsWorkerPlugin(). */
const WORKER_PLUGIN_FILE = path.join(__dirname, '..', 'pdfjs-worker', 'index.js');

/** The word every page carries: the icon's accessible name. */
const BUTTON_WORD = 'button';

/** The plugin folder's theme components and its client module. */
const THEME_FOLDER = 'theme';
const CLIENT_MODULE = 'client.js';
const HOLD_MODULE = 'holdClient.js';

/**
 * Every stylesheet but those of the two lazy chunks: the test the site's one-file group of stylesheets is given
 * (lazyStyles). A path with the options step's folder in it, or the edition's stylesheet (engine.js imports it),
 * does not match; every other one does.
 */
const NOT_LAZY_STYLES = /^(?!.*[\\/](?:components[\\/]PrintEdition[\\/]Studio[\\/]|css[\\/]print-edition\.scss))/;

/** The group Docusaurus puts every stylesheet in (its webpack/base.js: cacheGroups.styles), and its type. */
const STYLES_GROUP = 'styles';
const STYLES_TYPE = 'css/mini-extract';

/** The content plugins whose pages the lists name, as allContent keys them. */
const DOCS_PLUGIN = 'docusaurus-plugin-content-docs';
const BLOG_PLUGIN = 'docusaurus-plugin-content-blog';
const PAGES_PLUGIN = 'docusaurus-plugin-content-pages';

/** The id Docusaurus gives a plugin instance the config does not name: one print plugin per site. */
const DEFAULT_ID = 'default';

/** The options and their defaults (see OPTIONS in the header). */
const DEFAULT_OPTIONS = Object.freeze({
	words: {},
	excludeDocsPlugins: [],
	forms: {},
	defaults: {},
	diagnostics: 'owner',
	pdfs: false,
	onBadEntry: 'error',
	holdWidthListeners: true,
	fetchEngine: 'idle',
});

/** A plain object: {} or { a: 1 }, not an array or null. */
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A list of strings. */
const isListOfText = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');

/** For each option: the test its value must pass, and what the message says it must be. */
const OPTION_RULES = Object.freeze({
	words: [isObject, 'an object, the site\'s words file'],
	excludeDocsPlugins: [isListOfText, 'a list of docs plugin ids'],
	forms: [(value) => isObject(value) && Object.values(value).every((on) => typeof on === 'boolean'), 'an object of form ids set to true or false'],
	defaults: [isObject, 'an object of option values'],
	diagnostics: [(value) => ['owner', 'everyone', false].includes(value), '\'owner\', \'everyone\' or false'],
	// Any value passes here: the ready-made PDFs' own rules read it in printPlugin (readPdfs), the ones
	// shared:print-pdfs applies, so the two never differ.
	pdfs: [() => true, 'read by shared/lib/print/pdfs.js > readPdfs'],
	onBadEntry: [(value) => ['error', 'warn'].includes(value), '\'error\' or \'warn\''],
	holdWidthListeners: [(value) => typeof value === 'boolean', 'true or false'],
	fetchEngine: [(value) => ['idle', 'icon'].includes(value), '\'idle\' or \'icon\''],
});

/**
 * The options with the defaults filled in. `entry` is what Docusaurus passes: { options, id }, where
 * options is printPlugin()'s function. Anything else stops the build with a message naming it.
 */
function readOptions(entry = {}) {
	if (typeof entry.options !== 'function') {
		throw new Error(`${PLUGIN_NAME} plugin: name it in plugins as printPlugin({ … }) from shared/wiring/index.cjs, which hands the options over as a function.`);
	}
	if (entry.id !== undefined && entry.id !== DEFAULT_ID) {
		throw new Error(`${PLUGIN_NAME} plugin: a site has one print plugin, without an id (got id ${JSON.stringify(entry.id)}).`);
	}
	const given = entry.options() ?? {};
	if (!isObject(given)) throw new Error(`${PLUGIN_NAME} plugin: printPlugin() takes one object of options; got ${JSON.stringify(given)}.`);
	const read = { ...DEFAULT_OPTIONS };
	for (const [name, value] of Object.entries(given)) {
		if (!(name in OPTION_RULES)) {
			throw new Error(`${PLUGIN_NAME} plugin: unknown option ${name} (the options are ${Object.keys(OPTION_RULES).join(', ')}).`);
		}
		const [passes, shape] = OPTION_RULES[name];
		if (value === undefined) continue;
		if (!passes(value)) throw new Error(`${PLUGIN_NAME} plugin: option ${name} must be ${shape}; got ${JSON.stringify(value)}.`);
		read[name] = value;
	}
	return Object.freeze(read);
}

/** The module name of a config entry ('name' or ['name', options]), or null for a function entry. */
function entryName(entry) {
	if (typeof entry === 'string') return entry;
	return Array.isArray(entry) && typeof entry[0] === 'string' ? entry[0] : null;
}

/** How an entry reads in a message. */
function describeEntry(entry) {
	const name = entryName(entry);
	return name === null ? 'a plugin given as a function' : `'${name}'`;
}

/** A test of a config entry: whether its name resolves, from the config's folder as Docusaurus resolves it, to `file`. */
function resolvesTo(siteConfigPath, file) {
	const resolveFromConfig = createRequire(siteConfigPath).resolve;
	const target = fs.realpathSync(file);
	return (entry) => {
		const name = entryName(entry);
		try {
			return name !== null && fs.realpathSync(resolveFromConfig(name)) === target;
		} catch {
			return false;
		}
	};
}

/**
 * What is wrong with the plugin's place in the config, or null. Its entry is the one whose name
 * resolves, from the config's folder as Docusaurus resolves it, to this file. An entry it cannot find
 * (a function entry) is not checked.
 */
function orderProblem(siteConfig, siteConfigPath, ownFile = __filename) {
	const plugins = (siteConfig.plugins ?? []).filter(Boolean);
	const index = plugins.findIndex(resolvesTo(siteConfigPath, ownFile));
	if (index === -1) return null;
	const after = plugins.slice(index + 1).map(describeEntry);
	const themes = (siteConfig.themes ?? []).filter(Boolean).map(describeEntry);
	if (after.length === 0 && themes.length === 0) return null;
	const followers = [
		...(after.length > 0 ? [`${after.join(', ')} after it in plugins`] : []),
		...(themes.length > 0 ? [`${themes.join(', ')} in themes, which load after every plugin`] : []),
	].join(', and ');
	return `${PLUGIN_NAME} plugin: printPlugin() must be the last entry of plugins in docusaurus.config.js, but the config has ${followers}. `
		+ 'Theme files resolve later-wins, so an entry after it can replace the print wrapper or its Mermaid follower without an error. '
		+ `Move printPlugin() to the end of plugins${themes.length > 0 ? ' and those themes into plugins, before it' : ''}.`;
}

/** Whether a word can stand for its key: text, or { one, other } for a key with plural forms. */
function usableWord(word, plural) {
	const text = (value) => typeof value === 'string' && value.trim() !== '';
	return plural ? isObject(word) && text(word.one) && text(word.other) : text(word);
}

/** The required keys of the engine's KEYS that the site's words do not give, each with what it needs. */
function missingWords(words, keys) {
	return Object.entries(keys)
		.filter(([key, spec]) => spec.required && !usableWord(words[key], spec.plural))
		.map(([key, spec]) => `${key} (${spec.plural ? '{ one, other }' : 'text'}: ${spec.purpose})`);
}

/** Every doc, post and standalone page the site has, by normalised permalink, and the docs plugin ids. */
function collectPages(allContent, normalisePath) {
	const docsInstances = allContent[DOCS_PLUGIN] ?? {};
	const pages = { doc: new Set(), post: new Set(), page: new Map(), docsPluginIds: Object.keys(docsInstances) };
	for (const instance of Object.values(docsInstances)) {
		for (const version of instance?.loadedVersions ?? []) {
			for (const doc of version.docs) pages.doc.add(normalisePath(doc.permalink));
		}
	}
	for (const instance of Object.values(allContent[BLOG_PLUGIN] ?? {})) {
		for (const post of instance?.blogPosts ?? []) pages.post.add(normalisePath(post.metadata.permalink));
	}
	for (const instance of Object.values(allContent[PAGES_PLUGIN] ?? {})) {
		for (const page of instance ?? []) pages.page.set(normalisePath(page.permalink), page.type);
	}
	return pages;
}

/** Lists of the wrong type in customFields (these always stop the build). */
function settingsProblems(customFields, rules) {
	const problems = Object.values(rules.LIST_OF_KIND)
		.filter((key) => customFields[key] !== undefined && !isListOfText(customFields[key]))
		.map((key) => `customFields.${key} must be a list of page addresses`);
	if (customFields.printEnabled !== undefined && typeof customFields.printEnabled !== 'boolean') {
		problems.push('customFields.printEnabled must be true or false');
	}
	return problems;
}

/** Each list entry that matches no page of its kind that can print. */
function listProblems(settings, pages, rules) {
	const { KIND, LIST_OF_KIND, PAGE_TYPE, normalisePath } = rules;
	const problems = [];
	const each = (kind, check) => {
		for (const entry of settings[LIST_OF_KIND[kind]]) {
			const problem = check(normalisePath(entry));
			if (problem) problems.push(`customFields.${LIST_OF_KIND[kind]}: '${entry}' ${problem}`);
		}
	};
	each(KIND.doc, (address) => (pages.doc.has(address) ? null : 'names no doc'));
	each(KIND.post, (address) => (pages.post.has(address) ? null : 'names no blog post'));
	each(KIND.page, (address) => {
		const type = pages.page.get(address);
		if (type === undefined) return 'names no standalone page';
		if (type !== PAGE_TYPE.mdx) return 'is a page written as a React component: only Markdown and MDX pages pass through the print wrapper, so it can never carry the icon';
		return null;
	});
	return problems;
}

/** Each excludeDocsPlugins id that no docs plugin instance has. */
function instanceProblems(excludeDocsPlugins, docsPluginIds) {
	const known = docsPluginIds.map((id) => `'${id}'`).join(', ');
	return excludeDocsPlugins
		.filter((id) => !docsPluginIds.includes(id))
		.map((id) => `option excludeDocsPlugins: '${id}' is the id of no docs plugin instance (they are ${known})`);
}

/** A logo's src as the page uses it: an address with a scheme stays; a site path gets the base URL. */
function withBaseUrl(src, baseUrl) {
	return /^([a-z][a-z\d+.-]*:)?\/\//i.test(src) ? src : `${baseUrl}${src.replace(/^\//, '')}`;
}

/** The site facts the engine prints (SPEC 5.2 env.site, less what the page itself knows: buildId, lang). */
function siteFacts(siteConfig) {
	const logo = siteConfig.themeConfig?.navbar?.logo;
	return {
		title: siteConfig.title,
		url: siteConfig.url,
		baseUrl: siteConfig.baseUrl,
		logo: logo?.src ? { src: withBaseUrl(logo.src, siteConfig.baseUrl), alt: logo.alt ?? '' } : null,
	};
}

/**
 * Whether the engine is offered pdf.js: { offered: true, version, workerUrl }, or { offered: false, why }.
 * `context` is Docusaurus's (siteDir, baseUrl, siteConfig, siteConfigPath); `env` the process's environment.
 */
function pdfjsOffer(context, env = process.env) {
	if (env[PDFJS_SWITCH] === 'off') return { offered: false, why: `${PDFJS_SWITCH} is off` };
	if (typeof context.siteDir !== 'string') return { offered: false, why: 'no site folder was given' };
	let found;
	try {
		found = pdfjsWorker.resolvePdfjs(context.siteDir);
	} catch {
		return { offered: false, why: 'the site has no pdfjs-dist' };
	}
	const plugins = (context.siteConfig.plugins ?? []).filter(Boolean);
	if (!plugins.some(resolvesTo(context.siteConfigPath, WORKER_PLUGIN_FILE))) {
		return { offered: false, why: 'the config does not name pdfjsWorkerPlugin(), which serves the worker pdf.js needs' };
	}
	// The worker must be the one of the very pdfjs-dist the page loads: pdf.js refuses any other version.
	const served = pdfjsWorker.resolvePdfjs();
	if (served.buildDir !== found.buildDir) {
		return { offered: false, why: `the worker plugin serves pdfjs-dist ${served.version}, the site resolves ${found.version}` };
	}
	return { offered: true, version: found.version, workerUrl: pdfjsWorker.workerUrlFor(context.baseUrl ?? '/', found.version) };
}

/** The text of PDFJS_FILE for an offer (pdfjsOffer). */
function pdfjsModule(offer) {
	const by = `// Written by the print plugin (shared/plugins/print/index.js > pdfjsModule) for engine.js > load('pdfjs').`;
	if (!offer.offered) return `${by}\n// pdf.js is not offered: ${offer.why}. load('pdfjs') answers null.\nexport default null;\n`;
	return [
		by,
		`// pdfjs-dist ${offer.version}: a chunk of its own, fetched on the first call; its worker is the site's (pdfjsWorkerPlugin()).`,
		'export default function loadPdfjs() {',
		`\treturn import(/* webpackChunkName: "print-pdfjs" */ 'pdfjs-dist').then((module) => {`,
		'\t\tconst pdfjs = module.GlobalWorkerOptions ? module : module.default;',
		`\t\tif (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = ${JSON.stringify(offer.workerUrl)};`,
		'\t\treturn pdfjs;',
		'\t});',
		'}',
		'',
	].join('\n');
}

/**
 * What the plugin adds to the browser's bundle configuration: the one-file group of stylesheets takes every
 * stylesheet but the options step's and the edition's, which then go where their chunks go. Nothing is added where the
 * configuration has no such group (the server's bundle, a Docusaurus that gathers its styles another way):
 * the stylesheet is then gathered as the site gathers it, which costs bytes and breaks nothing.
 */
function lazyStyles(config, isServer) {
	const groups = config && config.optimization && config.optimization.splitChunks ? config.optimization.splitChunks.cacheGroups : null;
	const group = groups ? groups[STYLES_GROUP] : null;
	if (isServer || !group || group.type !== STYLES_TYPE || group.test !== undefined) return {};
	return { optimization: { splitChunks: { cacheGroups: { [STYLES_GROUP]: { test: NOT_LAZY_STYLES } } } } };
}

async function printPlugin(context, entry) {
	const options = readOptions(entry);
	const misplaced = orderProblem(context.siteConfig, context.siteConfigPath);
	if (misplaced) throw new Error(misplaced);
	// ES modules, hence import(): the engine's word list, the shell's rules, the ready-made PDFs' rules.
	const [{ KEYS }, rules, pdfsRules] = await Promise.all([import('../../lib/print/words.js'), import('../../components/PrintEdition/rules.js'), import('../../lib/print/pdfs.js')]);
	const pdfs = pdfsRules.readPdfs(options.pdfs);
	if (pdfs.problem) throw new Error(pdfs.problem);
	const missing = missingWords(options.words, KEYS);
	if (missing.length > 0) {
		throw new Error(`${PLUGIN_NAME} plugin: the words option lacks ${missing.length} required word(s), from the site's words file (printPlugin({ words: require('./src/print/words.js') })):\n  ${missing.join('\n  ')}`);
	}
	const customFields = context.siteConfig.customFields ?? {};
	const wrongTypes = settingsProblems(customFields, rules);
	if (wrongTypes.length > 0) throw new Error(`${PLUGIN_NAME} plugin: ${wrongTypes.join('; ')}.`);
	const settings = rules.readSettings(customFields, options.excludeDocsPlugins);
	const pdfjs = pdfjsOffer(context);
	if (!pdfjs.offered && pdfjs.why.startsWith('the worker plugin')) console.warn(`[WARNING] ${PLUGIN_NAME} plugin: pdf.js is not offered to the print edition: ${pdfjs.why}.`);

	return {
		name: PLUGIN_NAME,

		getThemePath() {
			return path.join(__dirname, THEME_FOLDER);
		},

		getClientModules() {
			return [...(options.holdWidthListeners ? [HOLD_MODULE] : []), CLIENT_MODULE].map((file) => path.join(__dirname, file));
		},

		configureWebpack(config, isServer) {
			return lazyStyles(config, isServer);
		},

		async allContentLoaded({ allContent, actions }) {
			const pages = collectPages(allContent, rules.normalisePath);
			const unknownIds = instanceProblems(options.excludeDocsPlugins, pages.docsPluginIds);
			if (unknownIds.length > 0) throw new Error(`${PLUGIN_NAME} plugin: ${unknownIds.join('; ')}.`);
			const problems = listProblems(settings, pages, rules);
			if (problems.length > 0) {
				const count = problems.length === 1 ? '1 entry' : `${problems.length} entries`;
				const report = `${PLUGIN_NAME} plugin: ${count} of the print lists in customFields (docusaurus.config.js) match no page that can print:\n  ${problems.join('\n  ')}`;
				if (options.onBadEntry === 'error') throw new Error(`${report}\n(printPlugin({ onBadEntry: 'warn' }) turns this into a warning.)`);
				console.warn(`[WARNING] ${report}`);
			}
			actions.setGlobalData({ settings, label: options.words[BUTTON_WORD], fetchEngine: options.fetchEngine });
			const { forms, defaults, diagnostics } = options;
			const config = { forms, defaults, diagnostics, pdfs: pdfsRules.clientPdfs(pdfs.settings) };
			await actions.createData(DATA_FILE, JSON.stringify({ words: options.words, config, site: siteFacts(context.siteConfig) }));
			await actions.createData(PDFJS_FILE, pdfjsModule(pdfjs));
		},
	};
}

module.exports = printPlugin;
Object.assign(module.exports, {
	PLUGIN_NAME,
	DATA_FILE,
	PDFJS_FILE,
	PDFJS_SWITCH,
	BUTTON_WORD,
	DEFAULT_OPTIONS,
	readOptions,
	orderProblem,
	missingWords,
	collectPages,
	settingsProblems,
	listProblems,
	instanceProblems,
	siteFacts,
	pdfjsOffer,
	pdfjsModule,
	lazyStyles,
	NOT_LAZY_STYLES,
});
