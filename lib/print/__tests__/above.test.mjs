/**
 * above.test.mjs: the two questions of ../measure/above.js, asked alone: which boxes are trusted to hold what is drawn
 * in them (holdsItsInk), and when such a box stands so far above the foot known in its column that nothing in it can end
 * lower (standsAbove). A yes that is wrong loses ink: a sheet is then told emptier than it is, or a rule ends above the
 * last line beside it. A no that is wrong costs a read and nothing else. So every case here is one where a yes would be
 * wrong, beside the nearest one where it is right.
 *
 * What the two readers make of the answers, on whole pages, and that a page wider than its sheet is read whole, is
 * above-looks.test.mjs's.
 *
 * And what the sizes of a box do not say: which boxes lose their trust because a part in them is drawn out of its place
 * (inkLeaves, looseOf), and which drawings are taken by their own box (drawingClips; drawingKeeps, the same of a
 * drawing's own style alone). The walk that asks the first of every box, and the last of every drawing, is paginate.js's
 * (paginate-walk.test.mjs, paginate-walk-kept.test.mjs); the readers that go by the answers are above-looks.test.mjs's.
 *
 * HOW TO CHANGE IT
 *   box() is an element as far as standsAbove asks one: its four sizes. `under` is what hangs out below it, `beside` what
 *   sticks out of it to the side, in px. The pieces are rects this file only counts; how much room there is under each is
 *   what the test says (rooms). A tag that is to be trusted, or no longer, goes into the lists of the last tests with the
 *   reason beside it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { drawingClips, drawingKeeps, EDGE, holdsItsInk, inkLeaves, looseOf, notDisplayed, standsAbove } from '../measure/above.js';
import { SELECTORS } from '../selectors.js';
import { fakeWindow, h } from './fakeDom.mjs';

/** A box 600 px wide and 200 tall, with `under` px hanging out below it and `beside` px sticking out of its side. */
const box = ({ under = 0, beside = 0 } = {}) => ({ clientWidth: 600, scrollWidth: 600 + beside, clientHeight: 200, scrollHeight: 200 + under });

/** standsAbove() for a box whose pieces have this much room under them, one number a piece. */
const above = (rooms, element = box()) => standsAbove(element, rooms.map((room, at) => ({ at, room })), (r) => r.room);

test('a box stands above what is known where it ends EDGE px over it, and not a hair nearer', () => {
	assert.equal(above([EDGE]), true, 'EDGE itself is far enough');
	assert.equal(above([EDGE + 300]), true);
	for (const near of [EDGE - 0.01, 1, 0, -40]) assert.equal(above([near]), false, `${near} px`);
	assert.ok(EDGE > 0, 'the type of a line reaches a little under the line\'s own box: a box that ends right over the foot may still draw below it');
});

test('a box that nothing asks about in its column is passed over; one that does not stand in one column is read', () => {
	assert.equal(above([Infinity]), true, 'no piece of what is asked about stands in that column');
	assert.equal(above([NaN]), false, 'it runs over a column\'s edge: what it holds draws in two');
});

test('a box in several pieces is passed over only where every piece is far enough above, whichever stands lowest', () => {
	assert.equal(above([Infinity, 400, EDGE]), true);
	for (const rooms of [[EDGE - 1, 400, 400], [400, EDGE - 1, 400], [400, 400, EDGE - 1], [NaN, 400], [400, NaN], [Infinity, 0]]) assert.equal(above(rooms), false, String(rooms));
});

test('a box with no box of its own is never passed over: what is in it draws all the same', () => {
	let asked = 0;
	const room = () => {
		asked += 1;
		return Infinity;
	};
	assert.equal(standsAbove(box(), [], room), false);
	assert.equal(asked, 0, 'there is no piece to ask about');
	// (an element with display: contents says 0 for all its sizes)
	assert.equal(standsAbove({ clientWidth: 0, scrollWidth: 0, clientHeight: 0, scrollHeight: 0 }, [], room), false);
});

test('what hangs out under a box is counted: the foot must be EDGE under what hangs, not under the box', () => {
	assert.equal(above([EDGE + 30], box({ under: 30 })), true, 'EDGE px under what hangs out');
	assert.equal(above([EDGE + 29.9], box({ under: 30 })), false, 'a hair less');
	assert.equal(above([29], box({ under: 30 })), false, 'what hangs out ends below the foot that is known');
	assert.equal(above([EDGE], box({ under: 1 })), false, 'one px is counted too');
	assert.equal(above([Infinity], box({ under: 3000 })), true, 'where nobody asks it does not matter how far');
});

