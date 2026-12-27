/**
 * ledger-logbook.test.mjs: the logbook of the print engine's ledger (../ledger.js, THE LOGBOOK): what is
 * noted while it is on, what since() and unnoted() say of a stretch of changes, and redo(), which makes the
 * noted changes again: in the same stay after a roll-back, and in a later stay, where everything the edition
 * made is made anew and a note finds its node by the place it had. The page is t1-ledgerPage.mjs's; two
 * moments of it are compared node for node and attribute for attribute. Which nodes the watchers are told is
 * ledger-watch.test.mjs's subject, the calls themselves are ledger.test.mjs's; only the last section, of what
 * is promised and not so yet, has some of theirs too.
 * Run with `node --test shared/lib/print/__tests__/ledger-logbook.test.mjs`.
 *
 * A TEST MARKED todo
 *   says what ledger.js's comments promise and its code does not do yet. It runs, and fails without failing
 *   the suite; its mark says what happens instead. When the code keeps the promise, the mark goes.
 *
 * HOW TO CHANGE IT
 *   A new kind of change in the ledger gets a line in CHANGES, which is run through every test that goes over
 *   the kinds, and a case in changeByChance() (t1-ledgerPage.mjs) for the sequences by chance.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createLedger } from '../ledger.js';
import { MADE } from '../page.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { articlePage, assertSamePicture, changeByChance, chanceOf, differenceOf, enterEdition, pictureOf } from './t1-ledgerPage.mjs';

/** A page the edition has entered, with its ledger's logbook on, and the page as it was before and as it is now. */
function noting() {
	const page = articlePage();
	const untouched = pictureOf(page.doc);
	const stay = enterEdition(page);
	const entered = pictureOf(page.doc);
	const mark = stay.ledger.mark();
	stay.ledger.logbook(true);
	return { page, stay, ledger: stay.ledger, mark, untouched, entered };
}

/** The stay `stay` ends and a later one begins, its own nodes made anew: { stay, ledger, mark, anew }. */
function nextStay(page, stay) {
	assert.deepEqual(stay.ledger.restore().failed, []);
	const later = enterEdition(page);
	return { stay: later, ledger: later.ledger, mark: later.ledger.mark(), anew: [stay.made, later.made] };
}

/** The items of a list as text, each with what its attribute data-n says. */
function itemsOf(list) {
	return list.childNodes.map((item) => `${item.textContent}${item.hasAttribute('data-n') ? `:${item.getAttribute('data-n')}` : ''}`).join(' ');
}

// ---------------------------------------------------------------- what is noted

test('a ledger starts with its logbook off: a stretch with a change in it has no notes, and unnoted() says which change was the first', () => {
	const { title, para } = articlePage();
	const ledger = createLedger();
	const mark = ledger.mark();
	assert.deepEqual(ledger.since(mark), [], 'nothing was changed yet, so no note is missing');
	assert.equal(ledger.unnoted(mark), null);
	ledger.style(title, 'color', 'blue');
	ledger.attr(para, 'data-x', '1');
	assert.equal(ledger.since(mark), null);
	assert.equal(ledger.unnoted(mark), 'style color');
	assert.equal(ledger.unnoted(mark + 1), 'attr data-x', 'the first since that mark');
});

test('with the logbook on since(mark) gives one note for each change made since the mark, oldest first', () => {
	const { page, ledger } = noting();
	const { title, para, fold } = page;
	ledger.attr(title, 'data-before', '1');
	const mark = ledger.mark();
	ledger.attr(title, 'data-first', '1');
	ledger.style(para, 'color', 'blue');
	ledger.prop(fold, 'open', true);
	const notes = ledger.since(mark);
	assert.equal(notes.length, 3, 'the change before the mark is not among them');
	assert.equal(ledger.since(mark + 1).length, 2);
	assert.equal(ledger.unnoted(mark), null, 'nothing is missing');
	ledger.rollback(mark);
	const made = () => [title.hasAttribute('data-first'), para.style.getPropertyValue('color') === 'blue', fold.open];
	assert.deepEqual(made(), [false, false, false]);
	assert.equal(ledger.redo(notes.slice(0, 1)), true);
	assert.deepEqual(made(), [true, false, false], 'the first note is the oldest change');
	assert.equal(ledger.redo(notes.slice(1, 2)), true);
	assert.deepEqual(made(), [true, true, false]);
	assert.equal(ledger.redo(notes.slice(2)), true);
	assert.deepEqual(made(), [true, true, true]);
});

test('a change is noted or not by what the logbook was when it was made: turning it on later notes nothing before, turning it off keeps what was noted', () => {
	const { title } = articlePage();
	const ledger = createLedger();
	const marks = {};
	const change = (name, on) => {
		ledger.logbook(on);
		marks[name] = ledger.mark();
		ledger.attr(title, name, '1');
	};
	change('data-off', false);
	change('data-on', true);
	change('data-off-again', false);
	change('data-on-again', true);
	ledger.logbook(false);
	assert.equal(ledger.since(marks['data-off']), null);
	assert.equal(ledger.unnoted(marks['data-off']), 'attr data-off');
	assert.equal(ledger.since(marks['data-on']), null, 'a stretch that starts with a noted change holds one that is not');
	assert.equal(ledger.unnoted(marks['data-on']), 'attr data-off-again');
	assert.equal(ledger.since(marks['data-off-again']), null);
	assert.equal(ledger.since(marks['data-on-again']).length, 1, 'nothing before the mark spoils it, and the logbook need not be on to be asked');
	assert.equal(ledger.unnoted(marks['data-on-again']), null);
	assert.deepEqual(ledger.since(ledger.mark()), [], 'a stretch with no change in it is empty, not missing');
});

test('an undo() and a property of something that is no node cannot be made again: since() answers null for every stretch that holds one, unnoted() names the first', () => {
	const { page, ledger, mark } = noting();
	const holder = { key: 1 };
	ledger.attr(page.title, 'data-a', '1');
	const prop = ledger.mark();
	ledger.prop(holder, 'key', 2);
	const between = ledger.mark();
	ledger.attr(page.title, 'data-b', '1');
	const undo = ledger.mark();
	ledger.undo(() => {});
	const after = ledger.mark();
	ledger.attr(page.title, 'data-c', '1');
	for (const [from, what] of [[mark, 'prop key'], [prop, 'prop key'], [between, 'undo'], [undo, 'undo']]) {
		assert.equal(ledger.since(from), null, `since ${from}`);
		assert.equal(ledger.unnoted(from), what, `unnoted since ${from}`);
	}
	assert.equal(ledger.since(after).length, 1, 'what comes after them can be');
	assert.equal(ledger.unnoted(after), null);
});

