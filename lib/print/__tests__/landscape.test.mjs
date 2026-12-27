/**
 * landscape.test.mjs: landscape sheets (../measure/landscape.js) on a fake page: the text area of a
 * landscape sheet as Chrome printed it, off meaning nothing, a piece the reader turned wrapped with
 * the heading over it and given back by the ledger, what else goes along with it (the text that is held to
 * it, and what prints nothing beside it), the option's choice and the reader's exceptions,
 * the reader's list remembered by page and a lost name dropped, no named pages meaning no landscape,
 * what is offered and what is not, the list after one piece is turned over, the measure's hook (the
 * gap, the rules, the room each unit keeps), the pager drawing a landscape sheet turned and going
 * back to portrait, the list a settle is given (askedOf), what a settle leaves for the preview and the
 * options step, kept and set again (turnedOf, turnedAgain), how wide a turned piece is while the measure's look
 * is made (at), and the stylesheet's sizes read also where measure/lastsheet.js drew them smaller. Run with `npm run test:shared`, or on its own with
 * `node --test shared/lib/print/__tests__/landscape.test.mjs` in a site. (landscapeRoom.test.mjs holds
 * what is told of turned pieces when a whole settle is made again.)
 *
 * HOW TO CHANGE IT
 *   A new kind of piece or a new rule of the option gets a case here. A size that a new kind is reckoned
 *   from is a row in the test of the tokens drawn smaller. What a real browser lays out and prints (the
 *   landscape sheets' size, the count against the PDF) is proved in the lab.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HELD as HELD_WORD } from '../fit/line-words.js';
import { createLedger } from '../ledger.js';
import { createLog } from '../log.js';
import { MARGINS_IN } from '../measure/constants.js';
import { BODY, CARRY_MOST, FREE_MOST, UNIT, askedOf, handOf, landColumns, landscapeArea, landscapeFrame, piecesOf, toggled, turnedAgain, turnedOf, turnWide } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { MADE } from '../page.js';
import { PARTS, createPager, fitPaper, sheetBox } from '../preview/pager.js';
import { assertSame, fakeStorage, fakeWindow, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The compact density's margins (css/print/_tokens.scss). */
const COMPACT = Object.freeze({ top: 0.8, side: 0.8, bottom: 0.75 });

/** A measure that must not be asked for. */
function noMeasure() {
	throw new Error('no measure was wanted');
}

/** A measure that says nothing, as one that failed: what goes along stays along (landscapeCost.test.mjs: where it costs). */
const unread = () => null;

/** The units on a page's text root, in order. */
function unitsIn(text) {
	return Array.from(text.children).filter((el) => el.classList.contains(UNIT));
}

/** A fake page whose first table is fitted to the column at 80 em of its own type, and its ctx for `options`. */
function wideTablePage(options = {}) {
	const view = fakeView();
	view.tables[0].setAttribute('data-pe-fit', '');
	view.tables[0].setAttribute('style', '--pe-table-em: 80; --pe-table-fixed: 4px');
	return { view, ctx: view.contextFor({ paper: 'letter', pin: 'off', ...options }) };
}

test('a landscape sheet\'s text area is the paper turned with the portrait sheet\'s margins, as Chrome printed it', () => {
	assert.deepEqual(landscapeArea({ paper: 'letter', pin: 'off' }, MARGINS_IN), { w: 903, h: 639 });
	assert.deepEqual(landscapeArea({ paper: 'letter', pin: 'on' }, MARGINS_IN), { w: 903, h: 639 });
	assert.deepEqual(landscapeArea({ paper: 'a4', pin: 'off' }, MARGINS_IN), { w: 970, h: 618 });
	assert.deepEqual(landscapeArea({ paper: 'a4', pin: 'on' }, MARGINS_IN), { w: 970, h: 617 });
	assert.deepEqual(landscapeArea({ paper: 'letter', pin: 'off' }, COMPACT), { w: 903, h: 668 });
	assert.deepEqual(landscapeArea({ paper: 'a4', pin: 'off' }, COMPACT), { w: 970, h: 646 });
	assert.deepEqual(landscapeArea({ paper: 'a4', pin: 'on' }, COMPACT), { w: 970, h: 646 });
});

test('off means nothing: with the option off and nothing turned, no mark, no measure, no memory, no log', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter' });
	const before = pageText(view.doc);
	const size = ctx.ledger.size;
	assert.deepEqual(turnWide(ctx, noMeasure), { turned: [] });
	assert.equal(pageText(view.doc), before);
	assert.equal(ctx.ledger.size, size, 'nothing went through the ledger');
	assert.equal(view.win.sessionStorage.getItem('pe-turned'), null);
	assert.deepEqual({ ...ctx.facts.landscape }, { namedPages: true, pieces: 3, wide: 0, turned: [] });
	assert.equal(view.log.read().steps.filter((step) => step.name === 'landscape').length, 0);
	assert.deepEqual(piecesOf(ctx).map((piece) => [piece.kind, piece.n, piece.name, piece.byOption]), [
		['table', 1, '#first/table[1]', false],
		['code', 1, '#first/div[1]', false],
		['table', 2, '#first/table[2]', false],
	]);
});

test('a piece the reader turned stands in a unit of its own, with the heading over it; the ledger gives the page back', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]'] });
	const before = pageText(view.doc);
	const heading = view.doc.getElementById('first');
	const lead = heading.nextElementSibling;
	const table = view.tables[0];
	assert.deepEqual(turnWide(ctx, unread), { turned: ['#first/table[1]'] });
	const units = unitsIn(view.text);
	assert.equal(units.length, 1);
	const [unit] = units;
	assert.equal(unit.getAttribute('data-pe-land'), 'table');
	assert.equal(unit.getAttribute('data-pe-land-by'), 'reader');
	assert.equal(unit.getAttribute('data-pe-land-i'), '0');
	assert.equal(unit.hasAttribute('data-pe-gen'), true, 'the unit is the engine\'s');
	const body = unit.firstElementChild;
	assert.equal(body.classList.contains(BODY), true);
	assert.equal(body.hasAttribute('data-pe-gen'), true);
	assertSame(Array.from(body.children), [heading, lead, table], 'the heading and the short paragraph under it go along');
	assert.deepEqual([...ctx.facts.landscape.turned], ['#first/table[1]']);
	assert.equal(piecesOf(ctx)[0].turned, true);
	assert.equal(piecesOf(ctx)[0].by, 'reader');
	assert.deepEqual(handOf(ctx), ['#first/table[1]']);
	const step = view.log.read().steps.find((one) => one.name === 'landscape');
	assert.deepEqual(step.data.turned.map((one) => [one.name, one.kind, one.by]), [['#first/table[1]', 'table', 'reader']]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before, 'the page comes back to the letter');
});

test('a run of headings right above a turned piece goes along whole: a section\'s heading is not left behind alone', () => {
	const view = fakeView();
	const heading = view.doc.getElementById('first');
	const upper = h(view.doc, 'h2', {}, 'Upper section');
	heading.parentNode.insertBefore(upper, heading);
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]'] });
	const before = pageText(view.doc);
	const lead = heading.nextElementSibling;
	assert.deepEqual(turnWide(ctx, unread), { turned: ['#first/table[1]'] });
	const [unit] = unitsIn(view.text);
	assertSame(Array.from(unit.firstElementChild.children), [upper, heading, lead, view.tables[0]], 'both headings and the short paragraph go along');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before, 'the page comes back to the letter');
});

test('a settle on top of one that was not rolled back takes the old units apart first: the same pieces, the same names', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[2]'] });
	const before = pageText(view.doc);
	turnWide(ctx, unread);
	assert.deepEqual(turnWide(ctx, unread), { turned: ['#first/table[2]'] });
	const units = unitsIn(view.text);
	assert.equal(units.length, 1);
	assertSame(Array.from(units[0].firstElementChild.children), [view.tables[1]], 'a listing before it is no lead');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a table with nothing over it on its landscape sheet is marked as it is turned, so that no round has to find it: its rule would lie on the sheet\'s edge', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]', '#first/table[2]', '#first/div[1]'] });
	const before = pageText(view.doc);
	turnWide(ctx, () => null);
	const [first, code, second] = unitsIn(view.text).map((unit) => unit.firstElementChild);
	assert.equal(first.firstElementChild.localName, 'h2', 'this one has a heading over it');
	assert.equal(view.tables[0].hasAttribute(MARKS.clear), false);
	assertSame(Array.from(second.children), [view.tables[1]]);
	assert.equal(view.tables[1].hasAttribute(MARKS.clear), true);
	assert.equal(code.firstElementChild.hasAttribute(MARKS.clear), false, 'a listing has no such margin');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

// ---------------------------------------------------------------- what goes along with a piece

