/**
 * forms-asides.test.mjs: the paper form of an aside that a raised mark holds back (../forms/asides.js),
 * on a fake page: its text printed as a note, where the note stands (the foot of a box, or under the
 * paragraph; under a table, a heading's text and a block that words lead into), the mark a note
 * carries and when it changes, an aside with markup, read from React's record of the mark, a mark
 * whose text cannot be had, and the page given back to the letter. How a note looks is for a real
 * page; that the stylesheet knows every name the form writes is read from its text here. Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new place a mark may stand in is a case of the test of places. A mark is written here as the
 *   shared Asterisk component draws it: a raised span with a link that leads nowhere; keep to its
 *   attributes.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply } from '../registry.js';
import asides from '../forms/asides.js';
import { h } from './fakeDom.mjs';
import { formsView, issuesOf, itemsOf, listsOf } from './formsPage.mjs';

const STYLES = readFileSync(new URL('../../../css/print/_components.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');

/** A mark as the shared component draws it; `words` is what its tooltip says, null for one that has markup. */
const mark = (doc, words, sign = '[*]') => h(doc, 'span', { ...(words === null ? {} : { 'aria-label': words }), class: '', style: 'cursor: help; vertical-align: super; margin-left: 1px; font-size: 0.75em;' }, h(doc, 'a', { class: 'MuiTypography-root MuiLink-root' }, sign));

const p = (doc, ...parts) => h(doc, 'p', {}, ...parts);

/** The notes of the page: each foot's as its notes' text, the feet in their order. */
const notesOf = (view) => Array.from(view.text.querySelectorAll('.pe-asides'), (foot) => Array.from(foot.children, (note) => note.textContent));

const pageText = (doc) => doc.documentElement.outerHTML;

/** Runs the form on a page of these blocks: { view, ctx, before }. */
function printed(build, options = {}) {
	const view = formsView({ build });
	const before = pageText(view.doc);
	const ctx = view.contextFor(options);
	runApply(ctx, listsOf(asides));
	return { view, ctx, before };
}

test('the text behind a raised mark is printed as a note under its paragraph, after the same mark, and taken back to the letter', () => {
	let paragraph;
	const { view, ctx, before } = printed((doc) => [(paragraph = p(doc, 'The ferry', mark(doc, 'It is new.'), ' runs.')), p(doc, 'More.')]);
	assert.deepEqual(notesOf(view), [['[*] It is new.']]);
	const foot = paragraph.nextElementSibling;
	assert.equal(foot.className, 'pe-asides');
	assert.ok(foot.hasAttribute('data-pe-gen'), 'it is the engine\'s own');
	assert.equal(paragraph.textContent, 'The ferry[*] runs.', 'the mark stays where it was');
	assert.equal(paragraph.querySelector('span').getAttribute('data-pe-aside'), foot.querySelector('span').getAttribute('data-pe-aside'), 'both are drawn alike');
	assert.deepEqual(itemsOf(view.log, 'asides').map(({ what }) => what), ['its note printed']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a note stands at the foot of the box its mark is in where little plain text is between, else under its paragraph', () => {
	const at = {};
	const few = 'A few words. ';
	const { view } = printed((doc) => [
		(at.near = h(doc, 'blockquote', {}, p(doc, few, mark(doc, 'One.', '1')), p(doc, few), h(doc, 'ul', {}, h(doc, 'li', {}, few)))),
		(at.far = h(doc, 'blockquote', {}, p(doc, few, mark(doc, 'Two.', '2')), p(doc, few.repeat(80)))),
		(at.tall = h(doc, 'div', { class: 'box' }, p(doc, few, mark(doc, 'Three.', '3')), h(doc, 'pre', {}, 'code'), p(doc, few))),
		(at.pictured = h(doc, 'div', { class: 'box' }, p(doc, few, mark(doc, 'Four.', '4')), p(doc, h(doc, 'img', { src: 'x.png' })))),
	], { links: 'off' });
	const places = Object.fromEntries(Object.entries(at).map(([name, box]) => [name, Array.from(box.children).findIndex((child) => child.className === 'pe-asides')]));
	assert.deepEqual(places, { near: 3, far: 1, tall: 1, pictured: 1 });
	assert.deepEqual(notesOf(view), [['1 One.'], ['2 Two.'], ['3 Three.'], ['4 Four.']]);
});

test('what has no foot has its notes under it: a table, the line of a dropdown, a heading with the block after it, words that lead into a block', () => {
	const at = {};
	const { view } = printed((doc) => [
		(at.table = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'Six', mark(doc, 'In winter.', 'a')), h(doc, 'td', {}, 'Ten', h(doc, 'sup', { title: 'On Sundays.' }, 'b')))))),
		(at.dropdown = h(doc, 'details', {}, h(doc, 'summary', {}, 'Times', mark(doc, 'Local ones.')), p(doc, 'Folded.'))),
		h(doc, 'h3', { id: 'x' }, 'The pier', mark(doc, 'The north one.')),
		(at.heading = p(doc, 'It is long.')),
		p(doc, 'These boats', mark(doc, 'All small.'), ' go: '),
		(at.led = h(doc, 'pre', {}, 'one two')),
		h(doc, 'ul', {}, (at.item = h(doc, 'li', {}, 'A cart', mark(doc, 'Or a horse.'), ' pays.', h(doc, 'ul', {}, h(doc, 'li', {}, 'Ten.')))), (at.last = h(doc, 'li', {}, 'A child', mark(doc, 'Under six.'), ' does not.'))),
	]);
	for (const name of ['table', 'dropdown', 'heading', 'led']) assert.equal(at[name].nextElementSibling.className, 'pe-asides', name);
	assert.deepEqual(notesOf(view), [['a In winter.', 'b On Sundays.'], ['[*] Local ones.'], ['[*] The north one.'], ['[*] All small.'], ['[*] Or a horse.'], ['[*] Under six.']]);
	assert.deepEqual(Array.from(at.item.children, (child) => child.localName), ['span', 'div', 'ul'], 'in a list item its note stands before the list in it');
	assert.deepEqual(Array.from(at.last.children, (child) => child.localName), ['span', 'div']);
});

