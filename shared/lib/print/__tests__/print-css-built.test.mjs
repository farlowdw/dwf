/**
 * print-css-built.test.mjs: what a site's BUILD makes of the print stylesheet, held against the stylesheet as it is
 * written. Every other test, the dev server and the proof's pages read the partials of shared/css/print/ as they
 * stand; a production build runs them through the site's CSS tools first, and two of those change what a rule means:
 *   - the minifier drops an @font-face whose family no plain declaration names. A family that only a custom property
 *     names (--pe-serif: 'pe-slash', ...) counts as unused, and its rules are gone from every built site;
 *   - a :not() with a LIST, :not(a, b), is written as a chain, :not(a):not(b), for browsers that know no list
 *     there. A chain weighs the sum of its parts where the list weighs its heaviest part, so the built rule can win
 *     over a rule it loses to as written.
 * So here: the family of every face is named in a plain declaration, and the site's own minifier keeps all of their
 * rules; no :not() of the partials holds a bare list (a list stands inside :is(), which weighs as the list does), and
 * the site's own CSS step leaves every selector of the stylesheet as it is written, for the browsers its production
 * build is made for.
 *
 * A third thing they change is which rule stands later: print-css-order.test.mjs.
 *
 *   The tools are the site's own (printCss.mjs, siteTools). Where they are not found (this folder by itself) the two
 *   tests that need them are skipped; the two that read the partials always run.
 *
 * HOW TO CHANGE IT
 *   A new face that only a custom property names needs a plain declaration of its own, on an element that no page has
 *   (_type.scss, pe-slash-kept): no family is named in this file. A new :not() with several parts is written
 *   :not(:is(a, b)). Where a site's browsers are older ones, the third test says what its build writes otherwise.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bareLists, PARTIALS, siteTools } from './printCss.mjs';
import { blocksOf, cutAt, given, plain } from './styleBlocks.mjs';

const read = (name) => readFileSync(new URL(`../../../css/print/${name}`, import.meta.url), 'utf8');

/** A family without its quotes. */
const bare = (name) => name.trim().replace(/^['"]|['"]$/g, '');

/** The faces that a stylesheet's text declares: their families, one for each @font-face. */
const facesOf = (css) => blocksOf(plain(css)).filter(({ head }) => head === '@font-face').map((face) => bare(given(face, 'font-family') || ''));

/** The families that its rules name by a property of the font itself (`font-family`, or `font`, whose last word before a comma is one): not in a face, and not in a custom property. */
const namedIn = (css) => new Set(blocksOf(plain(css)).filter(({ head }) => !head.startsWith('@')).flatMap(({ own }) => own.flatMap((one) => {
	const [, property, value] = /^(font|font-family)\s*:\s*([^]*)$/.exec(one) || [];
	return property ? cutAt(value, (char) => char === ',').map((name) => bare(property === 'font' ? name.replace(/^[^'"]*\s(?=\S+$|['"])/, '') : name)) : [];
})));

/** The families of the faces that nothing but a custom property names, if that. */
const unnamed = (css) => facesOf(css).filter((family) => !namedIn(css).has(family));

const FACE = "@font-face { font-family: 'pe-x'; src: local('X'); }";

test('the family of every face that the stylesheet declares is named in a plain declaration as well', () => {
	// ("The family is named once more here, in a plain declaration on an element that no page has. The sites' CSS
	//  minifier takes a face that only a custom property names (--pe-serif) for unused and drops its rules", _type.scss)
	const all = PARTIALS.map(read).join('\n');
	assert.ok(facesOf(all).length >= 4, 'the slash has a face for each of its four styles');
	assert.deepEqual([...new Set(unnamed(all))], [], 'named by a custom property at most');
	// (what counts as named)
	for (const rule of ["a { font-family: 'pe-x'; }", "a { font-family: Georgia, 'pe-x', serif; }", "a { font: 600 9pt/1.2 'pe-x', serif; }", "@media print { a { b { font-family: 'pe-x'; } } }"]) assert.deepEqual(unnamed(`${FACE}\n${rule}`), [], rule);
	for (const rule of ['', "a { --pe-serif: 'pe-x', serif; }", "a { --pe-serif: 'pe-x'; font-family: var(--pe-serif); }", "/* a { font-family: 'pe-x'; } */", "// a { font-family: 'pe-x'; }", "a { font-family: 'pe-x-two'; }", "a::before { content: 'pe-x'; }", "@font-face { font-family: 'pe-x'; src: local('Y'); }"]) {
		assert.deepEqual([...new Set(unnamed(`${FACE}\n${rule}`))], ['pe-x'], rule);
	}
});

test('no :not() of the stylesheet holds a bare list: a list stands inside :is()', () => {
	// (a build writes :not(a, b) as :not(a):not(b), which weighs more: the built rule then is not the rule as written.
	// Wherever one stands: in a rule in a rule, under @media, over several lines: printCss.test.mjs)
	assert.deepEqual(PARTIALS.flatMap((partial) => bareLists(read(partial)).map((list) => `${partial}: ${list.slice(0, 90)}`)), []);
});

// ---------------------------------------------------------------- the site's own tools

const { missing, written, stepped, minified } = siteTools();
const NOT_IN_A_SITE = `no CSS tools are found beside a site's Docusaurus: ${missing.join(', ')}`;

/** The selectors of a stylesheet's rules, a line each, in the order they stand. */
const headsOf = (css) => blocksOf(plain(css)).filter(({ head }) => !head.startsWith('@')).map(({ head }) => head);

test('the site\'s own CSS step leaves every selector of the stylesheet as it is written: a built rule weighs what the written one does', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const heads = headsOf(written);
	const listed = heads.filter((head) => head.includes(':not(:is('));
	assert.ok(heads.length > 500 && listed.length >= 10, `the stylesheet is there: ${heads.length} rules, ${listed.length} with a list in a :not()`);
	assert.deepEqual(headsOf(await stepped(written)), heads);
	// (and the step does write a bare list out where a browser of the list knows none: Chrome has them since 88)
	assert.deepEqual(headsOf(await stepped('a:not(.b, .c) { color: red; }', ['chrome 80'])), ['a:not(.b):not(.c)']);
});

test('the site\'s own minifier keeps every rule of every face that the stylesheet declares', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const faces = facesOf(written);
	assert.ok(faces.length >= 4);
	assert.deepEqual(facesOf(await minified(await stepped(written))), faces);
});
