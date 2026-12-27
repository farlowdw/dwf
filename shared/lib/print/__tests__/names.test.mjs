/**
 * names.test.mjs: the short stable name the print engine gives an element (../page.js, nameOf
 * and findByName), on a fake page: each form of a name, that every element of a page is found
 * again by its name, that the names are the same when the page is built again, and that they
 * do not move when the edition adds nodes of its own; that the two ways of counting give the same
 * names; and when the namer that keeps what it counted counts anew. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new form of name gets a case with the element it names and the way back. The round trip
 *   over every element of the three kinds of page needs no change: it holds whatever forms
 *   there are to "found again, and the same after a reload".
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MADE, createNamer, findByName, nameOf } from '../page.js';
import { assertSame, blogPage, docsPage, fakeWindow, h, mdxPage } from './fakeDom.mjs';

/** Every element of a document, the top one first. */
function everyElement(doc) {
	return [doc.documentElement, ...doc.documentElement.querySelectorAll('*')];
}

test('an element with an id of its own is named by it', () => {
	const { doc, text, first } = docsPage(fakeWindow());
	assert.equal(nameOf(first, text), '#first');
	assert.equal(nameOf(doc.getElementById('second-part'), text), '#second-part');
	assert.equal(nameOf(doc.getElementById('__docusaurus'), text), '#__docusaurus');
	assertSame(findByName('#first', text), first);
});

test('a block is named by the heading it is under, its kind and its place', () => {
	const { doc, text, tables, header } = docsPage(fakeWindow());
	assert.equal(nameOf(tables[0], text), '#first/table[1]');
	assert.equal(nameOf(tables[1], text), '#first/table[2]');
	assert.equal(nameOf(tables[1].querySelector('td'), text), '#first/td[2]', 'counted in reading order through the section');
	assert.equal(nameOf(text.querySelector('pre'), text), '#first/pre[1]');
	assert.equal(nameOf(text.querySelector('details'), text), '#second/details[1]');
	assert.equal(nameOf(text.querySelector('details p'), text), '#second/p[1]');
	const paragraphs = text.querySelectorAll(':scope > p');
	assert.equal(nameOf(paragraphs[0], text), '/p[1]', 'before any heading');
	assert.equal(nameOf(paragraphs[1], text), '#first/p[1]');
	assert.equal(nameOf(paragraphs[2], text), '#second-part/p[1]', 'a deeper heading with an id opens a section too');
	assert.equal(nameOf(header, text), '/header[1]');
	assert.equal(nameOf(header.querySelector('h1'), text), '/h1[1]');
	assertSame(findByName('#first/table[2]', text), tables[1]);
	assertSame(findByName('/p[1]', text), paragraphs[0]);
	assertSame(findByName('#second>span[1]', text), doc.getElementById('second').querySelector('.katex'));
});

test('an element inside one with an id is named from there', () => {
	const { doc, text, first } = docsPage(fakeWindow());
	const pane = h(doc, 'div', { id: 'pane' }, h(doc, 'span', {}, 'a'), h(doc, 'b', {}, h(doc, 'span', {}, 'b')), h(doc, 'span', {}, 'c'));
	text.insertBefore(pane, first.nextSibling);
	const spans = pane.querySelectorAll('span');
	assert.deepEqual(spans.map((span) => nameOf(span, text)), ['#pane>span[1]', '#pane>span[2]', '#pane>span[3]']);
	assertSame(findByName('#pane>span[3]', text), spans[2]);
	assert.equal(nameOf(first.querySelector('a'), text), '#first>a[1]');
});

test('outside the text an element is named from the nearest id above it, or from the top of the document', () => {
	const { doc, text, breadcrumbs } = docsPage(fakeWindow());
	assert.equal(nameOf(doc.querySelector('.navbar'), text), '#__docusaurus>nav[1]');
	assert.equal(nameOf(breadcrumbs, text), '#__docusaurus>nav[2]');
	assert.equal(nameOf(doc.querySelector('link'), text), '^>link[1]');
	assert.equal(nameOf(doc.body, text), '^>body[1]');
	assert.equal(nameOf(doc.documentElement, text), '^');
	assertSame(findByName('^', text), doc.documentElement);
	assertSame(findByName('^>body[1]', text), doc.body);
	assertSame(findByName('#__docusaurus>nav[2]', text), breadcrumbs);
});