test('a property of a node of the page, a text too, can be made again', () => {
	const { page, ledger, mark } = noting();
	const text = page.title.childNodes[0];
	ledger.prop(page.para, 'scrollTop', 40);
	ledger.prop(text, 'nodeValue', 'Another title');
	const notes = ledger.since(mark);
	ledger.rollback(mark);
	assert.deepEqual([page.para.scrollTop, text.nodeValue], [0, 'Title']);
	assert.equal(ledger.redo(notes), true);
	assert.deepEqual([page.para.scrollTop, text.nodeValue], [40, 'Another title']);
});

test('a call that finds the page as it wants it leaves no note; one that is recorded all the same leaves one that can be made again', () => {
	const { page, stay, ledger, mark, entered } = noting();
	const gone = h(page.doc, 'p', {}, 'nowhere');
	ledger.attr(page.para, 'class', 'a  b');
	ledger.attr(page.para, 'data-none', null);
	ledger.cls(page.para, ['a'], ['none']);
	ledger.prop(page.fold, 'open', false);
	ledger.text(page.title.childNodes[0], 'Title');
	ledger.remove(gone);
	assert.equal(ledger.mark(), mark);
	assert.deepEqual(ledger.since(mark), []);
	// (style, insert and move record every time, the header says.)
	ledger.style(page.title, 'color', null);
	ledger.move(stay.fold, stay.contents, stay.list);
	const notes = ledger.since(mark);
	assert.equal(notes.length, 2);
	ledger.rollback(mark);
	assert.equal(ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), entered, 'changes that change nothing');
});

test('a mark past the end has nothing since it, one before the start has everything; without a mark since() and unnoted() take the whole ledger, and rollback() leaves it', () => {
	const { title } = articlePage();
	const ledger = createLedger();
	ledger.logbook(true);
	ledger.attr(title, 'data-a', '1');
	ledger.attr(title, 'data-b', '1');
	assert.deepEqual(ledger.since(99), []);
	assert.equal(ledger.since(-1).length, 2);
	assert.equal(ledger.since().length, 2);
	ledger.undo(() => {});
	assert.equal(ledger.unnoted(99), null);
	assert.equal(ledger.unnoted(-1), 'undo');
	assert.equal(ledger.unnoted(), 'undo');
	assert.equal(ledger.rollback(99).undone, 0);
	assert.equal(ledger.rollback().undone, 0);
	assert.equal(ledger.rollback(-1).undone, 3);
});

test('the notes are the caller\'s to keep: later changes, a roll-back, the end of the stay and the lists the calls were given leave them as they were', () => {
	const { page, ledger, mark } = noting();
	const [add, remove] = [['c'], ['b']];
	ledger.cls(page.para, add, remove);
	add.push('d');
	remove.push('a');
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	ledger.attr(page.title, 'data-later', '1');
	assert.equal(notes.length, 1);
	notes.push('something of the caller\'s own');
	assert.equal(ledger.since(mark).length, 2, 'and the ledger\'s own notes are not the caller\'s to change');
	notes.pop();
	ledger.rollback(mark);
	assert.equal(notes.length, 1);
	assert.equal(ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), changed, 'made again from the notes kept');
	ledger.restore();
	assert.equal(notes.length, 1);
});

// ---------------------------------------------------------------- every kind of change, made again

/**
 * Every kind of change that can be made again. Each is made on `on`: a paragraph with the author's own
 * spelling, a dropdown and a list, the page's or the edition's. `shapes`: the ledger's shape number moves
 * with it (it can alter which element is where, or whose it is). `reorders`: taken back, it leaves an
 * attribute as the last of its element (ledger.js, TO THE LETTER: the one thing no undo gives back).
 */
const CHANGES = [
	{ says: 'an attribute set where there was none', make: (ledger, on) => ledger.attr(on.para, 'data-x', 1) },
	{ says: 'an attribute set over another value', shapes: true, make: (ledger, on) => ledger.attr(on.para, 'class', 'c') },
	{ says: 'an attribute taken off', shapes: true, reorders: true, make: (ledger, on) => ledger.attr(on.para, 'id', null) },
	{ says: 'an inline property set where there was none', make: (ledger, on) => ledger.style(on.fold, '--pe-fit', 0.8) },
	{ says: 'an inline property set over the author\'s, with a priority', make: (ledger, on) => ledger.style(on.para, 'color', 'blue', 'important') },
	{ says: 'an inline property set without a priority over the author\'s, which has one', make: (ledger, on) => ledger.style(on.para.childNodes[1], 'color', 'blue') },
	{ says: 'an inline property taken off', make: (ledger, on) => ledger.style(on.para, 'color', null) },
	{ says: 'class names added and taken off', shapes: true, make: (ledger, on) => ledger.cls(on.para, ['c', 'a'], ['b', 'none']) },
	{ says: 'a class name added where there was no class attribute', shapes: true, make: (ledger, on) => ledger.cls(on.fold, ['pe-x']) },
	{ says: 'a property that writes an attribute', make: (ledger, on) => ledger.prop(on.fold, 'open', true) },
	{ says: 'a property that writes none', make: (ledger, on) => ledger.prop(on.fold, 'scrollTop', 40) },
	{ says: 'a text set', make: (ledger, on) => ledger.text(on.para.childNodes[0], 'uno ') },
	{ says: 'a text emptied', make: (ledger, on) => ledger.text(on.para.childNodes[2], '') },
	{ says: 'an element put in at the end, with what is in it', shapes: true, make: (ledger, on, doc) => ledger.insert(h(doc, 'div', { class: 'pe-note' }, 'a ', h(doc, 'i', {}, 'note')), on.para) },
	{ says: 'an element put in before another', shapes: true, make: (ledger, on, doc) => ledger.insert(h(doc, 'li', {}, 'new'), on.list, on.list.childNodes[1]) },
	{ says: 'a text put in before an element', shapes: true, make: (ledger, on, doc) => ledger.insert(doc.createTextNode('new '), on.para, on.para.childNodes[1]) },
	{ says: 'an element taken out', shapes: true, make: (ledger, on) => ledger.remove(on.list.childNodes[1]) },
	{ says: 'the last node of an element taken out', shapes: true, make: (ledger, on) => ledger.remove(on.para.childNodes[2]) },
	{ says: 'an element moved to the end of another', shapes: true, make: (ledger, on) => ledger.move(on.list.childNodes[0], on.fold) },
	{ says: 'an element moved before one of its own brothers', shapes: true, make: (ledger, on) => ledger.move(on.list.childNodes[2], on.list, on.list.childNodes[0]) },
	{ says: 'a text moved into another element', shapes: true, make: (ledger, on) => ledger.move(on.para.childNodes[0], on.fold, on.fold.childNodes[1]) },
];

