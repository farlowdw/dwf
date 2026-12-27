/**
 * b6c-asides.test.mjs: attacks on the paper form of an aside behind a raised mark (../forms/asides.js):
 * a mark some lines above the foot where its note stands; a mark beside a shared dropdown, whose rules
 * hold only while the panel stands right after its trigger; a mark under a heading that is followed by
 * another heading, in the title of a note box, in a line before a rule and before a long list, and in an
 * item of a list; a table that is turned on its side; an aside with a component in it that has its words
 * from elsewhere than its children; what the report says of a note at a sheet's foot; and many marks at
 * one foot. The first was found on a real page, the one with a component by reading the form, and the
 * others were made up as markup on a lab page first, printed and looked at; what is here is the smallest
 * page of each. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A test marked `todo` shows a fault that stands: it fails today and says in its mark what is wrong.
 *   Once the fault is cured the mark goes and the test stays. A mark is written as the shared Asterisk
 *   component draws it, a dropdown as the shared DropDownIC does.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply } from '../registry.js';
import asides from '../forms/asides.js';
import closed from '../forms/closed.js';
import { orphanLabels } from '../diagnostics/detectors.js';
import { readSolid, writeSolid } from '../measure/keeps.js';
import { turnWide } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { formsView, issuesOf, listsOf } from './formsPage.mjs';

/** A mark as the shared component draws it; `words` is what its tooltip says, null for one that has markup. */
const mark = (doc, words, sign = '[*]') => h(doc, 'span', { ...(words === null ? {} : { 'aria-label': words }), style: 'cursor: help; vertical-align: super; font-size: 0.75em;' }, h(doc, 'a', { class: 'MuiTypography-root MuiLink-root' }, sign));

const p = (doc, ...parts) => h(doc, 'p', {}, ...parts);

/** A shared dropdown, closed: its trigger and, right after it, the panel that holds its text. */
const dropDown = (doc, ...title) => [
	h(doc, 'span', { class: 'trigger_x1', role: 'button', 'aria-expanded': 'false' }, h(doc, 'span', { class: 'title_x1' }, ...title)),
	h(doc, 'div', { class: 'panel_x1', inert: '' }, h(doc, 'div', { class: 'clip_x1' }, h(doc, 'div', { class: 'box_x1' }, p(doc, 'Kept closed.')))),
];

const footsOf = (view) => Array.from(view.text.querySelectorAll('.pe-asides'));

/** Runs the two forms on a page of these blocks. */
function printed(build, options = {}) {
	const view = formsView({ build });
	const before = pageText(view.doc);
	const ctx = view.contextFor(options);
	runApply(ctx, listsOf(closed, asides));
	return { view, ctx, before };
}

