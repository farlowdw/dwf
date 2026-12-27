/**
 * paginate-walk-kept.test.mjs: the boxes a walk passes over because they are not displayed
 * (../measure/paginate.js > unclipFind, WHAT HAS NO BOX IS NOT ENTERED; unclipAgain; HIDDEN), followed over several
 * walks made one from another. Nothing in such a box is looked at. So the walk keeps the box, and every later walk
 * asks it whether it is displayed now and looks at it with everything in it then, whatever brought it into sight. A box
 * that is lost from that list is never looked at again, and one that is kept too long is looked at where no walk goes.
 *
 * HOW IT WORKS
 *   A page of t4-walkStage.mjs. Its lamp is a box outside the walk (`banner`): lit() writes a word on it that the page's
 *   rules read, by hand, as a site's own script would. No ledger names it, so what the lamp displays is known to nobody
 *   but a walk that asks. next(stage, layout, change) makes a change, lays the page out from the walk before, and holds
 *   the outcome to a layout made afresh: the same marks, the same boxes not trusted to hold their ink (api.loose), the
 *   same boxes passed over. It returns them, with the boxes the walk asked for their style; what they are to be is
 *   worked out by hand in each test. The boxes passed over are found out as a later walk finds them: `far`, which
 *   stands by itself at the end, is named as changed, and what that walk asks besides it is the list.
 *   What a walk asks and marks of boxes that are displayed is paginate-walk.test.mjs's; the same promises on made-up
 *   pages, paginate-walk-chance.test.mjs's.
 *
 * HOW TO CHANGE IT
 *   A new way for a box to come into sight, or to go out of it, is one more page here: the box, its rule, the change, and
 *   what stands in it that only a look could find (a box that scrolls, one that asks for a sheet before itself).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { standing } from '../measure/paginate.js';
import { h, pageText } from './fakeDom.mjs';
import { drawing, follow, own, SCROLLS, walkStage } from './t4-walkStage.mjs';

/** A walk made from the last one looks again at no more boxes than this (paginate.js > WALK_AGAIN_MOST). */
const AGAIN_MOST = 3000;

/** A page's lamp: the first box of its body, `banner`. */
const lampOf = (doc) => doc.body.firstElementChild;

/** True while the lamp of an element's page says `word`. */
const lit = (element, word) => (lampOf(element.ownerDocument).getAttribute('data-lit') || '').split(' ').includes(word);

/** The rules of these pages: what a walk finds, and what keeps a box out of sight. */
const RULES = [
	[own('data-scrolls'), SCROLLS],
	[own('data-before'), { breakBefore: 'page' }],
	['.placed', { position: 'absolute' }],
	['.clips', { overflowX: 'hidden', overflowY: 'hidden' }],
	[own('data-hidden'), { display: 'none' }],
	// (`data-unlit="a"`: not displayed until the lamp says a)
	[(element) => element.hasAttribute('data-unlit') && !lit(element, element.getAttribute('data-unlit')), { display: 'none' }],
];

/** A page of these tests, `far` standing by itself after what the test puts on it: { stage, layout, stop, asFound }. */
function pageOf(build, rules = []) {
	const stage = walkStage({ rules: [...RULES, ...rules] });
	stage.put(...build(stage), stage.box('far'));
	const asFound = pageText(stage.doc);
	const layout = standing(stage.ctx);
	return { stage, layout, stop: follow(layout, stage.ledger), asFound };
}

/** The lamp says one more word; nobody is told. */
function light(stage, word) {
	const lamp = lampOf(stage.doc);
	lamp.setAttribute('data-lit', `${lamp.getAttribute('data-lit') || ''} ${word}`.trim());
}

