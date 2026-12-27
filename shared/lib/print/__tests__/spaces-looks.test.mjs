/**
 * spaces-looks.test.mjs: the looks of the last-sheet step (../measure/lastsheet.js > endAt) keep the layout's walk
 * of the boxes. A look writes the spaces' tokens on the page's root at a factor, lays the page out once and reads
 * how it ends; a change of the root otherwise has the whole page walked. Three places work together, and each
 * has its tests here:
 *   the layout (../measure/paginate.js > touch, stand): a change of the root that comes with the caller's word
 *     keeps the walk, with the boxes it passed over, and the columns never stay through it; without the word, and
 *     for everything but the root element itself, nothing is other than it was;
 *   the measurer (../measure/settle.js > measurer > scaled): the word is given for what `write()` changes, and
 *     ends with it;
 *   the last-sheet step: the word is given for the looks' own change of the root and for no other, so the page
 *     that is settled afresh, the one that is believed, starts from a walk of the whole page.
 * The first two are here, on the page of t4-walkStage.mjs (its boxes have computed styles). The third is in
 * spaces-looks-settle.test.mjs, on the paper of t3-paper.mjs (it is really laid out): the two pages teach the
 * fake page different answers to the same calls, so a file holds tests of one of them only. That the kept walk
 * finds what a whole walk finds on real pages is proved on the sites' own builds (the lab's probes), not here.
 * Run with `node --test shared/lib/print/__tests__/spaces-looks.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   What else the layout may keep through a change of the root gets its test beside the first ones here: what is
 *   kept, what is looked at again, and what audit() says where the caller's word was wrong.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SPACES } from '../measure/lastsheet.js';
import { standing } from '../measure/paginate.js';
import { measurer } from '../measure/settle.js';
import { pageText } from './fakeDom.mjs';
import { own, SCROLLS, walkStage } from './t4-walkStage.mjs';

/** Reads a layout as one of the settle's readers does. */
const read = (layout) => layout.measure({ read: (api) => api.sheets });

/** Puts the columns to rest and makes them again, and says which boxes the walk asked for their style, in order. */
function again(stage, layout) {
	layout.rest();
	stage.clear();
	layout.up();
	return stage.walked();
}

/** Every box of the page a walk of the whole page looks at. */
const everyBox = (stage) => stage.at('__docusaurus').querySelectorAll('*').map((element) => element.id);

/** Two boxes in one that holds them, each with something in it, between two others. */
function pairPage({ box }) {
	return [
		box('before', box('before-in')),
		box('holder', box('changed', box('one', box('two'))), box('next', box('next-in'))),
		box('far', box('far-in')),
	];
}

/** A page's rule: a box that says so scrolls. */
const MARKS = [[own('data-scrolls'), SCROLLS]];

// ---------------------------------------------------------------- the layout: touch(nodes, scaled) and stand

test('a change of the root element told as its spaces at a factor keeps the walk: the next one is made from it and looks at no box', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc, at } = stage;
	stage.put(...pairPage(stage));
	at('far').setAttribute('data-scrolls', '');
	const layout = standing(stage.ctx);
	assert.deepEqual([read(layout).laid.whole, stage.marked()], [true, ['far']]);
	layout.touch([doc.documentElement], true);
	assert.deepEqual(again(stage, layout), []);
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [false, ['far'], true]);
	// (many times over, as one look after another: 38 tokens written, a roll-back that names the root 38 times)
	for (let look = 0; look < 3; look += 1) {
		layout.touch(Array.from({ length: 38 }, () => doc.documentElement), true);
		for (let token = 0; token < 38; token += 1) layout.touch([doc.documentElement], true);
		assert.deepEqual(again(stage, layout), [], `look ${look}`);
		assert.equal(read(layout).laid.whole, false, `look ${look}`);
	}
	layout.end();
});

test('what the ledger names beside the root in such a change is looked at again as ever: the box, all in it, the box after it and what holds it', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc, at } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	read(layout);
	layout.touch([doc.documentElement, at('changed'), doc.documentElement], true);
	at('changed').setAttribute('data-scrolls', '');
	assert.deepEqual(again(stage, layout).sort(), ['changed', 'holder', 'next', 'next-in', 'one', 'two']);
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [false, ['changed'], true]);
	layout.end();
});

