/**
 * template.test.mjs: template/ is a new site's files. The other tests here skip it on purpose, because those
 * files name site things, so this one holds it to what a new site needs. It reads text and runs the template's own
 * tests, and needs no install.
 *   - It holds exactly the files in TEMPLATE_FILES. A file the global ignore drops is missing from a fresh clone
 *     and reads red here, and a rules file named for one tool reads red as well.
 *   - Every file opens with a comment, below a page's front matter, apart from the two formats with none.
 *   - The config gives Docusaurus relative strings, never require.resolve, and uses no my-loaders. KaTeX's
 *     stylesheet comes from the shared plugin, through the wiring.
 *   - A new site has the print edition: the plugin's line last in `plugins`, the customFields that say which pages
 *     print, written out, and a file for its own texts with none in it, so it shows the shared ones.
 *   - Only known tokens, each in use, and package.json carries the lines a site runs, with mermaid on one exact
 *     version (MERMAID_PACKAGE), as its description says.
 *   - Its package.json, with what Docusaurus brings, has every package the pieces it uses ask for in requirements.cjs,
 *     npm lines among them. Else shared:status of a new site fails on `packages`, and each pull stops there.
 *   - The README's "Publish it" gives the two deploy steps that npm run deploy prints, and says it deploys nothing.
 *   - The stubs are the ones a join writes, and the ignore file needs no change from a join.
 *   - The template's own __tests__/site.test.mjs, run in a throwaway folder, passes on the template as it is and on
 *     each right way to end `plugins` with the print plugin, and goes red on each wrong one (RIGHT_ENDS, WRONG_ENDS).
 * What a real site does with these files is proved by those same tests in a site that a run of shared:new made.
 *
 * HOW TO CHANGE IT
 *   A new starter file: a row in TEMPLATE_FILES. A new token: lib/newSiteSettings.mjs > TOKENS. Another kind of
 *   file: a row in HEADER_SHAPES. A format that cannot hold a comment: NO_COMMENT_FILES. A package that one of
 *   Docusaurus's own packages depends on: COMES_WITH_DOCUSAURUS. Another way a site may write the print plugin's
 *   line: a row in RIGHT_ENDS or WRONG_ENDS.
 * Run with `npm run test:shared`, or on its own with `node --test "__tests__/*.test.mjs"` in the hub.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { LIST_OF_KIND } from '../components/PrintEdition/rules.js';
import { planIgnore } from '../scripts/lib/joinHousekeeping.mjs';
import {
  DEPLOY_LINE, DEPLOY_STEPS_LINE, IGNORE_TEMPLATE_FILE, MUI_GUARD_LINE, SITE_LINES, VERIFY_LINE_NAME,
} from '../scripts/lib/joinSettings.mjs';
import { MANIFEST_FILE, NESTED_RUN_VARIABLE, NVMRC_FILE, PREFIX } from '../scripts/lib/settings.mjs';
import { stubText } from '../scripts/lib/joinStubs.mjs';
import { readStub } from '../scripts/lib/stubs.mjs';
import { ANY_TOKEN, TOKENS } from '../scripts/lib/newSiteSettings.mjs';
import { checkPackages, openSite, readPieces } from '../scripts/lib/requirements.mjs';
import { SHARED_ROOT, TEMPLATE_FOLDER, sharedFiles, stripComments } from './sharedTree.mjs';

const require = createRequire(import.meta.url);
const REQUIREMENTS = require('../requirements.cjs');
const { RANGES } = REQUIREMENTS;

const CONFIG_FILE = 'docusaurus.config.js';
const MUI_X_PREFIX = '@mui/x-';
const NOT_IN_A_NEW_SITE = 'my-loaders';
/** KaTeX's stylesheet and fonts: the shared plugin, through the wiring. */
const KATEX_CSS_LINE = 'katexCssPlugin()';
/** The file of a site's own print texts, and how `plugins` ends: with the line that hands them over. */
const PRINT_WORDS_FILE = 'src/print/words.js';
const PRINT_PLUGIN_LINE = `    printPlugin({ words: require('./${PRINT_WORDS_FILE}') }),\n`;
const PLUGINS_END = `${PRINT_PLUGIN_LINE}  ],\n`;
/** The customFields that say which pages print: the switch, and a list for each kind of page. */
const PRINT_FIELDS = Object.freeze(['printEnabled: true,', ...Object.values(LIST_OF_KIND).map((list) => `${list}: [`)]);
/** Ways to write the end of `plugins` that are right, each in place of PRINT_PLUGIN_LINE. */
const RIGHT_ENDS = Object.freeze({
  'as the template has it': PRINT_PLUGIN_LINE,
  'no options': '    printPlugin(),\n',
  'no comma': PRINT_PLUGIN_LINE.replace(',\n', '\n'),
  'a comment on its line': PRINT_PLUGIN_LINE.replace('\n', ' // 1) always last, see https://site.test/a_(b\n'),
  'calls in calls, a text and a comment with a lone bracket': `    printPlugin({
      words: { ...pick(mine(require('./${PRINT_WORDS_FILE}'))), button: 'Print :)' }, // 1) this site's texts
    }),\n`,
  'a glob above it': `    ['a-plugin', { include: ['**/*.md'] }],\n${PRINT_PLUGIN_LINE}`,
  'a regular expression above it': `    ['a-plugin', { path: page.replace(/\\/*$/, '') }],\n${PRINT_PLUGIN_LINE}`,
});
/** Ways that are wrong. A comment made of slashes once took a pattern longer than anyone waits. */
const WRONG_ENDS = Object.freeze({
  'no line': '',
  'the line commented out': `    // ${PRINT_PLUGIN_LINE.trim()}\n`,
  'an entry after it': `${PRINT_PLUGIN_LINE}    'after',\n`,
  'an entry after a comment that closes a list': `${PRINT_PLUGIN_LINE.replace('\n', ' // [last]\n')}    'after',\n`,
  'an entry after a comment of slashes': `${PRINT_PLUGIN_LINE.replace('\n', ` ${'/'.repeat(80)}\n`)}    'after'\n`,
  'a theme after it': `${PRINT_PLUGIN_LINE}  ],\n  themes: [\n    'a-theme',\n`,
});
/** The template's own tests, the one of them that those ends are for, and how long a run may take: it takes a moment. */
const SITE_TEST_FILE = '__tests__/site.test.mjs';
const PLUGIN_LAST_TEST = 'the print plugin is the last entry of plugins';
const SITE_TEST_MS = 60_000;
const SHAPE_VARIABLE = 'SKIP_HTML_MINIFICATION=true';
const TEMPLATE_README = 'README.md';
/** What the README says of the deploy script, which prints the steps and publishes nothing. */
const DEPLOY_SCRIPT_WORDS = '`npm run deploy` deploys nothing';
/** The diagrams' package: one exact version, whose katex range takes the site's KaTeX 0.16 (the description says why). */
const MERMAID_PACKAGE = 'mermaid';
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;
/** What the pieces ask for and no line of the template's package.json names: a package of Docusaurus's own depends on each. */
const COMES_WITH_DOCUSAURUS = new Set([
  '@babel/core', '@babel/preset-react', '@docusaurus/theme-common', '@mdx-js/mdx', 'remark-gfm', 'serve-handler',
]);