/** What the walk that stands holds: { marks, loose (of the boxes in the text), dark } (HOW IT WORKS), by id. */
function held(stage, layout) {
	const marks = stage.marked();
	const { answer } = layout.measure({ read: (api) => api.loose });
	const loose = Array.from(answer || []).filter((box) => box !== stage.text && stage.text.contains(box)).map((box) => box.id).sort();
	layout.touch([stage.at('far')]);
	layout.rest();
	stage.clear();
	layout.up();
	return { marks, loose, dark: stage.walked().filter((id) => id !== 'far' && id !== 'text').sort() };
}

/** Makes a change, lays the page out from the walk before, and holds it to a layout made afresh; { marks, loose, dark, asked, whole }. */
function next({ stage, layout }, change) {
	change(stage);
	layout.rest();
	const other = standing(stage.ctx);
	const boxes = stage.body();
	const afresh = held(stage, other);
	other.end();
	stage.clear();
	layout.up();
	const asked = stage.walked().sort();
	assert.equal(stage.body(), boxes, 'marked as a layout made afresh marks the page');
	const { whole } = layout.measure({ read: () => null }).laid;
	assert.equal(layout.audit(), true);
	const now = held(stage, layout);
	assert.deepEqual(now, afresh, 'and it holds what that one holds');
	return { ...now, asked, whole };
}

/** The end of a test: the layout gone, no mark left. */
function done({ stage, layout, stop }) {
	stop();
	layout.end();
	assert.deepEqual(stage.marked(), []);
}

test('a box passed over that stands in what is looked at again is asked there, and once: not by itself as well', () => {
	const page = pageOf(({ box }) => [box('changed', box('dark', { 'data-hidden': '' }, box('dark-in')), box('beside')), box('after'), box('dark-2', { 'data-hidden': '' })]);
	const now = next(page, ({ ledger, at }) => ledger.attr(at('changed'), 'data-other', ''));
	assert.deepEqual(now, { marks: [], loose: [], dark: ['dark', 'dark-2'], asked: ['after', 'beside', 'changed', 'dark', 'dark-2', 'text'], whole: false });
	// (deep in what is looked at again, and in the box after it)
	const other = pageOf(({ box }) => [box('changed'), box('after', box('deep', box('dark', { 'data-hidden': '' }))), box('last')]);
	assert.deepEqual(next(other, ({ ledger, at }) => ledger.attr(at('changed'), 'data-other', '')).asked, ['after', 'changed', 'dark', 'deep', 'text']);
	[page, other].forEach(done);
});

test('a box that is not displayed inside a changed box is kept as any other: what displays it later has it looked at with everything in it', () => {
	const page = pageOf(({ box }) => [box('a'), box('changed', box('dark', { 'data-unlit': 'a' }, box('dark-in', { 'data-scrolls': '' }, box('dark-deep', { 'data-before': '' }), box('mark', { class: 'placed' })))), box('b'), box('c')]);
	assert.deepEqual(next(page, ({ ledger, at }) => ledger.attr(at('changed'), 'data-other', '')).dark, ['dark']);
	assert.deepEqual(next(page, ({ ledger, at }) => ledger.attr(at('c'), 'data-other', '')).dark, ['dark'], 'two walks later still');
	const now = next(page, (stage) => light(stage, 'a'));
	assert.deepEqual(now, { marks: ['dark-in', 'dark-deep'], loose: ['changed', 'dark', 'dark-in'], dark: [], asked: ['dark', 'dark', 'dark-deep', 'dark-in', 'mark'], whole: false });
	done(page);
});

