/**
 * contents.test.mjs: the contents list (../furniture/contents.js): where it stands, the box it
 * waits in, the heading it parts from the title block, what an entry holds, how deep it goes and in
 * what room, the width of its numbers, its slots for the sheet numbers the settle writes later. The
 * page's own list is ownlist.test.mjs's.
 * Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   A new rule of the list gets a case that reads the list from the page. The words are
 *   furniturePage.mjs's, which show their slots.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import contents, { inTwoColumns } from '../furniture/contents.js';
import numbering from '../furniture/numbering.js';
import title from '../furniture/title.js';
import { readMargins, textArea } from '../measure/constants.js';
import { normalize } from '../options.js';
import { runApply } from '../registry.js';
import { assertSame, blogPage, docsPage, fakeWindow, h, pageText } from './fakeDom.mjs';
import { furnitureView, markup, textOf } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** A page of main sections alone, each with `subs` subsections, and `length` characters of text after them. */
function sectionsView({ sections = 3, subs = 2, length = 0 } = {}) {
	return furnitureView({
		make: (win) => {
			const parts = docsPage(win);
			for (const block of parts.text.children.slice(1)) parts.text.removeChild(block);
			return parts;
		},
		build: (doc) => {
			const blocks = [];
			for (let main = 1; main <= sections; main += 1) {
				blocks.push(h(doc, 'h2', { id: `s${main}` }, `Section ${main}`));
				for (let sub = 1; sub <= subs; sub += 1) blocks.push(h(doc, 'h3', { id: `s${main}-${sub}` }, `Part ${main}.${sub}`));
			}
			if (length) blocks.push(h(doc, 'p', {}, 'x'.repeat(length)));
			return blocks;
		},
	});
}

/** The furniture up to the contents, in order, on one context; `boxes`: with the boxes that wait put in first. */
function listed(view, options = {}, boxes = false) {
	const ctx = view.contextFor(options);
	if (boxes) for (const piece of [title, contents]) piece.boxes(ctx);
	numbering.apply(ctx);
	title.apply(ctx);
	contents.apply(ctx);
	return { ctx, list: view.doc.querySelector('.pe-toc') };
}