test('an id that a library makes afresh on every load names nothing', () => {
	const { doc, text, first } = docsPage(fakeWindow());
	const drawing = h(doc, 'svg', { id: 'mermaid-1765432100' });
	const field = h(doc, 'input', { id: ':r3:' });
	const formula = h(doc, 'span', { id: 'katex-7' });
	const heading = h(doc, 'h2', { id: 'mui-42' }, 'Made up');
	const after = h(doc, 'p', {}, 'After it.');
	for (const node of [after, heading, formula, field, drawing]) text.insertBefore(node, first.nextSibling);
	assert.equal(nameOf(drawing, text), '#first/svg[1]');
	assert.equal(nameOf(field, text), '#first/input[1]');
	assert.equal(nameOf(formula, text), '#first/span[1]');
	assert.equal(nameOf(heading, text), '#first/h2[1]');
	assert.equal(nameOf(after, text), '#first/p[1]', 'a heading without a usable id opens no section');
	assertSame(findByName('#first/svg[1]', text), drawing);
	const odd = h(doc, 'div', { id: 'a/b' }, h(doc, 'i', {}, 'x'));
	const spaced = h(doc, 'div', { id: 'two words' });
	text.insertBefore(odd, first.nextSibling);
	text.insertBefore(spaced, first.nextSibling);
	assert.equal(nameOf(odd, text), '#first/div[2]', 'an id with a character a name is cut at is not used');
	assert.equal(nameOf(odd.querySelector('i'), text), '#first/i[1]');
	assert.equal(nameOf(spaced, text), '#first/div[1]');
	assertSame(findByName(nameOf(odd, text), text), odd);
});

test('every element of a page is found again by its name', () => {
	for (const make of [docsPage, blogPage, mdxPage]) {
		const { doc, text } = make(fakeWindow());
		const names = new Set();
		for (const element of everyElement(doc)) {
			const name = nameOf(element, text);
			assert.ok(name !== '', `${make.name}: <${element.localName}> has a name`);
			assert.equal(names.has(name), false, `${make.name}: ${name} names one element only`);
			names.add(name);
			assertSame(findByName(name, text), element, `${make.name}: ${name}`);
		}
	}
});

test('the names are the same when the page is built again', () => {
	for (const make of [docsPage, blogPage, mdxPage]) {
		const once = make(fakeWindow());
		const again = make(fakeWindow());
		const namesOf = (page) => everyElement(page.doc).map((element) => nameOf(element, page.text));
		assert.deepEqual(namesOf(once), namesOf(again), make.name);
		for (const name of namesOf(once)) {
			assert.equal(findByName(name, again.text).localName, findByName(name, once.text).localName, name);
		}
	}
});

test('nodes the engine adds are counted apart, so the page\'s own names stay as they were', () => {
	const { doc, text, tables } = docsPage(fakeWindow());
	const before = everyElement(doc).map((element) => [element, nameOf(element, text)]);
	const made = h(doc, 'table', { [MADE]: '' }, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'made'))));
	const own = h(doc, 'div', { class: 'pe-note' }, h(doc, 'p', {}, 'made too'));
	text.insertBefore(made, tables[0]);
	text.insertBefore(own, tables[1]);
	for (const [element, name] of before) assert.equal(nameOf(element, text), name, name);
	assert.equal(nameOf(made, text), '#first/pe:table[1]');
	assert.equal(nameOf(made.querySelector('td'), text), '#first/pe:td[1]', 'what is inside an engine node is the engine\'s too');
	assert.equal(nameOf(own, text), '#first/pe:div[1]', 'a class that starts with pe- marks a node as well');
	assert.equal(nameOf(own.querySelector('p'), text), '#first/pe:p[1]');
	assertSame(findByName('#first/pe:table[1]', text), made);
	assertSame(findByName('#first/table[1]', text), tables[0]);
	assertSame(findByName('#first/table[2]', text), tables[1]);
});

