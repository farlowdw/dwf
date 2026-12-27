/**
 * v1-thin.test.mjs: the rule that a heading with fewer than three lines under it does not end a sheet for a hole
 * (../measure/holes.js > thinUnderHead, HEAD_LINES): how its lines are counted, and what stands for a heading.
 * holes-lead.test.mjs has the plain cases (a heading or a label over one paragraph of one, two and three lines).
 *
 * HOW IT WORKS
 *   opened() makes a page of 1000 px a sheet (t5-sheets.mjs) on which a box, with a title and a line in it, stands
 *   before a picture the sheet has no room for; under() makes a Letter page of 879 px a sheet (t3-paper.mjs) with a
 *   heading, the text a test asks for and a picture that does not fit, and settles it whole. In both the sheet is
 *   left 26% to 30% empty, and the question is whether the title or the heading ends it.
 *
 * TESTS MARKED todo
 *   Each shows a sheet that ends with a title and fewer than three lines, the foot the rule is there to prevent, but
 *   for one: there the rule refuses a foot of four rows (engine at aeb9169). It runs and fails, which does not fail the
 *   file: take the mark off when it passes.
 *
 * HOW TO CHANGE IT
 *   No page of t5-sheets.mjs can be made after the first page of t3-paper.mjs: keep the whole settles at the end.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { boxOn, paper } from './t3-paper.mjs';
import { sheets } from './t5-sheets.mjs';

const { next: NEXT, solid: SOLID, tall: TALL_BOX, lead: LABEL } = MARKS;

/* ------------------------------------------------------------------------------ a title that is no heading */

/** Holds a piece to what follows it as long as it has the mark (css/print/_type.scss). */
function hold(page, el) {
	el.setAttribute(NEXT, '');
	Object.defineProperty(page.looks.get(el), 'after', { configurable: true, enumerable: true, get: () => (el.hasAttribute(NEXT) ? 'avoid' : undefined) });
	return el;
}

/** A line that announces what follows it. */
const line = (page, height = 20) => hold(page, page.box('p', {}, { height }, 'The drawing shows it:'));

/**
 * 748 px of text, a box that `make(page, lead, picture)` builds (`lead`: a line, or what `piece` makes), and text. One asking: where the title, the line and the
 * picture stand, and what was closed. (The sheet is 25.2% empty; with a title and a line on it at most 20%, what a line
 * that lets go may leave: LEAD_LEAVES.)
 */
function opened(make, height = 20, piece = line) {
	const page = sheets();
	const [lead, picture] = [piece(page, height), page.box('figure', {}, {}, page.picture(850))];
	const { box, title } = make(page, lead, picture);
	page.write(page.box('div', {}, { height: 748 }, 'Words.'), box, page.words(20));
	const report = page.run();
	return { sheets: [title, lead, picture].map((el) => page.where(el).first), closed: report.closed.map(({ sheet, parted }) => [sheet, parted]), held: lead.hasAttribute(NEXT) };
}

/** A note: its title bar, what stands in it, two lines more. It may break, with its padding on every piece. */
const note = (page, lead, picture) => {
	const title = page.box('div', { class: 'admonitionHeading_Gvgb' }, { height: 24, after: 'avoid' }, 'Note');
	return { title, box: page.box('div', { class: 'theme-admonition', [TALL_BOX]: '' }, { padTop: 10, padBottom: 10, copied: true }, title, lead, picture, page.words(2)) };
};

/** An open dropdown: its title, and its content in a box of its own. */
const dropdown = (page, lead, picture) => {
	const title = page.box('summary', {}, { height: 34, after: 'avoid' }, 'Solution, in two lines');
	return { title, box: page.box('details', { open: '' }, { padBottom: 4 }, title, page.box('div', { class: 'collapsibleContent_i85q' }, {}, lead, picture, page.words(2))) };
};

/** The same with a heading in the title's place, in a box with no look of its own. */
const headed = (page, lead, picture) => {
	const title = page.box('h3', {}, { height: 44, after: 'avoid' }, 'A part');
	return { title, box: page.box('div', {}, {}, title, lead, picture, page.words(2)) };
};

