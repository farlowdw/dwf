/**
 * printPlugin.test.mjs: wiring/index.cjs hands a site the print plugin's entry. A site's config writes
 * `printPlugin({ words: require('./src/print/words.js') })` as the last entry of its `plugins` list.
 * Docusaurus reads a relative name from the config file, so the name must lead to the plugin once shared/
 * is mounted at PREFIX, and it must stay relative: an absolute path of this machine would land in a site's
 * main chunk. Docusaurus also copies every plugin's options into that chunk as JSON, so the options must
 * travel inside a function, which JSON drops: the words then reach the browser only with the engine.
 *
 * HOW TO CHANGE IT
 *   A moved plugin: PRINT_PLUGIN in wiring/index.cjs, and PLUGIN_FOLDER here. A renamed helper: the
 *   configText of the print row in requirements.cjs, and HELPER_CALL here.
 * Run with `npm run test:shared`, or on its own with `node --test "__tests__/*.test.mjs"` in the hub.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { PREFIX } from '../scripts/lib/settings.mjs';
import { SHARED_ROOT } from './sharedTree.mjs';

const require = createRequire(import.meta.url);
const { printPlugin } = require('../wiring/index.cjs');
const { ENTRIES } = require('../requirements.cjs');

/** The plugin's folder, from shared/. */
const PLUGIN_FOLDER = 'plugins/print';

/** What a site's config holds where it names the plugin, up to its options. */
const HELPER_CALL = 'printPlugin(';

const OPTIONS = Object.freeze({ words: { button: 'a word' }, pdfs: true });

test('the print plugin is a plain name, relative to a site with shared/ mounted', () => {
  const [name] = printPlugin(OPTIONS);
  assert.equal(name, `./${PREFIX}/${PLUGIN_FOLDER}`);
});

test('the print plugin\'s name leads to the plugin', () => {
  const inside = printPlugin()[0].slice(`./${PREFIX}/`.length);
  assert.equal(fs.existsSync(path.join(SHARED_ROOT, inside, 'index.js')), true);
});

test('the options travel inside a function, so the JSON Docusaurus writes for the browser holds none of them', () => {
  const entry = printPlugin(OPTIONS);
  assert.equal(entry.length, 2, 'one entry: a name and its options, never spread');
  assert.equal(entry[1].options(), OPTIONS);
  assert.deepEqual(printPlugin()[1].options(), {}, 'no options: the plugin\'s defaults');
  assert.equal(JSON.stringify(entry).includes('a word'), false);
});

test('the plugin\'s row looks for the helper\'s call', () => {
  assert.equal(ENTRIES.find((row) => row.name === 'print')?.configText, HELPER_CALL);
  assert.equal(`${printPlugin.name}(`, HELPER_CALL, 'the helper is still named as the row says');
});