test('what hangs out under a box in pieces is held against its least room: its sizes do not say from which piece it hangs', () => {
	const hangs = box({ under: 50 });
	assert.equal(above([EDGE + 50, 700], hangs), true);
	assert.equal(above([700, EDGE + 49], hangs), false);
	assert.equal(above([EDGE + 49, 700], hangs), false);
	assert.equal(above([EDGE + 49, Infinity], hangs), false);
});

test('a box that something sticks out of to the side is read, however high it stands: the next column is another matter', () => {
	assert.equal(above([Infinity], box({ beside: 1 })), true, 'a px is the rounding of two sizes given whole');
	for (const beside of [1.5, 2, 500]) assert.equal(above([Infinity], box({ beside })), false, `${beside} px`);
	assert.equal(above([700], box({ beside: 2, under: 0 })), false);
});

test('a box that stands too low is told by its pieces alone: its sizes are not asked', () => {
	const sizes = [];
	const asked = new Proxy(box(), {
		get(target, name) {
			sizes.push(name);
			return target[name];
		},
	});
	assert.equal(above([700, 3], asked), false);
	assert.deepEqual(sizes, [], 'most boxes of a sheet\'s foot end here');
	assert.equal(above([700], asked), true);
	assert.ok(sizes.includes('scrollHeight') && sizes.includes('scrollWidth'), 'and a box is never passed over without them');
});

// ---------------------------------------------------------------- which boxes are trusted

const { document: doc } = fakeWindow();
const held = holdsItsInk({ sel: SELECTORS });

test('the blocks a page is made of hold what is in them, in whatever they stand', () => {
	for (const tag of ['p', 'div', 'ul', 'ol', 'li', 'dl', 'dd', 'pre', 'blockquote', 'details', 'summary', 'table', 'tbody', 'tr', 'td', 'th', 'h2', 'h6', 'section', 'article', 'figure', 'figcaption']) {
		assert.equal(held(h(doc, tag, {}, 'Words.')), true, tag);
	}
	// (upper case is how a page of HTML spells its tags to a script)
	assert.equal(held({ localName: 'p', tagName: 'P' }), true);
});

test('nothing that is set in a line of words is trusted: what it holds may be taller than the words around it', () => {
	const INLINE = ['a', 'abbr', 'b', 'bdi', 'cite', 'code', 'del', 'em', 'i', 'ins', 'kbd', 'label', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'button', 'select'];
	for (const tag of INLINE) assert.equal(held(h(doc, tag, {}, 'Words.')), false, tag);
	// a formula in a line, its drawn copy and its parts
	for (const name of ['katex', 'katex-html', 'base', 'vlist-t', 'mord', 'token']) assert.equal(held(h(doc, 'span', { class: name }, 'x')), false, name);
});

test('of the spans a listing\'s line and a displayed formula are trusted, by their own names and as spans', () => {
	assert.equal(held(h(doc, 'span', { class: 'token-line' }, h(doc, 'span', { class: 'token plain' }, 'x'))), true);
	assert.equal(held(h(doc, 'span', { class: 'katex-display' }, h(doc, 'span', { class: 'katex' }, 'x'))), true);
	// (what stands in one is not one)
	const line = h(doc, 'span', { class: 'token-line' }, h(doc, 'span', { class: 'token' }, 'x'));
	assert.equal(held(line.firstElementChild), false);
	for (const tag of ['code', 'a', 'em']) assert.equal(held(h(doc, tag, { class: 'token-line' }, 'x')), false, `<${tag}>`);
});

test('nothing drawn is trusted, nor an element of a name nobody knows: a drawing\'s own scale is not the page\'s', () => {
	for (const tag of ['img', 'svg', 'g', 'text', 'foreignObject', 'canvas', 'iframe', 'video', 'math', 'mrow', 'my-card', 'picture']) assert.equal(held(h(doc, tag)), false, tag);
});

// ---------------------------------------------------------------- what a box's sizes do not say

