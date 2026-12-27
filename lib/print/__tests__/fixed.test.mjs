/**
 * fixed.test.mjs: the paper form of a box fixed or stuck to the screen (../forms/fixed.js) on a
 * fake page whose positions the test sets by hand: a fixed box is left out, listed in the facts
 * and logged; a box stuck by its own style is set in place; one stuck by a class and the engine's
 * own nodes are not looked at; formulas, lines of listings and drawings are not looked into, and
 * every other box is, in the page's order; the form runs after every other; and the page comes
 * back to the letter. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   layOut() gives each element the position a browser would compute and the offset parent it
 *   would report (none for a fixed box). A new kind of box gets a case with its position. The fake
 *   page has no namespaces: a test that needs a drawing says so on its elements.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fixed from '../forms/fixed.js';
import { FORMS, runApply } from '../registry.js';
import { MADE } from '../page.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/**
 * A browser's positions for the fake page: `place(element, position, offsetParent)` sets one;
 * every other element is static with an offset parent.
 */
function layOut(view) {
	const positions = new Map();
	view.win.getComputedStyle = (element) => ({ position: positions.get(element) || 'static', getPropertyValue: () => '' });
	const prototype = Object.getPrototypeOf(view.doc.body);
	Object.defineProperty(prototype, 'offsetParent', { configurable: true, get() { return this.parentElement; } });
	return (element, position, offsetParent) => {
		positions.set(element, position);
		Object.defineProperty(element, 'offsetParent', { configurable: true, value: offsetParent });
		return element;
	};
}

/** A page with one box of each kind, and a ctx for one enter with the facts the life cycle gives. */
function setUp() {
	const view = fakeView();
	const place = layOut(view);
	const add = (element) => view.text.appendChild(element);
	const badge = place(add(h(view.doc, 'div', { style: 'position: fixed; bottom: 12px' }, 'badge')), 'fixed', null);
	const byClass = place(add(h(view.doc, 'div', { class: 'floating' }, 'button')), 'fixed', null);
	const stuck = place(add(h(view.doc, 'div', { style: 'position: sticky; top: 0' }, 'bar')), 'sticky', view.text);
	const stuckByClass = place(add(h(view.doc, 'div', { class: 'sticky' }, 'side')), 'sticky', view.text);
	const hidden = place(add(h(view.doc, 'div', {}, 'gone')), 'static', null);
	const ours = place(add(h(view.doc, 'div', { [MADE]: '' }, 'ours')), 'fixed', null);
	const ctx = view.contextFor({});
	ctx.facts.fixedLeftOut = [];
	return { view, ctx, badge, byClass, stuck, stuckByClass, hidden, ours };
}

test('a fixed box is found whether its own style or a class fixed it; a stuck one by its own style', () => {
	const { ctx, badge, byClass, stuck } = setUp();
	const found = fixed.find(ctx);
	assert.equal(found.length, 3);
	assert.ok(found[0] === badge && found[1] === byClass && found[2] === stuck, 'in the order of the page');
});

test('under a transformed <body> a fixed box has <body> for its offset parent, and is found all the same', () => {
	const { view, ctx, badge, byClass, stuck } = setUp();
	const { body } = view.doc;
	for (const box of [badge, byClass]) Object.defineProperty(box, 'offsetParent', { configurable: true, value: body });
	// (a box of the text that is not fixed and has <body> for its offset parent is asked and passed by)
	const plain = view.text.appendChild(h(view.doc, 'div', {}, 'plain'));
	Object.defineProperty(plain, 'offsetParent', { configurable: true, value: body });
	const found = fixed.find(ctx);
	assert.equal(found.length, 3);
	assert.ok(found[0] === badge && found[1] === byClass && found[2] === stuck, 'in the order of the page');
});

