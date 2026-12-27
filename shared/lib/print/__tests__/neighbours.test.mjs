/**
 * neighbours.test.mjs: what prints next to what (../furniture/neighbours.js): the author's rules and
 * spacers left out, the main heading right under the title block, the headings with nothing under them
 * set as lists, a heading's ::before that draws nothing, a text that ends with a table; each also where
 * something that does not print stands between, and each taken back when the edition ends. The boxes here
 * are made up (laidOut below); that the marks do on paper what they are for is measured in a real browser.
 * Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   A new mark gets a page that has it and one that must not, both with a hidden block in between; and
 *   the rule that reads it an entry in the last test.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import colophon from '../furniture/colophon.js';
import contents from '../furniture/contents.js';
import { markNeighbours, NEAR, printedAfter, printedBeside, prints, readNeighbours, seeNeighbours, writeNeighbours } from '../furniture/neighbours.js';
import numbering from '../furniture/numbering.js';
import title from '../furniture/title.js';
import { keepWhole } from '../measure/boxes.js';
import { runApply } from '../registry.js';
import { assertSame, blogPage, docsPage, h, pageText } from './fakeDom.mjs';
import { furnitureView } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** Tags whose elements stand in a line of text. */
const INLINE = /^(span|a|strong|em|code|img|br)$/;

/** Tags that have a box with nothing in them. */
const FILLED = /^(hr|img|table)$/;

/**
 * A page of the given blocks alone (`make` as in furnitureView), laid out: an element is 600 px wide and
 * 20 high; one with the attribute `hidden`, here or above it, has no box; a line break has no width and an
 * element with nothing in it no height.
 */
function laidOut(build, { make = docsPage, styles = () => ({}), width = 600 } = {}) {
	const view = furnitureView({
		make: (win) => {
			const parts = make(win);
			for (const block of parts.text.children) if (block !== parts.header) block.remove();
			return parts;
		},
		build,
		styles: (element) => ({ display: INLINE.test(element.localName) ? 'inline' : 'block', ...styles(element) }),
	});
	const hidden = (element) => element.closest('[hidden]') !== null;
	Object.defineProperties(Object.getPrototypeOf(view.text), {
		offsetWidth: { configurable: true, get() { return width; } },
		getBoundingClientRect: {
			configurable: true,
			value() {
				if (hidden(this)) return { width: 0, height: 0 };
				return { width: this.localName === 'br' ? 0 : width, height: this.textContent.trim() || FILLED.test(this.localName) || this.querySelector('hr, img, table') ? 20 : 0 };
			},
		},
	});
	return view;
}

/** Reads and marks, as the registry runs the two pieces. */
function mark(view, options = {}) {
	const ctx = view.contextFor(options);
	seeNeighbours.apply(ctx);
	markNeighbours.apply(ctx);
	return ctx;
}

/** The text's elements with a mark, as "tag#id" or "tag", in reading order. */
const marked = (view, name, value) => view.text.querySelectorAll(value === undefined ? `[${name}]` : `[${name}="${value}"]`).map((element) => element.localName + (element.id ? `#${element.id}` : ''));

/** What stands between two blocks on screen and does not print: a hidden widget, an empty anchor, white space. */
const between = (doc) => [h(doc, 'div', { hidden: '' }, 'a button'), h(doc, 'a', { id: 'anchor' }), h(doc, 'script', { hidden: '' }, 'code')];

const p = (doc, text = 'Words.') => h(doc, 'p', {}, text);
const rule = (doc, id) => h(doc, 'hr', { id });
const table = (doc) => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one'))));

test('what prints: text with a letter in it, and an element with a box', () => {
	const view = laidOut((doc) => [p(doc), rule(doc, 'r'), h(doc, 'a', { id: 'anchor' }), h(doc, 'br'), h(doc, 'div', { id: 'off', hidden: '' }, 'words')]);
	const { doc } = view;
	assert.equal(prints(view.text.querySelector('p')), true);
	assert.equal(prints(doc.getElementById('r')), true);
	for (const id of ['anchor', 'off']) assert.equal(prints(doc.getElementById(id)), false, id);
	assert.equal(prints(view.text.querySelector('br')), false);
	assert.equal(prints(doc.createTextNode('word')), true);
	assert.equal(prints(doc.createTextNode(' \n')), false);
	assert.equal(prints({ nodeType: 8, nodeValue: 'a comment' }), false);
});

