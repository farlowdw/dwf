/**
 * paginate-walk.test.mjs: the measure's walk of the boxes that print otherwise than they lay out in columns
 * (../measure/paginate.js), made from the walk before where the page changed little in between, and what goes
 * with it in a layout that stands: touch() and audit(), the `whole` option, the `laid` field of a result, and
 * the frame's rule that leaves the formulas' hidden copies out of the measure's layouts. All of it is reached
 * through standing() and measure(), on the page of t4-walkStage.mjs, whose boxes have computed styles.
 * Its last tests have it used as the settle uses it (../measure/settle.js), from the ledger's word to the second
 * settle after an audit that was false. paginate-walk-chance.test.mjs asks the same of pages and changes made up
 * by chance; what a scroll box, a break or a formula does to a layout is proved on real pages (the print proof
 * and the lab's probes).
 * Run with `node --test shared/lib/print/__tests__/paginate-walk.test.mjs`.
 *
 * TODO
 *   A test marked `todo` holds a promise of the code's comments that the code does not keep; its reason names
 *   the place. It runs and fails without failing the suite. Whoever mends the code takes the mark off.
 *
 * HOW TO CHANGE IT
 *   A new kind of change, or a new thing the walk finds, is one more entry of CHANGES: the page, its rules, the
 *   change, and which boxes carry the walk's marks before and after it. Where a walk may be made from the one
 *   before and where it must be whole has its own tests, by the boxes that were asked for their style.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { measure, standing, unshow } from '../measure/paginate.js';
import { measurer, settle } from '../measure/settle.js';
import { MADE } from '../page.js';
import { assertSame, docsPage, h, pageText } from './fakeDom.mjs';
import { after, asWhole, drawing, follow, holding, own, SCROLLS, STILL, walkStage } from './t4-walkStage.mjs';

/** A walk made from the last one looks again at no more boxes than this (paginate.js > WALK_AGAIN_MOST). */
const AGAIN_MOST = 3000;

/** The step from one column of the layout to the next, on Letter paper. */
const STEP = 759;

/** Reads a layout as one of the settle's readers does. */
const read = (layout) => layout.measure({ read: (api) => api.sheets });

/** Puts the columns to rest and makes them again, and says which boxes the walk asked for their style, in order. */
function again(stage, layout) {
	layout.rest();
	stage.clear();
	layout.up();
	return stage.walked();
}

/** Every box of the page a walk of the whole page looks at (on a page without formulas, listings and drawings). */
const everyBox = (stage) => stage.at('__docusaurus').querySelectorAll('*').map((element) => element.id);

/** Two boxes in one that holds them, each with something in it, between two others: a change of `changed` is near all but `before` and `far`. */
function pairPage({ box }) {
	return [
		box('before', box('before-in')),
		box('holder', box('changed', box('one', box('two'))), box('next', box('next-in'))),
		box('far', box('far-in')),
	];
}

// ---------------------------------------------------------------- which boxes are looked at

test('the first walk is of the whole page: every box under the site\'s root once, in order; not the root, nor what stands outside it, nor a formula, a listing\'s line or a drawing, nor anything in one', () => {
	const stage = walkStage();
	const { doc, box, put } = stage;
	put(
		box('words', box('formula', { class: 'katex' }, box('formula-in')), box('display', { class: 'katex-display' }, box('display-in'))),
		box('listing', box('line', { class: 'token-line' }, box('word')), box('last')),
		box('figure', drawing(doc, 'svg', { id: 'svg' }, drawing(doc, 'foreignObject', { id: 'frame' }, box('label'))), box('caption')),
	);
	const layout = standing(stage.ctx);
	// (A drawing is not entered and not looked at as a box is. Its outermost box is asked one thing, once: whether
	// it lets what it draws out of itself, which the readers that pass over must know (WHAT A WALK NOTES BESIDE).
	// When it is asked is the walker's business: this page's walker asks it of every box before the walk begins.)
	const walked = stage.walked();
	assert.deepEqual(walked.filter((id) => id !== 'svg'), ['nav', 'article', 'text', 'words', 'listing', 'last', 'figure', 'caption', 'foot']);
	assert.equal(walked.filter((id) => id === 'svg').length, 1, 'the drawing is asked once');
	assert.equal(read(layout).laid.whole, true);
	layout.end();
});

test('a box that is not displayed is asked once, and nothing in it is asked: at the first walk, at a walk made from it, and at the audit', () => {
	const stage = walkStage({ rules: [[own('data-hidden'), { display: 'none' }]] });
	const { box, at } = stage;
	stage.put(box('a', box('a-in')), box('dark', { 'data-hidden': '' }, box('dark-in', box('dark-deep'))), box('b'), box('c'));
	const layout = standing(stage.ctx);
	assert.deepEqual(stage.walked(), ['nav', 'article', 'text', 'a', 'a-in', 'dark', 'b', 'c', 'foot'], 'the first walk passes over what is in it');
	assert.equal(read(layout).laid.whole, true);
	// (a changed box before it: it is the box after the change, and is asked as such, once)
	layout.touch([at('a')]);
	assert.deepEqual(again(stage, layout).sort(), ['a', 'a-in', 'dark', 'text']);
	// (a change far from it: the walk asks every box it passed over whether it is displayed now, each once)
	layout.touch([at('c')]);
	assert.deepEqual(again(stage, layout).sort(), ['c', 'dark', 'text']);
	assert.equal(read(layout).laid.whole, false);
	// (a change inside it: the box itself is asked whether it is displayed now, and that is all)
	layout.touch([at('dark-deep')]);
	assert.deepEqual(again(stage, layout).sort(), ['dark'], 'what stands in it is not asked, changed or not: a whole walk would not come to it');
	stage.clear();
	assert.equal(layout.audit(), true);
	assert.deepEqual(stage.audited(), ['nav', 'article', 'text', 'a', 'a-in', 'dark', 'b', 'c', 'foot'], 'the audit walks as a first walk does');
	layout.end();
});

/**
 * What a walk asks after a far change, on a page where `hide` has been done: before the first walk (`early`), or
 * after it, named as a change, with a walk made from the first one in between. The two must ask the same boxes:
 * a walk made from the last one keeps what a walk of the whole page keeps, and no more.
 */
function askedAfter(build, hide, named, early) {
	const stage = walkStage({ rules: [[own('data-hidden'), { display: 'none' }]] });
	stage.put(...build(stage), stage.box('far'));
	if (early) hide(stage);
	const layout = standing(stage.ctx);
	if (!early) {
		hide(stage);
		layout.touch(named(stage));
		again(stage, layout);
		assert.equal(read(layout).laid.whole, false, 'made from the first walk');
	}
	layout.touch([stage.at('far')]);
	const asked = again(stage, layout).sort();
	assert.equal(read(layout).laid.whole, false);
	layout.end();
	return asked;
}

test('a listing\'s line that is not displayed is not kept among the boxes passed over when a change names it: no later walk asks it anything, as after a walk of the whole page', () => {
	// (the edition hides a directive's line of a listing: the ledger names the line, and no walk enters a line)
	const build = ({ box }) => [box('listing', box('line', { class: 'token-line' }, box('word')), box('line-2', { class: 'token-line' }))];
	const hide = ({ at }) => at('line').setAttribute('data-hidden', '');
	const late = askedAfter(build, hide, ({ at }) => [at('line')], false);
	assert.deepEqual(late, ['far', 'text']);
	assert.deepEqual(late, askedAfter(build, hide, null, true), 'as where the line was hidden before the first walk');
});

test('a box that is not displayed inside a part no walk enters is not kept either, whether a change names it or something in it', () => {
	const build = ({ box }) => [box('words', box('formula', { class: 'katex' }, box('copy', box('deep'), box('deep-2'))))];
	const hide = ({ at }) => at('copy').setAttribute('data-hidden', '');
	const whole = askedAfter(build, hide, null, true);
	assert.deepEqual(whole, ['far', 'text']);
	assert.deepEqual(askedAfter(build, hide, ({ at }) => [at('copy')], false), whole, 'the box itself named');
	assert.deepEqual(askedAfter(build, hide, ({ at }) => [at('deep')], false), whole, 'a box in it named: the box that holds it is not displayed and stands in a formula');
	assert.deepEqual(askedAfter(build, hide, ({ at }) => [at('copy'), at('deep'), at('formula')], false), whole, 'all of them named');
});

test('a drawing that is not displayed is not kept among the boxes passed over either: a later walk asks it nothing', () => {
	const build = ({ doc, box }) => [box('figure', drawing(doc, 'svg', { id: 'svg' }, drawing(doc, 'g', { id: 'shape' })), box('caption'))];
	const hide = ({ at }) => at('svg').setAttribute('data-hidden', '');
	const whole = askedAfter(build, hide, null, true);
	assert.deepEqual(whole, ['far', 'text']);
	assert.deepEqual(askedAfter(build, hide, ({ at }) => [at('svg')], false), whole, 'the drawing named');
	assert.deepEqual(askedAfter(build, hide, ({ at }) => [at('shape')], false), whole, 'a shape of it named');
});

test('a part no walk enters that stands in a box that is not displayed: the box is kept and asked again by every later walk, the part is not', () => {
	const build = ({ box }) => [box('dark', box('listing', box('line', { class: 'token-line' }, box('word'))))];
	const hide = ({ at }) => at('dark').setAttribute('data-hidden', '');
	const whole = askedAfter(build, hide, null, true);
	assert.deepEqual(whole, ['dark', 'far', 'text']);
	// (the box hidden from the first walk on, then a line in it named: nothing more is kept)
	const stage = walkStage({ rules: [[own('data-hidden'), { display: 'none' }]] });
	stage.put(...build(stage), stage.box('far'));
	hide(stage);
	const layout = standing(stage.ctx);
	layout.touch([stage.at('line')]);
	assert.deepEqual(again(stage, layout).sort(), ['dark'], 'the line stands in a box that is not displayed: that box is asked, the line is not');
	layout.touch([stage.at('far')]);
	assert.deepEqual(again(stage, layout).sort(), whole);
	layout.end();
});

test('a box that comes into sight by a rule that reaches it from a changed box far from it is looked at with everything in it: the walk asks each box it passed over whether it is displayed now', () => {
	// (`far` is displayed only while a box before it, not the one right before it, has the class)
	const lit = (element) => element.parentElement.children.some((child) => child.matches('.on'));
	const stage = walkStage({ rules: [...MARKS, [(element) => element.id === 'far' && !lit(element), { display: 'none' }]] });
	const { box, at, ledger } = stage;
	stage.put(box('a'), box('b'), box('c'), box('far', box('far-in', { 'data-scrolls': '' }, box('far-deep', { 'data-before': '' }))));
	const layout = standing(stage.ctx);
	const stop = follow(layout, ledger);
	assert.deepEqual(stage.marked(), [], 'out of sight, nothing in it is marked');
	assert.deepEqual(stage.walked().filter((id) => id.startsWith('far')), ['far']);

	ledger.cls(at('a'), ['on']);
	const whole = asWhole(stage);
	layout.up();
	assert.equal(read(layout).laid.whole, false, 'made from the last walk');
	assert.deepEqual(stage.marked(), ['far-in', 'far-deep']);
	assert.equal(stage.body(), whole, 'as a whole walk marks the page');
	assert.equal(layout.audit(), true);

	// Taken back: the rule takes the box out of sight again, and nothing names it. Its marks stay, on boxes that
	// are not laid out: they change nothing, and a walk of the whole page would find nothing to change.
	ledger.restore();
	layout.up();
	assert.equal(read(layout).laid.whole, false);
	assert.deepEqual(stage.marked(), ['far-in', 'far-deep']);
	assert.equal(layout.audit(), true);
	stop();
	layout.end();
	assert.deepEqual(stage.marked(), [], 'and they go with the layout');
});

test('on a page without the site\'s root element the walk starts at the body, and a change of a child of the body is then a change inside it', () => {
	const stage = walkStage();
	stage.at('__docusaurus').setAttribute('id', 'app');
	stage.put(stage.box('a'));
	const layout = standing(stage.ctx);
	assert.deepEqual(stage.walked(), ['banner', 'app', 'nav', 'article', 'text', 'a', 'foot', 'portal']);
	layout.touch([stage.at('portal')]);
	assert.deepEqual(again(stage, layout), ['portal']);
	layout.touch([stage.doc.body]);
	assert.equal(again(stage, layout).length, 8, 'a change of the body itself is a change of the root');
	layout.end();
});

test('after a change the walk looks again at the changed box and all in it, at the box after it and all in it, and at the box that holds it alone: at each once, and at no other', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('changed')]);
	assert.deepEqual(again(stage, layout).sort(), ['changed', 'holder', 'next', 'next-in', 'one', 'two']);
	assert.equal(read(layout).laid.whole, false);
	// The word was for that walk only: the next one, with no change before it, asks no box anything.
	assert.deepEqual(again(stage, layout), []);
	assert.equal(read(layout).laid.whole, false);
	layout.end();
});

