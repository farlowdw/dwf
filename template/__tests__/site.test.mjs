/**
 * __tests__/site.test.mjs: this site's own checks, run by `npm run test:site`. They read files as text and
 * need nothing installed. The last one reads a build, and skips until `build/` exists.
 *   - docusaurus.config.js names its paths by relative strings, so no machine's path reaches the main bundle;
 *   - the print plugin is the last entry of the config's plugins. The plugin itself stops a build where another
 *     entry follows it, but a config without it builds with no error, and then no page has the print icon;
 *   - the docs sidebar's stub hands on the shared wrapper, which keeps the reader's place when the sidebar
 *     collapses or expands, and the sidebar can be collapsed, or the wrapper has nothing to hold. Nothing else
 *     sees the stub go: shared:status reads a missing one as "not in use", and the build passes;
 *   - docs/examples.mdx holds every admonition keyword and each shared piece;
 *   - every page of comparePages has its file;
 *   - a build gives each keyword its own alert class, and each piece drew.
 *
 * HOW TO CHANGE IT
 *   A new shared piece: a row in PIECES, and a line in docs/examples.mdx. A page in another folder: PAGE_FILES.
 *   A keyword Docusaurus draws under another class: KEYWORD_CLASSES. A site that gives up the print edition, or
 *   goes back to the theme's plain sidebar, deletes that piece and its test here in one commit.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { ADMONITION_KEYWORDS } = require('../shared/wiring/index.cjs');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_FILE = 'docusaurus.config.js';
const EXAMPLE_PAGE = 'docs/examples.mdx';
const BUILT_EXAMPLE_PAGE = 'build/docs/examples/index.html';

/** The shared pieces of the example page: how a note opens each one, and what the build leaves of it. */
const PIECES = Object.freeze([
  { tag: '<Asterisk>', built: '[*]' },
  { tag: '<BibRef ', built: 'href="/docs/reference-list#1"' },
  { tag: '<DropDownIC ', built: 'role="button"' },
  { tag: '<LC ', built: 'leetcode.com/problems/two-sum' },
  { tag: '$\\R^2$', built: 'class="katex"' },
]);

/** The files a path of comparePages may come from, in order. */
const PAGE_FILES = Object.freeze([
  (page) => `src/pages${page === '/' ? '/index' : page}.js`,
  (page) => `${page.slice(1)}.md`,
  (page) => `${page.slice(1)}.mdx`,
  (page) => page.slice(1),
]);

/** The keywords Docusaurus draws under a class of another name. The rest use their own. */
const KEYWORD_CLASSES = Object.freeze({ caution: 'warning', note: 'secondary', tip: 'success' });

/** The paths of the config, each a relative string for Docusaurus to resolve. */
const RELATIVE_PATHS = Object.freeze(['./sidebars.js', './shared/css/custom.scss', './src/css/site.scss']);

/** The print plugin's call as the last entry of a list, once endsWithPrintPlugin has cut its brackets to `<>`. */
const PRINT_PLUGIN_LAST = /\bprintPlugin<>,?\s*\]/;
/** A pair of round brackets with no other pair inside. */
const INNERMOST_BRACKETS = /\([^()]*\)/g;
/** A `themes` list in the config, whose themes all load after the last plugin. */
const THEMES_LIST = /^\s*themes:/m;