test('a span that holds words is counted apart though it carries no mark of the engine\'s, and what stands in it keeps its name', () => {
	// (fit/line-words.js and fit/line-ends.js move words of the page's, and elements with them, into spans that are bare but
	// for the mark of what a line's end does not part. Which words are held differs from one choice of options to the next.)
	const { doc, text } = docsPage(fakeWindow());
	const paragraph = text.querySelector(':scope > p');
	const [lead, word, formula, after] = [h(doc, 'span', { class: 'lead' }, 'a'), h(doc, 'em', {}, 'word'), h(doc, 'span', { class: 'katex' }, 'x'), h(doc, 'span', { class: 'katex' }, 'y')];
	for (const node of [lead, word, formula, after]) paragraph.appendChild(node);
	const before = everyElement(doc).map((element) => [element, nameOf(element, text)]);
	const holds = h(doc, 'span', { 'data-pe-nobr': '' });
	paragraph.insertBefore(holds, word);
	holds.appendChild(word);
	holds.appendChild(formula);
	const wraps = h(doc, 'span', { 'data-pe-nobr': 'wraps' }, 'rest');
	paragraph.insertBefore(wraps, after);
	for (const [element, name] of before) assert.equal(nameOf(element, text), name, name);
	assert.match(nameOf(holds, text), /\/pe:span\[1\]$/);
	assert.match(nameOf(wraps, text), /\/pe:span\[2\]$/);
	for (const [element, name] of before) assertSame(findByName(name, text), element);
	assertSame(findByName(nameOf(holds, text), text), holds);
	// (an element of the page's own with the mark, a formula held to a word, is still the page's)
	formula.setAttribute('data-pe-nobr', '');
	for (const [element, name] of before) assert.equal(nameOf(element, text), name, name);
});

test('without a text root a name is counted from an id or from the top; what is no element has no name', () => {
	const { doc, tables, first } = docsPage(fakeWindow());
	assert.equal(nameOf(first, null), '#first');
	assert.equal(nameOf(tables[1], null), '#__docusaurus>table[2]');
	assert.equal(nameOf(doc.head, undefined), '^>head[1]');
	assert.equal(nameOf(null, null), '');
	assert.equal(nameOf(undefined), '');
	assert.equal(nameOf(doc.createTextNode('text'), null), '');
	const loose = h(doc, 'div', {}, h(doc, 'p', {}, 'not in the page'));
	assert.equal(nameOf(loose, null), '^');
	assert.equal(nameOf(loose.querySelector('p'), null), '^>p[1]');
});

test('text that is no name, or names nothing on this page, finds nothing', () => {
	const { text } = docsPage(fakeWindow());
	for (const name of ['', 'nonsense', 'table[1]', '#first/table', '#first/table[x]', '/[1]', '#nope', '#nope/p[1]', '#first/table[3]', '#first/table[0]', '/aside[1]', '^>nav[9]', '#first>td[1]', null, undefined, 7]) {
		assertSame(findByName(name, text), null, String(name));
	}
	assertSame(findByName('#first', null), null, 'no text root, no page to look in');
});

// ---------------------------------------------------------------- the two ways of counting

/**
 * A page with every kind of node a name has to tell apart: the engine's by its attribute and by its class, one inside
 * the other, the page's own with a class that only holds the letters (cope-with), spans that hold words with the
 * page's elements in them, a drawing with elements of its own, and the same tags on both sides of each.
 */
