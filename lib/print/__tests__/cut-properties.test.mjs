/**
 * cut-properties.test.mjs: the two properties the engine writes the picture of a cut frame into, --pe-rule-cut on a box
 * whose rule ends above a sheet's foot and --pe-frame-cut on a listing whose frame does (../measure/marks.js,
 * ../measure/breaks.js): each stands in the stylesheet as a property that is not handed down, and nothing asks for one
 * anywhere but on the box that carries its mark. Read from the stylesheets themselves, no browser.
 *
 * WHY BOTH
 *   A property of a page's own is handed down to everything in the box it is written on, and the browser works out the
 *   style of each of these anew at every writing: of nearly every element of a page printed with its dropdowns open. Made
 *   known with `inherits: false` (@property) it is the box's alone. That takes nothing away as long as the picture is
 *   drawn by the marked box itself: a rule for something in it, or for a layer drawn before or after it, would find no
 *   picture there and draw none, without a word anywhere. (_boxes.scss draws a box's frame on such a layer, and so asks
 *   for its two properties by name: box-frames.test.mjs.)
 *
 * HOW TO CHANGE IT
 *   A rule that must draw the picture on another box than the marked one: hand the property on by name (inherit) in that
 *   rule, as _boxes.scss does, and say so in the second and third test. A third property of this kind: a line in PICTURES.
 *   What readersOf() makes of a selector is held by the last test: a new way to write one goes in there first.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { planBreaks, readBreaks, writeBreaks } from '../measure/breaks.js';
import { MARKS } from '../measure/marks.js';
import { inkPage } from './inkPages.mjs';
import { blocksOf, given, partsOf, plain, selectorsOf, SHEETS } from './styleBlocks.mjs';
import { laidView, listing, on, place, pour, SHEET, sheetsApi } from './t6-sheets.mjs';

/** The properties, each with the mark of the boxes it is written on. */
const PICTURES = [[MARKS.cutProperty, MARKS.cut], [MARKS.frameProperty, MARKS.framed]];

const SHARED = new URL('../../../', import.meta.url);

/** The brackets of a :not(), an :is() and their like cut out of a selector's last part: what is left is said of the element itself. */
function bare(compound) {
	let out = compound;
	for (let before = null; before !== out;) {
		before = out;
		out = out.replace(/:[\w-]+\((?:[^()]*)\)/g, '');
	}
	return out;
}

/**
 * Who asks for a property in a stylesheet: { boxes, others }, selectors. `boxes`: those whose element is the marked one
 * itself; `others`: all the rest, a layer before or after it and whatever stands in it among them.
 */
function readersOf(css, property, mark) {
	const found = { boxes: [], others: [] };
	for (const { head, own } of blocksOf(css)) {
		if (!own.some((declaration) => new RegExp(`var\\(\\s*${property}\\s*[,)]`).test(declaration))) continue;
		for (const selector of selectorsOf(head)) {
			const last = bare(partsOf(selector).at(-1));
			found[last.includes(`[${mark}]`) && !/::|:(?:before|after|first-l)/.test(last) ? 'boxes' : 'others'].push(selector);
		}
	}
	return found;
}

