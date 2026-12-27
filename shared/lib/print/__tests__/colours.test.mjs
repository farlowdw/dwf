/**
 * colours.test.mjs: the fitting rule for an author's own colours (../fit/colours.js) on a fake
 * page whose computed colours and boxes the test sets by hand: the colour helpers, the sheet's
 * ink read by a probe that leaves nothing behind, a painted box whose text takes the ink that
 * shows, an own ink moved until it can be read, the parts of a listing and of a drawing left
 * alone, a drawing's label on a shape, the words of a drawing that prints with its colours turned
 * over (data-pe-invert), the log, and the page given back to the letter.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   layOut() hands each element the colours a browser would compute for it (an inline colour
 *   as written, everything else as the case sets it). A new guard gets a case with the colours
 *   that call for it and one with colours that do not.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import colours, { contrast, cssRgb, ground, lift, rgb, sheetInk, under } from '../fit/colours.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const BLACK = { r: 0, g: 0, b: 0, a: 1 };
/** The dark tone's sheet. */
const DARK_SHEET = 'rgb(24, 25, 28)';

/**
 * A browser's colours and boxes for the fake page. The root holds the sheet's token; an inline
 * colour or background is computed as written; `set` gives an element more. Boxes are 0 unless
 * set with `box`.
 */
function layOut(view, sheet = 'rgb(255, 255, 255)') {
	const styles = new Map();
	const base = { display: 'block', visibility: 'visible', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)', fill: 'rgb(0, 0, 0)', fillOpacity: '1', opacity: '1' };
	view.win.getComputedStyle = (element) => {
		const all = { ...base };
		for (const [property, name] of [['color', 'color'], ['backgroundColor', 'background']]) {
			if (element.style.getPropertyValue(name)) all[property] = element.style.getPropertyValue(name);
		}
		Object.assign(all, styles.get(element));
		const tokens = element === view.doc.documentElement ? { '--pe-sheet': sheet } : {};
		return { ...all, getPropertyValue: (name) => tokens[name] || '' };
	};
	const prototype = Object.getPrototypeOf(view.doc.body);
	prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
	// Document order, as Node.compareDocumentPosition gives it: 4 when `other` comes after this.
	prototype.compareDocumentPosition = function order(other) {
		const all = view.doc.querySelectorAll('*');
		return all.indexOf(other) > all.indexOf(this) ? 4 : 2;
	};
	return {
		set: (element, values) => styles.set(element, { ...styles.get(element), ...values }),
		box: (element, left, top, width, height) => {
			element.getBoundingClientRect = () => ({ left, top, right: left + width, bottom: top + height, width, height });
		},
	};
}

/** The rule's log entry for this enter. */
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:colours').data;

test('the colour helpers read what Chrome reports and reckon contrast as WCAG does', () => {
	assert.deepEqual(rgb('rgb(1, 2, 3)'), { r: 1, g: 2, b: 3, a: 1 });
	assert.deepEqual(rgb('rgba(1, 2, 3, 0.5)'), { r: 1, g: 2, b: 3, a: 0.5 });
	assert.deepEqual(rgb('color(srgb 1 0.5 0 / 0.25)'), { r: 255, g: 127.5, b: 0, a: 0.25 });
	assert.equal(rgb('#fff'), null, 'a computed colour is never a hex value');
	assert.equal(cssRgb({ r: 1.4, g: 2.6, b: 3, a: 1 }), 'rgb(1,3,3)');
	assert.equal(contrast(BLACK, WHITE), 21);
	assert.equal(ground(WHITE), 'pale');
	assert.equal(ground(BLACK), 'deep');
	const navy = { r: 0, g: 0, b: 128, a: 1 };
	const sheet = rgb(DARK_SHEET);
	const lifted = lift(navy, sheet, 4.5);
	assert.ok(contrast(lifted, sheet) >= 4.5, 'moved until it can be read');
	assert.ok(lifted.b > lifted.r && lifted.b > lifted.g, 'and still blue');
});