test('the attacks that found nothing: nine numbered marks under one table have nine signs while links are notes, the same in both places, and the page comes back', () => {
	const { view, ctx, before } = printed((doc) => [
		h(doc, 'table', {}, h(doc, 'tbody', {}, ...Array.from({ length: 9 }, (_, at) => h(doc, 'tr', {}, h(doc, 'td', {}, `Boat ${at + 1}`, mark(doc, `Built in ${1900 + at}.`, String(at + 1))))))),
	], { links: 'notes' });
	const [foot] = footsOf(view);
	assert.equal(footsOf(view).length, 1);
	const signs = Array.from(foot.children, (note) => note.firstElementChild.textContent);
	assert.deepEqual(signs, ['*', '†', '‡', '§', '**', '††', '‡‡', '§§', '***']);
	assert.deepEqual(Array.from(view.text.querySelectorAll('td [data-pe-aside]'), (one) => one.textContent), signs);
	assert.deepEqual(Array.from(foot.children, (note) => note.textContent.replace(/^\S+ /, '')), Array.from({ length: 9 }, (_, at) => `Built in ${1900 + at}.`));
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the few lines between a mark and its note at the foot of a quotation stay on the note\'s sheet', () => {
	// (it stood as a fault: the note is held to the line over it, and the lines between are not held to one another: on /blog/2026/01/19/2026/excerpts-from-polya the mark is in the last line of sheet 11 and the note on sheet 12 at the compact density, and on 16 and 17 at the large size with links as notes)
	const at = {};
	const { view } = printed((doc) => [
		h(doc, 'blockquote', {}, (at.marked = p(doc, 'They ask the keeper', mark(doc, 'By letter.', '1'), ', and he answers.')), p(doc, 'Not one of them was late.')),
		p(doc, 'So much for that.'),
	]);
	const [foot] = footsOf(view);
	assertSame(foot.parentElement, at.marked.parentElement);
	const sheet = ['_components', '_type'].map((name) => readFileSync(new URL(`../../../css/print/${name}.scss`, import.meta.url), 'utf8')).join('\n');
	const isHeld = (el) => Array.from(el.attributes).some(({ name }) => new RegExp(`\\[${name}\\] \\{[^}]*break-after: avoid`).test(sheet));
	for (let one = at.marked; one.nextElementSibling !== foot; one = one.nextElementSibling) assert.ok(isHeld(one), one.textContent);
});

test('a note never comes between a dropdown and its panel: the rules that keep a closed panel off paper say "right after the trigger"', () => {
	// (it stood as a fault: words without a paragraph have their note before the first block after the mark, and beside a DropDownIC that is its panel: the closed text is printed open under "collapsed on this print", and the note is not displayed)
	const at = {};
	const { view } = printed((doc) => [
		(at.sentence = h(doc, 'div', { class: 'ddic-paragraph' }, 'The ferry', mark(doc, 'It is new.'), ' takes ', ...dropDown(doc, 'a short way'), ' to the island.')),
		(at.title = h(doc, 'div', { class: 'block_x1' }, ...dropDown(doc, 'Proof', mark(doc, 'By the keeper.', '1')))),
		h(doc, 'ul', {}, (at.item = h(doc, 'li', {}, 'A cart', mark(doc, 'With two wheels.'), ' pays ', ...dropDown(doc, 'ten coins'), ' a day.'))),
	]);
	assert.equal(footsOf(view).length, 3);
	for (const [name, box] of Object.entries(at)) {
		const after = box.querySelector('[role="button"]').nextElementSibling;
		assert.equal(after && after.getAttribute('class'), 'panel_x1', name);
	}
});

test('a note of a heading stands before the next heading, and a note of a line that ends in a colon before a rule', () => {
	// (it stood as a fault: footOf() goes to the element after such a paragraph whatever it is: a smaller heading, or a rule, comes between the mark and its note)
	const at = {};
	printed((doc) => [
		h(doc, 'h2', { id: 'pier' }, 'The pier', mark(doc, 'The north one.')),
		(at.heading = h(doc, 'h3', { id: 'steps' }, 'Its steps')),
		p(doc, 'There are nine of them.'),
		p(doc, 'So much for the boats', mark(doc, 'All small.'), ':'),
		(at.rule = h(doc, 'hr')),
		p(doc, 'Another matter.'),
	]);
	for (const [name, block] of Object.entries(at)) assert.equal(block.previousElementSibling.getAttribute('class'), 'pe-asides', name);
});

test('a mark in the title of a note box has its note in the box and not in the title', () => {
	// (it stood as a fault: the title is a box of words without a paragraph, so the note is put into it, and prints in its small bold capitals)
	const at = {};
	const { view } = printed((doc) => [
		h(doc, 'div', { class: 'theme-admonition theme-admonition-note alert' }, (at.title = h(doc, 'div', { class: 'admonitionHeading_x1' }, 'The lamp', mark(doc, 'Of the pier.'))), h(doc, 'div', { class: 'admonitionContent_x1' }, p(doc, 'It is lit at night.'))),
	]);
	assert.equal(footsOf(view).length, 1);
	assert.equal(at.title.querySelectorAll('.pe-asides').length, 0);
});

test('an item of two lines is kept whole, with a longer note in it as without one', () => {
	// (it stood as a fault: the note stands in the item, which with a note of two lines and more is higher than what measure/keeps.js keeps whole: the browser tears its two lines 1 + 1, for the note may not part from the line over it (torn at 5 of 14 places on a sheet; at none with a note of one line, and at none without))
	const at = {};
	const LINE = 20;
	const { view, ctx } = printed((doc) => [h(doc, 'ul', {},
		(at.plain = h(doc, 'li', {}, 'A boat for the passengers and all that they carry, once in an hour.')),
		(at.noted = h(doc, 'li', {}, 'A cart', mark(doc, 'With two wheels.'), ' for the passengers and all that they carry, once in an hour.')))]);
	// (Laid out by hand, as high as a browser made them: two lines each, and a note of three lines under the second.)
	const lay = (el, top, height) => {
		el.offsetHeight = height;
		el.getBoundingClientRect = () => ({ top, left: 0, width: 600, height, right: 600, bottom: top + height });
		el.getClientRects = () => [el.getBoundingClientRect()];
	};
	lay(at.plain, 0, 2 * LINE);
	lay(at.noted, 2 * LINE, 102);
	lay(at.noted.querySelector('.pe-asides'), 2 * LINE + 47, 55);
	lay(at.noted.parentElement, 0, 2 * LINE + 102);
	// (the mark of the note stands in the item's first line: measure/keeps.js asks every node of the item's words for its boxes)
	for (const el of at.noted.querySelectorAll('*')) if (typeof el.getClientRects !== 'function') lay(el, 2 * LINE, LINE);
	view.win.getComputedStyle = (el) => ({ display: el.localName === 'li' ? 'list-item' : 'block', lineHeight: `${LINE}px`, backgroundColor: 'rgba(0, 0, 0, 0)', getPropertyValue: () => '' });
	view.doc.createRange = () => ({ selectNodeContents() {}, getClientRects: () => [{ left: 0, right: 600, width: 600, top: 0, bottom: LINE, height: LINE }] });
	writeSolid(ctx, readSolid(ctx, 600, 1.3));
	const rules = readFileSync(new URL('../../../css/print/_components.scss', import.meta.url), 'utf8');
	const isWhole = (item) => item.hasAttribute(MARKS.solid) || Array.from(item.attributes).some(({ name }) => new RegExp(`\\[${name}\\] \\{[^}]*break-inside: avoid`).test(rules));
	assert.ok(isWhole(at.plain), 'without a note');
	assert.ok(isWhole(at.noted), 'with one');
});

test('a line that leads into a block of more than a sheet has its note where it is, not sheets away under that block', () => {
	// (it stood as a fault: words that end in a colon have their note under the block after them, however long that is: after a list of 28 entries it is on the sheet after its mark, after a table of 90 rows three sheets on)
	const at = {};
	printed((doc) => [
		(at.lead = p(doc, 'These boats', mark(doc, 'All small.'), ' go:')),
		(at.list = h(doc, 'ol', {}, ...Array.from({ length: 60 }, (_, n) => h(doc, 'li', {}, `The boat of number ${n + 1} goes out in the morning and comes in at night, in all weathers.`)))),
		p(doc, 'And that is all.'),
	]);
	assert.notEqual(at.list.nextElementSibling.getAttribute('class'), 'pe-asides');
});

test('the note of a table that is turned on its side goes along with the table', () => {
	// (it stood as a fault: measure/landscape.js takes along what stands over a piece, and of what follows it a diagram's twin alone: the mark is on the landscape sheet and the note opens the portrait sheet after it)
	const view = fakeView();
	const [table] = view.tables;
	table.querySelector('td').appendChild(mark(view.doc, 'In winter.'));
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]'] });
	const before = pageText(view.doc);
	runApply(ctx, listsOf(asides));
	const note = table.nextElementSibling;
	assert.equal(note.getAttribute('class'), 'pe-asides');
	assert.deepEqual(turnWide(ctx, () => {}).turned, ['#first/table[1]']);
	const unit = view.text.querySelector('.pe-land');
	assert.ok(unit.contains(table));
	const isAlong = unit.contains(note);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	assert.ok(isAlong, 'the note is on the table\'s sheet');
});