/** A computed style as far as inkLeaves asks one: what a browser says of a box nobody styled, with `given` over it. */
const styled = (given = {}) => ({ display: 'block', position: 'static', float: 'none', transform: 'none', translate: 'none', rotate: 'none', scale: 'none', marginLeft: '0px', marginRight: '0px', marginTop: '0px', top: 'auto', left: 'auto', bottom: 'auto', right: 'auto', ...given });

test('a box placed from a box further out is out of the boxes that hold it, wherever it is placed', () => {
	for (const position of ['absolute', 'fixed', 'sticky']) assert.equal(inkLeaves('span', styled({ position })), 'out', position);
	assert.equal(inkLeaves('div', styled({ position: 'absolute', top: '0px', left: '0px' })), 'out', 'the box it is written in has no size for it');
	assert.equal(inkLeaves('p', styled()), null);
	assert.equal(inkLeaves('p', styled({ position: 'relative' })), null, 'a box that only says where its own parts are placed from stands where it stood');
});

test('a box moved by an offset is out where it is moved to a side, whichever; moved down its box\'s sizes say so, and moved up it ends no lower', () => {
	const moved = (given) => inkLeaves('span', styled({ position: 'relative', ...given }));
	// (the browser tells an offset as it is used: one side's is the other's with its sign turned)
	assert.equal(moved({ left: '-40px', right: '40px' }), 'out');
	assert.equal(moved({ left: '-0.5px', right: '0.5px' }), 'out', 'by however little: how far it stands from the column\'s edge is not known when the walk is made');
	// (to the other side: the near side of a text written right to left, of whose boxes no size tells it)
	assert.equal(moved({ left: '40px', right: '-40px' }), 'out');
	assert.equal(moved({ left: '10px', right: '30px' }), 'out', 'both sides given');
	assert.equal(moved({ left: 'auto', right: '12px' }), 'out');
	assert.equal(moved({ top: '90px', bottom: '-90px', left: '0px', right: '0px' }), null);
	assert.equal(moved({ top: '-90px', bottom: '90px', left: '0px', right: '0px' }), null);
	assert.equal(moved({ top: '90px', bottom: '-90px', left: 'auto', right: 'auto' }), null);
	assert.equal(moved({ left: 'auto', right: 'auto' }), null);
	assert.equal(moved({ left: '0px', right: '-0px' }), null);
});

test('a box that is transformed is out, by whichever of the four properties and whichever way: a turn swings ink to every side', () => {
	for (const given of [{ transform: 'matrix(1, 0, 0, 1, -300, 0)' }, { transform: 'matrix(1, 0, 0, 1, 0, 40)' }, { translate: '-300px' }, { translate: '0px 40px' }, { rotate: '4deg' }, { scale: '1.5' }]) {
		assert.equal(inkLeaves('div', styled(given)), 'out', JSON.stringify(given));
	}
});

test('a box drawn out over a side by a margin below nothing is out, whichever side; any other margin leaves it in', () => {
	assert.equal(inkLeaves('span', styled({ marginLeft: '-128px' })), 'out');
	assert.equal(inkLeaves('p', styled({ marginLeft: '-0.01px' })), 'out');
	assert.equal(inkLeaves('p', styled({ marginRight: '-128px' })), 'out', 'the near side of a text written right to left');
	for (const given of [{ marginLeft: '24px' }, { marginLeft: '0px' }, { marginRight: '24px' }, { marginTop: '-48px' }, { marginLeft: 'auto', marginRight: 'auto' }]) assert.equal(inkLeaves('p', styled(given)), null, JSON.stringify(given));
});

test('a part that floats is not noted: where it hangs out under its paragraph the paragraph\'s sizes say so', () => {
	for (const float of ['left', 'right']) assert.equal(inkLeaves('span', styled({ float })), null, float);
	// (floated and pulled into the margin, it is out by its margin)
	assert.equal(inkLeaves('span', styled({ float: 'left', marginLeft: '-128px' })), 'out');
});

test('a block\'s tag set in a line of words is a line: it holds nothing taller than its words; a box of its own, however it is laid out, is none', () => {
	for (const tag of ['div', 'p', 'li', 'section', 'h3']) assert.equal(inkLeaves(tag, styled({ display: 'inline' })), 'line', tag);
	for (const display of ['block', 'inline-block', 'inline-flex', 'flex', 'grid', 'table', 'list-item', 'flow-root']) assert.equal(inkLeaves('div', styled({ display })), null, display);
	// (a tag that is not trusted anyway has nothing to lose)
	for (const tag of ['span', 'a', 'em', 'code', 'svg']) assert.equal(inkLeaves(tag, styled({ display: 'inline' })), null, tag);
});