test('the list stands under the title block\'s line, each entry the section\'s number, its heading and a slot', () => {
	const view = furnitureView();
	const before = pageText(view.doc);
	const { ctx, list } = listed(view);
	assertSame(list.previousElementSibling, view.doc.querySelector('.pe-meta'));
	assert.equal(list.getAttribute('class'), 'pe-toc');
	assert.equal(textOf(list.querySelector('.pe-toc-title')), 'CONTENTS');
	const entries = list.querySelectorAll('li');
	assert.equal(markup(entries[0]), '<li><a href="#first"><span class="pe-toc-num" aria-hidden="true">1</span><span class="pe-toc-text">  First\n  section </span><span class="pe-toc-page" data-pe-page="first"></span></a></li>',
		'the heading\'s content as it stands (its white space is made plain by the frame, before the furniture)');
	assert.equal(entries[2].getAttribute('class'), 'pe-toc-l3');
	assert.equal(textOf(entries[1].querySelector('.pe-toc-text')), 'Area given by x y', 'the heading\'s own content, formula and all');
	assert.deepEqual(contents.facts(ctx), { entries: 3, depth: 2 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a page with fewer than three main sections lists their subsections; tocDepth 1 does not', () => {
	assert.equal(listed(sectionsView({ sections: 2, subs: 1 })).list.getAttribute('data-pe-depth'), '2');
	assertSame(listed(sectionsView({ sections: 2, subs: 1 }), { tocDepth: '1' }).list, null, 'two entries: too few for a list');
	const three = listed(sectionsView({ sections: 3, subs: 1 }), { tocDepth: '1' }).list;
	assert.equal(three.querySelectorAll('li').length, 3);
	assert.equal(three.hasAttribute('data-pe-depth'), false);
});

test('on a longer page the subsections are listed while the list stays at about a line a sheet, or as the reader chose', () => {
	const short = listed(sectionsView({ sections: 3, subs: 2 })).list;
	assert.equal(short.querySelectorAll('li').length, 3, 'nine entries on a short page: the sections alone');
	const long = listed(sectionsView({ sections: 3, subs: 2, length: 21000 })).list;
	assert.equal(long.querySelectorAll('li').length, 9, 'about twelve sheets: room for nine lines');
	assert.equal(long.getAttribute('data-pe-depth'), '2');
	assert.equal(listed(sectionsView({ sections: 3, subs: 2 }), { tocDepth: '2' }).list.querySelectorAll('li').length, 9);
	assert.equal(listed(sectionsView({ sections: 3, subs: 2, length: 21000 }), { tocDepth: '1' }).list.querySelectorAll('li').length, 3);
});

test('a long list is marked so that it may break across sheets', () => {
	const { list } = listed(sectionsView({ sections: 41, subs: 0 }));
	assert.equal(list.hasAttribute('data-pe-long'), true);
	assert.equal(listed(sectionsView({ sections: 40, subs: 0 })).list.hasAttribute('data-pe-long'), false);
});

/** The width the made-up layout gives the text, and the foot of the first sheet at that width. */
const ACROSS = 600;
const AREA = textArea(normalize({}, null, 'en-GB'), readMargins(null, null));
const FOOT = (ACROSS * AREA.h) / AREA.w;

/**
 * The contents list of a page laid out as a browser would: the list's entries start at `top` and are `row` tall each,
 * in two columns. `laidOut: false` is a page with no layout. `options` and `sectionsView`'s shape as elsewhere.
 */
function laidOutList({ top = 300, row = 20, laidOut = true, options = {}, view = null, boxes = false, ...shape }) {
	const proto = Object.getPrototypeOf(docsPage(fakeWindow()).text);
	const had = Object.getOwnPropertyDescriptor(proto, 'getBoundingClientRect');
	const page = view || sectionsView(shape);
	if (laidOut) Object.defineProperty(page.text, 'offsetWidth', { value: ACROSS });
	let reads = 0;
	proto.getBoundingClientRect = function rect() {
		const cls = this.getAttribute('class') || '';
		if (cls === 'pe-toc') {
			reads += 1;
			return { top: top - 20, bottom: top + Math.ceil(this.querySelectorAll('li').length / 2) * row, width: ACROSS, height: 0 };
		}
		if (this.tagName === 'OL') return { top, bottom: 5000, width: ACROSS, height: 0 };
		if (this.tagName === 'LI') return { top, bottom: top + row, width: ACROSS / 2, height: row };
		return { top: 0, bottom: 5000, width: ACROSS, height: 5000 };
	};
	try {
		const { ctx, list } = listed(page, options, boxes);
		return { ctx, list, reads, count: list ? list.querySelectorAll('li').length : 0, long: Boolean(list && list.hasAttribute('data-pe-long')), deep: Boolean(list && list.hasAttribute('data-pe-depth')) };
	} finally {
		if (had) Object.defineProperty(proto, 'getBoundingClientRect', had);
		else delete proto.getBoundingClientRect;
	}
}

test('a list that reaches past the first sheet\'s foot under the title block is marked so that it may break; one that fits is not', () => {
	const rows = 6;
	const over = laidOutList({ sections: 2 * rows, subs: 0, top: FOOT - rows * 20 + 10 });
	assert.deepEqual([over.count, over.long], [12, true], 'twelve entries that run 10 px past the foot: the list may break');
	const fits = laidOutList({ sections: 2 * rows, subs: 0, top: FOOT - rows * 20 - 10 });
	assert.deepEqual([fits.count, fits.long], [12, false], 'one that ends 10 px above the foot stays whole, as before');
	assert.equal(laidOutList({ sections: 2 * rows, subs: 0, top: FOOT - rows * 20 + 10, laidOut: false }).long, false, 'a page with no layout is not judged');
});

test('the subsections are listed while the list with them fits under the title block; else the sections alone, which may break only where they do not fit either', () => {
	const page = { sections: 10, subs: 3, length: 100000 }; // (about 55 sheets: a list of forty would do by the count)
	const all = laidOutList({ ...page, top: FOOT - 20 * 20 });
	assert.deepEqual([all.count, all.deep, all.long], [40, true, false], 'forty entries, twenty rows, and room for twenty');
	const alone = laidOutList({ ...page, top: FOOT - 20 * 20 + 1 });
	assert.deepEqual([alone.count, alone.deep, alone.long], [10, false, false], 'one px less, and the sections stand alone');
	assert.equal(alone.reads, 1, 'the page is laid out once for the choice');
	assert.equal(alone.ctx.doc.querySelectorAll('.pe-toc').length, 1, 'the list tried first is gone');
	const neither = laidOutList({ ...page, top: FOOT - 60 });
	assert.deepEqual([neither.count, neither.long], [10, true], 'five rows, and room for three');
	const chosen = laidOutList({ ...page, top: FOOT - 60, options: { tocDepth: '2' } });
	assert.deepEqual([chosen.count, chosen.long], [40, true], 'the reader\'s own choice of the subsections stays');
	assert.equal(laidOutList({ ...page, top: FOOT - 60, laidOut: false }).count, 40, 'with no layout the count of rows decides alone');
	const { ctx } = alone;
	ctx.ledger.restore();
	assert.equal(ctx.doc.querySelectorAll('[data-pe-gen]').length, 0);
});

/** A page's markup with every tag's attributes in the order of their names: a box that waited had its own mark first. */
const inOrder = (doc) => pageText(doc).replace(/<([\w-]+)((?: [\w-]+="[^"]*")+)>/g, (_, tag, list) => `<${tag}${list.match(/ [\w-]+="[^"]*"/g).sort().join('')}>`);

test('the list\'s element waits empty under the title block; filled, with the first choice or the next, the page is what it is without it', () => {
	const page = { sections: 10, subs: 3, length: 100000 };
	for (const top of [FOOT - 20 * 20, FOOT - 20 * 20 + 1, FOOT - 60]) {
		const waited = laidOutList({ ...page, top, boxes: true });
		assert.ok(inOrder(waited.ctx.doc) === inOrder(laidOutList({ ...page, top }).ctx.doc), 'the same markup');
		assertSame(waited.list.previousElementSibling, waited.ctx.doc.querySelector('.pe-meta'));
		assert.equal(waited.reads, 1);
		waited.ctx.ledger.restore();
		assert.equal(waited.ctx.doc.querySelectorAll('[data-pe-gen]').length, 0);
	}
	const view = furnitureView();
	const ctx = view.contextFor({});
	const [box] = contents.boxes(ctx);
	assert.equal(markup(box), '<nav class="pe-toc" data-pe-gen=""></nav>');
	assertSame(view.header.nextElementSibling, box, 'under the title itself where the title block is off');
});

test('no box waits where there is no list to come: the option off, no title header, fewer than three headings', () => {
	assert.deepEqual(contents.boxes(furnitureView().contextFor({ toc: 'off' })), []);
	const bare = furnitureView().contextFor({});
	bare.header = null;
	assert.deepEqual(contents.boxes(bare), []);
	assert.deepEqual(contents.boxes(sectionsView({ sections: 2, subs: 0 }).contextFor({})), []);
	assert.equal(contents.boxes(sectionsView({ sections: 1, subs: 2 }).contextFor({})).length, 1);
});

test('with the list between them the first heading has its own line again; where none is made, or it fails, the title block\'s mark on it stays', () => {
	const fails = { ...contents, apply(ctx) { contents.apply(ctx); throw new Error('made up'); } };
	const dressed = (shape, options, list = contents) => {
		const { doc, contextFor } = sectionsView(shape);
		runApply(contextFor(options), { forms: [], fit: [], furniture: [numbering, title, list] });
		return [doc.querySelectorAll('.pe-toc').length, ...doc.querySelectorAll('[data-pe-after]').map((heading) => `${heading.id} ${heading.getAttribute('data-pe-after')}`)];
	};
	assert.deepEqual(dressed({ sections: 3, subs: 0 }, {}), [1]);
	assert.deepEqual(dressed({ sections: 3, subs: 0 }, { toc: 'off' }), [0, 's1 title']);
	assert.deepEqual(dressed({ sections: 2, subs: 0 }, {}), [0, 's1 title'], 'too few headings for a list');
	assert.deepEqual(dressed({ sections: 1, subs: 2 }, { tocDepth: '1' }), [0, 's1 title'], 'a box waited, and there was no list for it');
	assert.deepEqual(dressed({ sections: 3, subs: 0 }, {}, fails), [0, 's1 title']);
	const second = laidOutList({ sections: 10, subs: 3, length: 100000, top: FOOT - 20 * 20 + 1, boxes: true });
	assert.deepEqual([second.count, second.ctx.doc.querySelectorAll('[data-pe-after]').length], [10, 0], 'also where the list tried first is taken back for a shorter one');
});

test('a page of few main sections keeps its subsections, whatever the room: it would have no list without them', () => {
	const few = laidOutList({ sections: 2, subs: 9, length: 1000, top: FOOT - 60 });
	assert.deepEqual([few.count, few.deep, few.long], [20, true, true]);
});

test('the subsections of the sections whose own the page\'s own list names are listed with the sections, where they fit', () => {
	const view = () => {
		const made = sectionsView({ sections: 4, subs: 3 });
		const { doc } = made;
		const own = h(doc, 'ul', {}, ...['s1', 's2', 's3', 's3-2', 's3-3', 's4'].map((id) => h(doc, 'li', {}, h(doc, 'a', { href: `#${id}` }, doc.getElementById(id).textContent))));
		made.text.insertBefore(own, made.text.children[1]);
		return made;
	};
	const ids = ({ list }) => list.querySelectorAll('a').map((link) => link.getAttribute('href').slice(1));
	assert.deepEqual(ids(laidOutList({ view: view(), top: 300 })), ['s1', 's2', 's3', 's3-1', 's3-2', 's3-3', 's4'], 'all of section 3, none of the others');
	assert.deepEqual(ids(laidOutList({ view: view(), top: FOOT - 70 })), ['s1', 's2', 's3', 's4'], 'four rows, and room for three');
});