test('each property is made known once, at the head of no other rule, as one of any form that is not handed down', () => {
	for (const [property] of PICTURES) {
		const known = SHEETS.flatMap(([name, css]) => blocksOf(css).filter(({ head }) => head === `@property ${property}`).map((block) => ({ name, ...block })));
		assert.equal(known.length, 1, `${property}: ${known.map(({ name }) => name).join(', ')}`);
		const [{ name, own, above }] = known;
		assert.match(name, /^css\/print\//);
		assert.deepEqual(above, [], `${property} stands in ${above.join(' in ')}`);
		assert.deepEqual(Object.fromEntries(own.map((one) => one.split(/\s*:\s*/))), { syntax: '\'*\'', inherits: 'false' }, property);
	}
});

test('no rule asks for either but on the box that carries its mark: on nothing in the box, and on no layer of it', () => {
	for (const [property, mark] of PICTURES) {
		const readers = SHEETS.map(([name, css]) => [name, readersOf(css, property, mark)]);
		assert.deepEqual(readers.flatMap(([name, { others }]) => others.map((selector) => `${name}: ${selector}`)), [], property);
		assert.equal(readers.flatMap(([, { boxes }]) => boxes).length, 1, `${property}: the one rule that draws it`);
	}
});

test('no rule sets either or hands it on, and no script draws with one: the picture is the engine\'s, on the box\'s own style', () => {
	for (const [property] of PICTURES) {
		const set = SHEETS.flatMap(([name, css]) => blocksOf(css).filter((block) => given(block, property) !== null).map(({ head }) => `${name}: ${head}`));
		assert.deepEqual(set, [], property);
		const engine = new URL('lib/print/', SHARED);
		const scripts = readdirSync(engine, { recursive: true }).filter((name) => name.endsWith('.js') && readFileSync(new URL(name, engine), 'utf8').includes(`var(${property}`));
		assert.deepEqual(scripts, [], property);
	}
});

/** A listing of twelve lines that a sheet cuts after its sixth: its box is drawn to the foot of the first sheet, 80 px under that line. */
function cutListing() {
	const view = laidView();
	const block = listing(view.doc, Array.from({ length: 12 }, (_, n) => `line ${n + 1}`));
	view.text.textContent = '';
	view.text.appendChild(block);
	assert.deepEqual(pour(block, { top: SHEET - 200 }), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
	place(block, on(0, SHEET - 200, SHEET), on(1, 0, 120));
	return { ...view, ctx: view.contextFor({ paper: 'letter' }), api: sheetsApi({ sheets: 2 }) };
}

test('the engine writes each picture on the box it gives the mark, and gives no box one without the other', () => {
	const pages = [cutListing(), ...Array.from({ length: 6 }, (_, at) => inkPage(at + 1))];
	const written = PICTURES.map(() => 0);
	pages.forEach(({ ctx, api, text }, page) => {
		const plan = planBreaks(ctx);
		writeBreaks(ctx, plan, readBreaks(ctx, plan, api, true), true);
		PICTURES.forEach(([property, mark], at) => {
			const drawn = text.querySelectorAll('*').filter((element) => element.style.getPropertyValue(property));
			const marked = text.querySelectorAll(`[${mark}]`);
			assert.ok(drawn.length === marked.length && drawn.every((element, n) => element === marked[n]), `page ${page}, ${property}`);
			written[at] += drawn.length;
		});
	});
	assert.ok(written[0] > 20 && written[1] === 1, `written: ${written.join(', ')}`);
});

test('what is asked of a stylesheet here tells the marked box from what stands in it, before it and beside it', () => {
	const own = ['[data-pe-cut]', '.a [data-pe-cut]:not(#pe-a)', 'details[data-pe-cut][open]', '.a > .b[data-pe-cut]:is(.c, .d)'];
	const others = [
		'[data-pe-cut]::before', '[data-pe-cut]:after', '[data-pe-cut] > summary', '[data-pe-cut] *', '[data-pe-cut] + p', '.a:has([data-pe-cut])',
		'.a:not([data-pe-cut])', '.a:is(.b, [data-pe-cut]:not(.c))', '.a',
	];
	const says = (selector, value = 'var(--pe-rule-cut)') => readersOf(plain(`// a comment { }\n.x { color: red; }\n${selector} { color: red; background: ${value} !important; }`), '--pe-rule-cut', 'data-pe-cut');
	for (const selector of own) assert.deepEqual(says(selector), { boxes: [selector], others: [] }, selector);
	for (const selector of others) assert.deepEqual(says(selector), { boxes: [], others: [selector] }, selector);
	// (a list is told one by one; a rule in another is read by its own head; a fallback is still a question; another property is none)
	assert.deepEqual(says('[data-pe-cut], [data-pe-cut] p'), { boxes: ['[data-pe-cut]'], others: ['[data-pe-cut] p'] });
	assert.deepEqual(readersOf('[data-pe-cut] { color: red; &::before { background: var(--pe-rule-cut); } }', '--pe-rule-cut', 'data-pe-cut'), { boxes: [], others: ['&::before'] });
	assert.deepEqual(says('.a', 'var( --pe-rule-cut, none)'), { boxes: [], others: ['.a'] });
	assert.deepEqual(says('.a', 'var(--pe-rule-cutter)'), { boxes: [], others: [] });
	// (and a property made known inside a rule, where a browser does not take it, is seen to stand there)
	assert.deepEqual(blocksOf('@media print { .a { @property --x { inherits: false; } } }').at(-1), { head: '@property --x', own: ['inherits: false'], above: ['@media print', '.a'] });
});