function mixedPage(make = docsPage) {
	const page = make(fakeWindow());
	const { doc, text } = page;
	const blocks = Array.from(text.children);
	const at = (k) => blocks[Math.min(k, blocks.length - 1)];
	const made = h(doc, 'div', { [MADE]: '' }, h(doc, 'p', {}, 'made'), h(doc, 'div', { class: 'pe-inner' }, h(doc, 'span', {}, 'in'), h(doc, 'p', {}, 'deep')));
	const own = h(doc, 'div', { class: 'a pe-note b' }, h(doc, 'p', {}, 'made too'), h(doc, 'span', { 'data-pe-nobr': '' }, 'held in ours'));
	const tabbed = h(doc, 'p', { class: 'x\tpe-tabbed' }, h(doc, 'span', {}, 'after a tab'));
	const letters = h(doc, 'div', { class: 'cope-with shape-' }, h(doc, 'p', {}, 'the page\'s'), h(doc, 'div', { class: 'pe-' }, h(doc, 'p', {}, 'the engine\'s')), h(doc, 'span', { class: 'katex' }, 'x'));
	const holds = h(doc, 'span', { 'data-pe-nobr': '' }, h(doc, 'em', {}, 'word'), h(doc, 'span', { class: 'katex' }, 'y'), h(doc, 'span', { 'data-pe-nobr': 'wraps' }, 'rest'));
	const marked = h(doc, 'span', { 'data-pe-nobr': '', class: 'katex' }, 'the page\'s own, held');
	const drawing = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
	for (const tag of ['g', 'path', 'foreignObject', 'a', 'title']) drawing.appendChild(doc.createElementNS('http://www.w3.org/2000/svg', tag));
	drawing.childNodes[2].appendChild(h(doc, 'div', {}, h(doc, 'p', {}, 'in the drawing'), h(doc, 'a', { href: '#' }, 'link')));
	text.insertBefore(made, at(1));
	text.insertBefore(own, at(3));
	text.insertBefore(letters, at(3));
	text.insertBefore(tabbed, at(5));
	text.insertBefore(drawing, at(2));
	const paragraph = text.querySelector(':scope > p');
	paragraph.appendChild(holds);
	paragraph.appendChild(marked);
	text.appendChild(h(doc, 'div', { [MADE]: '' }, h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'last'))))));
	return page;
}

/** Runs `work` with the pages unable to be searched: every name is counted by the plain loop. */
function plainly(doc, work) {
	const kind = Object.getPrototypeOf(doc.documentElement);
	const kept = kind.getElementsByTagNameNS;
	assert.equal(typeof kept, 'function', 'the fake page can be searched');
	kind.getElementsByTagNameNS = undefined;
	try {
		return work();
	} finally {
		kind.getElementsByTagNameNS = kept;
	}
}

test('counted by the search or by the plain loop, every element has the same name, and is found again by it', () => {
	for (const make of [docsPage, blogPage, mdxPage]) {
		for (const page of [make(fakeWindow()), mixedPage(make)]) {
			const { doc, text } = page;
			const all = everyElement(doc);
			const searched = all.map((element) => nameOf(element, text));
			const plain = plainly(doc, () => all.map((element) => nameOf(element, text)));
			assert.deepEqual(searched, plain, make.name);
			assert.equal(new Set(searched).size, all.length, `${make.name}: a name names one element only`);
			all.forEach((element, k) => assertSame(findByName(searched[k], text), element, `${make.name}: ${searched[k]}`));
			// (and from an id or the top, where no text root is given)
			assert.deepEqual(all.map((element) => nameOf(element, null)), plainly(doc, () => all.map((element) => nameOf(element, null))), make.name);
		}
	}
});

test('whose a node is, to the letter: the letters pe- inside a class name mark nothing, a class that starts with them after any space does', () => {
	const { doc, text } = mixedPage();
	const kinds = (selector) => Array.from(text.querySelectorAll(selector), (element) => /[/>]([\w:-]+)\[\d+\]$/.exec(nameOf(element, text))[1]);
	assert.deepEqual(kinds('.cope-with, .cope-with > p, .cope-with > .katex'), ['div', 'p', 'span'], 'the page\'s own');
	assert.deepEqual(kinds('.cope-with > div, .cope-with > div > p'), ['pe:div', 'pe:p'], 'a class that is pe- alone');
	assert.deepEqual(kinds('[class*="pe-tabbed"], [class*="pe-tabbed"] > span'), ['pe:p', 'pe:span'], 'after a tab');
	assert.deepEqual(kinds('.pe-note, .pe-note > p, .pe-note > span'), ['pe:div', 'pe:p', 'pe:span']);
	// a drawing's elements go by their own names, in the case they are written in, and are counted with the page's
	const drawing = text.querySelector('svg');
	const [group, , foreign, link] = drawing.childNodes;
	const inner = foreign.childNodes[0];
	const parts = (element) => /[/>]([\w:-]+)\[(\d+)\]$/.exec(nameOf(element, text)).slice(1, 3);
	assert.deepEqual([drawing, group, foreign, inner.childNodes[0]].map((element) => parts(element)[0]), ['svg', 'g', 'foreignObject', 'p']);
	const [inside, after] = [parts(inner.childNodes[1]), parts(link)];
	assert.deepEqual([inside[0], after[0]], ['a', 'a']);
	assert.equal(Number(after[1]), Number(inside[1]) + 1, 'the link the drawing holds deeper comes first in reading order, the drawing\'s own link after it');
});