test('two balanced columns: the least height at which the entries, none of them cut, stand in both', () => {
	assert.equal(inTwoColumns([]), 0);
	assert.equal(inTwoColumns([20]), 20);
	assert.equal(inTwoColumns([20, 20, 20]), 40);
	assert.equal(inTwoColumns([20, 40, 20, 20, 20]), 60);
	assert.equal(inTwoColumns([90, 20, 20]), 90);
});

test('a section never ends a column with its first subsection opening the next: in the stylesheet, and where the engine reckons what two columns take', () => {
	// (seen on a public page: "3 Python" at the foot of the left column, "3.1", all it has, at the head of the right one)
	assert.match(rulesFor('.pe-toc li:not(.pe-toc-l3):has(+ li.pe-toc-l3)'), /break-after: avoid;/, 'in every list, long or not');
	assert.equal(inTwoColumns([20, 20, 20, 20, 20, 20], [false, false, true, false, false, false]), 80, 'three and three would part the third from the fourth');
	assert.equal(inTwoColumns([20, 20], [true, false]), 40, 'no place to part them: one column holds both');
	// (a long page whose own list names the one subsection of its third section of five: ten entries do not fit; the next
	// choice is six, the third of them held to the fourth)
	const view = () => {
		const made = sectionsView({ sections: 5, subs: 1, length: 40000 });
		const { doc } = made;
		const own = h(doc, 'ul', {}, ...['s1', 's2', 's3', 's3-1', 's4', 's5'].map((id) => h(doc, 'li', {}, h(doc, 'a', { href: `#${id}` }, doc.getElementById(id).textContent))));
		made.text.insertBefore(own, made.text.children[1]);
		return made;
	};
	assert.equal(laidOutList({ view: view(), top: FOOT - 80 }).count, 6, 'four rows, and room for four');
	assert.equal(laidOutList({ view: view(), top: FOOT - 79 }).count, 5, 'three rows would have room, but the six take four');
});