test('a style that says nothing of a property is taken as a browser\'s own word for it', () => {
	assert.equal(inkLeaves('div', {}), null);
	assert.equal(inkLeaves('div', { display: 'block' }), null);
	assert.equal(inkLeaves('div', { position: 'relative', display: 'block' }), null);
});

/** A page for looseOf: html > body > main > [card > [first > mark, second], other > aside]. */
function family() {
	const mark = h(doc, 'span', { id: 'mark' }, 'Mark.');
	const first = h(doc, 'div', { id: 'first' }, mark);
	const second = h(doc, 'div', { id: 'second' }, 'Words.');
	const card = h(doc, 'div', { id: 'card' }, first, second);
	const aside = h(doc, 'div', { id: 'aside' }, 'Words.');
	const other = h(doc, 'div', { id: 'other' }, aside);
	const main = h(doc, 'main', { id: 'main' }, card, other);
	return { mark, first, second, card, aside, other, main };
}

test('no box around a part that is out is trusted, up to the page\'s root; the part itself is, and so is every box beside the way up', () => {
	const { mark, first, second, card, aside, other, main } = family();
	const loose = looseOf([[mark, 'out']]);
	assert.deepEqual([first, card, main].map((box) => loose.has(box)), [true, true, true]);
	assert.deepEqual([mark, second, other, aside].map((box) => loose.has(box)), [false, false, false, false], 'its own box says where it stands');
	// (two parts under one box: the way up they share is gone once)
	const two = looseOf([[mark, 'out'], [second, 'out'], [mark, 'out']]);
	assert.equal(two.size, loose.size);
	assert.equal(two.has(second), false);
	// (a part that is out inside a part that is out: the outer one is around the inner, and loses its trust for it)
	assert.equal(looseOf([[first, 'out'], [mark, 'out']]).has(first), true);
});

test('a block set in a line loses its own trust and takes nobody else\'s; a page with no such part has no list at all', () => {
	const { first, card, main, aside } = family();
	const loose = looseOf([[first, 'line']]);
	assert.deepEqual([first, card, main, aside].map((box) => loose.has(box)), [true, false, false, false]);
	assert.equal(looseOf([]), null);
	assert.equal(looseOf(null), null);
	assert.equal(looseOf(undefined), null);
});

test('a part that is out and stands in a block set in a line: no box around the part is trusted, that block among them, whichever of the two the walk noted first', () => {
	// above.js > looseOf: "every box around one that is 'out', up to the page's body, and a 'line' box itself". The boxes
	// set in a line are in the list by themselves, with the boxes around them trusted: met on the way up from a part, one
	// of them says nothing of the boxes further up.
	const { mark, first, second, card, aside, other, main } = family();
	const names = (loose) => [first, card, main, mark, second, other, aside].map((box) => loose.has(box));
	const around = [true, true, true, false, false, false, false];
	assert.deepEqual(names(looseOf([[first, 'line'], [mark, 'out']])), around, 'the block first, as a walk of the whole page meets them');
	assert.deepEqual(names(looseOf([[mark, 'out'], [first, 'line']])), around, 'the part first, as a walk made from the one before can have them');
	// (a block set in a line further up, a line box in a line box, and both around one part)
	assert.deepEqual(names(looseOf([[card, 'line'], [mark, 'out']])), around);
	assert.deepEqual(names(looseOf([[card, 'line'], [first, 'line'], [mark, 'out']])), around);
	assert.deepEqual(names(looseOf([[first, 'line'], [mark, 'out'], [card, 'line']])), around);
	// (two parts under it, one of them noted before it and one after)
	assert.deepEqual(names(looseOf([[mark, 'out'], [first, 'line'], [mark, 'out']])), around);
	// (one that stands beside the way up is not trusted itself, and takes nobody's trust)
	assert.deepEqual(names(looseOf([[aside, 'line'], [mark, 'out']])), [true, true, true, false, false, false, true]);
	assert.deepEqual(names(looseOf([[mark, 'out'], [second, 'line'], [aside, 'line']])), [true, true, true, false, true, false, true]);
	assert.deepEqual(names(looseOf([[second, 'line'], [aside, 'line']])), [false, false, false, false, true, false, true]);
});