test('one that comes in with a new box, and one in a box that comes into sight itself, are kept too', () => {
	const page = pageOf(({ box }) => [box('a'), box('outer', { 'data-unlit': 'a' }, box('inner', { 'data-unlit': 'b' }, box('deep', { 'data-scrolls': '' }))), box('b')]);
	const { box } = page.stage;
	const put = next(page, ({ ledger, at }) => ledger.insert(box('new', box('new-dark', { 'data-unlit': 'c' }, box('new-in', { 'data-before': '' }))), at('text'), at('b')));
	assert.deepEqual([put.marks, put.dark], [[], ['new-dark', 'outer']]);
	const one = next(page, (stage) => light(stage, 'a'));
	assert.deepEqual([one.marks, one.dark], [[], ['inner', 'new-dark']], 'the outer one is displayed: the one in it is passed over now');
	const two = next(page, (stage) => light(stage, 'c'));
	assert.deepEqual([two.marks, two.dark], [['new-in'], ['inner']]);
	const three = next(page, (stage) => light(stage, 'b'));
	assert.deepEqual([three.marks, three.dark], [['deep', 'new-in'], []]);
	done(page);
});

test('a change that takes what holds it out of sight: nothing in there is looked at, however far up the box stands that is not displayed now, and that box is the one that is kept', () => {
	// (the box two further up is not displayed while anything in it says so: no rule names the changed box itself)
	const rule = [(element) => element.id === 'outer' && element.querySelector('[data-off]') !== null && !lit(element, 'a'), { display: 'none' }];
	const page = pageOf(({ box }) => [box('outer', box('middle', box('changed', { 'data-scrolls': '' }, box('in', { 'data-before': '' })), box('beside'))), box('b')], [rule]);
	assert.deepEqual(page.stage.marked(), ['changed', 'in']);
	const off = next(page, ({ ledger, at }) => ledger.attr(at('changed'), 'data-off', ''));
	assert.deepEqual([off.marks, off.dark, off.asked.includes('in')], [[], ['outer'], false]);
	// (and it comes into sight again by the lamp: the walk that asks it finds what stands in it)
	const on = next(page, (stage) => light(stage, 'a'));
	assert.deepEqual([on.marks, on.dark], [['changed', 'in'], []]);
	done(page);
});

test('a box passed over whose own style would display it now, in a box further up that has gone out of sight meanwhile: that box is kept in its place, and what stands in both is found once it is back', () => {
	// (nobody names either: `outer` goes when the lamp says b, and is back when it says c)
	const rule = [(element) => element.id === 'outer' && lit(element, 'b') && !lit(element, 'c'), { display: 'none' }];
	const page = pageOf(({ box }) => [box('outer', box('middle', box('dark', { 'data-unlit': 'a' }, box('dark-in', { 'data-scrolls': '' })))), box('b')], [rule]);
	const off = next(page, (stage) => {
		light(stage, 'a');
		light(stage, 'b');
	});
	assert.deepEqual([off.marks, off.dark], [[], ['outer']]);
	const on = next(page, (stage) => light(stage, 'c'));
	assert.deepEqual([on.marks, on.dark, on.whole], [['dark-in'], [], false]);
	done(page);
});

test('a changed text whose words take a box further up out of sight: the box that holds the text is not looked at, and the one that is not displayed is kept', () => {
	const rule = [(element) => element.id === 'outer' && element.textContent.includes('hide me') && !lit(element, 'a'), { display: 'none' }];
	const page = pageOf(({ box }) => [box('outer', box('words', { 'data-scrolls': '' }, 'some words')), box('b')], [rule]);
	assert.deepEqual(page.stage.marked(), ['words']);
	const off = next(page, ({ ledger, at }) => ledger.text(at('words').firstChild, 'hide me'));
	assert.deepEqual([off.marks, off.dark], [[], ['outer']]);
	const on = next(page, (stage) => light(stage, 'a'));
	assert.deepEqual([on.marks, on.dark], [['words'], []]);
	done(page);
});

