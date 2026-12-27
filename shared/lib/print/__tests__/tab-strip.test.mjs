/**
 * tab-strip.test.mjs: the strip of names over a tab's panel (../forms/tabs.js, css/print/_dropdowns-tabs.scss). A reader
 * of the paper must always see which tabs there are and which one a panel is, so this holds the code to it: every panel
 * that prints opens with the names of ALL the tabs of its set, in the page's order, and with its own one marked; where
 * not all of them print a note says how many do; a name is a copy of what the tab holds, with nothing in it to press, to
 * go to or to announce as a tab, and no id twice on the page; the page comes back to the letter. And that the strip is
 * never the last thing on a sheet, as far as marks and rules say it (what the browser makes of them is for real sheets:
 * a heading over it looks past it, the stylesheet holds it to its panel). The label rule of measure/siteBoxes.js has its
 * case in siteBoxes.test.mjs, the paragraph under a strip in keeps.test.mjs.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   What a strip says is read back by stripsOf(): the marked name in brackets, the note after a bar. A tab with something
 *   new in its name is one more case of 'a name is a copy'. The stylesheet is read as text; how a strip looks is judged
 *   on a printed sheet.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import tabs, { STRIP } from '../forms/tabs.js';
import { planBreaks, readBreaks } from '../measure/breaks.js';
import { MADE } from '../page.js';
import { runApply } from '../registry.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, listsOf, tabSet, textOf } from './formsPage.mjs';
import { rulesOf, said } from './printCss.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

const PANEL = '[role="tabpanel"]';

/** The strips of a set's own panels, by panel, as text: `[One] Two Three | 1/3 on paper`; null for a panel with none. */
function stripsOf(set) {
	return set.querySelectorAll(':scope > div > [role="tabpanel"]').map((panel) => {
		const strip = panel.childNodes.find((node) => node.nodeType === 1 && node.classList.contains(STRIP));
		if (!strip) return null;
		assertSame(strip, panel.firstChild, 'the strip opens its panel');
		const note = strip.querySelector('.pe-tabs-note');
		const names = strip.querySelectorAll('.pe-tab').map((name) => (name.classList.contains('pe-tab-on') ? `[${textOf(name)}]` : textOf(name)));
		return `${names.join(' ')}${note ? ` | ${textOf(note)}` : ''}`;
	});
}

/** A page with one set of tabs, the form run on it: { set, view, ctx, before }. */
function printed(options, ...set) {
	const made = {};
	const view = formsView({ build: (doc) => [made.set = tabSet(doc, ...set)] });
	const before = pageText(view.doc);
	const ctx = view.contextFor(options);
	runApply(ctx, listsOf(tabs));
	assert.deepEqual(issuesOf(view.log), []);
	return { ...made, view, ctx, before };
}

