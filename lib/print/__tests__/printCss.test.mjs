/**
 * printCss.test.mjs: the helper printCss.mjs itself, on made-up rules and on the partials of shared/css/print/. What
 * the other tests ask of the stylesheet hangs on it: a rule that it cuts in two is a rule that no test finds, and a
 * selector weighed wrongly wins in a test and loses in a browser. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of selector in the partials that weight() throws at: a piece of it in printCss.mjs, and a line in WEIGHTS
 *   with what it weighs in a browser, worked out by hand: ids, then classes, attributes and pseudo-classes, then names.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bareLists, letGo, notsOf, PARTIALS, rulesIn, rulesOf, said, siteTools, weight } from './printCss.mjs';
import { blocksOf, plain, selectorsOf } from './styleBlocks.mjs';

const textOf = (name) => readFileSync(new URL(`../../../css/print/${name}`, import.meta.url), 'utf8');
const spaced = (text) => text.replace(/\s+/g, ' ').trim();

test('a list of selectors is cut at its own commas alone: not in a bracket, nor in an attribute\'s, nor in quotes', () => {
	const cut = (list) => rulesIn(`${list} { color: red; }`).map(({ selector }) => selector);
	assert.deepEqual(cut('.a, .b'), ['.a', '.b']);
	assert.deepEqual(cut("pre:not(:is(.a pre, [class*='x_'], [data-y] pre)), .c"), ["pre:not(:is(.a pre, [class*='x_'], [data-y] pre))", '.c']);
	assert.deepEqual(cut(':is(ul, ol):not(:is(.a, :has(> ul, > ol))) > li,\n.b'), [':is(ul, ol):not(:is(.a, :has(> ul, > ol))) > li', '.b'], 'brackets in brackets, and a list over two lines');
	assert.deepEqual(cut("[title='a, b'], [title=\"(,\"] > p"), ["[title='a, b']", '[title="(,"] > p'], 'a comma and a bracket in quotes are words');
	assert.deepEqual(cut("[style*=';width:'], [style*='{'] > p"), ["[style*=';width:']", "[style*='{'] > p"], 'and so are the signs that end a declaration or open a block');
	assert.deepEqual(rulesIn('.a, .b { color: red; margin: 0 }').map(({ body }) => body.trim()), ['color: red; margin: 0', 'color: red; margin: 0'], 'each has all that the rule says');
});

test('comments are no part of a rule, and neither is the head of an @-rule around it', () => {
	const css = "/* .x, .y { color: blue; } */\n// (a word's apostrophe, and a comma)\n@media print {\n\t.a /* ,.z */, .b { color: red; }\n}\n@container (width > 3px) { .c { margin: 0; } }";
	assert.deepEqual(rulesIn(css).map(({ selector }) => spaced(selector)), ['.a', '.b', '.c']);
	assert.deepEqual(said(rulesIn('.a { width: auto !important; }')[0], 'width'), { value: 'auto', insists: true });
	assert.equal(said(rulesIn('.a { max-width: 3px; }')[0], 'width'), null, 'a property is asked for by its whole name');
});