test('the box after the box after a changed one is not looked at again: only the one right after it is', () => {
	const stage = walkStage();
	const { box, put, at } = stage;
	put(box('holder', box('changed'), box('next', box('next-in')), box('second', box('second-in')), box('third')));
	const layout = standing(stage.ctx);
	layout.touch([at('changed')]);
	const looked = again(stage, layout).sort();
	layout.end();
	assert.deepEqual(looked, ['changed', 'holder', 'next', 'next-in']);
});

test('a changed text has the box that holds it looked at, alone: a text has no box of its own, and no rule but the one for an empty box tells that it is there', () => {
	const stage = walkStage();
	const { doc, box, put } = stage;
	const words = doc.createTextNode('words');
	put(box('before'), box('outer', box('aside'), box('holder', words, box('in')), box('next')), box('far'));
	const layout = standing(stage.ctx);
	layout.touch([words]);
	assert.deepEqual(again(stage, layout).sort(), ['holder']);
	layout.end();
});

test('a block taken out from, or put in, between line breaks, as a site\'s pages have them, has the block after it looked at and what holds it alone, not everything that box holds', () => {
	const found = {};
	for (const way of ['taken out', 'put in']) {
		const stage = walkStage();
		const { doc, box, put, at, ledger } = stage;
		const line = () => doc.createTextNode('\n');
		put(box('holder', box('a', box('a-in')), line(), box('b', box('b-in')), line(), box('last', box('last-in')), line()), box('far', box('far-in')));
		const layout = standing(stage.ctx);
		const stop = follow(layout, ledger);
		if (way === 'taken out') ledger.remove(at('b'));
		else ledger.insert(box('new'), at('holder'), at('last').previousSibling);
		stage.clear();
		layout.up();
		found[way] = stage.walked().sort();
		stop();
		layout.end();
	}
	assert.deepEqual(found, { 'taken out': ['holder', 'last', 'last-in'], 'put in': ['holder', 'last', 'last-in', 'new'] });
});

test('changed boxes inside one another, or changed more than once, are looked at once', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('two'), stage.at('changed')]);
	layout.touch([stage.at('one')]);
	layout.touch([stage.at('changed'), stage.at('next')]);
	assert.deepEqual(again(stage, layout).sort(), ['changed', 'holder', 'next', 'next-in', 'one', 'two']);
	layout.end();
});

test('a box that was taken out has what stood after it looked at, with all in it, and what held it, alone; one with nothing after it, what held it only', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	const stop = follow(layout, stage.ledger);
	stage.ledger.remove(stage.at('changed'));
	stage.clear();
	layout.up();
	assert.deepEqual(stage.walked().sort(), ['holder', 'next', 'next-in']);
	stage.ledger.remove(stage.at('next'));
	stage.clear();
	layout.up();
	assert.deepEqual(stage.walked(), ['holder']);
	assert.equal(read(layout).laid.whole, false);
	stop();
	layout.end();
});

test('what stood after a changed box, and what held it, are noted when it is named: they are looked at although it has gone, or gone elsewhere, by the time of the walk; so are what it stands before then, and what holds it', () => {
	const stage = walkStage();
	const { at } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	const changed = at('changed');
	// (taken out by hand, so that nothing but the one word has been said)
	layout.touch([changed]);
	layout.rest();
	changed.remove();
	stage.clear();
	layout.up();
	assert.deepEqual(stage.walked().sort(), ['holder', 'next', 'next-in']);
	layout.touch([at('before-in')]);
	layout.rest();
	at('far').insertBefore(at('before-in'), at('far-in'));
	stage.clear();
	layout.up();
	assert.deepEqual(stage.walked().sort(), ['before', 'before-in', 'far', 'far-in']);
	assert.equal(read(layout).laid.whole, false);
	layout.end();
});

test('a node that is off the page when the walk is made asks for nothing of its own, and what the list does not hold (null) is passed over', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.box('never-put-in', stage.box('inside')), stage.doc.createTextNode('nor this'), null, undefined]);
	assert.deepEqual(again(stage, layout), []);
	layout.touch([]);
	assert.deepEqual(again(stage, layout), []);
	assert.equal(read(layout).laid.whole, false);
	layout.end();
});

test('touch() itself reads and changes nothing: no style asked, nothing laid out, the page as it was', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	const page = pageText(stage.doc);
	stage.clear();
	layout.touch([stage.at('changed'), stage.at('__docusaurus')]);
	layout.touch(null);
	assert.deepEqual(stage.seen, []);
	assert.equal(pageText(stage.doc), page);
	assert.equal(layout.resting(), false, 'and it puts nothing to rest: that is the caller\'s');
	layout.end();
});

test('a changed formula, line of a listing or drawing is passed over with all in it, as in a whole walk; what stands beside it and what holds it are looked at', () => {
	const stage = walkStage({ rules: [['.scrolls', SCROLLS]] });
	const { doc, box, put, at } = stage;
	const scrolls = { class: 'scrolls' };
	put(
		box('words', box('formula', { class: 'katex scrolls' }, box('formula-in', scrolls)), box('display', { class: 'katex-display scrolls' }, box('display-in', scrolls))),
		box('listing', box('line', { class: 'token-line scrolls' }, box('word', scrolls)), box('last')),
		box('figure', drawing(doc, 'svg', { id: 'svg', class: 'scrolls' }, drawing(doc, 'foreignObject', {}, box('label', scrolls))), box('caption')),
	);
	const layout = standing(stage.ctx);
	// (a changed drawing is asked again the one thing a drawing is asked, whether it lets what it draws out of its box; it is not looked at as a box)
	for (const [id, looked] of [['formula', ['words']], ['display', ['words']], ['line', ['last', 'listing']], ['svg', ['caption', 'figure', 'svg']]]) {
		layout.touch([at(id)]);
		assert.deepEqual(again(stage, layout).sort(), looked, id);
	}
	assert.deepEqual(stage.marked(), [], 'and the drawing, which scrolls by this page\'s rules, is not marked as a box that scrolls is');
	// (A word taken out of a line, a part out of a formula or a drawing: what held it is one, or inside one, and is not looked at.
	// The drawing that lost a part is asked its one question again.)
	follow(layout, stage.ledger);
	for (const id of ['word', 'formula-in', 'display-in', 'svg']) {
		stage.ledger.remove(at(id).appendChild(id === 'svg' ? drawing(doc, 'g', {}) : box(`${id}-part`)));
		stage.clear();
		layout.up();
		assert.deepEqual([stage.walked(), stage.marked()], [id === 'svg' ? ['svg'] : [], []], id);
	}
	layout.end();
});

test('a changed box inside a formula, a listing\'s line or a drawing\'s label is not looked at: a whole walk never enters there', () => {
	const stage = walkStage({ rules: [['.scrolls', SCROLLS]] });
	const { doc, box, put, at } = stage;
	const scrolls = { class: 'scrolls' };
	put(
		box('words', box('formula', { class: 'katex' }, box('formula-in', scrolls))),
		box('listing', box('line', { class: 'token-line' }, box('word', scrolls))),
		box('figure', drawing(doc, 'svg', { id: 'svg' }, drawing(doc, 'foreignObject', {}, box('label', scrolls)))),
	);
	const layout = standing(stage.ctx);
	const found = ['formula-in', 'word', 'label'].map((id) => {
		layout.touch([at(id)]);
		again(stage, layout);
		return [id, stage.marked(), layout.audit()];
	});
	layout.end();
	assert.deepEqual(found, [['formula-in', [], true], ['word', [], true], ['label', [], true]]);
});

test('the box that held a changed one is not looked at either where it is a label inside a drawing', () => {
	const stage = walkStage({ rules: [['.scrolls', SCROLLS]] });
	const { doc, box, put, at } = stage;
	put(box('figure', drawing(doc, 'svg', { id: 'svg' }, drawing(doc, 'foreignObject', {}, box('label', { class: 'scrolls' }, box('label-in'))))));
	const layout = standing(stage.ctx);
	follow(layout, stage.ledger);
	stage.ledger.remove(at('label-in'));
	const whole = asWhole(stage);
	layout.up();
	const walked = stage.body();
	layout.end();
	assert.equal(walked, whole);
});

// ---------------------------------------------------------------- the walk made from the last one is the whole page's

/** Marks with what each does to the box that has it. */
const MARKS = [
	[own('data-scrolls'), SCROLLS],
	[own('data-before'), { breakBefore: 'page' }],
	[own('data-after'), { breakAfter: 'left' }],
	[own('data-whole'), { breakInside: 'avoid-page' }],
	[own('data-late'), { contentVisibility: 'auto', contain: 'size' }],
	[own('data-hidden'), { display: 'none' }],
];

/**
 * Changes made through the ledger, and what they do to the walk's marks: { what, rules (besides MARKS), page,
 * change, marks: [before, after] }. The marks are the ids of the boxes that carry any, in the page's order.
 */
