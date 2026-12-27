/**
 * la2-link-number.test.mjs: attacks on the number of a section after a link since it is one piece wherever the link stands
 * (css/print/_type.scss, a[data-pe-sec]::after). Two things are asked of the stylesheet: that no other rule takes the
 * number apart again, and that what may be cut "as a last resort" can still be cut. What the rules do on paper was looked
 * at on made-up pages in a real browser; the numbers are at the rules.
 *
 * HOW TO CHANGE IT
 *   A further mark the edition writes after a link is one entry in NUMBERS.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const CSS = new URL('../../../css/print/', import.meta.url);

/** Every rule of the print stylesheet as { file, selector, body }, comments left out (a rule inside another keeps the outer selector's text). */
const RULES = readdirSync(CSS).filter((name) => name.endsWith('.scss')).flatMap((file) => {
	const text = readFileSync(new URL(file, CSS), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	return Array.from(text.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selector, body]) => ({ file, selector: selector.trim().replace(/\s+/g, ' '), body: body.trim().replace(/\s+/g, ' ') }));
});

/** What the edition writes after a link, and the rule that makes it. */
const NUMBERS = { 'data-pe-sec': 'a section\'s number', 'data-pe-ref': 'a note\'s number' };
const ruleOf = (mark) => RULES.find(({ selector, body }) => selector === `html[data-pe] .theme-doc-markdown a[${mark}]::after` && body.includes(`attr(${mark})`));

/** True for a rule that holds the number's width beside words that wrap, and its digits on one line. */
const onePiece = (body) => /(^|; ?)flex: none;/.test(body) && /(^|; ?)white-space: nowrap;/.test(body);

test('a section\'s number is made in one place, as one piece, and no other rule of the edition speaks of it', () => {
	const rule = ruleOf('data-pe-sec');
	assert.equal(rule.file, '_type.scss');
	assert.ok(onePiece(rule.body), rule.body);
	// (The same was said a second time for the boxes of a site, where it was needed first: whoever changes the one has to
	// find the other, and it was heavy enough to undo what the last test asks for. A cell that may be cut anywhere, the
	// last resort of a table that does not fit, is the one exception.)
	const others = RULES.filter(({ selector }) => selector.includes('[data-pe-sec]') && !selector.includes('[data-pe-break]') && selector !== rule.selector);
	assert.deepEqual(others.map(({ file, selector }) => `${file}: ${selector}`), []);
});

test('a note\'s number after a link is one piece as well', () => {
	const { body } = ruleOf('data-pe-ref');
	assert.ok(onePiece(body), body);
});

test('a cell whose words may be cut as a last resort may cut the number too', () => {
	const cuts = RULES.filter(({ selector }) => selector.includes('[data-pe-break]'));
	assert.ok(cuts.some(({ body }) => /overflow-wrap: anywhere/.test(body)), 'the last resort itself');
	assert.ok(cuts.some(({ selector, body }) => /\[data-pe-(?:sec|break)\][^,]*::after/.test(selector) && /white-space: normal/.test(body)), 'a no-wrap number cannot be cut by overflow-wrap');
});
