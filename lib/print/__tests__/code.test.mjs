/**
 * code.test.mjs: the fitting rule for listings (../fit/code.js). Its two reckonings by themselves:
 * where a listing may be cut (cutPlan, on made-up listings and on 2000 random ones held to what it
 * promises) and the one size a page's listings share (pageSize). And the rule on a fake page whose
 * layout the test sets by hand: the marks each listing gets (language, kept whole, width in em,
 * gutter, tabs, too long), its blank lines given back as space, the shared size, the width past which
 * a listing wraps and how it follows the floor, the legend's ground, grids of listings found by
 * their structure and stacked when one of theirs would be small, wrapped lines found in both
 * densities, the log, and the page given back to the letter. Last, what the rule and the stylesheet
 * (css/print/_code.scss) must agree on. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   The fake page lays nothing out: layOut() hands each element the computed style a browser
 *   would give it, and a ruler is as wide as 0.6 em (60px at its 100px) per character, as the
 *   listing face is. A new mark of the rule gets a case with the layout that calls for it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import code, { cutPlan, hangOf, longEm, pageSize, untab } from '../fit/code.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The stylesheet's tokens on the root for Medium in Regular, and the sheet of the light tone. */
const MEDIUM = Object.freeze({ '--pe-code-size': '8pt', '--pe-code-min': '6pt', '--pe-sheet': 'rgb(255, 255, 255)' });

/** What the rule's rulers measure: a character of the listing face is 0.6 em, at 100px. */
const CHAR_PX = 60;

/**
 * A browser's layout for the fake page: computed styles by element (with the root's tokens and an
 * inline colour as a browser resolves it), and boxes: a ruler by its text, anything else as set.
 * Returns set(element, styles) and box(element, { width, height }).
 */
function layOut(view, tokens) {
	const styles = new Map();
	const base = { display: 'block', zoom: '1', fontSize: '16px', lineHeight: '20px', paddingTop: '0px', paddingBottom: '0px', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)' };
	view.win.getComputedStyle = (element) => {
		const all = { ...base, ...styles.get(element) };
		if (element.style.getPropertyValue('color')) all.color = element.style.getPropertyValue('color');
		const own = element === view.doc.documentElement ? tokens : {};
		return { ...all, getPropertyValue: (name) => own[name] || '' };
	};
	const prototype = Object.getPrototypeOf(view.doc.body);
	prototype.getBoundingClientRect = function boxOf() {
		const width = /left:-99999px/.test(this.getAttribute('style') || '') ? this.textContent.length * CHAR_PX : 0;
		return { left: 0, top: 0, right: width, bottom: 0, width, height: 0 };
	};
	return {
		set: (element, values) => styles.set(element, { ...styles.get(element), ...values }),
		box: (element, { width = 0, height = 0 }) => {
			element.getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: height, width, height });
		},
	};
}

/** A listing as Docusaurus writes it; `from` is where its line numbers start, `title` gives it a title bar. */
function listing(doc, { lang = 'js', lines, from = null, title = false }) {
	const number = () => (from === null ? null : h(doc, 'span', { class: 'codeLineNumber_n1' }));
	const code = h(doc, 'code', from === null ? {} : { style: `counter-reset: line-count ${from}` },
		lines.map((line) => h(doc, 'span', { class: 'token-line' }, number(), line, '\n')));
	return h(doc, 'div', { class: `theme-code-block language-${lang}` },
		title ? h(doc, 'div', { class: 'codeBlockTitle_t1' }, 'file.js') : null,
		h(doc, 'div', { class: 'codeBlockContent_c1' }, h(doc, 'pre', {}, code)));
}

/** A line of `n` characters. */
const line = (n) => 'x'.repeat(n);

/** `n` columns of words of five letters. */
const prose = (n) => 'words '.repeat(Math.ceil(n / 6)).slice(0, n).replace(/ $/, 's');

/** What a listing's lines are, in short: `lines('5.3')` is five lines of text, a blank one, three more. */
const filledFrom = (text) => text.split('.').flatMap((run, at) => [...(at ? [false] : []), ...Array.from({ length: Number(run) }, () => true)]);

/** The places a cut may fall at: after which of a listing's lines (the last and the blank ones taken out aside). */
function cuts(filled, stays) {
	const { blanks, held } = cutPlan(filled, stays);
	return filled.map((_, at) => at).filter((at) => at < filled.length - 1 && !blanks.includes(at) && !held.includes(at));
}

/** The rule's log entry for this enter. */
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:code').data;

test('untab opens tabs to the stops of eight columns, as the browser does', () => {
	assert.equal(untab('\tx'), `${' '.repeat(8)}x`);
	assert.equal(untab('ab\tc'), `ab${' '.repeat(6)}c`);
	assert.equal(untab('no tabs'), 'no tabs');
});

test('the width past which a listing wraps is the prototype\'s for each size, and follows the floor', () => {
	for (const column of [641, 642]) {
		assert.equal(longEm(5.6, column, 8), 82, 'Small');
		assert.equal(longEm(6, column, 8), 77, 'Medium, and Small in Compact (its floor is 6pt)');
		assert.equal(longEm(6.8, column, 8), 68, 'Large');
	}
});

test('a listing is cut with six lines of text on either side at the least', () => {
	assert.deepEqual(cuts(filledFrom('11')), [], 'eleven lines have no place for it');
	assert.deepEqual(cuts(filledFrom('12')), [5], 'twelve have one, after the sixth');
	assert.deepEqual(cuts(filledFrom('15')), [5, 6, 7, 8]);
	assert.deepEqual(cuts(filledFrom('3.3.6')), [6], 'the six are lines of text: the blank ones do not count');
	assert.deepEqual(cuts(filledFrom('1')), []);
	assert.deepEqual(cuts([]), []);
	assert.deepEqual(cutPlan([false, false, false]), { blanks: [], above: new Map(), held: [], soft: [], head: [] }, 'nothing but blank lines: nothing to say');
});

test('a cut near a blank line falls at it', () => {
	assert.deepEqual(cuts(filledFrom('8.12')), [5, 7, 11, 12, 13, 14], 'before it, not one line before; and not one or two lines after it');
	assert.deepEqual(cuts(filledFrom('7.4.7')), [6, 11], 'four lines between two blank ones stay together');
	assert.deepEqual(cuts(filledFrom('7.5.7')), [6, 10, 12], 'five may be cut, three and two');
	assert.deepEqual(cuts(filledFrom('6.6')), [5]);
	assert.deepEqual(cuts(filledFrom('5.7')), [6], 'where the blank lines would leave no place at all, six lines a side are enough');
	assert.deepEqual(cuts(filledFrom('4.4.4')), [6], 'the same');
});

test('one line alone between two blank ones stays with the lines under it: a label does not end a sheet', () => {
	// seven lines, a label, five lines, seven lines: no cut between the label (place 8) and the five
	assert.deepEqual(cuts(filledFrom('7.1.5.7')), [6, 12, 14], 'before the label; three and two of its five; after them');
	assert.deepEqual(cuts(filledFrom('7.1.1.5.7')), [6, 8, 14, 16], 'of two such lines in a row the first is free: only the one right over the lines is their label');
	assert.deepEqual(cuts(filledFrom('7.1.4.7')), [6, 13], 'a label and four lines are five that stay together');
	assert.deepEqual(cuts(filledFrom('7.5.1.7')), [6, 10, 12], 'a line alone UNDER some lines is tied to what follows it, not to them');
	// a numbered listing keeps its blank lines: no cut on either side of the one under the label
	assert.deepEqual(cuts(filledFrom('7.1.5.7'), () => true), [6, 7, 12, 14, 15]);
});

/** The places the settle may open, after which of a listing's lines. */
const soft = (filled, stays, slight) => cutPlan(filled, stays, slight).soft;