const CHANGES = [
	{
		what: 'a box begins to scroll by a mark of its own',
		page: ({ box }) => [box('a'), box('b'), box('c')],
		change: ({ ledger, at }) => ledger.attr(at('b'), 'data-scrolls', ''),
		marks: [[], ['b']],
	},
	{
		what: 'a box stops scrolling when its own mark goes',
		page: ({ box }) => [box('a', { 'data-scrolls': '' }), box('b', { 'data-scrolls': '' }), box('c')],
		change: ({ ledger, at }) => ledger.attr(at('b'), 'data-scrolls', null),
		marks: [['a', 'b'], ['a']],
	},
	{
		what: 'boxes deep inside a changed one begin to scroll, and one stops',
		rules: [['[data-on] .begins', SCROLLS], ['.stops', SCROLLS], ['[data-on] .stops', STILL]],
		page: ({ box }) => [box('a', box('in', box('deep', { class: 'begins' }), box('deeper', box('deepest', { class: 'stops' }))))],
		change: ({ ledger, at }) => ledger.attr(at('a'), 'data-on', ''),
		marks: [['deepest'], ['deep']],
	},
	{
		what: 'the box after a marked one, and one inside that box, begin to scroll',
		rules: [[after('data-on'), SCROLLS], [(element) => element.id === 'next-in' && after('data-on')(element.parentElement), SCROLLS]],
		page: pairPage,
		change: ({ ledger, at }) => ledger.attr(at('changed'), 'data-on', ''),
		marks: [[], ['next', 'next-in']],
	},
	{
		what: 'the box after a marked one stops scrolling',
		rules: [['#next', SCROLLS], [after('data-on'), STILL]],
		page: pairPage,
		change: ({ ledger, at }) => ledger.attr(at('changed'), 'data-on', ''),
		marks: [['next'], []],
	},
	{
		what: 'the box that holds a marked one begins to scroll',
		rules: [[holding('data-on'), SCROLLS]],
		page: pairPage,
		change: ({ ledger, at }) => ledger.attr(at('changed'), 'data-on', ''),
		marks: [[], ['holder']],
	},
	{
		what: 'the box that holds a marked one stops scrolling',
		rules: [['#holder', SCROLLS], [holding('data-on'), STILL]],
		page: pairPage,
		change: ({ ledger, at }) => ledger.attr(at('next'), 'data-on', ''),
		marks: [['holder'], []],
	},
	{
		what: 'boxes begin to break before, after and inside as on paper, and to be laid out late',
		page: ({ box }) => [box('a'), box('b'), box('c'), box('d')],
		change({ ledger, at }) {
			for (const [id, mark] of [['a', 'data-before'], ['b', 'data-after'], ['c', 'data-whole'], ['d', 'data-late']]) ledger.attr(at(id), mark, '');
		},
		marks: [[], ['a', 'b', 'c', 'd']],
	},
	{
		what: 'a box that did all of it is left with nothing but its scrolling',
		page: ({ box }) => [box('a', { 'data-scrolls': '', 'data-before': '', 'data-after': '', 'data-whole': '', 'data-late': '' })],
		change({ ledger, at }) {
			// (From the last mark on, so that taken back they stand in the order they had.)
			for (const mark of ['data-late', 'data-whole', 'data-after', 'data-before']) ledger.attr(at('a'), mark, null);
		},
		marks: [['a'], ['a']],
	},
	{
		what: 'a box that scrolls is taken out, with one inside it that scrolls too',
		page: ({ box }) => [box('a', { 'data-scrolls': '' }), box('b', { 'data-scrolls': '' }, box('b-in', { 'data-scrolls': '' })), box('c')],
		change: ({ ledger, at }) => ledger.remove(at('b')),
		marks: [['a', 'b', 'b-in'], ['a']],
	},
	{
		what: 'a marked box is taken out from before one that scrolls for it, and from one that is kept whole for it',
		rules: [[after('data-on'), SCROLLS], [holding('data-on'), { breakInside: 'avoid-page' }]],
		page: ({ box }) => [box('holder', box('a'), box('b', { 'data-on': '' }), box('c'))],
		change: ({ ledger, at }) => ledger.remove(at('b')),
		marks: [['holder', 'c'], []],
	},
	{
		what: 'the last box is taken out from one that scrolls for it',
		rules: [[holding('data-on'), SCROLLS]],
		page: ({ box }) => [box('holder', box('a'), box('b', { 'data-on': '' })), box('c')],
		change: ({ ledger, at }) => ledger.remove(at('b')),
		marks: [['holder'], []],
	},
	{
		what: 'a box that scrolls is put in before another, which stops scrolling behind it, into one that is kept whole for it',
		rules: [['#b', SCROLLS], [after('data-on'), STILL], [holding('data-on'), { breakInside: 'avoid-page' }]],
		page: ({ box }) => [box('holder', box('a'), box('b'), box('c'))],
		change: ({ ledger, box, at }) => ledger.insert(box('new', { 'data-on': '', 'data-scrolls': '' }, box('new-in', { 'data-before': '' })), at('holder'), at('b')),
		marks: [['b'], ['holder', 'new', 'new-in']],
	},
	{
		what: 'a box that scrolls is put in at the end of one that begins to scroll for it',
		rules: [[holding('data-on'), SCROLLS]],
		page: ({ box }) => [box('holder', box('a')), box('c')],
		change: ({ ledger, box, at }) => ledger.insert(box('new', { 'data-on': '', 'data-scrolls': '' }), at('holder')),
		marks: [[], ['holder', 'new']],
	},
	{
		what: 'a marked box moves to another holder: what it left and what it came to, and the box after it in both places',
		rules: [[after('data-on'), SCROLLS], [holding('data-on'), { breakInside: 'avoid-page' }]],
		page: ({ box }) => [box('from', box('moved', { 'data-on': '', 'data-before': '' }), box('left')), box('between'), box('to', box('first'), box('found'))],
		change: ({ ledger, at }) => ledger.move(at('moved'), at('to'), at('found')),
		marks: [['from', 'moved', 'left'], ['to', 'moved', 'found']],
	},
	{
		what: 'a marked box moves to the end of another holder',
		rules: [[after('data-on'), SCROLLS], [holding('data-on'), SCROLLS]],
		page: ({ box }) => [box('from', box('moved', { 'data-on': '' }), box('left')), box('to', box('first'))],
		change: ({ ledger, at }) => ledger.move(at('moved'), at('to')),
		marks: [['from', 'left'], ['to']],
	},
	{
		what: 'a marked box moves within its holder',
		rules: [[after('data-on'), SCROLLS]],
		page: ({ box }) => [box('holder', box('a', { 'data-on': '' }), box('b'), box('c'), box('d'))],
		change: ({ ledger, at }) => ledger.move(at('a'), at('holder'), at('d')),
		marks: [['b'], ['d']],
	},
	{
		what: 'a box is wrapped in another put in for it, which scrolls and breaks before',
		page: ({ box }) => [box('a'), box('b', { 'data-scrolls': '' }), box('c')],
		change({ ledger, box, at, text }) {
			const unit = box('unit', { 'data-scrolls': '', 'data-before': '' }, box('unit-in'));
			ledger.insert(unit, text, at('b'));
			ledger.move(at('b'), unit.children[0]);
		},
		marks: [['b'], ['unit', 'b']],
	},
	{
		what: 'a box becomes a formula, and is passed over from then on with what is in it',
		page: ({ box }) => [box('a', { class: 'plain', 'data-scrolls': '' }, box('a-in', { 'data-scrolls': '' })), box('b', { 'data-scrolls': '' })],
		change: ({ ledger, at }) => ledger.cls(at('a'), ['katex']),
		marks: [['a', 'a-in', 'b'], ['b']],
	},
	{
		what: 'the ledger writes a box\'s own style, over one it had and on one without',
		page: ({ box }) => [box('a', { style: 'color:red' }), box('b'), box('c')],
		change({ ledger, at }) {
			ledger.style(at('a'), 'overflow', 'hidden');
			ledger.style(at('b'), 'break-before', 'right');
		},
		marks: [[], ['a', 'b']],
	},
	{
		what: 'the ledger writes a box\'s own style while the layout has marks on it, and nothing about it changes for the walk',
		page: ({ box }) => [box('a', { style: 'color:red', 'data-scrolls': '' }), box('b')],
		change: ({ ledger, at }) => ledger.style(at('a'), 'margin-top', '3px', 'important'),
		// (the ledger's own is important as well, and stays when the layout's marks go)
		marks: [['a'], ['a']],
	},
	{
		what: 'a box goes out of sight: neither it nor what is in it needs marks, and back in sight both have them again',
		page: ({ box }) => [box('a', { 'data-scrolls': '' }, box('a-in', { 'data-scrolls': '' }))],
		change: ({ ledger, at }) => ledger.attr(at('a'), 'data-hidden', ''),
		marks: [['a', 'a-in'], []],
	},
	{
		what: 'a box comes into sight: nothing in it was looked at before, and all of it is now',
		// (the mark that hides it stands last: taken off and put back, an attribute comes back at the end)
		page: ({ box }) => [box('a', { 'data-scrolls': '', 'data-hidden': '' }, box('a-in', { 'data-scrolls': '' }, box('a-deep', { 'data-before': '' }))), box('b')],
		change: ({ ledger, at }) => ledger.attr(at('a'), 'data-hidden', null),
		marks: [[], ['a', 'a-in', 'a-deep']],
	},
	{
		what: 'a box inside one that is out of sight is changed: it stays out of sight, and nothing is marked',
		page: ({ box }) => [box('a', { 'data-hidden': '' }, box('a-in', box('a-deep'))), box('b')],
		change: ({ ledger, at }) => ledger.attr(at('a-in'), 'data-scrolls', ''),
		marks: [[], []],
	},
	{
		what: 'a text grows, and its box scrolls for it',
		rules: [[(element) => element.id === 'a' && element.textContent.length > 10, SCROLLS]],
		page: ({ box }) => [box('a', 'words'), box('b')],
		change: ({ ledger, at }) => ledger.text(at('a').firstChild, 'many more words'),
		marks: [[], ['a']],
	},
	{
		what: 'a class is put on a box before another, with words between the two',
		rules: [[(element) => Boolean(element.previousElementSibling && element.previousElementSibling.matches('.wide')), SCROLLS]],
		page: ({ box, doc }) => [box('a', { class: 'plain' }), doc.createTextNode('loose words'), box('b'), box('c')],
		change: ({ ledger, at }) => ledger.cls(at('a'), ['wide']),
		marks: [[], ['b']],
	},
];

for (const { what, rules = [], page, change, marks } of CHANGES) {
	test(`a walk made from the last one marks what a whole walk marks, there and back: ${what}`, () => {
		const stage = walkStage({ rules: [...MARKS, ...rules] });
		const { ctx, ledger } = stage;
		stage.put(...page(stage));
		const asFound = pageText(stage.doc);
		const layout = standing(ctx);
		const stop = follow(layout, ledger);
		assert.deepEqual(stage.marked(), marks[0], 'before the change');
		const laid = stage.body();

		change(stage);
		const changed = stage.body();
		const whole = asWhole(stage);
		layout.up();
		assert.equal(read(layout).laid.whole, false, 'made from the last walk');
		assert.deepEqual(stage.marked(), marks[1], 'after it');
		assert.equal(stage.body(), whole);
		assert.equal(layout.audit(), true);
		layout.rest();
		assert.equal(stage.body(), changed, 'at rest the page is as the change left it');

		// Taken back, which the ledger tells the layout as it tells it of a change.
		ledger.restore();
		layout.up();
		assert.equal(read(layout).laid.whole, false);
		assert.equal(stage.body(), laid, 'and the page is marked as it was before');
		assert.equal(layout.audit(), true);
		stop();
		layout.end();
		assert.equal(pageText(stage.doc), asFound);
	});
}

test('what is marked, and with what: a walk made from the last one gives the boxes far from the change the very marks they had, and one near it those its style now asks for', () => {
	const stage = walkStage({ rules: [...MARKS, [own('data-flex'), { display: 'flex', minWidth: 'auto', minHeight: 'auto' }], [own('data-tall'), { minHeight: 'auto' }]] });
	const { at, ledger, box } = stage;
	/** By box: what the walk writes on it. A box is called after the marks it has. */
	const marks = {
		scrolls: 'overflow: clip !important; display: flow-root !important;',
		before: 'break-before: column !important;',
		after: 'break-after: column !important;',
		whole: 'break-inside: avoid !important;',
		late: 'content-visibility: visible !important; contain: layout style paint size !important;',
		'flex-scrolls': 'overflow: clip !important; min-width: 0px !important; min-height: 0px !important;',
		'tall-scrolls': 'overflow: clip !important; display: flow-root !important; min-height: 0px !important;',
		'late-scrolls': 'content-visibility: visible !important; contain: layout style paint size !important; overflow: clip !important; display: flow-root !important;',
	};
	const called = (name) => box(name, Object.fromEntries(name.split('-').map((mark) => [`data-${mark}`, ''])));
	stage.put(...Object.keys(marks).map(called), box('a'), box('b'), box('holder', box('changed')));
	const found = () => Object.fromEntries(stage.marked().map((id) => [id, at(id).getAttribute('style')]));
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	assert.deepEqual(found(), marks, 'the whole page walked');
	ledger.attr(at('changed'), 'data-scrolls', '');
	layout.up();
	assert.equal(read(layout).laid.whole, false);
	assert.deepEqual(found(), { ...marks, changed: marks.scrolls });
	ledger.attr(at('changed'), 'data-flex', '');
	layout.up();
	assert.deepEqual(found(), { ...marks, changed: marks['flex-scrolls'] });
	layout.end();
});

test('a box that has left the page is given no marks while it is away, whatever it had; put back, it has them again', () => {
	const stage = walkStage({ rules: MARKS });
	const { at, ledger, box } = stage;
	stage.put(box('a'), box('gone', { 'data-scrolls': '' }, box('gone-in', { 'data-before': '', style: 'color:red' })), box('b'));
	const [gone, inner] = [at('gone'), at('gone-in')];
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	const styles = () => [gone.getAttribute('style'), inner.getAttribute('style')];
	const marked = styles();
	assert.deepEqual(marked, ['overflow: clip !important; display: flow-root !important;', 'color: red; break-before: column !important;']);
	ledger.remove(gone);
	layout.up();
	assert.deepEqual([styles(), read(layout).laid.whole], [[null, 'color:red'], false]);
	ledger.rollback(0);
	layout.up();
	assert.deepEqual([styles(), read(layout).laid.whole], [marked, false]);
	layout.end();
	assert.deepEqual(styles(), [null, 'color:red']);
});

test('walks made one from another over many changes stay the whole page\'s, and a change and its undoing between two of them leave no trace', () => {
	const stage = walkStage({ rules: [...MARKS, [after('data-on'), SCROLLS], [holding('data-on'), { breakInside: 'avoid-page' }]] });
	const { ledger, at, box } = stage;
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	const first = stage.body();
	const steps = [
		() => ledger.attr(at('changed'), 'data-on', ''),
		() => ledger.attr(at('far'), 'data-scrolls', ''),
		() => ledger.insert(box('new', { 'data-on': '' }), at('far'), at('far-in')),
		() => ledger.move(at('changed'), at('far'), at('new')),
		() => ledger.remove(at('next')),
		() => ledger.attr(at('one'), 'data-before', ''),
	];
	for (const [n, step] of steps.entries()) {
		step();
		const mark = ledger.mark();
		ledger.attr(at('before-in'), 'data-scrolls', '');
		ledger.remove(at('before'));
		ledger.rollback(mark);
		const whole = asWhole(stage);
		layout.up();
		assert.equal(read(layout).laid.whole, false, `step ${n}`);
		assert.equal(stage.body(), whole, `step ${n}`);
	}
	assert.deepEqual(stage.marked(), ['far', 'one', 'new', 'far-in']);
	ledger.restore();
	layout.up();
	assert.equal(stage.body(), first);
	layout.end();
});