/** The docs sidebar's stub, the one statement it holds once its comments are out, and the file it names. */
const SIDEBAR_STUB = 'src/theme/DocRoot/Layout/Sidebar/index.jsx';
const SIDEBAR_STUB_CODE = "export { default } from '@site/shared/theme/DocRoot/Layout/Sidebar';";
const SIDEBAR_WRAPPER = 'shared/theme/DocRoot/Layout/Sidebar/index.jsx';
/** themeConfig.docs.sidebar with hideable on: the collapse button and the expand strip exist. */
const HIDEABLE = /\bdocs:\s*\{\s*sidebar:\s*\{[^}]*\bhideable:\s*true\b/;

/**
 * A string or a comment, whichever opens first: the `//` of an address and the `/*` of a glob open no comment. Nor does
 * the `\/*` of a regular expression: no comment stands right after a backslash.
 */
const STRING_OR_COMMENT = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|(?<!\\)\/(?:\*[\s\S]*?\*\/|\/.*)/g;

/** A file of this site as text. */
function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

/** The text without its comments. */
function withoutComments(text) {
  return text.replace(STRING_OR_COMMENT, (found) => (found.startsWith('/') ? '' : found));
}

/** The code alone: no comments, and every string empty. */
function codeOf(text) {
  return text.replace(STRING_OR_COMMENT, (found) => (found.startsWith('/') ? '' : "''"));
}

/** Whether the print plugin's call ends a list. Its options may hold calls: each turn cuts the innermost brackets. */
function endsWithPrintPlugin(code) {
  const cut = code.replace(INNERMOST_BRACKETS, '<>');
  return PRINT_PLUGIN_LAST.test(cut) || (cut !== code && endsWithPrintPlugin(cut));
}

/** The class a keyword's box carries. */
function alertClass(keyword) {
  return `alert--${KEYWORD_CLASSES[keyword] ?? keyword}`;
}

test('the config names its paths by relative strings', () => {
  const code = withoutComments(read(CONFIG_FILE));
  assert.equal(code.includes('require.resolve'), false);
  assert.deepEqual(RELATIVE_PATHS.filter((file) => !code.includes(`'${file}'`)), []);
});

test('the print plugin is the last entry of plugins', () => {
  const code = codeOf(read(CONFIG_FILE));
  assert.ok(endsWithPrintPlugin(code), `${CONFIG_FILE}: printPlugin({ … }) must be there, and last in plugins`);
  assert.doesNotMatch(code, THEMES_LIST, `${CONFIG_FILE}: name a theme in plugins, above the print plugin`);
});

test('the docs sidebar stub hands on the shared wrapper', () => {
  assert.ok(fs.existsSync(path.join(ROOT, SIDEBAR_STUB)), `${SIDEBAR_STUB} is missing: the theme's plain column is back, and a collapse moves the page`);
  assert.equal(withoutComments(read(SIDEBAR_STUB)).trim(), SIDEBAR_STUB_CODE, `${SIDEBAR_STUB} must stay a plain re-export of the shared wrapper`);
  assert.ok(fs.existsSync(path.join(ROOT, SIDEBAR_WRAPPER)), `${SIDEBAR_WRAPPER} is missing: is shared/ mounted?`);
});

test('the docs sidebar can be collapsed, so the wrapper has a toggle to hold', () => {
  assert.match(withoutComments(read(CONFIG_FILE)), HIDEABLE);
});

test('the example page holds every admonition keyword and each shared piece', () => {
  const page = read(EXAMPLE_PAGE);
  const missing = ADMONITION_KEYWORDS.filter((keyword) => !page.includes(`\n:::${keyword}\n`));
  assert.deepEqual(missing, []);
  assert.deepEqual(PIECES.filter(({ tag }) => !page.includes(tag)), []);
});

test('every page of comparePages has its file', () => {
  const { comparePages } = JSON.parse(read('package.json'));
  assert.ok(comparePages.length > 0);
  const lost = comparePages.filter((page) => !PAGE_FILES.some((file) => fs.existsSync(path.join(ROOT, file(page)))));
  assert.deepEqual(lost, []);
});

test('a build gives each keyword its own alert class, and each piece drew', {
  skip: fs.existsSync(path.join(ROOT, BUILT_EXAMPLE_PAGE)) ? false : 'no build yet',
}, () => {
  const page = read(BUILT_EXAMPLE_PAGE);
  assert.deepEqual(ADMONITION_KEYWORDS.filter((keyword) => !page.includes(alertClass(keyword))), []);
  assert.deepEqual(PIECES.filter(({ built }) => !page.includes(built)), []);
  assert.equal(page.includes('ITEM NOT FOUND'), false);
});