test('without the word a change of the root has the whole page walked, as it had: no word, false, and a word that is not `true`', () => {
	const stage = walkStage();
	const { doc } = stage;
	stage.put(...pairPage(stage));
	const every = everyBox(stage);
	const layout = standing(stage.ctx);
	for (const [name, word] of [['no word', undefined], ['false', false], ['1', 1], ['a text', 'scaled'], ['an object', {}], ['null', null]]) {
		if (word === undefined) layout.touch([doc.documentElement]);
		else layout.touch([doc.documentElement], word);
		assert.deepEqual(again(stage, layout), every, name);
		assert.equal(read(layout).laid.whole, true, name);
	}
	layout.end();
});

test('the word speaks for the root element alone: the body, the walk\'s own root, a box outside it, a text of the root\'s, something in the head and a change that cannot be named have the whole page walked with it too', () => {
	const stage = walkStage();
	const { doc, box, at } = stage;
	stage.put(...pairPage(stage));
	const loose = at('__docusaurus').appendChild(doc.createTextNode('\n'));
	at('portal').appendChild(box('portal-in'));
	const every = everyBox(stage);
	const layout = standing(stage.ctx);
	const changes = {
		'the body': [doc.body],
		'the walk\'s root': [at('__docusaurus')],
		'a text of the walk\'s root': [loose],
		'a box before the walk\'s root': [at('banner')],
		'a box inside one after it': [at('portal-in')],
		'the head': [doc.head],
		'the root element and the body': [doc.documentElement, doc.body],
		'the body and the root element': [doc.body, doc.documentElement],
		'a change that cannot be named': null,
	};
	for (const [name, nodes] of Object.entries(changes)) {
		layout.touch(nodes, true);
		assert.deepEqual(again(stage, layout), every, name);
		assert.equal(read(layout).laid.whole, true, name);
		assert.deepEqual(again(stage, layout), [], `${name}: once`);
	}
	layout.end();
});

test('a change the walk cannot follow made before or after the root\'s, in the same stretch, still has the whole page walked: the word takes nothing back', () => {
	const stage = walkStage();
	const { doc } = stage;
	stage.put(...pairPage(stage));
	const every = everyBox(stage);
	const layout = standing(stage.ctx);
	layout.touch([doc.documentElement]);
	layout.touch([doc.documentElement], true);
	assert.deepEqual(again(stage, layout), every, 'told plainly first');
	layout.touch([doc.documentElement], true);
	layout.touch(null);
	assert.deepEqual(again(stage, layout), every, 'a change without a name after it');
	layout.touch([doc.documentElement], true);
	layout.touch([doc.body], true);
	assert.deepEqual(again(stage, layout), every, 'the body after it');
	layout.end();
});

test('the columns never stay up through the root\'s spaces: stand() refuses that change and every change after it until the columns are made again', () => {
	const stage = walkStage();
	const { doc, at } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	read(layout);
	// (as they stand, they would take a small change of a box the walk does not hold)
	layout.touch([at('one')]);
	assert.equal(layout.stand([at('one')]), true);
	read(layout);
	layout.touch([doc.documentElement], true);
	assert.equal(layout.stand([doc.documentElement]), false, 'the root\'s own change');
	layout.touch([at('one')]);
	assert.equal(layout.stand([at('one')]), false, 'a small change after it, under the same columns');
	assert.equal(layout.stood(), 1, 'counted once: the change before the root\'s');
	// (made again, the columns are of the page as it stands, and take a small change once more)
	layout.rest();
	layout.up();
	assert.equal(read(layout).laid.whole, false);
	layout.touch([at('two')]);
	assert.equal(layout.stand([at('two')]), true);
	layout.end();
});

test('what the word vouches for is not asked: a rule that changes a far box with the root is not seen by the walk that was kept, and audit() says so', () => {
	const stage = walkStage({ rules: [[(element) => element.id === 'far' && element.ownerDocument.documentElement.hasAttribute('data-narrow'), SCROLLS]] });
	const { doc } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	assert.deepEqual([read(layout).laid.whole, stage.marked()], [true, []]);
	layout.touch([doc.documentElement], true);
	doc.documentElement.setAttribute('data-narrow', '');
	assert.deepEqual(again(stage, layout), []);
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [false, [], false], 'the far box scrolls now, and the kept walk does not hold it');
	// (told plainly, as every way out of the looks tells it, the page is walked whole and the box is found)
	layout.touch([doc.documentElement]);
	assert.deepEqual(again(stage, layout), everyBox(stage));
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [true, ['far'], true]);
	layout.end();
});

