/**
 * tab-strip-check.test.mjs: what an independent check of the strip of names over a tab's panel (../forms/tabs.js) asked
 * besides tab-strip.test.mjs. The tests that pass hold the code to three things more: whatever the set, its strips name
 * every tab in the page's order, mark the panel's own by its place (two tabs may bear one name) and count right; a strip
 * is the edition's own from its root down and changes the name of no element of the page; a panel that does not print is
 * no company for a heading.
 * And they hold it to what the check found at fault and was cured since: each such test has the fault in its comment, as it
 * was seen on a sheet. A fault found later stands here first as a `test.todo` with the fault in its name, so that the suite
 * stays green: with a body that fails until the cure, or, where only a real browser shows it, a comment that says how.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A fault that is cured: `test.todo` becomes `test`, and its name says what holds from then on. The sets by chance:
 *   chanceSet(); a run is the same every time (SEED). What a strip says is read back by stripsOf(), as in
 *   tab-strip.test.mjs: the marked name in brackets, the note after a bar.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import tabs, { STRIP } from '../forms/tabs.js';
import { planBreaks, readBreaks } from '../measure/breaks.js';
import { isOurs, MADE, nameOf } from '../page.js';
import { runApply } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, listsOf, tabSet, textOf } from './formsPage.mjs';
import { rulesOf, said, weight } from './printCss.mjs';
import { laidView, on, place, sheetsApi } from './t6-sheets.mjs';

/** Where the sets by chance begin. */
const SEED = 20261223;

/** The strips of a set's own panels, by panel, as text: `[One] Two Three | 1/3 on paper`; null for a panel with none. */
function stripsOf(set) {
	return set.querySelectorAll(':scope > div > [role="tabpanel"]').map((panel) => {
		const strip = panel.childNodes.find((node) => node.nodeType === 1 && node.classList.contains(STRIP));
		if (!strip) return null;
		const note = strip.querySelector('.pe-tabs-note');
		const names = strip.querySelectorAll('.pe-tab').map((name) => (name.classList.contains('pe-tab-on') ? `[${textOf(name)}]` : textOf(name)));
		return `${names.join(' ')}${note ? ` | ${textOf(note)}` : ''}`;
	});
}

/** A page with the set build(doc) gives, the form run on it: { set, view, ctx, before }. */
function printed(options, build) {
	const made = {};
	const view = formsView({ build: (doc) => [made.set = build(doc)] });
	const before = pageText(view.doc);
	const ctx = view.contextFor(options);
	runApply(ctx, listsOf(tabs));
	assert.deepEqual(issuesOf(view.log), []);
	return { ...made, view, ctx, before };
}