/** Blocks of a made-up text, each [tag, words, attributes]: a heading, text of its own, a line held to what follows it (measure/keeps.js), titles that are no headings, a table. */
const head = (level) => [`h${level}`, 'A heading', { id: `h${level}` }];
const FREE = ['p', 'A paragraph that says all it has to say.'];
const HELD = ['p', 'The one that follows says how much:', { [MARKS.next]: '' }];
const LABEL = ['p', 'Output', { [MARKS.lead]: '' }];
const LISTED = ['ol', (doc) => h(doc, 'li', {}, h(doc, 'strong', {}, 'A title'))];
const long = (size, attributes = {}) => ['p', 'x'.repeat(size), attributes];
const TABLE = ['table', (doc) => h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one')))];

/**
 * What prints nothing between two blocks: a name a link goes to, an empty paragraph, a page break (all three as
 * keeps.js marks them), a block that a style leaves out (`gone`: the browser gives it no box); and an author's rule.
 * `asks`: the new sheet a block asks for, { before } or { after } itself.
 */
const ANCHOR = ['a', null, { id: 'place', [MARKS.empty]: '' }];
const SLIP = ['p', null, { [MARKS.empty]: '' }];
const BREAK = ['div', null, { [MARKS.empty]: '', asks: { after: 'page' } }];
const GONE = ['div', 'Not shown.', { gone: 'none' }];
const RULE = ['hr', null];

/**
 * The text of these blocks with some of its tables turned (`turned`: by their number, the first one alone where it is
 * not said): the places of the blocks each unit holds, in order; `clear`, the places of the tables marked as the
 * first thing on their sheet. `header`: false for a page without a title header, whose title is a heading of its text.
 * The ledger gives the page back.
 */
function goesAlong(blocks, turned = [1], { header = true } = {}) {
	const view = fakeView();
	const { doc, text, win } = view;
	text.textContent = '';
	const made = blocks.map(([tag, words, { gone, asks, ...attributes } = {}]) => {
		const el = text.appendChild(h(doc, tag, attributes, typeof words === 'function' ? words(doc) : words));
		el.checkVisibility = () => !gone;
		el.shownAs = gone || 'block';
		el.asks = asks;
		// (the page of fakeDom.mjs knows the first element in another, not the last)
		Object.defineProperty(el, 'lastElementChild', { get: () => el.children.at(-1) || null });
		return el;
	});
	win.getComputedStyle = ({ shownAs = 'inline', asks = {} }) => ({ display: shownAs, breakBefore: asks.before || 'auto', breakAfter: asks.after || 'auto', getPropertyValue: () => '' });
	const before = pageText(doc);
	const settled = (options) => {
		const ctx = view.contextFor({ paper: 'letter', ...options });
		if (!header) ctx.header = null;
		turnWide(ctx, unread);
		return ctx;
	};
	const names = piecesOf(settled({})).map((piece) => piece.name);
	const ctx = settled({ turned: turned.map((n) => names[n - 1]) });
	const units = unitsIn(text).map((unit) => Array.from(unit.firstElementChild.children, (el) => made.indexOf(el)));
	const clear = made.flatMap((el, at) => (el.hasAttribute(MARKS.clear) ? [at] : []));
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page comes back to the letter');
	return { units, clear };
}

test('the text held to a turned piece goes along: a line that announces it, a label over it or over that line, the headings right above', () => {
	const held = (size) => long(size, { [MARKS.next]: '' });
	const cases = [
		[[FREE], 0, 'a paragraph of its own ends the sheet before'],
		[[FREE, HELD], 1, 'a line that announces the piece: where it found the sheet before full, it had a sheet to itself'],
		[[FREE, HELD, HELD], 2, 'and one that announces that line'],
		[[FREE, LABEL], 1, 'a label over the piece'],
		[[FREE, LABEL, HELD], 2, 'a label over that line'],
		[[FREE, LISTED, HELD], 2, 'a title set as a list is a label'],
		[[FREE, LABEL, LISTED], 2, 'one title over another'],
		[[head(2), head(3)], 2, 'headings right above'],
		[[FREE, head(1)], 1, 'a heading of the first level written into the text is one like the others'],
		[[FREE, head(1), HELD], 2],
		[[FREE, LABEL, head(3), HELD], 3, 'a label over a heading that goes: no title ends a sheet'],
		[[FREE, LISTED, LABEL, head(2), head(3), FREE], 5],
		[[head(2), head(3), FREE], 3, 'with one short paragraph under them'],
		[[head(2), head(3), HELD], 3, 'whether it is held to the piece or not'],
		[[head(2), LABEL, HELD], 3, 'and with a label'],
		[[head(3), FREE, HELD], 1, 'a heading with text of its own under it stays with that'],
		[[head(3), FREE, FREE], 0, 'and so do two paragraphs under a heading'],
		[[head(3), FREE, head(4), HELD], 2, 'and what stands over such a paragraph'],
		[[LABEL, FREE], 0, 'and a label with text of its own'],
		[[head(3), long(FREE_MOST)], 2, 'a paragraph that is not held to the piece goes with its heading when it is short'],
		[[head(3), long(FREE_MOST + 1)], 0, 'a longer one stays, and its heading with it'],
		[[head(3), held(CARRY_MOST)], 2, 'as much text as may go'],
		[[head(3), held(CARRY_MOST + 1)], 0, 'more than that stays, with its heading'],
		[[FREE, held(300), held(300)], 1, 'of two lines that are too much together, the nearer one'],
		[[LABEL, held(CARRY_MOST)], 0, 'a line is not taken from under a title that cannot go'],
		[[head(3), LABEL, held(CARRY_MOST)], 0],
		[[head(3), ['p', (doc) => [h(doc, 'img', {}), 'Words beside it.'], { [MARKS.next]: '' }]], 0, 'nor is a paragraph with a picture in it'],
		[[FREE, ['p', (doc) => ['Where ', h(doc, 'span', { class: 'katex' }, h(doc, 'svg', {})), ' is a root:'], { [MARKS.next]: '' }]], 1, 'the drawn sign of a formula is no picture'],
		[[FREE, ['p', (doc) => ['Where ', h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, 'x'.repeat(CARRY_MOST)), h(doc, 'span', { class: 'katex-html' }, 'x = 1')), ' holds:'], { [MARKS.next]: '' }]], 1, 'and what of it no eye sees is not counted'],
	];
	for (const [above, along, why] of cases) {
		const at = above.length;
		assert.deepEqual(goesAlong([...above, TABLE, FREE]).units, [Array.from({ length: along + 1 }, (_, k) => at - along + k)], why);
	}
});

test('a line goes along only where nothing in it draws but text: no player, no canvas, no button, nothing the edition puts in the place of one', () => {
	const holding = (inside) => ['p', (doc) => ['It is played here: ', inside(doc)], { [MARKS.next]: '' }];
	const goes = (inside) => goesAlong([FREE, head(3), holding(inside), TABLE, FREE]).units[0].length > 1;
	for (const tag of ['img', 'svg', 'canvas', 'video', 'audio', 'iframe', 'object', 'embed', 'table', 'input', 'button', 'select', 'textarea', 'meter', 'progress']) {
		assert.equal(goes((doc) => h(doc, 'span', {}, h(doc, tag, {}))), false, tag);
	}
	const inFormula = (doc) => h(doc, 'span', { class: 'katex' }, h(doc, 'svg', {}));
	assert.equal(goes(inFormula), true, 'the drawn sign of a formula');
	assert.equal(goes((doc) => h(doc, 'iframe', { 'data-pe-hide': '' })), true, 'what is not printed');
	assert.equal(goes((doc) => h(doc, 'span', { class: 'pe-card', [MADE]: '' }, h(doc, 'b', {}, 'A film'), 'example.org')), false, 'the card that prints for it');
	// (fit/maths.js holds a bracket to the formula after it with a span of its own: twelve held lines of one site have one)
	assert.equal(goes((doc) => h(doc, 'span', { class: 'pe-nobr', [MADE]: '' }, '(')), true, 'the span that keeps a bracket with its formula');
	// (and the other small pieces the edition puts into running text: a label "FX-diagrams-07" has the first of these, and with
	// it stood alone on a sheet before its landscape one)
	assert.equal(goes((doc) => h(doc, 'span', { [HELD_WORD]: '', [MADE]: '' }, 'FX-diagrams-07')), true, 'the span that keeps a word with a hyphen on one line');
	assert.equal(goes((doc) => h(doc, 'code', {}, 'a_long_name', h(doc, 'wbr', { [MADE]: '' }), '_goes_on')), true, 'a place where a long piece of code may end its line');
	assert.equal(goes((doc) => h(doc, 'i', { class: 'pe-url', [MADE]: '' }, 'example.org/page')), true, 'the address printed after a link');
});