for (const { says, make, shapes = false, reorders = false } of CHANGES) {
	test(`${says}: rolled back and made again the page is the same, node for node, in this stay and in a later one`, () => {
		for (const whose of ['the page\'s own', 'the edition\'s']) {
			const { page, stay, ledger, mark, untouched, entered } = noting();
			const { doc } = page;
			const back = { anyOrder: reorders };
			const moved = (act) => {
				const from = ledger.shape;
				act();
				return ledger.shape !== from;
			};

			assert.equal(moved(() => make(ledger, whose === 'the page\'s own' ? page : stay, doc)), shapes, `${whose}: the shape number`);
			const changed = pictureOf(doc);
			assert.notEqual(differenceOf(changed, entered), '', `${whose}: the change shows`);
			const notes = ledger.since(mark);
			assert.equal(notes.length, 1, `${whose}: one note`);

			assert.equal(moved(() => assert.deepEqual(ledger.rollback(mark), { undone: 1, failed: [] })), true, `${whose}: anything undone moves the shape number`);
			assertSamePicture(pictureOf(doc), entered, `${whose}, rolled back`, back);
			assert.equal(moved(() => assert.equal(ledger.redo(notes), true)), shapes, `${whose}: the shape number, made again`);
			assert.equal(ledger.size, mark + 1);
			assertSamePicture(pictureOf(doc), changed, `${whose}, made again`);

			// (The notes the ledger took of the change made again serve as the first ones do.)
			for (const from of [notes, ledger.since(mark)]) {
				const later = nextStay(page, stay);
				assert.equal(later.ledger.redo(from), true, `${whose}, in a later stay`);
				assert.equal(later.ledger.size, later.mark + 1);
				assertSamePicture(pictureOf(doc), changed, `${whose}, made again in a later stay`, { anew: later.anew });
				later.ledger.restore();
				assertSamePicture(pictureOf(doc), untouched, `${whose}, the later stay over`, back);
			}
		}
	});
}

test('the value of a change is noted as it was asked for: a number, an empty text, a priority, a property taken off with undefined', () => {
	const { page, ledger, mark, entered } = noting();
	const { para, fold } = page;
	ledger.attr(para, 'data-n', 0);
	ledger.attr(para, 'data-e', '');
	ledger.style(para, 'margin-top', 0, 'important');
	ledger.style(para, 'color', undefined);
	ledger.style(fold, '--pe-area', '641px');
	ledger.prop(fold, 'scrollTop', 12.5);
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	ledger.rollback(mark);
	assertSamePicture(pictureOf(page.doc), entered, 'rolled back');
	assert.equal(ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), changed, 'made again');
	assert.equal(para.getAttribute('data-n'), '0');
	assert.equal(para.getAttribute('data-e'), '');
	assert.equal(para.getAttribute('style'), 'margin-top: 0 !important;');
	assert.equal(fold.scrollTop, 12.5);
});

test('a change made on top of another of the same kind is made again on top of it: the last word stands, and a roll-back in the middle gives the first', () => {
	const { page, ledger, mark, untouched } = noting();
	const { title, para } = page;
	const text = title.childNodes[0];
	const say = (value) => {
		ledger.attr(title, 'data-n', value);
		ledger.style(para, 'color', value);
		ledger.text(text, value);
		ledger.cls(para, [`n${value}`]);
	};
	const read = () => [title.getAttribute('data-n'), para.style.getPropertyValue('color'), text.nodeValue, para.getAttribute('class')];
	say('1');
	const middle = ledger.mark();
	say('2');
	const notes = ledger.since(mark);
	ledger.rollback(mark);
	ledger.redo(notes);
	assert.deepEqual(read(), ['2', '2', '2', 'a b n1 n2']);
	ledger.rollback(middle);
	assert.deepEqual(read(), ['1', '1', '1', 'a b n1']);
	ledger.restore();
	assertSamePicture(pictureOf(page.doc), untouched, 'all of it taken back');
});

// ---------------------------------------------------------------- where a made node stands

test('a made node is found by the place it had when it was changed, whatever the changes before had done to its brothers', () => {
	const { page, stay, ledger, mark } = noting();
	const { list } = stay;
	const [x, y, z] = list.childNodes;
	ledger.remove(x);
	ledger.attr(y, 'data-n', '1'); // the first item now
	ledger.insert(h(page.doc, 'li', {}, 'new'), list, y);
	ledger.style(y, 'color', 'blue'); // the second
	ledger.move(z, list, list.childNodes[0]);
	ledger.text(y.childNodes[0], 'Y'); // the third
	ledger.attr(z, 'data-n', '2');
	ledger.attr(y, 'data-n', '3');
	assert.equal(itemsOf(list), 'z:2 new Y:3');
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	const later = nextStay(page, stay);
	assert.equal(later.ledger.redo(notes), true);
	assert.equal(itemsOf(later.stay.list), 'z:2 new Y:3');
	assert.equal(later.stay.list.childNodes[2].getAttribute('style'), 'color: blue;');
	assertSamePicture(pictureOf(page.doc), changed, 'made again', { anew: later.anew });
	assert.equal(itemsOf(list), 'x y z', 'the nodes of the stay that is over were not touched again');
});

test('a made node inside a page\'s node inside a made node is found from the nearest element outside everything made, its text too', () => {
	const { page, stay, ledger, mark } = noting();
	const item = page.list.childNodes[0]; // the page's, in the edition's unit; the number in it is the edition's
	assertSame(stay.number.parentNode, item);
	ledger.text(stay.number.childNodes[0], '2. ');
	ledger.attr(stay.number, 'data-n', '1');
	ledger.attr(item, 'data-n', '2');
	ledger.move(stay.number, item);
	ledger.style(stay.number, 'color', 'blue');
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	const later = nextStay(page, stay);
	assert.equal(later.ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), changed, 'made again', { anew: later.anew });
	assert.equal(item.textContent, 'x2. ');
	assert.equal(later.stay.number.getAttribute('data-n'), '1');
	assert.equal(stay.number.textContent, '1. ', 'the number of the stay that is over is as it was left');
});