test('of the places the last six lines close, those that three lines at the end would leave open are told as soft', () => {
	assert.deepEqual(soft(filledFrom('20')), [14, 15, 16], 'twenty lines: after the 15th, 16th and 17th (five, four and three lines go over)');
	assert.deepEqual(soft(filledFrom('12')), [6, 7, 8], 'twelve: the head keeps its six');
	assert.deepEqual(soft(filledFrom('11')), [], 'eleven are never cut: nothing to open');
	assert.deepEqual(soft(filledFrom('8')), []);
	// what the blank lines close stays closed: not one or two lines into the lines between two of them, nor one line before their end
	assert.deepEqual(soft(filledFrom('14.6')), [17], 'of six lines at the end: after their third; after their first and second not');
	assert.deepEqual(soft(filledFrom('13.7')), [16, 17], 'of seven: after their third and fourth');
	assert.deepEqual(soft(filledFrom('10.4.3')), [14], 'four lines stay together: only the place after them opens');
	// every soft place is one that is held
	for (const said of ['20', '12', '13.7', '10.4.3', '9.2.2.9']) {
		const plan = cutPlan(filledFrom(said));
		assert.ok(plan.soft.every((at) => plan.held.includes(at)), said);
	}
});

test('a soft place leaves two lines that say something behind it: three closing brackets are no piece of a listing', () => {
	const filled = filledFrom('20');
	const brackets = (...at) => (line) => at.includes(line);
	assert.deepEqual(soft(filled, undefined, brackets(17, 18, 19)), [14], 'three brackets at the end: five lines go over, two of them with words');
	assert.deepEqual(soft(filled, undefined, brackets(18, 19)), [14, 15], 'two brackets: four lines at the least');
	assert.deepEqual(soft(filled, undefined, brackets(19)), [14, 15, 16], 'one: three lines, two of them with words');
	assert.deepEqual(soft(filled, undefined, brackets(15, 16, 17, 18, 19)), [], 'nothing but brackets in the last five lines: none');
});

test('in a numbered listing the soft place is after the blank line that stays, not before it', () => {
	// fourteen lines, a blank one with its number, five lines: places 0 to 13, 14 (blank), 15 to 19
	const plan = cutPlan(filledFrom('14.5'), () => true);
	assert.deepEqual(plan.blanks, []);
	assert.deepEqual(plan.soft, [14], 'after the blank line, where a piece opens with text: five lines go over');
	assert.ok(plan.held.includes(13) && plan.held.includes(14));
});

test('a blank line between two lines of text becomes space above the next; at an end, or where it must stay, it is a line', () => {
	const plan = cutPlan([true, true, false, true, false, false, false, false, true]);
	assert.deepEqual(plan.blanks, [2, 4, 5, 6, 7]);
	assert.deepEqual(Array.from(plan.above), [[3, 1], [8, 4]], 'as many lines of space as were taken out');

	const ends = [false, ...filledFrom('12'), false, false];
	assert.deepEqual(cutPlan(ends).blanks, []);
	assert.deepEqual(cuts(ends), [6], 'a blank line at an end goes with the text beside it, and the last line holds nothing');

	const numbered = filledFrom('6.2.6');
	assert.deepEqual(cutPlan(numbered, () => true).blanks, []);
	assert.deepEqual(cuts(numbered, () => true), [5, 6, 8, 9], 'a cut may stand on either side of a blank line that stays');
	assert.deepEqual(cutPlan([true, false, false, true], (at) => at === 2).blanks, [], 'blank lines in a row go together or not at all');
});

/** The places a listing taller than a sheet opens at its head (measure/boxes.js), after which of its lines. */
const head = (filled, stays, slight) => cutPlan(filled, stays, slight).head;

test('of the places the first six lines close, those that three lines at the head would leave open are told as the head\'s', () => {
	assert.deepEqual(head(filledFrom('20')), [2, 3, 4], 'twenty lines: after the third, fourth and fifth (three, four and five lines stay behind)');
	assert.deepEqual(head(filledFrom('12')), [2, 3, 4], 'twelve: the end keeps its six');
	assert.deepEqual(head(filledFrom('11')), [], 'eleven are never cut: nothing to open');
	assert.deepEqual(head(filledFrom('8')), []);
	// a cut near a blank line falls at it, at the head as anywhere
	assert.deepEqual(head(filledFrom('3.17')), [2], 'three lines over a blank one: after them, and not one or two lines into what follows');
	assert.deepEqual(head(filledFrom('4.16')), [3]);
	assert.deepEqual(head(filledFrom('2.18')), [5], 'two lines are no piece of a listing: with the first three of what follows');
	assert.deepEqual(head(filledFrom('1.19')), [4, 5], 'a line alone over a blank one is the label of the lines under it');
	assert.deepEqual(head(filledFrom('5.15')), [2, 4], 'of five lines: after the third and after the last, never one line before the blank one');
	assert.deepEqual(head(filledFrom('6.14')), [2, 3], 'the place after the sixth was open already');
	// the lines that stay behind say something: two of them at the least hold a letter or a digit
	const brackets = (...at) => (line) => at.includes(line);
	const filled = filledFrom('20');
	assert.deepEqual(head(filled, undefined, brackets(0)), [2, 3, 4], 'one bracket and two lines with words');
	assert.deepEqual(head(filled, undefined, brackets(0, 1)), [3, 4], 'two brackets: from the fourth line on');
	assert.deepEqual(head(filled, undefined, brackets(0, 1, 2, 3)), [], 'four brackets and one line: none');
	// in a numbered listing the place is after the blank line that stays, as a soft one is
	assert.deepEqual(head(filledFrom('3.17'), () => true), [3]);
	// every such place is one that is held, and none is a soft one
	for (const shape of ['20', '12', '3.17', '1.19', '5.15', '7.13', '3.9']) {
		const plan = cutPlan(filledFrom(shape));
		assert.ok(plan.head.length > 0 && plan.head.every((at) => plan.held.includes(at) && !plan.soft.includes(at)), shape);
	}
});

test('what cutPlan promises, on 2000 random listings', () => {
	let state = 11;
	const next = (below) => {
		state = (state * 1103515245 + 12345) % 2147483648;
		return Math.floor((state / 2147483648) * below);
	};
	for (let round = 0; round < 2000; round += 1) {
		const often = 2 + next(9);
		const filled = Array.from({ length: next(60) }, () => next(often) > 0);
		const stay = next(4) === 0;
		const texts = filled.filter(Boolean).length;
		const { blanks, above, held, soft: opens, head: early } = cutPlan(filled, () => stay);
		const said = filled.map((has) => (has ? 'x' : '.')).join('');
		assert.equal(Array.from(above.values()).reduce((sum, n) => sum + n, 0), blanks.length, `${said}: as tall as it was`);
		assert.ok(blanks.every((at) => !filled[at]) && !(stay && blanks.length), said);
		assert.ok(!held.includes(filled.length - 1) && held.every((at) => !blanks.includes(at)), said);
		const open = texts ? cuts(filled, () => stay) : [];
		for (const at of open) {
			const before = filled.slice(0, at + 1).filter(Boolean).length;
			assert.ok(before >= 6 && texts - before >= 6, `${said}: six lines of text on each side of a cut after ${at}`);
			if (!stay) assert.ok(filled[at + 1] || blanks.includes(at + 1), `${said}: a piece opens with text`);
		}
		assert.equal(open.length > 0, texts >= 12, `${said}: twelve lines of text can always be cut`);
		// Between the ends, no more than three places in a row are closed: four where the row begins with a line alone
		// between two blank ones (a label and the four lines under it stay together).
		const lineAt = filled.map((_, at) => at).filter((at) => filled[at]);
		const alone = (at) => !filled[at - 1] && !filled[at + 1];
		const place = lineAt.slice(5, -6);
		let row = 0;
		let from = -1;
		for (const at of place) {
			const closed = !(open.includes(at) || open.some((one) => one > at && one < filled.length && filled.slice(at + 1, one + 1).every((has) => !has)));
			if (closed && row === 0) from = at;
			row = closed ? row + 1 : 0;
			assert.ok(row <= 3 || open.length === 0 || (row === 4 && alone(from)), `${said}: ${row} places in a row are closed from ${from}`);
		}
		// A soft place is a held one; opened, it leaves six lines of text before it and three to five behind it.
		for (const at of opens) {
			const before = filled.slice(0, at + 1).filter(Boolean).length;
			assert.ok(held.includes(at) && before >= 6 && texts - before >= 3 && texts - before <= 5, `${said}: soft after ${at}`);
			if (!stay) assert.ok(filled[at + 1] || blanks.includes(at + 1), `${said}: the piece behind a soft place opens with text`);
		}
		// A place of the head's is a held one and no soft one; opened, it leaves three to five lines of text before it and
		// six or more behind it.
		for (const at of early) {
			const before = filled.slice(0, at + 1).filter(Boolean).length;
			assert.ok(held.includes(at) && !opens.includes(at) && before >= 3 && before <= 5 && texts - before >= 6, `${said}: the head's after ${at}`);
			if (!stay) assert.ok(filled[at + 1] || blanks.includes(at + 1), `${said}: the piece behind a place of the head's opens with text`);
		}
		assert.ok(early.length === 0 || texts >= 12, `${said}: none in a listing that is never cut`);
	}
});

