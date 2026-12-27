/**
 * forms-closed.test.mjs: the paper form of a part that a component of the site keeps closed on the
 * screen and that is no <details> (../forms/closed.js), on a fake page: the shared dropdown
 * (DropDownIC) as a line of its own and in a sentence, the note where it prints closed, what a line
 * with one belongs to, how "open" leaves it; any other control that says it is closed, and which
 * controls are no part of the text; what "open" can open and what it says of the rest; the count for
 * the options step, and the page given back to the letter. How the note and the sign look is for a
 * real page; that the stylesheet draws them at all is read from its text here. Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new rule of the form is a case here with the smallest page that shows it. The markup dropDown()
 *   makes is the component's own (shared/components/DropDownIC/index.jsx): when that changes, this does.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runApply } from '../registry.js';
import closed from '../forms/closed.js';
import details from '../forms/details.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, itemsOf, listsOf } from './formsPage.mjs';

/** A shared dropdown as it stands in the page: its trigger and, right after it, the panel that holds its text. */
function dropDown(doc, words, { open = false } = {}) {
	const span = (name, attributes, ...children) => h(doc, 'span', { class: `${name}_x1`, ...attributes }, ...children);
	const id = `r-${words}`;
	return [
		span('trigger', { role: 'button', tabindex: '0', 'aria-expanded': String(open), 'aria-controls': id },
			span('title', {}, span('tail', {}, span('words', {}, words), span('arrow', { 'aria-hidden': 'true' }, '>')))),
		h(doc, 'div', { id, class: open ? 'panel_x1 shown_x1 open_x1' : 'panel_x1', ...(open ? {} : { inert: '' }) },
			h(doc, 'div', { class: 'clip_x1' }, h(doc, 'div', { class: 'box_x1' }, h(doc, 'p', {}, `What ${words} holds.`)))),
	];
}

/** One written as a block of its own: the component wraps the two in a box. */
const row = (doc, words, options) => h(doc, 'div', { class: 'block_x1' }, ...dropDown(doc, words, options));

/** The facts an enter starts with, as page.js counts them. */
const counted = (ctx, details = 0) => {
	ctx.facts.has = { details };
	return ctx;
};

/** The marks of this form and of the dropdowns' on an element, in short. */
const marks = (element) => ['data-pe-folded', 'data-pe-folded-row', 'data-pe-tied', 'data-pe-stub', 'data-pe-leads'].filter((name) => element.hasAttribute(name)).map((name) => name.slice(8)).join(' ');

