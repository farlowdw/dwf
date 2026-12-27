/**
 * scripts/__tests__/proofSettings.test.mjs: the sheet margins `shared:print-proof` reads a print's text area with,
 * held against the stylesheet the edition prints with. sheetMargins gives the margins of the print's density; they
 * must be the stylesheet's --pe-margin-top, -side and -bottom (shared/css/print/_tokens.scss: the first rule, and
 * each density's own rule over it) for every density the edition's options list; and no other rule of the shared
 * stylesheets may set one, since the proof takes the margins from the density alone. It reads text: no browser,
 * no build.
 *
 * HOW TO CHANGE IT
 *   A margin changed in the stylesheet: the same number in SHEET_MARGINS_IN (lib/print/proofSettings.mjs). A new
 *   density: its line there. A margin that another option moves (a rule other than the first one or a density's
 *   own sets a --pe-margin-* token): sheetMargins must take that option too, and the last test here must learn it.
 *   How a stylesheet is read: declarations (plain CSS and the SCSS the shared stylesheets use).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { optionOf } from '../../lib/print/options.js';
import { SHEET_MARGINS_IN, sheetMargins } from '../lib/print/proofSettings.mjs';

/** The shared stylesheets: css in the hub, shared/css in a site; the edition's tokens among them. */
const CSS_ROOT = fileURLToPath(new URL('../../css/', import.meta.url));
const TOKENS = path.join(CSS_ROOT, 'print', '_tokens.scss');
const STYLESHEET = /\.s?css$/;

/** The rule that holds every edition's tokens, and the rule of one density, written without quotes. */
const BASE_RULE = 'html[data-pe]';
const densityRule = (density) => `html[data-pe][data-pe-density=${density}]`;

/** A margin token, and its value as the stylesheet must write it (its header says so): a plain length in inches. */
const MARGIN_TOKEN = /^--pe-margin-(top|side|bottom)$/;
const INCHES = /^(\d+(?:\.\d+)?)in$/;

/** A declaration: a custom property or a property, a colon, its value. */
const DECLARATION = /^\s*(--[\w-]+|[a-z-]+)\s*:\s*([\s\S]*?)\s*$/;

/** A stylesheet's text without its comments: block comments, and SCSS line comments (never a URL's //). */
function uncommented(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/**
 * Every declaration in a stylesheet: { property, value, within }, `within` being the selectors and at-rules around
 * it, outermost first, quotes left out. An SCSS interpolation, #{...}, is text.
 */
function declarations(text) {
  const plain = uncommented(text);
  const found = [];
  const within = [];
  let start = 0;
  const take = (end) => {
    const match = DECLARATION.exec(plain.slice(start, end));
    if (match !== null) found.push({ property: match[1], value: match[2], within: [...within] });
  };
  for (let index = 0; index < plain.length; index += 1) {
    const char = plain[index];
    if (char === '#' && plain[index + 1] === '{') {
      const end = plain.indexOf('}', index);
      index = end === -1 ? plain.length : end;
    } else if (char === '{') {
      within.push(plain.slice(start, index).trim().replace(/\s+/g, ' ').replace(/["']/g, ''));
      start = index + 1;
    } else if (char === ';' || char === '}') {
      take(index);
      if (char === '}') within.pop();
      start = index + 1;
    }
  }
  return found;
}

/** The side a margin token sets ('top', 'side' or 'bottom'), or undefined for any other property. */
function marginSide(property) {
  return MARGIN_TOKEN.exec(property)?.[1];
}

/** The margins the stylesheet gives a density, in inches: the first rule's tokens, then the density's rule over them. */
function stylesheetMargins(found, density) {
  const margins = {};
  for (const rule of [BASE_RULE, densityRule(density)]) {
    for (const { property, value, within } of found) {
      const side = marginSide(property);
      if (side === undefined || within.length !== 1 || within[0] !== rule) continue;
      const inches = INCHES.exec(value);
      assert.ok(inches !== null, `${property} in ${rule} is a plain length in inches, and reads ${value}`);
      margins[side] = Number(inches[1]);
    }
  }
  return margins;
}

/** Every stylesheet under a folder, as paths. */
function stylesheetsUnder(folder) {
  return fs.readdirSync(folder, { recursive: true }).filter((name) => STYLESHEET.test(name)).map((name) => path.join(folder, name));
}

test('sheetMargins: the margins of the print\'s density, the regular ones when it names none the edition has', () => {
  assert.deepEqual(sheetMargins({ density: 'regular' }), { top: 0.95, side: 0.8, bottom: 0.9 });
  assert.deepEqual(sheetMargins({ density: 'compact', size: 's' }), { top: 0.8, side: 0.8, bottom: 0.75 });
  for (const options of [{}, undefined, null, { density: 'airy' }, { density: 'toString' }, { size: 'l', pageNumbers: 'top-right' }]) {
    assert.equal(sheetMargins(options), SHEET_MARGINS_IN.regular, JSON.stringify(options));
  }
});

test('declarations reads a rule\'s tokens and what stands around them, comments and interpolations left out', () => {
  const css = "/* a { --pe-margin-top: 9in; } */\nhtml[data-pe] {\n\t--pe-margin-top: 0.95in; /* top */\n\tcolor: red\n}\n"
    + "@media print { html[data-pe][data-pe-density='compact'] { --pe-margin-top: 0.8in; } }\n// --pe-margin-side: 1in;\n"
    + ".x-#{$kind} { content: 'a'; }\n";
  assert.deepEqual(declarations(css), [
    { property: '--pe-margin-top', value: '0.95in', within: ['html[data-pe]'] },
    { property: 'color', value: 'red', within: ['html[data-pe]'] },
    { property: '--pe-margin-top', value: '0.8in', within: ['@media print', 'html[data-pe][data-pe-density=compact]'] },
    { property: 'content', value: "'a'", within: ['.x-#{$kind}'] },
  ]);
});

test('the sheet margins are the stylesheet\'s, for every density the edition has', () => {
  const found = declarations(fs.readFileSync(TOKENS, 'utf8'));
  const densities = optionOf('density').values;
  assert.deepEqual(Object.keys(SHEET_MARGINS_IN).sort(), [...densities].sort(), 'SHEET_MARGINS_IN has a line for each density, and no other');
  for (const density of densities) {
    assert.deepEqual(sheetMargins({ density }), stylesheetMargins(found, density), `${density}: SHEET_MARGINS_IN (proofSettings.mjs) against _tokens.scss`);
  }
});

test('only the density moves the sheet margins: no other rule of the shared stylesheets sets one', () => {
  const allowed = new Set([BASE_RULE, ...optionOf('density').values.map(densityRule)]);
  const files = stylesheetsUnder(CSS_ROOT);
  assert.ok(files.includes(TOKENS), `${TOKENS} is among the stylesheets read`);
  const set = files.flatMap((file) => declarations(fs.readFileSync(file, 'utf8'))
    .filter(({ property }) => marginSide(property) !== undefined)
    .map(({ property, within }) => ({ file: path.relative(CSS_ROOT, file), property, within })));
  assert.ok(set.length >= 3, 'the first rule sets the three margins');
  const strays = set.filter(({ within }) => !(within.length === 1 && allowed.has(within[0])))
    .map(({ file, property, within }) => `${file}: ${property} in ${within.join(' > ') || 'no rule'}`);
  assert.deepEqual(strays, []);
});
