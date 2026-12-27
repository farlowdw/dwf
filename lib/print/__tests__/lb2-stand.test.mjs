/**
 * lb2-stand.test.mjs: a second look at the look back before columns that stayed up are read again (../measure/paginate.js >
 * THE BREAK THE BROWSER KEEPS), on the breaks that a picture held with the words above it (data-pe-opens="held") and a listing
 * held in an item (data-pe-held) bring: words that no box of their own holds, a line break at their end, a box that was let part.
 * stand-broken.test.mjs has the rules of the look back.
 * Run with `node --test shared/lib/print/__tests__/lb2-stand.test.mjs`.
 *
 * THE THREE LAST TESTS
 *   Each is a layout as the pinned Chrome gave it, box by box, on a made-up page whose hole the repairs could not close in columns
 *   that stayed up and closed in columns made afresh: a line break at the end of broken words, an edge between two lines of one
 *   paragraph, a listing that had just been let part (paginate.js says what the look back does about each).
 *
 * HOW TO CHANGE IT
 *   A page is laid by hand (t6-sheets.mjs): place(node, on(sheet, top, bottom), ...) says where a box's pieces stand.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { relayBroken } from '../measure/paginate.js';
import { h } from './fakeDom.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

/** An empty page laid out by hand, and what the ledger named on it since the columns were read. */
function page() {
	const view = laidView();
	view.text.textContent = '';
	const { doc } = view;
	// (what the look back from the end of a box reads, and the fake DOM lacks)
	Object.defineProperty(Object.getPrototypeOf(doc.body), 'lastChild', { configurable: true, get() { return this.childNodes[this.childNodes.length - 1] || null; } });
	const ctx = view.contextFor({ breaks: 'flow' });
	const api = sheetsApi({ sheets: 3 });
	const marked = []; // the boxes marked for layout: the names of those a style was set on
	return {
		...view,
		words: (...rects) => place(doc.createTextNode('Lines of made-up words.'), ...rects),
		el: (tag, rects, ...kids) => place(h(doc, tag, {}, ...kids), ...rects),
		/** How many boxes the look back marks after a change of `boxes`, each in the box that holds it. */
		look(...boxes) {
			for (const el of view.text.querySelectorAll('*')) {
				const { setProperty } = el.style;
				el.style.setProperty = function noted(...given) {
					marked.push(el.localName);
					return setProperty.apply(this, given);
				};
			}
			const alone = new Set(boxes.map((box) => box.parentElement));
			assert.equal(typeof relayBroken(ctx, api, { boxes: new Set(boxes), texts: new Set(), after: new Set(), alone }), 'number');
			return marked;
		},
	};
}

const FOOT = SHEET - 40;

test('a picture drawn smaller under loose words that went over with it: the paragraph is laid out anew', () => {
	const at = page();
	const picture = at.el('img', [on(1, 40, 340)]);
	at.text.appendChild(at.el('p', [on(0, FOOT, SHEET), on(1, 0, 340)], at.words(on(0, FOOT, SHEET), on(1, 0, 40)), picture));
	assert.deepEqual(at.look(picture), ['p']);
});

// On paper: four lines of words, a line break and a picture 420 px high under them, 380 px free on the sheet. The words and the
// picture belong together (data-pe-opens="held"), so two of the four lines go over with it; the repairs draw it at 0.78, which
// fits, and it stays on the next sheet all the same: 43% of a sheet stays empty.
test('the same with a line break between the words and the picture, as every author writes it', () => {
	const at = page();
	const picture = at.el('img', [on(1, 40, 340)]);
	// (measured: words of four lines at 290, 310 | 0, 20; the br after them at 290 on the first sheet, whatever line it ends)
	const br = at.el('br', [on(0, FOOT, FOOT + 20, { left: 376, width: 0 })]);
	at.text.appendChild(at.el('p', [on(0, FOOT, SHEET), on(1, 0, 340)], at.words(on(0, FOOT, SHEET), on(1, 0, 40)), br, picture));
	assert.deepEqual(at.look(picture), ['p']);
});

// On paper: three lines of words, a picture that stays a line of its paragraph (data-pe-lines), a line under it and a second picture
// that is held to that line. The line and the second picture went over; drawn at 0.94 the picture fits under the line, and both stay
// where they are: 49% of a sheet empty.
test('the same where the sheet ends between a picture that stands in the line and the words under it', () => {
	const at = page();
	const inLine = at.css(at.el('img', [on(0, FOOT - 200, FOOT)]), { display: 'inline' });
	const held = at.el('img', [on(1, 20, 440)]);
	at.text.appendChild(at.el('p', [on(0, FOOT - 260, SHEET), on(1, 0, 500)],
		at.words(on(0, FOOT - 260, FOOT - 200)), at.el('br', [on(0, FOOT - 220, FOOT - 200, { left: 300, width: 0 })]), inLine, at.el('br', [on(0, FOOT - 20, FOOT, { left: 600, width: 0 })]),
		at.words(on(1, 0, 20)), held, at.words(on(1, 446, 500))));
	assert.deepEqual(at.look(held), ['p']);
});

// On paper: a listing of 18 lines in a list's item, held with the words over it, did not fit; it was let part, and the browser put
// its first lines under the words. Its code was then marked for layout, and the whole listing went back to the next sheet with two
// of the words' lines: "cannot-shrink", 31% of a sheet empty. (In columns made afresh the same listing parts and the hole is closed.)
test('a listing that was let part, and did, is not laid out once more from within', () => {
	const at = page();
	const code = at.el('code', [on(0, FOOT - 100, SHEET), on(1, 0, 200)], at.words(on(0, FOOT - 100, SHEET), on(1, 0, 200)));
	const listing = at.el('div', [on(0, FOOT - 100, SHEET), on(1, 0, 200)], at.el('pre', [on(0, FOOT - 100, SHEET), on(1, 0, 200)], code));
	at.text.appendChild(at.el('li', [on(0, 600, SHEET), on(1, 0, 240)], at.words(on(0, 600, 680)), listing, at.words(on(1, 200, 240))));
	assert.deepEqual(at.look(listing), []);
});
