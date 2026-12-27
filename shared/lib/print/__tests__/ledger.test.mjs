/**
 * ledger.test.mjs: the print engine's record of its changes to the page (../ledger.js), on a
 * fake tree: every call makes its change and takes it back, attributes come back exactly as
 * they were written, marks and rollbacks, the order of undoing, and an undo that fails.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new call of the ledger gets a case here: the change, then restore(), then the page as it
 *   was. The fake tree (fakeDom.mjs) writes attributes out the way a browser does, the lazy
 *   style attribute included; a case about spelling belongs here, not in a browser proof.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createLedger } from '../ledger.js';
import { MADE } from '../page.js';
import { assertSame, fakeWindow, h, pageText } from './fakeDom.mjs';

/** A small page: a box with two paragraphs. */
function setUp() {
	const win = fakeWindow();
	const doc = win.document;
	const first = h(doc, 'p', { id: 'first' }, 'one');
	const second = h(doc, 'p', { id: 'second', class: 'a  b', style: 'color:red' }, 'two');
	const box = h(doc, 'div', { id: 'box' }, first, second);
	doc.body.appendChild(box);
	return { doc, box, first, second, ledger: createLedger() };
}

test('attr sets, replaces and removes an attribute, and puts each back', () => {
	const { doc, first, second, ledger } = setUp();
	const before = pageText(doc);
	ledger.attr(first, 'data-x', 1);
	ledger.attr(second, 'class', 'c');
	ledger.attr(second, 'id', null);
	assert.equal(first.getAttribute('data-x'), '1');
	assert.equal(second.getAttribute('class'), 'c');
	assert.equal(second.hasAttribute('id'), false);
	assert.equal(ledger.size, 3);
	ledger.attr(first, 'data-x', '1');
	ledger.attr(first, 'data-none', null);
	assert.equal(ledger.size, 3, 'a call that changes nothing records nothing');
	assert.deepEqual(ledger.restore(), { undone: 3, failed: [] });
	assert.equal(first.hasAttribute('data-x'), false);
	assert.equal(second.getAttribute('class'), 'a  b');
	assert.equal(second.getAttribute('id'), 'second');
	assert.equal(ledger.size, 0);
	assert.notEqual(pageText(doc), before, 'the one thing that does not come back: see the next lines');
	assert.deepEqual(second.getAttributeNames(), ['class', 'style', 'id'], 'an attribute taken off and put back is the element\'s last, as in a browser');
});

test('an attribute that is only set or replaced keeps its place among the others', () => {
	const { doc, first, second, ledger } = setUp();
	const before = pageText(doc);
	ledger.attr(second, 'id', 'other');
	ledger.attr(second, 'class', '');
	ledger.attr(first, 'data-x', '');
	ledger.restore();
	assert.equal(pageText(doc), before);
});

test('style sets one inline property and gives the attribute back as it was written', () => {
	const { doc, first, second, ledger } = setUp();
	const before = pageText(doc);
	ledger.style(second, '--pe-fit', '0.8');
	ledger.style(second, 'color', 'blue', 'important');
	ledger.style(first, 'width', '10px');
	assert.equal(second.style.getPropertyValue('--pe-fit'), '0.8');
	assert.equal(second.style.getPropertyPriority('color'), 'important');
	assert.equal(first.getAttribute('style'), 'width: 10px;');
	ledger.restore();
	assert.equal(second.getAttribute('style'), 'color:red', 'the author\'s own spelling, not the browser\'s');
	assert.equal(first.hasAttribute('style'), false, 'an attribute the engine created is gone');
	assert.equal(pageText(doc), before);
});

test('a style set and taken back with nothing read in between leaves no style attribute behind', () => {
	const { first, ledger } = setUp();
	ledger.style(first, '--pe-area', '641px');
	ledger.restore();
	assert.equal(first.hasAttribute('style'), false, 'not even an empty one, which a browser writes out late');
	assert.equal(first.getAttributeNames().includes('style'), false);
});

test('style removes a property, and leaves alone what someone else changed meanwhile', () => {
	const { second, ledger } = setUp();
	ledger.style(second, 'color', null);
	assert.equal(second.style.getPropertyValue('color'), '');
	ledger.restore();
	assert.equal(second.getAttribute('style'), 'color:red');
	ledger.style(second, '--pe-fit', '0.8');
	second.style.setProperty('margin', '0');
	ledger.restore();
	assert.equal(second.style.getPropertyValue('--pe-fit'), '');
	assert.equal(second.style.getPropertyValue('margin'), '0', 'the other change is kept');
	assert.equal(second.style.getPropertyValue('color'), 'red');
});