/** Every file of the template, in sorted order. */
const TEMPLATE_FILES = Object.freeze([
  '.nvmrc',
  'README.md',
  'SITE-RULES.md',
  '__tests__/site.test.mjs',
  'blog/2026-01-01-first-post.md',
  'docs/examples.mdx',
  'docs/intro.md',
  'docs/reference-list.mdx',
  'docusaurus.config.js',
  'gitignore.template',
  'netlify.toml',
  'package.json',
  'sidebars.js',
  'src/components/Asterisk/index.jsx',
  'src/components/BibRef/bibliography.js',
  'src/components/BibRef/index.jsx',
  'src/components/DropDownIC/index.jsx',
  'src/components/LC/index.jsx',
  'src/css/site.scss',
  'src/pages/index.js',
  'src/pages/index.module.scss',
  'src/print/words.js',
  'src/theme/Admonition/Types.js',
  'src/theme/DocRoot/Layout/Sidebar/index.jsx',
  'static/img/logo.svg',
]);

/** Stubs that are plain re-exports: the text a join writes. */
const PLAIN_STUBS = Object.freeze([
  'src/components/Asterisk/index.jsx',
  'src/components/DropDownIC/index.jsx',
  'src/components/LC/index.jsx',
  'src/theme/Admonition/Types.js',
  'src/theme/DocRoot/Layout/Sidebar/index.jsx',
]);

/** JSON and a one-word version file have no comments. package.json's description does that work. */
const NO_COMMENT_FILES = new Set([MANIFEST_FILE, NVMRC_FILE]);

const FRONT_MATTER = /^---\n[\s\S]*?\n---\n\s*/;

