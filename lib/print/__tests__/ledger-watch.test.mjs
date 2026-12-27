/**
 * ledger-watch.test.mjs: which nodes the print engine's ledger tells its watchers (../ledger.js, tell() and
 * watch()): the nodes about to be changed, put in, taken out or moved, with the node they go before or that
 * stands after them; at a roll-back those of every change that is undone; null where the ledger cannot say.
 * The settle's layout looks again only at what it is told of (measure/paginate.js > touch), so a node that
 * changes without being named is one it reads wrong. And the watchers' own work, a layout that goes: what it
 * must not spoil in what the ledger notes and puts back. That a watcher is told before the page changes, and
 * by which calls, is in ledger.test.mjs. The page is t1-ledgerPage.mjs's.
 * Run with `node --test shared/lib/print/__tests__/ledger-watch.test.mjs`.
 *
 * A TEST MARKED todo
 *   says what ledger.js's comments promise and its code does not do yet, as in ledger-logbook.test.mjs.
 *
 * HOW TO CHANGE IT
 *   A new kind of change in the ledger gets a line in TOLD with the nodes it must name.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createLedger } from '../ledger.js';
import { h, pageText } from './fakeDom.mjs';
import { articlePage, assertSamePicture, changeByChance, chanceOf, enterEdition, pictureOf } from './t1-ledgerPage.mjs';

/** Fails unless `told` names the nodes of `nodes`, each and no others, in any order and as often as it likes; null is null. */
function assertNamed(told, nodes, message) {
	if (nodes === null || told === null) {
		assert.ok(told === nodes, `${message}: ${told === null ? 'null, though the ledger knows the nodes' : 'nodes, where the ledger cannot say'}`);
		return;
	}
	const brief = (list) => list.map((node) => (node.nodeType === 1 ? `<${node.localName}>` : JSON.stringify(node.nodeValue))).join(' ');
	const missing = nodes.filter((node) => !told.includes(node));
	const extra = told.filter((node) => !nodes.includes(node));
	assert.ok(missing.length === 0 && extra.length === 0, `${message}: ${brief(told)} told, ${brief(nodes)} meant`);
}

/** Every word a ledger's watchers are given from now on. (One that names no node says nothing of any: it is left out.) */
function wordsOf(ledger) {
	const words = [];
	ledger.watch((nodes) => {
		if (nodes === null || nodes.length > 0) words.push(nodes);
	});
	return words;
}

/** What each call must name, on a page of articlePage(): `act` makes the change, `nodes` are read before it is made. */
const TOLD = [
	{ says: 'attr: the element', act: (ledger, { para }) => ledger.attr(para, 'data-x', '1'), nodes: ({ para }) => [para] },
	{ says: 'attr that takes one off: the element', act: (ledger, { para }) => ledger.attr(para, 'class', null), nodes: ({ para }) => [para] },
	{ says: 'style: the element', act: (ledger, { para }) => ledger.style(para, 'color', 'blue', 'important'), nodes: ({ para }) => [para] },
	{ says: 'style to what it is: the element all the same', act: (ledger, { para }) => ledger.style(para, 'color', 'red'), nodes: ({ para }) => [para] },
	{ says: 'cls: the element', act: (ledger, { para }) => ledger.cls(para, ['c'], ['a']), nodes: ({ para }) => [para] },
	{ says: 'prop of an element: the element', act: (ledger, { fold }) => ledger.prop(fold, 'open', true), nodes: ({ fold }) => [fold] },
	{ says: 'prop of a text: the text', act: (ledger, { title }) => ledger.prop(title.childNodes[0], 'nodeValue', 'T'), nodes: ({ title }) => [title.childNodes[0]] },
	{ says: 'prop of something that is no node: null', act: (ledger) => ledger.prop({ key: 1 }, 'key', 2), nodes: () => null },
	{ says: 'text: the text', act: (ledger, { title }) => ledger.text(title.childNodes[0], 'T'), nodes: ({ title }) => [title.childNodes[0]] },
	{ says: 'insert at the end: the new node', act: (ledger, { para }, fresh) => ledger.insert(fresh, para), nodes: (page, fresh) => [fresh] },
	{ says: 'insert before another: the new node and the one it goes before', act: (ledger, { para }, fresh) => ledger.insert(fresh, para, para.childNodes[1]), nodes: ({ para }, fresh) => [fresh, para.childNodes[1]] },
	{ says: 'remove: the node and the one after it', act: (ledger, { list }) => ledger.remove(list.childNodes[0]), nodes: ({ list }) => [list.childNodes[0], list.childNodes[1]] },
	{ says: 'remove of the last: the node', act: (ledger, { list }) => ledger.remove(list.childNodes[2]), nodes: ({ list }) => [list.childNodes[2]] },
	{ says: 'move to the end of another: the node and the one after it', act: (ledger, { list, fold }) => ledger.move(list.childNodes[0], fold), nodes: ({ list }) => [list.childNodes[0], list.childNodes[1]] },
	{ says: 'move before another: the node, that one, and the one after it', act: (ledger, { list, para }) => ledger.move(list.childNodes[0], para, para.childNodes[1]), nodes: ({ list, para }) => [list.childNodes[0], para.childNodes[1], list.childNodes[1]] },
	{ says: 'move of the last to the end of another: the node', act: (ledger, { list, fold }) => ledger.move(list.childNodes[2], fold), nodes: ({ list }) => [list.childNodes[2]] },
	{ says: 'move of a node that stands nowhere: the node and the one it goes before', act: (ledger, { para }, fresh) => ledger.move(fresh, para, para.childNodes[0]), nodes: ({ para }, fresh) => [fresh, para.childNodes[0]] },
	{ says: 'undo(fn): null, whoever made the change alone knows', act: (ledger) => ledger.undo(() => {}), nodes: () => null },
];