test('two marks alike at one foot are told apart, and a number is a sign while the links are numbered notes', () => {
	const build = (doc) => [
		p(doc, 'One', mark(doc, 'First.'), ', two', mark(doc, 'Second.'), ' and three', mark(doc, 'Third.'), '.'),
		p(doc, 'Four', mark(doc, 'Fourth.', '1'), ' and five', mark(doc, 'Fifth.', '2'), '.'),
	];
	// (The links' addresses are numbered notes by default, so the marks keep their numbers only where the reader switched those off.)
	const plain = printed(build, { links: 'off' });
	assert.deepEqual(notesOf(plain.view), [['[*] First.', '[**] Second.', '[***] Third.'], ['1 Fourth.', '2 Fifth.']]);
	assert.match(plain.view.text.textContent, /One\[\*\], two\[\*\*\] and three\[\*\*\*\]\./);
	assert.match(plain.view.text.textContent, /Four1 and five2\./);
	plain.ctx.ledger.restore();
	assert.equal(pageText(plain.view.doc), plain.before);

	const noted = printed(build);
	assert.deepEqual(notesOf(noted.view), [['[*] First.', '[**] Second.', '[***] Third.'], ['* Fourth.', '† Fifth.']]);
	assert.match(noted.view.text.textContent, /Four\* and five†\./);
	assert.deepEqual(Array.from(noted.view.text.querySelectorAll('.pe-aside'), (note) => note.firstElementChild.getAttribute('data-pe-aside')), ['', '', '', 'sign', 'sign'], 'a sign alone is not raised');
	noted.ctx.ledger.restore();
	assert.equal(pageText(noted.view.doc), noted.before);
});

test('an aside with markup is drawn from React\'s record of its mark; a mark whose text cannot be had is left off the sheet and told of', () => {
	const at = {};
	const view = formsView({ build: (doc) => [p(doc, 'It is so', (at.marked = mark(doc, null)), '.'), p(doc, 'And so', (at.bare = mark(doc, null, '2')), '.')] });
	const Link = () => null;
	const element = (type, props) => ({ type, props });
	const title = ['See ', element('em', { children: 'the book' }), ', ', element(Link, { href: '/x', children: ['page ', 7] }), ' ', element('span', { className: 'katex', onClick: () => {}, children: element('svg', { viewBox: '0 0 1 1', children: element('path', { d: 'M0 0' }) }) }), null, false];
	at.marked.__reactFiber$a1 = { type: 'span', return: { type: {}, memoizedProps: { arrow: true }, return: { type: {}, memoizedProps: { title }, return: null } } };
	// (further up stands an element of the page: what a component around it was given is no aside)
	at.bare.__reactFiber$a1 = { type: 'span', return: { type: 'p', return: { type: {}, memoizedProps: { title: 'A box' } } } };
	const { createElementNS } = view.doc;
	const drawings = [];
	view.doc.createElementNS = (space, tag) => {
		drawings.push(`${tag} ${space}`);
		return createElementNS(space, tag);
	};
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(asides));
	assert.deepEqual(notesOf(view), [['[*] See the book, page 7 ']]);
	const note = view.text.querySelector('.pe-aside');
	assert.equal(note.querySelector('em').textContent, 'the book');
	assert.equal(note.querySelector('.katex').getAttribute('onClick'), null);
	assert.ok(note.querySelector('svg path'));
	assert.deepEqual(drawings, ['svg http://www.w3.org/2000/svg', 'path http://www.w3.org/2000/svg'], 'a drawing made as plain elements draws nothing');
	assert.ok(at.bare.hasAttribute('data-pe-hide'));
	assert.deepEqual(issuesOf(view.log).map(([code, severity]) => [code, severity]), [['aside-left', 'warn']]);
	assert.deepEqual(itemsOf(view.log, 'asides').map(({ what }) => what), ['its note printed', 'left out: its text is not in the page']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('only a raised mark with something to show is one, and the stylesheet knows every name the form writes', () => {
	const { view, before } = printed((doc) => [
		p(doc, 'x', h(doc, 'sup', {}, '2'), h(doc, 'span', { style: 'vertical-align: super' }, 'th'), h(doc, 'span', { 'aria-label': 'Close', style: 'cursor: pointer' }, 'x')),
		p(doc, mark(doc, 'Nothing to see.', ' ')),
	]);
	assert.equal(pageText(view.doc), before);
	for (const name of ['.pe-asides {', '.pe-aside + .pe-aside', '[data-pe-aside]', "[data-pe-aside='sign']"]) assert.ok(STYLES.includes(name), name);
	const rule = /\.pe-asides \{([^}]*)\}/.exec(STYLES)[1];
	assert.match(rule, /break-before: avoid/, 'a note never opens a sheet without the end of what it belongs to');
	assert.match(rule, /break-inside: avoid/);
});
