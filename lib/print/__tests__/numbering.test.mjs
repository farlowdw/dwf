/**
 * numbering.test.mjs: the section numbers (../furniture/numbering.js): ours as real text or the
 * page's own, the room a number takes before a heading that wraps, "see 3.2" after a link into a
 * numbered section, the sections the reader left out, and the sheet numbers held through a change
 * of choice in the options step. Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   A new rule of the numbers gets a case on the sample page of fakeDom.mjs, read back as the
 *   reader would read the heading.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import contents from '../furniture/contents.js';
import numbering, { hangNumbers, keepNumbers, readNumbers, rememberNumbers, skipSections } from '../furniture/numbering.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { furnitureView, markup, textOf } from './furniturePage.mjs';

/** The sample page with a paragraph that links to two of its sections, one link in a heading. */
function linkedView() {
	return furnitureView({
		build: (doc) => [
			h(doc, 'p', {}, 'See ', h(doc, 'a', { href: '#second-part' }, 'the part'), ' and ', h(doc, 'a', { href: '#nowhere' }, 'no part'), '.'),
			h(doc, 'h2', { id: 'third' }, 'About ', h(doc, 'a', { href: '#first' }, 'the first')),
			h(doc, 'p', { class: 'pe-card' }, h(doc, 'a', { href: '#first' }, 'a card of the engine')),
		],
	});
}