test('every call tells the watchers which nodes it is about to change, once, and null where it cannot say; a roll-back of it names the same', () => {
	for (const on of [false, true]) {
		for (const { says, act, nodes } of TOLD) {
			const page = articlePage();
			const ledger = createLedger();
			ledger.logbook(on);
			const words = wordsOf(ledger);
			const fresh = h(page.doc, 'i', {}, 'new');
			const untouched = pictureOf(page.doc);
			const meant = nodes(page, fresh);
			const about = `${says} (the logbook ${on ? 'on' : 'off'})`;
			act(ledger, page, fresh);
			assert.equal(words.length, 1, `${about}: told once`);
			assertNamed(words[0], meant, about);
			ledger.rollback(0);
			assert.equal(words.length, 2, `${about}: told once of the roll-back`);
			assertNamed(words[1], meant, `${about}, rolled back`);
			assertSamePicture(pictureOf(page.doc), untouched, `${about}, rolled back`, { anyOrder: true });
		}
	}
});

test('a roll-back names the nodes of all the changes it undoes and of none that stand, in one word', () => {
	const { doc, title, para, fold, list } = articlePage();
	const ledger = createLedger();
	const words = wordsOf(ledger);
	const [x, y, z] = list.childNodes;
	const row = h(doc, 'li', {}, 'new');
	ledger.attr(title, 'data-x', '1');
	const mark = ledger.mark();
	ledger.style(para, 'color', 'blue');
	ledger.insert(row, list, y);
	const later = ledger.mark();
	ledger.text(fold.childNodes[0].childNodes[0], 'Less');
	ledger.move(z, list, x);
	ledger.remove(x);
	words.length = 0;
	ledger.rollback(later);
	assert.equal(words.length, 1);
	assertNamed(words[0], [fold.childNodes[0].childNodes[0], z, x, row], 'the last three changes: the text; the item moved and the one it went before; the item taken out and the one after it');
	ledger.rollback(mark);
	assert.equal(words.length, 2);
	assertNamed(words[1], [para, row, y], 'the two before them');
	ledger.rollback(mark);
	assert.equal(words.length, 2, 'nothing left to undo: nobody is told');
	ledger.restore();
	assert.equal(words.length, 3);
	assertNamed(words[2], [title], 'the first change');
});

test('a roll-back that undoes a change without nodes names none: null, wherever that change stands among the others it undoes', () => {
	const nameless = { 'undo(fn)': (ledger) => ledger.undo(() => {}), 'a property of no node': (ledger) => ledger.prop({ key: 1 }, 'key', 2) };
	for (const [what, act] of Object.entries(nameless)) {
		for (const place of [0, 1, 2]) {
			const { title } = articlePage();
			const ledger = createLedger();
			const change = () => {
				for (const step of [0, 1, 2]) {
					if (step === place) act(ledger);
					else ledger.attr(title, `data-${step}`, '1');
				}
			};
			change();
			const words = wordsOf(ledger);
			ledger.restore();
			assert.deepEqual(words, [null], `${what}, change ${place} of three, undone with the others`);
			change();
			words.length = 0;
			for (const left of [2, 1, 0]) ledger.rollback(left); // one at a time, the newest first
			assert.deepEqual(words.map((nodes) => nodes === null), [2, 1, 0].map((step) => step === place), `${what}, change ${place} of three, each undone by itself`);
		}
	}
});