test('the page\'s one size is the smallest needed, and never under 7.5 of 8pt', () => {
	assert.equal(pageSize([12, 9, 8], 8), null, 'all fit at the full size');
	assert.equal(pageSize([], 8), null);
	assert.equal(pageSize([12, 7.968, 7.8, 7.653], 8), 7.65);
	assert.equal(pageSize([12, 7.5], 8), 7.5);
	assert.equal(pageSize([12, 7.9, 7.04], 8), 7.5, 'one that needs less takes the others down to 7.5pt, no further');
	assert.equal(pageSize([12, 3.4], 8), 7.5);
	assert.equal(pageSize([9.1, 8.7], 9.2), 8.7);
	assert.equal(pageSize([10, 8.1], 9.2), 8.625, 'Large: 8.625 of 9.2pt');
});

test('a listing is told its language, whether it is kept whole, its width in em and its gutter', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	const numbered = listing(view.doc, { lines: ['const answer = 42;', 'x', 'y'], from: 997 });
	const plain = listing(view.doc, { lang: 'text', lines: Array.from({ length: 12 }, (_, at) => `line ${at}`) });
	const tabbed = listing(view.doc, { lang: 'go', lines: ['\tx := 1', 'y'] });
	for (const block of [numbered, plain, tabbed]) view.text.appendChild(block);
	code.apply(view.contextFor({}));

	assert.equal(numbered.getAttribute('data-pe-lang'), 'js');
	assert.equal(numbered.hasAttribute('data-pe-short'), true, 'three lines are kept whole (keep: 11)');
	assert.equal(numbered.hasAttribute('data-pe-numbered'), true);
	assert.equal(numbered.style.getPropertyValue('--pe-digits'), '4', 'numbers 997 to 1000: as wide as the last');
	assert.equal(numbered.style.getPropertyValue('--pe-code-em'), '14.180', '18 characters, and a gutter of 4 + 1.6 characters');
	assert.equal(plain.hasAttribute('data-pe-lang'), false, 'text is no language to name');
	assert.equal(plain.hasAttribute('data-pe-short'), false, 'twelve lines may break');
	assert.equal(plain.style.getPropertyValue('--pe-code-em'), '4.220');
	const [first, second] = tabbed.querySelectorAll('.token-line');
	assert.equal(first.hasAttribute('data-pe-tabs'), true);
	assert.equal(second.hasAttribute('data-pe-tabs'), false);
	assert.equal(tabbed.style.getPropertyValue('--pe-code-em'), '8.420', 'the tab opened to its stop');
	assert.equal([numbered, plain, tabbed].some((block) => block.hasAttribute('data-pe-long')), false);
});

test('a listing too long for the floor on A4 wraps instead, and the limit follows the text size and the density', () => {
	const medium = fakeView();
	layOut(medium, MEDIUM);
	const long = medium.text.appendChild(listing(medium.doc, { lines: [line(130)] }));
	code.apply(medium.contextFor({}));
	assert.equal(long.hasAttribute('data-pe-long'), true, '78 em is past Medium\'s 77');
	assert.equal(logged(medium).longEm, 77);

	const small = fakeView();
	layOut(small, { ...MEDIUM, '--pe-code-size': '7.3pt', '--pe-code-min': '5.6pt' });
	const same = small.text.appendChild(listing(small.doc, { lines: [line(130)] }));
	code.apply(small.contextFor({ size: 's' }));
	assert.equal(same.hasAttribute('data-pe-long'), false, 'Small\'s floor of 5.6pt fits 82 em');
	assert.equal(logged(small).longEm, 82);

	const compactSmall = fakeView();
	layOut(compactSmall, { ...MEDIUM, '--pe-code-size': '7.3pt', '--pe-code-min': '6pt' });
	const wraps = compactSmall.text.appendChild(listing(compactSmall.doc, { lines: [line(130)] }));
	code.apply(compactSmall.contextFor({ size: 's', density: 'compact' }));
	assert.equal(wraps.hasAttribute('data-pe-long'), true, 'Compact raises Small\'s floor to 6pt, where 78 em no longer fits');
	assert.equal(logged(compactSmall).longEm, 77);
});

test('a language is a name: what else a fence begins with is none', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	const named = { python: 'python', 'c++': 'c++', 'c#': 'c#', 'objective-c': 'objective-c', 'js{1,3}': 'js', '{1,3}': null, 'title="A': null, 'a=b': null, text: null };
	const blocks = Object.keys(named).map((lang) => view.text.appendChild(listing(view.doc, { lang, lines: ['a'] })));
	code.apply(view.contextFor({}));
	assert.deepEqual(blocks.map((block) => block.getAttribute('data-pe-lang')), Object.values(named));
});