test('nor where what draws in it is hidden by a style: the picture for the other colour mode, beside words, is no picture', () => {
	const pair = ['p', (doc) => {
		const other = h(doc, 'img', { src: '/dark.png' });
		other.checkVisibility = () => false;
		other.shownAs = 'none';
		return ['What the plan says:', other];
	}, { [MARKS.next]: '' }];
	assert.deepEqual(goesAlong([FREE, pair, TABLE, FREE]).units, [[1, 2]]);
});

test('what opens the text stays under the page\'s title, which would have the first sheet to itself; its headings and labels go with the piece', () => {
	const TITLE = ['header', (doc) => h(doc, 'h1', {}, 'The page')];
	const OURS = ['div', 'What the engine puts under it.', { [MADE]: '' }];
	for (const over of [[], [TITLE], [TITLE, OURS]]) {
		const n = over.length;
		assert.deepEqual(goesAlong([...over, HELD, TABLE, FREE]).units, [[n + 1]]);
		assert.deepEqual(goesAlong([...over, HELD, LABEL, TABLE, FREE]).units, [[n + 1, n + 2]]);
		assert.deepEqual(goesAlong([...over, LABEL, HELD, TABLE, FREE]).units, [[n, n + 1, n + 2]]);
		assert.deepEqual(goesAlong([...over, head(2), HELD, TABLE, FREE]).units, [[n, n + 1, n + 2]]);
	}
	assert.deepEqual(goesAlong([TITLE, SLIP, HELD, TABLE]).units, [[3]]);
	assert.deepEqual(goesAlong([TITLE, FREE, OURS, HELD, TABLE]).units, [[3, 4]], 'under what the engine puts further down it goes along');
});

test('the page\'s own title, where it stands in the text as its first heading of the first level, stays at the head of the first sheet', () => {
	const bare = (...blocks) => goesAlong(blocks, [1], { header: false }).units;
	assert.deepEqual(bare(head(1), TABLE, FREE), [[1]]);
	assert.deepEqual(bare(head(1), HELD, TABLE, FREE), [[2]], 'and what opens the text stays under it');
	assert.deepEqual(bare(head(1), head(2), HELD, TABLE, FREE), [[1, 2, 3]]);
	assert.deepEqual(bare(head(1), FREE, head(1), HELD, TABLE, FREE), [[2, 3, 4]], 'the second one is a heading of the text');
	assert.deepEqual(goesAlong([head(1), HELD, TABLE, FREE]).units, [[0, 1, 2]], 'under a title header the first one is too');
});

test('few words between two landscape sheets go along with the second, held to it or not: they had a sheet to themselves', () => {
	const between = (...blocks) => goesAlong([FREE, TABLE, ...blocks, TABLE, FREE], [1, 2]).units;
	assert.deepEqual(between(FREE), [[1], [2, 3]]);
	assert.deepEqual(between(FREE, head(3), FREE, HELD), [[1], [2, 3, 4, 5, 6]]);
	assert.deepEqual(between(LABEL, FREE, RULE, SLIP, FREE), [[1], [2, 3, 4, 5, 6, 7]]);
	assert.deepEqual(between(long(FREE_MOST), long(CARRY_MOST, { [MARKS.next]: '' })), [[1], [2, 3, 4]], 'as much as may go');
	assert.deepEqual(between(long(FREE_MOST + 1), long(CARRY_MOST, { [MARKS.next]: '' })), [[1], [3, 4]], 'of more, what is held to the piece: what stays is no single line');
	assert.deepEqual(between(long(CARRY_MOST + FREE_MOST + 1)), [[1], [3]], 'so much text is a sheet\'s own');
	assert.deepEqual(between(FREE, ['ul', 'A list.'], HELD), [[1], [4, 5]], 'and so is what is no paragraph and no title');
	assert.deepEqual(goesAlong([FREE, TABLE, FREE, TABLE, FREE], [2]).units, [[3]], 'under a table that stays upright a paragraph stays too');
	assert.deepEqual(goesAlong([FREE, TABLE, FREE], [1]).units, [[1]], 'under the last landscape sheet it opens the next one');
});

test('what prints nothing beside a turned piece parts it from nothing, and goes along: left between two units it had a blank sheet', () => {
	for (const [name, what] of Object.entries({ ANCHOR, SLIP, BREAK, GONE, RULE })) {
		const ends = name === 'ANCHOR' || name === 'RULE';
		assert.deepEqual(goesAlong([FREE, head(3), what, TABLE, FREE]).units, [[1, 2, 3]], `${name}: the heading is found past it`);
		if (what !== BREAK) assert.deepEqual(goesAlong([FREE, head(3), what, HELD, what, TABLE, FREE]).units, [[1, 2, 3, 4, 5]], `${name}: and past two of them`);
		assert.deepEqual(goesAlong([FREE, what, head(3), TABLE, FREE]).units, [[1, 2, 3]], `${name}: over all that goes`);
		assert.deepEqual(goesAlong([FREE, TABLE, what, FREE]).units, [ends ? [1] : [1, 2]], `${name}: under the piece (a name a link goes to, and a rule, belong to the text after them)`);
		assert.deepEqual(goesAlong([FREE, TABLE, what, TABLE, FREE], [1, 2]).units, ends ? [[1], [2, 3]] : [[1, 2], [3]], `${name}: between two that are turned, with one of them`);
		assert.deepEqual(goesAlong([FREE, TABLE, what, TABLE, FREE], [2]).units, [[2, 3]], `${name}: a table that stays upright is no block to go along`);
	}
	assert.deepEqual(goesAlong([FREE, TABLE, SLIP, head(3), TABLE], [1, 2]).units, [[1, 2], [3, 4]], 'the heading goes with the piece under it');
	assert.deepEqual(goesAlong([TABLE, ['span', (doc) => h(doc, 'i', {}), { [MARKS.empty]: '' }], TABLE], [1, 2]).units, [[0], [1, 2]], 'a place with something in it is the text\'s after it');
	assert.deepEqual(goesAlong([TABLE, ['div', 'Words in a wrapper without a box.', { gone: 'contents' }], TABLE], [1, 2]).units, [[0], [2]], 'a wrapper that has no box of its own prints what it holds');
});

test('nothing goes along across a break the page asks for: what asks for a sheet before itself may go, nothing over it; what asks for one after itself stays', () => {
	/** A heading that opens a sheet, as every main heading does with each section on a new sheet (_headings.scss). */
	const opens = (level, before = 'page') => [`h${level}`, 'A heading', { id: `h${level}`, asks: { before } }];
	const ends = (block) => [block[0], block[1], { ...block[2], asks: { after: 'page' } }];
	const cases = [
		[[FREE, HELD, opens(2), TABLE], [[2, 3]], 'a line of the section before stays with it, held or not'],
		[[FREE, head(2), opens(2), TABLE], [[2, 3]], 'and so does a heading'],
		[[FREE, opens(2), HELD, TABLE], [[1, 2, 3]], 'what the heading that opens the sheet stands over goes with it'],
		[[FREE, opens(2), head(3), FREE, TABLE], [[1, 2, 3, 4]]],
		[[FREE, head(3), ends(HELD), TABLE], [[3]], 'a line that ends its sheet stays, and its heading with it'],
		[[FREE, head(3), ends(LABEL), HELD, TABLE], [[3, 4]], 'a line under such a title goes: no title stands over it on its sheet'],
		[[FREE, head(3), ['table', TABLE[1], { asks: { before: 'page' } }]], [[2]], 'a piece that opens a sheet by itself'],
		// (an author's page break, an empty block, among the words; the one right over the piece is the landscape sheet's own)
		[[FREE, head(3), BREAK, HELD, TABLE, FREE], [[2, 3, 4]]],
		[[FREE, head(3), BREAK, HELD, BREAK, TABLE, FREE], [[2, 3, 4, 5]]],
		[[FREE, head(3), ['div', null, { [MARKS.empty]: '', asks: { before: 'page' } }], HELD, TABLE, FREE], [[2, 3, 4]]],
		[[FREE, head(3), ['div', (doc) => Object.assign(h(doc, 'p', {}), { shownAs: 'block', asks: { after: 'page' } }), { [MARKS.empty]: '' }], HELD, TABLE], [[2, 3, 4]], 'a break asked for inside the empty block'],
		[[FREE, head(3), ['div', null, { gone: 'none', [MARKS.empty]: '', asks: { after: 'page' } }], HELD, TABLE], [[1, 2, 3, 4]], 'a break that is not printed asks nothing'],
		// (a rule that ends its sheet is no empty block: its break would stand in the unit)
		[[FREE, head(3), ['hr', null, { asks: { after: 'page' } }], TABLE], [[2, 3]]],
	];
	for (const [blocks, units, why] of cases) assert.deepEqual(goesAlong(blocks).units, units, why);
	for (const value of ['always', 'left', 'right', 'recto', 'verso']) assert.deepEqual(goesAlong([FREE, HELD, opens(2, value), TABLE]).units, [[2, 3]], value);
	for (const value of ['auto', 'avoid', 'avoid-page', 'column']) assert.deepEqual(goesAlong([FREE, HELD, opens(2, value), TABLE]).units, [[2, 3]], `${value}: a line over a heading is not held to the piece under it`);
	assert.deepEqual(goesAlong([FREE, LABEL, opens(3), HELD, TABLE]).units, [[2, 3, 4]], 'nor a label over a heading that opens a sheet');
});

