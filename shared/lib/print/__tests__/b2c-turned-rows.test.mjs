/**
 * b2c-turned-rows.test.mjs: attacks on where the turned rows of a long line of code hang (../fit/code.js, hangOf)
 * and on the size a listing gives up for a line that just misses its row (nearEm). Two of the cases showed a fault
 * when they were written (a long comment in a narrow strip, blanks at a line's end) and hold since the engine was
 * cured of it; the other is an attack that found nothing. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   rows() breaks a line at its spaces as a browser does, a word at a time: it is the count of rows a hang gives.
 *   near() is the rule on a page that lays nothing out, one listing in a column of 663px. All words are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import code, { hangOf } from '../fit/code.js';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** What a row holds at 7.2pt in the column of a Letter sheet. */
const COLUMNS = 110;
/** The room a turned row must have, and the least a row is set in (code.js, HANG_ROOM and STEP). */
const [ROOM, STEP] = [24, 2];

/** How many rows a line takes when its turned rows hang at `hang`; a word no row holds is cut. */
function rows(text, columns, hang) {
	let count = 1;
	let at = 0;
	for (const word of text.match(/^\s*\S+|\s+\S+/g)) {
		if (at + word.length <= columns) {
			at += word.length;
			continue;
		}
		count += 1;
		at = hang + word.trim().length;
		while (at > columns) {
			count += 1;
			at = hang + at - columns;
		}
	}
	return count;
}

const comment = (n) => 'some words of a comment that goes on and says what the line does and why it does so here and not there '.repeat(6).slice(0, n).trim();

test('a long comment beside the code takes at most twice the rows it took under it', () => {
	for (const [at, letters] of [[60, 120], [60, 200], [70, 200], [80, 120], [83, 120], [83, 200]]) {
		const text = `${'call(one, two, three); '.repeat(5).slice(0, at - 1)} // ${comment(letters)}`;
		const hang = hangOf(text, at + 3, COLUMNS);
		const [now, before] = [rows(text, COLUMNS, hang), rows(text, COLUMNS, STEP)];
		assert.ok(now <= 2 * before, `${letters} letters from column ${at}: ${now} rows, ${before} before`);
	}
});

test('blanks at the end of a line ask for no room', () => {
	const near = (lines) => {
		const view = fakeView();
		const tokens = { '--pe-code-size': '8pt', '--pe-code-min': '6pt' };
		const base = { display: 'block', zoom: '1', fontSize: '16px', lineHeight: '20px', paddingTop: '0px', paddingBottom: '0px', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)' };
		view.win.getComputedStyle = (element) => ({ ...base, getPropertyValue: (name) => (element === view.doc.documentElement && tokens[name]) || '' });
		Object.getPrototypeOf(view.doc.body).getBoundingClientRect = function boxOf() {
			const wide = /left:-99999px/.test(this.getAttribute('style') || '') ? this.textContent.length * 60 : 0;
			return { left: 0, top: 0, right: wide, bottom: 0, width: wide, height: 0 };
		};
		const inner = h(view.doc, 'code', {}, lines.map((line) => h(view.doc, 'span', { class: 'token-line' }, line, '\n')));
		const block = view.text.appendChild(h(view.doc, 'div', { class: 'theme-code-block language-js' }, h(view.doc, 'pre', {}, inner)));
		block.getBoundingClientRect = () => ({ left: 0, top: 0, right: 663, bottom: 0, width: 663, height: 0 });
		code.apply(view.contextFor({}));
		return block.style.getPropertyValue('--pe-near-em');
	};
	const long = 'x'.repeat(140);
	assert.equal(near([long, 'x'.repeat(108)]), '', '108 columns fit at 7.2pt');
	assert.equal(near([long, 'x'.repeat(108) + ' '.repeat(5)]), '', 'and so they do with five blanks after them');
});

test('what hangOf promises, on 4000 random lines', () => {
	let state = 5;
	const next = (below) => {
		state = (state * 1103515245 + 12345) % 2147483648;
		return Math.floor((state / 2147483648) * below);
	};
	const some = (n, longest) => Array.from({ length: n }, () => 'x'.repeat(1 + next(longest))).join(' ');
	for (let round = 0; round < 4000; round += 1) {
		const columns = 20 + next(120);
		const indent = ' '.repeat(next(5) * 4);
		const stop = next(4) === 0 ? 8 : 1;
		const before = `${indent}${some(1 + next(8), 12)} `;
		const text = `${before}# ${some(4 + next(30), next(10) === 0 ? 90 : 12)}`;
		const note = next(3) === 0 ? null : before.length + 2;
		const hang = hangOf(text, note, columns, stop);
		const said = JSON.stringify({ columns, note, stop, hang, indent: indent.length });
		const least = Math.ceil(STEP / stop) * stop;
		assert.equal(hang % stop, 0, `whole stops: ${said}`);
		assert.ok(hang >= least, `the hook has its room: ${said}`);
		if (hang === least) continue;
		assert.ok(columns - hang >= ROOM, `room for the rows: ${said}`);
		assert.ok(note === null || hang >= indent.length, `never left of the line's own first letter but at the edge: ${said}`);
		const hung = text.slice(hang >= (note ?? Infinity) ? note : indent.length);
		const word = Math.max(...hung.split(/\s+/).map((one) => one.length));
		assert.ok(word > columns - least || word <= columns - hang, `no word is cut that a row further left holds: ${said}`);
	}
});