test('a title that stands where the fence\'s language should is printed as the title it is', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	const add = (lang, metastring) => {
		const block = view.text.appendChild(listing(view.doc, { lang, lines: ['a'] }));
		// (React's own record of the block, as Docusaurus's components nest: what the fence said is a few steps up)
		if (metastring !== undefined) block.__reactFiber$x1 = { memoizedProps: { className: `language-${lang} theme-code-block` }, return: { memoizedProps: null, return: { memoizedProps: { className: `language-${lang}`, metastring }, return: null } } };
		return block;
	};
	const words = add('title="Two', 'words and more" showLineNumbers');
	const word = add('title="main.py"');
	const single = add("title='It", 'is "so"\'');
	const lost = add('title="Two');
	const open = add('title="Two', 'words');
	const plain = add('js', 'title="Its own"');
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	code.apply(ctx);
	const bar = (block) => (block.firstElementChild.matches('[class*="codeBlockTitle"]') ? block.firstElementChild.textContent : null);
	assert.deepEqual([words, word, single].map(bar), ['Two words and more', 'main.py', 'It is "so"']);
	assert.deepEqual([lost, open, plain].map(bar), [null, null, null], 'no record, a quote that does not end, and a title Docusaurus read itself');
	assert.deepEqual([words, word, single, lost, open].map((block) => block.hasAttribute('data-pe-lang')), [false, false, false, false, false]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a listing that draws upright rules is told how tall their sign is', () => {
	const drawn = (sign) => {
		const view = fakeView();
		layOut(view, MEDIUM);
		const make = view.doc.createElement.bind(view.doc);
		const asked = [];
		if (sign) view.doc.createElement = (name) => (name === 'canvas' ? { getContext: () => ({ set font(value) { asked.push(value); }, measureText: () => sign }) } : make(name));
		const add = (lines, lang = 'text') => view.text.appendChild(listing(view.doc, { lang, lines }));
		const blocks = {
			table: add(['┌───┬───┐', '│ a │ b │', '├───┼───┤', '│ 1 │ 2 │', '└───┴───┘']),
			tree: add(['src', '├── a', '│   └── b', '└── c']),
			double: add(['a = 1', '# ╔══╗', '# ║  ║', '# ╚══╝'], 'python'),
			levels: add(['# ─── one ───', '# ─── two ───'], 'python'),
			one: add(['a │ b', 'c', 'd │ e']),
			apart: add(['│ a', ' │ b']),
			ascii: add(['+---+', '| a |', '+---+']),
		};
		const before = pageText(view.doc);
		const ctx = view.contextFor({});
		code.apply(ctx);
		const told = Object.fromEntries(Object.entries(blocks).map(([name, block]) => [name, block.hasAttribute('data-pe-drawn') ? block.style.getPropertyValue('--pe-code-sign') : null]));
		const level = Object.fromEntries(Object.entries(blocks).map(([name, block]) => [name, Array.from(block.querySelectorAll('.token-line')).flatMap((one, at) => (one.hasAttribute('data-pe-level') ? [at] : []))]));
		const step = ['--pe-code-step', '--pe-code-level'].map((name) => blocks.table.style.getPropertyValue(name));
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
		return { told, asked, level, step };
	};
	const none = { levels: null, one: null, apart: null, ascii: null };
	const menlo = drawn({ width: 602, actualBoundingBoxAscent: 972.7, actualBoundingBoxDescent: 301.7 });
	assert.deepEqual(menlo.told, { table: '1.274', tree: '1.274', double: '1.274', ...none });
	assert.equal(menlo.asked.length, 1, 'one face for all of a page\'s listings: measured once');
	assert.deepEqual([menlo.step, menlo.level.table], [['-0.00200em', ''], [0, 2, 4]], 'the lines made of signs alone take the step of the code\'s face: set closer');
	assert.deepEqual([menlo.level.tree, menlo.level.double, menlo.level.levels], [[], [], []], 'the others hold text');
	const own = drawn({ width: 600, actualBoundingBoxAscent: 1025, actualBoundingBoxDescent: 275 });
	assert.deepEqual([own.told.table, own.step, own.level.table], ['1.3', ['', ''], []], 'a face that holds the signs itself');
	const narrow = drawn({ width: 550, actualBoundingBoxAscent: 900, actualBoundingBoxDescent: 270 });
	assert.deepEqual([narrow.told.table, narrow.step, narrow.level.table], ['1.17', ['', '1.0909'], [0, 2, 4]], 'narrower signs are set larger: spaced out, their rule would be dashed');
	const lost = drawn(null);
	assert.deepEqual(lost.told, { table: '1.2', tree: '1.2', double: '1.2', ...none }, 'where nothing can be measured');
	assert.deepEqual([lost.step, lost.level.table], [['', ''], []]);
});

test('the language legend takes the ground the listing stands on, unless that is the sheet', () => {
	const view = fakeView();
	const { set } = layOut(view, MEDIUM);
	const tinted = listing(view.doc, { lines: ['a'] });
	const box = view.text.appendChild(h(view.doc, 'div', { class: 'tinted' }, tinted));
	set(box, { backgroundColor: 'rgb(255, 243, 205)' });
	const onSheet = view.text.appendChild(listing(view.doc, { lines: ['b'] }));
	const titled = h(view.doc, 'div', {}, listing(view.doc, { lines: ['c'], title: true }));
	set(view.text.appendChild(titled), { backgroundColor: 'rgb(255, 243, 205)' });
	code.apply(view.contextFor({}));
	assert.equal(tinted.style.getPropertyValue('--pe-legend-bg'), 'rgb(255,243,205)');
	assert.equal(onSheet.style.getPropertyValue('--pe-legend-bg'), '');
	assert.equal(titled.firstElementChild.style.getPropertyValue('--pe-legend-bg'), '', 'a title bar names the file: no legend');
});

test('a long listing\'s blank lines are space above the next line, and the lines no cut may fall after are held', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	const text = (from, to) => Array.from({ length: to - from }, (_, at) => `line ${from + at}`);
	const lines = [...text(0, 8), '', ...text(8, 20)];
	const long = view.text.appendChild(listing(view.doc, { lines }));
	const spaces = view.text.appendChild(listing(view.doc, { lines: [...text(0, 8), ' \t ', ...text(8, 20)] }));
	const numbered = view.text.appendChild(listing(view.doc, { lines, from: 0 }));
	const band = view.text.appendChild(listing(view.doc, { lines }));
	for (const at of [7, 8, 9]) band.querySelectorAll('.token-line')[at].setAttribute('class', 'token-line code-block-error-line');
	const short = view.text.appendChild(listing(view.doc, { lines: [...text(0, 5), '', ...text(5, 10)] }));
	const nearly = view.text.appendChild(listing(view.doc, { lines: [...text(0, 5), '', '', ...text(5, 11)] }));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	code.apply(ctx);

	const all = (block) => Array.from(block.querySelectorAll('.token-line'));
	const hidden = (block) => all(block).flatMap((one, at) => (one.getAttribute('data-pe-hide') === 'blank' ? [at] : []));
	const held = (block) => all(block).flatMap((one, at) => (one.hasAttribute('data-pe-hold') ? [at] : []));
	const above = (block) => Object.fromEntries(all(block).flatMap((one, at) => (one.style.getPropertyValue('--pe-above') ? [[at, one.style.getPropertyValue('--pe-above')]] : [])));
	assert.deepEqual([hidden(long), above(long)], [[8], { 9: '1lh' }]);
	assert.deepEqual(held(long), [0, 1, 2, 3, 4, 6, 9, 10, 15, 16, 17, 18, 19]);
	// (of the last five, the three that the settle may open say so: measure/tails.js takes the mark off one of them)
	const soft = (block) => all(block).flatMap((one, at) => (one.getAttribute('data-pe-hold') === 'soft' ? [at] : []));
	assert.deepEqual(soft(long), [15, 16, 17]);
	assert.deepEqual(soft(nearly), [], 'none in a listing that has no place for a cut');
	// (and of the first five, the three that open in a listing taller than a sheet: measure/boxes.js takes the mark off them)
	const early = (block) => all(block).flatMap((one, at) => (one.getAttribute('data-pe-hold') === 'head' ? [at] : []));
	assert.deepEqual(early(long), [2, 3, 4]);
	assert.deepEqual([early(nearly), early(short)], [[], []]);
	assert.deepEqual([hidden(spaces), above(spaces)], [[8], { 9: '1lh' }], 'a line of spaces and tabs is blank');
	assert.deepEqual([hidden(numbered), above(numbered)], [[], {}], 'each blank line has its number');
	assert.deepEqual(held(numbered), held(long));
	assert.deepEqual([hidden(band), above(band)], [[], {}], 'a blank line in a band is part of it');
	assert.deepEqual([hidden(short), held(short), short.hasAttribute('data-pe-short')], [[], [], true], 'ten lines of text: kept whole');
	assert.deepEqual([hidden(nearly), above(nearly), nearly.hasAttribute('data-pe-short')], [[5, 6], { 7: '2lh' }, true]);
	assert.deepEqual(held(nearly), [0, 1, 2, 3, 4, 7, 8, 9, 10, 11], 'eleven lines of text on thirteen: if the settle lets it break, there is no place for a cut');
	assert.deepEqual(logged(view).listings.map(({ blanks }) => blanks).filter(Boolean), [1, 1, 2]);

	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a line left out on paper is no line of its listing', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	const block = view.text.appendChild(listing(view.doc, { lines: [...Array.from({ length: 5 }, () => 'a'), line(40), ...Array.from({ length: 6 }, () => 'b')], from: 0 }));
	block.querySelectorAll('.token-line')[5].setAttribute('data-pe-hide', 'directive');
	code.apply(view.contextFor({}));
	assert.equal(block.hasAttribute('data-pe-short'), true, 'eleven lines are left');
	assert.equal(block.style.getPropertyValue('--pe-code-em'), '2.780', 'the width of the lines that print: one character and a gutter of 2 + 1.6');
	assert.equal(logged(view).listings.at(-1).lines, 11);
});