/** How a file of each kind opens, once any front matter is gone. */
const HEADER_SHAPES = Object.freeze([
  { file: /\.mdx?$/, opens: /^(?:\{\/\*|<!--)/ },
  { file: /\.(?:js|jsx|mjs|scss)$/, opens: /^(?:\/\/|\/\*)/ },
  { file: /\.svg$/, opens: /^<!--/ },
  { file: /\.(?:toml|template)$/, opens: /^# / },
]);

/** The template's files, as paths from its folder. */
function templateFiles() {
  const start = `${TEMPLATE_FOLDER}/`;
  return sharedFiles().filter((file) => file.startsWith(start)).map((file) => file.slice(start.length));
}

/** A template file's text. */
function read(file) {
  return fs.readFileSync(path.join(SHARED_ROOT, TEMPLATE_FOLDER, file), 'utf8');
}

/** The template's package.json. */
function manifest() {
  return JSON.parse(read(MANIFEST_FILE));
}

/**
 * A throwaway site: the template's files, and this shared/ linked in. Gives a function that writes a config there and
 * returns the names of the template's own tests that go red with it.
 */
function templateSite(t) {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'template-site-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  fs.cpSync(path.join(SHARED_ROOT, TEMPLATE_FOLDER), site, { recursive: true });
  fs.symlinkSync(SHARED_ROOT, path.join(site, PREFIX));
  const env = { ...process.env };
  delete env[NESTED_RUN_VARIABLE];
  return (config) => {
    fs.writeFileSync(path.join(site, CONFIG_FILE), config);
    const options = { cwd: site, env, encoding: 'utf8', timeout: SITE_TEST_MS, killSignal: 'SIGKILL' };
    const run = spawnSync(process.execPath, ['--test-reporter=tap', SITE_TEST_FILE], options);
    const reds = [...run.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map(([, name]) => name);
    assert.equal(run.status, reds.length > 0 ? 1 : 0, `${SITE_TEST_FILE} did not run to its end: ${run.error ?? run.stderr}`);
    return reds;
  };
}

/** True when a file opens as its kind should. */
function hasHeader(file) {
  const shape = HEADER_SHAPES.find(({ file: kind }) => kind.test(file));
  assert.ok(shape, `no row in HEADER_SHAPES for ${file}`);
  return shape.opens.test(read(file).replace(FRONT_MATTER, ''));
}

test('the template holds exactly its files', () => {
  assert.deepEqual(templateFiles().sort(), [...TEMPLATE_FILES].sort());
});

test('every file of the template opens with a comment', () => {
  const judged = TEMPLATE_FILES.filter((file) => !NO_COMMENT_FILES.has(file));
  assert.deepEqual(judged.filter((file) => !hasHeader(file)), []);
});

test('the config gives Docusaurus relative strings', () => {
  const code = stripComments(read(CONFIG_FILE));
  assert.equal(code.includes('require.resolve'), false);
  for (const name of ['./sidebars.js', './shared/css/custom.scss', './src/css/site.scss']) {
    assert.ok(code.includes(`'${name}'`), `${CONFIG_FILE} lacks '${name}'`);
  }
  assert.ok(code.includes(KATEX_CSS_LINE), `${CONFIG_FILE} lacks ${KATEX_CSS_LINE}, KaTeX's stylesheet from shared/`);
});

test('a new site has the print edition: its line last in plugins, its customFields, and no text of its own', () => {
  const code = stripComments(read(CONFIG_FILE));
  assert.ok(code.includes(PLUGINS_END), `${CONFIG_FILE}: plugins must end with the print plugin's line`);
  assert.deepEqual(PRINT_FIELDS.filter((field) => !code.includes(field)), []);
  assert.deepEqual(require(path.join(SHARED_ROOT, TEMPLATE_FOLDER, PRINT_WORDS_FILE)), {});
});

test('the template\'s own tests pass on the template, however a site ends plugins with the print plugin', (t) => {
  const redsWith = templateSite(t);
  for (const [what, end] of Object.entries(RIGHT_ENDS)) {
    assert.deepEqual(redsWith(read(CONFIG_FILE).replace(PRINT_PLUGIN_LINE, () => end)), [], what);
  }
});

test('the template\'s own tests go red, by the one of its place alone, where the print plugin is not the last entry', (t) => {
  const redsWith = templateSite(t);
  for (const [what, end] of Object.entries(WRONG_ENDS)) {
    assert.deepEqual(redsWith(read(CONFIG_FILE).replace(PRINT_PLUGIN_LINE, () => end)), [PLUGIN_LAST_TEST], what);
  }
});

test('the template does not lean on the old loaders plugin', () => {
  assert.deepEqual(TEMPLATE_FILES.filter((file) => read(file).includes(NOT_IN_A_NEW_SITE)), []);
});

test('only known tokens are used, and each is in use', () => {
  const used = new Set(TEMPLATE_FILES.flatMap((file) => read(file).match(ANY_TOKEN) ?? []));
  assert.deepEqual([...used].sort(), Object.values(TOKENS).sort());
});

test('a new site gets every shared line, the deploy line and the shape of a build', () => {
  const { scripts } = manifest();
  for (const [name, line] of Object.entries(SITE_LINES)) assert.equal(scripts[name], line, name);
  assert.equal(scripts.deploy, DEPLOY_LINE);
  assert.ok(scripts.build.startsWith(SHAPE_VARIABLE), 'the build sets the shape itself');
});

test('the README gives the two deploy steps that npm run deploy prints, and says it deploys nothing', () => {
  const readme = read(TEMPLATE_README);
  assert.ok(readme.includes(`\n${DEPLOY_STEPS_LINE}\n`), `${TEMPLATE_README} lacks the line ${DEPLOY_STEPS_LINE}`);
  assert.ok(readme.includes(DEPLOY_SCRIPT_WORDS), `${TEMPLATE_README} lacks "${DEPLOY_SCRIPT_WORDS}"`);
});

test('shared:verify and comparePages start with sensible lines', () => {
  const { scripts, comparePages } = manifest();
  assert.ok(scripts[VERIFY_LINE_NAME].includes('test:shared'));
  assert.ok(scripts[VERIFY_LINE_NAME].includes('test:site'));
  assert.ok(scripts['test:site'].startsWith(`${MUI_GUARD_LINE} && `), 'a new site runs the old-MUI check first');
  assert.ok(scripts['test:site'].includes('--test-reporter=spec'), 'one report shape on any Node, in a terminal or a log');
  assert.ok(comparePages.includes('/'));
  assert.ok(comparePages.includes('/docs/examples'));
});

test('a package with a row in requirements.cjs has that range, and no MUI X package is in', () => {
  const { dependencies, devDependencies } = manifest();
  const packages = { ...dependencies, ...devDependencies };
  const pinned = (name) => name.startsWith('@docusaurus/');
  const drift = Object.entries(packages).filter(([name, spec]) => RANGES[name] && !pinned(name) && RANGES[name] !== spec);
  assert.deepEqual(drift, []);
  assert.deepEqual(Object.keys(packages).filter((name) => name.startsWith(MUI_X_PREFIX)), []);
});

test('a new site has every package its pieces ask for, so its first shared:status is green on packages', () => {
  const folder = path.join(SHARED_ROOT, TEMPLATE_FOLDER);
  const { locked, problems } = checkPackages(folder, REQUIREMENTS, readPieces(openSite(folder), REQUIREMENTS));
  assert.equal(locked, false, 'with no lock in the template, the names in its package.json count');
  const lost = problems.filter(({ name }) => !COMES_WITH_DOCUSAURUS.has(name));
  assert.deepEqual(lost.map(({ name, pieces }) => `${name}, for ${pieces.join(', ')}`), []);
});

test('mermaid is one exact version, and the description names it and says why', () => {
  const { dependencies, description } = manifest();
  const version = dependencies[MERMAID_PACKAGE] ?? '';
  assert.match(version, EXACT_VERSION, 'a range would let a new site take a mermaid that nests KaTeX 0.18');
  assert.ok(description.includes(`on one exact version, ${version},`), 'the description names the version held');
});

test('the README calls a stub one line only when it is, and names the one that hands in data', () => {
  const row = read(TEMPLATE_README).split('\n').find((line) => line.startsWith('| `src/components/` |'));
  assert.ok(row, 'the README has no src/components row');
  const stubs = templateFiles().filter((file) => /^src\/components\/\w+\/index\.jsx$/.test(file));
  const wrappers = stubs.filter((file) => !readStub(path.join(SHARED_ROOT, TEMPLATE_FOLDER), file).plain);
  assert.ok(wrappers.length > 0, 'no stub hands in data: is the row still right?');
  for (const file of wrappers) {
    const name = file.split('/')[2];
    assert.ok(row.includes(`${name}, whose stub hands in`), `the row calls ${file} a one-line stub: ${row}`);
  }
});

test('each plain stub is the one a join writes', () => {
  for (const file of PLAIN_STUBS) assert.equal(read(file), stubText(file), file);
});

test('the ignore file needs no change from a join', () => {
  const starter = read(IGNORE_TEMPLATE_FILE);
  assert.deepEqual(planIgnore(starter, { keepNetlifyOut: false, starter }), { text: starter, changes: [] });
});
