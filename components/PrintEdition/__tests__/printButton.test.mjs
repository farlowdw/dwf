/**
 * printButton.test.mjs: the print icon (../PrintButton.jsx) and the tone bridge (../ToneBridge.jsx) rendered on
 * the server through the shared render hooks (__tests__/renderHooks.mjs), as the site renders every doc at
 * build time:
 *   - the icon is a real button with no word on it, named by the label it is given, and says it opens a
 *     dialog that is closed;
 *   - its drawing is hidden from assistive technology;
 *   - the tone bridge renders nothing, and with no bridge mounted its two functions answer false.
 * And the browser's plain print, for where the step cannot open (plainPrint), over a window made up here:
 *   - it is called at once where no face is on its way, and where the window does not say so;
 *   - else once, when the faces have come or after FACES_WAIT_MS, whichever is first, and never a second time;
 *   - whether it is still wanted is asked as that wait ends, and where it is not nothing is printed.
 * That a click comes to it where the step cannot be fetched is printIcon.test.mjs's.
 * To change it: a new prop or state of either component gets a test here. Run with `npm run test:shared`, or on
 * its own with `node --test "shared/components/PrintEdition/__tests__/*.test.mjs"` in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow } from '../../../lib/print/__tests__/fakeDom.mjs';
import { quiet } from '../../../lib/print/__tests__/lateFaces.mjs';
import { PRINT_WAIT_MS } from '../../../lib/print/faces.js';

register('../../../__tests__/renderHooks.mjs', import.meta.url);

const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { default: PrintButton, FACES_WAIT_MS, plainPrint } = await import('../PrintButton.jsx');
const { default: ToneBridge, toneBridge } = await import('../ToneBridge.jsx');

/** A label as a site's words file would give it. */
const LABEL = 'Lab label';

test('the icon is a real button, named by its label, that says it opens a dialog that is closed', () => {
	const html = renderToStaticMarkup(createElement(PrintButton, { label: LABEL }));
	assert.match(html, /^<button type="button" class="pe-print-btn" aria-label="Lab label" aria-haspopup="dialog" aria-expanded="false">/);
	assert.equal(html.includes('aria-controls'), false, 'nothing to point at while closed');
});

test('the icon has no word on it, and its drawing is hidden from assistive technology', () => {
	const html = renderToStaticMarkup(createElement(PrintButton, { label: LABEL }));
	assert.equal(html.replace(/<[^>]+>/g, ''), '', 'no text between the tags');
	assert.match(html, /<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 8H5/);
});

test('the tone bridge renders nothing, and answers false while none is mounted', () => {
	assert.equal(renderToStaticMarkup(createElement(ToneBridge)), '');
	assert.equal(toneBridge.setTone('dark'), false);
	assert.equal(toneBridge.restoreTone(), false);
	assert.equal(Object.isFrozen(toneBridge), true, 'the engine keeps the same two functions for its lifetime');
});

// ---------------------------------------------------------------- the browser's plain print

/** A window that says of its page's faces what `status` is ('loading', 'loaded'); come() and fail() end the wait for them. */
function facesOn(status) {
	const win = fakeWindow();
	const it = { win };
	win.document.fonts = { status, ready: new Promise((resolve, reject) => Object.assign(it, { come: resolve, fail: reject })) };
	return it;
}

test('the plain print is called at once where no face is on its way: within the click, with nothing left to wait for', async () => {
	const { win, come } = facesOn('loaded');
	plainPrint(win);
	assert.deepEqual([win.printed, win.timers.length], [1, 0]);
	come();
	await quiet();
	assert.equal(win.printed, 1);
});

test('a window that does not tell of its faces, or has no end of the wait to tell, is printed at once', () => {
	for (const fonts of [undefined, { status: 'loading' }, { status: 'loading', ready: true }]) {
		const win = fakeWindow();
		win.document.fonts = fonts;
		plainPrint(win);
		assert.deepEqual([win.printed, win.timers.length], [1, 0], JSON.stringify(fonts));
	}
});

test('with faces on their way it is called once they are there, and not again when the wait would have been over', async () => {
	// (a print that a script calls for pauses the page: a face on its way cannot come any more, and the words that wait for
	//  it were missing from the paper, by test)
	const { win, come } = facesOn('loading');
	plainPrint(win);
	await quiet();
	assert.equal(win.printed, 0, 'waited for');
	come();
	await quiet();
	assert.equal(win.printed, 1);
	win.runTimers();
	await quiet();
	assert.equal(win.printed, 1);
});

test('faces that do not come are waited for as long as a browser itself waits, and no longer; one that comes after that prints nothing more', async () => {
	const { win, come } = facesOn('loading');
	plainPrint(win);
	assert.deepEqual(win.timers.map(({ ms }) => ms), [FACES_WAIT_MS]);
	assert.equal(FACES_WAIT_MS, PRINT_WAIT_MS, 'the engine\'s number for a browser\'s own wait (lib/print/faces.js), which the icon does not load');
	win.runTimers();
	await quiet();
	assert.equal(win.printed, 1);
	come();
	await quiet();
	assert.equal(win.printed, 1);
});

test('whether the print is still wanted is asked as the wait for the faces ends, by their coming or by its limit, and no sooner: where it is not, nothing is printed, then or later', async () => {
	// (by then the reader may have pressed again, have the step open after all, or have gone to another page)
	for (const wanted of [true, false]) {
		for (const first of ['the faces', 'the limit']) {
			const { win, come } = facesOn('loading');
			const ends = { 'the faces': come, 'the limit': () => win.runTimers() };
			const asked = [];
			plainPrint(win, () => {
				asked.push(first);
				return wanted;
			});
			await quiet();
			assert.deepEqual([asked, win.printed], [[], 0], 'not while the faces are waited for');
			ends[first]();
			await quiet();
			assert.deepEqual([asked.length > 0, win.printed], [true, wanted ? 1 : 0], `${first}, ${wanted}`);
			for (const end of Object.values(ends)) end();
			await quiet();
			assert.equal(win.printed, wanted ? 1 : 0, `${first}, ${wanted}: and no more`);
		}
	}
});

test('a wait for the faces that fails ends as one that is over: printed, once', async () => {
	const { win, fail } = facesOn('loading');
	plainPrint(win);
	fail(new Error('no faces'));
	await quiet();
	assert.equal(win.printed, 1, 'then, not when the wait would have been over');
	win.runTimers();
	assert.equal(win.printed, 1);
});