test('a title bar with no code under it names its language, and nothing else is said of it', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	const bare = view.text.appendChild(h(view.doc, 'div', { class: 'theme-code-block language-python' }, h(view.doc, 'div', { class: 'codeBlockTitle_t1' }, 'file.py')));
	const nothing = view.text.appendChild(h(view.doc, 'div', { class: 'theme-code-block language-python' }));
	const emptied = view.text.appendChild(listing(view.doc, { lines: ['a'], title: true }));
	emptied.querySelector('.token-line').setAttribute('data-pe-hide', 'directive');
	const ctx = view.contextFor({});
	code.apply(ctx);
	assert.equal(bare.getAttribute('data-pe-lang'), 'python');
	assert.equal(bare.style.getPropertyValue('--pe-code-page'), '');
	assert.equal(nothing.hasAttribute('data-pe-lang'), false);
	assert.equal(emptied.getAttribute('data-pe-lang'), 'js', 'a listing whose every line is left out');
	assert.equal(logged(view).size, 8);
	ctx.ledger.restore();
	assert.equal(bare.hasAttribute('data-pe-lang') || bare.hasAttribute('data-pe-short'), false);
});

/** A page of listings in a column of 663 px (Letter), each of one line, as code() leaves it: `page(block)` is the shared size it was told. */
function sizedPage(options = {}) {
	const view = fakeView();
	const { set, box } = layOut(view, MEDIUM);
	const add = (length, width = 663) => {
		const block = view.text.appendChild(listing(view.doc, { lines: [line(length)] }));
		box(block, { width });
		return block;
	};
	return { view, set, box, add, page: (block) => block.style.getPropertyValue('--pe-code-page'), run: () => code.apply(view.contextFor(options)) };
}

test('the listings of a page are told the size they share; one side by side and one that does not print do not count', () => {
	const { view, set, box, add, page, run } = sizedPage();
	const column = [add(20), add(100), add(40, 613)];
	const neediest = add(102);
	const hidden = add(140);
	hidden.checkVisibility = () => false;
	const cells = [listing(view.doc, { lines: [line(20)] }), listing(view.doc, { lines: [line(49)] })];
	const grid = view.text.appendChild(h(view.doc, 'div', {}, ...cells.map((block) => h(view.doc, 'div', {}, block))));
	set(grid, { display: 'grid' });
	box(grid, { width: 663 });
	for (const block of cells) box(block, { width: 329 });
	run();
	assert.equal(logged(view).size, 7.8, '102 characters on 663px');
	assert.deepEqual([...column, neediest].map(page), ['7.8pt', '7.8pt', '7.8pt', '7.8pt']);
	assert.equal(page(hidden), '', 'it is not there');
	assert.deepEqual(cells.map(page), ['7.8pt', ''], 'side by side: the one that fits larger takes the page\'s size, the other fits at 7.71pt');
	assert.equal(grid.hasAttribute('data-pe-stack'), false);
});

test('one listing that needs much less takes the others down to 7.5pt and keeps its own way', () => {
	const small = sizedPage();
	const others = [small.add(20), small.add(102)];
	const outlier = small.add(115);
	small.run();
	assert.deepEqual([...others, outlier].map(small.page), ['7.5pt', '7.5pt', ''], 'the last fits at 6.92pt');

	const long = sizedPage();
	const other = long.add(20);
	const wraps = long.add(140);
	long.run();
	assert.equal(wraps.hasAttribute('data-pe-long'), true);
	assert.deepEqual([other, wraps].map(long.page), ['7.5pt', ''], 'the last wraps at 7.2pt');

	const wrapped = sizedPage({ code: 'wrap' });
	const alone = wrapped.add(102);
	wrapped.run();
	assert.equal(wrapped.page(alone), '', 'where the reader chose wrapped code every listing has the full size');
});

/** Two listings side by side in a grid 600 px wide, each of one line and `width` px wide, at the end of the page's text. */
function pair(view, { set, box }, length, width) {
	const blocks = [listing(view.doc, { lines: [line(length)] }), listing(view.doc, { lines: [line(length)] })];
	const element = h(view.doc, 'div', {}, h(view.doc, 'div', {}, blocks[0]), h(view.doc, 'div', {}, blocks[1]));
	set(element, { display: 'grid' });
	box(element, { width: 600 });
	for (const block of blocks) box(block, { width });
	return view.text.appendChild(element);
}

test('listings side by side are found by their structure, and a grid is stacked when one of its listings would be small', () => {
	const view = fakeView();
	const laid = layOut(view, MEDIUM);
	const { set } = laid;
	const grid = (length, width) => pair(view, laid, length, width);
	const fits = grid(40, 290);
	const helps = grid(67, 290);
	const small = grid(110, 290);
	const wraps = grid(140, 290);
	const mixed = h(view.doc, 'div', {}, h(view.doc, 'div', {}, listing(view.doc, { lines: ['a'] }), h(view.doc, 'p', {}, 'and words')));
	set(view.text.appendChild(mixed), { display: 'grid' });
	const notGrid = view.text.appendChild(h(view.doc, 'div', {}, h(view.doc, 'div', {}, listing(view.doc, { lines: ['a'] }))));
	code.apply(view.contextFor({}));

	assert.equal(helps.hasAttribute('data-pe-codegrid'), true);
	assert.equal(helps.firstElementChild.hasAttribute('data-pe-codecell'), true);
	assert.equal(fits.hasAttribute('data-pe-stack'), false, 'side by side 8pt');
	assert.equal(helps.hasAttribute('data-pe-stack'), true, 'side by side 6pt, stacked 8pt');
	assert.equal(small.hasAttribute('data-pe-stack'), true, 'under 7pt even at full width, but not under 7.5pt in a stack: what does not fit wraps');
	assert.equal(wraps.hasAttribute('data-pe-stack'), true, 'too long for any width: it wraps less at full width');
	assert.equal(mixed.hasAttribute('data-pe-codegrid'), false, 'a cell that holds more than listings');
	assert.equal(notGrid.hasAttribute('data-pe-codegrid'), false);
	assert.deepEqual(logged(view).grids.map((one) => [one.stacked, one.small]), [[false, 0], [true, 2], [true, 2], [true, 2]]);
});

test('what is small side by side follows the text size', () => {
	for (const [size, floor, stacked] of [['8pt', '6pt', false], ['9.2pt', '6.8pt', true]]) {
		const view = fakeView();
		const grid = pair(view, layOut(view, { ...MEDIUM, '--pe-code-size': size, '--pe-code-min': floor }), 44, 290);
		code.apply(view.contextFor({}));
		assert.equal(grid.hasAttribute('data-pe-stack'), stacked, `7.49pt side by side, where the full size is ${size}`);
	}
});