test('on a docs page as the site builds it, with a listing, tables, a formula in a heading and a closed dropdown: whichever block changes, the walk made from the last one is the whole page\'s', () => {
	const near = [[after('data-on'), { breakBefore: 'page' }], [holding('data-on'), { breakInside: 'avoid-page' }]];
	const stage = walkStage({ make: docsPage, rules: [['table, pre', SCROLLS], ['details, .theme-code-block', { overflowX: 'hidden', overflowY: 'hidden' }], ...MARKS, ...near] });
	const { doc, text, ledger } = stage;
	const page = pageText(doc);
	const layout = standing(stage.ctx);
	const stop = follow(layout, ledger);
	assert.equal(stage.walked().length, doc.getElementById('__docusaurus').querySelectorAll('*').length - 3, 'all but the listing\'s one line, the formula and what is in it');
	const blocks = text.children;
	assert.equal(blocks.length, 11);
	for (const [n, block] of blocks.entries()) {
		const mark = ledger.mark();
		ledger.attr(block, 'data-on', '');
		ledger.attr(block.children[0] || block, 'data-scrolls', '');
		for (const way of ['changed', 'moved to the end', 'taken back']) {
			if (way === 'moved to the end') ledger.move(block, text);
			if (way === 'taken back') ledger.rollback(mark);
			const whole = asWhole(stage);
			layout.up();
			const about = `block ${n + 1} ${way}`;
			assert.equal(read(layout).laid.whole, false, about);
			assert.equal(stage.body(), whole, about);
			assert.equal(layout.audit(), true, about);
		}
	}
	stop();
	layout.end();
	assert.equal(pageText(doc), page);
});

test('a text put into an empty box has the box that holds it looked at', () => {
	const stage = walkStage({ rules: [[(element) => element.id === 'slot' && element.childNodes.length > 0, SCROLLS]] });
	const { ledger, at, box, doc } = stage;
	stage.put(box('entry', box('slot'), box('next')));
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	ledger.insert(doc.createTextNode('12'), at('slot'));
	const whole = asWhole(stage);
	layout.up();
	assert.deepEqual(stage.marked(), ['slot']);
	assert.equal(stage.body(), whole);
	layout.end();
});

test('a text taken out, or a text put in and rolled back (a sheet number), has the box that held it looked at', () => {
	// (As settle.js writes a sheet's number into the contents list and takes it out again.)
	const filled = (element) => element.id === 'slot' && element.childNodes.length > 0;
	const empty = (element) => element.id === 'slot' && element.childNodes.length === 0;
	const found = [];
	for (const [when, way] of [[filled, 'remove'], [empty, 'remove'], [filled, 'rollback'], [empty, 'rollback']]) {
		const stage = walkStage({ rules: [[when, SCROLLS]] });
		const { ledger, at, box, doc } = stage;
		stage.put(box('entry', way === 'remove' ? box('slot', '12') : box('slot'), box('next')));
		const layout = standing(stage.ctx);
		follow(layout, ledger);
		if (way === 'remove') ledger.remove(at('slot').firstChild);
		else {
			ledger.insert(doc.createTextNode('12'), at('slot'));
			layout.up();
			ledger.rollback(0);
		}
		const whole = asWhole(stage);
		layout.up();
		found.push([way, when === filled ? 'scrolls while filled' : 'scrolls while empty', stage.body() === whole, layout.audit()]);
		layout.end();
	}
	assert.deepEqual(found, [
		['remove', 'scrolls while filled', true, true],
		['remove', 'scrolls while empty', true, true],
		['rollback', 'scrolls while filled', true, true],
		['rollback', 'scrolls while empty', true, true],
	]);
});

test('why a block starts its sheet is told from the walk that stands: a break found by an earlier walk counts as long as it is there, one that came since counts, one that went does not', () => {
	const stage = walkStage({ rules: MARKS });
	const { ledger, at, box } = stage;
	stage.put(box('a'), box('b', { 'data-before': '' }), box('c'), box('d'));
	// (Every block opens a sheet of its own, the sheet before it full to the foot.)
	stage.text.children.forEach((block, n) => {
		block.getClientRects = () => [{ left: n * STEP, right: n * STEP + 600, top: 0, bottom: 879, width: 600, height: 879 }];
	});
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	const why = () => layout.measure().blocks.map((block) => `${block.el.id} ${block.why}`);
	assert.deepEqual(why(), ['a flow', 'b forced', 'c flow', 'd flow']);
	ledger.attr(at('d'), 'data-other', '');
	assert.deepEqual(why(), ['a flow', 'b forced', 'c flow', 'd flow'], 'far from the change the break of an earlier walk stands');
	ledger.attr(at('c'), 'data-after', '');
	assert.deepEqual(why(), ['a flow', 'b forced', 'c flow', 'd forced']);
	ledger.attr(at('b'), 'data-before', null);
	assert.deepEqual(why(), ['a flow', 'b flow', 'c flow', 'd forced']);
	assert.equal(layout.audit(), true);
	layout.end();
});

// ---------------------------------------------------------------- where the walk is whole again

test('a change the ledger cannot name has the whole page walked, once: the walk after it is made from that one', () => {
	const stage = walkStage({ rules: MARKS });
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('changed')]);
	layout.touch(null);
	layout.touch([stage.at('next')]);
	layout.rest();
	// (what was not named: a box far from those that were)
	stage.at('far').setAttribute('data-scrolls', '');
	stage.clear();
	layout.up();
	assert.deepEqual(stage.walked(), everyBox(stage));
	assert.deepEqual([read(layout).laid.whole, stage.marked(), layout.audit()], [true, ['far'], true]);
	layout.touch([stage.at('two')]);
	assert.deepEqual(again(stage, layout).sort(), ['one', 'two']);
	assert.deepEqual([read(layout).laid.whole, stage.marked()], [false, ['far']]);
	layout.end();
});

test('a change registered with the ledger after the fact (undo) is one it cannot name: the page is walked whole, then and when it is taken back', () => {
	const stage = walkStage({ rules: MARKS });
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	follow(layout, stage.ledger);
	stage.at('far').setAttribute('data-scrolls', '');
	stage.ledger.undo(() => stage.at('far').removeAttribute('data-scrolls'));
	layout.up();
	assert.deepEqual([read(layout).laid.whole, stage.marked()], [true, ['far']]);
	stage.ledger.attr(stage.at('changed'), 'data-other', '');
	stage.ledger.rollback(0);
	layout.up();
	assert.deepEqual([read(layout).laid.whole, stage.marked()], [true, []]);
	layout.end();
});

test('a change at the walk\'s root or outside it has the whole page walked', () => {
	const stage = walkStage();
	const { doc, box, put, at } = stage;
	put(...pairPage(stage));
	const loose = at('__docusaurus').appendChild(doc.createTextNode('\n'));
	at('portal').appendChild(box('portal-in'));
	const title = doc.head.appendChild(h(doc, 'title', {}, 'A page'));
	const every = everyBox(stage);
	const layout = standing(stage.ctx);
	const changes = {
		'the root itself': at('__docusaurus'),
		'a text of the root\'s own': loose,
		'the body': doc.body,
		'the root element of the document, which holds the tokens of the edition': doc.documentElement,
		'a box before the root': at('banner'),
		'a box inside one after the root': at('portal-in'),
		'something in the head': title,
		'a text in the head': title.firstChild,
	};
	for (const [name, node] of Object.entries(changes)) {
		// (With a change that could be looked at near: one that cannot is enough.)
		layout.touch([at('changed'), node]);
		assert.deepEqual(again(stage, layout), every, name);
		assert.equal(read(layout).laid.whole, true, name);
		assert.deepEqual(again(stage, layout), [], `${name}: once`);
	}
	layout.end();
});

test('a node put in, or taken out, outside the walk\'s root has the whole page walked, also where nothing stands after it', () => {
	const stage = walkStage();
	const { ledger, box, doc } = stage;
	stage.put(box('a'));
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	const walkedWhole = (change) => {
		change();
		layout.up();
		return read(layout).laid.whole;
	};
	const note = box('note');
	const found = [walkedWhole(() => ledger.insert(note, doc.body)), walkedWhole(() => ledger.attr(note, 'data-on', '')), walkedWhole(() => ledger.remove(note))];
	layout.end();
	assert.deepEqual(found, [true, true, true], 'put in, changed, taken out');
});

test('a walk made from the last looks again at 3000 boxes at most, the changed one and the one after it with all in them and the one that holds them: one more, and the page is walked whole', () => {
	for (const [inside, after2, whole] of [[AGAIN_MOST - 2, 0, false], [AGAIN_MOST - 1, 0, true], [1000, 1997, false], [1000, 1998, true]]) {
		const stage = walkStage();
		const { doc, box, put, at } = stage;
		const filled = (id, count) => box(id, ...Array.from({ length: count }, () => h(doc, 'i')));
		put(box('holder', filled('changed', inside), ...(after2 ? [filled('next', after2)] : [])), box('far'));
		const layout = standing(stage.ctx);
		layout.touch([at('changed')]);
		const looked = again(stage, layout);
		assert.equal(read(layout).laid.whole, whole, `${inside} in it, ${after2} in the next`);
		assert.equal(looked.includes('far'), whole);
		layout.end();
	}
});

test('no more than 3000 boxes are looked at again in all: what holds the changed one is among them', () => {
	const stage = walkStage();
	const { doc, box, put, at } = stage;
	put(box('holder', box('changed', ...Array.from({ length: AGAIN_MOST - 1 }, () => h(doc, 'i')))));
	const layout = standing(stage.ctx);
	layout.touch([at('changed')]);
	const looked = again(stage, layout);
	const { whole } = read(layout).laid;
	layout.end();
	assert.ok(whole || looked.length <= AGAIN_MOST, `${looked.length} boxes looked at`);
});

test('what no walk ever enters does not count: a paragraph is looked at again although its formulas hold more than 3000 elements', () => {
	const stage = walkStage();
	const { doc, box, put, at } = stage;
	const formula = () => h(doc, 'span', { class: 'katex' }, h(doc, 'span'), h(doc, 'span'));
	put(box('holder', box('changed', ...Array.from({ length: AGAIN_MOST / 3 }, formula))), box('far'));
	const layout = standing(stage.ctx);
	layout.touch([at('changed')]);
	const looked = again(stage, layout);
	layout.end();
	assert.deepEqual(looked.sort(), ['changed', 'holder']);
});

test('finding out what to look at again takes work in step with the number of changes, not with its square', () => {
	const questions = (count) => {
		const stage = walkStage();
		const { doc, box, put } = stage;
		const changed = Array.from({ length: count }, () => h(doc, 'i'));
		put(box('holder', ...changed));
		const layout = standing(stage.ctx);
		layout.touch(changed);
		layout.rest();
		const node = Object.getPrototypeOf(Object.getPrototypeOf(doc.body));
		const { contains } = node;
		let asked = 0;
		node.contains = function counted(other) {
			asked += 1;
			return contains.call(this, other);
		};
		try {
			layout.up();
		} finally {
			node.contains = contains;
		}
		layout.end();
		return asked;
	};
	const [few, many] = [questions(100), questions(400)];
	assert.ok(many <= 8 * few, `four times the changes: ${few} questions become ${many}`);
});

/** Makes a box stick out of the sheet by its right margin, as the measure asks under the probe; returns the box. */
function sticksOut(stage, element, by) {
	const wide = { left: 0, right: 663, top: 0, bottom: 10, width: 663, height: 10 };
	element.getBoundingClientRect = () => wide;
	stage.rule((one) => one === element && !one.style.getPropertyValue('margin-right'), { marginRight: `${by}px` });
	// (The page is as wide as its sheet once the margin is trimmed.)
	Object.defineProperty(stage, 'wide', { configurable: true, get: () => (element.style.getPropertyValue('margin-right') ? 663 : 663 + by) });
	return element;
}

test('what is brought in from past the sheet\'s edge while the columns are made changes the page under them: the whole page is walked then, and the next walk is made from that one', () => {
	const stage = walkStage({ rules: MARKS });
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('changed')]);
	layout.rest();
	const wide = sticksOut(stage, stage.at('far-in'), 40);
	stage.at('far').setAttribute('data-scrolls', '');
	stage.clear();
	layout.up();
	assert.equal(wide.getAttribute('style'), 'margin-right: 0px !important;', 'brought in, through the ledger');
	assert.equal(stage.ledger.size, 1);
	assert.deepEqual(stage.walked(), everyBox(stage));
	assert.deepEqual([read(layout).laid.whole, read(layout).shrink, layout.audit()], [true, 1, true]);
	assert.deepEqual(again(stage, layout), [], 'nothing more to bring in, nothing changed');
	assert.equal(stage.ledger.size, 1);
	layout.end();
	assert.equal(wide.getAttribute('style'), 'margin-right: 0px !important;', 'it stays when the layout goes: it is the ledger\'s');
	stage.ledger.restore();
	assert.equal(wide.getAttribute('style'), null);
});