test('changes made again tell their nodes one by one, as the first time; in a later stay they are that stay\'s own nodes', () => {
	const page = articlePage();
	const row = h(page.doc, 'li', {}, 'new');
	const stay = enterEdition(page);
	const [x, y, z] = stay.list.childNodes;
	const words = wordsOf(stay.ledger);
	stay.ledger.logbook(true);
	const mark = stay.ledger.mark();
	stay.ledger.attr(y, 'data-n', '1');
	stay.ledger.insert(row, stay.list, x);
	stay.ledger.text(stay.number.childNodes[0], '2. ');
	stay.ledger.move(z, stay.list, row);
	const check = (told, [nodes, number], when) => {
		assert.equal(told.length, 4, when);
		assertNamed(told[0], [nodes[1]], `attr, ${when}`);
		assertNamed(told[1], [row, nodes[0]], `insert, ${when}`);
		assertNamed(told[2], [number.childNodes[0]], `text, ${when}`);
		assertNamed(told[3], [nodes[2], row], `move, ${when}`);
	};
	check(words, [[x, y, z], stay.number], 'the first time');
	const notes = stay.ledger.since(mark);
	stay.ledger.rollback(mark);
	words.length = 0;
	assert.equal(stay.ledger.redo(notes), true);
	check(words, [[x, y, z], stay.number], 'made again');
	stay.ledger.restore();
	const later = enterEdition(page);
	const own = [later.list.childNodes.slice(), later.number];
	const heard = wordsOf(later.ledger);
	assert.equal(later.ledger.redo(notes), true);
	check(heard, own, 'made again in a later stay');
});

/** What changed between two pictures of a page and is not among `nodes`: the first such thing, in words, or ''. */
function leftOut(before, after, nodes) {
	const told = new Set(nodes);
	const says = (line) => `${[line.tag, ...line.attributes].join(' ')}${line.rest}`;
	const said = new Map(before.map((line) => [line.node, says(line)]));
	for (const line of after) if (said.has(line.node) && said.get(line.node) !== says(line) && !told.has(line.node)) return `${said.get(line.node)} became ${says(line)}`;
	// Put in, taken out or moved: with the nodes told left out, every parent that was there and is there holds the same, in the same order.
	const childrenIn = (picture) => {
		const held = new Map(picture.map((line) => [line.node, []]));
		for (const { node, parent } of picture) if (held.has(parent) && !told.has(node)) held.get(parent).push(node);
		return held;
	};
	const [was, is] = [childrenIn(before), childrenIn(after)];
	for (const [parent, children] of was) {
		if (!is.has(parent)) continue; // (gone with what held it)
		const now = is.get(parent);
		if (now.length !== children.length || now.some((node, at) => node !== children[at])) return `the children of <${parent.localName}> changed`;
	}
	return '';
}

test('whatever a call or a roll-back changes was named before it changed: a hundred and fifty pages, thirty changes on each, by chance', () => {
	for (let seed = 1; seed <= 150; seed += 1) {
		const chance = chanceOf(seed);
		const page = articlePage();
		const { ledger } = enterEdition(page);
		ledger.logbook(true);
		const words = [];
		ledger.watch((nodes) => words.push({ nodes, page: pageText(page.doc) }));
		const marks = [ledger.mark()];
		const step = (act, what) => {
			const before = pictureOf(page.doc);
			const text = pageText(page.doc);
			words.length = 0;
			const about = `seed ${seed}, ${act() || what}`;
			const after = pictureOf(page.doc);
			if (words.length === 0) {
				assertSamePicture(after, before, `${about}: nobody was told`);
				return;
			}
			assert.equal(words[0].page, text, `${about}: told before the page changed`);
			assert.ok(words.every(({ nodes }) => nodes !== null), `${about}: the ledger knows the nodes of every one of these changes`);
			assert.equal(leftOut(before, after, words.flatMap(({ nodes }) => nodes)), '', `${about}: changed, and not named`);
		};
		for (let at = 0; at < 30; at += 1) {
			if (chance.below(6) === 0) marks.push(ledger.mark());
			if (chance.below(8) === 0) step(() => void ledger.rollback(chance.of(marks)), 'a roll-back');
			else step(() => changeByChance(chance, ledger, page));
		}
		const notes = ledger.since(marks[0]);
		step(() => void ledger.rollback(marks[0]), 'the roll-back of all of it');
		for (const [at, note] of notes.entries()) step(() => assert.equal(ledger.redo([note]), true), `note ${at} made again`);
		step(() => void ledger.restore(), 'the end of the stay');
	}
});