test('a block the page\'s styles take the trust from is not trusted, whatever its tag; without a list every block is, as before', () => {
	const { mark, first, second, card } = family();
	const told = holdsItsInk({ sel: SELECTORS }, looseOf([[mark, 'out']]));
	assert.deepEqual([card, first, second].map((box) => told(box)), [false, false, true]);
	assert.deepEqual([card, first, second].map((box) => held(box)), [true, true, true]);
	assert.deepEqual([card, first].map((box) => holdsItsInk({ sel: SELECTORS }, null)(box)), [true, true]);
	// (a listing's line or a displayed formula around such a part loses it too)
	const line = h(doc, 'span', { class: 'token-line' }, h(doc, 'span', { id: 'placed' }, 'x'));
	assert.equal(holdsItsInk({ sel: SELECTORS }, looseOf([[line.firstElementChild, 'out']]))(line), false);
});

test('a drawing clips what it draws where neither axis lets anything out; one that lets its ink out on either is read as everything else is', () => {
	const win = (overflowX, overflowY) => ({ getComputedStyle: () => ({ overflowX, overflowY }) });
	for (const [x, y] of [['hidden', 'hidden'], ['clip', 'clip'], ['scroll', 'scroll'], ['hidden', 'clip'], ['scroll', 'hidden']]) assert.equal(drawingClips(win(x, y), {}), true, `${x} ${y}`);
	// (`auto` on a drawing that is not the page itself shows everything, by the browser's rule for drawings)
	for (const [x, y] of [['visible', 'visible'], ['visible', 'hidden'], ['hidden', 'visible'], ['auto', 'auto'], ['auto', 'hidden'], [undefined, undefined]]) assert.equal(drawingClips(win(x, y), {}), false, `${x} ${y}`);
	// (a window that cannot say is no reason to pass over what a drawing holds)
	assert.equal(drawingClips(null, {}), false);
	assert.equal(drawingClips({}, {}), false);
});

test('a drawing that is not displayed shows nothing at all, whatever it would let out', () => {
	const win = (display, overflow) => ({ getComputedStyle: () => ({ display, overflowX: overflow, overflowY: overflow }) });
	assert.equal(drawingClips(win('none', 'visible'), {}), true);
	assert.equal(drawingClips(win('none', 'hidden'), {}), true);
	assert.equal(drawingClips(win('block', 'visible'), {}), false);
	assert.equal(drawingClips(win('inline', 'hidden'), {}), true);
});

test('what a walk notes a drawing by is its own style alone, displayed or not: it is the reader\'s answer for a drawing that is displayed, and says nothing kind of one that is not', () => {
	const win = (display, overflowX, overflowY) => ({ getComputedStyle: () => ({ display, overflowX, overflowY }) });
	const ways = ['visible', 'hidden', 'clip', 'scroll', 'auto', undefined];
	const keeps = new Set(['hidden', 'clip', 'scroll']);
	for (const x of ways) {
		for (const y of ways) {
			const both = keeps.has(x) && keeps.has(y);
			for (const display of ['none', 'block', 'inline', 'contents', undefined]) {
				assert.equal(drawingKeeps(win(display, x, y), {}), both, `${display}, ${x} ${y}`);
				// (the reader's own question: a drawing with no box draws nothing now, whatever its style lets out)
				assert.equal(drawingClips(win(display, x, y), {}), both || display === 'none', `${display}, ${x} ${y}`);
			}
		}
	}
	// (a window that cannot say is no reason to trust the boxes around a drawing)
	assert.equal(drawingKeeps(null, {}), false);
	assert.equal(drawingKeeps({}, {}), false);
	assert.equal(drawingKeeps({ getComputedStyle: 'no function' }, {}), false);
});

test('a box that is not displayed is told by its own style and by nothing else: one that has no box of its own for another reason is none', () => {
	const win = (display) => ({ getComputedStyle: () => ({ display }) });
	assert.equal(notDisplayed(win('none'), {}), true);
	// (`contents`: the box has none of its own, and what is in it is laid out all the same)
	for (const display of ['block', 'contents', 'inline', 'flex', 'list-item', '', undefined]) assert.equal(notDisplayed(win(display), {}), false, String(display));
	// (a window that cannot say is no reason to pass over what a box holds)
	assert.equal(notDisplayed(null, {}), false);
	assert.equal(notDisplayed({}, {}), false);
});