test('a shared dropdown that prints closed gets the note of a closed one, and the box it has to itself the look of a line; an open one gets nothing', () => {
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.block = row(doc, 'Proof');
			at.alone = h(doc, 'div', { class: 'ddic-paragraph' }, ' ', ...dropDown(doc, 'Alone'), ' ');
			at.sentence = h(doc, 'div', { class: 'ddic-paragraph' }, 'Here the ', ...dropDown(doc, 'word'), ' is said in passing.');
			at.beside = h(doc, 'div', { class: 'ddic-paragraph' }, h(doc, 'strong', {}, 'See'), ...dropDown(doc, 'beside'));
			at.item = h(doc, 'li', {}, ...dropDown(doc, 'item'));
			at.open = row(doc, 'Open', { open: true });
			return [at.block, at.alone, at.sentence, at.beside, h(doc, 'ul', {}, at.item), at.open];
		},
	});
	const before = pageText(view.doc);
	const ctx = counted(view.contextFor({ details: 'asis' }), 2);
	runApply(ctx, listsOf(closed));
	const trigger = (box) => box.querySelector('[role="button"]');
	for (const name of ['block', 'alone', 'sentence', 'beside', 'item']) assert.equal(trigger(at[name]).getAttribute('data-pe-folded'), 'COLLAPSED', name);
	assert.equal(trigger(at.open).hasAttribute('data-pe-folded'), false, 'open on the screen: its text prints');
	assert.deepEqual(Object.keys(at).filter((name) => at[name].hasAttribute('data-pe-folded-row')), ['block', 'alone'], 'a line of its own is a box that holds nothing else');
	assert.equal(at.block.querySelector('[inert]') !== null, true, 'the closed text stays as it was');
	assert.deepEqual(ctx.facts.forms.closed, { found: 6, applied: 6, failed: 0, notReady: 0 });
	assert.deepEqual(itemsOf(view.log, 'closed'), [], 'the log has their number and does not name each: a name is a walk of its section');
	assert.equal(ctx.facts.has.details, 8, 'they count with the dropdowns of the page: the options step offers the choice for them');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('with everything open no part is marked, and a closed one\'s text can be reached again while the edition is on', () => {
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.shut = row(doc, 'Proof');
			at.open = row(doc, 'Open', { open: true });
			return [at.shut, at.open];
		},
	});
	const before = pageText(view.doc);
	const ctx = counted(view.contextFor({ details: 'open' }));
	runApply(ctx, listsOf(closed));
	assert.equal(view.text.querySelectorAll('[data-pe-folded], [data-pe-folded-row], [data-pe-tied]').length, 0);
	assert.equal(at.shut.querySelectorAll('[inert]').length, 0, 'what is inert is left out of a PDF\'s own structure');
	assert.deepEqual(ctx.facts.forms.closed, { found: 2, applied: 2, failed: 0, notReady: 0 });
	assert.equal(ctx.facts.has.details, 2);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a closed line belongs to the block before it, as a closed dropdown does, and short lines between closed ones are not chained', () => {
	const at = {};
	const view = formsView({
		build: (doc) => {
			const p = (words) => h(doc, 'p', {}, words);
			Object.assign(at, {
				lead: p('Two short statements follow, and each has its proof kept closed until somebody asks for it.'),
				one: p('One.'),
				first: row(doc, 'First'),
				two: p('Two.'),
				second: row(doc, 'Second'),
				third: row(doc, 'Third'),
				shut: h(doc, 'details', {}, h(doc, 'summary', {}, 'More'), p('Kept closed.')),
				statement: h(doc, 'blockquote', {}, p('A.'), p('B.')),
				fourth: row(doc, 'Fourth'),
			});
			return Object.values(at);
		},
	});
	const before = pageText(view.doc);
	const ctx = counted(view.contextFor({ details: 'asis' }), 2);
	runApply(ctx, listsOf(details, closed));
	assert.deepEqual(Object.fromEntries(Object.entries(at).map(([name, block]) => [name, marks(block)])), {
		lead: '',
		one: 'tied stub',
		first: 'folded-row tied',
		two: 'stub',
		second: 'folded-row tied',
		third: 'folded-row',
		shut: '',
		statement: 'leads',
		fourth: 'folded-row tied',
	});
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the form does its work where the page could not be counted', () => {
	let shut;
	const view = formsView({ build: (doc) => [(shut = row(doc, 'Proof'))] });
	const ctx = view.contextFor({ details: 'asis' });
	ctx.facts.has = null;
	runApply(ctx, listsOf(closed));
	assert.equal(shut.firstElementChild.getAttribute('data-pe-folded'), 'COLLAPSED');
	assert.deepEqual(view.log.read().issues, []);
	assert.equal(ctx.facts.has, null);
});

