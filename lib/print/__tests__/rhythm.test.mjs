/**
 * rhythm.test.mjs: the spaces between blocks, as the print stylesheet gives them: how far apart two paragraphs stand, a
 * listing and the words that lead into it, two items of a list. Each test builds the markup a page has and asks the
 * stylesheet's own cascade for the space (cascade.mjs), so a rule may be written otherwise or move to another partial as
 * long as the space stays. Run with `npm run test:shared`, or this file with `node --test`.
 *
 * HOW TO CHANGE IT
 *   A space that is meant to change: its number here, and look at a page that has the case. A new kind of block: a line in
 *   MADE, and a row in PLAIN with what the lab's pages measure for it. The numbers are pt, at the text size M.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { markApart } from '../fit/lists.js';
import { apart, points, said, spaceOf } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

/**
 * A page whose text holds the given blocks, with the edition on and the engine's own mark on the lists whose items part;
 * `build` gets the makers of blocks.
 */
function page(build) {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	text.textContent = '';
	const words = 'Some words of the text.';
	const make = {
		p: () => h(doc, 'p', {}, words),
		listing: () => h(doc, 'div', { class: 'language-js theme-code-block' }, h(doc, 'div', {}, h(doc, 'pre', {}, 'one()'))),
		table: () => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, '1')))),
		quote: () => h(doc, 'blockquote', {}, h(doc, 'p', {}, words)),
		formula: () => h(doc, 'span', { class: 'katex-display' }, 'x'),
		picture: () => h(doc, 'div', { class: 'picture' }, h(doc, 'img', { src: 'a.png' })),
		tight: (n = 2) => h(doc, 'ul', {}, ...Array.from({ length: n }, () => h(doc, 'li', {}, words))),
		li: (...inside) => h(doc, 'li', {}, ...inside),
		ul: (...items) => h(doc, 'ul', {}, ...items),
		ol: (...items) => h(doc, 'ol', {}, ...items),
		rule: () => h(doc, 'hr'),
		land: (...inside) => h(doc, 'div', { class: 'pe-land' }, h(doc, 'div', { class: 'pe-land-body' }, ...inside)),
		one: (tag, attributes, ...inside) => h(doc, tag, attributes, ...inside),
		words,
	};
	const blocks = build(make);
	for (const block of blocks) text.appendChild(block);
	markApart({ text, ledger: { attr: (el, name, value) => el.setAttribute(name, value) } });
	return blocks;
}

/** A block by its name, as the tables below write it. */
const MADE = { p: 'p', listing: 'listing', table: 'table', quote: 'quote', formula: 'formula', picture: 'picture', list: 'tight' };

const COMPACT = { density: 'compact' };

// ---------------------------------------------------------------- the blocks of a page

/**
 * What stands under what in a text, and how far apart: [above, below, regular, compact]. Measured in the pinned Chrome on
 * the window functions page and the CTE page (sql/), regular: the cascade reckoned here says what the browser lays out.
 */
const PLAIN = [
	['p', 'p', 9, 6.5],
	['p', 'listing', 9, 6.5],
	['listing', 'p', 9, 6.5],
	['listing', 'listing', 9, 6.5],
	['p', 'list', 9, 6.5],
	['list', 'p', 9, 6.5],
	['p', 'quote', 9, 6.5],
	['quote', 'p', 9, 6.5],
	// (a table has 2pt more of its own over its rule, kept clear: _tables.scss)
	['p', 'table', 7, 4.5],
	['listing', 'table', 7, 4.5],
	['table', 'p', 12, 9],
	['p', 'formula', 9, 6.5],
	['formula', 'p', 11, 8],
];

test('two blocks of the text stand as far apart as the pages measure', () => {
	for (const [above, below, regular, compact] of PLAIN) {
		const two = page((make) => [make[MADE[above]](), make[MADE[below]]()]);
		assert.deepEqual([apart(...two), apart(...two, COMPACT)], [regular, compact], `${above} over ${below}`);
	}
});