test('a page wider than its sheet where nothing can be brought in changes nothing: the walk is still made from the last', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('changed')]);
	layout.rest();
	stage.wide = 700;
	stage.clear();
	layout.up();
	assert.deepEqual(stage.walked().sort(), ['changed', 'holder', 'next', 'next-in', 'one', 'two']);
	const { laid, shrink } = read(layout);
	assert.deepEqual([laid.whole, stage.ledger.size, shrink], [false, 0, 700 / 663]);
	assert.ok(stage.log.read().steps.some((step) => step.name === 'bring-in'), 'it was tried');
	layout.end();
});

test('what is brought in on a landscape sheet while the columns are made has the whole page walked too', () => {
	const stage = walkStage();
	const { doc, box, put, at } = stage;
	const table = h(doc, 'table', { id: 'table' }, h(doc, 'tbody', { id: 'body' }, h(doc, 'tr', { id: 'row' }, h(doc, 'td', { id: 'cell' }, 'x'))));
	put(box('unit', { class: 'pe-land', 'data-pe-land-i': '0' }, box('unit-body', { class: 'pe-land-body' }, table)), box('a'), box('b'));
	let wide = 900;
	at('unit-body').scrollWidth = 900;
	Object.defineProperty(at('unit-body'), 'scrollWidth', { get: () => (at('cell').hasAttribute('data-pe-break') ? 900 : wide) });
	table.getBoundingClientRect = () => ({ left: 0, right: wide, top: 0, bottom: 20, width: wide, height: 20 });
	const layout = standing(stage.ctx);
	layout.touch([at('a')]);
	assert.equal(again(stage, layout).includes('nav'), false, 'nothing sticks out: made from the last');
	wide = 1200;
	layout.touch([at('a')]);
	assert.deepEqual(again(stage, layout), everyBox(stage));
	assert.deepEqual([at('cell').getAttribute('data-pe-break'), read(layout).laid.whole], ['', true]);
	assert.deepEqual(again(stage, layout), [], 'the cells break inside a word now: nothing more to bring in');
	layout.end();
});

test('a style sheet that came, went or changed while the columns were down can change any box: the page is walked whole', () => {
	const found = [];
	for (const [marks, gives] of [['data-other', SCROLLS], ['data-scrolls', STILL]]) {
		const stage = walkStage({ rules: MARKS });
		stage.put(stage.box('holder', stage.box('near')), stage.box('between'), stage.box('other', stage.box('far', { [marks]: '' })));
		const layout = standing(stage.ctx);
		layout.touch([stage.at('near')]);
		layout.rest();
		stage.sheet();
		stage.rule('#far', gives);
		const whole = asWhole(stage);
		layout.up();
		found.push([read(layout).laid.whole, stage.body() === whole, layout.audit()]);
		layout.end();
	}
	assert.deepEqual(found, [[true, true, true], [true, true, true]], 'walked whole, marked as a layout of its own marks it, sound: for a sheet that makes a box scroll, and for one that makes it stand still');
});

test('the `whole` option: no walk is ever made from the one before, whatever little changed, and audit() has nothing to ask', () => {
	const stage = walkStage({ rules: MARKS });
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx, { whole: true });
	const every = everyBox(stage);
	assert.deepEqual([stage.walked(), read(layout).laid.whole], [every, true]);
	for (const nodes of [[stage.at('changed')], [], null]) {
		layout.touch(nodes);
		assert.deepEqual(again(stage, layout), every);
		assert.equal(read(layout).laid.whole, true);
		assert.equal(layout.audit(), true);
		assert.deepEqual(stage.audited(), []);
	}
	// (So a box that changed without a word is found.)
	layout.rest();
	stage.at('far').setAttribute('data-scrolls', '');
	layout.up();
	assert.deepEqual(stage.marked(), ['far']);
	layout.end();
	// Without the option, or with it off, walks are made from one another.
	for (const options of [undefined, {}, { whole: false }]) {
		const other = standing(stage.ctx, options);
		assert.deepEqual(again(stage, other), []);
		other.end();
	}
});

// ---------------------------------------------------------------- audit()

/** A page with one changed box and one far from it, laid out, with a walk made from the first; `far(element)` changes the far box without a word. */
function farStage(rules, attributes, far) {
	const stage = walkStage({ rules: [...MARKS, ...rules] });
	stage.put(stage.box('holder', stage.box('near')), stage.box('between'), stage.box('other', stage.box('far', attributes), stage.box('held', { 'data-scrolls': '' })));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('near')]);
	layout.rest();
	far(stage.at('far'), stage);
	const whole = asWhole(stage);
	layout.up();
	assert.equal(read(layout).laid.whole, false, 'the walk that stands was made from the one before');
	return { stage, layout, whole };
}

test('audit() is true, and asks nothing, while the walk that stands was of the whole page, while the columns rest, once the layout has ended and once it is the preview\'s', () => {
	const stage = walkStage({ rules: MARKS });
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	const nothingAsked = (when) => {
		stage.clear();
		assert.equal(layout.audit(), true, when);
		assert.deepEqual(stage.seen, [], when);
	};
	nothingAsked('the first walk');
	layout.touch(null);
	again(stage, layout);
	nothingAsked('whole again');
	again(stage, layout);
	assert.equal(read(layout).laid.whole, false);
	layout.rest();
	// (a walk of the page as it is now would find this box; there is no walk to judge while the columns rest)
	stage.at('far').setAttribute('data-scrolls', '');
	nothingAsked('at rest');
	layout.end();
	nothingAsked('ended');

	const kept = standing(stage.ctx);
	again(stage, kept);
	kept.keep();
	stage.clear();
	assert.equal(kept.audit(), true);
	assert.deepEqual(stage.seen, [], 'kept for the preview');
	unshow(stage.ctx);
});

test('audit() after a walk made from the last looks at every box a whole walk looks at, those the walk holds among them, and is true where none of them would be changed', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc, box, put, at } = stage;
	put(
		...pairPage(stage),
		box('words', box('formula', { class: 'katex' }, box('formula-in', { 'data-scrolls': '' })), box('line', { class: 'token-line', 'data-scrolls': '' })),
		drawing(doc, 'svg', { id: 'svg', 'data-scrolls': '' }),
		box('gone', { 'data-hidden': '', 'data-scrolls': '' }),
	);
	at('far').setAttribute('data-scrolls', '');
	at('portal').setAttribute('data-scrolls', '');
	const layout = standing(stage.ctx);
	layout.touch([at('changed')]);
	again(stage, layout);
	assert.deepEqual(stage.marked(), ['far']);
	assert.equal(layout.audit(), true);
	// (the box that is held because it scrolls is asked once more at the end, for its display and its minimums)
	assert.deepEqual(stage.audited(), ['nav', 'article', 'text', 'before', 'before-in', 'holder', 'changed', 'one', 'two', 'next', 'next-in', 'far', 'far-in', 'words', 'gone', 'foot', 'far']);
	layout.end();
});

test('audit() is false where a box the walk does not hold would be changed by a whole walk, whatever the change; walked whole, the page is sound again', () => {
	const changes = {
		'it scrolls': (far) => far.setAttribute('data-scrolls', ''),
		'it breaks before': (far) => far.setAttribute('data-before', ''),
		'it breaks after': (far) => far.setAttribute('data-after', ''),
		'it may not break across sheets': (far) => far.setAttribute('data-whole', ''),
		'it is laid out late': (far) => far.setAttribute('data-late', ''),
		'its own style hides what sticks out': (far) => far.setAttribute('style', 'overflow: hidden;'),
		'it clips across and scrolls down': (far) => far.setAttribute('data-uneven', ''),
	};
	for (const [name, change] of Object.entries(changes)) {
		const { stage, layout, whole } = farStage([[own('data-uneven'), { overflowX: 'clip', overflowY: 'scroll' }]], {}, change);
		assert.notEqual(stage.body(), whole, name);
		assert.equal(layout.audit(), false, name);
		assert.equal(layout.audit(), false, `${name}: asked again`);
		// (What settle() does then: every walk whole.)
		layout.touch(null);
		again(stage, layout);
		assert.equal(stage.body(), whole, name);
		assert.equal(layout.audit(), true, name);
		layout.end();
	}
});

test('audit() is true where a far box changed and a whole walk would leave it alone all the same', () => {
	const changes = {
		'it clips on both axes': (far) => far.setAttribute('style', 'overflow: clip;'),
		'it may not break inside a column': (far) => far.setAttribute('style', 'break-inside: avoid; break-before: column;'),
		'it goes out of sight and scrolls': (far) => {
			far.setAttribute('data-hidden', '');
			far.setAttribute('data-scrolls', '');
		},
		'it becomes a formula and scrolls': (far) => {
			far.setAttribute('class', 'katex');
			far.setAttribute('data-scrolls', '');
		},
	};
	for (const [name, change] of Object.entries(changes)) {
		const { stage, layout, whole } = farStage([], {}, change);
		assert.equal(stage.body(), whole, name);
		assert.equal(layout.audit(), true, name);
		layout.end();
	}
});

test('audit() is false where a box the walk holds is one a whole walk would leave alone, or change in another way', {
	todo: 'paginate.js:1163 passes over every box the walk holds: what a far rule makes stand still again stays clipped, and what it makes scroll besides stays unclipped, and the settle hears that all is well',
}, () => {
	const stopped = farStage([], { 'data-scrolls': '' }, (far) => far.removeAttribute('data-scrolls'));
	const more = farStage([], { 'data-before': '' }, (far) => far.setAttribute('data-scrolls', ''));
	const found = [stopped, more].map(({ stage, layout, whole }) => {
		const sound = layout.audit();
		const same = stage.body() === whole;
		layout.end();
		return [same, sound];
	});
	assert.deepEqual(found, [[false, false], [false, false]], 'not as a whole walk marks it, and not said to be');
});

test('a rule for what holds a marked box that makes a flex box of it changes its other children as well: one of them that scrolls is given what a whole walk gives it, or audit() is false', () => {
	const flex = holding('data-on');
	const inFlex = (element) => Boolean(element.parentElement) && flex(element.parentElement);
	const stage = walkStage({ rules: [...MARKS, [flex, { display: 'flex' }], [inFlex, { minWidth: 'auto', minHeight: 'auto' }]] });
	const { box, put, at, ledger } = stage;
	put(box('holder', box('aside', { 'data-scrolls': '' }), box('between'), box('changed'), box('next')));
	const layout = standing(stage.ctx);
	follow(layout, ledger);
	ledger.attr(at('changed'), 'data-on', '');
	const whole = asWhole(stage);
	layout.up();
	const found = [stage.body() === whole, layout.audit()];
	layout.end();
	assert.ok(found[0] || !found[1], 'marked otherwise than by a whole walk, and said to be sound');
});

test('audit() is true where the walk that stands holds exactly what a whole one would, with the rows that stand in for a table\'s head in place', () => {
	const stage = walkStage({ heads: 'rows', rules: [[(element) => element.localName === 'td', { overflowX: 'hidden', overflowY: 'hidden' }], ['thead', { display: 'table-header-group' }]] });
	const { doc, put, box, at } = stage;
	// (The fake page knows no tables, no markup and no cssText to set: as much of them as the rows need.)
	const element = Object.getPrototypeOf(doc.body);
	const style = Object.getPrototypeOf(doc.body.style);
	const { get } = Object.getOwnPropertyDescriptor(style, 'cssText');
	Object.defineProperty(style, 'cssText', { configurable: true, get, set(text) { this.element.setAttribute('style', text); } });
	Object.defineProperty(element, 'innerHTML', { configurable: true, set() { this.appendChild(h(doc, 'td', { id: 'stand-in-cell' })); } });
	element.before = function before(node) { this.parentNode.insertBefore(node, this); };
	try {
		const row = (id, sheet) => Object.assign(h(doc, 'tr', { id }, h(doc, 'td', { id: `${id}-cell` }, 'x')), { getClientRects: () => [{ left: (sheet - 1) * STEP, top: 0, width: 600, height: 20, bottom: 20 }] });
		const cell = Object.assign(h(doc, 'th', { id: 'name' }, 'Name'), { colSpan: 1 });
		const head = Object.assign(h(doc, 'thead', { id: 'head' }), { rows: [Object.assign(h(doc, 'tr', { id: 'head-row' }, cell), { cells: [cell] })] });
		const table = Object.assign(h(doc, 'table', { id: 'table' }, head, h(doc, 'tbody', { id: 'rows' }, row('r1', 1), row('r2', 2))), { tHead: head, getClientRects: () => [{ left: 0, top: 0, width: 600, height: 60, bottom: 60 }] });
		put(table, box('near'));
		const layout = standing(stage.ctx);
		assert.equal(doc.querySelectorAll('[data-pe-measure-clone]').length, 1, 'the table runs onto a second sheet: a row stands in for its head there');
		layout.touch([at('near')]);
		again(stage, layout);
		const found = [stage.marked().filter((id) => id !== 'stand-in-cell' && id !== '<tr>'), layout.audit()];
		layout.end();
		assert.deepEqual(found, [['r1-cell', 'r2-cell'], true]);
	} finally {
		delete element.innerHTML;
		delete element.before;
		Object.defineProperty(style, 'cssText', { configurable: true, get });
	}
});