test('the stylesheet draws the note, the sign and the line of a closed part only where the page prints as on screen', () => {
	const css = readFileSync(new URL('../../../css/print/_dropdowns-tabs.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const rules = Array.from(css.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, selector, body]) => ({ selector: selector.trim(), body }));
	const about = rules.filter(({ selector }) => selector.includes('data-pe-folded'));
	assert.ok(about.some(({ selector, body }) => /::after$/.test(selector) && /content:[^;]*attr\(data-pe-folded\)/.test(body)), 'the note');
	assert.ok(about.some(({ selector, body }) => /::before$/.test(selector) && /border/.test(body)), 'the sign');
	assert.ok(about.some(({ selector, body }) => /\[data-pe-folded-row\]$/.test(selector) && /border-left: 1\.5pt dotted/.test(body)), 'the line beside it');
	assert.equal(about.some(({ body }) => /margin[^;]*!important/.test(body)), false, 'the space under the last thing in a box is the box\'s own: no margin here may win over that');
});

test('no other piece of the engine writes this form\'s marks: the stylesheet would draw the note on whatever has them, in the count or on paper', () => {
	const engine = new URL('../', import.meta.url);
	const files = readdirSync(engine, { recursive: true }).filter((name) => name.endsWith('.js'));
	assert.ok(files.length > 50, 'the engine was read');
	assert.deepEqual(files.filter((name) => readFileSync(new URL(name, engine), 'utf8').includes("'data-pe-folded")).sort(), ['forms/closed.js', 'forms/details.js']);
});

/** A button of a component no list knows, with what it says of itself. */
const button = (doc, words, attributes = {}, ...more) => h(doc, 'button', { type: 'button', ...attributes }, words, ...more);

test('any control of the text that says it is closed prints as a closed part: a button not expanded, and a switch that is off and stands alone', () => {
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.expands = button(doc, 'More of it', { 'aria-expanded': 'false' });
			at.link = h(doc, 'a', { href: '#more', 'aria-expanded': 'false' }, 'The rest');
			at.bar = h(doc, 'div', { role: 'button', 'aria-expanded': 'false', tabindex: '0' }, h(doc, 'span', {}, 'A bar'), h(doc, 'svg', {}));
			at.toggle = button(doc, 'show it', { 'aria-pressed': 'false' });
			at.within = button(doc, 'why', { 'aria-expanded': 'false' });
			at.open = button(doc, 'Open now', { 'aria-expanded': 'true' });
			at.pressed = button(doc, 'Pressed', { 'aria-pressed': 'true' });
			return [h(doc, 'div', { class: 'card' }, at.expands), h(doc, 'p', {}, at.link), at.bar, h(doc, 'div', { class: 'foot' }, at.toggle), h(doc, 'p', {}, 'It is so (', at.within, ').'), at.open, at.pressed];
		},
	});
	const before = pageText(view.doc);
	const ctx = counted(view.contextFor({ details: 'asis' }), 1);
	runApply(ctx, listsOf(closed));
	for (const name of ['expands', 'link', 'bar', 'toggle', 'within']) assert.equal(at[name].getAttribute('data-pe-folded'), 'COLLAPSED', name);
	assert.deepEqual(['expands', 'link', 'bar', 'toggle', 'within'].map((name) => at[name].getAttribute('data-pe-folded-bare')), ['line', 'line', 'line', 'line', 'words'], 'the note stands bare after a control of its own, in brackets in a sentence');
	for (const name of ['open', 'pressed']) assert.deepEqual(at[name].getAttributeNames().filter((one) => one.startsWith('data-pe')), [], name);
	assert.equal(ctx.facts.has.details, 1, 'none of them can be opened: the options step has nothing to offer for them');
	assert.deepEqual(issuesOf(view.log), [], 'closed as on the screen is what was asked for');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a control that is no part of the text is passed over: a sign without words, what opens a menu, one of a set, a tool, and what the site leaves off paper', () => {
	const view = formsView({
		build: (doc) => {
			const shut = { 'aria-expanded': 'false' };
			const off = { 'aria-pressed': 'false' };
			return [
				h(doc, 'div', { class: 'signs' }, button(doc, ' ', shut, h(doc, 'svg', {}))),
				h(doc, 'div', {}, button(doc, 'Choose', { ...shut, 'aria-haspopup': 'menu' }), button(doc, 'Tab', { ...shut, role: 'tab' })),
				h(doc, 'div', { class: 'columns' }, button(doc, '1', { 'aria-pressed': 'true' }), button(doc, '2', off), button(doc, '3', off)),
				h(doc, 'div', { role: 'group' }, h(doc, 'span', {}, button(doc, 'left', off)), h(doc, 'span', {}, button(doc, 'right', off))),
				h(doc, 'div', { role: 'toolbar' }, button(doc, 'Wrap', off)),
				h(doc, 'nav', {}, button(doc, 'Contents', shut)),
				h(doc, 'section', { 'data-ce-mode': 'read' }, button(doc, 'Output', shut)),
				h(doc, 'div', { class: 'theme-code-block' }, button(doc, 'Copy', off)),
				h(doc, 'div', { class: 'deck' }, h(doc, 'div', { class: 'tools' }, button(doc, 'Study', shut))),
			];
		},
	});
	view.win.matchMedia = () => ({ matches: false });
	const rule = (selectorText, display) => ({ type: 1, selectorText, style: { getPropertyValue: (name) => (name === 'display' ? display : '') } });
	view.doc.styleSheets = [{ media: { mediaText: '' }, cssRules: [rule('.card', 'none'), { type: 4, media: { mediaText: 'print' }, cssRules: [rule('.deck .tools', 'none'), rule('&:is(', 'none'), rule('.signs', 'block')] }] }];
	const before = pageText(view.doc);
	const ctx = counted(view.contextFor({ details: 'asis' }));
	runApply(ctx, listsOf(closed));
	assert.deepEqual(itemsOf(view.log, 'closed'), []);
	assert.deepEqual(view.log.read().issues, []);
	assert.equal(pageText(view.doc), before);
	view.doc.styleSheets = [];
	runApply(ctx, listsOf(closed));
	assert.equal(itemsOf(view.log, 'closed').length, 1, 'with no such rule of the site the last one prints, and says that it is closed');
});