test('the open tab alone: its panel opens with the names of all the tabs, its own marked, and a note says one of them prints', () => {
	const { set, view, ctx, before } = printed({ tabs: 'active' }, ['Problem', 'Solution', 'Schema'], 1);
	assert.deepEqual(stripsOf(set), [null, 'Problem [Solution] Schema | 1/3 on paper', null], 'a panel that does not print has no strip');
	const strip = set.querySelector(`.${STRIP}`);
	assert.equal(textOf(strip), 'Problem Solution Schema 1/3 on paper', 'read as text: the names, a space between two, then the note');
	assert.ok(strip.hasAttribute(MADE), 'it is the edition\'s own');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('every tab: each panel has the whole strip, its own tab marked, and no note where all of them print', () => {
	const { set, view, ctx, before } = printed({ tabs: 'all' }, ['One', 'Two', 'Three'], 0);
	assert.deepEqual(stripsOf(set), ['[One] Two Three', 'One [Two] Three', 'One Two [Three]']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the tabs a reader left out stay in the strips by name, and the note counts what is left', () => {
	const { set, view, ctx, before } = printed({ tabs: 'all', tabsOff: ['Two'] }, ['One', 'Two', 'Three'], 0);
	assert.deepEqual(stripsOf(set), ['[One] Two Three | 2/3 on paper', null, 'One Two [Three] | 2/3 on paper']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	const none = printed({ tabs: 'all', tabsOff: ['One', 'Two'] }, ['One', 'Two'], 0);
	assert.deepEqual(stripsOf(none.set), [null, null]);
	assert.equal(none.set.getAttribute('data-pe-skip'), '');
	const active = printed({ tabs: 'active', tabsOff: ['One'] }, ['One', 'Two'], 0);
	assert.deepEqual(stripsOf(active.set), ['[One] Two | 1/2 on paper', null], 'only with every tab printed');
});

test('a set that makes a panel only when its tab is opened: the strip names the others in both ways, the note under the set stays', () => {
	for (const [option, more] of [['active', 0], ['all', 1]]) {
		const { set, view, ctx, before } = printed({ tabs: option }, ['One', 'Two', 'Three'], 2, [2]);
		assert.deepEqual(stripsOf(set), ['One Two [Three] | 1/3 on paper'], option);
		assert.equal(set.querySelectorAll('.pe-tabs-more').length, more, option);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
});

test('a set in a panel of another has a strip of its own tabs, and the outer one of the outer', () => {
	const made = {};
	const view = formsView({ build: (doc) => {
		made.inner = tabSet(doc, ['Inner 1', 'Inner 2'], 1);
		made.outer = tabSet(doc, ['Outer 1', 'Outer 2'], 0, [0, 1], (at) => (at === 0 ? [made.inner] : ['other']));
		return [made.outer];
	} });
	const before = pageText(view.doc);
	const ctx = view.contextFor({ tabs: 'active' });
	runApply(ctx, listsOf(tabs));
	assert.deepEqual(stripsOf(made.outer), ['[Outer 1] Outer 2 | 1/2 on paper', null]);
	assert.deepEqual(stripsOf(made.inner), [null, 'Inner 1 [Inner 2] | 1/2 on paper']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a name is a copy of what the tab holds: code, a formula and a picture stay; nothing in it is pressed, gone to or announced as a tab, and no id is there twice', () => {
	const marked = (doc) => [
		h(doc, 'code', { id: 'made-id' }, 'useState'),
		' and ',
		h(doc, 'svg', { role: 'img', 'aria-label': 'A sign', onclick: 'go()' }),
		h(doc, 'a', { href: '/docs/x', tabindex: '0' }, h(doc, 'em', { role: 'button', 'aria-pressed': 'true' }, 'a link')),
		h(doc, 'button', { type: 'button', id: 'press' }, 'a button'),
		h(doc, 'label', { for: 'field' }, 'a field', h(doc, 'input', { id: 'field' })),
		h(doc, 'img', { src: 'a.png', alt: 'A picture', loading: 'lazy' }),
		h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, 'twice'), h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' }, 'x')),
	];
	const made = {};
	const view = formsView({ build: (doc) => [made.set = tabSet(doc, [marked(doc), 'Plain'], 0)] });
	const before = pageText(view.doc);
	const ctx = view.contextFor({ tabs: 'all' });
	runApply(ctx, listsOf(tabs));
	const strips = made.set.querySelectorAll(`.${STRIP}`);
	assert.equal(strips.length, 2);
	for (const strip of strips) {
		const [name] = strip.querySelectorAll('.pe-tab');
		assert.equal(textOf(name), 'useState and a linka buttona fieldx', 'its words, a formula once');
		for (const tag of ['code', 'em', 'svg', 'img', '.katex-html']) assert.equal(name.querySelectorAll(tag).length, 1, tag);
		assert.equal(strip.querySelectorAll('a, button, label, input, .katex-mathml').length, 0);
		const attributes = strip.querySelectorAll('*').flatMap((element) => element.getAttributeNames());
		assert.deepEqual(attributes.filter((name_) => /^(id|on|tabindex|for|aria-pressed|aria-selected)/.test(name_)), []);
		assert.deepEqual(strip.querySelectorAll('[role]').map((element) => element.getAttribute('role')), ['img'], 'a picture is one on paper too');
		assert.equal(name.querySelector('svg').getAttribute('aria-label'), 'A sign');
		assert.equal(name.querySelector('img').getAttribute('loading'), 'eager', 'a picture that waits to be scrolled to would not be there');
		assert.equal(name.querySelector('.katex-html').getAttribute('aria-hidden'), 'true');
	}
	assert.equal(made.set.querySelectorAll('#made-id').length, 1);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a set whose names take more than one line is told, for the place of the note', () => {
	const long = Array.from({ length: 11 }, (_, at) => `Database number ${at + 1}`);
	const isLong = (names) => printed({ tabs: 'active' }, names, 0).set.querySelector(`.${STRIP}`).classList.contains('pe-tabs-long');
	assert.equal(isLong(long), true);
	assert.equal(isLong(long.slice(0, 6)), false, 'they stand on one line');
	assert.equal(isLong(['Short', 'x'.repeat(200), 'Last']), true, 'also by one name: where it has no room beside the note, the stylesheet gives the note a line of its own');
});

test('a panel no tab belongs to gets no strip, and a set with no panel none either', () => {
	const extra = printed({ tabs: 'all' }, ['One', 'Two'], 0, [0, 1, 1]);
	assert.deepEqual(stripsOf(extra.set), ['[One] Two', 'One [Two]', null]);
	const empty = printed({ tabs: 'all' }, ['One', 'Two'], 0, []);
	assert.equal(empty.set.querySelectorAll(`.${STRIP}`).length, 0);
});

test('a heading with nothing but the strip under it at a sheet\'s foot is left alone there: it moves over with the panel', () => {
	const roomOf = (withInk) => {
		const { doc, text, contextFor } = laidView();
		const heading = place(h(doc, 'h3', {}, 'A heading'), on(0, 800, 830));
		place(heading.firstChild, on(0, 800, 830));
		const name = h(doc, 'span', { class: 'pe-tab' }, 'One');
		const strip = place(h(doc, 'div', { class: STRIP, [MADE]: '' }, name), on(0, 850, 870));
		place(name, on(0, 850, 870));
		place(name.firstChild, on(0, 850, 865));
		const words = h(doc, 'p', {}, 'The words of the panel.');
		place(words, withInk ? on(0, 875, 895) : on(1, 0, 20));
		place(words.firstChild, withInk ? on(0, 875, 895) : on(1, 0, 20));
		const pieces = withInk ? [on(0, 850, 895)] : [on(0, 850, SHEET), on(1, 0, 20)];
		const panel = place(h(doc, 'div', { role: 'tabpanel' }, strip, words), ...pieces);
		const holder = place(h(doc, 'div', {}, panel), ...pieces);
		const set = place(h(doc, 'div', { class: 'tabs-container' }, h(doc, 'ul', { role: 'tablist' }), holder), ...pieces);
		text.textContent = '';
		text.appendChild(heading);
		text.appendChild(set);
		const ctx = contextFor({ breaks: 'flow' });
		return readBreaks(ctx, planBreaks(ctx), sheetsApi(), false).alone.map(({ h: head }) => head === heading);
	};
	assert.deepEqual(roomOf(false), [true], 'the strip\'s names are no ink of the panel');
	assert.deepEqual(roomOf(true), [], 'with a line of the panel under them the heading has company');
});

// ---------------------------------------------------------------- the stylesheet

const SHEETS = rulesOf('_dropdowns-tabs.scss');
const ruleOf = (selector, sheet = SHEETS) => sheet.find((rule) => rule.selector === selector);

test('the strip stays in one piece and with its panel; its hairline runs from the panel\'s rule to the end of the column', () => {
	const strip = ruleOf('html[data-pe] .pe-tabs-strip');
	assert.equal(said(strip, 'break-inside').value, 'avoid');
	assert.equal(said(strip, 'break-after').value, 'avoid');
	assert.equal(said(strip, 'border-bottom'), null, 'as its border the hairline left a dot at the foot of the sheet before');
	const panel = ruleOf('html[data-pe] .tabs-container [role=\'tabpanel\']');
	const inset = said(panel, 'padding').value.split(' ').pop();
	const colour = said(panel, 'border-left').value.split(' ').pop();
	assert.equal(said(strip, 'margin').value.split(' ').pop(), `-${inset}`, 'the strip starts at the panel\'s rule');
	assert.equal(said(strip, 'padding-left').value, inset, 'and its names where the panel\'s text does');
	assert.equal(said(strip, 'background').value, `linear-gradient(${colour}, ${colour}) -${inset} 100% / calc(100% + ${inset}) 0.75pt no-repeat content-box border-box`, 'in the colour of that rule, from it to the end of the column, at the foot of the names whatever room the strip asks for under them');
});

test('the mark is a bar under the name, in the accent, in ink with the ink saver; the other names keep its room, so nothing but the weight tells them apart in the layout', () => {
	const plain = said(ruleOf('html[data-pe] .pe-tab'), 'border-bottom').value;
	assert.match(plain, /^1\.5pt solid transparent$/);
	const marked = ruleOf('html[data-pe] .pe-tab-on');
	assert.equal(said(marked, 'border-bottom-color').value, 'var(--pe-accent)');
	assert.equal(said(marked, 'font-weight').value, '600');
	const saver = ruleOf('html[data-pe][data-pe-ink=\'gray\'] .pe-tab-on');
	assert.equal(saver.body.trim(), 'border-bottom-color: var(--pe-ink);', 'the ink saver changes a colour and moves no box');
	assert.deepEqual(SHEETS.filter((rule) => /pe-tab/.test(rule.selector) && /#[0-9a-f]{3,8}\b|rgba?\(/i.test(rule.body)).map((rule) => rule.selector), [], 'no colour but the tokens\'');
});

test('nothing in a strip is painted apart from the plain text: the browser writes such a thing into the PDF after all the text of the sheet, and the marked name was copied out of the file without the others', () => {
	const apart = ['position', 'z-index', 'opacity', 'transform', 'filter', 'isolation', 'will-change', 'mix-blend-mode', 'float'];
	const names = SHEETS.filter((rule) => /\.pe-tab(?!s-more)/.test(rule.selector));
	assert.ok(names.length > 8, `${names.length} rules`);
	assert.deepEqual(names.flatMap((rule) => apart.filter((name) => said(rule, name)).map((name) => `${rule.selector} { ${name} }`)), []);
});

test('the space under a strip is there in a panel of bare words too, where it is the last child', () => {
	const closers = SHEETS.filter((rule) => /\[role='tabpanel'\] > :last-child/.test(rule.selector));
	assert.equal(closers.length, 1);
	assert.match(closers[0].selector, /:not\(:where\(\.pe-tabs-strip\)\)$/);
});

test('the type of a name follows the text size, its room the density', () => {
	const tokens = readFileSync(new URL('../../../css/print/_tokens.scss', import.meta.url), 'utf8');
	const block = (head) => tokens.slice(tokens.indexOf(`${head} {`), tokens.indexOf('}', tokens.indexOf(`${head} {`)));
	const size = (head) => Number.parseFloat(/--pe-tab-size: ([\d.]+)pt/.exec(block(head))[1]);
	const [small, medium, large] = ['html[data-pe][data-pe-size=\'s\']', 'html[data-pe]', 'html[data-pe][data-pe-size=\'l\']'].map(size);
	assert.ok(small < medium && medium < large, `${small} ${medium} ${large}`);
	const pad = (head) => Number.parseFloat(/--pe-tab-pad: ([\d.]+)pt/.exec(block(head))[1]);
	assert.ok(pad('html[data-pe][data-pe-density=\'compact\']') < pad('html[data-pe]'));
	const strip = ruleOf('html[data-pe] .pe-tabs-strip');
	assert.match(said(strip, 'font').value, /^400 var\(--pe-tab-size\)\/[\d.]+ var\(--pe-sans\)$/);
	assert.equal(said(ruleOf('html[data-pe] .pe-tab'), 'padding-bottom').value, 'var(--pe-tab-pad)');
});

test('in every size a line of the strip is as high as the letters\' own box: what stands over a panel that opens a sheet is painted at the foot of the sheet before', () => {
	const tokens = readFileSync(new URL('../../../css/print/_tokens.scss', import.meta.url), 'utf8');
	const line = Number.parseFloat(/^400 var\(--pe-tab-size\)\/([\d.]+)/.exec(said(ruleOf('html[data-pe] .pe-tabs-strip'), 'font').value)[1]);
	const sizes = Array.from(tokens.matchAll(/--pe-tab-size: ([\d.]+)pt/g), ([, pt]) => (Number(pt) * 96) / 72);
	assert.equal(sizes.length, 3);
	// (the edition's sans reaches 1.025em over its baseline and 0.275em under it; a browser makes whole pixels of both)
	for (const px of sizes) assert.ok(line * px >= Math.round(1.025 * px) + Math.round(0.275 * px), `${px} px at ${line}`);
});

test('Firefox, which keeps nothing with what follows it, has the strip ask for room under it and gives that room back', () => {
	const rules = rulesOf('_firefox.scss').filter((rule) => /\.pe-tabs-strip/.test(rule.selector) && said(rule, 'padding-bottom'));
	assert.equal(rules.length, 2);
	for (const rule of rules) assert.equal(said(rule, 'margin-bottom').value, `calc(var(--pe-panel-label-gap) - ${said(rule, 'padding-bottom').value})`, rule.selector);
});