test('the boxes the walk passed over are kept through such a change too: each is asked whether it is displayed now, and one that the change itself brings into sight is looked at with everything in it', () => {
	// (a rule that turns a length into a word, as a container query in a font's units does: `dark` has a box at a factor only)
	const narrow = (element) => element.ownerDocument.documentElement.hasAttribute('data-narrow');
	const stage = walkStage({ rules: [...MARKS, [(element) => element.id === 'dark' && !narrow(element), { display: 'none' }]] });
	const { doc, box } = stage;
	stage.put(...pairPage(stage), box('dark', box('dark-in', { 'data-scrolls': '' })));
	const layout = standing(stage.ctx);
	read(layout);
	for (let look = 0; look < 2; look += 1) {
		layout.touch([doc.documentElement], true);
		assert.deepEqual(again(stage, layout), ['dark'], `look ${look}: that box is asked, and no other`);
	}
	layout.touch([doc.documentElement], true);
	doc.documentElement.setAttribute('data-narrow', '');
	assert.deepEqual(again(stage, layout), ['dark', 'dark', 'dark-in'], 'asked whether it is displayed, and looked at as it is');
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [false, ['dark-in'], true]);
	layout.end();
});

test('the word speaks for the root\'s spaces and for nothing that comes with them: a style sheet that came while the columns were down has the whole page walked', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	read(layout);
	layout.touch([doc.documentElement], true);
	layout.rest();
	stage.sheet();
	stage.rule('#far', SCROLLS);
	assert.deepEqual(again(stage, layout), everyBox(stage));
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [true, ['far'], true], 'the new sheet\'s box is found');
	// (and the look after that one keeps the walk again)
	layout.touch([doc.documentElement], true);
	assert.deepEqual(again(stage, layout), []);
	layout.end();
});

test('nor for what is brought in from past the sheet\'s edge while a look\'s columns are made: the page changed under them, and is walked whole', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc, at } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	read(layout);
	// (40 px of margin past the sheet's edge, until the margin is trimmed: bringin.js. The box that has it scrolls by then.)
	const wide = at('far-in');
	wide.getBoundingClientRect = () => ({ left: 0, right: 663, top: 0, bottom: 10, width: 663, height: 10 });
	const trimmed = () => Boolean(wide.style.getPropertyValue('margin-right'));
	stage.rule((element) => element === wide && !trimmed(), { marginRight: '40px' });
	stage.rule((element) => element === at('far') && trimmed(), SCROLLS);
	Object.defineProperty(stage, 'wide', { configurable: true, get: () => (trimmed() ? 663 : 703) });
	layout.touch([doc.documentElement], true);
	assert.deepEqual(again(stage, layout), everyBox(stage));
	assert.deepEqual([wide.getAttribute('style'), read(layout).laid.whole, stage.marked(), layout.audit()], ['margin-right: 0px !important;', true, ['far', 'far-in'], true]);
	layout.touch([doc.documentElement], true);
	assert.deepEqual(again(stage, layout), [], 'nothing more to bring in: the next look keeps the walk');
	layout.end();
	stage.ledger.restore();
	assert.equal(wide.getAttribute('style'), null);
});

test('touch() with the word reads and changes nothing either: no style asked, nothing laid out, the page as it was', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	read(layout);
	const before = pageText(doc);
	stage.clear();
	layout.touch([doc.documentElement], true);
	assert.deepEqual([stage.walked(), stage.audited(), pageText(doc) === before], [[], [], true]);
	layout.end();
});

// ---------------------------------------------------------------- the measurer: scaled(write)

/** A measurer over a stand-in layout that says what it was told: [{ nodes, scaled }], one for each word of the ledger. */
function toldMeasurer(stage) {
	const told = [];
	const layout = {
		measure: ({ read: reader } = {}) => ({ sheets: 1, shrink: 1, ms: 0, answer: reader ? reader({ sheets: 1 }) : undefined }),
		touch: (nodes, scaled) => told.push({ nodes: nodes ? nodes.map((node) => node.id || node.localName) : null, scaled }),
		rest() {},
		up() {},
		end() {},
	};
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const once = measurer(stage.ctx, { standing: () => layout }, state);
	once('first', (api) => api.sheets);
	return { once, told, state };
}