test('what a component writes straight into the text is parted from what follows as a paragraph is', () => {
	for (const tag of ['a', 'span']) {
		for (const next of ['p', 'tight']) {
			const [, piece, after] = page((make) => [make.p(), make.one(tag, {}, make.words), make[next]()]);
			assert.deepEqual([apart(piece, after), apart(piece, after, COMPACT)], [9, 6.5], `${tag} over ${next}`);
		}
	}
	const [, block, after] = page(({ p, one, words }) => [p(), one('div', {}, words), p()]);
	assert.deepEqual([apart(block, after), apart(block, after, COMPACT)], [9, 6.5], 'words in a plain block');
	// (a wrapper around blocks ends with the space of its last one, and a block the site gave a class or a style has the site's)
	const [wrapper, below] = page(({ one, table, p }) => [one('div', {}, table()), p()]);
	assert.equal(apart(wrapper, below), 12);
	for (const [look, its] of [[{ class: 'box' }, null], [{ style: 'margin: 0' }, '0']]) assert.equal(said(page(({ one, words }) => [one('div', look, words)])[0], 'margin-bottom'), its);
});

test('a quotation\'s bar ends with the last thing in it, a picture\'s caption too', () => {
	const last = (build) => page((make) => [make.one('blockquote', {}, make.p(), build(make))])[0].children[1];
	for (const kind of ['p', 'tight', 'table', 'listing', 'formula']) assert.equal(said(last((make) => make[kind]()), 'margin-bottom'), '0', kind);
	const held = last(({ one, words }) => one('div', { class: 'picture' }, one('img', { src: 'a.png' }), one('figcaption', {}, words)));
	assert.deepEqual([said(held, 'margin-bottom'), said(held.children[1], 'margin-bottom')], ['0', '0']);
	// (a caption with something under it keeps what the site gives it)
	const over = last(({ one, p, words }) => one('div', { class: 'picture' }, one('figcaption', {}, words), p()));
	assert.equal(said(over.children[0], 'margin-bottom'), null);
});

test('a formula on a line of its own is no loose piece: what follows has nothing above it', () => {
	const [, after] = page(({ formula, p }) => [formula(), p()]);
	assert.equal(spaceOf(after, 'top'), 0, 'the space is the formula\'s: the repair of a hole reads both');
});

// ---------------------------------------------------------------- the blocks of a list's item

test('a list of short items stays tight: 2pt under bare words, 3pt under an item\'s one paragraph, a nested list by its line', () => {
	const [bare] = page(({ tight }) => [tight(3)]);
	assert.deepEqual([apart(bare.children[0], bare.children[1]), apart(bare.children[1], bare.children[2], COMPACT)], [2, 1]);
	const [one] = page(({ ul, li, p }) => [ul(li(p()), li(p()), li(p()))]);
	assert.deepEqual([apart(one.children[0], one.children[1]), apart(one.children[1], one.children[2], COMPACT)], [3, 2]);
	const [led] = page(({ ol, li, p, tight }) => [ol(li(p(), tight()), li(p(), tight()), li(p()))]);
	const [line, nested] = led.children[0].children;
	assert.equal(apart(line, nested), 3, 'a nested list stands under the line that leads into it');
	assert.equal(apart(led.children[0], led.children[1]), 2, 'and closes with its item');
	const [words] = page(({ ul, li, tight }) => [ul(li('A line', tight()), li('Another'))]);
	assert.equal(apart(words.children[0], words.children[1]), 2);
});

test('the blocks of an item that holds several stand as far apart as they do in the text', () => {
	for (const [above, below, regular, compact] of PLAIN) {
		if (below === 'list') continue;
		const [list] = page((make) => [make.ul(make.li(make[MADE[above]](), make[MADE[below]]()), make.li(make.p()))]);
		const [first, second] = list.children[0].children;
		assert.deepEqual([apart(first, second), apart(first, second, COMPACT)], [regular, compact], `${above} over ${below} in an item`);
	}
	const [nested] = page(({ ul, li, p, tight }) => [ul(li(p(), tight(), p(), p()))]);
	const [line, list, after, last] = nested.children[0].children;
	assert.deepEqual([apart(line, list), apart(list, after), apart(after, last)], [3, 9, 9], 'the list by its line, the text after it apart from both');
});