test('cls adds and removes class names and gives the attribute back as it was written', () => {
	const { doc, first, second, ledger } = setUp();
	const before = pageText(doc);
	ledger.cls(second, ['c', 'a'], ['b', 'none']);
	assert.deepEqual([...second.classList], ['a', 'c']);
	ledger.cls(first, ['pe-x']);
	assert.equal(first.getAttribute('class'), 'pe-x');
	ledger.cls(first, ['pe-x'], ['absent']);
	assert.equal(ledger.size, 2, 'a call that changes nothing records nothing');
	ledger.restore();
	assert.equal(second.getAttribute('class'), 'a  b', 'two spaces, as the author wrote it');
	assert.equal(first.hasAttribute('class'), false);
	assert.equal(pageText(doc), before);
});

test('prop and text set a value and put it back', () => {
	const { first, ledger } = setUp();
	const details = { open: false };
	ledger.prop(details, 'open', true);
	ledger.text(first.childNodes[0], 'uno');
	assert.equal(details.open, true);
	assert.equal(first.textContent, 'uno');
	assert.throws(() => ledger.text(first, 'x'), TypeError);
	ledger.restore();
	assert.equal(details.open, false);
	assert.equal(first.textContent, 'one');
});

test('insert marks a new node as the engine\'s and removes it again', () => {
	const { doc, box, second, ledger } = setUp();
	const before = pageText(doc);
	const note = ledger.insert(h(doc, 'p', { class: 'pe-note' }, 'note'), box, second);
	assert.equal(note.hasAttribute(MADE), true);
	assertSame(note.nextSibling, second);
	ledger.insert(doc.createTextNode(' tail'), box);
	assert.equal(box.textContent, 'onenotetwo tail');
	ledger.restore();
	assert.equal(pageText(doc), before);
	assert.equal(note.isConnected, false);
});

test('remove and move take a node out or elsewhere, and put it back in its place', () => {
	const { doc, box, first, second, ledger } = setUp();
	const before = pageText(doc);
	const aside = h(doc, 'aside', {});
	doc.body.appendChild(aside);
	const withAside = pageText(doc);
	ledger.remove(first);
	assert.equal(first.isConnected, false);
	ledger.move(second, aside);
	assertSame(second.parentNode, aside);
	assert.equal(box.childNodes.length, 0);
	ledger.restore();
	assert.equal(pageText(doc), withAside);
	assertSame(box.children, [first, second]);
	assert.notEqual(withAside, before);
});

test('mark and rollback undo back to a point and no further', () => {
	const { first, second, ledger } = setUp();
	ledger.attr(first, 'data-kept', '');
	const mark = ledger.mark();
	ledger.attr(first, 'data-round', '1');
	ledger.attr(second, 'data-round', '1');
	assert.deepEqual(ledger.rollback(mark), { undone: 2, failed: [] });
	assert.equal(first.hasAttribute('data-round'), false);
	assert.equal(second.hasAttribute('data-round'), false);
	assert.equal(first.hasAttribute('data-kept'), true);
	assert.deepEqual(ledger.rollback(mark), { undone: 0, failed: [] }, 'rolling back twice does nothing more');
	assert.deepEqual(ledger.rollback(99), { undone: 0, failed: [] }, 'a mark from the future undoes nothing');
});

test('restore undoes newest first, never throws, and says what it could not undo', () => {
	const { first, ledger } = setUp();
	const order = [];
	ledger.undo(() => order.push('first recorded'));
	ledger.attr(first, 'data-x', '1');
	ledger.undo(() => {
		throw new Error('cannot');
	});
	ledger.undo(() => order.push('last recorded'));
	const result = ledger.restore();
	assert.deepEqual(order, ['last recorded', 'first recorded']);
	assert.equal(result.undone, 3);
	assert.deepEqual(result.failed, [{ what: 'undo', message: 'cannot' }]);
	assert.equal(first.hasAttribute('data-x'), false, 'the undo after the failing one still ran');
	assert.deepEqual(ledger.restore(), { undone: 0, failed: [] });
});

