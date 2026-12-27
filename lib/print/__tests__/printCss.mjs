/**
 * printCss.mjs: the partials of the print stylesheet (shared/css/print/) read as rules, for the tests that hold one
 * rule against another without a browser. rulesOf() gives a partial's rules one selector at a time, each as it is
 * written; rulesIn() the same of any text; said() the value a rule gives a property; weight() what a selector weighs;
 * notsOf() every :not(), letGo() the selectors one lets go, bareLists() those that hold a list of their own. And
 * siteTools(): the stylesheet as a site's development server has it and as a site's build makes it, by the site's own
 * tools. It is no test itself: printCss.test.mjs has its tests.
 *
 *   A list of selectors is cut at its own commas alone: one inside :is(), :not(), an attribute's brackets or quotes
 *   belongs to the selector it stands in, and so does a `;` in quotes. (Cut at every comma, `pre:not(.a pre, .b)` came
 *   as `pre:not(.a pre` and `.b)`, and a test that asked for the rule by its selector, or for what it weighs, got neither.)
 *   A selector weighs as in a browser: ids, then classes, attributes and pseudo-classes, then names and
 *   pseudo-elements; :is(), :not() and :has() as the heaviest of the selectors they hold, :where() nothing. So
 *   `:not(.a, .b)` and `:not(:is(.a, .b))` weigh one class, and the chain `:not(.a):not(.b)` two.
 *
 *   The tools are no packages this folder leans on: they come with the site's Docusaurus, and are looked for from there, as
 *   its own packages find them. A test that needs one that is not found (this folder by itself) names it and is skipped.
 *   What the three steps do, with the settings a Docusaurus build gives them (its bundler package, minification.js), was
 *   held against a built site: the same stylesheet to the byte.
 *
 * HOW TO CHANGE IT
 *   It knows plain rules: of rules nested in another it reads the innermost, with their heads as they are written, so
 *   an `&` stands in them and weighs nothing. A selector it cannot weigh throws; :nth-child(... of ...) is weighed
 *   without what stands behind its `of`. A test that needs more of the cascade than this belongs on a real page, or to
 *   cascade.mjs. Another version of Docusaurus with other settings for its CSS minimizers: CLEANED below.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { plain, selectorsOf } from './styleBlocks.mjs';

const FOLDER = new URL('../../../css/print/', import.meta.url);

/** The partials' file names. */
export const PARTIALS = readdirSync(FOLDER).filter((name) => name.endsWith('.scss'));