test('with everything open a control\'s part is opened where the page holds it, and left closed with its note, and told of, where it does not', () => {
	const at = {};
	const view = formsView({
		build: (doc) => {
			const shut = (name) => ({ 'aria-expanded': 'false', 'aria-controls': name });
			at.hidden = button(doc, 'Hidden', shut('part-1'));
			at.first = h(doc, 'div', { id: 'part-1', 'aria-hidden': 'true', hidden: '' }, 'Its text.');
			at.folded = button(doc, 'Folded', shut('part-0 part-2'));
			at.second = h(doc, 'div', { id: 'part-2' }, h(doc, 'p', {}, 'More text.'));
			at.fold = h(doc, 'div', { class: 'collapse' }, at.second);
			at.empty = button(doc, 'Empty', shut('part-3'));
			at.nameless = button(doc, 'show it', { 'aria-pressed': 'false' });
			return [at.hidden, at.first, h(doc, 'section', {}, h(doc, 'h3', {}, at.folded), at.fold), h(doc, 'div', {}, at.empty), h(doc, 'div', { id: 'part-3' }, ' '), h(doc, 'div', {}, at.nameless)];
		},
	});
	view.win.getComputedStyle = (element) => ({ display: element === at.second ? 'none' : 'grid', getPropertyValue: () => '' });
	const before = pageText(view.doc);
	const marked = (element) => element.getAttributeNames().filter((name) => name.startsWith('data-pe')).map((name) => `${name.slice(8)}=${element.getAttribute(name)}`);

	const open = counted(view.contextFor({ details: 'open' }));
	runApply(open, listsOf(closed));
	assert.deepEqual(['first', 'fold', 'second', 'hidden', 'folded'].map((name) => marked(at[name])), [['folded-part=open'], ['folded-part=open'], ['folded-part=open block'], ['folded-bare=open'], ['folded-bare=open']]);
	assert.deepEqual(at.first.getAttributeNames(), ['id', 'data-pe-folded-part'], 'nothing that hides it is left');
	assert.deepEqual(['empty', 'nameless'].map((name) => at[name].getAttribute('data-pe-folded')), ['COLLAPSED', 'COLLAPSED'], 'an empty part has no text to print');
	assert.deepEqual(issuesOf(view.log).map(([code, severity, data]) => [code, severity, Object.keys(data)]), [['closed-part-left', 'info', ['el']], ['closed-part-left', 'info', ['el']]]);
	assert.deepEqual(itemsOf(view.log, 'closed').map(({ what }) => what), ['its part opened', 'its part opened', 'left closed: its text is not in the page', 'left closed: its text is not in the page']);
	assert.equal(open.facts.has.details, 2, 'two of them are the option\'s to open');
	open.ledger.restore();
	assert.equal(pageText(view.doc), before);

	const asis = counted(view.contextFor({ details: 'asis' }));
	runApply(asis, listsOf(closed));
	assert.deepEqual(['first', 'second', 'fold'].map((name) => marked(at[name])), [['folded-part=shut'], ['folded-part=shut'], []], 'closed on the screen is closed on paper');
	assert.equal(asis.facts.has.details, 2, 'and they are offered');
	asis.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