test('a box that goes out of sight because its text went (or a block in it) is kept: the box is looked at alone, and its one answer is that it is not displayed', () => {
	for (const what of ['a text', 'a block']) {
		const rule = [(element) => element.id === 'words' && element.childNodes.length === 0 && !lit(element, 'a'), { display: 'none' }];
		const page = pageOf(({ box }) => [box('a'), box('words', { 'data-scrolls': '' }, what === 'a text' ? 'some words' : box('block')), box('b')], [rule]);
		assert.deepEqual(page.stage.marked(), ['words'], what);
		const off = next(page, ({ ledger, at }) => ledger.remove(at('words').firstChild));
		assert.deepEqual([off.marks, off.dark, off.asked], [[], ['words'], ['words']], what);
		const on = next(page, (stage) => light(stage, 'a'));
		assert.deepEqual([on.marks, on.dark], [['words'], []], what);
		done(page);
	}
});

test('a text inside a part no walk enters, whose words take a box of that part out of sight: nothing is kept, as a walk of the whole page keeps nothing there', () => {
	const rule = [(element) => element.id === 'copy' && element.textContent.includes('hide me'), { display: 'none' }];
	for (const part of ['katex', 'katex-display', 'token-line']) {
		const page = pageOf(({ box }) => [box('words', box('part', { class: part }, box('copy', box('deep', 'x')))), box('b')], [rule]);
		const now = next(page, ({ ledger, at }) => ledger.text(at('deep').firstChild, 'hide me'));
		assert.deepEqual([now.marks, now.dark], [[], []], part);
		// (the part itself out of sight: it is none of the boxes passed over either)
		const all = next(page, ({ ledger, at }) => ledger.attr(at('part'), 'data-hidden', ''));
		assert.deepEqual([all.marks, all.dark], [[], []], part);
		done(page);
	}
});

test('a box passed over that has left the page is asked nothing and given no mark, wherever it is then; put back, it is passed over as before', () => {
	// (`dark` is not displayed where it stands: anywhere else it would be)
	const rule = [(element) => element.id === 'dark' && element.parentElement !== null && element.parentElement.id === 'holder' && !lit(element, 'a'), { display: 'none' }];
	const build = ({ box }) => [box('holder', box('dark', box('dark-in', { 'data-scrolls': '' }))), box('b'), box('c')];
	const page = pageOf(build, [rule]);
	const { stage, layout } = page;
	const dark = stage.at('dark');
	assert.deepEqual(next(page, ({ ledger, at }) => ledger.attr(at('c'), 'data-other', '')).dark, ['dark']);
	const mark = stage.ledger.mark();
	const inner = dark.firstElementChild;
	const gone = next(page, ({ ledger }) => ledger.remove(dark));
	assert.deepEqual([gone.marks, gone.dark, gone.asked], [[], [], ['holder']]);
	assert.equal(inner.getAttribute('style'), null, 'a box off the page is no box to mark');
	assert.deepEqual(next(page, ({ ledger, at }) => ledger.attr(at('b'), 'data-other', '')).dark, []);
	const back = next(page, ({ ledger }) => ledger.rollback(mark));
	assert.deepEqual([back.marks, back.dark], [[], ['dark']]);
	const on = next(page, () => light(stage, 'a'));
	assert.deepEqual([on.marks, on.dark], [['dark-in'], []]);
	page.stop();
	layout.end();
	stage.ledger.restore();
	lampOf(stage.doc).removeAttribute('data-lit');
	assert.equal(pageText(stage.doc), page.asFound);

	// (taken by the page's own script to a place outside the walk, where it is displayed: nobody names it, and no walk goes there)
	const other = pageOf(build, [rule]);
	const taken = other.stage.at('dark');
	const out = next(other, ({ at }) => at('portal').appendChild(taken));
	assert.deepEqual([out.marks, out.dark, out.asked], [[], [], []]);
	assert.equal(taken.firstElementChild.getAttribute('style'), null);
	done(other);
});