test('the number\'s column is as wide as the widest number: the list says how many digits its sections\' and its subsections\' have', () => {
	const digits = ({ list }) => ['--pe-toc-digits', '--pe-toc-subdigits'].map((name) => list.style.getPropertyValue(name));
	assert.deepEqual(digits(listed(sectionsView({ sections: 9, subs: 0 }))), ['1', '']);
	assert.deepEqual(digits(listed(sectionsView({ sections: 10, subs: 0 }))), ['2', '']);
	assert.deepEqual(digits(listed(sectionsView({ sections: 100, subs: 0 }))), ['3', '']);
	assert.deepEqual(digits(listed(sectionsView({ sections: 2, subs: 3 }))), ['1', '2'], '"2.3"');
	assert.deepEqual(digits(listed(sectionsView({ sections: 2, subs: 12 }))), ['1', '3'], '"2.12"');
	assert.deepEqual(digits(listed(sectionsView({ sections: 4, subs: 0 }), { sections: ['s1', 's2', 's3'] })), ['1', '']);
});

test('the stylesheet\'s side of the list: a column for the digits, and a whole number of px between the two columns', () => {
	assert.match(rulesFor('.pe-toc .pe-toc-num'), /flex: 0 0 calc\(var\(--pe-toc-digits, 2\) \* 0\.6em \+ 0\.7em\);/);
	assert.match(rulesFor('.pe-toc li.pe-toc-l3 .pe-toc-num'), /flex-basis: calc\(var\(--pe-toc-subdigits, 2\) \* 0\.6em \+ [0-9.]+em\);/);
	// (a subsection's sheet number is set smaller, 0.84em for 0.92em: a column of the same em would be narrower, and its leader longer)
	const size = (selector) => Number(/font-size: ([0-9.]+)em;/.exec(rulesFor(selector))[1]);
	const [, column, larger] = /min-width: calc\(([0-9.]+)em \* ([0-9.]+)\);/.exec(rulesFor('.pe-toc li.pe-toc-l3 .pe-toc-page'));
	assert.ok(rulesFor('.pe-toc .pe-toc-page').includes(`min-width: ${column}em;`));
	assert.ok(Math.abs(Number(larger) - size('.pe-toc a') / size('.pe-toc li.pe-toc-l3 a')) < 0.001, 'the leaders end under one another');
	const [, gap] = /column-gap: ([0-9.]+)pt;/.exec(rulesFor('.pe-toc ol'));
	const px = (Number(gap) * 96) / 72;
	assert.equal(px, Math.round(px), 'columns that come out a hair wider than the sheet have Chrome draw the whole page smaller');
});