test('nor between two landscape sheets: words over a break have a sheet to themselves either way, and stay upright', () => {
	const opens = ['h2', 'The next section', { id: 'next', asks: { before: 'page' } }];
	const between = (...blocks) => goesAlong([FREE, TABLE, ...blocks, TABLE, FREE], [1, 2]).units;
	assert.deepEqual(between(FREE, opens), [[1], [3, 4]]);
	assert.deepEqual(between(HELD, FREE, opens, HELD), [[1], [4, 5, 6]]);
	assert.deepEqual(between(FREE, BREAK, HELD), [[1], [3, 4, 5]], 'an author\'s page break');
	assert.deepEqual(between(FREE, BREAK), [[1], [2, 3, 4]], 'the one right over the piece asks for nothing in the unit: the words stand over the piece, one sheet less');
	assert.deepEqual(between(opens, FREE, FREE), [[1], [2, 3, 4, 5]], 'all that stands under the break goes, as nothing stands over it');
	assert.deepEqual(between(BREAK, FREE, FREE), [[1, 2], [3, 4, 5]]);
});

test('a section the edition leaves out stays where it is beside a turned piece, and goes along only where it stands among blocks that do', () => {
	const skipped = (tag) => [tag, 'Left out.', { gone: 'none', 'data-pe-skip': '' }];
	assert.deepEqual(goesAlong([FREE, skipped('h3'), skipped('p'), TABLE, skipped('h3'), skipped('p'), FREE]).units, [[3]]);
	assert.deepEqual(goesAlong([TABLE, skipped('h3'), TABLE], [1, 2]).units, [[0], [2]]);
	assert.deepEqual(goesAlong([FREE, head(2), skipped('h3'), skipped('p'), head(3), TABLE]).units, [[1, 2, 3, 4, 5]], 'between two headings that go');
	assert.deepEqual(goesAlong([FREE, SLIP, skipped('p'), TABLE]).units, [[1, 2, 3]]);
});

test('a table is marked as the first thing on its sheet where nothing that prints goes over it', () => {
	assert.deepEqual(goesAlong([FREE, TABLE]).clear, [1]);
	assert.deepEqual(goesAlong([FREE, RULE, ANCHOR, TABLE]).clear, [3], 'a rule at a sheet\'s edge has no ink, a name none at all');
	assert.deepEqual(goesAlong([FREE, HELD, TABLE]).clear, []);
	assert.deepEqual(goesAlong([FREE, head(3), SLIP, TABLE]).clear, []);
});

test('in a unit an author\'s page break asks for no sheet of its own, nor does a block found to print nothing, and a rule over what prints there is not drawn: the stylesheet says so', () => {
	const css = readFileSync(new URL('../../../css/print/_landscape.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const ruleFor = (selector) => (css.split('}').find((rule) => rule.split('{')[0].split(',').some((one) => one.trim() === selector)) || '').split('{')[1] || '';
	const unit = `html[data-pe] .${BODY}`;
	for (const mark of [MARKS.empty, 'data-pe-land-none']) assert.match(ruleFor(`${unit} > [${mark}]:not(#pe-a)`), /break-before: avoid !important; break-after: avoid !important;/, 'whatever asks for the break, a style on the block too');
	for (const rule of ['hr:first-child', `[${MARKS.empty}] + hr`, '[data-pe-land-none] + hr']) assert.match(ruleFor(`${unit} > ${rule}`), /display: none !important;/, rule);
});

// ---------------------------------------------------------------- the option and the reader

test('the option takes a piece too wide that gains on landscape, never one that fits; a name marked ! stays portrait', () => {
	const on = wideTablePage({ wide: 'landscape' });
	assert.deepEqual(turnWide(on.ctx, unread), { turned: ['#first/table[1]'] });
	const [first, code, second] = piecesOf(on.ctx);
	assert.equal(first.byOption, true);
	assert.equal(first.by, 'option');
	assert.ok(first.scale.portrait < 0.9 && first.scale.land >= first.scale.portrait * 1.15, JSON.stringify(first.scale));
	assert.equal(code.byOption, false, 'a listing at its own size gains nothing');
	assert.equal(second.byOption, false, 'a table that fits gains nothing');
	assert.equal(unitsIn(on.view.text)[0].getAttribute('data-pe-land-by'), 'option');
	assert.deepEqual({ ...on.ctx.facts.landscape, turned: [...on.ctx.facts.landscape.turned] }, { namedPages: true, pieces: 3, wide: 1, turned: ['#first/table[1]'] });

	const kept = wideTablePage({ wide: 'landscape', turned: ['!#first/table[1]'] });
	assert.deepEqual(turnWide(kept.ctx, noMeasure), { turned: [] });
	assert.equal(unitsIn(kept.view.text).length, 0);

	const byHand = wideTablePage({ wide: 'fit', turned: ['#first/table[2]'] });
	assert.deepEqual(turnWide(byHand.ctx, unread), { turned: ['#first/table[2]'] }, 'a piece that would not gain may still be turned by hand');

	const off = wideTablePage({ wide: 'fit' });
	assert.deepEqual(turnWide(off.ctx, noMeasure), { turned: [] }, 'the option off takes nothing');
	assert.equal(off.ctx.facts.landscape.wide, 1, 'and still counts what it would take (the row asks)');
});

test('the reader\'s list is remembered for the page and found again by name; a lost name is dropped without an error', () => {
	const view = fakeView();
	const first = view.contextFor({ paper: 'letter', turned: ['#first/table[2]', '#gone/table[9]'] });
	assert.deepEqual(turnWide(first, unread), { turned: ['#first/table[2]'] });
	assert.deepEqual(JSON.parse(view.win.sessionStorage.getItem('pe-turned')), { '/docs/sample': ['#first/table[2]'] });
	assert.ok('landscape' in view.log.read().notes, 'the drop is noted in the log');
	first.ledger.restore();

	const again = view.contextFor({ paper: 'letter' });
	assert.equal(again.options.turned, null, 'the session\'s options never hold the list');
	assert.deepEqual(turnWide(again, unread), { turned: ['#first/table[2]'] }, 'found again from the memory');
	again.ledger.restore();

	view.win.sessionStorage.setItem('pe-turned', JSON.stringify({ '/docs/sample': ['#first/table[7]'] }));
	const stale = view.contextFor({ paper: 'letter' });
	assert.deepEqual(turnWide(stale, noMeasure), { turned: [] });
	assert.deepEqual(JSON.parse(view.win.sessionStorage.getItem('pe-turned')), {}, 'and forgotten');
	stale.ledger.restore();

	const none = view.contextFor({ paper: 'letter', turned: [] });
	view.win.sessionStorage.setItem('pe-turned', JSON.stringify({ '/docs/sample': ['#first/table[2]'] }));
	assert.deepEqual(turnWide(none, noMeasure), { turned: [] }, 'an empty list of the reader\'s own wins');
	assert.deepEqual(JSON.parse(view.win.sessionStorage.getItem('pe-turned')), {});
	none.ledger.restore();

	view.win.sessionStorage = fakeStorage({ broken: true });
	const refused = view.contextFor({ paper: 'letter', turned: ['#first/table[1]'] });
	assert.deepEqual(turnWide(refused, unread), { turned: ['#first/table[1]'] }, 'a browser that keeps nothing still turns');
	refused.ledger.restore();
});

test('where the browser has no named pages, no piece is offered or turned and the page is left alone', () => {
	const view = fakeView();
	const given = view.contextFor({ paper: 'letter', wide: 'landscape', turned: ['#first/table[1]'] });
	const ctx = { ...given, caps: { ...given.caps, namedPages: false } };
	const before = pageText(view.doc);
	assert.deepEqual(turnWide(ctx, noMeasure), { turned: [] });
	assert.equal(pageText(view.doc), before);
	assert.deepEqual(piecesOf(ctx), []);
	assert.deepEqual({ ...ctx.facts.landscape }, { namedPages: false, pieces: 0, wide: 0, turned: [] });
	assert.equal(landscapeFrame(ctx, { w: 663, h: 879 }, 663, 96), null);
});

test('only a piece that stands by itself is offered: not one inside a box, a dropdown or another piece', () => {
	const view = fakeView();
	const { doc } = view;
	const inner = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'folded'))));
	view.text.querySelector('details > div').appendChild(inner);
	view.tables[1].querySelector('td').appendChild(h(doc, 'img', { src: '/a.png', width: '2000', height: '400' }));
	const boxed = h(doc, 'div', { class: 'theme-admonition' }, h(doc, 'p', {}, 'Note'), h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'boxed')))));
	view.text.appendChild(boxed);
	const figure = h(doc, 'p', {}, h(doc, 'img', { src: '/b.png', width: '1600', height: '500' }));
	view.text.appendChild(figure);
	const ctx = view.contextFor({ paper: 'letter' });
	turnWide(ctx, noMeasure);
	const pieces = piecesOf(ctx);
	assert.deepEqual(pieces.map((piece) => piece.kind), ['table', 'code', 'table', 'picture']);
	assertSame(pieces[3].top, figure, 'a picture alone in its paragraph is offered with the paragraph');
	assert.equal(pieces[3].byOption, true, 'a picture held to a third of its width gains on landscape');
	assert.equal(pieces.some((piece) => piece.el === inner), false);
});

