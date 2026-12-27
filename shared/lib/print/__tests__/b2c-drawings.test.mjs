/**
 * b2c-drawings.test.mjs: attacks on what ../fit/code.js does for a listing that draws (a result table with side
 * rules, a tree of folders): which of its lines are taken for a level rule and given the step of their own face
 * (data-pe-level), which listings have their lines set closer for it (data-pe-drawn), and which are set smaller and
 * not wrapped (--pe-code-min on the listing). Six of the cases showed a fault when they were written (a row of empty
 * cells taken for a level rule, a log or sums taken for a drawing, data with few letters) and hold since the engine
 * was cured of it; the others are attacks that found nothing. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   The page lays nothing out: tell() hands each element the computed style a browser would give it, and says how
 *   tall and how wide the face of the box-drawing signs draws them (`sign`, at 1000px). All words are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import code from '../fit/code.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The stylesheet's tokens on the root for Medium in Regular. */
const MEDIUM = Object.freeze({ '--pe-code-size': '8pt', '--pe-code-min': '6pt', '--pe-sheet': 'rgb(255, 255, 255)' });
/** The face that draws the signs on this Mac, and one that steps by 0.55 em. */
const WIDER = Object.freeze({ width: 602, actualBoundingBoxAscent: 972.7, actualBoundingBoxDescent: 301.7 });
const NARROWER = Object.freeze({ width: 550, actualBoundingBoxAscent: 900, actualBoundingBoxDescent: 270 });

/** A listing as Docusaurus writes it, of plain lines. */
function listing(doc, lines, lang) {
	const inner = h(doc, 'code', {}, lines.map((line) => h(doc, 'span', { class: 'token-line' }, line, '\n')));
	return h(doc, 'div', { class: `theme-code-block language-${lang}` }, h(doc, 'div', { class: 'codeBlockContent_c1' }, h(doc, 'pre', {}, inner)));
}

/** What the rule tells one listing alone on a page, in a column of `width` px: its marks, by name. */
function tell(lines, { sign = WIDER, width = 663, lang = 'text', options = {} } = {}) {
	const view = fakeView();
	const base = { display: 'block', zoom: '1', fontSize: '16px', lineHeight: '20px', paddingTop: '0px', paddingBottom: '0px', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)' };
	view.win.getComputedStyle = (element) => ({ ...base, getPropertyValue: (name) => (element === view.doc.documentElement && MEDIUM[name]) || '' });
	Object.getPrototypeOf(view.doc.body).getBoundingClientRect = function boxOf() {
		const wide = /left:-99999px/.test(this.getAttribute('style') || '') ? this.textContent.length * 60 : 0;
		return { left: 0, top: 0, right: wide, bottom: 0, width: wide, height: 0 };
	};
	const make = view.doc.createElement.bind(view.doc);
	view.doc.createElement = (name) => (name === 'canvas' ? { getContext: () => ({ measureText: () => sign }) } : make(name));
	const block = view.text.appendChild(listing(view.doc, lines, lang));
	block.getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: 0, width, height: 0 });
	const before = pageText(view.doc);
	const ctx = view.contextFor({ paper: 'letter', ...options });
	code.apply(ctx);
	const told = {
		drawn: block.hasAttribute('data-pe-drawn'),
		level: Array.from(block.querySelectorAll('.token-line')).flatMap((one, at) => (one.hasAttribute('data-pe-level') ? [at] : [])),
		smaller: block.style.getPropertyValue('--pe-code-min') !== '',
		wraps: block.hasAttribute('data-pe-long'),
	};
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before, 'the page comes back to the letter');
	return told;
}

const rule = (widths, [left, joint, right]) => left + widths.map((n) => '\u2500'.repeat(n + 2)).join(joint) + right;
const row = (widths, words) => `\u2502${widths.map((n, at) => ` ${(words[at] || '').padEnd(n)} `).join('\u2502')}\u2502`;
/** A drawn table, one row of it without a word. */
const withEmptyRow = (widths) => [
	rule(widths, '\u250c\u252c\u2510'), row(widths, ['one', 'two']), rule(widths, '\u251c\u253c\u2524'),
	row(widths, ['a', 'b']), row(widths, []), row(widths, ['c', 'd']), rule(widths, '\u2514\u2534\u2518'),
];