test('what prints beside a node, and after the boxes it closes', () => {
	const view = laidOut((doc) => [p(doc, 'One.'), h(doc, 'div', {}, h(doc, 'h3', { id: 'last' }, 'Last'), h(doc, 'a', {})), ...between(doc), p(doc, 'Two.')]);
	const ctx = view.contextFor();
	const last = view.doc.getElementById('last');
	const [one, two] = view.text.querySelectorAll('p');
	assertSame(printedBeside(two, 'previousSibling'), last.parentElement);
	assertSame(printedBeside(two, 'previousSibling', new Set([last.parentElement])), one);
	assertSame(printedBeside(last, 'nextSibling'), null);
	assertSame(printedAfter(ctx, last), two);
	assertSame(printedAfter(ctx, last, new Set([two])), null);
	assertSame(printedAfter(ctx, two), null);
});

test('an author\'s rule above a main heading or above another rule is left out, whatever hidden thing stands between', () => {
	const view = laidOut((doc) => [
		p(doc), rule(doc, 'over-section'), ...between(doc), h(doc, 'h2', {}, 'Section'),
		p(doc), rule(doc, 'over-part'), h(doc, 'h3', {}, 'Part'),
		p(doc), rule(doc, 'over-text'), p(doc),
		p(doc), rule(doc, 'first-of-two'), ...between(doc), rule(doc, 'second-of-two'), p(doc),
		h(doc, 'div', {}, p(doc), rule(doc, 'ends-a-box')), h(doc, 'h2', {}, 'Another'), p(doc),
		rule(doc, 'ends-the-text'),
	]);
	const before = pageText(view.doc);
	const ctx = mark(view);
	assert.deepEqual(marked(view, NEAR.off), ['hr#over-section', 'hr#first-of-two', 'hr#ends-a-box']);
	assert.deepEqual(markNeighbours.facts(ctx), { rules: 3, breaks: 0, bare: 0, lists: 0, unseen: 0, spaces: 0, title: false, table: false });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('when sections start on new sheets, the rule above the first one stays: no sheet starts there', () => {
	const view = laidOut((doc) => [p(doc), rule(doc, 'a'), h(doc, 'h2', { id: 'one' }, 'One'), p(doc), rule(doc, 'b'), h(doc, 'h2', { id: 'two' }, 'Two'), p(doc)]);
	const ctx = view.contextFor({ breaks: 'section' });
	numbering.apply(ctx);
	assert.equal(view.doc.getElementById('one').hasAttribute('data-pe-first'), true);
	writeNeighbours(ctx, readNeighbours(ctx));
	assert.deepEqual(marked(view, NEAR.off), ['hr#b']);
	ctx.ledger.restore();
	mark(view);
	assert.deepEqual(marked(view, NEAR.off), ['hr#a', 'hr#b']);
});

test('a line break between two blocks is left out; one in a line, in a table or in a paragraph stays', () => {
	const br = (doc, id) => h(doc, 'br', { id });
	const view = laidOut((doc) => [
		br(doc, 'opens'), p(doc), br(doc, 'spacer'), ...between(doc), br(doc, 'spacer-again'), table(doc),
		h(doc, 'div', {}, p(doc), br(doc, 'in-a-box'), p(doc)),
		h(doc, 'p', {}, 'one', br(doc, 'in-a-paragraph'), 'two'),
		h(doc, 'div', {}, 'words', br(doc, 'after-words'), p(doc)),
		h(doc, 'div', {}, h(doc, 'img'), br(doc, 'after-a-picture'), h(doc, 'img')),
		h(doc, 'div', {}, br(doc, 'alone')),
		h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, h(doc, 'div', {}, p(doc), br(doc, 'in-a-cell'), p(doc)))))),
		br(doc, 'closes'),
	]);
	const before = pageText(view.doc);
	const ctx = mark(view);
	assert.deepEqual(marked(view, NEAR.off), ['br#opens', 'br#spacer', 'br#spacer-again', 'br#in-a-box', 'br#closes']);
	assert.equal(markNeighbours.facts(ctx).breaks, 5);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a main heading right under the title block is marked, also below a hidden thing or a rule; not below the contents or text', () => {
	const section = (doc) => [h(doc, 'h2', { id: 'one' }, 'One'), p(doc)];
	const pages = {
		plain: (doc) => section(doc),
		hidden: (doc) => [...between(doc), ...section(doc)],
		rule: (doc) => [rule(doc, 'top'), h(doc, 'br'), rule(doc, 'again'), ...section(doc)],
	};
	for (const [name, build] of Object.entries(pages)) {
		for (const make of [docsPage, blogPage]) {
			const view = laidOut(build, { make });
			mark(view);
			assert.deepEqual(marked(view, NEAR.after, 'title'), ['h2#one'], name);
			assert.deepEqual(marked(view, NEAR.off).filter((one) => one.startsWith('hr')), name === 'rule' ? ['hr#top', 'hr#again'] : [], name);
		}
	}
	const untitled = laidOut((doc) => [...between(doc), ...section(doc)]);
	untitled.text.querySelector('header').setAttribute('hidden', '');
	mark(untitled);
	assert.deepEqual(marked(untitled, NEAR.after, 'nothing'), ['h2#one'], 'on a page without a title block it is the first thing');
	const text = laidOut((doc) => [p(doc), ...section(doc)]);
	mark(text);
	assert.deepEqual(marked(text, NEAR.after), []);
	const lower = laidOut((doc) => [h(doc, 'h3', {}, 'Part'), p(doc)]);
	mark(lower);
	assert.deepEqual(marked(lower, NEAR.after), [], 'only a main heading has a rule to lose');
});

