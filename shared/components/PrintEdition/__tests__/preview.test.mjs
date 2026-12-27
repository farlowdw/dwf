/**
 * preview.test.mjs: the preview's React face (../Studio/Preview.jsx) rendered on the server through the
 * shared render hooks (__tests__/renderHooks.mjs), before its pager has shown anything (effects do not run
 * there; what it does once the sheets are shown, the stack that scrolls and the turn buttons on the papers,
 * is proved in a browser in the lab):
 *   - a pane that is a region named by its word (no picture: in the stack it scrolls and holds the turn
 *     buttons), out of the Tab order until the stack is shown; two real buttons named by their words, both
 *     marked unavailable (aria-disabled, so that the focus stays on them) while nothing is shown, their
 *     arrows hidden from assistive technology; no fit button before the stack; one polite live region, empty;
 *   - no row of switches under the sheet: the turn buttons are the pager's, named by this face;
 *   - no word of its own: every label and text comes from the words function, under a key the engine knows
 *     and requires of every site (shared/lib/print/words.js), the turn buttons' and the fit button's too;
 *   - the props of the contract only, `settling` among them: while it is true the sheets are not laid out;
 *   - no total passes for a count before it is one: the caption gives the total only while the sheets of the
 *     choices in force are shown and counted (not while settling, not while the sheets are down), and keeps
 *     its width meanwhile.
 * To change it: a new control or word gets a case here. Run with `npm run test:shared`, or on its own with
 * `node --test "shared/components/PrintEdition/__tests__/*.test.mjs"` in a site.
 */

import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);

const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { default: Preview } = await import('../Studio/Preview.jsx');
const { KEYS } = await import('../../../lib/print/words.js');

/** The words function of a site whose every text is its key between guillemets. */
function wordsOf() {
	const t = (key) => `«${key}»`;
	t.parts = (key) => [`«${key}»`];
	return t;
}

/** An edition handle as the options step passes it (nothing is called while rendering on the server). */
const EDITION = Object.freeze({ ctx: null, entered: true, measured: null });

/** The component's source, without its comments. */
const SOURCE = readFileSync(new URL('../Studio/Preview.jsx', import.meta.url), 'utf8');
const CODE = SOURCE.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

function render(props = {}) {
	return renderToStaticMarkup(createElement(Preview, { edition: EDITION, t: wordsOf(), changeKey: 0, onPager: () => {}, ...props }));
}

test('a pane that is a region named by its word, out of the Tab order until the stack is shown, and one polite live region', () => {
	const html = render();
	assert.match(html, /^<section class="pe-preview">/, 'the section has no name of its own: the pane has it');
	assert.match(html, /<div class="pe-preview-pane" data-empty="" role="region" aria-label="«previewLabel»" tabindex="-1"><\/div>/, 'nothing drawn yet: the pane is the desk');
	assert.equal(html.includes('role="img"'), false, 'no picture: in the stack the pane scrolls and holds buttons');
	assert.equal((html.match(/role="status"/g) || []).length, 1, 'one live region');
	assert.match(html, /<div class="pe-preview-live" role="status"><\/div>/, 'that says nothing until the reader moves');
	assert.match(CODE, /tabIndex=\{stack \? 0 : -1\}/, 'in the stack the pane is in the Tab order: its keys scroll it');
});

