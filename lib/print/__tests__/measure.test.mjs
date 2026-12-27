/**
 * measure.test.mjs: the numbers of the sheet (../measure/constants.js) and the measure's answer
 * to a media list on paper (../measure/paginate.js). The text areas are held against the ones
 * measured in printed PDFs (MEASURED, and constants.js's header for how), so a change to a
 * margin, a paper or the rounding shows here before it shows on paper. The measure itself needs
 * a browser's layout: the lab's proofs drive it.
 * Run with `node --test shared/lib/print/__tests__/measure.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new paper or density gets a row in the table of areas below and in MEASURED, from a
 *   printed PDF; never from sheetBox() itself.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { keepWholeRatio, lengthPx, MARGINS_IN, MEASURED, paperKey, readMargins, sheetBox, textArea } from '../measure/constants.js';
import { listMatches } from '../measure/paginate.js';

/** The margins of the two densities, in inches (shared/css/print/_tokens.scss). */
const DENSITY = { regular: { top: 0.95, side: 0.8, bottom: 0.9 }, compact: { top: 0.8, side: 0.8, bottom: 0.75 } };

/** A window whose <html> carries these custom properties, as getComputedStyle gives them. */
function styled(values) {
	const html = {};
	return { html, win: { getComputedStyle: (element) => ({ getPropertyValue: (name) => (element === html && values[name]) || '' }) } };
}

test('the text area is the one measured in printed PDFs, for every paper, pinned or not, in both densities', () => {
	for (const [paper, pin] of [['letter', 'off'], ['letter', 'on'], ['a4', 'off'], ['a4', 'on']]) {
		for (const density of ['regular', 'compact']) {
			const key = paperKey({ paper, pin });
			assert.deepEqual(textArea({ paper, pin }, DENSITY[density]), MEASURED[key][density], `${paper} pin ${pin} ${density}`);
		}
	}
	assert.deepEqual(MEASURED.letter.regular, { w: 663, h: 879 });
	assert.deepEqual(MEASURED.a4.regular, { w: 642, h: 946 });
	assert.deepEqual(MEASURED.a4Pinned.regular, { w: 641, h: 945 });
	assert.deepEqual(MEASURED.a4Pinned.compact, { w: 641, h: 974 });
});

test('the margins are rounded up to Chrome\'s layout unit and leave the area a hair under a whole px', () => {
	for (const options of [{ paper: 'letter' }, { paper: 'a4', pin: 'off' }, { paper: 'a4', pin: 'on' }]) {
		for (const margins of Object.values(DENSITY)) {
			const box = sheetBox(options, margins);
			for (const side of ['top', 'side', 'bottom']) assert.equal(box[side] * 64, Math.round(box[side] * 64), `${side} in 1/64 px`);
		}
	}
	assert.deepEqual(sheetBox({ paper: 'letter' }), { w: 663, h: 879, top: 91.203125, side: 76.515625, bottom: 85.828125 });
	assert.deepEqual(sheetBox({ paper: 'a4', pin: 'on' }), { w: 641, h: 945, top: 91.203125, side: 76.375, bottom: 86.34375 });
	assert.deepEqual(sheetBox({ paper: 'a4', pin: 'off' }), { w: 642, h: 946, top: 91.203125, side: 76.34375, bottom: 85.484375 });
	assert.deepEqual(sheetBox({ paper: 'letter' }, DENSITY.compact), { w: 663, h: 908, top: 76.8125, side: 76.515625, bottom: 71.21875 });
});

test('Letter is the same paper pinned or not; A4 pinned is the @page rule\'s A4, not the proofs\' rounded one', () => {
	assert.equal(paperKey({ paper: 'letter', pin: 'on' }), 'letter');
	assert.equal(paperKey({ paper: 'letter', pin: 'off' }), 'letter');
	assert.equal(paperKey({ paper: 'a4', pin: 'on' }), 'a4Pinned');
	assert.equal(paperKey({ paper: 'a4', pin: 'off' }), 'a4');
	assert.equal(paperKey({}), 'letter');
});

test('the margins come from the stylesheet\'s tokens, in any absolute unit, else the prototype\'s', () => {
	const tokens = styled({ '--pe-margin-top': ' 0.8in', '--pe-margin-side': '76.8px', '--pe-margin-bottom': '54pt' });
	assert.deepEqual(readMargins(tokens.win, tokens.html), { top: 0.8, side: 0.8, bottom: 0.75 });
	const metric = styled({ '--pe-margin-top': '2.413cm', '--pe-margin-side': '20.32mm', '--pe-margin-bottom': '5.4pc' });
	assert.deepEqual(readMargins(metric.win, metric.html), { top: 0.95, side: 0.8, bottom: 0.9 });
	const partial = styled({ '--pe-margin-top': '1in', '--pe-margin-side': 'auto', '--pe-margin-bottom': '-1in' });
	assert.deepEqual(readMargins(partial.win, partial.html), { top: 1, side: MARGINS_IN.side, bottom: MARGINS_IN.bottom }, 'what is no length, or no margin, falls back');
	assert.deepEqual(readMargins(null, null), MARGINS_IN);
	assert.deepEqual(readMargins(styled({}).win, {}), MARGINS_IN);
});

test('a CSS length is read as px', () => {
	assert.ok(Math.abs(lengthPx('0.95in') - 91.2) < 1e-9);
	assert.equal(lengthPx('12'), 12);
	assert.equal(lengthPx(' 3pt '), 4);
	assert.equal(lengthPx('2em'), 32);
	assert.equal(lengthPx('1rem'), 16);
	assert.equal(lengthPx('calc(1in)'), null);
	assert.equal(lengthPx(''), null);
	assert.equal(lengthPx(undefined), null);
});

test('the keep-whole ratio is the prototype\'s with its margins, and follows the margins in force', () => {
	assert.equal(keepWholeRatio(), (11 - 0.95 - 0.9) / (8.5 - 1.6));
	assert.equal(keepWholeRatio(DENSITY.compact), (11 - 0.8 - 0.75) / (8.5 - 1.6));
});

test('a media list is answered as on paper of the text area\'s size', () => {
	const env = () => ({ w: 663, h: 879, unknown: [], matchMedia: null });
	const yes = ['print', 'all', '', 'only print', 'print and (min-width: 600px)', '(max-width: 996px)', '(width >= 600px)', '(orientation: portrait)', 'screen, print', 'not screen', '(min-width: 41.4375em)'];
	const no = ['screen', 'not print', '(min-width: 997px)', '(max-width: 662px)', '(width > 663px)', '(orientation: landscape)', 'speech'];
	for (const text of yes) assert.equal(listMatches(text, env()), true, text);
	for (const text of no) assert.equal(listMatches(text, env()), false, text);
	const unknown = env();
	assert.equal(listMatches('(prefers-reduced-motion: reduce)', unknown), false, 'a feature the measure cannot answer counts as false');
	assert.deepEqual(unknown.unknown, ['(prefers-reduced-motion: reduce)'], 'and is listed');
	const asked = { ...env(), matchMedia: (query) => ({ matches: query === '(hover: hover)' }) };
	assert.equal(listMatches('(hover: hover)', asked), true, 'with a matchMedia, the window answers what the measure cannot');
	assert.equal(listMatches('(hover: none)', asked), false);
	assert.deepEqual(asked.unknown, []);
});