/** Puts nodes at the end of a page's text. */
function atEnd(text, ...nodes) {
	for (const node of nodes) text.appendChild(node);
}

/** Puts a node into the page right before another. */
const putBefore = (other, node) => other.parentElement.insertBefore(node, other);

/**
 * The search's hard cases, each beside elements of the page's own of the same tags: { name, page, want }. `page(doc, text)`
 * puts blocks into the text of a page and returns the elements to name, `want` their names, worked out by hand.
 */
const HARD = [
	{
		// (closest() finds `cope-with` first, whose class only holds the letters: whose the element is, is told further up)
		name: 'a box of the page\'s letters inside a node of the engine\'s, inside a block of the page\'s',
		page(doc, text) {
			const first = h(doc, 'p', {}, 'the page\'s');
			const inOurs = h(doc, 'p', {}, 'the engine\'s');
			const last = h(doc, 'p', {}, 'the page\'s again');
			const letters = h(doc, 'div', { class: 'cope-with' }, inOurs);
			const more = h(doc, 'div', { class: 'shape-' }, letters);
			atEnd(text, h(doc, 'section', { id: 'case' }, first, h(doc, 'div', { [MADE]: '' }, more), last));
			return [first, inOurs, last, letters, more];
		},
		want: ['#case>p[1]', '#case>pe:p[1]', '#case>p[2]', '#case>pe:div[3]', '#case>pe:div[2]'],
	},
	{
		name: 'the same in a section of the text, where the block is one of the walk\'s tops',
		page(doc, text) {
			const inOurs = h(doc, 'i', {}, 'the engine\'s');
			const own = [h(doc, 'i', {}, 'before'), h(doc, 'i', {}, 'after')];
			atEnd(text, h(doc, 'h2', { id: 'case' }, 'Case'), h(doc, 'section', {}, own[0], h(doc, 'div', { class: 'pe-box' }, h(doc, 'div', { class: 'cope-with' }, inOurs)), own[1]));
			return [...own, inOurs];
		},
		want: ['#case/i[1]', '#case/i[2]', '#case/pe:i[1]'],
	},
	{
		// (the walk begins at the element with the id: that it stands in a node of the engine's, only what is around it says)
		name: 'an element with an id inside a node of the engine\'s: what is in it is the engine\'s',
		page(doc, text) {
			const [one, two, deep] = [h(doc, 'p', {}, 'one'), h(doc, 'p', {}, 'two'), h(doc, 'p', {}, 'deep')];
			const inner = h(doc, 'div', { id: 'case' }, one, h(doc, 'div', {}, deep), two);
			atEnd(text, h(doc, 'div', { class: 'pe-panel' }, h(doc, 'div', {}, inner)));
			return [one, deep, two, inner];
		},
		want: ['#case>pe:p[1]', '#case>pe:p[2]', '#case>pe:p[3]', '#case'],
	},
	{
		// (words set straight into the text and held, as fit/line-words.js holds words of any block)
		name: 'spans that hold words standing in the text itself, between spans of the page\'s own',
		page(doc, text) {
			const own = ['a', 'b', 'c'].map((words) => h(doc, 'span', {}, words));
			const held = [h(doc, 'span', { 'data-pe-nobr': '' }, h(doc, 'span', { class: 'katex' }, 'x')), h(doc, 'span', { 'data-pe-nobr': 'wraps' }, 'rest')];
			atEnd(text, h(doc, 'h2', { id: 'case' }, 'Case'), own[0], held[0], own[1], held[1], own[2]);
			return [...own, ...held, held[0].children[0]];
		},
		want: ['#case/span[1]', '#case/span[3]', '#case/span[4]', '#case/pe:span[1]', '#case/pe:span[2]', '#case/span[2]'],
	},
];