test('the way to a made node starts at the nearest element of the page: what the page has put elsewhere since does not matter', () => {
	const { page, stay, ledger, mark } = noting();
	const { doc, article } = page;
	ledger.attr(stay.list.childNodes[1], 'data-n', '1');
	ledger.text(stay.number.childNodes[0], '7. ');
	const notes = ledger.since(mark);
	stay.ledger.restore();
	doc.body.insertBefore(h(doc, 'div', { class: 'banner' }, 'New'), article);
	article.appendChild(h(doc, 'p', {}, 'a last paragraph'));
	page.title.appendChild(h(doc, 'b', {}, '!'));
	const later = enterEdition(page);
	assert.equal(later.ledger.redo(notes), true);
	assert.equal(itemsOf(later.list), 'x y:1 z');
	assert.equal(later.number.textContent, '7. ');
});

test('a node of the page is found as itself wherever it stands: inside a unit made anew, and where no unit was made this time', () => {
	const { page, stay, ledger, mark } = noting();
	const item = page.list.childNodes[1];
	ledger.attr(item, 'data-n', '1');
	ledger.text(item.childNodes[0], 'Y');
	ledger.style(page.list, 'color', 'blue');
	const notes = ledger.since(mark);
	const later = nextStay(page, stay);
	assert.equal(later.ledger.redo(notes), true);
	assert.equal(itemsOf(page.list), '1. x Y:1 z');
	later.ledger.restore();
	const bare = createLedger(); // a stay that makes nothing
	assert.equal(bare.redo(notes), true);
	assert.equal(itemsOf(page.list), 'x Y:1 z');
	assert.equal(page.list.getAttribute('style'), 'color: blue;');
});

test('what the noted changes put in is put in again as the very node, and the changes on it and inside it are made on it again', () => {
	const { page, stay, ledger, mark } = noting();
	const { doc } = page;
	const slot = doc.createTextNode('1');
	const inner = h(doc, 'b', {}, 'inner');
	const outer = h(doc, 'div', { class: 'pe-row' }, 'row ', inner, slot);
	ledger.insert(outer, stay.contents, stay.fold);
	ledger.attr(outer, 'data-n', '1');
	ledger.text(slot, '2');
	const leaf = ledger.insert(h(doc, 'i', {}, 'leaf'), inner);
	ledger.style(leaf, 'color', 'blue');
	ledger.move(inner, outer, outer.childNodes[0]);
	ledger.remove(slot);
	ledger.insert(slot, inner, leaf); // taken out and put in again elsewhere: the same text
	ledger.text(slot, '3');
	ledger.move(page.title, outer); // the page's own, into it
	const changed = pictureOf(doc);
	const notes = ledger.since(mark);
	ledger.rollback(mark);
	assertSame(outer.parentNode, null);
	assert.equal(outer.textContent, 'row inner1', 'as it was when it was put in');
	for (let time = 1; time <= 2; time += 1) {
		assert.equal(ledger.redo(notes), true);
		assertSamePicture(pictureOf(doc), changed, `made again, time ${time}`);
		ledger.rollback(mark);
	}
	const later = nextStay(page, stay);
	assert.equal(later.ledger.redo(notes), true);
	assertSamePicture(pictureOf(doc), changed, 'made again in a later stay', { anew: later.anew });
	assertSame(later.stay.contents.childNodes[1], outer);
	assertSame([inner.parentNode, leaf.parentNode, slot.parentNode, page.title.parentNode], [outer, inner, inner, outer]);
});

test('a made node that a noted change took out is found by its place and taken out again, and what stood after it is where it was', () => {
	const { page, stay, ledger, mark } = noting();
	ledger.remove(stay.para);
	ledger.remove(stay.list.childNodes[2]);
	ledger.remove(stay.number.childNodes[0]);
	ledger.insert(page.doc.createTextNode('new '), stay.number);
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	const later = nextStay(page, stay);
	assert.equal(later.ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), changed, 'made again', { anew: later.anew });
	assertSame(later.stay.para.parentNode, null);
	assertSame(later.stay.contents.childNodes, [later.stay.fold, later.stay.list]);
	later.ledger.rollback(later.mark);
	assertSame(later.stay.contents.childNodes, [later.stay.para, later.stay.fold, later.stay.list]);
	assert.equal(later.stay.number.textContent, '1. ');
});

test('notes serve any number of later stays, and those a later stay takes of the changes made again serve in turn', () => {
	const { page, stay, ledger, mark, untouched } = noting();
	ledger.text(stay.number.childNodes[0], '2. ');
	ledger.insert(h(page.doc, 'li', {}, 'new'), stay.list, stay.list.childNodes[1]);
	ledger.cls(stay.list.childNodes[2], ['c']);
	const changed = pictureOf(page.doc);
	let notes = ledger.since(mark);
	let last = stay;
	for (let time = 1; time <= 4; time += 1) {
		const later = nextStay(page, last);
		later.ledger.logbook(time % 2 === 0); // (its own notes are taken every second time, and used from then on)
		assert.equal(later.ledger.redo(notes), true, `stay ${time}`);
		assertSamePicture(pictureOf(page.doc), changed, `stay ${time}`, { anew: [stay.made, later.stay.made] });
		if (time % 2 === 0) notes = later.ledger.since(later.mark);
		else assert.equal(later.ledger.since(later.mark), null, 'made again with the logbook off, the changes have no notes of their own');
		assert.equal(notes.length, 3);
		last = later.stay;
	}
	last.ledger.restore();
	assertSamePicture(pictureOf(page.doc), untouched, 'and the page is given back');
});

// ---------------------------------------------------------------- a note that cannot be made again