test('watch is told right before every change, a roll-back included, and not by a call that changes nothing', () => {
	const { doc, box, first, second, ledger } = setUp();
	const seen = [];
	// (What the page is when the watcher is told: the change has not been made yet.)
	const stop = ledger.watch(() => seen.push(pageText(doc)));
	const told = (what, change) => {
		const before = pageText(doc);
		const count = seen.length;
		change();
		assert.equal(seen.length, count + 1, `${what}: told once`);
		assert.equal(seen[count], before, `${what}: told before the page changed`);
		assert.notEqual(pageText(doc), before, `${what}: and then it changed`);
	};
	const quiet = (what, change) => {
		const count = seen.length;
		change();
		assert.equal(seen.length, count, `${what}: not told`);
	};
	told('attr', () => ledger.attr(first, 'data-x', '1'));
	quiet('attr to the value it has', () => ledger.attr(first, 'data-x', '1'));
	told('style', () => ledger.style(first, 'color', 'blue'));
	told('cls', () => ledger.cls(first, ['c']));
	quiet('cls with nothing to add or remove', () => ledger.cls(first, ['c'], ['absent']));
	told('text', () => ledger.text(first.childNodes[0], 'uno'));
	quiet('text to the text it has', () => ledger.text(first.childNodes[0], 'uno'));
	told('insert', () => ledger.insert(h(doc, 'p', {}, 'three'), box));
	told('move', () => ledger.move(second, box, first));
	told('remove', () => ledger.remove(second));
	quiet('remove of a node that is nowhere', () => ledger.remove(second));
	const holder = { key: 1 };
	const count = seen.length;
	ledger.prop(holder, 'key', 2);
	assert.equal(seen.length, count + 1, 'prop: told');
	quiet('prop to the value it has', () => ledger.prop(holder, 'key', 2));
	quiet('mark', () => ledger.mark());
	const mark = ledger.mark();
	quiet('a roll-back with nothing to undo', () => ledger.rollback(mark));
	ledger.attr(first, 'data-y', '');
	told('a roll-back that undoes', () => ledger.rollback(mark));
	stop();
	quiet('after the watch was stopped', () => ledger.attr(first, 'data-z', ''));
	const again = [];
	ledger.watch(() => again.push(1));
	ledger.restore();
	assert.equal(again.length, 1, 'restore tells once, before it undoes');
	assert.equal(first.hasAttribute('data-x'), false);
});

test('style, insert and move tell every time, even where nothing changes; undo(fn) tells after the fact', () => {
	const { doc, box, first, second, ledger } = setUp();
	let told = 0;
	ledger.watch(() => {
		told += 1;
	});
	ledger.style(second, 'color', 'red');
	assert.equal(told, 1, 'style to the value it has');
	ledger.move(second, box, null);
	assert.equal(told, 2, 'move to where it is');
	let done = false;
	ledger.undo(() => {
		done = true;
	});
	assert.equal(told, 3, 'undo(fn)');
	ledger.restore();
	assert.equal(done, true);
	assert.equal(doc.getElementById('first'), first);
});

test('a watcher\'s work may hold the very value a change replaces: what is put back is what the page held', () => {
	const { first, ledger } = setUp();
	// A layout that stands holds a mark of its own; told of a change, it ends and puts the page's value back.
	first.setAttribute('data-m', 'layout');
	const holder = { key: 'layout' };
	let standing = true;
	ledger.watch(() => {
		if (!standing) return;
		standing = false;
		first.setAttribute('data-m', 'page');
		holder.key = 'page';
	});
	ledger.attr(first, 'data-m', 'ledger');
	assert.equal(first.getAttribute('data-m'), 'ledger');
	standing = true;
	holder.key = 'layout';
	ledger.prop(holder, 'key', 'ledger');
	assert.equal(holder.key, 'ledger');
	ledger.restore();
	assert.equal(first.getAttribute('data-m'), 'page', 'the page\'s own value, not the layout\'s');
	assert.equal(holder.key, 'page');
});

test('a change that the watcher\'s work already made is no change: nothing is recorded', () => {
	const { first, ledger } = setUp();
	first.setAttribute('data-m', 'layout');
	ledger.watch(() => first.setAttribute('data-m', 'wanted'));
	ledger.attr(first, 'data-m', 'wanted');
	assert.equal(ledger.size, 0);
	assert.equal(first.getAttribute('data-m'), 'wanted');
});

test('a watcher that throws stops nothing: the change is made, the others are told, a roll-back still never throws', () => {
	const { first, ledger } = setUp();
	let others = 0;
	ledger.watch(() => {
		throw new Error('a watcher of its own mind');
	});
	ledger.watch(() => {
		others += 1;
	});
	assert.doesNotThrow(() => ledger.attr(first, 'data-a', '1'));
	assert.equal(first.getAttribute('data-a'), '1');
	assert.equal(others, 1);
	let result;
	assert.doesNotThrow(() => {
		result = ledger.restore();
	});
	assert.deepEqual(result, { undone: 1, failed: [] });
	assert.equal(first.hasAttribute('data-a'), false);
	assert.equal(ledger.size, 0);
	assert.equal(others, 2);
});