test('audit() is true where a box scrolls at the columns\' width only, as a container query can have it: a walk of the whole page, made before the columns are in, does not find it either', {
	todo: 'paginate.js:1160-1164 asks under the columns what every walk asks before they are in (:1034-1041 against :1046): such a page is settled twice for nothing. No such rule is known on the sites',
}, () => {
	const stage = walkStage({ rules: MARKS });
	stage.rule((element) => element.id === 'far' && stage.up().includes('columns'), SCROLLS);
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	layout.touch([stage.at('changed')]);
	layout.rest();
	const whole = asWhole(stage);
	layout.up();
	const found = [stage.body() === whole, layout.audit()];
	layout.end();
	assert.deepEqual(found, [true, true]);
});

/** Runs `run` and says which calls that change a page it made, on any node or style of the document. */
function writesDuring(doc, run) {
	const element = Object.getPrototypeOf(doc.body);
	const style = Object.getPrototypeOf(doc.body.style);
	const node = Object.getPrototypeOf(element);
	const made = [];
	const undo = [];
	for (const [kind, names] of [[element, ['setAttribute', 'removeAttribute']], [style, ['setProperty', 'removeProperty']], [node, ['insertBefore', 'removeChild']]]) {
		for (const name of names) {
			const plain = kind[name];
			kind[name] = function counted(...given) {
				made.push(name);
				return plain.apply(this, given);
			};
			undo.push(() => {
				kind[name] = plain;
			});
		}
	}
	try {
		run();
	} finally {
		for (const back of undo) back();
	}
	return made;
}

test('audit() only reads: no attribute, style or node of the page is touched, nothing is laid out or scrolled by it, and the layout goes on as it stood', () => {
	for (const sound of [true, false]) {
		const { stage, layout } = farStage([], { style: 'color:red' }, (far) => (sound ? null : far.setAttribute('data-scrolls', '')));
		const page = pageText(stage.doc);
		stage.clear();
		assert.deepEqual(writesDuring(stage.doc, () => assert.equal(layout.audit(), sound)), []);
		assert.deepEqual(stage.seen.filter((one) => one.what !== 'style'), []);
		assert.equal(pageText(stage.doc), page);
		assert.equal(stage.up(), 'print rule, unseen, columns');
		assert.deepEqual([layout.resting(), read(layout).answer], [false, 3]);
		// What it saw is not kept either: the walk after it is made from the last walk, not from the audit.
		assert.deepEqual(again(stage, layout), []);
		assert.equal(layout.audit(), sound);
		layout.end();
		assert.equal(stage.at('far').getAttribute('style'), 'color:red');
	}
});

test('an audit that cannot read a box throws to its caller and changes nothing: the layout still stands, and ends as ever', () => {
	const stage = walkStage({ rules: MARKS });
	stage.put(...pairPage(stage), stage.box('held', { 'data-scrolls': '' }));
	const asFound = pageText(stage.doc);
	const layout = standing(stage.ctx);
	again(stage, layout);
	const page = pageText(stage.doc);
	const plain = stage.win.getComputedStyle;
	stage.win.getComputedStyle = (element, part) => {
		if (element.id === 'far') throw new Error('no style to be had');
		return plain(element, part);
	};
	assert.throws(() => layout.audit(), /no style to be had/);
	assert.equal(pageText(stage.doc), page);
	stage.win.getComputedStyle = plain;
	assert.deepEqual([layout.audit(), read(layout).answer], [true, 3]);
	layout.end();
	assert.equal(pageText(stage.doc), asFound);
});

// ---------------------------------------------------------------- what the columns took (laid)

test('the first reader of a set of columns, and no other, is told what they took by the window\'s clock: the probe, the walk, the columns, to the tenth of a ms, and whether the walk was whole', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const every = everyBox(stage).length;
	Object.assign(stage.cost, { width: 7, look: 0.24, layout: 11 });
	const layout = standing(stage.ctx);
	const tenth = (ms) => Math.round(ms * 10) / 10;
	assert.deepEqual(read(layout).laid, { probe: 7, walk: tenth(every * 0.24), columns: 11, whole: true });
	assert.equal('laid' in read(layout), false, 'the second reader');
	assert.equal('laid' in layout.measure(), false, 'nor the one that describes the page');

	layout.touch([stage.at('changed')]);
	again(stage, layout);
	// (six boxes: the changed one with two in it, the next with one in it, what holds them)
	const described = layout.measure();
	assert.deepEqual(described.laid, { probe: 7, walk: 1.4, columns: 11, whole: false }, 'told whoever reads first, a reader with no question too');
	assert.equal('laid' in read(layout), false);
	layout.end();
});

test('columns nobody read are told of by nobody: the first reader hears of those that stand; up() on columns that stand makes none', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	stage.cost.layout = 5;
	const layout = standing(stage.ctx);
	again(stage, layout);
	stage.cost.layout = 9;
	layout.touch(null);
	again(stage, layout);
	assert.deepEqual(read(layout).laid, { probe: 0, walk: 0, columns: 9, whole: true });
	stage.clear();
	layout.up();
	assert.deepEqual(stage.seen, [], 'the columns stand');
	assert.equal('laid' in read(layout), false);
	// (At rest, a reader makes the columns again by itself, and is their first.)
	layout.rest();
	assert.deepEqual(read(layout).laid, { probe: 0, walk: 0, columns: 9, whole: false });
	layout.end();
});

test('one measure of its own walks the whole page and is told what its layout took', () => {
	const stage = walkStage();
	stage.put(...pairPage(stage));
	const page = pageText(stage.doc);
	for (const asked of [{ read: (api) => api.sheets }, {}]) {
		stage.clear();
		const result = measure(stage.ctx, asked);
		assert.deepEqual(stage.walked(), everyBox(stage));
		assert.deepEqual([result.laid, result.sheets], [{ probe: 0, walk: 0, columns: 0, whole: true }, 3]);
		assert.equal(pageText(stage.doc), page);
	}
});

// ---------------------------------------------------------------- the rule that leaves the formulas' hidden copies out

/** The style elements in the head that hide the formulas' hidden copies. */
const hiding = (doc) => doc.head.children.filter((one) => one.textContent.startsWith('.katex-mathml'));

/** A page with a formula as the site writes it: `copy`, which only screen readers have, and `drawn`. `shown()` is what the two are displayed as. */
function formulaStage(options) {
	const stage = walkStage(options);
	const { doc, win, box, put, at } = stage;
	put(box('words', h(doc, 'span', { class: 'katex' }, h(doc, 'span', { id: 'copy', class: 'katex-mathml' }), h(doc, 'span', { id: 'drawn', class: 'katex-html' }))));
	return Object.assign(stage, { shown: () => ['copy', 'drawn'].map((id) => win.getComputedStyle(at(id)).display) });
}

test('the hidden copy of a formula is out of every layout of the measure\'s, under the probe and in the columns, and out while they rest; the drawn one stays, and with the layout\'s end the copy is back', () => {
	for (const heads of ['browser', 'rows']) {
		const stage = formulaStage({ heads });
		const { doc } = stage;
		const page = pageText(doc);
		assert.deepEqual([stage.shown(), hiding(doc).length], [['block', 'block'], 0]);
		const probed = [];
		Object.defineProperty(stage, 'wide', {
			get() {
				probed.push([stage.up().includes('probe'), stage.shown()]);
				return 663;
			},
		});
		const layout = standing(stage.ctx);
		assert.deepEqual(stage.shown(), ['none', 'block'], heads);
		const [rule] = hiding(doc);
		assert.deepEqual([hiding(doc).length, rule.textContent, rule.hasAttribute(MADE)], [1, '.katex-mathml { display: none !important; }', true]);
		layout.rest();
		assert.deepEqual([stage.shown(), hiding(doc).length], [['none', 'block'], 1], 'at rest');
		assertSame(hiding(doc)[0], rule, 'the same element, for a frame that stays');
		layout.up();
		assert.equal(hiding(doc).length, 1);
		assertSame(hiding(doc)[0], rule);
		layout.end();
		assert.deepEqual([stage.shown(), hiding(doc).length, pageText(doc) === page], [['block', 'block'], 0, true]);
		assert.deepEqual(probed, [[true, ['none', 'block']], [true, ['none', 'block']]]);
		// (The last layout is the screen's own, asked for once everything of the measure's has gone.)
		assert.deepEqual(stage.seen.filter(({ what }) => what === 'laid out').map((one) => one.up.includes('unseen')), [true, true, false]);
	}
});

test('the frame put up afresh for a style sheet that came while the columns were down has the rule once, in a new element, and the page laid out for the screen in between is without it', () => {
	const stage = formulaStage();
	const { doc } = stage;
	const page = pageText(doc);
	const layout = standing(stage.ctx);
	const [first] = hiding(doc);
	layout.rest();
	stage.sheet();
	stage.clear();
	layout.up();
	assert.deepEqual(stage.seen.filter(({ what }) => what === 'laid out').map((one) => one.up), ['', 'print rule, unseen, columns']);
	assert.deepEqual([hiding(doc).length, hiding(doc)[0] === first, first.isConnected, hiding(doc)[0].textContent], [1, false, false, first.textContent]);
	assert.deepEqual(stage.shown(), ['none', 'block']);
	// (No sheet came since: this frame stays, as the first one would have.)
	const [second] = hiding(doc);
	layout.rest();
	layout.up();
	assertSame(hiding(doc), [second]);
	layout.end();
	assert.deepEqual([hiding(doc).length, pageText(doc) === page], [0, true]);
});

test('the media features nobody could tell are said once, also by a layout whose frame was put up afresh', () => {
	const stage = walkStage();
	stage.sheet().cssRules.push({ type: 4, media: { mediaText: '(min-width: calc(10px + 2em))' }, cssRules: [] });
	const layout = standing(stage.ctx);
	assert.deepEqual(read(layout).media.unknown, ['(min-width: calc(10px + 2em))']);
	layout.rest();
	stage.sheet();
	const { unknown } = read(layout).media;
	layout.end();
	assert.deepEqual(unknown, ['(min-width: calc(10px + 2em))']);
});

test('a layout kept for the preview keeps the rule until it is taken away, and one made on top of it does not have it twice', () => {
	const stage = formulaStage();
	const { doc, ctx } = stage;
	const page = pageText(doc);
	const kept = standing(ctx);
	again(stage, kept);
	kept.keep();
	kept.end();
	assert.deepEqual([stage.shown(), hiding(doc).length], [['none', 'block'], 1]);
	const next = standing(ctx);
	assert.equal(hiding(doc).length, 1);
	next.end();
	assert.deepEqual([hiding(doc).length, pageText(doc) === page], [0, true]);
	measure(ctx, { show: true });
	assert.deepEqual([stage.shown(), hiding(doc).length], [['none', 'block'], 1]);
	unshow(ctx);
	assert.deepEqual([stage.shown(), hiding(doc).length, pageText(doc) === page], [['block', 'block'], 0, true]);
});

// ---------------------------------------------------------------- a walk that fails

test('a box that cannot be read when the walk is made from the last one: the layout ends with every part of it away, the page as the change left it, and the error is the caller\'s', () => {
	const stage = walkStage({ rules: MARKS });
	const { doc, win, ledger, at, box } = stage;
	stage.put(...pairPage(stage), box('held', { 'data-scrolls': '', style: 'color:red' }));
	const page = pageText(doc);
	win.scrollY = 40;
	const layout = standing(stage.ctx);
	const stop = follow(layout, ledger);
	ledger.attr(at('changed'), 'data-scrolls', '');
	const changed = stage.body();
	win.scrollY = 0;
	const plain = win.getComputedStyle;
	win.getComputedStyle = (element, part) => {
		if (element.id === 'next-in') throw new Error('no style to be had');
		return plain(element, part);
	};
	assert.throws(() => layout.up(), /no style to be had/);
	assert.deepEqual([stage.up(), stage.body() === changed, win.scrollY], ['', true, 40]);
	win.getComputedStyle = plain;
	assert.throws(() => layout.up(), /ended/);
	assert.throws(() => read(layout), /ended/);
	// What is still asked of it changes nothing, and nothing is reported wrong about a walk that stands no more.
	ledger.attr(at('far'), 'data-scrolls', '');
	assert.deepEqual([layout.audit(), layout.resting(), stage.up()], [true, false, '']);
	stop();
	ledger.restore();
	assert.equal(pageText(doc), page);
});