test('no node at the place, a node of another kind there, or the way\'s start gone from the page: redo() answers false and changes nothing', () => {
	const cases = {
		'nothing at the place: this stay made fewer': (later) => later.stay.list.removeChild(later.stay.list.childNodes[2]),
		'the way ends early: the list is a text now': (later, { doc }) => {
			later.stay.list.remove();
			later.stay.contents.appendChild(doc.createTextNode('no list'));
		},
		'an element of another kind': (later, { doc }) => {
			later.stay.list.removeChild(later.stay.list.childNodes[2]);
			later.stay.list.appendChild(h(doc, 'p', {}, 'no item'));
		},
		'a text where an element was': (later, { doc }) => {
			later.stay.list.removeChild(later.stay.list.childNodes[2]);
			later.stay.list.appendChild(doc.createTextNode('no item'));
		},
		'the page\'s element the way starts from is gone': (later, { article }) => article.remove(),
	};
	for (const [what, spoil] of Object.entries(cases)) {
		const { page, stay, ledger, mark } = noting();
		ledger.attr(stay.list.childNodes[2], 'data-n', '1');
		const notes = ledger.since(mark);
		const later = nextStay(page, stay);
		spoil(later, page);
		const found = pictureOf(page.doc);
		assert.equal(later.ledger.redo(notes), false, what);
		assert.equal(later.ledger.size, later.mark, `${what}: nothing recorded`);
		assertSamePicture(pictureOf(page.doc), found, `${what}: nothing changed`);
	}
});

/**
 * Notes whose node cannot be found any more, one for each way a kind of change can miss one: `make` makes the
 * change, `lose` is what the page's own script does to it before the notes are made again.
 */
const MISSING = [
	{ says: 'attr: its element', make: (ledger, { fold }) => ledger.attr(fold, 'data-x', '1'), lose: ({ fold }) => fold.remove() },
	{ says: 'style: its element', make: (ledger, { fold }) => ledger.style(fold, 'color', 'blue'), lose: ({ fold }) => fold.remove() },
	{ says: 'cls: its element', make: (ledger, { fold }) => ledger.cls(fold, ['c']), lose: ({ fold }) => fold.remove() },
	{ says: 'prop: its element', make: (ledger, { fold }) => ledger.prop(fold, 'open', true), lose: ({ fold }) => fold.remove() },
	{ says: 'text: its text', make: (ledger, { para }) => ledger.text(para.childNodes[0], 'uno '), lose: ({ para }) => para.childNodes[0].remove() },
	{ says: 'insert: the element it goes into', make: (ledger, { doc, fold }) => ledger.insert(h(doc, 'p', {}, 'new'), fold), lose: ({ fold }) => fold.remove() },
	{ says: 'insert: the node it goes before', make: (ledger, { doc, para }) => ledger.insert(h(doc, 'i', {}, 'new'), para, para.childNodes[1]), lose: ({ para }) => para.childNodes[1].remove() },
	{ says: 'remove: its node', make: (ledger, { fold }) => ledger.remove(fold), lose: ({ fold }) => fold.remove() },
	{ says: 'move: its node', make: (ledger, { fold, para }) => ledger.move(fold.childNodes[0], para), lose: ({ fold }) => fold.remove() },
	{ says: 'move: the element it goes into', make: (ledger, { fold, list }) => ledger.move(list.childNodes[1], fold), lose: ({ fold }) => fold.remove() },
	{ says: 'move: the node it goes before', make: (ledger, { list, para }) => ledger.move(list.childNodes[1], para, para.childNodes[1]), lose: ({ para }) => para.childNodes[1].remove() },
];

test('redo() stops at the first note whose node is not found, whatever its kind: the changes before it stand, it and those after it are not made, and a roll-back gives the page as it was', () => {
	for (const { says, make, lose } of MISSING) {
		const { page, ledger, mark } = noting();
		const { doc, title } = page;
		ledger.attr(title, 'data-before', '1');
		ledger.style(title, 'color', 'blue');
		make(ledger, page);
		ledger.attr(title, 'data-after', '1');
		const notes = ledger.since(mark);
		assert.equal(notes.length, 4);
		ledger.rollback(mark);
		lose(page);
		const found = pictureOf(doc);
		assert.equal(ledger.redo(notes), false, says);
		assert.equal(ledger.size, mark + 2, `${says}: the two changes before it were made`);
		assert.equal(ledger.since(mark).length, 2, `${says}: and noted, as the logbook is on`);
		assert.equal(title.hasAttribute('data-after'), false, `${says}: nothing after it`);
		const stands = pictureOf(doc);
		assert.deepEqual(ledger.rollback(mark), { undone: 2, failed: [] }, says);
		assertSamePicture(pictureOf(doc), found, `${says}: rolled back`);
		// What stood after the try that failed is what the first two changes alone make.
		assert.equal(ledger.redo(notes.slice(0, 2)), true, says);
		assertSamePicture(stands, pictureOf(doc), `${says}: nothing of the note that failed`);
	}
});

test('a node to be put in that stands somewhere already is not taken from there: redo() answers false, and a roll-back makes the notes good again', () => {
	const { page, stay, ledger, mark } = noting();
	const { doc } = page;
	const note = h(doc, 'p', {}, 'note');
	ledger.attr(page.title, 'data-x', '1');
	ledger.insert(note, stay.contents);
	ledger.attr(page.title, 'data-y', '1');
	const changed = pictureOf(doc);
	const notes = ledger.since(mark);
	assert.equal(ledger.redo(notes), false, 'made again on top of themselves');
	assert.equal(ledger.size, mark + 3, 'the change before it finds the page as it wants it and records nothing');
	assertSamePicture(pictureOf(doc), changed, 'nothing was put in twice or moved');
	ledger.rollback(mark);
	const shelf = h(doc, 'div', {}, note); // held by a node that is not in the page
	assert.equal(ledger.redo(notes), false);
	assertSame(note.parentNode, shelf);
	ledger.rollback(mark);
	note.remove();
	assert.equal(ledger.redo(notes), true);
	assertSamePicture(pictureOf(doc), changed, 'made again');
});

test('no notes at all are made again at once: true, and nothing is recorded', () => {
	const { page, ledger, mark, entered } = noting();
	assert.equal(ledger.redo([]), true);
	assert.equal(ledger.redo(ledger.since(mark)), true);
	assert.equal(ledger.size, mark);
	assertSamePicture(pictureOf(page.doc), entered, 'untouched');
});

// ---------------------------------------------------------------- roll-backs with the logbook on

test('a roll-back takes the notes back with their changes: a stretch is whole again once what spoilt it is undone', () => {
	const { page, stay, ledger, mark } = noting();
	const { title, para } = page;
	ledger.attr(title, 'data-kept', '1');
	const middle = ledger.mark();
	ledger.attr(title, 'data-gone', '1');
	ledger.undo(() => {});
	ledger.attr(title, 'data-gone-too', '1');
	assert.equal(ledger.since(mark), null);
	assert.equal(ledger.unnoted(mark), 'undo');
	assert.equal(ledger.rollback(middle).undone, 3);
	assert.equal(ledger.since(mark).length, 1);
	assert.equal(ledger.unnoted(mark), null);
	assert.deepEqual(ledger.since(middle), []);
	ledger.logbook(false);
	ledger.attr(para, 'data-quiet', '1');
	assert.equal(ledger.unnoted(mark), 'attr data-quiet');
	ledger.rollback(middle);
	ledger.logbook(true);
	ledger.text(stay.number.childNodes[0], '2. ');
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	assert.equal(notes.length, 2, 'the changes that still stand, and no others');
	const later = nextStay(page, stay);
	assert.equal(later.ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), changed, 'what stood, made again', { anew: later.anew });
	assert.deepEqual(title.getAttributeNames(), ['id', 'data-kept']);
});