test('asking the ledger, turning its logbook on or off, and a call that is refused tell nobody', () => {
	const { doc, title, para } = articlePage();
	const ledger = createLedger();
	ledger.logbook(true);
	ledger.attr(title, 'data-x', '1');
	const words = wordsOf(ledger);
	ledger.logbook(false);
	ledger.logbook(true);
	ledger.mark();
	ledger.since(0);
	ledger.unnoted(0);
	ledger.redo([]);
	assert.throws(() => ledger.text(para, 'x'), TypeError);
	assert.throws(() => ledger.insert(doc, para), TypeError);
	assert.equal(words.length, 0);
});

test('a watcher that throws, one that stops itself when it is told and one that comes then: the change is made and noted, and every other watcher is told', () => {
	const page = articlePage();
	const ledger = createLedger();
	ledger.logbook(true);
	const heard = { before: 0, once: 0, after: 0, late: 0 };
	ledger.watch(() => {
		heard.before += 1;
		throw new Error('a watcher of its own mind');
	});
	const stop = ledger.watch(() => {
		heard.once += 1;
		stop();
		ledger.watch(() => {
			heard.late += 1;
		});
	});
	ledger.watch(() => {
		heard.after += 1;
	});
	ledger.attr(page.title, 'data-x', '1');
	assert.deepEqual(heard, { before: 1, once: 1, after: 1, late: 0 }, 'the one that comes is told from the next change on');
	ledger.insert(h(page.doc, 'i', {}, 'new'), page.para);
	const changed = pictureOf(page.doc);
	const notes = ledger.since(0);
	assert.equal(notes.length, 2);
	assert.deepEqual(ledger.rollback(0), { undone: 2, failed: [] });
	assert.deepEqual(heard, { before: 3, once: 1, after: 3, late: 2 });
	assert.equal(ledger.redo(notes), true);
	assertSamePicture(pictureOf(page.doc), changed, 'made again');
	assert.ok(heard.before === heard.after && heard.after >= 5 && heard.once === 1, 'of the changes made again too');
});

// ---------------------------------------------------------------- the watchers' own work

/**
 * A layout that stands on the page with a row of its own in front of `before`, as the measure's spacer rows
 * stand in a table, and goes at the ledger's first word, its row with it (measure/paginate.js > rest()).
 */
function layoutBefore(ledger, doc, before) {
	const row = h(doc, before.localName, { 'data-layout': '' }, 'a row of the layout');
	before.parentNode.insertBefore(row, before);
	const stop = ledger.watch(() => {
		stop();
		row.remove();
	});
}

test('a change that the watchers\' own work has made by then is none: nothing is recorded, and nothing noted', () => {
	const { title, fold } = articlePage();
	const ledger = createLedger();
	ledger.logbook(true);
	ledger.watch(() => {
		title.setAttribute('data-x', '1');
		fold.open = true;
	});
	ledger.attr(title, 'data-x', '1');
	assert.deepEqual([ledger.size, ledger.since(0)], [0, []], 'attr');
	fold.open = false;
	ledger.prop(fold, 'open', true);
	assert.deepEqual([ledger.size, ledger.since(0)], [0, []], 'prop');
	assert.equal(fold.open, true);
});