test('two real buttons named by their words, unavailable while nothing is shown, their arrows hidden; no fit button yet', () => {
	const html = render();
	const buttons = html.match(/<button[^>]*>.*?<\/button>/g) || [];
	assert.equal(buttons.length, 2);
	assert.match(buttons[0], /^<button type="button" class="pe-preview-button" aria-label="«previewPrevious»" aria-disabled="true">/);
	assert.match(buttons[1], /^<button type="button" class="pe-preview-button" aria-label="«previewNext»" aria-disabled="true">/);
	for (const button of buttons) {
		assert.equal(button.includes(' disabled'), false, 'aria-disabled, never disabled: the focus stays on the button at either end');
		assert.match(button, /<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">/);
	}
	assert.equal(html.includes('«previewFit»'), false, 'the fit button comes with the stack');
	assert.match(CODE, /aria-pressed=\{view\.size === SIZES\.width\}/, 'and is pressed while the papers are as wide as the pane');
});

test('no row of switches under the sheet: the turn buttons are drawn by the pager and named by this face', () => {
	/** An edition whose last count found a piece (measure/landscape.js keeps them in the ctx's cache). */
	const edition = Object.freeze({ ctx: { caps: { namedPages: true, exactCount: true }, cache: { get: () => [{ name: '/table[1]', kind: 'table', n: 1, turned: false }] } }, entered: true, measured: null });
	const html = render({ edition });
	assert.equal(html.includes('pe-preview-turn'), false, 'no row, no switch');
	assert.match(CODE, /turnLabel\(piece, \{ n, sheet \}\)/, 'the pager asks the face for each button\'s name');
	assert.match(CODE, /say\('previewTurn', \{ piece: pieceName\(say, piece\.kind, n\), sheet \}\)/, 'the piece by its kind and its number on its sheet, and the sheet');
	assert.match(CODE, /onTurn\(piece\)/, 'and tells it when one is pressed');
});

test('no word of its own: every text and label on it comes from the words function', () => {
	const html = render();
	const texts = html.replace(/<[^>]+>/g, '\n').split('\n').filter((text) => text.trim() !== '');
	assert.deepEqual(texts, [], 'no text between the tags before anything is shown');
	for (const [, label] of html.matchAll(/aria-label="([^"]*)"/g)) assert.match(label, /^«\w+»$/, label);
});

test('every word the preview asks for is a key the engine requires of every site', () => {
	const asked = [...SOURCE.matchAll(/\b(?:t|say|words\.current)(?:\.parts)?\('(\w+)'/g)].map((match) => match[1]);
	for (const key of ['previewLabel', 'previewPrevious', 'previewNext', 'previewGoTo', 'previewFit', 'sheetOf', 'sheetNumber', 'previewTurn', 'previewTurned', 'previewTurnBack', 'pieceTable', 'pieceDiagram', 'piecePicture', 'pieceCode', 'pieceFormula']) {
		assert.ok(asked.includes(key), `the preview asks for ${key}`);
	}
	for (const key of new Set(asked)) {
		assert.ok(Object.prototype.hasOwnProperty.call(KEYS, key), `${key} is a key of words.js`);
		assert.equal(KEYS[key].required, true, `${key} is required`);
	}
	assert.equal(KEYS.previewTurnGroup, undefined, 'the row of switches had a name; there is no row now');
	assert.deepEqual(KEYS.previewTurn.params, ['piece', 'sheet']);
	assert.equal(/(['"`])[A-Z][a-z]+ [a-z]+/.test(CODE), false, 'no sentence written into the component');
});

test('the props of the contract, and only those; while the step is settling the sheets are not laid out', () => {
	assert.match(SOURCE, /export default function Preview\(\{ edition, t, changeKey, settling, onPager, onOptions, moving = NOT_MOVING \}\)/);
	assert.match(CODE, /if \(settling === true\) \{\s*if \(typeof pager\.stand === 'function'\) pager\.stand\(pane\.current\);\s*return;\s*\}\s*const now = pager\.keep\(/, 'keep() only once the choice is counted (left out: as before); meanwhile the pager is only told the pane');
	assert.match(CODE, /if \(typeof edition\.taking === 'function'\) edition\.taking\(pager\);/, 'the count hands its own layout to this pager');
	assert.match(CODE, /if \(typeof edition\.taking === 'function'\) edition\.taking\(null\);\s*pager\.close\(\);/, 'and no longer once the pager is closed');
	assert.match(CODE, /\}, \[edition, changeKey, turnKey, settling\]\);/, 'and again when settling ends');
});

test('no total passes for a count before it is one: only with the sheets of the choices in force shown and counted', () => {
	assert.match(CODE, /const known = Boolean\(edition\.measured\) && state\.open && settling !== true;/, 'not while settling, not while the sheets are down');
	assert.match(CODE, /known \? t\.parts\('sheetOf', \{ n: FIELD_SLOT, total: view\.sheets \}\) : t\.parts\('sheetNumber', \{ n: FIELD_SLOT \}\)/, 'else the sheet\'s number alone');
	assert.equal((CODE.match(/<p ref=\{captionRef\} className="pe-preview-caption" style=\{held\}>/g) || []).length, 2, 'both forms of the caption hold their width meanwhile');
	assert.match(CODE, /const held = !known && captionWidth\.current > 0 \? \{ minWidth: `\$\{captionWidth\.current\}px` \} : undefined;/);
	const html = render({ settling: true });
	assert.equal(/\d/.test(html.replace(/<[^>]*>/g, '')), false, 'nothing shown yet: no number at all');
});