test('a listing and a table have their air under an item\'s bare words too, which have none of their own to give', () => {
	const [list] = page(({ ul, li, listing, table, words }) => [ul(li(words, listing()), li(words, table()), li(words))]);
	const [box, table] = Array.from(list.children).slice(0, 2).map((item) => item.children[0]);
	assert.deepEqual([spaceOf(box, 'top'), spaceOf(box, 'top', COMPACT)], [9, 6.5]);
	assert.deepEqual([spaceOf(table, 'top'), spaceOf(table, 'top', COMPACT)], [7, 5]);
});

test('the items of a list that holds an item of several blocks part alike, by as much as those blocks', () => {
	const apartAll = (list, how) => Array.from(list.children).slice(1).map((item, at) => apart(list.children[at], item, how));
	const [mixed] = page(({ ul, li, p, tight }) => [ul(li(p()), li(p(), p()), li(p()), li(p(), tight()), li(p()))]);
	assert.deepEqual(apartAll(mixed), [9, 9, 9, 9]);
	assert.deepEqual(apartAll(mixed, COMPACT), [6.5, 6.5, 6.5, 6.5]);
	for (const [what, build] of Object.entries({
		'a listing under a line': ({ li, p, listing }) => li(p(), listing()),
		'a paragraph after a nested list': ({ li, p, tight }) => li(p(), tight(), p()),
		'a paragraph after a formula': ({ li, p, formula }) => li(formula(), p()),
		'a nested list of such items': ({ li, p, ol }) => li(p(), ol(li(p(), p()), li(p()))),
		'a list in a nested list of such items': ({ li, p, ol, ul }) => li(p(), ol(li(p(), ul(li(p(), p()))))),
	})) {
		const [list] = page((make) => [make.ul(make.li(make.p()), build(make), make.li(make.p()), make.li(make.p()))]);
		assert.deepEqual(apartAll(list), [9, 9, 9], what);
	}
	// (the space of the last item is the list's: nothing runs out under the list, whatever stands after it)
	const [last, after] = page(({ ul, li, p }) => [ul(li(p()), li(p(), p())), p()]);
	assert.equal(apart(last, after), 9);
});

test('a nested list of short items stays tight inside a list whose items part', () => {
	const [list] = page(({ ul, li, p, tight }) => [ul(li(p(), p()), li(p(), tight(3)), li(p()))]);
	const [, nested] = list.children[1].children;
	assert.equal(apart(nested.children[0], nested.children[1]), 2);
	assert.equal(apart(list.children[1], list.children[2]), 9);
});

test('a nested list stays on the sheet of the words that lead into it; one right under another list may open a sheet', () => {
	const [list] = page(({ ul, ol, li, p, tight, words }) => [ul(
		li(words, tight(), tight(), ol(li(words))),
		li(p(), ol(li(words)), tight()),
		li(p(), tight(), p(), tight()),
	)]);
	const asked = Array.from(list.children, (item) => Array.from(item.children)
		.filter((block) => ['ul', 'ol'].includes(block.localName)).map((block) => said(block, 'break-before')));
	assert.deepEqual(asked, [['avoid', null, null], ['avoid', null], ['avoid', 'avoid']]);
});

// ---------------------------------------------------------------- an author's rule

/** What a rule's own box takes in height: its two edges (its line is drawn in it, or hangs outside it). */
const boxOf = (rule, how) => ['top', 'bottom'].reduce((sum, side) => sum + points(said(rule, `border-${side}-width`, how)) + points(said(rule, `padding-${side}`, how)), 0);