test('an undo that fails takes its note with it: the notes of what stands before it and of what comes after it stay in step', () => {
	const { page, ledger, mark } = noting();
	const { title, para, fold } = page;
	ledger.attr(title, 'data-a', '1');
	const middle = ledger.mark();
	ledger.attr(para, 'class', 'c');
	ledger.undo(() => {
		throw new Error('cannot');
	});
	ledger.prop(fold, 'open', true);
	para.refuses = (name) => name === 'class';
	const result = ledger.rollback(middle);
	delete para.refuses;
	assert.deepEqual(result, { undone: 1, failed: [{ what: 'undo', message: 'cannot' }, { what: 'attr class', message: 'setAttribute refused: class' }] });
	assert.equal(ledger.since(mark).length, 1);
	assert.deepEqual(ledger.since(middle), []);
	ledger.attr(fold, 'data-b', '1');
	const notes = ledger.since(mark);
	assert.equal(notes.length, 2);
	ledger.rollback(mark);
	assert.equal(ledger.redo(notes), true);
	assert.deepEqual([title.getAttribute('data-a'), fold.getAttribute('data-b'), fold.open], ['1', '1', false]);
});

test('a call that is refused, by the ledger or by the page, leaves no entry and no note: what follows is noted in step', () => {
	const { page, ledger, mark, entered } = noting();
	const { doc, title, para, fold, list } = page;
	const comment = { nodeType: 8, nodeValue: 'a comment', parentNode: null };
	para.refuses = (name) => name === 'data-x';
	assert.throws(() => ledger.text(para, 'x'), TypeError);
	assert.throws(() => ledger.insert(comment, para), TypeError);
	assert.throws(() => ledger.attr(para, 'data-x', '1'), /refused/);
	assert.throws(() => ledger.insert(h(doc, 'i', {}, 'new'), para, title), /NotFoundError/);
	assert.throws(() => ledger.move(list, list.childNodes[0]), /HierarchyRequestError/);
	delete para.refuses;
	assert.equal(ledger.size, mark);
	assertSamePicture(pictureOf(doc), entered, 'the page as it was');
	ledger.attr(fold, 'data-x', '1');
	assert.equal(ledger.since(mark).length, 1);
	assert.equal(ledger.unnoted(mark), null);
});

test('what the page\'s own script takes out or moves while the changes stand makes no roll-back fail: a node whose neighbour is elsewhere by then goes back last', () => {
	const { page, ledger, mark, entered } = noting();
	const note = ledger.insert(h(page.doc, 'p', {}, 'note'), page.article);
	note.remove();
	assert.deepEqual(ledger.rollback(mark), { undone: 1, failed: [] });
	assertSamePicture(pictureOf(page.doc), entered, 'the node put in is gone already');
	for (const take of [(own, x) => own.remove(x), (own, x, { fold }) => own.move(x, fold)]) {
		const other = noting();
		const [x, y, z] = other.stay.list.childNodes;
		take(other.ledger, x, other.stay);
		other.page.title.appendChild(y);
		assert.deepEqual(other.ledger.rollback(other.mark), { undone: 1, failed: [] });
		assertSame(other.stay.list.childNodes, [z, x]);
	}
});

test('class names someone else adds or takes off while the ledger\'s change stands stay so when that is taken back', () => {
	const { para } = articlePage();
	const ledger = createLedger();
	ledger.cls(para, ['c'], ['a']);
	para.classList.add('own');
	para.classList.remove('b');
	ledger.restore();
	assert.deepEqual([...para.classList].sort(), ['a', 'own']);
});

test('restore() empties the logbook with the ledger, and leaves it on: the ledger notes what comes next', () => {
	const { page, stay, ledger, untouched } = noting();
	ledger.attr(page.title, 'data-x', '1');
	assert.equal(ledger.since(0), null, 'the edition entered with the logbook off');
	ledger.restore();
	assertSamePicture(pictureOf(page.doc), untouched, 'given back');
	assert.deepEqual([ledger.since(0), ledger.unnoted(0), ledger.mark()], [[], null, 0]);
	ledger.insert(stay.contents, page.article);
	assert.equal(ledger.since(0).length, 1);
});

// ---------------------------------------------------------------- by chance

test('forty changes by chance, of every kind: rolled back to any point the page is as it was then, made again it is the same, in this stay and in later ones', () => {
	for (let seed = 1; seed <= 150; seed += 1) {
		const chance = chanceOf(seed);
		const { page, stay, ledger, mark, untouched, entered } = noting();
		const { doc } = page;
		// (Every second time the page is looked at on the way. A browser writes a style attribute out only when
		// it is asked for, so where that one stands among the others hangs on when somebody looked.)
		const look = seed % 2 === 0;
		// (Every third time some of the changes are tries that are rolled back, as the settle's are. A try that
		// took an attribute off leaves it as its element's last, which no note says: the header of ledger.js.)
		const tries = seed % 3 === 0;
		let points = []; // the points passed that still stand, each with the page as it was then
		for (let step = 0; step < 40; step += 1) {
			if (chance.below(8) === 0) points.push({ mark: ledger.mark(), then: look ? pictureOf(doc) : null });
			if (tries && points.length && chance.below(10) === 0) {
				const back = chance.of(points).mark;
				ledger.rollback(back);
				points = points.filter((point) => point.mark <= back);
			} else changeByChance(chance, ledger, page);
		}
		const about = `seed ${seed}`;
		const again = { anyOrder: tries || look };
		const changed = pictureOf(doc);
		const notes = ledger.since(mark);
		assert.equal(notes.length, ledger.size - mark, about);
		const middle = mark + chance.below(notes.length + 1);
		const tail = ledger.since(middle);
		assert.deepEqual(ledger.rollback(middle), { undone: tail.length, failed: [] }, about);
		assert.equal(ledger.redo(tail), true, `${about}: the last ${tail.length} changes`);
		if (look) assertSamePicture(pictureOf(doc), changed, `${about}: the last ${tail.length} changes made again`, again);
		assert.deepEqual(ledger.rollback(mark), { undone: notes.length, failed: [] }, about);
		if (look) assertSamePicture(pictureOf(doc), entered, `${about}: rolled back`, again);
		assert.equal(ledger.redo(notes), true, about);
		assertSamePicture(pictureOf(doc), changed, `${about}: made again`, again);
		assert.equal(ledger.size, mark + notes.length, `${about}: as many changes as the first time`);
		const taken = ledger.since(mark);
		for (const { mark: point, then } of points.reverse()) {
			ledger.rollback(point);
			if (look) assertSamePicture(pictureOf(doc), then, `${about}: rolled back to ${point}`, again);
		}
		let last = stay;
		for (const from of [notes, taken, notes]) {
			const later = nextStay(page, last);
			assert.equal(later.ledger.redo(from), true, `${about}, a later stay`);
			assertSamePicture(pictureOf(doc), changed, `${about}: made again in a later stay`, { ...again, anew: [stay.made, later.stay.made] });
			last = later.stay;
		}
		last.ledger.restore();
		assertSamePicture(pictureOf(doc), untouched, `${about}: given back`, { anyOrder: true });
	}
});