const APART = { sheets: [1, 1, 2], closed: [[1, true]], held: false };
const TOGETHER = { sheets: [2, 2, 2], closed: [], held: true };

test('a heading and one line in a box stay with what the line announces; with three lines they end the sheet', () => {
	assert.deepEqual([opened(headed), opened(headed, 40), opened(headed, 60)], [TOGETHER, TOGETHER, APART]);
});

test('a displayed formula right under a heading is the one line there, and stays with what it is held to', () => {
	// (keeps.js > firstUnder: "a displayed formula there" is held since "the pair stood alone at a sheet's foot". In the pinned Chrome a
	// heading over a fraction in a fraction, 57 px, ends its sheet, and the picture opens the next; over a sum, 44 px, it does not.)
	const formula = (page, height) => hold(page, page.box('span', { class: 'katex-display' }, { height }, 'E = mc'));
	assert.deepEqual([opened(headed, 44, formula), opened(headed, 57, formula)], [TOGETHER, TOGETHER]);
});

test('a note\'s title and one line under it do not end a sheet for a hole: the box would be cut right after its opening', () => {
	assert.deepEqual([opened(note, 60), opened(note)], [APART, TOGETHER]);
});

test('a dropdown\'s title and one line under it do not end a sheet for a hole', () => {
	assert.deepEqual([opened(dropdown, 60), opened(dropdown)], [APART, TOGETHER]);
});

/* ------------------------------------------------------------------------------ a label that is not alone */

/** 710 px of text, a heading, `over` (lines held to what follows them), a label, a line held to a picture of 850 px, the picture, text: what stands where. */
function labelled(over) {
	const page = sheets();
	const heading = page.box('h3', {}, { height: 40, after: 'avoid' }, 'A part');
	const lines = Array.from({ length: over }, () => line(page));
	const label = page.box('p', { [LABEL]: '' }, { height: 20, after: 'avoid' }, 'The first case');
	const [lead, picture] = [line(page), page.box('figure', {}, {}, page.picture(850))];
	page.write(page.box('div', {}, { height: 710 }, 'Words.'), heading, ...lines, label, lead, picture, page.words(6));
	const report = page.run();
	return { sheets: [heading, label, lead, picture].map((el) => page.where(el).first), closed: report.closed.map(({ sheet, parted }) => [sheet, parted]) };
}

test('a label with one line under it, right under a heading, stays with what the line announces', () => {
	assert.deepEqual(labelled(0), { sheets: [2, 2, 2, 2], closed: [] });
});

test('a heading, a line, a label and a line are a foot of four rows, and may end the sheet', () => {
	assert.deepEqual(labelled(1), { sheets: [1, 1, 1, 2], closed: [[1, true]] });
});

/* ---------------------------------------------------------------------------- how the lines are counted */
// (Whole settles: these come last, see the header.)

/** A text of rows `heights` px tall, held to what follows it while it has the mark; `inside(rect)` places what stands in its line. */
function text(p, heights, { inside = null, attributes = {}, children = ['The drawing shows it:'], keep = true } = {}) {
	const el = p.make('p', { [NEXT]: '', ...(heights.length === 2 || heights.length === 3 ? { [SOLID]: '' } : {}), ...attributes }, ...children);
	if (!keep) el.removeAttribute(NEXT);
	return p.block(el, {
		below: '--pe-gap',
		rows() {
			this.holdsNext = el.hasAttribute(NEXT) || el.hasAttribute(LABEL);
			return heights.map((height) => ({ height, node: el.childNodes[0], keep: true, ...(inside ? { inside: (rect) => inside(el, rect) } : {}) }));
		},
	});
}