test('whose an element is where the search has to look twice, or further out than its walk: the names, by both ways of counting, one by one and counted whole', () => {
	for (const { name, page, want } of HARD) {
		const { doc, text } = docsPage(fakeWindow());
		const elements = page(doc, text);
		const names = (by) => elements.map((element) => by(element, text));
		assert.deepEqual(names(nameOf), want, name);
		assert.deepEqual(plainly(doc, () => names(nameOf)), want, `${name}: by the plain loop`);
		// (the namer counts a tag whole from the second name on: asked twice over, every name is told both ways)
		const namer = namerFor({ still: { shape: 1 }, later: [] });
		for (const time of ['first', 'second', 'third']) assert.deepEqual(names(namer), want, `${name}: the ${time} time`);
		elements.forEach((element, k) => assertSame(findByName(want[k], text), element, `${name}: ${want[k]}`));
	}
});

/** A namer over a page whose shape `state.shape` says, with what it puts off kept in `state.later`. */
function namerFor(state) {
	return createNamer({ still: () => state.still, later: (fn) => state.later.push(fn) });
}

test('the namer gives every element the name nameOf gives, counted whole from the second name of a tag in a walk, by the search and by the plain loop', () => {
	for (const make of [docsPage, blogPage, mdxPage]) {
		for (const way of ['search', 'plain']) {
			const { doc, text } = mixedPage(make);
			const state = { still: { shape: 1 }, later: [] };
			const name = namerFor(state);
			const all = everyElement(doc);
			const run = () => {
				const want = all.map((element) => nameOf(element, text));
				// (twice over, so that every walk answers from what it kept; and from the end, so that the first name of a walk is not its first element)
				assert.deepEqual(all.map((element) => name(element, text)), want, `${make.name} ${way}`);
				assert.deepEqual(all.slice().reverse().map((element) => name(element, text)), want.slice().reverse(), `${make.name} ${way}, from the end`);
			};
			if (way === 'plain') plainly(doc, run);
			else run();
			assert.equal(state.later.length, 1, 'what it kept is dropped once the script has ended, asked for once');
		}
	}
});

test('the namer counts afresh when the page\'s shape has moved, and never keeps a name where nothing vouches for the page', () => {
	const { doc, text } = mixedPage();
	const state = { still: { shape: 1 }, later: [] };
	const name = namerFor(state);
	const tables = Array.from(text.querySelectorAll('table')).filter((table) => !table.closest(`[${MADE}]`));
	const cells = Array.from(text.querySelectorAll('td'));
	const first = [...tables, ...cells].map((element) => name(element, text));
	assert.deepEqual(first, [...tables, ...cells].map((element) => nameOf(element, text)));
	// a table of the page's own comes in before them, and the ledger says the shape has moved
	const early = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'early'))));
	tables[0].parentElement.insertBefore(early, tables[0]);
	state.still.shape = 2;
	const then = [...tables, ...cells].map((element) => name(element, text));
	assert.deepEqual(then, [...tables, ...cells].map((element) => nameOf(element, text)));
	assert.notDeepEqual(then, first, 'the places moved by one');
	// with the shape said to stand, what was kept answers (that is the namer's bargain with the ledger) until the script ends
	const late = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'late'))));
	tables[0].parentElement.insertBefore(late, early);
	assert.deepEqual([...tables, ...cells].map((element) => name(element, text)), then, 'kept');
	for (const fn of state.later.splice(0)) fn();
	assert.deepEqual([...tables, ...cells].map((element) => name(element, text)), [...tables, ...cells].map((element) => nameOf(element, text)), 'dropped at the end of the script');
	// nothing vouches for the page: every name is counted afresh
	state.still = null;
	const last = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'last'))));
	tables[0].parentElement.insertBefore(last, late);
	assert.deepEqual([...tables, ...cells].map((element) => name(element, text)), [...tables, ...cells].map((element) => nameOf(element, text)));
	// and the engine's own nodes always are
	state.still = { shape: 9 };
	const made = Array.from(text.querySelectorAll(`[${MADE}] p, .pe-note p`));
	assert.ok(made.length >= 3);
	assert.deepEqual(made.map((element) => name(element, text)), made.map((element) => nameOf(element, text)));
});