/** A head with the block behind it that holds no other; a sign in quotes is a word (an attribute's value may hold a `;`). */
const RULE = /((?:[^{};'"]|'[^']*'|"[^"]*")+)\{((?:[^{}'"]|'[^']*'|"[^"]*")*)\}/g;

/** The rules of a stylesheet's text: { selector, body }, one for each selector of a list; comments and @-rules' heads left out. */
export function rulesIn(text) {
	const rules = [];
	for (const [, list, body] of plain(text).matchAll(RULE)) for (const selector of selectorsOf(list)) rules.push({ selector, body });
	return rules;
}

/** The rules of a partial, as rulesIn() gives them. */
export function rulesOf(name) {
	return rulesIn(readFileSync(new URL(name, FOLDER), 'utf8'));
}

/** One piece of a selector: an id; a class or an attribute; a pseudo-class or -element, up to the bracket it may open; a name; what joins two of them. */
const PIECES = [
	['id', /#[\w-]+/y],
	['class', /\.[\w-]+|\[(?:[^\]'"]|'[^']*'|"[^"]*")*\]/y],
	['pseudo', /(::?)([\w-]+)/y],
	['name', /[a-zA-Z][\w-]*/y],
	['joint', /[\s>+~*&]+/y],
];

/** The pseudo-elements that may be written with one colon. */
const OLD_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);

/** Where the bracket that opens at `from` is closed again; the text's end where it is not. Brackets in quotes count for nothing. */
function closedAt(text, from) {
	let depth = 0;
	let quote = '';
	for (let at = from; at < text.length; at += 1) {
		const char = text[at];
		if (quote) quote = char === quote ? '' : quote;
		else if (char === '"' || char === '\'') quote = char;
		else if (char === '(') depth += 1;
		else if (char === ')') depth -= 1;
		if (depth === 0) return at;
	}
	return text.length;
}

/** Every `:not(...)` of a selector or of a stylesheet's text, one in another too: { before (what stands before it), held (the selectors it holds), written }. */
export function notsOf(text) {
	const css = plain(text);
	const found = [];
	for (let at = css.indexOf(':not('); at >= 0; at = css.indexOf(':not(', at + 1)) {
		const end = closedAt(css, at + 4);
		found.push({ before: css.slice(0, at), held: selectorsOf(css.slice(at + 5, end)), written: css.slice(at, end + 1).replace(/\s+/g, ' ') });
	}
	return found;
}

/** Those of them that hold a list of their own, as they are written, in whatever rule or @-rule they stand: `:not(.a, .b)`, and not `:not(:is(.a, .b))`. */
export const bareLists = (text) => notsOf(text).filter(({ held }) => held.length > 1).map(({ written }) => written);

/** The selectors that a :not() lets go, with the :is() taken off that a list in one stands in (print-css-built.test.mjs says why it does), or the :where() where it is to weigh nothing. */
export function letGo({ held }) {
	const [, list] = held.length === 1 ? /^:(?:is|where)\(([^]*)\)$/.exec(held[0]) || [] : [];
	return list === undefined ? held : selectorsOf(list);
}

/** What a selector weighs, by its three parts as one number: ids, then classes, attributes and pseudo-classes, then names and pseudo-elements. */
export function weight(selector) {
	const [ID, CLASS, NAME] = [10000, 100, 1];
	let sum = 0;
	for (let at = 0; at < selector.length;) {
		const [kind, found] = PIECES.map(([one, pattern]) => {
			pattern.lastIndex = at;
			return [one, pattern.exec(selector)];
		}).find(([, match]) => match) || [];
		if (!found) throw new Error(`printCss.mjs cannot weigh the selector: ${selector}`);
		at += found[0].length;
		if (kind !== 'pseudo') {
			sum += { id: ID, class: CLASS, name: NAME, joint: 0 }[kind];
			continue;
		}
		const [, colons, name] = found;
		let held = null;
		if (selector[at] === '(') {
			const end = closedAt(selector, at);
			held = selector.slice(at + 1, end);
			at = end + 1;
		}
		if (colons === '::' || OLD_ELEMENTS.has(name)) sum += NAME;
		else if (['is', 'not', 'has'].includes(name)) sum += Math.max(0, ...selectorsOf(held || '').map(weight));
		else if (name !== 'where') sum += CLASS;
	}
	return sum;
}

/** The value a rule gives a property, and whether it insists; null when it gives none. */
export function said(rule, property) {
	const found = new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`).exec(rule.body);
	return found && { value: found[1].replace(/\s*!important\s*$/, '').trim(), insists: /!important\s*$/.test(found[1].trim()) };
}

/** What a Docusaurus build tells the second of its two CSS minimizers. */
const CLEANED = { inline: false, level: { 1: { all: false, removeWhitespace: true }, 2: { all: true, restructureRules: true, removeUnusedAtRules: false } } };

/** The tools by the names of their packages, and Docusaurus's own package of them. (Four names in parts: they are no packages this folder lists, and are not to be read as such.) */
const TOOL_NAMES = {
	sass: 'sass', postcss: 'postcss', step: ['postcss', 'preset', 'env'].join('-'), minifier: 'cssnano', preset: ['@docusaurus', 'cssnano-preset'].join('/'),
	cleaner: ['clean', 'css'].join('-'), lists: 'browserslist', bundler: ['@docusaurus', 'bundler'].join('/'),
};

/** What siteTools() found, once it was asked. */
let tools = null;

/**
 * The site's own CSS tools and what they make of the print stylesheet:
 *   missing    the packages that are not found beside the site's Docusaurus; nothing below can be asked while one is
 *   written    the stylesheet as Sass writes it, which is what a development server gives the browser
 *   partial(name, style)     one partial of shared/css/print/ as Sass writes it by itself ('expanded', or 'compressed')
 *   packed     the same as Sass hands it to a production build: the rules as they are, in the order they are
 *   parse(css)               a text as the CSS tools read it: the tree of its rules
 *   stepped(css, browsers)   after the site's CSS step, as its style loader sets that up (with no options but the browsers)
 *   minified(css)            after the first of its minimizers
 *   cleaned(css)             after the second
 *   built(css)               after all three: what a built site gives the browser
 */
export function siteTools() {
	if (tools) return tools;
	const from = [];
	try {
		const core = createRequire(import.meta.url).resolve('@docusaurus/core/package.json');
		from.push(createRequire(createRequire(core).resolve(`${TOOL_NAMES.bundler}/package.json`)), createRequire(core));
	} catch {
		// no site, or one without its packages: every tool is missing
	}
	const missing = [];
	const find = (name, how = (require) => require(name)) => {
		for (const require of from) {
			try {
				return how(require);
			} catch {
				// not found from here
			}
		}
		missing.push(name);
		return null;
	};
	const { sass, postcss, step, minifier, cleaner, lists } = Object.fromEntries(['sass', 'postcss', 'step', 'minifier', 'cleaner', 'lists'].map((tool) => [tool, find(TOOL_NAMES[tool])]));
	const preset = find(TOOL_NAMES.preset, (require) => require.resolve(TOOL_NAMES.preset));
	if (missing.length > 0) {
		tools = { missing };
		return tools;
	}
	const shared = fileURLToPath(new URL('../../../', import.meta.url));
	// (the list that the site's own package.json gives a production build; else the one a new site gets)
	const own = lists.loadConfig({ path: shared, env: 'production' }) || JSON.parse(readFileSync(new URL('../../../template/package.json', import.meta.url), 'utf8')).browserslist.production;
	const compiled = (style) => sass.compile(`${shared}css/print-edition.scss`, { style, charset: false }).css;
	const through = async (plugin, css) => (await postcss([plugin]).process(css, { from: undefined })).css;
	const stepped = (css, browsers = own) => through(step({ browsers }), css);
	const minified = (css) => through(minifier({ preset }), css);
	const cleaned = (css) => new cleaner(CLEANED).minify(css).styles;
	tools = {
		missing, stepped, minified, cleaned,
		partial: (name, style = 'expanded') => sass.compile(`${shared}css/print/${name}`, { style, charset: false }).css,
		written: compiled('expanded'),
		packed: compiled('compressed'),
		parse: (css) => postcss.parse(css),
		built: async (css) => cleaned(await minified(await stepped(css))),
	};
	return tools;
}
