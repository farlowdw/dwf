/**
 * root-tokens.test.mjs: what two readings of a settle rest on, held to the stylesheets. A settle reads the sheet's margins
 * at its first step and goes by them to its last (../measure/settle.js > measurer, margins(); settle-margins.test.mjs), and
 * it reads the spacing tokens under the layout of the page that stands, for tries written when that page is taken away
 * (../measure/lastsheet.js > fewerHoles; spaces-tokens.test.mjs).
 *
 * WHAT MUST BE TRUE OF THE RULES
 *   Both readings are of the root, and both are used for a page that has changed since. That is right as long as the rules
 *   that give the root these tokens ask for nothing but the root's own attributes: fewerHoles looks whether those are as
 *   they were, and the margins hang on the reader's choices alone, which stand from the first step to the last. A rule that
 *   asked what the page holds (html:has(...)), or a margin reckoned from a space, would have another value after a change
 *   nobody looks for: the sheets are then counted with margins the page is not printed with, or every space is written
 *   from a wrong one. Nothing would say so.
 *
 * HOW TO CHANGE IT
 *   A new choice of the reader's that sets margins or spaces: its attribute goes into CHOICES. A token given to a box in
 *   the page and not to the root is no matter of these readings, and not looked at here. A rule that has to ask for more:
 *   the readings go first (read the token where it is used), then this test.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MARGIN_TOKENS } from '../measure/constants.js';
import { LEADING, SPACES, TYPE } from '../measure/lastsheet.js';
import { blocksOf, given, partsOf, plain, selectorsOf, SHEETS } from './styleBlocks.mjs';

const MARGINS = Object.values(MARGIN_TOKENS);
const GIVING = [...SPACES, ...TYPE, ...LEADING];

/** The attributes of the root that say what the reader chose, set before a settle begins and by none of its steps. */
const CHOICES = ['data-pe', 'data-pe-size', 'data-pe-density', 'data-pe-face'];

/** True for a selector whose element may be the root: its last part begins with no other tag, no class and no id (alone, those are a box's of the page). */
const forRoot = (selector) => /^(?:html\b|:root\b|[*:[&])/.test(partsOf(selector).at(-1));

/** The rules of a stylesheet that give the root one of `names`: [{ selector, above, values: [[name, value]] }]. */
function rulesFor(css, names) {
	return blocksOf(css).flatMap((block) => {
		const values = names.map((name) => [name, given(block, name)]).filter(([, value]) => value !== null);
		return values.length ? selectorsOf(block.head).filter(forRoot).map((selector) => ({ selector, above: block.above, values })) : [];
	});
}

/** The attributes a selector asks of the root; null where it asks for anything else, of the root or of the page. */
function asked(selector) {
	const parts = /^(?:html|:root)((?:\[[\w-]+(?:=(?:'[^']*'|"[^"]*"|[\w-]+))?\])*)$/.exec(selector);
	return parts && Array.from(parts[1].matchAll(/\[([\w-]+)/g), ([, name]) => name);
}

const RULES = SHEETS.flatMap(([name, css]) => rulesFor(css, [...GIVING, ...MARGINS]).map((rule) => ({ name, ...rule })));

test('the rules that give the root its spaces, its type and its margins ask for the reader\'s choices on the root and for nothing else', () => {
	for (const { name, selector, above } of RULES) {
		const attributes = asked(selector);
		assert.ok(attributes && attributes.every((attribute) => CHOICES.includes(attribute)), `${name}: ${selector}`);
		assert.deepEqual(above, [], `${name}: ${selector} stands in ${above.join(' in ')}`);
	}
	const found = new Set(RULES.flatMap(({ values }) => values.map(([token]) => token)));
	assert.deepEqual([...GIVING, ...MARGINS].filter((token) => !found.has(token)), [], 'every token has a rule');
});

test('a margin is a plain length, reckoned from no other token: smaller spaces leave it as it is', () => {
	const values = RULES.flatMap((rule) => rule.values.filter(([token]) => MARGINS.includes(token)));
	assert.ok(values.length > MARGINS.length, 'a density has margins of its own');
	for (const [token, value] of values) assert.match(value, /^\d*\.?\d+in$/, token);
	assert.deepEqual(GIVING.filter((token) => MARGINS.includes(token)), []);
});

test('what is asked of a stylesheet here finds the rules for the root, and tells what the root says of itself from what the page holds', () => {
	const rules = (selector) => rulesFor(plain(`/* a comment */\n${selector} { color: red; --pe-gap: 3pt; }`), GIVING);
	const asks = (selector) => rules(selector).map((rule) => asked(rule.selector));
	assert.deepEqual(asks('html[data-pe]'), [['data-pe']]);
	assert.deepEqual(asks(':root[data-pe][data-pe-size=\'s\'], html[data-pe][data-pe-density=compact]'), [['data-pe', 'data-pe-size'], ['data-pe', 'data-pe-density']]);
	for (const selector of ['html[data-pe]:has(.a)', 'html[data-pe]:not([data-pe-size])', 'html:focus-within', '[data-pe]', '*', '.a html', 'html.a']) assert.deepEqual(asks(selector), [null], selector);
	for (const selector of ['html[data-pe] .a', 'html[data-pe] table', '.a', 'html[data-pe] > body']) assert.deepEqual(rules(selector), [], selector);
	assert.deepEqual(rulesFor('@media print { html[data-pe] { &:has(.a) { --pe-gap: 3pt; } } }', GIVING), [{ selector: '&:has(.a)', above: ['@media print', 'html[data-pe]'], values: [['--pe-gap', '3pt']] }]);
	assert.deepEqual(rulesFor('html { --pe-gap-other: 3pt; margin: var(--pe-gap); }', GIVING), []);
});