/** Two blocks of one tag in the text of a page, and a namer that has counted that tag whole: { doc, text, blocks, name, state }. */
function counted(state) {
	const { doc, text } = docsPage(fakeWindow());
	const blocks = [h(doc, 'aside', {}, 'one'), h(doc, 'aside', {}, 'two')];
	atEnd(text, h(doc, 'h2', { id: 'case' }, 'Case'), ...blocks);
	const name = namerFor(state);
	const names = () => blocks.map((block) => name(block, text));
	for (let time = 0; time < 2; time += 1) assert.deepEqual(names(), ['#case/aside[1]', '#case/aside[2]']);
	return { doc, text, blocks, names, name };
}

test('another ledger is another page to the namer, though its shape number is the one the last had: what it kept is dropped', () => {
	// (Every stay has a ledger of its own, and every second run of its pieces one more: each begins to count at the same
	// number. Between two of them the page was given back and changed again, all in one script.)
	const state = { still: { shape: 4 }, later: [] };
	const { doc, blocks, names } = counted(state);
	const between = h(doc, 'aside', {}, 'put in between the two');
	putBefore(blocks[1], between);
	assert.deepEqual(names(), ['#case/aside[1]', '#case/aside[2]'], 'the same ledger and the same number vouch for the page: what was kept answers');
	state.still = { shape: 4 };
	for (let time = 0; time < 2; time += 1) assert.deepEqual(names(), ['#case/aside[1]', '#case/aside[3]'], 'the number is the same, the ledger is not');
	// (one after another, and the first of them again: each time it is another than the last)
	const first = state.still;
	between.remove();
	state.still = { shape: 4 };
	for (let time = 0; time < 2; time += 1) assert.deepEqual(names(), ['#case/aside[1]', '#case/aside[2]']);
	putBefore(blocks[1], between);
	state.still = first;
	assert.deepEqual(names(), ['#case/aside[1]', '#case/aside[3]']);
});

test('the engine\'s own nodes are counted afresh at every name, however often they were asked for: the measure and the preview put theirs in without a word to the ledger', () => {
	const state = { still: { shape: 1 }, later: [] };
	const { doc, text, blocks, name, names } = counted(state);
	const ours = [h(doc, 'aside', { [MADE]: '' }, 'a'), h(doc, 'aside', { [MADE]: '' }, 'b')];
	for (const node of ours) putBefore(blocks[0], node);
	const told = () => ours.map((node) => name(node, text));
	for (let time = 0; time < 3; time += 1) assert.deepEqual(told(), ['#case/pe:aside[1]', '#case/pe:aside[2]']);
	putBefore(ours[0], h(doc, 'aside', { [MADE]: '' }, 'put in without the ledger'));
	assert.deepEqual(told(), ['#case/pe:aside[2]', '#case/pe:aside[3]']);
	ours[0].remove();
	assert.deepEqual(told()[1], '#case/pe:aside[2]');
	assert.deepEqual(names(), ['#case/aside[1]', '#case/aside[2]'], 'and the page\'s own stand as they were counted');
});

test('the first name of a tag in a walk is answered by a search that stops at its element; from the second on the walk is counted whole, once', () => {
	const { doc, text } = docsPage(fakeWindow());
	const blocks = Array.from({ length: 12 }, (_, at) => h(doc, 'section', {}, h(doc, 'aside', {}, `${at + 1}`)));
	atEnd(text, h(doc, 'h2', { id: 'case' }, 'Case'), ...blocks);
	const asides = blocks.map((block) => block.children[0]);
	// (each block that is searched is one question to the browser)
	const kind = Object.getPrototypeOf(doc.documentElement);
	const { getElementsByTagNameNS } = kind;
	let searched = 0;
	kind.getElementsByTagNameNS = function counted(...asked) {
		searched += 1;
		return getElementsByTagNameNS.apply(this, asked);
	};
	try {
		const state = { still: { shape: 1 }, later: [] };
		const name = namerFor(state);
		const ask = (at) => {
			searched = 0;
			assert.equal(name(asides[at], text), `#case/aside[${at + 1}]`);
			return searched;
		};
		assert.deepEqual([ask(2), ask(2), ask(2), ask(11), ask(0)], [3, 12, 0, 0, 0]);
		// (the shape has moved: from the start again)
		state.still.shape = 2;
		assert.deepEqual([ask(0), ask(11), ask(5)], [1, 12, 0]);
	} finally {
		kind.getElementsByTagNameNS = getElementsByTagNameNS;
	}
});