test('a picture is reckoned at the width its author gave it: one given less than the column is not taken', () => {
	const view = fakeView();
	const { doc } = view;
	const made = (width) => {
		const img = h(doc, 'img', { src: '/c.png', width });
		Object.defineProperty(img, 'naturalWidth', { value: 800 });
		Object.defineProperty(img, 'naturalHeight', { value: 276 });
		view.text.appendChild(h(doc, 'p', {}, img));
		return img;
	};
	const given = made('550px');
	const wide = made('800px');
	const share = made('70%');
	const ctx = view.contextFor({ paper: 'letter' });
	turnWide(ctx, noMeasure);
	const of = (img) => piecesOf(ctx).find((piece) => piece.el === img);
	assert.equal(of(given).byOption, false, 'made at 800 px, given 550: it prints 550 wide on the portrait column too');
	assert.equal(of(given).scale.portrait, 1);
	assert.equal(of(wide).byOption, true, 'given 800 px: held to the portrait column, it gains on landscape');
	assert.equal(of(share).byOption, false, 'a share of the column grows with the column');
});

test('toggled: the reader\'s list after turning one piece over', () => {
	assert.deepEqual(toggled(null, { name: 'a', turned: false, byOption: false }, 'fit'), ['a']);
	assert.deepEqual(toggled(['b', 'a'], { name: 'a', turned: true, byOption: false }, 'fit'), ['b']);
	assert.deepEqual(toggled([], { name: 'a', turned: true, byOption: true }, 'landscape'), ['!a'], 'kept portrait against the option');
	assert.deepEqual(toggled(['!a'], { name: 'a', turned: false, byOption: true }, 'landscape'), [], 'the option takes it again');
	assert.deepEqual(toggled(['!a'], { name: 'a', turned: false, byOption: true }, 'fit'), ['a'], 'with the option off it is turned by hand');
	assert.deepEqual(toggled(['a', 7, '', 'a', 'c'], { name: 'c', turned: true, byOption: false }, 'fit'), ['a'], 'junk is dropped');
});

test('the measure\'s hook: the gap that makes the columns\' step the landscape column\'s, the rules, the room each unit keeps', () => {
	const view = fakeView();
	const plain = view.contextFor({ paper: 'letter' });
	assert.equal(landscapeFrame(plain, { w: 663, h: 879 }, 663, 96), null, 'no unit, no hook: the measure is what it was');
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]', '#first/table[2]'] });
	turnWide(ctx, unread);
	const frame = landscapeFrame(ctx, { w: 663, h: 879 }, 663, 96);
	assert.deepEqual(frame.area, { w: 903, h: 639 });
	assert.equal(frame.gapFor(663), 903 + 96 - 663);
	assert.ok(Math.abs(frame.gapFor(663 * 1.25) - (903 * 1.25 + 96 - 663 * 1.25)) < 1e-9, 'a shrunk sheet scales both columns');
	const rules = frame.rules(663);
	assert.match(rules, /body \{ column-gap: 336px !important; \}/);
	assert.match(rules, /\.pe-land-body \{ box-sizing: content-box !important; width: 903px !important; height: 639px !important;/);
	assert.match(rules, /column-width: 903px !important; column-gap: 96px !important; column-fill: auto !important;/);
	const [one, two] = unitsIn(view.text);
	Object.defineProperty(one.firstElementChild, 'scrollWidth', { value: 903 });
	Object.defineProperty(two.firstElementChild, 'scrollWidth', { value: 2 * (903 + 96) + 903 });
	const style = { textContent: '' };
	frame.reserve(style, 879);
	assert.equal(style.textContent, ` html[data-pe] .pe-land[data-pe-land-i="1"]::after { content: '' !important; display: block !important; height: ${2 * 879}px !important; }`, 'a unit of three landscape sheets keeps three columns');
	ctx.ledger.restore();
});

test('the measure\'s hook, at(): each turned piece as wide as its own sheet, shrunk with the page; what overflow() left it at on a page that is not shrunk, and what rules() gives its columns on any', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]'] });
	turnWide(ctx, unread);
	const [unit] = unitsIn(view.text);
	let wide = 903;
	Object.defineProperty(unit.firstElementChild, 'scrollWidth', { get: () => wide });
	const frame = landscapeFrame(ctx, { w: 663, h: 879 }, 663, 96);
	const page = pageText(view.doc);
	assert.equal(frame.at(663), ' .pe-land-body { width: 903px !important; }');
	// (the probe hides the pieces while the page's own width is read; overflow() shows them again, at that same width)
	const probe = { textContent: `body { width: 663px; }${frame.hide}` };
	frame.overflow(probe);
	assert.equal(probe.textContent, `body { width: 663px; }${frame.at(663)}`);
	// (a page laid out half as wide again, 994.5 px: 903 and its half are 1354.5, and neither 994.5 nor 903)
	assert.equal(frame.at(663 * 1.5), ' .pe-land-body { width: 1354.5px !important; }');
	const widthIn = (css) => Number(/\.pe-land-body \{[^}]*?[ ;]width: ([\d.]+)px !important;/.exec(css)[1]);
	for (const shrink of [1, 1.1, 1.2, 1.5]) assert.ok(Math.abs(widthIn(frame.at(663 * shrink)) - widthIn(frame.rules(663 * shrink))) < 1e-9, `looked at as wide as its columns will be: ${shrink}`);
	// (at() only says so: the page is as it was, and the shrink is still the one rules() was last given: a body of two
	// columns of 1354.5 px with the gap between them keeps two sheets, where sheets of 903 px would be three)
	frame.at(663);
	assert.equal(pageText(view.doc), page);
	wide = 2 * 1354.5 + 96;
	const style = { textContent: '' };
	frame.reserve(style, 879);
	assert.match(style.textContent, /::after \{[^}]*height: 879px/);
	ctx.ledger.restore();
});

test('landColumns: the columns a unit\'s boxes fall in', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: ['#first/table[1]'] });
	turnWide(ctx, unread);
	const [unit] = unitsIn(view.text);
	const box = (left) => ({ left, top: 0, width: 663, height: 100, right: left + 663, bottom: 100 });
	unit.getClientRects = () => [box(2 * 999), box(3 * 999)];
	const api = { colOfX: (x) => Math.floor((x + 48) / 999) };
	assert.deepEqual([...landColumns(view.text, api)], [2, 3]);
	assert.deepEqual([...landColumns(null, api)], []);
	ctx.ledger.restore();
});