/** Whether the stylesheet gives the blanks of a marked line their own step back: then a line with blanks may be marked. */
const blanksKeepTheirStep = () => {
	const css = readFileSync(new URL('../../../css/print/_code.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	return /\.token-line\[data-pe-level\]\s*\{[^}]*word-spacing/.test(css);
};

test('a row whose cells are all empty is a row of its table: its blanks keep the step of the code', () => {
	for (const [widths, sign] of [[[3, 3], WIDER], [[40, 60], NARROWER]]) {
		const { level } = tell(withEmptyRow(widths), { sign });
		assert.ok(!level.includes(4) || blanksKeepTheirStep(), `marked: ${level}`);
	}
});

test('and so do the blanks before the level rules of an indented table', () => {
	const { level } = tell(withEmptyRow([12, 12]).map((line) => ' '.repeat(8) + line), { sign: NARROWER });
	assert.ok(!level.includes(0) || blanksKeepTheirStep(), `marked: ${level}`);
});

test('and those between the bare branches of a tree', () => {
	const { level } = tell(['src', '\u251c\u2500\u2500 a', '\u2502   \u2502', '\u2502   \u2514\u2500\u2500 b', '\u2514\u2500\u2500 c']);
	assert.ok(!level.includes(2) || blanksKeepTheirStep(), `marked: ${level}`);
});

test('the level rules of a table are found, whatever they are made of', () => {
	assert.deepEqual(tell(withEmptyRow([3, 3])).level.filter((at) => at !== 4), [0, 2, 6]);
	assert.deepEqual(tell(['\u2554\u2550\u2550\u2566\u2550\u2550\u2557', '\u2551 a\u2551 b\u2551', '\u255a\u2550\u2550\u2569\u2550\u2550\u255d']).level, [0, 2], 'double rules');
	assert.deepEqual(tell(['\u256d\u2500\u2500\u256e', '\u2502 a\u2502', '\u2570\u2500\u2500\u256f']).level, [0, 2], 'round corners');
	assert.deepEqual(tell(['\u250c\u2500\u2500\u2510', '\u2502 a\u2502', '\u2514\u2500\u2500\u2518'], { sign: { ...WIDER, width: 600 } }).level, [], 'a face that steps as the code does: nothing to do');
});

const words = 'some words of a message that goes on and says what was done and to what and how long it took and why it was done '.repeat(2);

test('a log whose fields stand between two strokes is text: it wraps, and is not set in 5pt', () => {
	const lines = Array.from({ length: 6 }, (_, at) => `2026-01-0${at + 1} 10:00:0${at}.123 | INFO     | shop.orders:close:${40 + at} - ${words}`.slice(0, 150 - at));
	assert.deepEqual(tell(lines), { drawn: false, level: [], smaller: false, wraps: true });
});

test('long lines of code with their plus signs in the same columns are code: they wrap', () => {
	const lines = Array.from({ length: 4 }, (_, i) => `out[${i}] = ${Array.from({ length: 8 }, (_, k) => `a[${i}][${k}] * b[${k}]`).join(' + ')};`);
	assert.ok(lines.every((one) => one.length > 125 && one.length < 158));
	assert.deepEqual(tell(lines, { lang: 'c' }), { drawn: false, level: [], smaller: false, wraps: true });
});

test('lines of data with few letters are code too: they wrap', () => {
	const board = (name, cells) => `${name} = [${Array.from({ length: 7 }, () => `[${cells.map((one) => `"${one}"`).join(',')}]`).join(',')}]`;
	assert.deepEqual(tell([board('board', ['1', '.', '.', '4']), board('other', ['1', '2', '.', '4'])], { lang: 'python' }), { drawn: false, level: [], smaller: false, wraps: true });
});

test('text with a stroke or two in it is no drawing: a service\'s log, a union of types, a shell\'s pipes', () => {
	const text = { drawn: false, level: [], smaller: false, wraps: true };
	assert.deepEqual(tell(Array.from({ length: 6 }, (_, at) => `web_1  | ${at} ${words}`.slice(0, 150))), text, 'one stroke over another');
	assert.deepEqual(tell(['type A =', ...Array.from({ length: 5 }, (_, at) => `  | { kind: '${at}'; words: '${words.slice(0, 110)}' }`)], { lang: 'ts' }), text);
	assert.deepEqual(tell(Array.from({ length: 4 }, (_, at) => `cat ${'dir/'.repeat(at * 3 + 8)}file.txt | grep ${'word'.repeat(at + 9)} | sort | uniq -c | sort -rn | head -n ${at}`), { lang: 'bash' }), text);
	assert.deepEqual(tell([`board = [${Array.from({ length: 9 }, () => '["1",".",".","4"]').join(',')}]`, `other = [${Array.from({ length: 9 }, () => '["1","2",".","4"]').join(',')}]`], { lang: 'python', width: 663 }).drawn, false);
});