test('the logbook notes and changes nothing: with it on and with it off the same calls make the same page, the same record and the same shape number', () => {
	for (let seed = 1; seed <= 60; seed += 1) {
		const seen = [true, false].map((on) => {
			const chance = chanceOf(seed);
			const page = articlePage();
			const { ledger } = enterEdition(page);
			ledger.logbook(on);
			let told = 0;
			ledger.watch(() => {
				told += 1;
			});
			for (let step = 0; step < 25; step += 1) changeByChance(chance, ledger, page);
			const changed = pageText(page.doc);
			const count = [ledger.size, ledger.shape, told];
			const result = ledger.restore();
			return { changed, count, result, back: pageText(page.doc) };
		});
		assert.deepEqual(seen[0], seen[1], `seed ${seed}`);
	}
});

// ---------------------------------------------------------------- promised, and not so yet

/**
 * What the header promises of every stretch that since() gives notes for: they can be made again. An answer
 * of null keeps the promise too, as it says that they cannot be.
 */
function assertMadeAgain(redone, notes, message) {
	if (notes !== null) assert.equal(redone, true, `${message}: since() gave its notes, so redo() makes them again`);
}

test('a text the edition put straight into an element of the page is found again in a later stay', {
	todo: 'inMade() goes by the mark, which a text cannot carry: the note says nothing of its place, and redo() answers false',
}, () => {
	const page = articlePage();
	const enter = () => {
		const ledger = createLedger();
		return { ledger, text: ledger.insert(page.doc.createTextNode(' (1)'), page.title) };
	};
	const first = enter();
	first.ledger.logbook(true);
	const mark = first.ledger.mark();
	first.ledger.text(first.text, ' (2)');
	const notes = first.ledger.since(mark);
	first.ledger.restore();
	const later = enter();
	assertMadeAgain(later.ledger.redo(notes ?? []), notes, 'the text');
	if (notes) assert.equal(page.title.textContent, 'Title (2)');
});

test('a part of what the edition made, moved out of it into the page, is found again in a later stay', {
	todo: 'only the top of what insert() puts in carries the mark: moved out of it a part no longer counts as made, its note says nothing of its place, and redo() answers false',
}, () => {
	const { page, stay, ledger, mark } = noting();
	const item = stay.list.childNodes[1];
	ledger.move(item, page.fold);
	ledger.attr(item, 'data-n', '1');
	const changed = pictureOf(page.doc);
	const notes = ledger.since(mark);
	const later = nextStay(page, stay);
	assertMadeAgain(later.ledger.redo(notes ?? []), notes, 'the item');
	if (notes) assertSamePicture(pictureOf(page.doc), changed, 'made again', { anew: later.anew });
});

test('changes of a node that is not in the page when they are made can be made again on the very same page, or since() says that they cannot', {
	todo: 'since() gives their notes, but nodeOf() finds no node that is out of the page: redo() answers false',
}, () => {
	const stretches = {
		'taken out and moved back in elsewhere': (ledger, { fold, list }) => {
			ledger.remove(fold);
			ledger.move(fold, list);
		},
		'taken out, and changed while it is out': (ledger, { fold }) => {
			ledger.remove(fold);
			ledger.attr(fold, 'data-x', '1');
		},
		'a new element changed before it is put in': (ledger, { doc, article }) => {
			const note = h(doc, 'p', {}, 'note');
			ledger.cls(note, ['pe-note']);
			ledger.insert(note, article);
		},
		'a new element put in with move()': (ledger, { doc, article }) => ledger.move(h(doc, 'p', {}, 'note'), article),
		'a wrapper filled before it is put in': (ledger, { doc, article, fold }) => {
			const wrapper = h(doc, 'div', { class: 'pe-wrap', [MADE]: '' });
			ledger.move(fold, wrapper);
			ledger.insert(wrapper, article);
		},
	};
	const broken = [];
	for (const [what, make] of Object.entries(stretches)) {
		const { page, ledger, mark, entered } = noting();
		make(ledger, page);
		const changed = pictureOf(page.doc);
		const notes = ledger.since(mark);
		ledger.rollback(mark);
		assertSamePicture(pictureOf(page.doc), entered, `${what}: rolled back`);
		if (notes === null) continue;
		// (The mark insert() gives a node stays on it when it is taken out: the second time it comes first.)
		if (!ledger.redo(notes)) broken.push(what);
		else assertSamePicture(pictureOf(page.doc), changed, `${what}: made again`, { anyOrder: true });
	}
	assert.deepEqual(broken, [], 'stretches with notes that redo() cannot make again');
});

