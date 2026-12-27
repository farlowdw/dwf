/**
 * ownlist.test.mjs: a page's own list of links to its sections, left out where the contents list
 * says the same (../furniture/ownlist.js): which list counts as one, what goes with it, when it
 * prints all the same. Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   A new rule gets a case that says what is left out of a made-up page, or that nothing is. The
 *   words are made up, and the entries' too.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import contents from '../furniture/contents.js';
import numbering from '../furniture/numbering.js';
import title from '../furniture/title.js';
import { docsPage, h, pageText } from './fakeDom.mjs';
import { furnitureView } from './furniturePage.mjs';

/** The sections of the made-up page, each with a paragraph under it. */
const NAMES = ['Rivers', 'Lakes', 'Hills', 'Woods', 'Towns'];

/** The page's own list: an entry for each name, `entry(doc, name, link)` to make another <li>. */
function linksTo(doc, names, { entry = (d, name, link) => h(d, 'li', {}, link), text = (name) => name, tag = 'ul' } = {}) {
	return h(doc, tag, { class: 'own' }, ...names.map((name, at) => entry(doc, name, h(doc, 'a', { href: `#${name.toLowerCase()}` }, text(name, at)))));
}

/**
 * What the edition leaves out of a page whose text opens with `opening(doc)`, then the sections with `subs`
 * under the first: the class, else the tag, of every element marked. The page is given back.
 */
function leftOut(opening, { options = {}, subs = [], names = NAMES } = {}) {
	const view = furnitureView({
		make: (win) => {
			const parts = docsPage(win);
			for (const block of parts.text.children.slice(1)) parts.text.removeChild(block);
			return parts;
		},
		build: (doc) => [
			...[opening(doc)].flat(),
			...names.flatMap((name, at) => [
				h(doc, 'h2', { id: name.toLowerCase() }, name),
				h(doc, 'p', {}, `About ${name}.`),
				...(at === 0 ? subs.map((sub) => h(doc, 'h3', { id: sub.toLowerCase() }, sub)) : []),
			]),
		],
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor(options);
	numbering.apply(ctx);
	title.apply(ctx);
	contents.apply(ctx);
	const marked = view.text.querySelectorAll('[data-pe-skip]').filter((element) => !/^H\d$/.test(element.tagName)).map((element) => element.getAttribute('class') || element.localName);
	const counted = contents.facts(ctx).ownLists || 0;
	assert.equal(counted > 0, marked.includes('own') || marked.includes('box'), 'the diagnostics count what was left out');
	ctx.ledger.restore();
	view.doc.title = 'Sample | Site';
	assert.equal(pageText(view.doc), before, 'the page is given back');
	return marked;
}

test('a list of links to the page\'s sections is left out: the contents list says the same, with the sheets', () => {
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES)), ['own']);
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES, { tag: 'ol', text: (name, at) => `${at + 1}. ${name}` })), ['own'], 'an index that numbers its links');
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES.slice(0, 3)), { names: NAMES.slice(0, 3) }), ['own'], 'three entries, as the shortest contents list');
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES.slice(0, 4))), ['own'], 'one section of five is not named');
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES, { entry: (d, name, link) => h(d, 'li', {}, link, ' \u2013 ', h(d, 'span', {}, '\u2192')) })), ['own'], 'signs are no words');
	const shows = (d, name) => h(d, 'li', {}, h(d, 'a', { href: `#${name.toLowerCase()}` }, h(d, 'span', { hidden: '' }, name), h(d, 'span', {}, 'The first line under it')));
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES, { entry: shows })), ['own'], 'an entry that holds its section\'s name hidden, beside the line it shows');
});