test('where a node stands is noted once the watchers have done their work: a layout\'s own rows, gone by then, are not counted', () => {
	const changes = {
		attr: (ledger, [, y]) => ledger.attr(y, 'data-n', '1'),
		style: (ledger, [, y]) => ledger.style(y, 'color', 'blue'),
		cls: (ledger, [, y]) => ledger.cls(y, ['c']),
		prop: (ledger, [, y]) => ledger.prop(y, 'scrollTop', 4),
		text: (ledger, [, y]) => ledger.text(y.childNodes[0], 'Y'),
		'insert, before it': (ledger, [, y], doc) => ledger.insert(h(doc, 'li', {}, 'new'), y.parentNode, y),
		'insert, into it': (ledger, [, y], doc) => ledger.insert(h(doc, 'i', {}, 'new'), y),
		remove: (ledger, [, y]) => ledger.remove(y),
		'move of it': (ledger, [x, y]) => ledger.move(y, y.parentNode, x),
		'move, before it': (ledger, [, y, z]) => ledger.move(z, y.parentNode, y),
	};
	for (const [what, change] of Object.entries(changes)) {
		const page = articlePage();
		const untouched = pictureOf(page.doc);
		const stay = enterEdition(page);
		const { ledger } = stay;
		const items = stay.list.childNodes.slice();
		ledger.logbook(true);
		const mark = ledger.mark();
		layoutBefore(ledger, page.doc, items[0]);
		change(ledger, items, page.doc);
		assert.equal(page.doc.querySelector('[data-layout]'), null, `${what}: the layout has gone`);
		const changed = pictureOf(page.doc);
		const notes = ledger.since(mark);
		ledger.restore();
		assertSamePicture(pictureOf(page.doc), untouched, `${what}: given back`);
		const later = enterEdition(page);
		assert.equal(later.ledger.redo(notes), true, what);
		assertSamePicture(pictureOf(page.doc), changed, `${what}: made again`, { anew: [stay.made, later.made] });
	}
});

test('a note made again while a layout stands changes the node it names, as if no layout stood', {
	todo: 'redo() looks the place up before the watchers are told, the layout\'s row still in it: the item before the right one is changed, and redo() answers true',
}, () => {
	const page = articlePage();
	const stay = enterEdition(page);
	stay.ledger.logbook(true);
	const mark = stay.ledger.mark();
	stay.ledger.attr(stay.list.childNodes[1], 'data-n', '1');
	const notes = stay.ledger.since(mark);
	stay.ledger.restore();
	const later = enterEdition(page);
	const [x, y, z] = later.list.childNodes;
	layoutBefore(later.ledger, page.doc, x);
	assert.equal(later.ledger.redo(notes), true);
	assert.deepEqual([x, y, z].map((item) => item.getAttribute('data-n')), [null, '1', null]);
});

test('remove and move: a node goes back in its place, though what stood after it was the layout\'s own row', () => {
	const places = {};
	for (const [what, change] of Object.entries({ remove: (ledger, x) => ledger.remove(x), move: (ledger, x, { fold }) => ledger.move(x, fold) })) {
		const page = articlePage();
		const ledger = createLedger();
		const [x, y] = page.list.childNodes;
		layoutBefore(ledger, page.doc, y);
		change(ledger, x, page);
		ledger.restore();
		places[what] = page.list.textContent;
	}
	assert.deepEqual(places, { remove: 'xyz', move: 'xyz' });
});

test('cls: a class name the page has, held off by a layout until it goes, is the page\'s own and stays when the ledger\'s change is undone', () => {
	const { para } = articlePage();
	const ledger = createLedger();
	para.setAttribute('class', 'a');
	const stop = ledger.watch(() => {
		stop();
		para.setAttribute('class', 'a wide');
	});
	ledger.cls(para, ['wide']);
	assert.equal(para.getAttribute('class'), 'a wide');
	ledger.restore();
	assert.equal(para.getAttribute('class'), 'a wide');
});

test('text: what is put back is what the page held once the watchers were done', () => {
	const { title } = articlePage();
	const ledger = createLedger();
	const text = title.childNodes[0];
	text.nodeValue = 'the layout\'s';
	const stop = ledger.watch(() => {
		stop();
		text.nodeValue = 'Title';
	});
	ledger.text(text, 'the ledger\'s');
	ledger.restore();
	assert.equal(title.textContent, 'Title');
});

test('text: a number the page says already is no change: nobody is told and nothing is recorded, as with attr', () => {
	const { title } = articlePage();
	const ledger = createLedger();
	ledger.attr(title, 'data-n', 12);
	ledger.text(title.childNodes[0], 12);
	const words = wordsOf(ledger);
	ledger.attr(title, 'data-n', 12);
	assert.deepEqual([words.length, ledger.size], [0, 2], 'attr');
	ledger.text(title.childNodes[0], 12);
	assert.equal(title.textContent, '12');
	assert.deepEqual([words.length, ledger.size], [0, 2], 'text');
});