test('the sheet\'s ink is read by a probe that leaves nothing behind, once per tone', () => {
	const view = fakeView();
	layOut(view, DARK_SHEET);
	const ctx = view.contextFor({});
	const before = pageText(view.doc);
	assert.deepEqual(sheetInk(ctx), rgb(DARK_SHEET));
	assert.equal(pageText(view.doc), before);
	assert.equal(ctx.ledger.size, 0, 'the probe\'s entries are taken back');
	assert.equal(sheetInk(ctx), sheetInk(ctx), 'kept for the page view');
	const box = view.text.appendChild(h(view.doc, 'div', { style: 'background: rgb(255, 243, 205)' }, h(view.doc, 'span', {}, 'x')));
	assert.deepEqual(under(ctx, box.firstElementChild, sheetInk(ctx)), { r: 255, g: 243, b: 205, a: 1 });
	assert.deepEqual(under(ctx, view.text, sheetInk(ctx)), rgb(DARK_SHEET), 'nothing painted: the sheet');
});

test('a probe that cannot be read is taken out of the page before the failure goes on', () => {
	const view = fakeView();
	layOut(view, DARK_SHEET);
	const read = view.win.getComputedStyle;
	view.win.getComputedStyle = (element) => {
		if (element.getAttribute('style') === `display:none;color:${DARK_SHEET}`) throw new Error('no style');
		return read(element);
	};
	const ctx = view.contextFor({});
	const before = pageText(view.doc);
	assert.throws(() => sheetInk(ctx), /no style/);
	assert.equal(pageText(view.doc), before, 'the probe is taken back in finally');
	assert.equal(ctx.ledger.size, 0);
});

test('text on a box an author painted takes the ink that shows there', () => {
	const view = fakeView();
	const { set } = layOut(view);
	const dark = view.text.appendChild(h(view.doc, 'span', { style: 'background: rgb(20, 30, 60)' }, 'on navy'));
	const fine = view.text.appendChild(h(view.doc, 'span', { style: 'background: rgb(255, 243, 205)' }, 'on cream'));
	const seeThrough = view.text.appendChild(h(view.doc, 'span', { style: 'background: rgba(20, 30, 60, 0.2)' }, 'faint'));
	const token = h(view.doc, 'span', { style: 'background: rgb(20, 30, 60)' }, 'kw');
	view.text.appendChild(h(view.doc, 'div', { class: 'token-line' }, token));
	const cell = view.text.appendChild(h(view.doc, 'div', { style: 'background: rgb(28, 38, 47)', 'data-pe-codecell': '' }));
	const stack = h(view.doc, 'span', { class: 'vlist-t' }, h(view.doc, 'span', { class: 'stretchy', style: 'background: rgb(0, 0, 90)' }));
	view.text.appendChild(h(view.doc, 'span', { class: 'katex' }, stack));
	set(stack, { color: 'rgb(0, 0, 0)' });
	colours.apply(view.contextFor({}));
	assert.equal(dark.getAttribute('data-pe-on'), 'deep');
	assert.equal(fine.hasAttribute('data-pe-on'), false, 'black on cream reads');
	assert.equal(seeThrough.hasAttribute('data-pe-on'), false, 'a see-through ground is passed by');
	assert.equal(token.hasAttribute('data-pe-on'), false, 'a listing\'s tokens are the palette\'s');
	assert.equal(cell.hasAttribute('data-pe-on'), false, 'a grid cell of listings is no author\'s box');
	assert.equal(stack.getAttribute('data-pe-on'), 'deep', 'KaTeX\'s colour box: the pair\'s own table takes the ink');
	assert.deepEqual(logged(view).boxes.map((entry) => entry.on), ['deep', 'deep']);
});

