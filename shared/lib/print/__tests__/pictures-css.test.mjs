/**
 * pictures-css.test.mjs: what the print stylesheet does to a picture's size (shared/css/print/_pictures.scss and
 * whatever partial holds a picture's height), and to the places Mermaid draws and measures in while the sheets are shown:
 * laid out, out of sight, and at their own size though the preview draws the page at another.
 * Reads the partials as they are written; no browser. The engine's half is in pictures.test.mjs. Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new rule that holds a picture's height by a length of the stylesheet's (max-height: var(--…)) needs its fellow
 *   for a picture with a width of its own, img[data-pe-ratio]; the first test names the one that has none.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { said as winning } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';
import { PARTIALS, rulesOf, said, weight } from './printCss.mjs';

const all = PARTIALS.flatMap((name) => rulesOf(name).map((rule) => ({ ...rule, name })));

test('wherever a sheet holds a picture\'s height, a picture with a width of its own is held by that width too, and keeps its shape', () => {
	const held = all.filter((rule) => /\simg$/.test(rule.selector) && /^var\(/.test((said(rule, 'max-height') || {}).value || ''));
	// (a picture whose width the same rule sets free keeps its shape by itself: an animation's frame)
	const bound = held.filter((rule) => (said(rule, 'width') || {}).value !== 'auto');
	assert.deepEqual(bound.map((rule) => rule.name).sort(), ['_landscape.scss', '_pictures.scss'], 'the sheet\'s tallest, and a landscape sheet\'s');
	const shaped = all.filter((rule) => /\simg\[data-pe-ratio\]$/.test(rule.selector));
	for (const rule of bound) {
		const length = /^var\((--[\w-]+)/.exec(said(rule, 'max-height').value)[1];
		const where = /\.pe-land\b/.test(rule.selector);
		const fellow = shaped.find((one) => /\.pe-land\b/.test(one.selector) === where);
		assert.ok(fellow, `${rule.name}: ${rule.selector}`);
		assert.match(said(fellow, 'max-width').value, new RegExp(`^min\\(100%, calc\\(var\\(${length}[^)]*\\) \\* var\\(--pe-ratio\\)\\)\\)$`), 'the column\'s width, or the one its shape makes of the tallest height');
	}
	assert.deepEqual(shaped.map((rule) => said(rule, 'height')).filter(Boolean), [{ value: 'auto', insists: true }], 'and its height follows, whatever its own style says');
});

test('no picture is stretched to a box that is not its shape, and a site\'s own rule for one that fills its box holds', () => {
	const fits = all.filter((rule) => /\bimg$/.test(rule.selector) && said(rule, 'object-fit'));
	const everyone = fits.filter((rule) => !/\.pe-/.test(rule.selector));
	assert.deepEqual(everyone.map((rule) => [rule.selector, said(rule, 'object-fit')]), [[':where(html[data-pe] .theme-doc-markdown) img', { value: 'contain', insists: false }]]);
});

test('a picture in a list item has as much room over it as under it, and no more in all than the list gave it', () => {
	const [rule] = all.filter((one) => /\[data-pe-in-item\]$/.test(one.selector));
	const [over, under] = ['margin-top', 'margin-bottom'].map((side) => said(rule, side));
	assert.deepEqual(over, under);
	assert.deepEqual(over, { value: 'calc((1em + var(--pe-item-p-gap)) / 2)', insists: true }, 'the box\'s own room under it (1em) and the paragraph\'s over it');
	const paragraph = all.find((one) => /\sli > p$/.test(one.selector) && said(one, 'margin-bottom'));
	assert.deepEqual(said(paragraph, 'margin-bottom'), { value: 'var(--pe-item-p-gap)', insists: true }, 'the room the list\'s rule leaves over it');
	assert.ok(weight(rule.selector) > weight(paragraph.selector), 'a paragraph that holds only a picture is a paragraph in an item too');
});

test('what Mermaid puts at the end of the page to draw in, or to take the size of a line of text, is laid out while the sheets are shown, with no room and out of sight; nothing else there is', () => {
	// (not laid out, a line of text had no size and the diagram failed: "svg element not in render tree")
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const at = (tag, attributes = {}) => doc.body.appendChild(h(doc, tag, attributes));
	const places = { 'the theme\'s own drawing': at('div', { id: 'dmermaid-svg-7' }), 'the drawing for the paper': at('div', { id: 'dpe-mermaid-7' }), 'the svg a text is measured in, which has no name': at('svg') };
	const others = [at('div'), at('div', { id: 'menu' }), at('section')];
	for (const media of ['screen', 'print']) {
		for (const [what, place] of Object.entries(places)) {
			const got = Object.fromEntries(['display', 'position', 'width', 'height', 'overflow', 'visibility'].map((property) => [property, winning(place, property, { media })]));
			assert.deepEqual(got, { display: 'block', position: 'absolute', width: '100%', height: '0', overflow: 'hidden', visibility: 'hidden' }, `${what}: ${media}`);
		}
	}
	for (const other of others) assert.equal(winning(other, 'display', { media: 'print' }), 'none', 'whatever else lives there is off paper');
	const drawn = text.appendChild(h(doc, 'svg'));
	assert.notEqual(winning(drawn, 'visibility', { media: 'print' }), 'hidden', 'a drawing of the text is seen');
});

test('and what Mermaid takes the size of there is drawn at its own size: the place is scaled back by what the preview draws the page at, from its corner, wherever Mermaid makes one', () => {
	// ("While the sheets are shown <body> is drawn through the preview's transform, a scale in it (0.75 in a window of 1440 px),
	//  and Mermaid takes the size of a label as it is drawn: every box was made for three quarters of its words")
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	const place = (tag, id) => doc.body.appendChild(h(doc, tag, id ? { id } : {}));
	const places = [place('div', 'dmermaid-svg-7'), place('div', 'dpe-mermaid-7'), place('svg')];
	for (const media of ['screen', 'print']) {
		for (const one of places) {
			// (the scale is told to <body> alone and is not handed down, so that a new scale restyles nothing else: the
			//  place asks for <body>'s by name. With no preview up nobody has told one, and it is the property's first
			//  value, 1: the place as it is. pager.js > registerScale)
			assert.equal(winning(one, '--pe-shown-scale', { media }), 'inherit', `${one.getAttribute('id') || one.localName}: ${media}: asked of <body>`);
			assert.equal(winning(one, 'transform-origin', { media }), '0 0', 'from the corner that the body is scaled from');
		}
	}
	assert.equal(winning(text.appendChild(h(doc, 'svg')), 'transform', { media: 'screen' }), null, 'a drawing of the text is shown as the sheets are');
	// (in the rule that lays the place out, so for each of its selectors, and with that rule's weight: two ids more, and it insists)
	const laid = all.filter((rule) => /^html\[data-pe\] body > /.test(rule.selector) && (said(rule, 'visibility') || {}).value === 'hidden');
	const scaled = all.filter((rule) => (said(rule, 'transform') || {}).value?.includes('--pe-shown-scale'));
	assert.deepEqual(scaled, laid);
	assert.deepEqual(laid.map((rule) => rule.selector), ["html[data-pe] body > [id^='dmermaid-svg-']:not(#pe-a):not(#pe-b)", "html[data-pe] body > [id^='dpe-mermaid-']:not(#pe-a):not(#pe-b)", 'html[data-pe] body > svg:not(#pe-a):not(#pe-b)']);
	for (const rule of laid) {
		assert.ok(weight(rule.selector) > 20000, rule.selector);
		assert.equal(said(rule, 'transform').value, 'scale(calc(1 / var(--pe-shown-scale, 1)))', 'one over the scale the page is drawn at');
		assert.equal(said(rule, '--pe-shown-scale').value, 'inherit', `${rule.selector}: and that scale is <body>'s`);
		for (const property of ['transform', 'transform-origin']) assert.equal(said(rule, property).insists, true, `${rule.selector}: ${property}`);
	}
	// (the preview says its scale under that name, beside its own transform and for the same corner)
	const pager = readFileSync(new URL('../preview/pager.js', import.meta.url), 'utf8');
	assert.match(pager, /const SCALE_PROPERTY = '--pe-shown-scale';/);
	// (a number that is not handed down, 1 where nobody says it: a new scale on <body> then restyles <body> and these places, not the page)
	assert.match(pager, /registerProperty\(\{ name: SCALE_PROPERTY, syntax: '<number>', inherits: false, initialValue: '1' \}\)/);
	assert.match(pager, /const BODY_RULE = '[^']*transform-origin: 0 0 !important;'/);
});