/** One line with something `tall` px high set in it (a column of three numbers, a key's picture): its words stand at the middle of it. */
function lineWith(p, tall, tag = 'span', attributes = { class: 'katex' }) {
	const inner = p.make(tag, attributes, ...(tag === 'span' ? [p.make('span', { class: 'katex-html' }, p.make('span', { class: 'base' }, '1'))] : []));
	return text(p, [tall], {
		children: ['For the vector ', inner, ' we find:'],
		inside(el, rect) {
			const middle = rect.top + (tall - p.line()) / 2;
			const at = (left, width, top, height) => ({ ...boxOn(1, 0, top, height, width), left: rect.left + left, right: rect.left + left + width });
			const base = inner.firstElementChild ? [[inner.firstElementChild, at(100, 90, rect.top, tall)], [inner.firstElementChild.firstElementChild, at(100, 90, rect.top, tall)]] : [];
			return [[inner, at(100, 90, rect.top, tall)], ...base, [el.childNodes[2], at(190, 60, middle, p.line())]];
		},
	});
}

/**
 * A Letter page: the contents list, 29 lines, a heading, what `texts(p)` puts under it (a list, the last one held to
 * the picture), a picture `tall` px high, and text; settled whole. What stands on which sheet: the heading, the last
 * text, the picture; and whether the text let go.
 */
function under(texts, tall) {
	const p = paper();
	p.contents('part');
	p.words(29, { below: 0 });
	const head = p.heading('A part', 'part');
	const lead = texts(p).at(-1);
	const picture = p.picture(tall);
	p.words(6);
	p.words(20);
	const before = p.lay();
	const moved = [head, lead, picture.parentElement].map((el) => before.sheetOf(el));
	const { holes } = settle(p.ctx, { standing: p.standing });
	const laid = p.lay();
	return { moved, now: [head, lead, picture.parentElement].map((el) => laid.sheetOf(el)), parted: holes.closed.some((one) => one.parted), empty: Math.round(((p.H - before.used[0]) / p.H) * 100) / 100 };
}

const line3 = (p) => p.line();

test('in a whole settle: one line that something two lines tall stands in is one line, and stays under its heading with its picture', () => {
	for (const tall of [30, 36, 48]) {
		const { moved, now, parted, empty } = under((p) => [lineWith(p, tall)], 720);
		assert.deepEqual([moved, now, parted, empty], [[2, 2, 2], [2, 2, 2], false, 0.29], `${tall} px`);
	}
});

test('in a whole settle: one line with a column of three set in it is one line too', () => {
	// (thinUnderHead: the text's height over its leading. measure/keeps.js, isOneLine(), has it right: "however high a formula in
	// it makes that line". In the pinned Chrome: a pmatrix of three rows in the line, 54 px, or a picture of 48 px in it where the
	// leading is 18.)
	for (const [what, make] of [['a column of three', (p) => lineWith(p, 54)], ['a column of four', (p) => lineWith(p, 72)], ['a picture of 60 px', (p) => lineWith(p, 60, 'img', { src: 'key.png' })]]) {
		const { moved, now, parted } = under((p) => [make(p)], 700);
		assert.deepEqual([moved, now, parted], [[2, 2, 2], [2, 2, 2], false], what);
	}
});

test('in a whole settle: three lines, and three lines with a tall one among them, let go', () => {
	for (const [what, heights] of [['three', (p) => [line3(p), line3(p), line3(p)]], ['three with a tall one', (p) => [line3(p), 36, line3(p)]]]) {
		const { moved, now, parted } = under((p) => [text(p, heights(p))], 690);
		assert.deepEqual([moved, now, parted], [[2, 2, 2], [1, 1, 2], true], what);
	}
});

test('in a whole settle: two single lines under a heading stay as two lines of one paragraph do', () => {
	const one = under((p) => [text(p, [line3(p), line3(p)])], 690);
	assert.deepEqual([one.now, one.parted], [[2, 2, 2], false], 'one paragraph of two lines');
	const two = under((p) => [text(p, [line3(p)]), text(p, [line3(p)])], 690);
	assert.deepEqual([two.moved, two.now, two.parted], [[2, 2, 2], [2, 2, 2], false], 'two of one line');
});