test('an aside is printed whole or the report says that it is not', () => {
	// (it stood as a fault: drawn() takes of a component what it was given to hold: one that draws its words from another prop (a citation by its number, a picture of the page's own) leaves a gap in the note, and nothing says so)
	const at = {};
	const view = formsView({ build: (doc) => [p(doc, 'It is so', (at.mark = mark(doc, null)), '.')] });
	const Citation = () => null;
	at.mark.__reactFiber$a1 = { type: 'span', return: { type: {}, memoizedProps: { title: ['See ', { type: Citation, props: { id: 'keeper' } }, ', page 7.'] }, return: null } };
	runApply(view.contextFor(), listsOf(asides));
	const [foot] = footsOf(view);
	assertSame(foot.parentElement, view.text);
	assert.equal(foot.textContent, '[*] See , page 7.');
	assert.deepEqual(issuesOf(view.log).map(([code]) => code), ['aside-left']);
});

test('a paragraph whose note ends the sheet with it is no label left behind', () => {
	// (it stood as a fault: the paragraph is marked as held to what follows it, which is its note, and orphanLabels() passes over the note as the engine's own: it warns of the paragraph after it (four of these on a page of 60 marks, one at the regular density and three at the compact one; each note was on its sheet))
	const { doc, text, log } = fakeView();
	for (const child of Array.from(text.childNodes)) text.removeChild(child);
	const parts = [
		p(doc, 'The harbour is open.'),
		h(doc, 'p', { 'data-pe-next': '' }, 'It is so', mark(doc, 'By the keeper.'), ' in winter.'),
		h(doc, 'div', { class: 'pe-asides', 'data-pe-gen': '' }, h(doc, 'div', { class: 'pe-aside', 'data-pe-gen': '' }, '[*] By the keeper.')),
		p(doc, 'Another matter.'),
	];
	for (const part of parts) text.appendChild(part);
	const sheets = [1, 1, 1, 2];
	const blocks = parts.map((el, i) => ({ el, i, tag: el.localName, sheet: sheets[i], x: 0, y: 40 * i, w: 600, h: 40, spans: 1, why: 'flow' }));
	const perSheet = [{ n: 1, used: 860, free: 19, first: 0, last: 2, landscape: false }, { n: 2, used: 40, free: 839, first: 3, last: 3, landscape: false }];
	assert.deepEqual(orphanLabels({ sheets: 2, blocks, perSheet, textArea: { w: 663, h: 879 } }, (el) => log.el(el)), []);
});