test('a mark that cannot be set while the layout is made, or made again: the boxes marked before it have their own style back, as after any other failure', () => {
	const found = [];
	for (const when of ['made', 'made again']) {
		const stage = walkStage({ rules: MARKS });
		const { doc, at, box } = stage;
		stage.put(box('a', { 'data-scrolls': '' }), box('b', { 'data-scrolls': '' }));
		const page = pageText(doc);
		const refuse = () => {
			at('b').style.setProperty = () => {
				throw new Error('no mark on this one');
			};
		};
		if (when === 'made') {
			refuse();
			assert.throws(() => standing(stage.ctx), /no mark on this one/);
		} else {
			const layout = standing(stage.ctx);
			layout.rest();
			refuse();
			assert.throws(() => layout.up(), /no mark on this one/);
		}
		found.push([when, stage.marked(), pageText(doc) === page]);
	}
	assert.deepEqual(found, [['made', [], true], ['made again', [], true]]);
});

test('a media list that cannot be asked about while the frame goes up: the lists turned before it have their own words back', () => {
	const stage = walkStage();
	const { doc, win, ctx } = stage;
	const page = pageText(doc);
	const later = stage.sheet();
	later.cssRules.push({ type: 4, media: { mediaText: 'print' }, cssRules: [] }, { type: 4, media: { mediaText: 'screen' }, cssRules: [] });
	const plain = win.matchMedia;
	win.matchMedia = (list) => {
		if (list === 'screen') throw new Error('no answer');
		return plain(list);
	};
	assert.throws(() => standing(ctx), /no answer/);
	assert.deepEqual([pageText(doc) === page, later.cssRules.map((one) => one.media.mediaText)], [true, ['print', 'screen']]);
});

// ---------------------------------------------------------------- as the settle uses it

test('the settle\'s measurer, no layout staying up: a change it is told of has the next walk made from the last; a reader\'s own change, and what a layout brings in while it is made, have the page walked whole', () => {
	const stage = walkStage({ rules: MARKS });
	const { ledger, at } = stage;
	stage.put(...pairPage(stage));
	const page = pageText(stage.doc);
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const once = measurer(stage.ctx, { stand: false }, state);
	const sheets = (api) => api.sheets;
	const wholeAfter = (change) => {
		change();
		stage.clear();
		return once('a test', sheets).laid.whole;
	};
	assert.equal(wholeAfter(() => {}), true, 'the first');
	assert.equal(wholeAfter(() => ledger.attr(at('changed'), 'data-scrolls', '')), false);
	assert.deepEqual([stage.walked().sort(), stage.marked(), once.audit()], [['changed', 'holder', 'next', 'next-in', 'one', 'two'], ['changed'], true]);
	assert.equal(wholeAfter(() => once('one that changes the page', () => ledger.attr(at('far'), 'data-scrolls', ''))), true);
	assert.deepEqual(stage.marked(), ['changed', 'far']);
	assert.equal(wholeAfter(() => ledger.attr(at('one'), 'data-other', '')), false);
	assert.equal(wholeAfter(() => ledger.rollback(0)), false, 'a roll-back names every node it gives back');
	assert.deepEqual([stage.marked(), once.audit()], [[], true]);
	assert.equal(wholeAfter(() => {
		sticksOut(stage, at('far-in'), 40);
		ledger.attr(at('one'), 'data-other', '');
	}), true);
	assert.equal(at('far-in').getAttribute('style'), 'margin-right: 0px !important;');
	assert.equal(wholeAfter(() => ledger.attr(at('one'), 'data-other', null)), false, 'that change was the layout\'s own: nothing is left over from it');
	once.done();
	ledger.restore();
	assert.deepEqual([pageText(stage.doc) === page, state.failed], [true, null]);
	// (Asked to walk whole, as the settle does once an audit was false, it never makes a walk from another.)
	const careful = measurer(stage.ctx, { walk: 'whole' }, state);
	assert.equal(careful('first', sheets).laid.whole, true);
	ledger.attr(at('changed'), 'data-scrolls', '');
	assert.equal(careful('second', sheets).laid.whole, true);
	careful.done();
});

// ---------------------------------------------------------------- what a walk notes beside

/** The rules of a page with parts whose ink may leave the boxes that hold them (above.js > inkLeaves), and a drawing that clips. */
const LEAVES = [
	['.placed', { position: 'absolute' }],
	['.pulled', { marginLeft: '-12px' }],
	['.turned', { rotate: '4deg' }],
	['.in-line', { display: 'inline' }],
	['.clips', { overflowX: 'hidden', overflowY: 'hidden' }],
];

/** The boxes a layout tells its readers not to trust (api.loose), of those named, by id and sorted; and what the measure said. */
function looseOf(layout, stage, ids) {
	const m = layout.measure({ read: (api) => api.loose });
	return { m, ids: ids.filter((id) => m.answer !== null && m.answer.has(stage.at(id))).sort() };
}

test('the walk notes the boxes around a part whose ink may leave them, and a block set in a line, and the layout tells its readers; a part that is none, and a drawing that clips, leave every box its trust', () => {
	const stage = walkStage({ rules: LEAVES });
	const { doc, box, put } = stage;
	put(
		box('card', box('first', box('mark', { class: 'placed' }, box('mark-in'))), box('second')),
		box('list', box('item', box('bullet', { class: 'pulled' }))),
		box('turns', box('turned', { class: 'turned' })),
		box('line', { class: 'in-line' }, box('line-in')),
		box('open', drawing(doc, 'svg', { id: 'svg' }, drawing(doc, 'svg', { id: 'svg-in' }))),
		box('shut', drawing(doc, 'svg', { id: 'svg-shut', class: 'clips' })),
		box('plain', box('plain-in')),
	);
	const IDS = ['article', 'text', 'card', 'first', 'mark', 'mark-in', 'second', 'list', 'item', 'bullet', 'turns', 'turned', 'line', 'line-in', 'open', 'svg', 'shut', 'svg-shut', 'plain', 'plain-in', 'nav', 'foot'];
	const layout = standing(stage.ctx);
	// (the part itself keeps its trust: its own box says where it stands. A block set in a line loses its own.)
	assert.deepEqual(looseOf(layout, stage, IDS).ids, ['article', 'card', 'first', 'item', 'line', 'list', 'open', 'text', 'turns']);
	// (asked once of each: a drawing in a drawing is the outer one's business)
	assert.deepEqual(stage.walked().filter((id) => id.startsWith('svg')).sort(), ['svg', 'svg-shut']);
	layout.end();
});

test('a page with no such part tells its readers nothing: every block is trusted, as it was', () => {
	const stage = walkStage({ rules: LEAVES });
	stage.put(...pairPage(stage));
	const layout = standing(stage.ctx);
	assert.equal(layout.measure({ read: (api) => api.loose }).answer, null);
	layout.end();
});

test('a walk made from the one before carries its notes on: what the change touched is asked again, and what stands far from it keeps its note', () => {
	const stage = walkStage({ rules: LEAVES });
	const { doc, box, put, at } = stage;
	put(box('card', box('first', box('mark')), box('second')), box('far', box('far-in', box('far-mark', { class: 'placed' }))), box('figure', drawing(doc, 'svg', { id: 'svg', class: 'clips' })));
	const IDS = ['card', 'first', 'mark', 'second', 'far', 'far-in', 'far-mark', 'figure'];
	const layout = standing(stage.ctx);
	assert.deepEqual(looseOf(layout, stage, IDS).ids, ['far', 'far-in']);
	// a part comes to be placed by position
	layout.touch([at('mark')]);
	at('mark').setAttribute('class', 'placed');
	assert.deepEqual(again(stage, layout).sort(), ['first', 'mark']);
	let told = looseOf(layout, stage, IDS);
	assert.equal(told.m.laid.whole, false, 'no walk of the whole page was made for it');
	assert.deepEqual(told.ids, ['card', 'far', 'far-in', 'first']);
	// and is one no longer
	layout.touch([at('mark')]);
	at('mark').removeAttribute('class');
	again(stage, layout);
	assert.deepEqual(looseOf(layout, stage, IDS).ids, ['far', 'far-in'], 'its note is gone, the other stands');
	// a drawing that clipped lets its ink out: it is asked again, though no walk enters it
	layout.touch([at('svg')]);
	at('svg').removeAttribute('class');
	assert.deepEqual(again(stage, layout).sort(), ['figure', 'svg']);
	told = looseOf(layout, stage, IDS);
	assert.equal(told.m.laid.whole, false);
	assert.deepEqual(told.ids, ['far', 'far-in', 'figure']);
	// a part that is out is taken off the page: its note goes with it
	layout.touch([at('far-mark')]);
	const gone = at('far-mark');
	gone.parentElement.removeChild(gone);
	again(stage, layout);
	assert.deepEqual(looseOf(layout, stage, IDS).ids, ['figure']);
	layout.end();
});

test('where the columns stay up through a change, the notes are made again for what the change touched, and no walk is made for it', () => {
	const stage = walkStage({ rules: LEAVES });
	const { at } = stage;
	stage.put(...pairPage(stage));
	const IDS = ['before', 'holder', 'changed', 'one', 'two', 'next', 'far'];
	const layout = standing(stage.ctx);
	read(layout);
	assert.deepEqual(looseOf(layout, stage, IDS).ids, []);
	stage.clear();
	layout.touch([at('one')]);
	assert.equal(layout.stand([at('one')]), true);
	at('one').setAttribute('class', 'placed');
	const told = looseOf(layout, stage, IDS);
	assert.deepEqual([told.m.laid.stood, stage.walked()], [true, []], 'the columns stood');
	assert.deepEqual(told.ids, ['changed', 'holder']);
	// (and gone again, under the same columns)
	layout.touch([at('one')]);
	assert.equal(layout.stand([at('one')]), true);
	at('one').removeAttribute('class');
	assert.deepEqual(looseOf(layout, stage, IDS).ids, []);
	layout.end();
});

test('the audit asks nothing for the notes: it walks the whole page for what the walk changes, and no drawing is asked', () => {
	const stage = walkStage({ rules: LEAVES });
	const { doc, box, put, at } = stage;
	put(...pairPage(stage), box('figure', drawing(doc, 'svg', { id: 'svg' })));
	const layout = standing(stage.ctx);
	layout.touch([at('changed')]);
	again(stage, layout);
	read(layout);
	stage.clear();
	assert.equal(layout.audit(), true);
	const audited = stage.audited();
	assert.ok(audited.includes('far-in') && audited.includes('figure'), 'a walk of the whole page');
	assert.equal(audited.includes('svg'), false);
	layout.end();
});

// ---------------------------------------------------------------- columns that stay up through a change

test('the columns stay up through a change the ledger names of boxes the walk does not hold: the next reader looks at those boxes only, under the walk\'s marks, and asks anew how many sheets there are', () => {
	const stage = walkStage({ rules: MARKS });
	const { at, box, win } = stage;
	stage.put(...pairPage(stage), box('held', { 'data-scrolls': '' }));
	const layout = standing(stage.ctx);
	read(layout);
	assert.deepEqual([layout.stood(), stage.marked()], [0, ['held']]);
	stage.clear();
	layout.touch([at('changed')]);
	assert.equal(layout.stand([at('changed')]), true);
	at('changed').setAttribute('data-other', '');
	assert.deepEqual([layout.resting(), layout.stood(), stage.up()], [false, 1, 'print rule, unseen, columns']);
	stage.cost.width = 1000;
	const before = win.clock;
	const m = layout.measure({ read: (api) => api.sheets });
	stage.cost.width = 0;
	assert.deepEqual([m.laid.stood, 'whole' in m.laid, m.answer, m.sheets], [true, false, 3, 3]);
	assert.equal(win.clock - before, 1000, 'the width of the columns was read once more');
	assert.deepEqual([stage.walked(), stage.audited().sort()], [[], ['changed', 'holder', 'next', 'next-in', 'one', 'two']], 'looked at under the columns, and no walk made');
	assert.equal('laid' in layout.measure({ read: (api) => api.sheets }), false, 'the second reader reads what stands');
	// (a second change: only what the ledger has named since the last look is looked at)
	stage.clear();
	layout.touch([at('far-in')]);
	assert.equal(layout.stand([at('far-in')]), true);
	at('far-in').setAttribute('data-other', '');
	assert.equal(read(layout).laid.stood, true);
	assert.deepEqual([stage.audited().sort(), layout.stood()], [['far', 'far-in'], 2]);
	// (the walk that follows a rest looks at everything changed since the last walk, with its marks off)
	stage.clear();
	layout.touch([at('before')]);
	layout.rest();
	assert.equal(layout.stood(), 0);
	assert.deepEqual([read(layout).laid.whole, stage.walked().sort(), layout.stood()], [false, ['before', 'before-in', 'changed', 'far', 'far-in', 'holder', 'next', 'next-in', 'one', 'text', 'two'], 0]);
	layout.end();
});