test('an author\'s rule leaves nothing behind at a sheet\'s head: all of its room is the space above it, which the break drops', () => {
	const [, rule] = page(({ p, rule: hr }) => [p(), hr(), p()]);
	for (const how of [{}, COMPACT]) {
		assert.equal(said(rule, 'height', how), '0');
		assert.deepEqual([boxOf(rule, how), spaceOf(rule, 'bottom', how)], [0, 0], 'a box or a space under it would stay');
	}
	assert.equal(said(rule, 'position', { part: 'before' }), 'absolute', 'its line takes no room in it either');
});

test('inside a sheet what follows a rule stands where it stood with the rule\'s box on: the gap twice, and the 5px of the box', () => {
	const [above, rule, below] = page(({ p, rule: hr }) => [p(), hr(), p()]);
	for (const [how, gap] of [[{}, 12], [COMPACT, 8]]) {
		assert.equal(apart(above, below, how), 2 * gap + 3.75);
		// (on the screen, when the engine reads the page at enter, the rule has its box: one of no size is taken for one left out)
		const atEnter = { ...how, media: 'screen' };
		assert.deepEqual([spaceOf(rule, 'top', atEnter), spaceOf(rule, 'bottom', atEnter)], [gap, gap]);
		assert.deepEqual([said(rule, 'height', atEnter), boxOf(rule, atEnter)], ['auto', 4]);
	}
});

test('a rule\'s line hangs half-way in the space the rule has, also in one drawn smaller to bring a block back', () => {
	const [, rule] = page(({ p, rule: hr }) => [p(), hr(), p()]);
	for (const how of [{}, COMPACT]) {
		const [, top] = /^(calc\(.*?\)|\S+) 0 0$/.exec(said(rule, 'inset', { ...how, part: 'before' }));
		const [, percent, rest] = /^translateY\(calc\(([\d.]+)% - (.*)\)\)$/.exec(said(rule, 'transform', { ...how, part: 'before' }));
		assert.equal(said(rule, 'margin-top', { ...how, part: 'before' }), 'inherit');
		const room = spaceOf(rule, 'top', how);
		for (const share of [1, 0.9, 0.75]) {
			// (the box of the line reaches from `top` over the rule down to it, less the margin it takes over)
			const given = room * share;
			const height = -points(top) - given;
			const line = -height + (height * Number(percent)) / 100 - points(`calc(${rest.replace(/ - /g, ' + ')})`);
			const pt = (value) => Math.round(value * 1000) / 1000;
			assert.equal(pt(line + 0.375), pt(-given / 2), `the middle of a line of 1px, with ${share} of the space`);
		}
	}
});

test('a rule on a landscape sheet keeps its box: no part of the text there is set by position', () => {
	const [body] = page(({ land, p, rule: hr }) => [land(p(), hr(), p())]);
	const rule = body.children[0].children[1];
	assert.equal(said(rule, 'height'), 'auto');
	assert.equal(said(rule, 'position', { part: 'before' }), null);
	assert.deepEqual([spaceOf(rule, 'top'), spaceOf(rule, 'bottom')], [12, 12]);
});

// ---------------------------------------------------------------- a box of the site's own

/** A box the engine marked, with the given blocks in it. */
const boxed = (build) => page((make) => [make.p(), make.one('div', { class: 'card', 'data-pe-site-box': '' }, ...build(make))])[1];

test('a box in the text stands as far from what follows as any block, whatever its site gives it on the screen', () => {
	for (const [how, gap] of [[{}, 9], [COMPACT, 6.5]]) {
		// (the site's own space, as strong as a site can write it)
		const box = ({ p, one }) => one('div', { class: 'card', 'data-pe-site-box': '', 'data-pe-whole': '', style: 'margin-bottom: 20px' }, p());
		const [over, first, under, last] = page((make) => [make.p(), box(make), make.p(), box(make), make.one('div', { class: 'pe-colophon' }, make.words)]);
		assert.deepEqual([apart(over, first, how), apart(first, under, how)], [gap, gap]);
		assert.equal(spaceOf(last, 'bottom', how), 0, 'the last of a page leaves it to the closing lines');
	}
	// (a main heading says itself how far it stands, and a box in a grid has the grid's space)
	const drawn = ({ one, p }) => one('div', { class: 'card', 'data-pe-site-box': '' }, p());
	const [before, , grid] = page((make) => [drawn(make), make.one('h2', {}, make.words), make.one('div', { class: 'gallery' }, drawn(make))]);
	assert.deepEqual([said(before, 'margin-bottom'), said(grid.children[0], 'margin-bottom')], [null, null]);
});