test('a wrapped line gets its hook in both densities: the listing\'s own padding is read', () => {
	for (const [density, padding] of [['regular', 8], ['compact', 16 / 3]]) {
		const view = fakeView();
		const { set, box } = layOut(view, MEDIUM);
		const block = view.text.appendChild(listing(view.doc, { lines: ['a', line(200), 'c'] }));
		const lines = block.querySelectorAll('.token-line');
		const codeElement = block.querySelector('code');
		set(codeElement, { paddingTop: `${padding}px`, paddingBottom: `${padding}px`, fontSize: '8px' });
		set(lines[0], { lineHeight: '13px' });
		box(codeElement, { height: 4 * 13 + 2 * padding });
		[13, 26, 13].forEach((height, at) => box(lines[at], { height }));
		const still = view.text.appendChild(listing(view.doc, { lines: ['d', 'e', 'f'] }));
		const stillCode = still.querySelector('code');
		set(stillCode, { paddingTop: `${padding}px`, paddingBottom: `${padding}px` });
		set(still.querySelector('.token-line'), { lineHeight: '13px' });
		box(stillCode, { height: 3 * 13 + 2 * padding });
		code.apply(view.contextFor({ density }));
		assert.deepEqual(Array.from(lines, (one) => one.hasAttribute('data-pe-wraps')), [false, true, false], density);
		assert.equal(still.querySelectorAll('[data-pe-wraps]').length, 0, `${density}: no line wraps`);
		const entry = logged(view).listings.find((one) => one.wrapped);
		assert.equal(entry.pt, 6, `${density}: the size it is set at, in pt`);
	}
});

test('the turned rows of a line hang under the words of the comment that ends it, else one step in from its first letter', () => {
	const at = (columns, text, note = null, stop = 1) => hangOf(text, note, columns, stop);
	assert.equal(at(100, `${' '.repeat(16)}call(one, two)`), 18, 'a step of two columns: the hook stands in it');
	assert.equal(at(100, 'call(one, two)'), 2);
	assert.equal(at(100, `${' '.repeat(16)}call() # words`, 25), 25, 'under the words of the comment');
	assert.equal(at(100, '#words', 1), 2, 'the hook has its room');
	assert.equal(at(100, `${' '.repeat(16)}call()`, 76), 76, 'as long as 24 columns are left there');
	assert.equal(at(100, `${' '.repeat(16)}call()`, 77), 18, 'a comment that starts at the end of the row: under the code');
	assert.equal(at(100, `${' '.repeat(80)}call()`, 90), 2, 'a line that starts there too: at the edge');
	assert.equal(at(0, 'call()'), 2, 'a listing whose width is not known');
	assert.equal(at(100, `${' '.repeat(8)}call()`, null, 8), 16, 'a line with a tab hangs by whole tab stops');
	assert.equal(at(100, 'call()', null, 8), 8);
	assert.equal(at(100, `${' '.repeat(8)}call() // words`, 18, 8), 24);
	assert.equal(at(98, `print(all()) ${' '.repeat(21)}# ${line(61)}`, 36), 36, 'a word of 61 letters fits there');
	assert.equal(at(96, `print(all()) ${' '.repeat(21)}# ${line(61)}`, 36), 2, 'one column less: it would be cut, and it fits a row further left');
	assert.equal(at(96, `${line(33)} # ${line(140)}`, 36), 36, 'one that no row holds is cut wherever it hangs');
	assert.equal(at(96, `${line(65)}${' '.repeat(3)}# words`, 70), 70, 'the words before the comment do not hang');
	assert.equal(at(96, `${' '.repeat(16)}url = '${line(140)}'`), 18);
});

/** A listing of one short line and `line`, 600px wide, whose second line has wrapped; the parts of the line are [kind, text] words. */
function turned(view, laid, words, { from = null, lang = 'js' } = {}) {
	const block = view.text.appendChild(listing(view.doc, { lang, lines: ['a', 'b'], from }));
	const [, long] = block.querySelectorAll('.token-line');
	for (const node of long.childNodes.slice(from === null ? 0 : 1)) long.removeChild(node);
	for (const [kind, text] of words) long.appendChild(h(view.doc, 'span', { class: `token ${kind}` }, text));
	long.appendChild(view.doc.createTextNode('\n'));
	const codeElement = block.querySelector('code');
	laid.set(codeElement, { fontSize: '10px', paddingLeft: '0px', paddingRight: '0px' });
	laid.set(block.querySelector('.token-line'), { lineHeight: '13px' });
	laid.box(codeElement, { width: 600, height: 3 * 13 });
	laid.box(block.querySelector('.token-line'), { height: 13 });
	laid.box(long, { height: 26 });
	return long;
}

test('a line that wraps is told where its turned rows hang: the comment is found by the highlighter\'s words', () => {
	const view = fakeView();
	const laid = layOut(view, MEDIUM);
	const pad = (n) => ' '.repeat(n);
	const hangs = {
		beside: turned(view, laid, [['plain', `${pad(8)}pop()${pad(7)}`], ['comment', `# ${prose(90)}`]]),
		alone: turned(view, laid, [['plain', pad(4)], ['comment', `// ${prose(110)}`]]),
		pieces: turned(view, laid, [['plain', pad(4)], ['doc-comment comment', ' * '], ['doc-comment comment keyword', '@param'], ['doc-comment comment', ` ${prose(110)}`]]),
		inside: turned(view, laid, [['plain', `${pad(4)}call(`], ['comment', '/* one */'], ['plain', ` ${prose(100)})`]]),
		none: turned(view, laid, [['plain', `${pad(12)}${prose(110)}`]]),
		edge: turned(view, laid, [['plain', prose(110)]]),
		late: turned(view, laid, [['plain', `${pad(4)}${prose(80)} `], ['comment', `# ${prose(40)}`]]),
		tabbed: turned(view, laid, [['plain', `\t${line(110)}`]]),
		note: turned(view, laid, [['plain', '\tpop() '], ['comment', `// ${prose(110)}`]]),
	};
	const ctx = view.contextFor({});
	const before = pageText(view.doc);
	code.apply(ctx);
	assert.ok(Object.values(hangs).every((one) => one.hasAttribute('data-pe-wraps')));
	assert.deepEqual(Object.fromEntries(Object.entries(hangs).map(([name, one]) => [name, one.style.getPropertyValue('--pe-hang')])), {
		beside: '22ch',
		alone: '7ch',
		pieces: '7ch',
		inside: '6ch',
		none: '14ch',
		edge: '',
		late: '6ch',
		tabbed: '16ch',
		note: '24ch',
	}, 'nothing is written where the stylesheet\'s own indent is the right one');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the room of a numbered listing is what its gutter leaves', () => {
	const words = (at) => [['plain', `${' '.repeat(4)}${prose(at - 5)} `], ['comment', `# ${prose(80)}`]];
	const view = fakeView();
	const laid = layOut(view, MEDIUM);
	const plain = turned(view, laid, words(73));
	const numbered = turned(view, laid, words(73), { from: 0 });
	code.apply(view.contextFor({}));
	assert.equal(plain.style.getPropertyValue('--pe-hang'), '75ch', '100 columns, 25 of them left');
	assert.equal(numbered.style.getPropertyValue('--pe-hang'), '6ch', 'a digit and the gap after it take 2.6 of them');
});

test('a listing that wraps is told the width of a line that misses its row by less than a twentieth', () => {
	const near = (lengths, { width = 663, size, options = {} } = {}) => {
		const view = fakeView();
		const laid = layOut(view, { ...MEDIUM, ...(size ? { '--pe-code-size': size } : {}) });
		const block = view.text.appendChild(listing(view.doc, { lines: lengths.map(line) }));
		laid.box(block, { width });
		code.apply(view.contextFor(options));
		return [block.hasAttribute('data-pe-long'), block.style.getPropertyValue('--pe-near-em')];
	};
	assert.deepEqual(near([140, 40, 110]), [true, ''], '110 columns fit at 7.2pt');
	assert.deepEqual(near([140, 112]), [true, '67.220'], '112 fit at 7.1');
	assert.deepEqual(near([140, 112, 115, 113]), [true, '69.020'], '115 at 6.9: the longest of those that are near');
	assert.deepEqual(near([140, 112, 117]), [true, '67.220'], '117 would need 6.8, more than a twentieth less');
	assert.deepEqual(near([140, 120]), [true, '']);
	assert.deepEqual(near([112, 40]), [false, ''], 'a listing that fits by itself has nothing to be told');
	assert.deepEqual(near([140, 112], { options: { code: 'wrap' } }), [true, ''], 'where the reader chose wrapped code every listing has the full size');
});