/** A pager over a made-up layout of three sheets whose second is landscape (Letter, no shrink). */
function landscapePager() {
	const win = fakeWindow();
	const doc = win.document;
	const text = h(doc, 'div', { class: 'theme-doc-markdown markdown' });
	const article = h(doc, 'article', {}, text);
	doc.body.appendChild(h(doc, 'div', { id: '__docusaurus' }, h(doc, 'main', {}, article)));
	const host = h(doc, 'div', { class: 'pe-preview-pane' });
	doc.body.appendChild(h(doc, 'dialog', {}, host));
	const piece = text.appendChild(h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'wide')))));
	const layout = { W: 663, H: 879, pitch: 903 + 96, sheets: 3, shrink: 1, perSheet: [1, 2, 3].map((n) => ({ n, landscape: n === 2 })), landscape: { w: 903, h: 639, sheets: [2] } };
	const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });
	const moveOf = () => {
		const style = doc.head.childNodes.find((node) => node.nodeType === 1 && node.hasAttribute('data-pe-pager'));
		const found = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(style ? style.textContent : '');
		return found ? { tx: Number(found[1]), ty: Number(found[2]), s: Number(found[3]) } : { tx: 0, ty: 0, s: 1 };
	};
	let up = false;
	doc.body.getBoundingClientRect = () => {
		const m = moveOf();
		return up ? rect(8 + m.tx, m.ty, m.s * layout.W, m.s * layout.H) : rect(8, 0, 1200, 9000);
	};
	piece.getClientRects = () => {
		const m = moveOf();
		return up ? [rect(8 + m.tx + m.s * layout.pitch, m.ty, m.s * 903, m.s * 300)] : [];
	};
	host.getBoundingClientRect = () => rect(100, 40, 900, 760);
	win.getComputedStyle = () => ({ getPropertyValue: () => '' });
	const log = createLog({ nameOf: () => 'el', now: () => win.clock });
	const ctx = { win, doc, root: article, text, header: null, options: { paper: 'letter', pin: 'off' }, caps: { exactCount: true }, ledger: createLedger(), log };
	const edition = { ctx, entered: true, measured: null };
	const described = { topLeft: 'SITE', topCenter: '', topRight: 'A page', bottomLeft: 'site.test/docs/a-page', bottomCenter: '', bottomRight: '{n} / {N}' };
	const how = {
		measure() {
			up = true;
			return { ...layout };
		},
		unshow() {
			up = false;
		},
		describe: () => described,
	};
	return { doc, host, piece, edition, how, moveOf, layout };
}

test('the pager draws a landscape sheet as the paper turned, with its head and foot, and the next sheet portrait again', () => {
	const { doc, host, piece, edition, how, moveOf, layout } = landscapePager();
	const pager = createPager(edition, how);
	pager.open(edition.ctx, host);
	const inches = { top: 0.95, side: 0.8, bottom: 0.9 };
	const portrait = sheetBox({ w: 816, h: 1056 }, { w: 663, h: 879 }, inches);
	const turned = sheetBox({ w: 1056, h: 816 }, { w: 903, h: 639 }, inches);
	const pane = { left: 100, top: 40, width: 900, height: 760, right: 1000, bottom: 800 };
	const frame = host.querySelector(`.${PARTS.frame}`);
	const sizeOf = () => [frame.style.getPropertyValue('width'), frame.style.getPropertyValue('height')];
	const fitted = (box) => fitPaper(box, pane);
	assert.deepEqual(sizeOf(), [`${fitted(portrait).w}px`, `${fitted(portrait).h}px`], 'sheet 1: portrait');
	pager.show(2);
	const land = fitted(turned);
	assert.deepEqual(sizeOf(), [`${land.w}px`, `${land.h}px`], 'sheet 2: the paper turned');
	assert.ok(land.w > land.h);
	const m = moveOf();
	assert.ok(Math.abs(8 + m.tx + m.s * layout.pitch - (land.x + land.scale * turned.left)) < 0.01, 'its column at the landscape text area\'s left edge');
	assert.ok(Math.abs(m.ty - (land.y + land.scale * turned.top)) < 0.01, 'and at its top');
	const boxes = Object.fromEntries(host.querySelectorAll(`.${PARTS.box}`).map((one) => [one.getAttribute('data-box'), one.textContent]));
	assert.equal(boxes.bottomRight, '2 / 3', 'its own foot, with its number');
	assert.equal(boxes.topLeft, 'SITE', 'and its head');
	assert.deepEqual(pager.sheetsOf(piece), [2, 2], 'the piece is on the landscape sheet');
	pager.show(3);
	assert.deepEqual(sizeOf(), [`${fitted(portrait).w}px`, `${fitted(portrait).h}px`], 'sheet 3: portrait again');
	const loose = doc.createElement('p');
	loose.getClientRects = () => [];
	assert.equal(pager.sheetsOf(loose), null, 'an element not laid out is on no sheet');
	pager.close();
});

// ---------------------------------------------------------------- the list a settle is given

/** The two tables of the sample page, by name. */
const ONE = '#first/table[1]';
const TWO = '#first/table[2]';

/** Where the session remembers the turned pieces, and the sample page's name there. */
const MEMORY = 'pe-turned';
const PAGE = '/docs/sample';

/** The session's memory as text, and written: a value is stored as JSON, a text as it is. */
const storedIn = (view) => view.win.sessionStorage.getItem(MEMORY);
const store = (view, value) => view.win.sessionStorage.setItem(MEMORY, typeof value === 'string' ? value : JSON.stringify(value));

test('askedOf: the option\'s list where it holds one, each name once and nothing that is no name; an empty list is a list', () => {
	const view = fakeView();
	store(view, { [PAGE]: [TWO] });
	const asked = (turned) => askedOf(view.contextFor({ paper: 'letter', turned }));
	assert.deepEqual(asked([ONE]), [ONE]);
	assert.deepEqual(asked([TWO, ONE, `!${ONE}`]), [TWO, ONE, `!${ONE}`], 'in the reader\'s order, a piece kept portrait with its mark');
	assert.deepEqual(asked([ONE, 7, '', null, ONE, undefined, [TWO], '#gone/table[9]', TWO]), [ONE, '#gone/table[9]', TWO], 'a name that finds no piece is a name: only a settle can tell');
	assert.deepEqual(asked([]), [], 'nothing turned is a choice, and wins over the session\'s list');
});

test('askedOf: without a list in the options, the one the session remembers for this page, and no other page\'s', () => {
	const view = fakeView();
	const asked = (options = {}) => askedOf(view.contextFor({ paper: 'letter', ...options }));
	assert.deepEqual(asked(), [], 'nothing remembered');
	store(view, { '/docs/other': [ONE], [`${PAGE}/`]: [ONE], '': [ONE] });
	assert.deepEqual(asked(), [], 'only other pages\' lists');
	store(view, { '/docs/other': [ONE], [PAGE]: [TWO, 7, '', TWO, `!${ONE}`], '': [ONE] });
	assert.deepEqual(asked(), [TWO, `!${ONE}`]);
	for (const turned of [null, undefined, false, ONE, { 0: ONE, length: 1 }]) assert.deepEqual(asked({ turned }), [TWO, `!${ONE}`], `${JSON.stringify(turned)} is no list`);
	const ctx = view.contextFor({ paper: 'letter' });
	for (const page of [null, {}, { permalink: '' }]) assert.deepEqual(askedOf({ ...ctx, page }), [], 'a page without a name has no memory');
	assert.deepEqual(askedOf({ ...ctx, page: { permalink: '/docs/other' } }), [ONE]);
	assert.deepEqual(askedOf({ ...ctx, win: null }), []);
	assert.deepEqual(askedOf({ ...ctx, options: undefined }), [TWO, `!${ONE}`]);
});

test('askedOf: a session that keeps nothing, refuses, or holds something else gives no list and no error', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter' });
	for (const text of ['', 'null', '7', '"text"', '[]', `["${PAGE}"]`, '{', 'undefined', `{"${PAGE}":null}`, `{"${PAGE}":"${ONE}"}`, `{"${PAGE}":{"0":"${ONE}"}}`, `{"${PAGE}":[]}`, `{"${PAGE}":[null,7,[]]}`]) {
		store(view, text);
		assert.deepEqual(askedOf(ctx), [], text);
	}
	view.win.sessionStorage = fakeStorage({ broken: true });
	assert.deepEqual(askedOf(ctx), [], 'every read of it throws');
	view.win.sessionStorage = undefined;
	assert.deepEqual(askedOf(ctx), [], 'there is none');
	Object.defineProperty(view.win, 'sessionStorage', {
		configurable: true,
		get() {
			throw new Error('the browser refuses the very name');
		},
	});
	assert.deepEqual(askedOf(ctx), []);
	assert.deepEqual(askedOf(view.contextFor({ paper: 'letter', turned: [ONE] })), [ONE], 'and the option\'s list needs none');
});

test('askedOf reads only; what it gives is what the settle then goes by, the names it finds no piece for left out', () => {
	const view = fakeView();
	const given = Object.freeze([ONE, ONE, '#gone/table[9]', `!${TWO}`]);
	store(view, { '/docs/other': [ONE] });
	for (const [options, asked] of [[{ turned: given }, [ONE, '#gone/table[9]', `!${TWO}`]], [{}, [ONE, `!${TWO}`]]]) {
		const ctx = view.contextFor({ paper: 'letter', ...options });
		const before = [pageText(view.doc), storedIn(view), ctx.ledger.size, ctx.cache.size];
		const list = askedOf(ctx);
		assert.deepEqual(list, asked);
		list.push('not in anybody\'s list');
		assert.deepEqual(askedOf(ctx), asked, 'each answer is a list of its own');
		assert.deepEqual([pageText(view.doc), storedIn(view), ctx.ledger.size, ctx.cache.size], before);
		turnWide(ctx, unread);
		assert.deepEqual(handOf(ctx), [ONE, `!${TWO}`]);
		assert.deepEqual(askedOf(view.contextFor({ paper: 'letter' })), [ONE, `!${TWO}`], 'and the session remembers it from there on');
		ctx.ledger.restore();
	}
	assert.deepEqual(given, [ONE, ONE, '#gone/table[9]', `!${TWO}`]);
});