test('under the edition\'s own title block and contents list, the furniture itself', () => {
	const build = (doc) => ['one', 'two', 'three', 'four'].flatMap((id) => [h(doc, 'h2', { id }, id), p(doc)]);
	for (const make of [docsPage, blogPage]) {
		for (const [toc, expected] of [['on', []], ['off', ['h2#one']]]) {
			const view = laidOut(build, { make });
			const before = pageText(view.doc);
			const ctx = view.contextFor({ toc });
			for (const piece of [numbering, title, contents, seeNeighbours, markNeighbours]) piece.apply(ctx);
			assert.ok(view.doc.querySelector('.pe-meta'));
			assert.deepEqual(marked(view, NEAR.after, 'title'), expected, `contents ${toc}`);
			ctx.ledger.restore();
			assert.equal(pageText(view.doc), before);
		}
	}
});

test('the title block marks the heading under it by the page\'s tree alone: the page as laid out has the last word, and where that look fails or is off the block\'s stays', () => {
	const fails = { ...markNeighbours, apply(ctx) { markNeighbours.apply(ctx); throw new Error('made up'); } };
	const dressed = (blocks, pieces, config = {}) => {
		const view = laidOut(blocks);
		const before = pageText(view.doc);
		const ctx = view.contextFor({ toc: 'off' });
		ctx.config = { ...ctx.config, ...config };
		runApply(ctx, { forms: [], fit: [], furniture: [numbering, title, contents, ...pieces] });
		const found = marked(view, NEAR.after).map((name, at) => `${name} ${view.text.querySelectorAll(`[${NEAR.after}]`)[at].getAttribute(NEAR.after)}`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
		return found;
	};
	const looks = [seeNeighbours, markNeighbours];
	const one = (doc) => h(doc, 'h2', { id: 'one' }, 'One');
	const plain = (doc) => [one(doc), p(doc)];
	for (const pieces of [looks, [], [seeNeighbours, fails]]) assert.deepEqual(dressed(plain, pieces), ['h2#one title']);
	assert.deepEqual(dressed(plain, looks, { forms: { neighbours: false } }), ['h2#one title']);
	// (a heading with no word in it has no box here: the tree does not say so)
	const unseen = (doc) => [h(doc, 'h2', { id: 'empty' }), one(doc), p(doc)];
	assert.deepEqual(dressed(unseen, []), ['h2#empty title']);
	assert.deepEqual(dressed(unseen, looks), ['h2#one title'], 'one heading at most is the first');
	assert.deepEqual(dressed(unseen, [seeNeighbours, fails]), ['h2#empty title']);
	assert.deepEqual(dressed((doc) => [h(doc, 'h2', { id: 'empty' }), p(doc), one(doc)], looks), [], 'the page opens with words');
});

test('headings with nothing under them are marked as lists of one level', () => {
	const heading = (doc, tag, id) => h(doc, tag, { id }, id);
	const view = laidOut((doc) => [
		p(doc),
		heading(doc, 'h2', 'a'), ...between(doc), heading(doc, 'h2', 'b'), heading(doc, 'h2', 'c'),
		heading(doc, 'h3', 'c1'), heading(doc, 'h3', 'c2'),
		heading(doc, 'h2', 'd'), heading(doc, 'h3', 'd1'), p(doc),
		heading(doc, 'h3', 'd2'), rule(doc, 'parts'), heading(doc, 'h3', 'd3'),
		h(doc, 'div', {}, heading(doc, 'h4', 'd31')),
	]);
	const before = pageText(view.doc);
	const ctx = mark(view);
	assert.deepEqual(marked(view, NEAR.bare), ['h2#a', 'h2#b', 'h3#c1', 'h3#c2', 'h3#d2', 'h4#d31'], 'c and d have parts under them, d1 has text, d3 a box with a heading');
	assert.deepEqual(marked(view, NEAR.after, 'bare'), ['h2#b', 'h2#c', 'h3#c2'], 'c opens a section, right under b');
	assert.deepEqual(marked(view, NEAR.after, 'head'), ['h3#c1']);
	assert.deepEqual(marked(view, NEAR.before), ['h2#a', 'h3#c1']);
	assert.deepEqual(marked(view, NEAR.off), [], 'a rule between two parts is the author\'s');
	const { bare, lists } = markNeighbours.facts(ctx);
	assert.deepEqual({ bare, lists }, { bare: 6, lists: 2 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('headings one right under the other stand alike, the last one too, whatever is under it', () => {
	// (three main headings in a row on a public page: the first two with nothing under them closed up, the third, which has
	// parts, kept its rule and all its room; two parts of a section did the same a level below)
	const closedUp = (selector) => rulesFor(`.theme-doc-markdown ${selector}`, '_headings.scss');
	assert.match(closedUp(`h2[${NEAR.after}='bare']`), /border-top: 0; padding-top: 3pt; margin-top: 3pt !important;/);
	assert.match(closedUp(`:is(h3, h4, h5, h6)[${NEAR.after}]`), /margin-top: 1pt !important;/);
	assert.equal(/\[data-pe-bare\]\[data-pe-after[^{]*\{[^}]*margin/.test(sheet('_headings.scss')), false, 'never by what is under it');
});

test('a heading whose ::before draws nothing is marked; one that shows a sign, a colour or an edge is not', () => {
	const view = laidOut((doc) => ['offset', 'unseen', 'clear', 'sign', 'ground', 'edge', 'none', 'normal'].map((id) => h(doc, 'h4', { id }, id)).flatMap((heading) => [heading, p(heading.ownerDocument)]));
	const plain = { visibility: 'visible', opacity: '1', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', borderStyle: 'none', boxShadow: 'none' };
	const before = {
		offset: { content: '""' },
		unseen: { content: '"#"', visibility: 'hidden' },
		clear: { content: '"#"', opacity: '0' },
		sign: { content: '"#"' },
		ground: { content: '" "', backgroundColor: 'rgb(200, 0, 0)' },
		edge: { content: '""', borderStyle: 'solid' },
		none: { content: 'none' },
		normal: { content: 'normal' },
	};
	const { getComputedStyle } = view.win;
	view.win.getComputedStyle = (element, part) => (part === '::before' ? { ...plain, ...before[element.id] } : getComputedStyle(element));
	const ctx = mark(view);
	assert.deepEqual(marked(view, NEAR.unseen), ['h4#offset', 'h4#unseen', 'h4#clear']);
	assert.equal(markNeighbours.facts(ctx).unseen, 3);
});

test('a part of a heading that would drop the space where it wraps is marked, not one that keeps it or never wraps', () => {
	const spaces = { drops: 'normal', 'drops-too': 'pre-line', keeps: 'pre-wrap', number: 'pre', 'one-line': 'nowrap', words: 'normal' };
	const view = laidOut((doc) => [
		h(doc, 'h2', {}, ...['drops', 'drops-too', 'keeps', 'number', 'one-line'].map((id) => h(doc, 'span', { id }, 'Some words'))),
		p(doc), h(doc, 'p', {}, h(doc, 'span', { id: 'words' }, 'no heading')),
	], { styles: (element) => ({ whiteSpace: spaces[element.id] || 'pre-wrap' }) });
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	numbering.apply(ctx);
	seeNeighbours.apply(ctx);
	markNeighbours.apply(ctx);
	assert.deepEqual(marked(view, NEAR.spaces), ['span#drops', 'span#drops-too']);
	assert.equal(markNeighbours.facts(ctx).spaces, 2);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a text that ends with a table says so, whatever hidden thing or closing rule comes after it', () => {
	const ends = (blocks) => {
		const view = laidOut(blocks);
		const before = pageText(view.doc);
		const ctx = mark(view);
		colophon.apply(ctx);
		const says = view.text.getAttribute(NEAR.closes);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
		return says;
	};
	assert.equal(ends((doc) => [p(doc), table(doc)]), 'table');
	assert.equal(ends((doc) => [p(doc), table(doc), ...between(doc)]), 'table');
	assert.equal(ends((doc) => [p(doc), h(doc, 'div', {}, p(doc), table(doc)), h(doc, 'br'), rule(doc, 'end'), ...between(doc)]), 'table');
	assert.equal(ends((doc) => [table(doc), p(doc)]), null);
	assert.equal(ends((doc) => [table(doc), h(doc, 'div', {}, 'words')]), null);
	assert.equal(ends((doc) => [h(doc, 'div', { class: 'theme-admonition' }, table(doc))]), null, 'the box ends below its table');
	assert.equal(ends(() => []), null);
});

test('where the text has no layout nothing is judged', () => {
	const view = laidOut((doc) => [rule(doc, 'top'), h(doc, 'h2', {}, 'One')], { width: 0 });
	const ctx = mark(view);
	assert.equal(ctx.ledger.size, 0);
	assert.deepEqual(markNeighbours.facts(ctx), { read: false });
});

test('one piece reads before the boxes are marked and the other writes after them', () => {
	assert.ok(contents.order < seeNeighbours.order && seeNeighbours.order < keepWhole.order && keepWhole.order < markNeighbours.order);
	const view = laidOut((doc) => [rule(doc, 'top'), h(doc, 'h2', {}, 'One'), table(doc)]);
	const ctx = view.contextFor();
	seeNeighbours.apply(ctx);
	assert.equal(ctx.ledger.size, 0, 'the first one changes nothing');
	markNeighbours.apply(ctx);
	assert.ok(ctx.ledger.size > 0);
});

/** A partial of the print stylesheet, its comments left out. */
const sheet = (name) => readFileSync(new URL(`../../../css/print/${name}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('the stylesheet asks for the marks, and never for the element next to one of the page\'s', () => {
	const headings = sheet('_headings.scss');
	for (const [name, value] of [[NEAR.after, 'title'], [NEAR.after, 'nothing'], [NEAR.after, 'bare'], [NEAR.before, 'bare'], [NEAR.bare], [NEAR.unseen], [NEAR.spaces]]) {
		assert.ok(headings.includes(value ? `[${name}='${value}']` : `[${name}]`), `${name} ${value || ''}`);
	}
	assert.doesNotMatch(headings, /:has\(\s*\+/);
	// (the last part of a selector says which elements a browser asks it of: with no name in it, every one of a page)
	for (const selector of headings.split('}').flatMap((rule) => rule.split('{')[0].split(/,(?![^(]*\))/)).map((one) => one.trim()).filter(Boolean)) {
		assert.match(selector.split(/[\s>+~]+(?![^(]*\))/).pop(), /^(h[1-6]|\.|\[|:is\(h)/, selector);
	}
	const furniture = sheet('_furniture.scss');
	assert.ok(furniture.includes(`[${NEAR.closes}='table']`));
	assert.doesNotMatch(furniture, /\+ h[1-6]\b/, 'the heading right under the title block is asked for by its mark');
	assert.ok(sheet('_page.scss').includes(`[${NEAR.off}]`));
});

test('an author\'s rule is drawn as an edge inside its box, and at a sheet\'s edge (data-pe-edge) only its ink goes', () => {
	const type = sheet('_type.scss');
	assert.match(type, / hr::before \{ content: ''; display: block; border-top: [\d.]+pt solid /);
	// (never as a fill, which the print rounds away; and the box has a height without it: one of none is no ink to the measure)
	assert.match(type, / hr \{[^}]*border-block: [\d.]+pt solid transparent;[^}]*background: none;/);
	assert.match(type, / hr\[data-pe-edge\]::before \{ border-top-color: transparent; \}/);
	// (one id more than the rule that draws the line between two ends, `.pe-end + .pe-end`: of equal weight it won
	// only by standing later, and a built site's minifier moves rules: the second end of a page printed a hairline
	// at the head of the last sheet there)
	assert.match(sheet('_furniture.scss'), /\.pe-end\[data-pe-edge\]:not\(#pe-a\) > \.pe-end-title::before \{ border-top-color: transparent; \}/);
});

test('each section on a new sheet: every main heading keeps an inset over 2pt at its top, and one after a heading with nothing under it goes on below it', () => {
	const rules = sheet('_headings.scss').split('}').filter((rule) => rule.includes("[data-pe-breaks='section']"));
	const every = rules.find((rule) => / h2 \{/.test(rule));
	assert.match(every, /border-top: 0;/);
	assert.ok(Number(/padding-top: ([\d.]+)pt;/.exec(every)[1]) > 2, 'or its bookmark comes out twice');
	assert.ok(rules.filter((rule) => rule !== every).every((rule) => !rule.includes('padding-top')));
	const starts = rules.filter((rule) => rule.includes('break-before: page'));
	assert.equal(starts.length, 1);
	assert.ok(starts[0].includes(`h2:not([${NEAR.after}='bare'])`));
});