test('the painted boxes are all read before the first is marked, and a box inside a marked one is read again at its turn', () => {
	const view = fakeView();
	const { set } = layOut(view);
	const navy = 'background: rgb(20, 30, 60)';
	const boxes = [1, 2, 3, 4].map((n) => view.text.appendChild(h(view.doc, 'span', { style: navy }, `box ${n}`)));
	// a pale box inside a navy one: its text is the navy box's, black until that box is marked, pale after
	const inner = h(view.doc, 'span', { style: 'background: rgb(255, 243, 205)' }, 'cream inside navy');
	const outer = view.text.appendChild(h(view.doc, 'div', { style: navy }, inner));
	// and one whose ground is the ink it is given (currentColor): its ground follows the mark of what holds it
	const follows = h(view.doc, 'span', { style: 'background: currentcolor' }, 'the ink as a ground');
	const holder = view.text.appendChild(h(view.doc, 'div', { style: navy }, follows));
	const last = view.text.appendChild(h(view.doc, 'span', { style: navy }, 'after them'));
	// A browser's answer: the ink of a marked box, and of what it holds, is the mark's.
	const plain = view.win.getComputedStyle;
	const asked = [];
	let writes = 0;
	view.win.getComputedStyle = (element) => {
		asked.push({ element, writes });
		const all = plain(element);
		let ink = all.color;
		for (let node = element; node; node = node.parentElement) {
			const on = node.getAttribute && node.getAttribute('data-pe-on');
			if (on) { ink = on === 'deep' ? 'rgb(242, 244, 247)' : 'rgb(20, 22, 26)'; break; }
		}
		const ground = element.style.getPropertyValue('background') === 'currentcolor' ? ink : all.backgroundColor;
		return { ...all, color: ink, backgroundColor: ground };
	};
	set(inner, {});
	const ctx = view.contextFor({});
	const attr = ctx.ledger.attr.bind(ctx.ledger);
	ctx.ledger.attr = (...args) => { if (args[1] === 'data-pe-on') writes += 1; return attr(...args); };
	colours.apply(ctx);
	for (const box of [...boxes, outer, holder, last]) assert.equal(box.getAttribute('data-pe-on'), 'deep', box.textContent);
	// read in turn, the cream box was asked after the navy one around it was marked: pale ink on cream does not show
	assert.equal(inner.getAttribute('data-pe-on'), 'pale', 'the inner box is judged by the ink its marked holder gives it');
	// and the ground that is the ink: pale after the mark, with pale ink on it
	assert.equal(follows.getAttribute('data-pe-on'), 'pale', 'a ground that follows the ink is read after the mark too');
	// every box that stands in no marked one was read before anything was written
	const mine = (element) => asked.filter((one) => one.element === element);
	for (const box of [...boxes, outer, holder, last]) assert.deepEqual(mine(box).map((one) => one.writes), [0, 0], `${box.textContent}: its ground and its ink, both before the first mark`);
	// the two inside were read once with the rest, and once more at their turn, after the marks before them
	assert.deepEqual(mine(inner).map((one) => one.writes), [0, 0, 5, 5]);
	assert.deepEqual(mine(follows).map((one) => one.writes), [0, 0, 7, 7]);
	assert.deepEqual(logged(view).boxes.map((entry) => entry.on), ['deep', 'deep', 'deep', 'deep', 'deep', 'pale', 'deep', 'pale', 'deep']);
});

test('an own ink that would not show is moved until it can be read, its hue kept', () => {
	const view = fakeView();
	layOut(view, DARK_SHEET);
	const navy = view.text.appendChild(h(view.doc, 'span', { style: 'color: rgb(0, 0, 128)' }, 'navy word'));
	const pale = view.text.appendChild(h(view.doc, 'span', { style: 'color: rgb(250, 250, 210)' }, 'pale word'));
	const inLine = h(view.doc, 'span', { style: 'color: rgb(0, 0, 128)' }, 'kw');
	view.text.appendChild(h(view.doc, 'div', { class: 'token-line' }, inLine));
	const painted = h(view.doc, 'span', { style: 'color: rgb(0, 0, 128)' }, 'held');
	view.text.appendChild(h(view.doc, 'span', { 'data-pe-on': 'pale' }, painted));
	colours.apply(view.contextFor({}));
	assert.equal(navy.hasAttribute('data-pe-tint'), true);
	const fixed = rgb(navy.style.getPropertyValue('--pe-fix'));
	assert.ok(contrast(fixed, rgb(DARK_SHEET)) >= 4.5);
	assert.equal(pale.hasAttribute('data-pe-tint'), false, 'pale on the dark sheet reads');
	assert.equal(inLine.hasAttribute('data-pe-tint'), false);
	assert.equal(painted.hasAttribute('data-pe-tint'), false, 'its box already chose the ink');
	assert.equal(logged(view).inks.length, 1);
});