test('the columns do not stay where the layout cannot vouch for the change: a box the walk holds, a change the ledger cannot name, more nodes than STAND_MOST, a page wider than its sheet, or a layout told never to', () => {
	const stage = walkStage({ rules: MARKS });
	const { at, box } = stage;
	stage.put(...pairPage(stage), box('held', { 'data-scrolls': '' }), ...Array.from({ length: 70 }, (_, k) => box(`n${k}`)));
	const layout = standing(stage.ctx);
	const asked = (nodes) => {
		layout.touch(nodes);
		return layout.stand(nodes);
	};
	assert.equal(asked([at('one'), at('held')]), false, 'a box that carries the walk\'s marks');
	assert.equal(asked(Array.from({ length: 65 }, (_, k) => at(`n${k}`))), false, 'too many');
	assert.equal(asked(Array.from({ length: 64 }, (_, k) => at(`n${k}`))), true);
	assert.equal(asked(null), false, 'not named');
	assert.equal(asked([at('one')]), false, 'and nothing after it, until the page has been walked whole again');
	layout.rest();
	read(layout);
	assert.equal(asked([at('one')]), true);
	assert.equal(asked([at('nav')]), true, 'any box inside the walk');
	assert.equal(asked([at('portal')]), false, 'a box outside the walk');
	layout.end();
	const never = standing(stage.ctx, { stand: false });
	never.touch([at('one')]);
	assert.deepEqual([never.stand([at('one')]), never.stood()], [false, 0]);
	never.end();
	// (a page that is wider than its sheet is shrunk on paper: every layout of it asks the probe)
	const wide = walkStage({ rules: MARKS });
	wide.put(...pairPage(wide));
	Object.defineProperty(wide, 'wide', { configurable: true, get: () => 663 + 300 });
	wide.at('far-in').getBoundingClientRect = () => ({ left: 0, right: 963, top: 0, bottom: 10, width: 963, height: 10 });
	const shrunk = standing(wide.ctx);
	assert.ok(read(shrunk).shrink > 1);
	shrunk.touch([wide.at('one')]);
	assert.equal(shrunk.stand([wide.at('one')]), false);
	shrunk.end();
});

test('a change made under columns that stayed up, after which a walk would change a box: the columns go and are made afresh before anything is read, the walk made from the last', () => {
	for (const [mark, id] of [['data-scrolls', 'changed'], ['data-before', 'one'], ['data-after', 'next'], ['data-whole', 'two'], ['data-late', 'changed']]) {
		const stage = walkStage({ rules: MARKS });
		const { at } = stage;
		stage.put(...pairPage(stage));
		const layout = standing(stage.ctx);
		read(layout);
		layout.touch([at(id)]);
		assert.equal(layout.stand([at(id)]), true, mark);
		at(id).setAttribute(mark, '');
		const m = layout.measure({ read: (api) => api.sheets });
		assert.deepEqual([m.laid.fell, m.laid.whole, 'stood' in m.laid, layout.stood(), stage.marked()], [true, false, false, 0, [id]], mark);
		const marks = stage.body();
		layout.rest();
		at(id).removeAttribute(mark);
		at(id).setAttribute(mark, '');
		assert.equal(marks, asWhole(stage), mark);
		layout.end();
	}
});

test('a box that did not hear the mark of a floor cut off is left alone for as long as the layout lives, also in columns made afresh: the next settle\'s layout knows nothing of it and asks it', () => {
	// paginate.js > THE FLOOR THE BROWSER KEEPS (which box is asked, and when again: stand-floors.test.mjs). A card with
	// 4 px of lower padding whose last block ends at 500 with 8 px of space under it: whole, it ends at 512. The browser
	// has it end at 509 whatever is done, with most of the sheet free under it.
	const stage = walkStage({ rules: [[own('data-card'), { paddingBottom: '4px' }], [own('data-last'), { marginBottom: '8px' }]] });
	const { box, at } = stage;
	stage.put(box('far'), box('card', { 'data-card': '' }, box('words'), box('last', { 'data-last': '' })), box('far-2'));
	const [card, last] = [at('card'), at('last')];
	// (the fake page lays nothing out, and has no last child to ask: of these two boxes the test says both)
	Object.defineProperty(card, 'lastElementChild', { get: () => last });
	card.getClientRects = () => [{ left: 0, right: 600, top: 440, bottom: 509, width: 600, height: 69 }];
	last.getClientRects = () => [{ left: 0, right: 600, top: 480, bottom: 500, width: 600, height: 20 }];
	let marked = 0;
	const { setProperty } = card.style;
	card.style.setProperty = function noted(...given) {
		marked += 1;
		return setProperty.apply(this, given);
	};
	let changes = 0;
	/** One change that the columns stay up through, and the look that follows it: how many boxes it marked, by its own word and by what was written on the card. */
	const look = (layout, id) => {
		layout.touch([at(id)]);
		assert.equal(layout.stand([at(id)]), true);
		at(id).setAttribute('data-other', String(changes += 1));
		marked = 0;
		const { laid } = read(layout);
		assert.equal(laid.stood, true);
		return [laid.floored || 0, marked];
	};
	const layout = standing(stage.ctx);
	read(layout);
	assert.deepEqual(look(layout, 'far'), [1, 1], 'marked for layout once');
	assert.deepEqual(look(layout, 'far-2'), [0, 0], 'it did not hear, and stands as it stood');
	layout.rest();
	assert.equal('stood' in read(layout).laid, false, 'columns made afresh, for a change they could not take');
	assert.deepEqual(look(layout, 'far'), [0, 0], 'the same settle knows it still');
	layout.end();
	const next = standing(stage.ctx);
	read(next);
	assert.deepEqual([look(next, 'far'), look(next, 'far-2')], [[1, 1], [0, 0]], 'a settle of its own starts with none');
	next.end();
	assert.equal(card.getAttribute('style'), null, 'and the card is left as it was');
});

test('the settle\'s measurer: the columns stay up through the changes they can take, a style written on a box the walk holds is the box\'s own afterwards, and afresh() has the next measure lay the page out anew', () => {
	const stage = walkStage({ rules: MARKS });
	const { ledger, at, box } = stage;
	stage.put(...pairPage(stage), box('held', { 'data-scrolls': '' }));
	const page = pageText(stage.doc);
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const once = measurer(stage.ctx, {}, state);
	const sheets = (api) => api.sheets;
	const after = (change) => {
		change();
		const { laid } = once('a test', sheets);
		return laid ? (laid.stood ? 'stood' : laid.fell ? 'fell' : laid.whole ? 'whole' : 'from the last') : 'read';
	};
	assert.deepEqual([after(() => {}), once.stood(), state.layouts], ['whole', 0, 1]);
	assert.deepEqual([after(() => ledger.attr(at('one'), 'data-other', '')), once.stood(), state.layouts, state.stood], ['stood', 1, 1, 1]);
	assert.deepEqual([after(() => ledger.style(at('two'), 'margin-top', '4px')), once.stood(), state.layouts, state.stood], ['stood', 2, 1, 2]);
	assert.deepEqual([after(() => {}), once.stood()], ['read', 2]);
	// (a mark that makes a box scroll: the layout cannot take it standing, and makes itself afresh)
	assert.deepEqual([after(() => ledger.attr(at('changed'), 'data-scrolls', '')), once.stood(), state.layouts, state.stood], ['fell', 0, 2, 3]);
	assert.deepEqual(stage.marked(), ['changed', 'held']);
	// (a style on a box the walk holds: the columns go first, and the ledger remembers the box's own attribute)
	assert.deepEqual([after(() => ledger.style(at('held'), 'margin-top', '4px')), state.layouts, state.stood], ['from the last', 3, 3]);
	assert.deepEqual([after(() => ledger.attr(at('next'), 'data-other', '')), once.stood()], ['stood', 1]);
	once.afresh();
	assert.deepEqual([once.stood(), after(() => {}), state.layouts, once.audit()], [0, 'from the last', 4, true]);
	// (a roll-back names every node it gives back: among them boxes the walk holds, so the columns go)
	assert.deepEqual([after(() => ledger.rollback(0)), stage.marked(), once.audit()], ['from the last', ['held'], true]);
	once.done();
	ledger.restore();
	assert.deepEqual([pageText(stage.doc) === page, state.failed, at('held').getAttribute('style'), at('two').getAttribute('style')], [true, null, null, null]);
});

test('the settle\'s measurer: a style that a reader writes on a box the walk holds is still the box\'s own when the columns have gone', {
	todo: 'settle.js:248-251 lets a reader\'s change be made under the columns (:201 promises it never is), and unclipWalk() (paginate.js:466-478) then puts back the style attribute the box had before them: the change is lost from the page while the ledger still has it. No reader of the settle writes today; keep() has amend() for just this',
}, () => {
	const stage = walkStage({ rules: MARKS });
	const { ledger, at, box } = stage;
	stage.put(box('held', { 'data-scrolls': '' }), box('free'));
	const once = measurer(stage.ctx, {}, { measures: 0, layouts: 0, failed: null, rounds: 0 });
	once('one that writes', () => {
		for (const id of ['held', 'free']) ledger.style(at(id), 'margin-top', '4px');
	});
	const found = ['held', 'free'].map((id) => at(id).getAttribute('style'));
	once.done();
	assert.deepEqual(found, ['margin-top: 4px;', 'margin-top: 4px;']);
});

/**
 * A page a settle has something to write on: a contents list of two entries, whose headings open the first and
 * the third sheet, and a box `far` from all that. `numbered()`: has the settle written the second entry's number?
 */
function settleStage() {
	const stage = walkStage();
	const { doc, box, put, at } = stage;
	// (What a settle asks of a page besides: ranges, and walks over elements and texts. Nothing is drawn here.)
	doc.createRange = () => ({ setStart() {}, setEnd() {}, selectNodeContents() {}, getClientRects: () => [] });
	const walks = doc.createTreeWalker;
	doc.createTreeWalker = (root, show, filter) => (show === 5 ? { nextNode: () => null } : walks(root, show, filter));
	const heading = (id, sheet) => {
		const left = (sheet - 1) * STEP;
		return Object.assign(h(doc, 'h2', { id }, id), { getClientRects: () => [{ left, right: left + 100, top: 0, bottom: 20, width: 100, height: 20 }] });
	};
	const entry = (id) => h(doc, 'a', { id: `to-${id}`, href: `#${id}` }, h(doc, 'span', { id: `slot-${id}`, class: 'pe-toc-page', 'data-pe-page': id }));
	put(h(doc, 'nav', { id: 'contents', class: 'pe-toc', [MADE]: '' }, entry('one'), entry('two')), heading('one', 1), heading('two', 3), box('a'), box('b'), box('other', box('far')));
	return Object.assign(stage, { numbered: () => at('slot-two').textContent === '3' });
}

/**
 * Settles that page with its last layout kept, and says whether each walk was whole ('stood': no walk, the
 * columns stayed up through the change), what was reported, and which boxes the kept layout has marked.
 */
function settled(stage) {
	const page = pageText(stage.doc);
	const ctx = stage.contextFor({ paper: 'letter', holes: 'off' });
	const result = settle(ctx, { show: true });
	const { steps, issues } = stage.log.read();
	const found = { whole: steps.filter(({ data }) => data && data.laid).map(({ data }) => (data.laid.stood ? 'stood' : data.laid.whole)), issues: issues.map(({ code }) => code), marked: stage.marked() };
	assert.deepEqual([result.converged, result.sheets, stage.numbered()], [true, 3, true]);
	assert.equal('unsound' in result, false);
	unshow(ctx);
	ctx.ledger.restore();
	assert.equal(pageText(stage.doc), page);
	return found;
}

test('a settle whose own marks change a box far from them, by a rule of the page\'s, is made once more with every walk whole, and says so; any other is made once', () => {
	// (The numbers are written under the columns, which stay up; the settle's last layout is one made afresh.)
	const plain = settleStage();
	assert.deepEqual(settled(plain), { whole: [true, 'stood', false], issues: [], marked: [] });
	const far = settleStage();
	far.rule((element) => element.id === 'far' && far.numbered(), SCROLLS);
	assert.deepEqual(settled(far), { whole: [true, 'stood', false, true, true], issues: ['walk-not-whole'], marked: ['far'] });
});

test('a settle whose own marks make a box far from them stand still again leaves that box as a layout of its own has it', {
	todo: 'the gap of audit() above, seen from the settle: the box stays clipped in the count and in the preview, and nothing is reported',
}, () => {
	const stage = settleStage();
	stage.rule((element) => element.id === 'far' && !stage.numbered(), SCROLLS);
	assert.deepEqual(settled(stage).marked, []);
});
