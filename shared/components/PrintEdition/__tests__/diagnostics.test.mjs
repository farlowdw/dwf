/**
 * diagnostics.test.mjs: the report tool of the options step (../Studio/Diagnostics.jsx) rendered on the server
 * through the shared render hooks (__tests__/renderHooks.mjs):
 *   - with no edition it draws nothing;
 *   - every word it shows comes from a diag* key of the words list, and none of those keys is required;
 *   - its heading folds it (a button that says whether the tool is open and names what it opens), and it
 *     can start folded;
 *   - the point switch and the part toggle say whether they are on, the toggle waits for a part, the moves
 *     are a named group, the part's name is read out politely and what happened is a status;
 *   - its buttons are the options step's own (no class of the site's theme, whose colours follow the sheet's
 *     tone while the edition is on);
 *   - the line the reader types has a label and the report's own cap;
 *   - the marks' layer is fixed (over the window until a sheet is shown, then over its paper), hidden from
 *     assistive technology and never takes a click.
 * Clicking, the keyboard, the saved file and the clipboard need a browser: the lab's proof drives them in
 * headless Chrome. To change it: a new control or word gets a line here. Run with `npm run test:shared`, or on
 * its own with `node --test shared/components/PrintEdition/__tests__/diagnostics.test.mjs` in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);

const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { default: Diagnostics } = await import('../Studio/Diagnostics.jsx');
const { KEYS } = await import('../../../lib/print/words.js');
const { LIMITS } = await import('../../../lib/print/diagnostics/format.js');

/** A words function that shows the key it was asked for, and the slots it was given. */
function t(key, slots) {
	return slots ? `[${key} ${JSON.stringify(slots)}]` : `[${key}]`;
}

/** An edition as the options step hands it over: entered, with nothing measured. */
const EDITION = Object.freeze({ ctx: null, measured: null, report: () => '' });

/** The tool's markup. */
function render(props = {}) {
	return renderToStaticMarkup(createElement(Diagnostics, { edition: EDITION, t, pager: null, ...props }));
}

test('with no edition it draws nothing', () => {
	assert.equal(render({ edition: null }), '');
});

test('every word it shows comes from a diag key, and none of those keys is required', () => {
	const html = render();
	const words = html.replace(/<[^>]+>/g, '\n').split('\n').map((line) => line.trim()).filter(Boolean);
	assert.ok(words.length > 0);
	for (const word of words) assert.match(word, /^\[diag\w+( \{.*\})?\]$/, word);
	const used = [...html.matchAll(/\[(diag\w+)/g)].map((match) => match[1]);
	for (const key of used) {
		assert.ok(KEYS[key], `${key} is in the words list`);
		assert.equal(KEYS[key].required, false, `${key} belongs to a feature a site may leave off`);
	}
	assert.ok(html.includes('[diagFlags {&quot;n&quot;:0}]'), 'the count of flags goes in through its slot');
});

test('the switches say whether they are on, the toggle waits for a part, and what happens is said', () => {
	const html = render();
	assert.match(html, /<section class="pe-diag" aria-labelledby="([^"]+)-title"><h3 id="\1-title"><button type="button" class="pe-diag-fold" aria-expanded="true" aria-controls="\1-tool">/);
	assert.match(html, /<\/svg>\[diagTitle\]<\/button><\/h3><div id="[^"]+-tool" class="pe-diag-tool">/);
	assert.match(html, /<button type="button" [^>]*aria-pressed="false"[^>]*>\[diagPoint\]<\/button>/);
	assert.match(html, /<div role="group" aria-label="\[diagTitle\]" class="pe-diag-parts">/);
	assert.match(html, /<button type="button" [^>]*aria-pressed="false" disabled=""[^>]*>\[diagToggle\]<\/button>/);
	assert.match(html, /<p class="pe-diag-part" aria-live="polite"><\/p>/, 'no part is named before one is moved to');
	assert.match(html, /<p class="pe-diag-said" role="status"><\/p>/);
	assert.match(html, />\[diagPrevious\]<\/button>/);
	assert.match(html, />\[diagNext\]<\/button>/);
	assert.match(html, />\[diagDownload\]<\/button>/);
	assert.match(html, />\[diagCopy\]<\/button>/);
});

test('the line the reader types has its label and the report\'s own cap', () => {
	const html = render();
	const label = /<label for="([^"]+)">\[diagNoteLabel\]<\/label><input id="\1" type="text" maxLength="(\d+)" value=""\/>/.exec(html);
	assert.ok(label, html);
	assert.equal(Number(label[2]), LIMITS.text);
});

test('the marks\' layer is fixed over the window, hidden from assistive technology, and never takes a click', () => {
	const html = render();
	assert.match(html, /<div class="pe-diag-marks" aria-hidden="true" style="position:fixed;inset:0;pointer-events:none;z-index:1"><\/div>/);
	assert.match(html, /<a class="pe-diag-link" hidden="" aria-hidden="true"><\/a>/);
});

test('the heading folds the tool: folded, the tool is hidden and the marks and the link stay', () => {
	const html = render({ folded: true });
	assert.match(html, /<button type="button" class="pe-diag-fold" aria-expanded="false" aria-controls="([^"]+)-tool">/);
	assert.match(html, /<div id="[^"]+-tool" class="pe-diag-tool" hidden="">/);
	assert.match(html, /<\/div><a class="pe-diag-link" hidden="" aria-hidden="true"><\/a><div class="pe-diag-marks"/, 'outside the folded part');
});

test('its buttons are the options step\'s own: no class of the site\'s theme', () => {
	const html = render();
	const classes = [...html.matchAll(/<button [^>]*class="([^"]+)"/g)].map((match) => match[1]);
	assert.equal(classes.length, 7, 'the fold, the point switch, three for the parts, two to send');
	for (const names of classes) assert.match(names, /^pe-diag-(fold|button)( pe-diag-main)?$/, names);
	assert.equal(classes.filter((names) => names.includes('pe-diag-main')).length, 1, 'one main action: the download');
});
