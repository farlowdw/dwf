/**
 * la2-rule-and-shut.test.mjs: attacks on two statements about the print stylesheet. That an author's rule (hr) is drawn as
 * an edge and never as a fill: no other rule of the edition, in any of its files, may draw it otherwise. And that a
 * dropdown that prints closed is held to what stands before it and never to what follows: only its title asks for that,
 * and nothing the engine marks says it of the dropdown itself. That the browser hears the title's wish no further than
 * the dropdown is seen on paper only (a PDF of 960 made-up cases: none tied; a held line in its place: all).
 *
 * HOW TO CHANGE IT
 *   A rule for hr in one more file of the stylesheet is read here by itself; what it may say is in ALLOWED.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import details from '../forms/details.js';
import { runApply } from '../registry.js';
import { h } from './fakeDom.mjs';
import { formsView, listsOf } from './formsPage.mjs';

const CSS = new URL('../../../css/print/', import.meta.url);

/** Every rule of the print stylesheet as { file, selectors, body }: comments left out, a list of selectors taken apart. */
const RULES = readdirSync(CSS).filter((name) => name.endsWith('.scss')).flatMap((file) => {
	const text = readFileSync(new URL(file, CSS), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	return Array.from(text.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, selectors, body]) => ({ file, selectors: selectors.split(/,(?![^(]*\))/).map((one) => one.trim().replace(/\s+/g, ' ')), body: body.trim().replace(/\s+/g, ' ') }));
});

/** The last part of a selector: the element it speaks of. */
const lastOf = (selector) => selector.split(/[\s>+~]+(?![^(]*\))/).pop();

/** What a rule of the edition may say of an author's rule or of the line in it. */
const ALLOWED = {
	background: /^none$/,
	height: /^(?:auto|0)$/,
	border: /^0$/,
	'border-block': /^(?:0|[\d.]+pt solid transparent)$/,
	'border-top': /^[\d.]+pt solid var\(--[\w-]+\)$/,
	'border-top-color': /^transparent$/,
};

test('no file of the print stylesheet draws an author\'s rule as a fill, gives it a height, or takes its line away for good', () => {
	const about = RULES.flatMap((rule) => rule.selectors.filter((selector) => /^hr(?![\w-])/.test(lastOf(selector))).map((selector) => ({ ...rule, selector })));
	assert.ok(about.some(({ file }) => file === '_type.scss'), 'the rules that draw it');
	const drawn = about.filter(({ selector, body }) => /::before$/.test(selector) && /border-top: [\d.]+pt solid /.test(body));
	assert.equal(drawn.length, 1, 'the line is drawn in one place');
	for (const { file, selector, body } of about) {
		// (the site's own rules below the text are taken off paper whole: _page.scss)
		if (/display: none/.test(body) || /~ hr$/.test(selector)) continue;
		for (const [, name, value] of body.matchAll(/(?:^|; ?)([\w-]+): ([^;]+?)(?: !important)?(?=;|$)/g)) {
			if (/^background-|^(?:min|max)-height$|^(?:block-size|outline|box-shadow|opacity|visibility)$/.test(name)) assert.fail(`${file}: ${selector} says ${name}`);
			if (ALLOWED[name]) assert.match(value, ALLOWED[name], `${file}: ${selector} { ${name}: ${value} }`);
		}
	}
	// (one of no height, whose room a sheet's head gives up, has its line on a box set by position: a line in it would be a height again)
	const hollow = about.filter(({ selector, body }) => !/::/.test(selector) && /(?:^|; ?)height: 0(?:;|$)/.test(body));
	assert.equal(hollow.length, 1, 'the rule on paper');
	for (const { file, selector } of hollow) {
		const line = about.find((other) => other.file === file && other.selector === `${selector}::before`);
		assert.match(line ? line.body : '', /(?:^|; ?)position: absolute(?:;|$)/, `${file}: ${selector}::before`);
	}
});

test('nothing holds a dropdown that prints closed to what comes after it: no rule for the dropdown itself, and no mark on it or on the next block', () => {
	for (const { file, selectors, body } of RULES) {
		if (!/break-after: avoid/.test(body)) continue;
		for (const selector of selectors) assert.doesNotMatch(lastOf(selector), /^details(?![\w-])/, `${file}: ${selector}`);
	}
	for (const next of ['p', 'div', 'h2', 'table', 'details']) {
		let shut;
		let after;
		const view = formsView({
			build: (doc) => {
				shut = h(doc, 'details', {}, h(doc, 'summary', {}, 'Shown on a click'), h(doc, 'p', {}, 'Hidden'));
				after = next === 'details' ? h(doc, 'details', {}, h(doc, 'summary', {}, 'Another')) : h(doc, next, {}, 'What follows.');
				return [h(doc, 'p', {}, 'Some words of a text that take a line and a half of the sheet, and then a few more of them.'), shut, after];
			},
		});
		runApply(view.contextFor({ details: 'asis' }), listsOf(details));
		assert.deepEqual(shut.getAttributeNames(), ['data-pe-tied'], `before a ${next}: held to what stands above it`);
		assert.deepEqual(after.getAttributeNames(), [], `the ${next} after it`);
	}
});