test('a note whose places no longer fit together is answered with false, as one whose node is not found: redo() does not throw', () => {
	const cases = {
		'insert, before a node that stands in another element now': {
			make: (ledger, { doc, article, fold }) => ledger.insert(h(doc, 'p', {}, 'new'), article, fold),
			meanwhile: ({ fold, title }) => title.appendChild(fold),
		},
		'move, before a node that stands in another element now': {
			make: (ledger, { article, title, fold }) => ledger.move(title, article, fold),
			meanwhile: ({ fold, para }) => para.appendChild(fold),
		},
		'move, into an element that stands inside the node now': {
			make: (ledger, { title, fold }) => ledger.move(title, fold),
			meanwhile: ({ fold, title }) => title.appendChild(fold),
		},
	};
	const thrown = [];
	for (const [what, { make, meanwhile }] of Object.entries(cases)) {
		const { page, ledger, mark } = noting();
		make(ledger, page);
		const notes = ledger.since(mark);
		ledger.rollback(mark);
		meanwhile(page); // the page's own script, between two stays
		const found = pictureOf(page.doc);
		try {
			assert.equal(ledger.redo(notes), false, what);
		} catch (error) {
			if (error instanceof assert.AssertionError) throw error;
			thrown.push(`${what}: ${error.message}`);
		}
		assert.equal(ledger.size, mark, `${what}: nothing recorded`);
		assertSamePicture(pictureOf(page.doc), found, `${what}: nothing changed`);
	}
	assert.deepEqual(thrown, []);
});

test('a property that writes an attribute (an id, a class name) leaves none behind where there was none, once it is rolled back', () => {
	const { page, ledger, mark, entered } = noting();
	ledger.prop(page.fold, 'id', 'fold');
	ledger.prop(page.fold, 'className', 'pe-fold');
	ledger.rollback(mark);
	assertSamePicture(pictureOf(page.doc), entered, 'rolled back');
});

/** The sides of a margin. */
const SIDES = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'];

/**
 * Gives an element an inline style that knows the shorthand `margin`, one value for all sides, as a browser's
 * does (as far as the tests below need it). Written, set or taken off whole it is its four sides. Read whole it
 * is '' where a side is missing or unlike the others, and it is spelled whole while all are there and alike. A
 * side that a whole margin with a var() in it gave has no value of its own: it reads '' and is spelled empty
 * (CSSOM, getPropertyValue; CSS Custom Properties, "Variables in Shorthand Properties").
 */
function knowMargin(element) {
	const spell = (property, value, priority) => `${property}: ${value}${priority ? ' !important' : ''};`;
	const own = (side) => (side.pending ? '' : side.value);
	const parts = (property) => (property === 'margin' ? SIDES : [property]);
	element.style = new (class extends element.style.constructor {
		list() {
			if (this.kept === null) {
				this.kept = super.list().flatMap((one) => parts(one.property).map((property) => ({ ...one, property, pending: one.property === 'margin' && one.value.includes('var(') })));
			}
			return this.kept;
		}

		/** One of the four sides where all are there and alike, or null. */
		whole() {
			const [first, ...others] = SIDES.map((property) => this.list().find((one) => one.property === property));
			return first && others.every((one) => one && one.value === first.value && one.priority === first.priority) ? first : null;
		}

		get cssText() {
			const whole = this.whole();
			const rest = this.list().filter((one) => !whole || !SIDES.includes(one.property));
			return [...(whole ? [spell('margin', whole.value, whole.priority)] : []), ...rest.map((one) => spell(one.property, own(one), one.priority))].join(' ');
		}

		getPropertyValue(property) {
			if (property === 'margin') return this.whole() ? this.whole().value : '';
			const found = this.list().find((one) => one.property === property);
			return found ? own(found) : '';
		}

		getPropertyPriority(property) {
			if (property === 'margin') return this.whole() ? this.whole().priority : '';
			return super.getPropertyPriority(property);
		}

		setProperty(property, value, priority) {
			for (const part of parts(property)) super.setProperty(part, value, priority);
		}

		removeProperty(property) {
			for (const part of parts(property)) super.removeProperty(part);
		}

		settle() {
			if (!this.pending) return;
			this.pending = false;
			this.element.held.set('style', this.cssText);
		}
	})(element);
}

/** An author's inline style, as its attribute reads once the ledger has set `property` on the element and taken it back. */
function afterStyle(author, property, value) {
	const { fold } = articlePage();
	const ledger = createLedger();
	knowMargin(fold);
	fold.setAttribute('style', author);
	ledger.style(fold, property, value, 'important');
	assert.deepEqual([fold.style.getPropertyValue(property), fold.style.getPropertyPriority(property)], [value, 'important']);
	ledger.restore();
	return fold.getAttribute('style');
}

test('one side of a margin set over the author\'s whole margin, a side over that side, the whole over the whole: taken back, the author\'s style is as it was written', () => {
	assert.equal(afterStyle('margin:4px', 'margin-top', '1px'), 'margin:4px');
	assert.equal(afterStyle('margin-top:4px', 'margin-top', '1px'), 'margin-top:4px');
	assert.equal(afterStyle('margin-top:var(--gap)', 'margin-top', '1px'), 'margin-top:var(--gap)');
	assert.equal(afterStyle('margin:4px', 'margin', '0'), 'margin:4px');
	assert.equal(afterStyle('color:red', 'margin', '0'), 'color:red');
});

test('one side of a margin set over the author\'s whole margin, which is a var(): taken back, the author\'s style is as it was written', () => {
	assert.equal(afterStyle('margin:var(--gap)', 'margin-top', '1px'), 'margin:var(--gap)');
});

test('a whole margin set over the one side the author wrote: taken back, the author\'s style is as it was written', () => {
	assert.equal(afterStyle('margin-top:4px', 'margin', '0'), 'margin-top:4px');
});

test('restore() never throws, whatever an undo throws, and the changes before that one are taken back', () => {
	const things = {
		'an error': new Error('cannot'),
		nothing: undefined,
		'a symbol': Symbol('cannot'),
		'an object that cannot be written as text': Object.create(null),
		'an error whose message cannot be read': {
			get message() {
				throw new Error('gone');
			},
		},
	};
	const broken = [];
	for (const [what, thing] of Object.entries(things)) {
		const { title } = articlePage();
		const ledger = createLedger();
		ledger.attr(title, 'data-x', '1');
		ledger.undo(() => {
			throw thing;
		});
		try {
			ledger.restore();
		} catch {
			broken.push(`${what}: restore() throws`);
		}
		if (title.hasAttribute('data-x')) broken.push(`${what}: the change before it stands`);
	}
	assert.deepEqual(broken, []);
});

test('an inline style someone else changes while the ledger\'s change stands is kept when that is taken back, though it is the same property', () => {
	const { para } = articlePage();
	const ledger = createLedger();
	ledger.style(para, 'color', 'blue');
	para.style.setProperty('color', 'green'); // the page's own script
	ledger.restore();
	assert.equal(para.style.getPropertyValue('color'), 'green');
});