test('a formula, a line of a listing and a drawing are looked at like any box, but not into: a fixed box inside them is not found', () => {
	const view = fakeView();
	const { doc, text } = view;
	const place = layOut(view);
	const box = (tag, attributes, ...children) => place(h(doc, tag, { ...attributes, style: 'position: fixed' }, ...children), 'fixed', null);
	const svg = (element) => Object.assign(element, { namespaceURI: 'http://www.w3.org/2000/svg' });
	// Each is fixed by its own style and holds another that is, a level or two down.
	const formula = box('span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, box('span', { class: 'vlist' }, 'x')));
	const display = box('span', { class: 'katex-display' }, box('span', {}, 'y'));
	const line = box('span', { class: 'token-line' }, h(doc, 'span', { class: 'token' }, box('span', {}, 'let')));
	// (A drawing's labels are HTML inside it, as a diagram's are: not looked into either.)
	const drawing = svg(box('svg', {}, svg(h(doc, 'g', {}, svg(box('text', {}, 'A')))), svg(h(doc, 'foreignObject', {}, box('div', {}, 'a label')))));
	const before = box('div', {}, 'before');
	const after = box('div', {}, 'after');
	text.appendChild(before);
	text.appendChild(h(doc, 'p', {}, 'Given ', formula, '.'));
	text.appendChild(display);
	text.appendChild(h(doc, 'pre', {}, h(doc, 'code', {}, line)));
	text.appendChild(drawing);
	text.appendChild(after);
	assertSame(fixed.find(view.contextFor({})), [before, formula, display, line, drawing, after]);
});

test('every other box of the text is looked at, once each and in the order of the page; the text itself and what is outside it are not', () => {
	const view = fakeView();
	const place = layOut(view);
	// The whole article fixed: whatever is looked at is found.
	for (const element of [view.article, ...view.article.querySelectorAll('*')]) place(element, 'fixed', null);
	const into = '.katex, .katex-display, .token-line';
	const all = Array.from(view.text.querySelectorAll('*'));
	const lookedAt = all.filter((element) => !element.parentElement.closest(into));
	assert.ok(lookedAt.length > 20 && lookedAt.length < all.length, 'the sample page has boxes of both kinds');
	assertSame(fixed.find(view.contextFor({})), lookedAt);
	// The last box of all, and none.
	while (view.text.childNodes.length > 1) view.text.removeChild(view.text.childNodes[1]);
	assertSame(fixed.find(view.contextFor({})), Array.from(view.text.querySelectorAll('*')));
	view.text.removeChild(view.text.childNodes[0]);
	assertSame(fixed.find(view.contextFor({})), []);
});

test('a fixed box is left out, listed in the facts and logged; a stuck one is set where it was written', () => {
	const { view, ctx, badge, byClass, stuck, stuckByClass } = setUp();
	runApply(ctx, { forms: [fixed], fit: [], furniture: [] });
	assert.equal(badge.getAttribute('data-pe-hide'), 'fixed');
	assert.equal(byClass.getAttribute('data-pe-hide'), 'fixed');
	assert.equal(stuck.getAttribute('data-pe-unfix'), 'sticky');
	assert.equal(stuckByClass.hasAttribute('data-pe-unfix'), false, 'one stuck by a class prints in place anyway');
	assert.equal(ctx.facts.fixedLeftOut.length, 2);
	assert.ok(ctx.facts.fixedLeftOut.every((name) => typeof name === 'string' && name.length > 0));
	const { issues, forms } = view.log.read();
	assert.deepEqual(issues.map(({ code, severity }) => [code, severity]), [['fixed-box-left-out', 'info'], ['fixed-box-left-out', 'info']]);
	assert.deepEqual(forms[0].items.map((item) => item.what), ['left-out', 'left-out', 'unfixed']);
	assert.deepEqual(ctx.facts.forms.fixed, { found: 3, applied: 3, failed: 0, notReady: 0 });
});

test('the form runs after every other, as the prototype looked for these boxes last', () => {
	for (const form of FORMS) if (form !== fixed) assert.ok(form.order < fixed.order, `${form.id} runs first`);
});

test('the page comes back to the letter', () => {
	const { view, ctx } = setUp();
	const before = pageText(view.doc);
	runApply(ctx, { forms: [fixed], fit: [], furniture: [] });
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