test('of the boxes that come into sight at once a walk made from the last looks at 3000: one more, and the page is walked whole, each of them asked once before that', () => {
	for (const [count, whole] of [[AGAIN_MOST, false], [AGAIN_MOST + 1, true]]) {
		const stage = walkStage({ rules: RULES });
		const { doc, box, put } = stage;
		put(box('many', ...Array.from({ length: count }, () => h(doc, 'i', { 'data-unlit': 'a' }))), box('far'));
		const layout = standing(stage.ctx);
		light(stage, 'a');
		layout.rest();
		stage.clear();
		layout.up();
		const asked = stage.walked();
		assert.equal(layout.measure({ read: () => null }).laid.whole, whole, `${count} boxes`);
		// (asked whether they are displayed now; then looked at, by the one walk or the other: nav, article, text, many, far and
		// foot are what else a walk of the whole page asks)
		assert.equal(asked.length, whole ? count + count + 6 : count + count, `${count} boxes`);
		layout.end();
	}
});

test('a look at columns that stayed up through a change asks the boxes the change named, and none of those passed over: one that a far rule displays meanwhile is met by the next walk', () => {
	// (paginate.js > THE COLUMNS THAT STAY, WHAT IS NOT SEEN while they do)
	const page = pageOf(({ box }) => [box('a'), box('b'), box('dark', { 'data-unlit': 'a' }, box('dark-in', { 'data-scrolls': '' })), box('c')]);
	const { stage, layout } = page;
	const { at } = stage;
	const read = () => layout.measure({ read: () => null }).laid;
	read();
	for (const [name, change] of [['nothing comes into sight', () => {}], ['a box comes into sight', () => light(stage, 'a')]]) {
		stage.clear();
		layout.touch([at('a')]);
		assert.equal(layout.stand([at('a')]), true);
		at('a').setAttribute('data-other', '');
		change();
		assert.equal(read().stood, true, name);
		assert.deepEqual([stage.audited().sort(), stage.marked()], [['a', 'b', 'text'], []], name);
	}
	const now = next(page, () => {});
	assert.deepEqual([now.marks, now.dark, now.whole], [['dark-in'], [], false]);
	done(page);
});

test('a drawing that is not displayed and would let its ink out is noted by the walk all the same: nothing tells the walk when a far rule displays it, and the boxes around it are not trusted by then', () => {
	const page = pageOf(({ doc, box }) => [
		box('figure', drawing(doc, 'svg', { id: 'open', 'data-unlit': 'a' }, drawing(doc, 'path', { id: 'shape' }))),
		box('other', drawing(doc, 'svg', { id: 'shut', class: 'clips', 'data-unlit': 'a' })),
		box('plain'),
		box('dark', { 'data-unlit': 'b' }, box('dark-figure', drawing(doc, 'svg', { id: 'inside' }))),
	]);
	const { stage } = page;
	// (once each, displayed or not; the one inside a box that is not displayed is not come to)
	assert.deepEqual(stage.walked().filter((id) => ['open', 'shut', 'inside', 'shape'].includes(id)).sort(), ['open', 'shut']);
	const before = held(stage, page.layout);
	assert.deepEqual(before, { marks: [], loose: ['figure'], dark: ['dark'] });
	const now = next(page, () => light(stage, 'a'));
	assert.deepEqual([now.loose, now.asked], [['figure'], ['dark']], 'the drawings are displayed now: the walk asks neither, and has the note');
	assert.deepEqual(next(page, () => light(stage, 'b')).loose, ['dark', 'dark-figure', 'figure']);
	// (named by the ledger while it is not displayed, it is asked its one question again, and is noted by the answer)
	const named = pageOf(({ doc, box }) => [box('figure', drawing(doc, 'svg', { id: 'open', class: 'clips', 'data-hidden': '' })), box('plain')]);
	assert.deepEqual(held(named.stage, named.layout).loose, []);
	assert.deepEqual(next(named, ({ ledger, at }) => ledger.attr(at('open'), 'class', null)).loose, ['figure']);
	assert.deepEqual(next(named, ({ ledger, at }) => ledger.attr(at('open'), 'class', 'clips')).loose, []);
	[page, named].forEach(done);
});