/** Numbers from 0 to 1 that are the same in every run. */
function chance(seed) {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

/** A set by chance: its names (some hold code, some are there twice), which tab is open, and the options it prints with. */
function chanceSet(next) {
	const count = 1 + Math.floor(next() * 14);
	const names = Array.from({ length: count }, (_, at) => (next() < 0.15 ? 'Same' : `Name ${at + 1}${next() < 0.3 ? ' of some words' : ''}`));
	const coded = names.map(() => next() < 0.2);
	const all = next() < 0.6;
	const off = all && next() < 0.5 ? names.filter(() => next() < 0.4) : [];
	return { names, coded, open: Math.floor(next() * count), options: { tabs: all ? 'all' : 'active', tabsOff: off } };
}

test('whatever the set, each panel that prints opens with every name in the page\'s order, its own marked by its place, and with the right count', () => {
	const next = chance(SEED);
	for (let run = 0; run < 300; run += 1) {
		const { names, coded, open, options } = chanceSet(next);
		const { set, view, ctx, before } = printed(options, (doc) => tabSet(doc, names.map((name, at) => (coded[at] ? [h(doc, 'code', {}, name)] : name)), open));
		const prints = names.map((name, at) => (options.tabs === 'all' ? !options.tabsOff.includes(name) : at === open));
		const count = prints.filter(Boolean).length;
		const note = count < names.length ? ` | ${count}/${names.length} on paper` : '';
		const due = names.map((_, at) => (prints[at] ? names.map((name, other) => (other === at ? `[${name}]` : name)).join(' ') + note : null));
		// (what stands in a panel that does not print is nobody's concern)
		assert.deepEqual(stripsOf(set).map((strip, at) => (prints[at] ? strip : null)), due, `run ${run}: ${JSON.stringify({ names, open, options })}`);
		assert.equal(set.hasAttribute('data-pe-skip'), count === 0, `run ${run}: a set of which nothing prints is left out whole`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before, `run ${run}: the page comes back`);
	}
});

test('a strip is the edition\'s own from its root down, and no element of the page has another name for it', () => {
	const parts = (doc) => [h(doc, 'p', {}, 'Words'), h(doc, 'span', {}, 'more'), h(doc, 'div', {}, h(doc, 'code', {}, 'x'))];
	for (const options of [{ tabs: 'active' }, { tabs: 'all' }, { tabs: 'all', tabsOff: ['Two'] }]) {
		const made = {};
		const view = formsView({ build: (doc) => [made.set = tabSet(doc, [[h(doc, 'code', {}, 'One')], 'Two', 'Three'], 1, [0, 1, 2], () => parts(doc)), h(doc, 'p', {}, 'After')] });
		const ctx = view.contextFor(options);
		const elements = ctx.text.querySelectorAll('*');
		const names = elements.map((element) => nameOf(element, ctx.text));
		runApply(ctx, listsOf(tabs));
		const strips = made.set.querySelectorAll(`.${STRIP}`);
		assert.ok(strips.length > 0);
		for (const strip of strips) {
			assert.ok(strip.hasAttribute(MADE));
			assert.deepEqual(strip.querySelectorAll('*').filter((element) => !isOurs(element)).map((element) => element.localName), []);
		}
		assert.deepEqual(elements.map((element) => nameOf(element, ctx.text)), names, JSON.stringify(options));
		ctx.ledger.restore();
	}
});

/**
 * A heading at the foot of the first sheet with a set under it whose second tab is open. The first panel bears `hidden`,
 * as every panel does whose tab is not open, and stands under the heading with a line of its own (`first` 'prints', as with
 * every tab printed), or is not displayed, or is there to be found only (`until-found`: a box whose content the browser
 * does not draw, though it says where it would stand); the open one stands on the next sheet. Which headings the look at
 * the breaks finds left alone: [true] for that one.
 */
function aloneOver(first) {
	const { doc, text, contextFor, css } = laidView();
	const heading = place(h(doc, 'h3', {}, 'A heading'), on(0, 800, 830));
	place(heading.firstChild, on(0, 800, 830));
	const panel = (attributes, words, ...rects) => {
		const line = place(h(doc, 'p', {}, words), ...rects);
		place(line.firstChild, ...rects);
		return place(h(doc, 'div', { role: 'tabpanel', ...attributes }, line), ...rects);
	};
	const hidden = panel({ hidden: first === 'found' ? 'until-found' : '' }, 'The words of the first panel.', ...(first === 'not' ? [] : [on(0, 850, 895)]));
	if (first === 'not') css(hidden, { display: 'none' });
	if (first === 'found') css(hidden, { contentVisibility: 'hidden' });
	const open = panel({}, 'The words of the open panel.', on(1, 0, 40));
	const pieces = [on(0, 850, 900), on(1, 0, 40)];
	const holder = place(h(doc, 'div', {}, hidden, open), ...pieces);
	const set = place(h(doc, 'div', { class: 'tabs-container' }, h(doc, 'ul', { role: 'tablist' }), holder), ...pieces);
	text.textContent = '';
	text.appendChild(heading);
	text.appendChild(set);
	const ctx = contextFor({ breaks: 'flow', tabs: first === 'prints' ? 'all' : 'active' });
	return readBreaks(ctx, planBreaks(ctx), sheetsApi(), false).alone.map(({ h: head }) => head === heading);
}

test('a panel that does not print is no company for the heading over its set', () => {
	assert.deepEqual(aloneOver('not'), [true]);
	assert.deepEqual(aloneOver('found'), [true]);
});

// On the page css-diner (32 sets, each right under a heading, each open on a later tab than the first) printed with every
// tab the other answer gave sheets that ended early with room for the heading and the panel that follow: in the large type
// sheets 9, 17 and 33 of 38 with 27 to 38 percent blank. It was no matter of the sheet's foot: a heading went over from
// wherever it stood once the open panel was on the next sheet. (Three sets of six short listings, two of them open on their
// last tab, at eight heights and three sizes: 26 such holes, the largest nine tenths of a sheet, and none since.)
test('with every tab printed, the first panel is company for the heading over its set, whichever tab is open: it still bears `hidden`', () => {
	assert.deepEqual(aloneOver('prints'), []);
});

/** What the stylesheet says of a panel's `display`, by all its rules that find it. */
function displayOf(view, panel) {
	view.doc.documentElement.setAttribute('data-pe', 'on');
	view.doc.documentElement.setAttribute('data-pe-tabs', view.tabs);
	const found = rulesOf('_dropdowns-tabs.scss').filter((rule) => /tabpanel/.test(rule.selector) && said(rule, 'display') && panel.matches(rule.selector));
	return found.map((rule) => said(rule, 'display')).map(({ value, insists }) => `${value}${insists ? '!' : ''}`);
}

// Another window of the site opens another tab of a synced set (groupId) while the edition is on: the page's own code moves
// `hidden` from one panel to the other. The panel it opened had no strip, so the paper did not say which tab it was, nor
// that there were others (and the sheets had been counted with the one before).
test('which panels print is settled as the edition goes on: a tab the page opens by itself meanwhile changes nothing on paper, and every panel that prints has its strip', () => {
	const cases = [
		[{ tabs: 'active' }, ['[One] Two Three | 1/3 on paper', null, null]],
		[{ tabs: 'all' }, ['[One] Two Three', 'One [Two] Three', 'One Two [Three]']],
		[{ tabs: 'all', tabsOff: ['One'] }, [null, 'One [Two] Three | 2/3 on paper', 'One Two [Three] | 2/3 on paper']],
	];
	for (const [options, strips] of cases) {
		const { set, view, ctx } = printed(options, (doc) => tabSet(doc, ['One', 'Two', 'Three'], 0));
		view.tabs = options.tabs;
		const panels = set.querySelectorAll(':scope > div > [role="tabpanel"]');
		for (let open = 0; open < 3; open += 1) {
			panels.forEach((panel, at) => (at === open ? panel.removeAttribute('hidden') : panel.setAttribute('hidden', '')));
			assert.deepEqual(stripsOf(set), strips, JSON.stringify(options));
			assert.deepEqual(panels.map((panel) => displayOf(view, panel)), strips.map((strip) => [strip ? 'block!' : 'none!']), `${JSON.stringify(options)}, tab ${open + 1} open`);
		}
		ctx.ledger.restore();
		assert.deepEqual(panels.map((panel) => panel.getAttributeNames().sort().join(' ')), ['hidden role', 'hidden role', 'role'], 'and what the page changed stays');
	}
});

test('a set the engine has not dressed, where a site does without the strips, prints by its option', () => {
	const { set, view, ctx } = printed({ tabs: 'all' }, (doc) => tabSet(doc, ['One', 'Two'], 0));
	ctx.ledger.restore();
	const [first, second] = set.querySelectorAll(':scope > div > [role="tabpanel"]');
	view.tabs = 'all';
	assert.deepEqual([first, second].map((panel) => displayOf(view, panel)), [[], ['block!']]);
	view.tabs = 'active';
	assert.deepEqual([first, second].map((panel) => displayOf(view, panel)), [[], []], 'the open one alone: the other is hidden as on the page');
});

// `<Tabs values={[…]}>` sets the row of tabs in the order of `values`, the panels stand in the order of their TabItems. No
// page of the sites has such a set today. All that the page says is which tab is open and which panel is not hidden.
test('where a set names its tabs in another order than its panels stand, no strip marks a wrong name and no wrong panel is left out', () => {
	// (of each set: its names, which is open, which tab each panel belongs to)
	const stripsWith = (options, ...set) => stripsOf(printed(options, (doc) => tabSet(doc, ...set)).set);
	assert.deepEqual(stripsWith({ tabs: 'active' }, ['Second', 'First'], 1, [1, 0]), ['Second [First] | 1/2 on paper', null]);
	assert.deepEqual(stripsWith({ tabs: 'all' }, ['Second', 'First'], 1, [1, 0]), ['Second [First]', '[Second] First'], 'of two the other is the other');
	assert.deepEqual(stripsWith({ tabs: 'all', tabsOff: ['Second'] }, ['Second', 'First'], 1, [1, 0]), ['Second [First] | 1/2 on paper', null]);
	assert.deepEqual(stripsWith({ tabs: 'active' }, ['Third', 'First', 'Second'], 2, [1, 2, 0]), [null, 'Third First [Second] | 1/3 on paper', null]);
	assert.deepEqual(stripsWith({ tabs: 'all' }, ['Third', 'First', 'Second'], 2, [1, 2, 0]), ['Third First Second', 'Third First [Second]', 'Third First Second'], 'of three nothing says whose the others are: they have every name, and none marked');
	const { set, view, ctx, before } = printed({ tabs: 'all', tabsOff: ['Third', 'Second'] }, (doc) => tabSet(doc, ['Third', 'First', 'Second'], 2, [1, 2, 0]));
	const panels = set.querySelectorAll(':scope > div > [role="tabpanel"]');
	assert.deepEqual(panels.map((panel) => [panel.getAttribute('data-pe-label'), panel.hasAttribute('data-pe-skip')]), [[null, false], ['Second', true], [null, false]], 'and one of them is not left out on a guess');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

// A set that makes a panel only when its tab is opened (lazy), with that tab left out by the reader, printed nothing at all:
// the note under it names every tab then, as there is no strip to do it. (The two other ways to the same end: no tab open
// at all, which this version of the site's theme does not know, and every tab left out, where the set goes whole.)
test('a set of which no panel prints says which tabs it has, unless the reader left out every one of them', () => {
	const said_ = (options, ...set) => {
		const made = printed(options, (doc) => tabSet(doc, ...set));
		const note = made.set.querySelector('.pe-tabs-more');
		const out = [note && textOf(note).replace(/ at .*/, ''), made.set.hasAttribute('data-pe-skip'), made.set.querySelectorAll(`.${STRIP}`).length];
		made.ctx.ledger.restore();
		assert.equal(pageText(made.view.doc), made.before);
		return out;
	};
	assert.deepEqual(said_({ tabs: 'all', tabsOff: ['Two'] }, ['One', 'Two', 'Three'], 1, [1]), ['missing One, Two, Three', false, 0]);
	assert.deepEqual(said_({ tabs: 'all', tabsOff: ['One', 'Two', 'Three'] }, ['One', 'Two', 'Three'], 1, [1]), [null, true, 0]);
	assert.deepEqual(said_({ tabs: 'all', tabsOff: ['One'] }, ['One', 'Two', 'Three'], 1, [1]), ['missing One, Three', false, 1], 'with a strip the note names what the page has not made');
	assert.deepEqual(said_({ tabs: 'active' }, ['One', 'Two'], -1), ['missing One, Two', false, 0]);
	assert.deepEqual(said_({ tabs: 'active' }, ['One', 'Two'], 1), [null, false, 1]);
	assert.deepEqual(said_({ tabs: 'all', tabsOff: ['One', 'Two'] }, ['One', 'Two'], 1), [null, true, 0]);
});

// A copy has no id (an id twice on the page is no page), but an icon may ask by an id for a part of its own: a gradient, a
// shape it is cut to. The one in the set's own row, which is not displayed, is nothing to the browser: the icon was blank.
test('an icon in a name keeps what it draws with: a part it asks for by its id has an id of each strip\'s own, and the icon asks by that', () => {
	const icon = (doc) => h(doc, 'svg', { role: 'img' },
		h(doc, 'defs', {}, h(doc, 'linearGradient', { id: 'made-shade' }), h(doc, 'clipPath', { id: 'made-cut' }), h(doc, 'g', { id: 'made-unasked' })),
		h(doc, 'rect', { fill: 'url(#made-shade)', style: 'clip-path: url("#made-cut")' }),
		h(doc, 'use', { href: '#made-shade' }),
		h(doc, 'use', { href: '#of-the-page' }));
	const view = formsView({ build: (doc) => [h(doc, 'svg', {}, h(doc, 'symbol', { id: 'of-the-page' })), tabSet(doc, [[icon(doc), 'Icon'], 'Plain'], 0), tabSet(doc, [[icon(doc), 'Icon'], [icon(doc)]], 1)] });
	const before = pageText(view.doc);
	const ctx = view.contextFor({ tabs: 'all' });
	runApply(ctx, listsOf(tabs));
	assert.deepEqual(issuesOf(view.log), []);
	const icons = ctx.text.querySelectorAll(`.${STRIP} svg`);
	assert.equal(icons.length, 6);
	const all = [];
	for (const own of icons) {
		const parts = own.querySelectorAll('*');
		const there = parts.map((part) => part.id).filter(Boolean);
		assert.equal(there.length, 2, 'a part nobody asks for has none');
		all.push(...there);
		const [drawn, shade, sprite] = parts.slice(-3);
		assert.deepEqual([drawn.getAttribute('fill'), drawn.getAttribute('style'), shade.getAttribute('href')], [`url(#${there[0]})`, `clip-path: url(#${there[1]})`, `#${there[0]}`]);
		assert.equal(sprite.getAttribute('href'), '#of-the-page', 'what stands elsewhere on the page is asked for there');
		assert.deepEqual(parts.flatMap((part) => part.getAttributeNames()).filter((name) => /^data-/.test(name)), []);
	}
	assert.equal(new Set(all).size, all.length, 'each strip has its own');
	assert.deepEqual(all.filter((id) => !/^pe-tab-/.test(id)), []);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

// (A line with nothing in it has no height: the first name's bar stood that much over the strip's line.)
test('a tab with an empty name has a place in the strip, a line high and wide enough for its mark; an icon alone is a name', () => {
	const { set } = printed({ tabs: 'active' }, (doc) => tabSet(doc, ['', [h(doc, 'span')], [h(doc, 'svg', { role: 'img' })], 'Plain'], 0));
	const names = set.querySelectorAll(`.${STRIP} .pe-tab`);
	assert.deepEqual(names.map((name) => name.classList.contains('pe-tab-bare')), [true, true, false, false]);
	assert.deepEqual(names.map((name) => name.textContent), ['\u200b', '\u200b', '', 'Plain']);
	assert.match(said(rulesOf('_dropdowns-tabs.scss').find((rule) => rule.selector === 'html[data-pe] .pe-tab-bare'), 'min-width').value, /^[\d.]+em$/);
});

// ---------------------------------------------------------------- the stylesheet

const SHEET = rulesOf('_dropdowns-tabs.scss');

/** The one rule of the tabs' partial with this selector, without its `html[data-pe]`. */
function ruleOf(selector) {
	const found = SHEET.filter((rule) => rule.selector === `html[data-pe]${selector}`);
	assert.equal(found.length, 1, selector);
	return found[0];
}

// The formula library draws a root's sign, an arrow over a letter and a brace as a picture as wide as 400em in a box that
// cuts it off. The rule for icons gave that picture the width and height of an icon, and it ran through the names beside it.
test('the size an icon has in a name is not given to the drawn parts of a formula: a root\'s line, an arrow and a brace end where the formula does', () => {
	const drawing = (doc) => h(doc, 'svg', { width: '400em', height: '1.08em' });
	const { set, view } = printed({ tabs: 'active' }, (doc) => tabSet(doc, [
		[h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' }, h(doc, 'span', { class: 'hide-tail' }, drawing(doc))))],
		[drawing(doc), 'With an icon'],
	]));
	view.doc.documentElement.setAttribute('data-pe', 'on');
	const elements = SHEET.filter((rule) => /\.pe-tab\b/.test(rule.selector) && !/::/.test(rule.selector));
	const sizing = (drawn) => elements.filter((rule) => ['width', 'height', 'display'].some((name) => said(rule, name)) && drawn.matches(rule.selector)).length;
	assert.equal(sizing(set.querySelector('.pe-tab .katex svg')), 0);
	assert.equal(sizing(set.querySelector('.pe-tab > svg')), 1, 'an icon has the size of its line');
});

// A set of four tabs with names of 36 to 56 letters in a column of half the sheet (323px): the names had 239 to 253px and
// the column 309, but the note took its place from their first line, and they parted inside themselves.
test('a name parts inside itself only where it alone is wider than the column: in a long set the names together are never narrower than the longest, and the note leaves their line first', () => {
	const together = ruleOf(' .pe-tabs-long > .pe-tabs-names');
	assert.equal(said(together, 'flex').value, '1 1 0');
	assert.equal(said(together, 'min-width'), null, 'so the browser keeps them as wide as the widest of them asks to be');
	assert.equal(said(ruleOf(' .pe-tabs-long .pe-tab'), 'width').value, 'max-content', 'and a name asks for all its words on one line');
	assert.equal(said(ruleOf(' .pe-tab'), 'width'), null, 'elsewhere it asks for none, or a column of a grid would grow for it');
	for (const part of [' .pe-tabs-names', ' .pe-tab']) assert.equal(said(ruleOf(part), 'max-width').value, '100%', part);
	assert.equal(said(ruleOf(' .pe-tabs-strip'), 'flex-wrap').value, 'wrap-reverse', 'the note\'s own line is over the names');
});

// The marked name's semibold letters are wider: in a set whose names took two lines one of them stood on the first in one strip
// and on the second in the next. (Seen on a set of nine long names. The width is not kept in the short sets, which no name
// leaves its line in: on the page with 421 strips that took 50ms of a count of 575.)
test('with every tab printed no name of a set changes its line from strip to strip: where the names come near a line\'s end, one that is not marked has the width of its words in the mark\'s weight', () => {
	const words = (...names) => printed({ tabs: 'all' }, (doc) => tabSet(doc, names.map((name) => (name === 'code' ? [h(doc, 'code', {}, 'x'), ' in code'] : name)), 0))
		.set.querySelector(`.${STRIP}`).querySelectorAll('.pe-tab').map((name) => name.getAttribute('data-pe-name'));
	const long = 'A name of some thirty letters';
	assert.deepEqual(words(long, ` ${long} `, 'code', long), [long, long, null, long], 'a name that is words alone says them for the stylesheet');
	assert.deepEqual(words(long, long), [null, null], 'not in a set that stands on one line whichever name is marked');
	const reserved = ruleOf('[data-pe-tabs=\'all\'] .pe-tab[data-pe-name]:not(.pe-tab-on)::after');
	assert.equal(said(reserved, 'content').value, 'attr(data-pe-name)');
	assert.equal(said(reserved, 'font-weight').value, said(ruleOf(' .pe-tab-on'), 'font-weight').value);
	assert.deepEqual(['display', 'height', 'overflow', 'visibility'].map((name) => said(reserved, name).value), ['block', '0', 'hidden', 'hidden'], 'under the name, with no height, and not drawn: no word is in the PDF twice');
});

// A set in a block that is written from right to left: the note read "of 3 printed 1" and stood right beside the names.
test('the note stands at the far end of the line and reads in its own direction, whichever way the block round the set is written', () => {
	const { body } = ruleOf(' .pe-tabs-note');
	assert.match(body, /margin: 0 0 [\d.]+pt;\s*margin-inline-start: auto;/);
	assert.equal(said({ body }, 'unicode-bidi').value, 'plaintext');
});

test('a paragraph as a tab\'s name has no space of its own in the strip, or it would stand off its bar', () => {
	const { selector, body } = ruleOf(' .theme-doc-markdown .pe-tab p');
	assert.deepEqual(said({ body }, 'margin'), { value: '0', insists: true });
	const others = rulesOf('_type.scss').filter((rule) => /\bp$/.test(rule.selector) && said(rule, 'margin'));
	assert.ok(others.length > 0);
	for (const other of others) assert.ok(weight(selector) > weight(other.selector), `stronger than ${other.selector}`);
});

// The tip of an integral in a name stands over the strip's box: where the strip opened a sheet, the browser painted it at the
// foot of the sheet before, a speck of 2px. (So did an accent on a capital that bears two, and some signs in colour.)
test('nothing a name draws over its strip is painted: it was a speck at the foot of the sheet before', () => {
	const strip = ruleOf(' .pe-tabs-strip');
	assert.equal(said(strip, 'overflow-y').value, 'clip', 'cut off, with no box of its own to scroll');
	assert.equal(said(strip, 'overflow'), null);
	assert.equal(said(strip, 'overflow-x'), null, 'the long hairline and what stands beside the names are left alone');
});

// With the system's high contrast on the preview had the bar under every name (a transparent border has a colour there) and
// no hairline (a ground made of a gradient is not drawn). In print the text of the sheet has the edition's own colours.
test('with forced colours the preview has one name marked and the hairline under all, and no box is moved for it', () => {
	const text = readFileSync(new URL('../../../css/print/_forced-colours.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim();
	assert.match(text, /^@media screen and \(forced-colors: active\) \{[\s\S]*\}$/, 'on the screen alone: the paper has no such colours');
	assert.equal(text.match(/@media/g).length, 1);
	const rules = rulesOf('_forced-colours.scss');
	const of = (selector) => rules.find((rule) => rule.selector === `html[data-pe] ${selector}`);
	assert.deepEqual([said(of('.pe-tabs-strip'), 'forced-color-adjust').value, said(of('.pe-tabs-strip'), 'background-image').value], ['none', 'linear-gradient(CanvasText, CanvasText)']);
	assert.equal(said(of('.pe-tab-on'), 'border-bottom-color').value, 'LinkText', 'the accent is the links\' colour, and that one is seen on any ground: Highlight was a line of pale blue on white');
	assert.deepEqual(['.pe-tab > :not(svg)', '.pe-tabs-note'].map((inside) => said(of(inside), 'forced-color-adjust').value), ['auto', 'auto'], 'what stands in the strip is the system\'s again');
	const properties = new Set(rules.flatMap((rule) => rule.body.split(';').map((one) => one.split(':')[0].trim()).filter(Boolean)));
	assert.deepEqual([...properties].filter((name) => !/^(forced-color-adjust|color|background-image|border-bottom-color)$/.test(name)), []);
});