/** A page numbered by its author: main sections (or `[tag, ...]`), each made from its parts: words, or elements made by a function. */
function ownNumbers(headings, make = docsPage) {
	return furnitureView({
		make: (win) => {
			const parts = make(win);
			for (const block of parts.text.children.slice()) if (block !== parts.header) parts.text.removeChild(block);
			return parts;
		},
		build: (doc) => headings.map((parts, at) => h(doc, 'h2', { id: `s${at + 1}` }, ...[parts].flat().map((part) => (typeof part === 'function' ? part(doc) : part)))),
	});
}

test('on a page numbered by its author the number stands before the title in an entry, as it was written, so that a turned line hangs under the title', () => {
	const view = ownNumbers(['7 - Combining the Class', '2.1 Definition', '(3) Third', '4. Fourth', '5: Fifth', '6\u00a0\u2014 Sixth', ['8 - ', (doc) => h(doc, 'code', {}, 'eighth'), ' one']]);
	const before = pageText(view.doc);
	const { ctx, list } = listed(view);
	assert.equal(list.hasAttribute('data-pe-own-numbers'), true, 'the list says so itself: a post keeps it outside its text');
	const [first, ...others] = list.querySelectorAll('li');
	assert.equal(markup(first), '<li><a href="#s1"><span class="pe-toc-num" aria-hidden="true"></span><span class="pe-toc-own">7 - </span><span class="pe-toc-text">Combining the Class</span><span class="pe-toc-page" data-pe-page="s1"></span></a></li>');
	const parted = others.map((entry) => [entry.querySelector('.pe-toc-own').textContent, entry.querySelector('.pe-toc-text').textContent]);
	assert.deepEqual(parted, [['2.1 ', 'Definition'], ['(3) ', 'Third'], ['4. ', 'Fourth'], ['5: ', 'Fifth'], ['6\u00a0\u2014 ', 'Sixth'], ['8 - ', 'eighth one']]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before, 'the headings themselves are not touched');
	assert.equal(listed(furnitureView()).list.hasAttribute('data-pe-own-numbers'), false);
});

test('a digit that is part of a word is no number to part from the title, and an entry without one stays whole', () => {
	const { list } = listed(ownNumbers(['1 - One', '3Sum', '2-way merge', 'Without', [(doc) => h(doc, 'strong', {}, '5'), ' in bold'], '9']));
	assert.deepEqual(list.querySelectorAll('li').map((entry) => [textOf(entry.querySelector('.pe-toc-text')), entry.querySelectorAll('.pe-toc-own').length]), [['One', 1], ['3Sum', 0], ['2-way merge', 0], ['Without', 0], ['5 in bold', 0], ['9', 0]]);
	// (on a page the edition numbers, a title that opens with a number keeps it as its first word)
	const ours = listed(ownNumbers(['3 ways', 'Another', 'A third', 'A fourth', 'A fifth'])).list;
	assert.equal(textOf(ours.querySelector('.pe-toc-text')), '3 ways');
	assertSame(ours.querySelector('.pe-toc-own'), null);
});