test('a title that opens a box has the box\'s own space over it and none of a heading\'s', () => {
	for (const level of ['h2', 'h3', 'h4', 'h5', 'h6']) {
		const title = ({ one, words }) => one(level, {}, words);
		const card = boxed((make) => [title(make), make.p()]);
		assert.equal(spaceOf(card.children[0], 'top'), 0, `${level} in the box`);
		const strip = boxed((make) => [make.one('div', { class: 'head' }, title(make)), make.p()]);
		assert.equal(spaceOf(strip.children[0].children[0], 'top'), 0, `${level} in a strip at its head`);
	}
	// (the frame is the rule above a main heading)
	const [main] = boxed(({ one, words }) => [one('h2', {}, words)]).children;
	assert.deepEqual([said(main, 'border-top-width'), said(main, 'padding-top')], ['0', '0.25em']);
	// (a title further down is a heading like any other: its space, written in em, throws here)
	const [, later] = boxed(({ p, one, words }) => [p(), one('h4', {}, words)]).children;
	assert.match(said(later, 'margin-top'), /^calc\(13pt - 0\.25em\)$/);
});

test('a title alone in the first cell of a grid leaves its space to what holds the cells', () => {
	const grid = (level, look, more = []) => page(({ p, one, words }) => [p(), one('div', look, one('div', {}, one(level, {}, words), ...more), one('div', { class: 'cell' }, p()))])[1];
	for (const level of ['h2', 'h3', 'h4']) {
		for (const how of [{}, COMPACT]) {
			const [, free] = page(({ p, one, words }) => [p(), one(level, {}, words)]);
			// (what is written in em of the title is meant in em of the text there)
			const space = said(free, 'margin-top', how).replace('0.25em', `0.25 * ${said(free, 'font-size', how)}`);
			const holder = grid(level, { class: 'gallery' });
			assert.deepEqual([said(holder, 'margin-top', how), said(holder.children[0].children[0], 'margin-top', how)], [space, '0'], level);
		}
	}
	// (a title with its text in the cell is a heading of that text, and a drawn box has the space the site gave it)
	const shared = page(({ one, p, words }) => [one('div', { class: 'row' }, one('div', {}, one('h4', {}, words), p()), one('div', {}, p()))])[0];
	assert.equal(said(shared, 'margin-top'), null);
	assert.notEqual(said(shared.children[0].children[0], 'margin-top'), '0');
	assert.equal(said(grid('h3', { class: 'card', 'data-pe-site-box': '' }), 'margin-top'), null);
});

test('the one paragraph of a row that ends a box stands in the middle; paragraphs in columns and in a box of their own keep their space', () => {
	const ending = (marks, build) => boxed((make) => [make.one('div', { 'data-pe-box-end': '', ...marks }, ...build(make))]).children[0].children;
	const [line] = ending({ 'data-pe-site-columns': '' }, ({ p, one }) => [p(), one('div', { class: 'controls' })]);
	for (const [how, gap] of [[{}, 9], [COMPACT, 6.5]]) {
		// (the same in all, so that no line of the page moves by it)
		assert.deepEqual([spaceOf(line, 'top', how), spaceOf(line, 'bottom', how)], [gap / 2, gap / 2]);
	}
	const [first, second] = ending({ 'data-pe-site-columns': '' }, ({ p }) => [p(), p(), p()]);
	assert.equal(apart(first, second), 9, 'a text set in columns');
	const [alone] = ending({}, ({ p, one, words }) => [p(), one('div', {}, words)]);
	assert.equal(spaceOf(alone, 'bottom'), 9, 'a box in the box, whose parts stand one under the other');
});