test('main headings and subheadings get numbers as real text, and lose them when the edition ends', () => {
	const view = linkedView();
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	numbering.apply(ctx);
	const [first, second, third] = view.text.querySelectorAll('h2');
	const part = view.doc.getElementById('second-part');
	assert.deepEqual([first, second, part, third].map((heading) => heading.getAttribute('data-pe-num')), ['1', '2', '2.1', '3']);
	assert.equal(markup(part), '<h3 id="second-part" data-pe-num="2.1"><span class="pe-hnum" data-pe-gen="">2.1 </span>A part</h3>');
	assert.equal(first.hasAttribute('data-pe-first'), true);
	assert.deepEqual(numbering.facts(ctx), { own: false, numbered: 4 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a link into a numbered section is marked with its number, but not in a heading and not in the engine\'s own nodes', () => {
	const view = linkedView();
	numbering.apply(view.contextFor({}));
	const marked = view.text.querySelectorAll('[data-pe-sec]');
	assert.equal(marked.length, 1);
	assert.equal(marked[0].getAttribute('href'), '#second-part');
	assert.equal(marked[0].getAttribute('data-pe-sec'), '2.1');
});

test('a page whose headings carry numbers of their own keeps those and gets none from here', () => {
	const view = furnitureView({
		build: (doc) => [h(doc, 'h2', { id: 'a' }, '3 Three'), h(doc, 'h3', { id: 'b' }, '(3.1) Part'), h(doc, 'p', {}, h(doc, 'a', { href: '#a' }, 'three'))],
	});
	const ctx = view.contextFor({});
	numbering.apply(ctx);
	assert.equal(view.text.hasAttribute('data-pe-own-numbers'), true);
	assertSame(view.text.querySelector('.pe-hnum, [data-pe-num], [data-pe-sec]'), null);
	assert.equal(view.doc.getElementById('first').hasAttribute('data-pe-first'), true);
	assert.deepEqual(numbering.facts(ctx), { own: true, numbered: 0 });
});

test('a page with few headings is numbered by its author when all of them are', () => {
	const pageOf = (...headings) => {
		const view = furnitureView({ build: (doc) => headings.map((text) => h(doc, 'h2', {}, text)) });
		for (const heading of view.text.querySelectorAll('#first, #second, #second-part')) heading.remove();
		const ctx = view.contextFor({});
		numbering.apply(ctx);
		return numbering.facts(ctx);
	};
	assert.deepEqual(pageOf('1 - Alone'), { own: true, numbered: 0 });
	assert.deepEqual(pageOf('1 - One', '2 - Two'), { own: true, numbered: 0 });
	assert.deepEqual(pageOf('3 ways', 'Another'), { own: false, numbered: 2 });
	assert.deepEqual(pageOf('Alone'), { own: false, numbered: 1 });
	assert.deepEqual(pageOf(), { own: false, numbered: 0 });
	assert.deepEqual(pageOf('1 - One', '2 - Two', 'Three', 'Four'), { own: true, numbered: 0 });
});

test('without the contents list there are no numbers; the first main heading is still marked', () => {
	const view = linkedView();
	numbering.apply(view.contextFor({ toc: 'off' }));
	assertSame(view.text.querySelector('[data-pe-num], [data-pe-sec]'), null);
	assert.equal(view.doc.getElementById('first').hasAttribute('data-pe-first'), true);
});

test('the sections the reader left out are marked to the next main heading, and the numbers pass them by', () => {
	const view = linkedView();
	const ctx = view.contextFor({ sections: ['second', 'third'] });
	numbering.apply(ctx);
	const skipped = view.text.children.filter((block) => block.hasAttribute('data-pe-skip'));
	assertSame(skipped[0], view.doc.getElementById('first'));
	assert.deepEqual(skipped.map((block) => block.localName), ['h2', 'p', 'table', 'div', 'table']);
	assert.equal(view.doc.getElementById('second').getAttribute('data-pe-num'), '1');
	assert.equal(view.doc.getElementById('second').hasAttribute('data-pe-first'), true);
	assert.equal(view.doc.getElementById('first').hasAttribute('data-pe-first'), false);
});

test('skipSections alone marks nothing when the reader chose no sections', () => {
	const view = linkedView();
	const ctx = view.contextFor({});
	skipSections(ctx);
	assert.equal(ctx.ledger.size, 0);
});

/**
 * The linked page laid out: in a heading of 20 px each sign of a number is 10 px wide (its space too) and
 * the stylesheet sets 6 px after it; `zoom` is how much larger than it is laid out the page is drawn.
 */
function measuredView(zoom = 1) {
	const view = linkedView();
	view.win.getComputedStyle = () => ({ fontSize: '20px', marginRight: '6px' });
	Object.defineProperties(Object.getPrototypeOf(view.text), {
		offsetWidth: { configurable: true, get: () => 600 },
		getBoundingClientRect: { configurable: true, value() { return { width: zoom * (this === view.text ? 600 : 10 * this.textContent.length) }; } },
	});
	return view;
}

/** The room before the words and the space after the number, as written on a heading. */
const roomOf = (heading) => ['--pe-num-hang', '--pe-num-space'].map((name) => heading.style.getPropertyValue(name));

test('the room a number takes is measured in em of its heading, however large the page is drawn', () => {
	for (const zoom of [1, 0.6, 2]) {
		const view = measuredView(zoom);
		const before = pageText(view.doc);
		const ctx = view.contextFor({});
		numbering.apply(ctx);
		const written = ctx.ledger.size;
		const numbers = readNumbers(ctx);
		assert.equal(ctx.ledger.size, written, 'reading changes nothing');
		assert.equal(numbers.size, 4);
		hangNumbers(ctx, numbers, new Set());
		assert.deepEqual(roomOf(view.doc.getElementById('first')), ['1.3em', ''], `"1 " and its space, drawn at ${zoom}`);
		assert.deepEqual(roomOf(view.doc.getElementById('second-part')), ['2.3em', ''], `"2.1 " and its space, drawn at ${zoom}`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
});

test('headings set as a list hang from the widest number among them of their level, so that their words line up', () => {
	const view = measuredView();
	const ctx = view.contextFor({});
	numbering.apply(ctx);
	const [first, second, part, third] = view.text.querySelectorAll('h2, h3');
	third.querySelector('.pe-hnum').textContent = '10 ';
	hangNumbers(ctx, readNumbers(ctx), new Set([first, third, part, h(view.doc, 'h4', {}, 'without a number')]));
	assert.deepEqual(roomOf(first), ['1.8em', '0.8em'], 'the narrower number has the difference after it');
	assert.deepEqual(roomOf(third), ['1.8em', '']);
	assert.deepEqual(roomOf(part), ['2.3em', ''], 'a lower level lines up by itself');
	assert.deepEqual(roomOf(second), ['1.3em', ''], 'a heading that is in no list has its own room');
});

test('a page without numbers of ours has no room to write; the stylesheet reads what is written', () => {
	const view = measuredView();
	const ctx = view.contextFor({ toc: 'off' });
	numbering.apply(ctx);
	const written = ctx.ledger.size;
	hangNumbers(ctx, readNumbers(ctx), new Set());
	assert.equal(ctx.ledger.size, written);
	const sheet = readFileSync(new URL('../../../css/print/_headings.scss', import.meta.url), 'utf8');
	assert.match(sheet, /\[data-pe-num\] \{ padding-left: var\(--pe-num-hang, 0em\); \}/, 'the heading is set in');
	assert.match(sheet, /margin-left: calc\(-1 \* var\(--pe-num-hang, 0em\)\);/, 'and the number out, by as much');
	assert.match(sheet, /margin-right: var\(--pe-num-space, /);
});

test('the number after a link is one piece: a link that sets its parts side by side neither narrows nor tears it', () => {
	const sheet = readFileSync(new URL('../../../css/print/_type.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const [, rule] = /html\[data-pe\] \.theme-doc-markdown a\[data-pe-sec\]::after \{([^}]*)\}/.exec(sheet);
	assert.match(rule, /attr\(data-pe-sec\)/, 'the rule that makes it, for every link of the text');
	assert.match(rule, /flex: none;/, 'it keeps its width beside words that wrap');
	assert.match(rule, /white-space: nowrap;/, 'and its sign the line of its digits');
});

/** Every selector of the print stylesheet that asks for the number after a link: { selector, body }. */
function numberRules(mark) {
	const folder = new URL('../../../css/print/', import.meta.url);
	const css = readdirSync(folder).filter((name) => name.endsWith('.scss')).map((name) => readFileSync(new URL(name, folder), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
	return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).flatMap(([, list, body]) => list.split(',').map((one) => ({ selector: one.trim(), body }))).filter(({ selector }) => selector.endsWith(`a[${mark}]::after`));
}

test('in a cell that may be cut anywhere the number may be cut too, or it holds its column open; no other rule outweighs that', () => {
	// (how heavy one of these selectors is: its attributes and class names, then its tags)
	const weight = (selector) => selector.match(/[[.]/g).length * 100 + selector.match(/(?:^|\s)[a-z]+/g).length;
	for (const mark of ['data-pe-sec', 'data-pe-ref']) {
		const rules = numberRules(mark);
		const inCell = rules.filter(({ selector }) => selector.includes('table [data-pe-break] '));
		const said = inCell.map(({ body }) => body).join(' ');
		assert.match(said, /white-space: normal;/, mark);
		assert.match(said, /flex: 0 1 auto;/, `${mark}: in a link that is laid out as a row it gives up its width as well`);
		if (/line-height: 0;/.test(rules.find(({ body }) => body.includes(`attr(${mark})`)).body)) assert.match(said, /line-height: 1;/, `${mark}: digits cut apart are not printed over each other`);
		const others = rules.filter((rule) => !inCell.includes(rule));
		assert.ok(others.length >= 1);
		for (const { selector } of others) assert.ok(inCell.every((rule) => weight(rule.selector) > weight(selector)), `${selector} is as heavy`);
	}
});

/** The page with the contents list made, as the furniture leaves it before a count. */
function listed(options = {}) {
	const view = linkedView();
	const ctx = view.contextFor(options);
	numbering.apply(ctx);
	contents.apply(ctx);
	return { view, ctx, slots: () => view.doc.querySelectorAll('.pe-toc [data-pe-page]') };
}

test('the numbers of the last count stand in, marked stale, until the next count replaces them', () => {
	const { view, ctx, slots } = listed();
	assert.ok(slots().length > 0);
	slots().forEach((slot, at) => slot.appendChild(view.doc.createTextNode(String(at + 2))));
	rememberNumbers(ctx, { sheets: 4 });
	ctx.ledger.restore();
	const next = view.contextFor({ sections: ['first', 'second', 'third'] });
	numbering.apply(next);
	contents.apply(next);
	keepNumbers(next);
	assert.deepEqual(slots().map(textOf), ['2', '3', '4', '5']);
	for (const slot of slots()) {
		assert.equal(slot.hasAttribute('data-pe-stale'), true);
		assert.equal(slot.closest('a').hasAttribute('data-pe-paged'), true);
	}
	rememberNumbers(next, { sheets: 4 });
	assert.equal(slots().filter((slot) => slot.hasAttribute('data-pe-stale')).length, 0);
});

test('after a count that failed no number of an earlier count stands', () => {
	const { view, ctx, slots } = listed();
	slots().forEach((slot) => slot.appendChild(view.doc.createTextNode('7')));
	rememberNumbers(ctx, { sheets: 3 });
	ctx.ledger.restore();
	const next = view.contextFor({});
	numbering.apply(next);
	contents.apply(next);
	keepNumbers(next);
	rememberNumbers(next, { error: 'measure' });
	for (const slot of slots()) {
		assert.equal(slot.textContent, '');
		assert.equal(slot.hasAttribute('data-pe-stale'), false);
		assert.equal(slot.closest('a').hasAttribute('data-pe-paged'), false);
	}
});

test('where the count is not exact, or the sheet numbers are off, nothing is held', () => {
	const { view, ctx } = listed({ pagenums: 'off' });
	keepNumbers(ctx);
	assertSame(view.doc.querySelector('[data-pe-stale]'), null);
	const other = listed();
	other.ctx.caps = { ...other.ctx.caps, exactCount: false };
	keepNumbers(other.ctx);
	assertSame(other.view.doc.querySelector('[data-pe-stale]'), null);
});