// ---------------------------------------------------------------- what a settle leaves, kept and set again

test('turnedOf: what the settle left, the things themselves; nothing before the first settle, nor where there is no page view', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: [ONE] });
	assert.deepEqual(turnedOf(ctx), { pieces: [], hand: [], facts: undefined });
	turnWide(ctx, unread);
	const kept = turnedOf(ctx);
	assertSame(kept.pieces, piecesOf(ctx));
	assert.equal(kept.pieces.length, 3);
	assert.deepEqual(kept.hand, [ONE]);
	assertSame(kept.facts, ctx.facts.landscape);
	assert.equal(Object.isFrozen(kept.facts), true);
	for (const nothing of [null, undefined, {}, { cache: null, facts: null }]) assert.deepEqual(turnedOf(nothing), { pieces: [], hand: [], facts: undefined });
	const later = view.contextFor({ paper: 'letter' });
	assertSame(turnedOf(later).pieces, kept.pieces, 'the pieces are the page view\'s: a later stay finds them');
	assert.equal(turnedOf(later).facts, undefined, 'the facts are the stay\'s own');
	ctx.ledger.restore();
});

test('turnedAgain: what one settle left stands again after another one, in a later stay too', () => {
	const view = fakeView();
	const first = view.contextFor({ paper: 'letter', turned: [ONE] });
	turnWide(first, unread);
	const kept = turnedOf(first);
	const unit = kept.pieces[0].unit;
	first.ledger.restore();
	const second = view.contextFor({ paper: 'letter', turned: [TWO] });
	turnWide(second, unread);
	const other = turnedOf(second);
	assert.deepEqual([other.hand, other.pieces.map((piece) => piece.turned), [...other.facts.turned]], [[TWO], [false, false, true], [TWO]]);
	second.ledger.restore();

	const third = view.contextFor({ paper: 'letter', turned: [ONE] });
	const before = [pageText(view.doc), storedIn(view)];
	assert.equal(turnedAgain(third, kept), undefined);
	assertSame(piecesOf(third), kept.pieces);
	assert.deepEqual(piecesOf(third).map((piece) => [piece.name, piece.turned, piece.by]), [[ONE, true, 'reader'], ['#first/div[1]', false, null], [TWO, false, null]]);
	assertSame(piecesOf(third)[0].unit, unit, 'the unit it stood in: a page made again from its notes holds that very one');
	assert.deepEqual(handOf(third), [ONE]);
	assertSame(third.facts.landscape, kept.facts);
	assert.deepEqual([pageText(view.doc), storedIn(view), third.ledger.size], [...before, 0], 'and the page is not touched');
	assert.deepEqual(turnedOf(third), kept, 'so that it can be kept once more');
	turnedAgain(third, other);
	assert.deepEqual([handOf(third), piecesOf(third)[2].turned], [[TWO], true], 'the last one set stands');
});

test('turnedAgain sets facts that are frozen as they are, and freezes others once; what is in them it leaves alone', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter' });
	const inside = [ONE];
	const frozen = Object.freeze({ namedPages: true, pieces: 3, wide: 0, turned: inside });
	const { freeze } = Object;
	let froze = 0;
	Object.freeze = (thing) => {
		froze += 1;
		return freeze(thing);
	};
	try {
		turnedAgain(ctx, { pieces: [], hand: [], facts: frozen });
		assertSame(ctx.facts.landscape, frozen);
		assert.equal(froze, 0, 'not frozen a second time');
		const loose = { namedPages: true, pieces: 1, wide: 1, turned: inside };
		turnedAgain(ctx, { pieces: [], hand: [], facts: loose });
		assertSame(ctx.facts.landscape, loose, 'the thing that was kept, not a copy: what holds it holds the page\'s own');
		assert.equal(Object.isFrozen(loose), true);
		assert.equal(froze, 1);
		turnedAgain(ctx, { pieces: [], hand: [], facts: loose });
		assert.equal(froze, 1);
	} finally {
		Object.freeze = freeze;
	}
	assert.equal(Object.isFrozen(inside), false);
	assert.deepEqual(frozen, { namedPages: true, pieces: 3, wide: 0, turned: [ONE] });
	// (facts that cannot be written, and a page view that has none: the pieces are told all the same)
	for (const facts of [Object.freeze({ studio: true }), null, undefined]) {
		const other = { ...ctx, facts, cache: new Map() };
		turnedAgain(other, { pieces: [{ name: ONE }], hand: [ONE], facts: frozen });
		assert.deepEqual([piecesOf(other), handOf(other)], [[{ name: ONE }], [ONE]]);
	}
});

test('turnedAgain remembers the reader\'s list for the page where it is told to and the options hold one, as turnWide does', () => {
	const view = fakeView();
	const others = { '/docs/before': [TWO], [PAGE]: [TWO], '/docs/after': [ONE] };
	const kept = (hand) => ({ pieces: [], hand, facts: undefined });
	const after = (options, hand, remembered, page) => {
		store(view, others);
		const ctx = view.contextFor({ paper: 'letter', ...options });
		if (page !== undefined) ctx.page = page;
		if (remembered === undefined) turnedAgain(ctx, kept(hand));
		else turnedAgain(ctx, kept(hand), remembered);
		assert.deepEqual(handOf(ctx), hand);
		return JSON.parse(storedIn(view));
	};
	// (the hand's list, not the option's: a name the settle found no piece for is in the one and not in the other)
	const wanted = { '/docs/before': [TWO], '/docs/after': [ONE], [PAGE]: [ONE] };
	const got = after({ turned: [ONE, '#gone/table[9]'] }, [ONE], true);
	assert.deepEqual(got, wanted);
	assert.deepEqual(Object.keys(got), Object.keys(wanted), 'the page is the newest of them now');
	assert.deepEqual(after({ turned: [] }, [], true), { '/docs/before': [TWO], '/docs/after': [ONE] }, 'turned back: the page is forgotten, the others are not');
	assert.deepEqual(after({ turned: [ONE] }, [ONE], false), others, 'not told to');
	assert.deepEqual(after({ turned: [ONE] }, [ONE]), others, 'nor asked to');
	assert.deepEqual(after({}, [ONE], true), others, 'the list was the session\'s own');
	assert.deepEqual(after({ turned: [ONE] }, [ONE], true, null), others, 'a page without a name');

	// (as turnWide remembers the same: the same page, the same list, the same memory)
	store(view, others);
	const ctx = view.contextFor({ paper: 'letter', turned: [ONE, '#gone/table[9]'] });
	turnWide(ctx, unread);
	assert.equal(storedIn(view), JSON.stringify(wanted));
	ctx.ledger.restore();
});

test('the memory keeps its size however often a page is made again: forty pages, the oldest gone first, sixty names a page, the newest', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: [ONE] });
	store(view, Object.fromEntries(Array.from({ length: 40 }, (_, k) => [`/docs/${k}`, [ONE]])));
	const many = Array.from({ length: 70 }, (_, k) => `#a/table[${k}]`);
	turnedAgain(ctx, { pieces: [], hand: many }, true);
	const memory = JSON.parse(storedIn(view));
	assert.deepEqual(Object.keys(memory), [...Array.from({ length: 39 }, (_, k) => `/docs/${k + 1}`), PAGE]);
	assert.deepEqual(memory[PAGE], many.slice(10));
	turnedAgain(ctx, { pieces: [], hand: [ONE] }, true);
	assert.deepEqual(Object.keys(JSON.parse(storedIn(view))), Object.keys(memory), 'the same page once more pushes no other out');
	assert.deepEqual(JSON.parse(storedIn(view))[PAGE], [ONE]);
});