/** A result table whose columns hold so many letters, drawn with box characters: 1 + the sum of (n + 3) columns wide. */
function drawnTable(widths) {
	const rule = (left, joint, right) => `${left}${widths.map((n) => '─'.repeat(n + 2)).join(joint)}${right}`;
	const row = (word) => `│${widths.map((n) => ` ${prose(n - 4).padStart(n - 1)}${word} `).join('│')}│`;
	return [rule('┌', '┬', '┐'), row('a'), rule('├', '┼', '┤'), row('b'), row('c'), rule('└', '┴', '┘'), '(2 rows)'];
}
/** The same in the signs of a keyboard; and as psql writes it, open at the sides. */
const typedTable = (widths) => drawnTable(widths).map((one) => one.replace(/─/g, '-').replace(/│/g, '|').replace(/[┌┬┐├┼┤└┴┘]/g, '+'));
const openTable = (widths) => typedTable(widths).slice(1).filter((_, at) => at !== 4).map((one) => (/^[|+]/.test(one) ? one.slice(1, -1) : one));
/** A picture made of signs, `n` columns wide. */
const signs = (n) => Array.from({ length: 9 }, (_, at) => `${' '.repeat(at)}/${(at % 2 ? '- ' : '| ').repeat(n / 2).slice(0, n - at - 5)} [${at}]`);

test('a drawing too wide for the floor is set smaller and not torn, as long as 4.8pt hold it on both papers', () => {
	const told = (lines, { width = 663, options = {}, tokens = MEDIUM, lang = 'text' } = {}) => {
		const view = fakeView();
		const laid = layOut(view, tokens);
		const block = view.text.appendChild(listing(view.doc, { lang, lines }));
		laid.box(block, { width });
		const before = pageText(view.doc);
		const ctx = view.contextFor({ paper: 'letter', ...options });
		code.apply(ctx);
		const said = [block.hasAttribute('data-pe-long'), block.style.getPropertyValue('--pe-code-min')];
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
		return said;
	};
	const wide = [30, 50, 40, 17]; // 150 columns
	assert.equal(drawnTable(wide)[1].length, 150);
	const small = [false, '4.8pt'];
	const torn = [true, ''];
	assert.deepEqual([drawnTable, typedTable, openTable].map((make) => told(make(wide))), [small, small, small]);
	assert.deepEqual(told(signs(137)), small, 'a picture made of signs');
	assert.deepEqual(told(drawnTable([30, 50, 40, 30])), torn, '163 columns: 4.88pt on Letter, 4.7 on A4');
	assert.deepEqual(told(drawnTable([30, 50, 40, 30]), { width: 641, options: { paper: 'a4' } }), torn, 'and the same is said on A4');
	assert.deepEqual(told(drawnTable(wide), { width: 641, options: { paper: 'a4' } }), small);
	assert.deepEqual(told(drawnTable(wide), { width: 621 }), torn, 'in a box with sides of its own the room is less');
	assert.deepEqual(told(drawnTable([30, 40, 40, 17]), { width: 621 }), small);
	assert.deepEqual(told(drawnTable([30, 30, 25, 17])), [false, ''], 'one that fits at the floor is told nothing');

	assert.deepEqual(told([prose(140), prose(150)]), torn, 'text');
	assert.deepEqual(told([`# ${'='.repeat(140)}`, '# words', `# ${'='.repeat(140)}`, 'a = 1', 'b = 2', 'c = 3'], { lang: 'python' }), torn, 'code under a drawn rule');
	assert.deepEqual(told([...drawnTable(wide), prose(150)]), torn, 'a long line of text beside it wraps either way');
	assert.deepEqual(told(['-'.repeat(150)]), torn, 'one line is no drawing');
	assert.deepEqual(told([`type A = ${line(130)}`, `  | '${line(130)}'`, `  | '${line(128)}'`], { lang: 'ts' }), torn, 'one upright sign over another is a kind of code');

	assert.deepEqual(told(drawnTable(wide), { options: { code: 'wrap' } }), torn, 'where the reader chose wrapped code');
	const large = { ...MEDIUM, '--pe-code-size': '9.2pt', '--pe-code-min': '6.8pt' };
	assert.deepEqual(told(drawnTable([30, 30, 25, 17]), { tokens: large, options: { size: 'l' } }), small, 'the least a drawing is set in is the same for every text size');
});

test('a drawing in a stack keeps its lines too', () => {
	const view = fakeView();
	const laid = layOut(view, MEDIUM);
	const blocks = [drawnTable([30, 40, 24]), ['a']].map((lines) => listing(view.doc, { lang: 'text', lines }));
	const element = view.text.appendChild(h(view.doc, 'div', {}, ...blocks.map((block) => h(view.doc, 'div', {}, block))));
	laid.set(element, { display: 'grid' });
	laid.box(element, { width: 600 });
	for (const block of blocks) laid.box(block, { width: 290 });
	code.apply(view.contextFor({}));
	assert.equal(element.hasAttribute('data-pe-stack'), true);
	assert.deepEqual(blocks.map((block) => [block.hasAttribute('data-pe-long'), block.style.getPropertyValue('--pe-code-min')]), [[false, '4.8pt'], [false, '']], '104 columns on 600px: 6.9pt');
	assert.deepEqual(logged(view).listings.slice(-2).map((one) => one.least), [4.8, undefined]);
});

test('a listing in a stack wraps when it needs less than 7.5pt there, and is told of a near line as any other', () => {
	for (const [length, long, told] of [[95, false, ''], [100, true, '60.020'], [110, true, '']]) {
		const view = fakeView();
		const grid = pair(view, layOut(view, MEDIUM), length, 290);
		code.apply(view.contextFor({}));
		assert.equal(grid.hasAttribute('data-pe-stack'), true);
		for (const block of grid.querySelectorAll('.theme-code-block')) {
			assert.deepEqual([block.hasAttribute('data-pe-long'), block.style.getPropertyValue('--pe-near-em')], [long, told], `${length} characters on 600px`);
		}
	}
});

test('a ruler that cannot be read is taken out of the page before the failure goes on', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	view.text.appendChild(listing(view.doc, { lines: ['a'] }));
	const prototype = Object.getPrototypeOf(view.doc.body);
	prototype.getBoundingClientRect = () => {
		throw new Error('no layout');
	};
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	assert.throws(() => code.apply(ctx), /no layout/);
	assert.equal(view.doc.body.querySelectorAll('[data-pe-gen]').length, 0, 'the rulers are taken back in finally');
	assert.equal(ctx.ledger.size, 0, 'and so are their entries');
	assert.equal(pageText(view.doc), before);
});