test('every rule of every partial is found with its selector as it is written, whole', () => {
	// (held against styleBlocks.mjs, which reads a stylesheet sign by sign: every block that holds no other, in the order they stand)
	let lists = 0;
	for (const name of PARTIALS) {
		const text = plain(textOf(name));
		const blocks = blocksOf(text);
		const holds = new Set(blocks.flatMap((block, at) => (blocks[at + 1] && blocks[at + 1].above.length > block.above.length ? [block] : [])));
		const written = blocks.filter((block) => !holds.has(block)).flatMap((block) => selectorsOf(block.head));
		const found = rulesOf(name).map(({ selector }) => spaced(selector));
		assert.deepEqual(found, written, name);
		for (const selector of found) {
			assert.equal((selector.match(/\(/g) || []).length, (selector.match(/\)/g) || []).length, `${name}: ${selector}`);
			if (/\([^()]*,/.test(selector)) lists += 1;
		}
	}
	assert.ok(lists > 50, `and the partials have selectors with a list in them, which the cut at every comma took apart: ${lists}`);
});

/** What a selector weighs in a browser: [the selector, ids, classes with attributes and pseudo-classes, names with pseudo-elements]. */
const WEIGHTS = [
	['*', 0, 0, 0],
	['p', 0, 0, 1],
	['html[data-pe] .theme-doc-markdown p', 0, 2, 2],
	["html[data-pe] [style*='a, b'] > td + th", 0, 2, 3],
	['#a.b', 1, 1, 0],
	['a:hover::before', 0, 1, 2],
	['p:before', 0, 0, 2],
	['li:nth-last-child(2)', 0, 1, 1],
	// (as the heaviest of what they hold: an id beside a class; two parts of one selector against one class)
	[':is(.a, #b, .c .d)', 1, 0, 0],
	['[data-x]:not(:is(:first-child, #pe-a))', 1, 1, 0],
	["pre:not(:is(.theme-code-block pre, [class*='printCopy_'], [data-pe-gen] pre))", 0, 1, 2],
	['li:not(:is(:last-child, :has(> ul, > ol)))', 0, 1, 1],
	['ul:not(ol)', 0, 0, 2],
	['li:has(> ul > li.a)', 0, 1, 3],
	// (nothing, whatever stands in it)
	[':where(#a .b) img', 0, 0, 1],
	[':not(:where([class], #a)) p', 0, 0, 1],
	// (what a build makes of a bare list: the sum of its parts for the heaviest of them)
	[':not(.a, .b)', 0, 1, 0],
	[':not(:is(.a, .b))', 0, 1, 0],
	[':not(.a):not(.b)', 0, 2, 0],
	['&:not(.a)', 0, 1, 0],
];

test('a selector weighs what it weighs in a browser: :is(), :not() and :has() as the heaviest selector they hold, :where() nothing', () => {
	// ("the specificity of an :is(), :not(), or :has() pseudo-class is replaced by the specificity of the most specific complex selector in its selector list argument", Selectors Level 4)
	for (const [selector, ids, classes, names] of WEIGHTS) assert.equal(weight(selector), ids * 10000 + classes * 100 + names, selector);
	assert.throws(() => weight('a | b'), /cannot weigh/, 'and what it cannot read it says, for a weight that is a guess decides a test');
	// (every selector of the partials that is no @-rule's head can be weighed)
	const all = PARTIALS.flatMap((name) => rulesOf(name)).filter(({ selector }) => !selector.startsWith('@'));
	assert.ok(all.length > 500 && all.every(({ selector }) => weight(selector) >= 0));
});

test('a list right in a :not() is found wherever it stands, and a list in an :is() in it is none', () => {
	const found = [
		['.a:not(.b, .c) { }', ':not(.b, .c)'],
		['@media print { .a:not(.b, .c) { } }', ':not(.b, .c)'],
		['@container pe (width > 3px) { .a { .x { &:not(:first-child, [data-y]) { } } } }', ':not(:first-child, [data-y])'],
		['.a:not(\n\t.b,\n\t.c .d\n) { }', ':not( .b, .c .d )'],
		['.a:not(.b /* or */, .c) { }', ':not(.b , .c)'],
		['.z, :is(p, li:not(.b, :has(> ul, > ol))) > a { }', ':not(.b, :has(> ul, > ol))'],
		['.a:not(:is(.b, .c:not(.d, .e))) { }', ':not(.d, .e)'],
		["// it's a rule\n.a:not([title='x)'], .c) { }", ":not([title='x)'], .c)"],
	];
	for (const [css, list] of found) assert.deepEqual(bareLists(css), [list], css);
	assert.deepEqual(bareLists(found.map(([css]) => css).join('\n')), found.map(([, list]) => list), 'all of them, in their order');
	const none = [
		'.a:not(:is(.b, .c)) { }',
		'.a:not(:where(.b, .c)), .d { }',
		'.a:not(.b):not(.c) { }',
		'.a:not(:has(> ul, > ol)) { }',
		".a:not([title='b, c']) { }",
		'/* .a:not(.b, .c) */ .a:not(.b /* , .c */) { }',
		'// .a:not(.b, .c)\n.a { }',
		'.a:not(.b',
	];
	for (const css of none) assert.deepEqual(bareLists(css), [], css);
});

test('what a :not() lets go is told one by one, written in an :is(), in a :where() or in neither, with what stands before it', () => {
	const of = (selector) => notsOf(selector).map((one) => [one.before, letGo(one)]);
	assert.deepEqual(of('.a > div:not(:is([class], [style], :empty)) p'), [['.a > div', ['[class]', '[style]', ':empty']]]);
	assert.deepEqual(of('.a > div:not([class], [style])'), [['.a > div', ['[class]', '[style]']]]);
	assert.deepEqual(of('.a > div:not(:where([class], [style]))'), [['.a > div', ['[class]', '[style]']]]);
	assert.deepEqual(of('.a:not(:where([class]))'), [['.a', ['[class]']]]);
	assert.deepEqual(of('li:not(:last-child)'), [['li', [':last-child']]]);
	assert.deepEqual(of('li:not(:is(.a, .b) > p)'), [['li', [':is(.a, .b) > p']]], 'an :is() that is a part of a selector is no list of them');
	assert.deepEqual(of('a:not(.b:not(.c))').map(([, gone]) => gone), [['.b:not(.c)'], ['.c']], 'one in another is told as well');
	assert.deepEqual(of('a:not(.b) :is(p, q):not(.c)').map(([before]) => before), ['a', 'a:not(.b) :is(p, q)']);
});

test('the site\'s own CSS tools are named where they are not found, and read every rule of the stylesheet twice alike: as a development server gives it, and as a build is handed it', (t) => {
	const { missing, written, packed, partial, parse, ...steps } = siteTools();
	if (missing.length > 0) return void t.skip(`not found beside a site's Docusaurus: ${missing.join(', ')}`);
	const heads = (css) => {
		const found = [];
		parse(css).walkRules(({ selector }) => found.push(selector.replace(/['"\s]/g, '')));
		return found;
	};
	assert.ok(heads(written).length > 500, `${heads(written).length} rules`);
	assert.deepEqual(heads(packed), heads(written));
	assert.deepEqual(Object.keys(steps).sort(), ['built', 'cleaned', 'minified', 'stepped']);
	// (one partial by itself: the icon's is in the site's one stylesheet, not in the edition's, so it is read apart)
	assert.ok(heads(partial('_button.scss')).includes('.pe-print-btn') && !heads(written).includes('.pe-print-btn'), 'the icon\'s partial is read by itself');
	assert.deepEqual(heads(partial('_button.scss', 'compressed')), heads(partial('_button.scss')));
	assert.equal(steps.cleaned('.a { color: red; } .b { margin: 0; } .c { color: red; }'), '.a,.c{color:red}.b{margin:0}', 'the second minimizer moves rules: a build does so with every stylesheet');
});