test('a drawing\'s label that would not show on its shape takes the ink that does; the rest is left', () => {
	const view = fakeView();
	const { set, box } = layOut(view);
	const shape = h(view.doc, 'rect', {});
	const hidden = h(view.doc, 'rect', {});
	const label = h(view.doc, 'text', {}, 'done');
	const readable = h(view.doc, 'text', {}, 'todo');
	const svg = h(view.doc, 'svg', {}, h(view.doc, 'defs', {}, hidden), shape, label, readable);
	view.text.appendChild(h(view.doc, 'div', { class: 'docusaurus-mermaid-container' }, svg));
	const twinLabel = h(view.doc, 'text', {}, 'twin');
	const twin = h(view.doc, 'svg', {}, twinLabel);
	view.text.appendChild(h(view.doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'light' }, twin));
	box(svg, 0, 0, 400, 200);
	box(twin, 0, 0, 400, 200);
	box(shape, 10, 10, 200, 50);
	box(label, 50, 20, 60, 20);
	box(readable, 250, 20, 60, 20);
	box(twinLabel, 50, 20, 60, 20);
	set(shape, { fill: 'rgb(240, 240, 240)' });
	set(hidden, { fill: 'rgb(0, 0, 0)' });
	set(label, { fill: 'rgb(250, 250, 250)' });
	set(readable, { fill: 'rgb(0, 0, 0)' });
	set(twinLabel, { fill: 'rgb(250, 250, 250)' });
	colours.apply(view.contextFor({}));
	assert.equal(label.getAttribute('data-pe-on'), 'pale', 'white on the pale shape');
	assert.equal(readable.hasAttribute('data-pe-on'), false, 'black on the sheet reads');
	assert.equal(twinLabel.getAttribute('data-pe-on'), 'pale', 'the other tone\'s drawing is guarded too: white on the white sheet');
	assert.equal(logged(view).labels.length, 2);
});

test('the words of a drawing that prints turned over are judged as it is drawn, before the turn: on the sheet turned over where they stand bare, and on a shape as ever', () => {
	// ("every colour read here is the one it is drawn in, before the turn, so what lies under its bare words is the sheet
	//  turned over as well. Held against the white sheet, the pale words of a drawing made for the dark mode were given dark
	//  ink, and the turn made that pale again: on paper 24 words of three diagrams of one page stood pale grey on white.")
	/** What a drawing's words are marked with: each [its ink, what it stands on], on a sheet of this colour. */
	const marks = (sheet, turned, words) => {
		const view = fakeView();
		const { set, box } = layOut(view, sheet);
		const svg = h(view.doc, 'svg', {});
		box(svg, 0, 0, 1000, 60 * words.length);
		const labels = words.map(([ink, shape, html], at) => {
			const top = 60 * at;
			if (shape) {
				const rect = svg.appendChild(h(view.doc, 'rect', {}));
				box(rect, 0, top, 200, 50);
				set(rect, { fill: shape });
			}
			const label = html ? h(view.doc, 'span', {}, 'word') : h(view.doc, 'text', {}, 'word');
			svg.appendChild(html ? h(view.doc, 'foreignObject', {}, h(view.doc, 'div', {}, label)) : label);
			box(label, 50, top + 10, 60, 20);
			set(label, { [html ? 'color' : 'fill']: ink });
			return label;
		});
		view.text.appendChild(h(view.doc, 'div', { class: 'docusaurus-mermaid-container', ...(turned ? { 'data-pe-invert': '' } : {}) }, svg));
		colours.apply(view.contextFor({}));
		return labels.map((label) => label.getAttribute('data-pe-on'));
	};
	const white = 'rgb(255, 255, 255)';
	const words = [
		['rgb(230, 230, 230)', null, false],
		['rgb(230, 230, 230)', null, true],
		// (just readable on black: on a sheet with one of its colours not turned it is not)
		['rgb(94, 94, 94)', null, false],
		['rgb(20, 20, 20)', null, false],
		// (on an opaque shape: the shape is what it stands on, turned over or not)
		['rgb(250, 250, 250)', 'rgb(240, 240, 240)', false],
		['rgb(20, 20, 20)', 'rgb(240, 240, 240)', false],
		// (on one that lets the sheet through)
		['rgb(250, 250, 250)', 'rgba(120, 120, 120, 0.6)', false],
	];
	assert.deepEqual(marks(white, true, words), [null, null, null, 'deep', 'pale', null, null], 'turned over: the pale words of a dark drawing print dark, and need no other ink');
	assert.deepEqual(marks(white, false, words), ['pale', 'pale', null, null, 'pale', null, 'pale'], 'printed as it is drawn');
	// (the dark tone's sheet, turned over, is pale)
	assert.deepEqual(marks(DARK_SHEET, true, words.slice(0, 4)), ['pale', 'pale', null, null]);
	assert.deepEqual(marks(DARK_SHEET, false, words.slice(0, 4)), [null, null, 'deep', 'deep']);
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	layOut(view, DARK_SHEET);
	view.text.appendChild(h(view.doc, 'span', { style: 'color: rgb(0, 0, 128)' }, 'navy word'));
	view.text.appendChild(h(view.doc, 'span', { style: 'background: rgb(20, 30, 60); color: rgb(0, 0, 0)' }, 'box'));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	colours.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