test('turnedAgain with nothing kept changes nothing; a browser that remembers nothing stops nothing', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter', turned: [ONE] });
	turnWide(ctx, unread);
	const { pieces, hand, facts } = turnedOf(ctx);
	const before = [pageText(view.doc), storedIn(view), ctx.ledger.size];
	for (const nothing of [null, undefined, false]) turnedAgain(ctx, nothing, true);
	assertSame(piecesOf(ctx), pieces);
	assert.deepEqual(handOf(ctx), hand);
	assertSame(ctx.facts.landscape, facts);
	assert.deepEqual([pageText(view.doc), storedIn(view), ctx.ledger.size], before);
	turnedAgain({ ...ctx, cache: null }, { pieces: [], hand: [TWO], facts: { turned: [TWO] } }, true);
	assert.deepEqual([storedIn(view), ctx.facts.landscape === facts], [before[1], true], 'without a page view to keep it in, none of it is told');
	view.win.sessionStorage = fakeStorage({ broken: true });
	turnedAgain(ctx, { pieces: [], hand: [TWO], facts }, true);
	assert.deepEqual([piecesOf(ctx), handOf(ctx)], [[], [TWO]]);
	ctx.ledger.restore();
});

test('what was kept of another page does no harm: the page is not touched, and the next settle tells its own pieces and its own list', () => {
	const view = fakeView();
	const first = view.contextFor({ paper: 'letter', turned: [ONE, TWO] });
	turnWide(first, unread);
	const kept = turnedOf(first);
	first.ledger.restore();
	// (the reader goes to a page of one table: the site takes the old text out and puts the new one in)
	const { doc, text } = view;
	text.textContent = '';
	const own = h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'another'))));
	for (const block of [h(doc, 'h2', { id: 'second' }, 'Second'), own]) text.appendChild(block);
	const ctx = view.contextFor({ paper: 'letter', turned: ['#second/table[1]'] });
	ctx.page = { ...ctx.page, permalink: '/docs/another' };
	const before = [pageText(doc), storedIn(view)];
	turnedAgain(ctx, kept);
	assert.deepEqual([pageText(doc), storedIn(view), ctx.ledger.size], [...before, 0]);
	assert.ok(piecesOf(ctx).every((piece) => !piece.el.isConnected), 'what is told is on no page: the preview passes over it');
	assert.deepEqual(turnWide(ctx, unread), { turned: ['#second/table[1]'] });
	assertSame(piecesOf(ctx).map((piece) => piece.el), [own]);
	assert.deepEqual([...ctx.facts.landscape.turned], ['#second/table[1]']);
	assert.deepEqual(JSON.parse(storedIn(view)), { [PAGE]: [ONE, TWO], '/docs/another': ['#second/table[1]'] });
	ctx.ledger.restore();
});

// ---------------------------------------------------------------- the stylesheet's sizes, drawn smaller

/** The columns a Letter page's type is reckoned on: the portrait sheet's and the landscape sheet's, px. */
const COLUMNS = Object.freeze({ portrait: 663, land: 903 });

/** Pieces of the sample page as the fitting left them, `values` on <html>, settled: { [kind]: piece }. */
function sized(values, { em = 80, options = {} } = {}) {
	const view = fakeView();
	const { doc, text } = view;
	view.tables[0].setAttribute('data-pe-fit', '');
	view.tables[0].setAttribute('style', `--pe-table-em: ${em}; --pe-table-fixed: 4px`);
	const code = text.querySelector('.theme-code-block');
	code.setAttribute('style', `--pe-code-em: 70${values.edge ? `; --pe-edge: ${values.edge}` : ''}`);
	text.appendChild(h(doc, 'span', { class: 'katex-display', 'data-pe-wide': '', style: '--pe-math-em: 60' }, 'x'));
	for (const [name, value] of Object.entries(values)) if (name.startsWith('--')) doc.documentElement.style.setProperty(name, value);
	view.win.getComputedStyle = (element) => ({ getPropertyValue: (name) => element.style.getPropertyValue(name) });
	const ctx = view.contextFor({ paper: 'letter', pin: 'off', code: 'fit', ...options });
	const { turned } = turnWide(ctx, (why, look) => look && null);
	const pieces = Object.fromEntries(piecesOf(ctx).toReversed().map((piece) => [piece.kind, piece]));
	return { ...pieces, turned };
}

/** What a type is drawn at on each column, as a share of its own size: `own` and `floor` px, `size` for a width. */
const shares = (own, floor, size) => Object.fromEntries(Object.entries(COLUMNS).map(([name, w]) => [name, Math.round((Math.min(own, Math.max(floor, size(w))) / own) * 1000) / 1000]));

test('a size that lastsheet.js drew smaller is read as what it is worth: 9pt times 0.97 is 11.64 px, for a table, a listing and a formula', () => {
	const PT = 4 / 3;
	const tables = (base, floor = 6.4 * PT) => shares(0.88 * base, floor, (w) => (w - PT - 4) / 80);
	const formulas = (base) => shares(1.12 * base, 6.6 * PT, (w) => (w - 2 * PT) / 60);
	const listings = (own, edge) => shares(own, 6 * PT, (w) => (w - 10 * PT - edge) / 70);
	assert.deepEqual(sized({}).table.scale, tables(10 * PT), 'nothing written: the stylesheet\'s own 10pt');
	assert.deepEqual(sized({ '--pe-base': '9pt' }).table.scale, tables(12));
	const drawn = sized({ '--pe-base': 'calc(9pt * 0.97)' });
	assert.deepEqual(drawn.table.scale, tables(11.64));
	assert.deepEqual([drawn.table.scale.portrait, tables(10 * PT).portrait], [0.833, 0.727], 'not taken for unreadable, which reads as 10pt');
	assert.deepEqual(drawn.formula.scale, formulas(11.64));
	assert.deepEqual(sized({ '--pe-base': ' calc( calc(9pt*0.97) * 0.9925 ) ' }).formula.scale, formulas(11.64 * 0.9925), 'as the browser hands a property on: as it was written');
	assert.deepEqual(sized({ '--pe-base': 'calc(9pt * 0.97)', '--pe-table-min': 'calc(6.4pt * 0.5)' }).table.scale, tables(11.64, 3.2 * PT), 'the least size too');
	assert.deepEqual(sized({ '--pe-code-size': 'calc(8pt * 0.95)' }).code.scale, listings(8 * PT * 0.95, 8 * PT));
	assert.deepEqual(sized({ '--pe-code-size': 'calc(8pt * 0.95)', edge: 'calc(8pt * 3)' }).code.scale, listings(8 * PT * 0.95, 24 * PT), 'and one that is the listing\'s own');
	// (a formula's share of the text is the stylesheet's, by the face: 1.06 in the classic one; what is no bare number reads as 1.12)
	const shareOf = (share, base) => shares(share * base, 6.6 * PT, (w) => (w - 2 * PT) / 60);
	assert.deepEqual(sized({ '--pe-math-size': '1.06', '--pe-base': '10.5pt' }).formula.scale, shareOf(1.06, 14));
	assert.notDeepEqual(shareOf(1.06, 14), formulas(14), 'the two shares give other sizes on these columns');
	for (const value of ['', 'calc(1.06)', '1.06em', '-1', '0', 'large']) assert.deepEqual(sized({ '--pe-math-size': value, '--pe-base': '10.5pt' }).formula.scale, formulas(14), JSON.stringify(value));
});

test('a token that is no length, or no size, is read as the stylesheet\'s own, as before', () => {
	const own = sized({}).table.scale;
	for (const value of ['auto', '9', '9vw', '50%', 'calc(9pt + 1pt)', 'calc(50% * 0.97)', 'calc(var(--x) * 0.97)', 'inherit', '0', '0pt', '-9pt', 'calc(9pt * 0)', 'calc(-9pt * 0.97)']) {
		// (a number without a unit counts as px: 9 is a size, a small one)
		if (value === '9') assert.notDeepEqual(sized({ '--pe-base': value }).table.scale, own);
		else assert.deepEqual(sized({ '--pe-base': value }).table.scale, own, value);
	}
});

test('a page settled with smaller spaces turns no table that the same page before had not', () => {
	// (67.7 em of the table's own type: 0.92 of it on the portrait column at 9pt, 0.95 at 9pt times 0.97, 0.83 were
	// the type taken for 10pt; under 0.9 the option turns it)
	const turnedAt = (base) => sized({ '--pe-base': base }, { em: 67.7, options: { wide: 'landscape' } });
	assert.deepEqual(turnedAt('9pt').turned.filter((name) => name === ONE), []);
	assert.equal(turnedAt('9pt').table.scale.portrait, 0.92);
	for (const factor of [0.995, 0.97, 0.9]) assert.deepEqual(turnedAt(`calc(9pt * ${factor})`).turned.filter((name) => name === ONE), [], `the type at ${factor}`);
	assert.deepEqual(turnedAt('10pt').turned.filter((name) => name === ONE), [ONE], 'at 10pt it is one the option turns');
	assert.deepEqual(turnedAt('calc(10pt * 0.97)').turned.filter((name) => name === ONE), [ONE], 'and drawn smaller it still is');
});