test('a post that numbers its own headings has no column kept for a second set of numbers', () => {
	const { list } = listed(ownNumbers(['1 - One', '2 - Two', '3 - Three'], blogPage));
	assert.equal(list.hasAttribute('data-pe-own-numbers'), true);
	assert.match(rulesFor('.pe-toc[data-pe-own-numbers] .pe-toc-num'), /display: none;/);
	assert.match(rulesFor('.pe-toc[data-pe-own-numbers] li.pe-toc-l3 a'), /padding-left: [0-9.]+em;/);
	assert.match(rulesFor('.pe-toc .pe-toc-own'), /flex: none; align-self: first baseline; white-space: pre;/, 'it keeps to the first line, with the space after it');
	const [, inset] = /padding-left: ([0-9.]+)em;/.exec(rulesFor('.pe-toc[data-pe-own-numbers] .pe-toc-num + .pe-toc-text'));
	assert.match(rulesFor('.pe-toc[data-pe-own-numbers] .pe-toc-num + .pe-toc-text::before'), new RegExp(`content: ''; margin-left: -${inset}em;`), 'an entry without a number: its turned line is set in, its first is not');
});

test('an entry that wraps is parted into lines of about one length, whatever the last line would have held', () => {
	// (one public page had a "b" alone on the second line, before the dots; the leader stands in the same line as the last words)
	assert.match(rulesFor('.pe-toc .pe-toc-text'), /text-wrap: balance;/);
	assert.match(rulesFor('.pe-toc a:has(> .pe-toc-page) .pe-toc-text::after'), /display: inline-block; width: 100%; margin: 0 calc\(8pt - 100%\) 0 4pt;/, 'drawn after the last word, 12pt of it counted where lines are parted');
});

test('the stylesheet\'s side of the text: a hair narrower than the sheet, which a line rounded up may take', () => {
	const css = readFileSync(new URL('../../../css/print/_page.scss', import.meta.url), 'utf8');
	const [, hair] = /\nhtml\[data-pe\] \.theme-doc-markdown:not\(#pe-a\) \{ padding-right: ([0-9.]+)px !important; \}/.exec(css) || [];
	assert.equal(Number(hair) * 64, 1, 'one step of the browser\'s own layout, and no more');
});

test('a sheet number given from outside stands in its slot at once; without an exact count, or with the numbers off, there is no slot', () => {
	const given = listed(furnitureView(), { pages: { first: 2, second: 5 } }).list;
	assert.equal(markup(given.querySelector('.pe-toc-page')), '<span class="pe-toc-page">2</span>');
	assert.equal(given.querySelector('a').hasAttribute('data-pe-paged'), true);
	assert.equal(given.querySelectorAll('[data-pe-page]').length, 1, 'the subsection has no number given: its slot waits for the count');
	assertSame(listed(furnitureView(), { pagenums: 'off' }).list.querySelector('.pe-toc-page'), null);
	const view = furnitureView();
	const ctx = view.contextFor({});
	ctx.caps = { ...ctx.caps, exactCount: false };
	numbering.apply(ctx);
	contents.apply(ctx);
	assertSame(view.doc.querySelector('.pe-toc .pe-toc-page'), null);
});

test('the sections the reader left out are not listed', () => {
	const { list } = listed(sectionsView({ sections: 4, subs: 0 }), { sections: ['s1', 's3', 's4'] });
	assert.deepEqual(list.querySelectorAll('a').map((link) => link.getAttribute('href')), ['#s1', '#s3', '#s4']);
	assert.deepEqual(list.querySelectorAll('.pe-toc-num').map(textOf), ['1', '2', '3']);
});

test('no list with the option off, without a title header, or alone under the title when the title block is off', () => {
	assertSame(listed(furnitureView(), { toc: 'off' }).list, null);
	const bare = furnitureView();
	const ctx = bare.contextFor({});
	ctx.header = null;
	contents.apply(ctx);
	assertSame(bare.doc.querySelector('.pe-toc'), null);
	assert.deepEqual(contents.facts(ctx), { entries: 0 });
	const alone = furnitureView();
	const only = alone.contextFor({});
	numbering.apply(only);
	contents.apply(only);
	assertSame(alone.header.nextElementSibling, alone.doc.querySelector('.pe-toc'));
});