test('the measurer gives the word for what write() changes through the ledger, and for nothing before or after it', () => {
	const stage = walkStage();
	const { doc, ledger, at } = stage;
	stage.put(...pairPage(stage));
	const { once, told } = toldMeasurer(stage);
	ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.9)');
	const answer = once.scaled(() => {
		ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.85)');
		ledger.attr(at('changed'), 'data-on', '');
		return 'written';
	});
	ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.8)');
	assert.equal(answer, 'written');
	assert.deepEqual(told, [
		{ nodes: ['html'], scaled: false },
		{ nodes: ['html'], scaled: true },
		{ nodes: ['changed'], scaled: true },
		{ nodes: ['html'], scaled: false },
	]);
	once.done();
	ledger.restore();
});

test('the word covers a roll-back made inside write(), which names every node it gives back; one made outside comes without it', () => {
	const stage = walkStage();
	const { doc, ledger, at } = stage;
	stage.put(...pairPage(stage));
	const { once, told } = toldMeasurer(stage);
	const mark = ledger.mark();
	once.scaled(() => {
		ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.85)');
		ledger.style(doc.documentElement, '--pe-h2-above', 'calc(20pt * 0.85)');
	});
	ledger.attr(at('one'), 'data-on', '');
	told.length = 0;
	once.scaled(() => ledger.rollback(mark));
	assert.deepEqual(told, [{ nodes: ['html', 'html', 'one'], scaled: true }]);
	once.scaled(() => ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.9)'));
	told.length = 0;
	ledger.rollback(mark);
	assert.deepEqual(told, [{ nodes: ['html'], scaled: false }]);
	once.done();
});

test('the word ends with write(): where it throws, where one scaled() runs inside another, and for a change the ledger cannot name', () => {
	const stage = walkStage();
	const { doc, ledger } = stage;
	stage.put(...pairPage(stage));
	const { once, told } = toldMeasurer(stage);
	assert.throws(() => once.scaled(() => {
		ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.85)');
		throw new Error('a write that failed');
	}), /a write that failed/);
	ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.9)');
	assert.deepEqual(told.map((one) => one.scaled), [true, false], 'after a write that threw');
	told.length = 0;
	once.scaled(() => {
		once.scaled(() => ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.8)'));
		ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.7)');
	});
	ledger.style(doc.documentElement, '--pe-gap', 'calc(8pt * 0.6)');
	assert.deepEqual(told.map((one) => one.scaled), [true, true, false], 'one inside another: the outer one\'s word stands until it ends');
	told.length = 0;
	once.scaled(() => ledger.undo(() => {}));
	assert.deepEqual(told, [{ nodes: null, scaled: true }], 'told as it is: the layout takes no word for a change without a name');
	once.done();
	ledger.restore();
});

test('through the measurer and the layout together: a look\'s spaces keep the walk, the same change told plainly has the page walked whole, and a look counts as a layout made', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc, ledger, at } = stage;
	stage.put(...pairPage(stage));
	at('far').setAttribute('data-scrolls', '');
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const once = measurer(stage.ctx, {}, state);
	const sheets = (api) => api.sheets;
	const after = (change) => {
		change();
		stage.clear();
		const m = once('a test', sheets);
		return { whole: m.laid ? m.laid.whole : null, walked: stage.walked(), layouts: state.layouts };
	};
	assert.deepEqual(after(() => {}), { whole: true, walked: everyBox(stage), layouts: 1 });
	const mark = ledger.mark();
	const write = (factor) => () => {
		ledger.rollback(mark);
		for (const name of SPACES) ledger.style(doc.documentElement, name, `calc(8pt * ${factor})`);
	};
	assert.deepEqual(after(() => once.scaled(write(0.85))), { whole: false, walked: [], layouts: 2 }, 'the first look');
	assert.deepEqual(after(() => once.scaled(write(0.92))), { whole: false, walked: [], layouts: 3 }, 'the second: the first one\'s tokens taken back inside the word');
	assert.deepEqual([stage.marked(), once.audit()], [['far'], true]);
	assert.deepEqual(after(write(0.9)), { whole: true, walked: everyBox(stage), layouts: 4 }, 'told plainly: the page settled afresh');
	assert.deepEqual(after(() => ledger.rollback(mark)), { whole: true, walked: everyBox(stage), layouts: 5 }, 'taken back plainly');
	assert.equal(once.stood(), 0, 'no layout stayed up through any of it');
	once.done();
	ledger.restore();
	assert.equal(state.failed, null);
});