test('the log names each listing with what was decided, and the page comes back to the letter', () => {
	const view = fakeView();
	layOut(view, MEDIUM);
	view.text.appendChild(listing(view.doc, { lines: ['a', 'b'], from: 0 }));
	view.text.appendChild(listing(view.doc, { lines: [line(130)] }));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	code.apply(ctx);
	assert.equal(view.doc.body.querySelectorAll('[data-pe-gen]').length, 0, 'no ruler or probe is left in the page');
	const { listings } = logged(view);
	assert.equal(listings.length, 3, 'the page\'s own listing and the two added');
	assert.ok(listings.every((entry) => typeof entry.el === 'string' && entry.el.length > 0));
	assert.deepEqual(listings.slice(1).map(({ lines, whole, digits, long }) => ({ lines, whole, digits, long })), [
		{ lines: 2, whole: true, digits: 1, long: undefined },
		{ lines: 1, whole: true, digits: undefined, long: true },
	]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the stylesheet agrees: no rule counts a listing\'s lines, and the numbers both sides reckon with are the same', () => {
	const css = readFileSync(new URL('../../../css/print/_code.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const rules = (part) => css.split('}').filter((rule) => rule.includes(part));
	assert.deepEqual(rules('.token-line').filter((rule) => /nth-/.test(rule)), [], 'a line put in or left out would move every line counted');
	assert.equal(rules('.token-line[data-pe-hold]').length, 1);
	assert.ok(rules('.token-line').filter((rule) => /margin(-top)?: var\(--pe-above, 0\)/.test(rule)).length === 2, 'the space above a line, on a plain line and on a marked one (whose margin is set whole)');
	const fit = rules("[data-pe-code='fit'] .theme-code-block pre code")[0];
	assert.match(fit, /100cqw - 10pt - var\(--pe-edge, 8pt\)/, 'SIDE_PT and the edge');
	assert.match(fit, /var\(--pe-code-page, var\(--pe-code-size\)\)/);
	assert.match(rules('[data-pe-stack] .theme-code-block')[0], /--pe-code-min: calc\(0\.9375 \* var\(--pe-code-size\)\)/, 'PAGE_LEAST');
	assert.match(rules('[data-pe-numbered]')[0], /var\(--pe-digits, 2\) \* 1ch \+ 1\.6ch/, 'GUTTER_GAP');
	assert.match(rules('.theme-code-block pre code')[0], /tab-size: 8;/, 'TAB_STOP');
	const wraps = rules("[data-pe-code='fit'] .theme-code-block[data-pe-long] pre code")[0];
	assert.match(wraps, /clamp\(calc\(0\.95 \* var\(--pe-code-wrap\)\), calc\(\(100cqw - 10pt - var\(--pe-edge, 8pt\)\) \/ var\(--pe-near-em, 1\)\), var\(--pe-code-wrap\)\)/, 'NEAR, and the size of a listing that wraps where no line is near');
	assert.match(rules('[data-pe-stack] .theme-code-block')[0], /--pe-code-wrap: var\(--pe-code-min\)/, 'a listing in a stack wraps at PAGE_LEAST');
	assert.match(rules('.token-line[data-pe-tabs]')[0], /--pe-hang: 8ch/, 'TAB_STOP');
	const hung = rules('var(--pe-hang');
	assert.ok(hung.length >= 4 && hung.every((rule) => !/var\(--pe-hang(?!, 2ch\))/.test(rule)), 'STEP, wherever the hang is read');
	assert.match(rules('.token-line[data-pe-wraps] {')[0], /text-wrap-style: pretty/, 'the last row of a turned line is not one short word');
	const [drawn] = rules('.theme-code-block[data-pe-drawn] pre code');
	assert.match(drawn, /line-height: min\(round\(nearest, calc\(var\(--pe-code-leading\) \* 1em\), 1px\), round\(down, calc\(var\(--pe-code-sign\) \* 1em - 0\.1px\), 1px\)\)/, 'lines no further apart than the sign is tall, and never further than any listing\'s');
	assert.equal(rules('--pe-code-sign').length, 1, 'no other listing asks for the sign');
	const [level] = rules('.token-line[data-pe-level]');
	assert.match(level, /font-size: calc\(var\(--pe-code-level, 1\) \* 1em\)/);
	assert.match(level, /letter-spacing: var\(--pe-code-step, normal\)/);
});

/** The declarations the stylesheet's listing rules give a selector, comments out, as one text. `under`: what the root carries. */
function listingRule(selector, under = '[data-pe]') {
	const css = readFileSync(new URL('../../../css/print/_code.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	return css.split('}').map((one) => one.split('{')).filter(([head]) => head.trim() === `html${under} ${selector}`).map(([, body]) => body).join(';');
}
const LABEL = '.theme-code-block[data-pe-lang]::before';
const LEGEND = ".theme-code-block[data-pe-lang]:not(:has([class*='codeBlockTitle']))::before";

test('a listing cut by a sheet has one frame, open at the cut, and its label does not move', () => {
	assert.match(listingRule('.theme-code-block'), /[^-]box-decoration-break: slice;/);
	assert.match(listingRule('.theme-code-block pre code'), /[^-]box-decoration-break: clone;/, 'the space inside the frame is said again at the cut');
	assert.match(listingRule(LEGEND), /margin: -\dpx 0 0;/);
	for (const label of [listingRule(LABEL), listingRule(LEGEND)]) assert.doesNotMatch(label, /(^|[\s;])top:/, 'Chrome reckons a `top` from 1px too high in a box that is cut');
	assert.equal(listingRule('.theme-code-block[data-pe-lang]::after'), '');
});

test('a language label on the frame leaves the rule whole where its listing opens a sheet', () => {
	const label = listingRule(LEGEND);
	const px = (pattern) => Number(pattern.exec(label)[1]);
	const rise = px(/margin: -(\d+)px 0 0;/);
	const [height, line] = [px(/height: (\d+)px;/), px(/line-height: (\d+)px;/)];
	assert.equal(px(/ 0 (\d+)px \/ 100% 1px no-repeat;/), rise - 1, 'the one open row lies on the frame\'s rule, which stands right above the box\'s place in the flow');
	assert.ok(rise - 1 <= 2, 'less room above the frame than the 2pt (2.67px) of a listing in a cell or after a forced break: there the label is not cut from its place');
	assert.match(label, /align-content: unsafe end;/, 'the line stands at the end of a box lower than itself, but for a box the sheet has cut');
	assert.equal(line - height, 3, 'so it stands that much lower on the next sheet, clear of the rule');
	assert.match(label, /[^-]box-decoration-break: clone;/, 'and the open row is drawn anew there, under the rule');
	assert.match(label, /--pe-row: var\(--pe-code-bg\);/, 'on the listing\'s own fill it is not seen');
	assert.match(listingRule(LEGEND, "[data-pe][data-pe-ink='gray']"), /--pe-row: var\(--pe-legend-bg, var\(--pe-sheet\)\);/, 'the ink saver takes the fill away');
});

test('in a title bar the language stands on the title\'s own line', () => {
	const title = listingRule(".theme-code-block :where(div):not(:not([class*='codeBlockTitle']))");
	const [, size, leading] = /font: 600 ([\d.]+)pt\/([\d.]+) /.exec(title);
	const [, inset] = /padding: ([\d.]+)pt /.exec(title);
	const label = listingRule(LABEL);
	assert.ok(label.includes(`margin: ${inset}pt `), 'as much above it as above the title');
	assert.ok(label.includes(`line-height: calc(${leading} * ${size}pt);`), 'and a line as tall: one baseline');
	assert.match(label, /float: right;/, 'a long title turns beside it');
	// (placed where it floats: a float alone is written before the line beside it, and the bar was copied out as `SQL Query`)
	assert.match(label, /position: relative;/);
	assert.doesNotMatch(label, /position: (?:absolute|fixed)/);
});

test('what is set as a listing and ends a table\'s cell leaves no more room under it than over it', () => {
	const over = (block) => /margin: ([\d.]+pt) 0 var\(--pe-gap\) !important;/.exec(listingRule(block))[1];
	// (the list of what a plain <pre> is not stands in an :is(), which a site's build leaves as it is: print-css-built.test.mjs)
	const plain = ".theme-doc-markdown pre:not(:is(.theme-code-block pre, [class*='printCopy_'], [data-pe-gen] pre))";
	assert.equal(listingRule('.theme-doc-markdown td > pre:last-child').trim(), `margin-bottom: ${over(plain)} !important;`);
	assert.equal(listingRule('.theme-doc-markdown td > .theme-code-block:last-child').trim(), `margin-bottom: ${over('.theme-code-block')} !important;`);
});