test('it prints where no contents list says the same: the list off, too short, or without the subsections it names', () => {
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES), { options: { toc: 'off' } }), []);
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES.slice(0, 2)), { names: NAMES.slice(0, 2) }), []);
	const deep = (doc) => linksTo(doc, ['Rivers', 'Banks', 'Beds', 'Lakes', 'Hills', 'Woods', 'Towns']);
	assert.deepEqual(leftOut(deep, { subs: ['Banks', 'Beds'], options: { tocDepth: '1' } }), []);
	assert.deepEqual(leftOut(deep, { subs: ['Banks', 'Beds'], options: { tocDepth: '2' } }), ['own']);
	assert.deepEqual(leftOut(deep, { subs: ['Banks', 'Beds'] }), ['own'], 'chosen by the length: the subsections it names are listed with the sections');
});

test('the sections the reader left out do not keep it', () => {
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES), { options: { sections: ['rivers', 'lakes', 'hills'] } }).filter((name) => name === 'own'), ['own']);
});

test('a list that is content prints: a few of the sections, words beside the links, links that lead elsewhere or say something of their own', () => {
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES.slice(0, 3))), [], 'three sections of five');
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES, { entry: (d, name, link) => h(d, 'li', {}, link, ` what ${name} are`) })), []);
	assert.deepEqual(leftOut((doc) => linksTo(doc, [...NAMES, 'Elsewhere'])), [], 'a link to no section');
	assert.deepEqual(leftOut((doc) => {
		const list = linksTo(doc, NAMES);
		list.appendChild(h(doc, 'li', {}, h(doc, 'a', { href: 'https://other.test/' }, 'Seas')));
		return list;
	}), [], 'a link to another page');
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES, { text: (name) => `Why ${name[0]} matters` })), []);
	assert.deepEqual(leftOut((doc) => linksTo(doc, NAMES, { entry: (d, name, link) => h(d, 'li', {}, link, h(d, 'img', { src: '/x.png', alt: '' })) })), [], 'a picture in every entry');
	assert.deepEqual(leftOut((doc) => h(doc, 'p', {}, ...NAMES.map((name) => h(doc, 'a', { href: `#${name.toLowerCase()}` }, name)))), [], 'links in a sentence');
});

test('the box around it goes with it while it holds only controls and a label', () => {
	const box = (doc, ...inside) => h(doc, 'div', { class: 'box' }, ...inside);
	const tools = (doc) => h(doc, 'div', {}, h(doc, 'input', { type: 'text', value: '' }), h(doc, 'label', {}, 'A switch with a long label that nobody turns on paper'), h(doc, 'button', {}, 'Close all', h(doc, 'img', { src: '/x.png', alt: '' })));
	assert.deepEqual(leftOut((doc) => box(doc, h(doc, 'p', {}, h(doc, 'b', {}, '5'), ' places'), tools(doc), h(doc, 'nav', {}, linksTo(doc, NAMES)))), ['box']);
	assert.deepEqual(leftOut((doc) => box(doc, h(doc, 'p', {}, 'Water comes first here, for it was there first.'), linksTo(doc, NAMES))), ['own'], 'a box with a sentence stays, without the list');
	assert.deepEqual(leftOut((doc) => box(doc, h(doc, 'img', { src: '/map.png', alt: '' }), linksTo(doc, NAMES))), ['own'], 'a box with a picture stays');
});

test('a short line that announces it goes with it; a sentence that leads into it keeps it, and so does a heading of its own', () => {
	const line = (doc, words) => h(doc, 'p', { class: 'line' }, words);
	assert.deepEqual(leftOut((doc) => [line(doc, 'On this page:'), linksTo(doc, NAMES)]), ['line', 'own']);
	assert.deepEqual(leftOut((doc) => [line(doc, 'This page is about land.'), linksTo(doc, NAMES)]), ['own']);
	assert.deepEqual(leftOut((doc) => [line(doc, `${'Many words about land, '.repeat(6)}namely:`), linksTo(doc, NAMES)]), []);
	const headed = (...after) => (doc) => [h(doc, 'h2', { id: 'here' }, 'Here'), linksTo(doc, ['Here', ...NAMES]), ...after.map((make) => make(doc))];
	assert.deepEqual(leftOut(headed()), [], 'nothing else would stand under the heading');
	assert.deepEqual(leftOut(headed((doc) => line(doc, 'More words.'))), ['own']);
});
