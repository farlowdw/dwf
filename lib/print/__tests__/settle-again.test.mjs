/**
 * settle-again.test.mjs: a page that was settled before and is settled again (../measure/settle.js, SETTLED AGAIN in
 * its header): the changes of the first settle are made again from the ledger's logbook and checked on one layout;
 * whatever is not as it was has the page settled afresh. What is held here: when a page is made again and when not,
 * how many settles are kept and which goes first, what is never kept, that every check that fails gives the page
 * back and ends where a first settle ends, and the settle made once more with every walk whole.
 * The settle's steps are the real ones, on pages with a small layout of their own (t2-paper.mjs). What a page's
 * holes, pictures and spaces have to do with it is in settle-again-holes.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/settle-again.test.mjs`.
 *
 * TODO
 *   A test marked `todo` holds a promise of the code's comments that the code does not keep; its reason names the
 *   place. It runs and fails without failing the suite. Whoever mends the code takes the mark off.
 *
 * HOW TO CHANGE IT
 *   A new thing the key or the check looks at gets two cases: the page made again while it is as it was, and settled
 *   afresh when it is not. A case for one check alone uses once(), which lets the next layout answer one thing
 *   otherwise on a page that did not change; a case for a page that did change compares it with a twin that was that
 *   way from the start (changed()).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKS } from '../measure/breaks.js';
import { handOf, piecesOf, toggled } from '../measure/landscape.js';
import { rangeOf } from '../measure/paginate.js';
import { measurer, settle } from '../measure/settle.js';
import { HOOKS } from '../selectors.js';
import { assertSame, h } from './fakeDom.mjs';
import { blocksByLot, comparable, factsOf, issuesOf, lots, paperView, SHEET, stepsOf } from './t2-paper.mjs';

/**
 * A page of seven sheets on which a settle writes: the sheet of each of three headings into the contents list, the
 * cut in the quotation's rule where its picture went over to sheet 6, and the mark of the third heading, which opens
 * sheet 5. The last sheet holds 86.67 px, sheet 6 has 16 left: the picture would have to give 60 of its 160 px (70.67 less
 * the 14.67 of the closing lines, and 4), more than it may. With a line less in the last text it gives 40, and saves the sheet.
 */
const PAGE = [
	{ p: 6 }, { h2: 'one' }, { p: 9 }, { pic: 150 }, { p: 12 }, { h2: 'two' }, { p: 8 }, { box: 8 }, { p: 10 },
	{ h2: 'three' }, { p: 14 }, { quote: [{ p: 5 }, { pic: 160 }] }, { p: 10 }, { end: true },
];
const AT = { picture: 3, box: 7, three: 9, long: 10, quote: 11, last: 12 };

/** One settle of a stay in a view, over the view's own layout unless `deps` brings another. */
const count = (view, ctx, deps = {}) => settle(ctx, { standing: view.standing, ...deps });

/** The sheet numbers in the contents list as it stands. */
const numbers = (view) => view.doc.querySelectorAll('.pe-toc-page').map((slot) => slot.textContent);

/** A view of PAGE (or another page) settled once: { view, ctx, first, page (its text then), size (of the ledger) }. */
function settledOnce(blocks = PAGE, options = {}, deps = {}) {
	const view = paperView(blocks);
	const ctx = view.enter(options);
	const first = count(view, ctx, deps);
	assert.equal(first.converged && first.exact, true, 'the first settle ended firm');
	return { view, ctx, first, page: comparable(view.doc), size: ctx.ledger.size };
}

/**
 * The view's layout, the next one made answering otherwise than the page is: `result(m, read)` changes a measure's
 * result, `api(given)` what its reader gets, `strange()` changes the page's own answers for the length of a measure
 * and returns the way back. The layouts after it answer as ever.
 */
function once(view, { result = (m) => m, api = (given) => given, strange = () => () => {} }) {
	let due = true;
	return (ctx, options) => {
		const layout = view.standing(ctx, options);
		if (!due) return layout;
		due = false;
		return {
			...layout,
			measure({ read } = {}) {
				const back = strange();
				try {
					return result(layout.measure({ read: read ? (given) => read(api(given)) : undefined }), Boolean(read));
				} finally {
					back();
				}
			},
		};
	};
}

/**
 * Holds a second settle to what a page not made again owes: said so once, the page and the result of a settle afresh.
 * `tried: false`: the key itself told the two pages apart, so nothing was tried and nothing is said.
 */
function assertAfresh(view, ctx, result, { like, page, size, tried = true }) {
	assert.deepEqual(stepsOf(view, 'again'), tried ? [{ made: false, why: 'not as it was settled before: settled afresh' }] : []);
	assert.equal('again' in result, false);
	assert.deepEqual(factsOf(result), factsOf(like));
	assert.equal(comparable(view.doc), page, 'the page is the one a settle afresh leaves');
	assert.equal(ctx.ledger.size, size, 'and nothing of the try is left in the ledger');
}

// ---------------------------------------------------------------- made again

test('a page settled a second time is made again from the first settle\'s changes: the same page and the same result, from two measures of one layout', () => {
	const { view, ctx, first, page, size } = settledOnce();
	assert.deepEqual([first.sheets, first.numbered, first.tops, view.block(AT.quote).hasAttribute(MARKS.cut)], [7, 3, 1, true], 'the page has something to make again');
	assert.equal('again' in first, false);
	const asked = view.standing.log.length;
	const said = view.log.read().steps.length;

	const second = count(view, ctx);

	assert.equal(second.again, true);
	assert.deepEqual(factsOf(second), factsOf(first));
	assert.equal(comparable(view.doc), page);
	assert.equal(ctx.ledger.size, size);
	assert.deepEqual([second.measures, second.layouts], [2, 1]);
	assert.deepEqual(view.standing.log.slice(asked), ['up 2', 'read 2', 'plain 2', 'end 2'], 'one layout: read by a round of the numbering, then described, then taken away');
	assert.deepEqual(view.log.read().steps.slice(said).map((step) => step.name), ['measure#1', 'measure#2', 'again'], 'nothing is found out a second time: no holes looked for, no round run');
	assert.deepEqual(stepsOf(view, 'again'), [{ made: true, sheets: 7, changes: size - 1, measures: 2 }], 'every change but enter\'s own, the contents list');
	assert.deepEqual(stepsOf(view, 'again-kept'), []);
	assert.deepEqual(issuesOf(view), []);
	assert.equal(view.log.read().notes.settle, undefined, 'not settled on top of the first');
	assert.deepEqual(view.asked, [], 'and the page was asked for no box while no layout stood');
});

test('in a later stay in the edition the page is made again as well: the sheet numbers go into the contents list that stay made, and leaving gives the page back', () => {
	const view = paperView(PAGE);
	const rest = comparable(view.doc);
	const stay = view.enter();
	const list = view.doc.querySelector('.pe-toc');
	const first = count(view, stay);
	const page = comparable(view.doc);
	stay.ledger.restore();
	assert.equal(comparable(view.doc), rest);

	const later = view.enter();
	assert.ok(view.doc.querySelector('.pe-toc') !== list, 'the later stay made a contents list of its own');
	const second = count(view, later);
	assert.equal(second.again, true);
	assert.deepEqual(numbers(view), ['1', '3', '5']);
	assert.deepEqual(factsOf(second), factsOf(first));
	assert.equal(comparable(view.doc), page);
	assert.ok(second.blocks.every(({ el }) => el.isConnected), 'the result names the blocks that stand now, not the first stay\'s');
	assertSame(second.blocks[1].el, view.doc.querySelector('.pe-toc'));
	assert.deepEqual(list.querySelectorAll('.pe-toc-page').map((slot) => slot.textContent), ['', '', ''], 'the first stay\'s list was given back without its numbers and stays so');
	later.ledger.restore();
	assert.equal(comparable(view.doc), rest);
	assert.deepEqual(issuesOf(view), []);
});

test('a page is made again as often as it is asked for, in one stay and in the next, and nothing adds up', () => {
	const { view, ctx, first, page, size } = settledOnce();
	for (let time = 0; time < 4; time += 1) {
		const result = count(view, ctx);
		assert.equal(result.again, true);
		assert.deepEqual(factsOf(result), factsOf(first));
		assert.equal(comparable(view.doc), page);
		assert.equal(ctx.ledger.size, size);
	}
	ctx.ledger.restore();
	for (let time = 0; time < 3; time += 1) {
		const later = view.enter();
		assert.equal(count(view, later).again, true);
		assert.equal(count(view, later).again, true);
		assert.equal(comparable(view.doc), page);
		assert.equal(later.ledger.size, size);
		later.ledger.restore();
	}
	assert.equal(stepsOf(view, 'again').filter((step) => step.made).length, 10);
	assert.deepEqual(issuesOf(view), []);
});

test('a page on which a settle has nothing to write is made again too: no change to make, the same check', () => {
	const { view, ctx, first, size } = settledOnce([{ p: 3 }, { p: 5 }], { holes: 'off' });
	assert.equal(size, 0, 'nothing was written');
	const second = count(view, ctx);
	assert.equal(second.again, true);
	assert.deepEqual(stepsOf(view, 'again'), [{ made: true, sheets: 1, changes: 0, measures: 2 }]);
	assert.deepEqual(factsOf(second), factsOf(first));
});

test('with show the one layout is kept for the preview, with nothing left to write under it; the next settle takes it away before it takes anything back', () => {
	const view = paperView(PAGE);
	const ctx = view.enter();
	const first = count(view, ctx, { show: true });
	assert.ok(first.shown);
	const given = [];
	const standing = (one, options) => {
		const layout = view.standing(one, options);
		return {
			...layout,
			keep(boxes, write) {
				given.push(boxes);
				return layout.keep(boxes, write);
			},
		};
	};
	const { size } = ctx.ledger;
	const page = comparable(view.doc);
	let asked = view.standing.log.length;
	const second = count(view, ctx, { standing, show: true });
	assert.equal(second.again, true);
	assert.deepEqual(second.shown.W, SHEET.W, 'what keep() gave is in the result');
	assert.deepEqual(view.standing.log.slice(asked), ['away 1', 'up 2', 'read 2', 'plain 2', 'keep 2'], 'the first settle\'s layout goes, the second\'s stays up: kept, not ended');
	assert.deepEqual(given, [[]], 'the pictures of cut rules are on the page already: no box is changed under the layout');
	assert.deepEqual([ctx.ledger.size, comparable(view.doc) === page], [size, true]);

	asked = view.standing.log.length;
	const third = count(view, ctx);
	assert.equal(third.again, true);
	assert.equal('shown' in third, false, 'a settle that is not asked to show hands no layout on, whatever the kept one did');
	assert.deepEqual(view.standing.log.slice(asked), ['away 2', 'up 3', 'read 3', 'plain 3', 'end 3']);
	assert.deepEqual([ctx.ledger.size, comparable(view.doc) === page], [size, true]);
});

test('where the layout cannot be kept for the preview the page is made again all the same: the layout is ended and the result holds none', () => {
	const cases = [
		['a layout that has no keep()', (layout) => ({ ...layout, keep: undefined }), []],
		['a keep() that fails', (layout) => ({ ...layout, keep() { throw new Error('it would not stay'); } }), [['failed:measure', 'warn', { why: 'keep', message: 'it would not stay' }, 1]]],
	];
	for (const [name, make, said] of cases) {
		const { view, ctx, first, page } = settledOnce();
		const asked = view.standing.log.length;
		const second = count(view, ctx, { show: true, standing: (one, options) => make(view.standing(one, options)) });
		assert.equal(second.again, true, name);
		assert.equal('shown' in second, false, name);
		assert.deepEqual(factsOf(second), factsOf(first), name);
		assert.equal(comparable(view.doc), page, name);
		assert.deepEqual(view.standing.log.slice(asked), ['up 2', 'read 2', 'plain 2', 'end 2'], name);
		assert.equal(ctx.cache.has('measure:shown'), false, name);
		assert.deepEqual(issuesOf(view), said, name);
	}
});

test('with a whole measure given in place of a layout (deps.measure) the page is made again from two of them', () => {
	const view = paperView(PAGE);
	const ctx = view.enter();
	const measure = (one, asked) => {
		const layout = view.standing(one);
		try {
			return layout.measure(asked);
		} finally {
			layout.end();
		}
	};
	const first = settle(ctx, { measure });
	const page = comparable(view.doc);
	const asked = view.standing.log.length;
	const second = settle(ctx, { measure });
	assert.equal(second.again, true);
	assert.deepEqual([second.measures, second.layouts], [2, 0]);
	assert.deepEqual(view.standing.log.slice(asked).map((line) => line.replace(/ \d+$/, '')), ['up', 'read', 'end', 'up', 'plain', 'end']);
	assert.deepEqual(factsOf(second), factsOf(first));
	assert.equal(comparable(view.doc), page);
});

test('what a layout changes of the page by itself while the page is checked (what sticks out is brought in) is no reason to settle afresh, and goes back with the rest', () => {
	const view = paperView(PAGE);
	const rest = comparable(view.doc);
	const ctx = view.enter();
	const picture = view.block(AT.picture);
	// (As bringin.js: through the ledger, each time the columns are made; a style is written down every time it is set.)
	const standing = (one, options) => {
		const layout = view.standing(one, options);
		const bringIn = () => one.ledger.style(picture, 'max-width', 'calc(100% - 20px)', 'important');
		bringIn();
		return {
			...layout,
			up() {
				layout.up();
				bringIn();
			},
		};
	};
	const first = count(view, ctx, { standing });
	const page = comparable(view.doc);
	for (let time = 0; time < 3; time += 1) {
		const result = count(view, ctx, { standing });
		assert.equal(result.again, true);
		assert.deepEqual(factsOf(result), factsOf(first));
		assert.equal(comparable(view.doc), page);
	}
	assert.equal(view.log.read().notes.settle, undefined, 'each settle found the page as the one before left it');
	ctx.ledger.restore();
	assert.equal(comparable(view.doc), rest);
});

test('the ledger\'s logbook is off again after every settle: made afresh, made again, made again in vain, or ended by a throw', () => {
	const { view, ctx } = settledOnce();
	const isOff = (name) => {
		const mark = ctx.ledger.mark();
		ctx.ledger.attr(view.doc.body, 'data-after', name);
		assert.equal(ctx.ledger.unnoted(mark), 'attr data-after', name);
		ctx.ledger.rollback(mark);
	};
	isOff('afresh');
	assert.equal(count(view, ctx).again, true);
	isOff('made again');
	const longer = view.block(AT.last);
	longer.setAttribute('data-lines', '20');
	assert.equal(count(view, ctx).again, undefined);
	isOff('in vain');
	const slot = view.doc.querySelector('.pe-toc-page');
	longer.setAttribute('data-lines', '3');
	Object.defineProperty(slot, 'textContent', { get() { throw new Error('a broken slot'); } });
	assert.equal(count(view, ctx).exact, false);
	isOff('a throw');
});

// ---------------------------------------------------------------- not the page it was

test('another choice is another page: settled afresh, and each of the two is made again when the reader goes back to it', () => {
	const view = paperView(PAGE);
	const pages = {};
	const settled = (options) => {
		const ctx = view.enter(options);
		const result = count(view, ctx);
		const page = comparable(view.doc);
		ctx.ledger.restore();
		return { result, page };
	};
	for (const holes of ['fit', 'off']) {
		pages[holes] = settled({ holes });
		assert.equal('again' in pages[holes].result, false, holes);
	}
	assert.deepEqual(stepsOf(view, 'again'), [], 'nothing was tried: the choices are part of what a page is known by');
	for (const holes of ['fit', 'off', 'fit']) {
		const back = settled({ holes });
		assert.equal(back.result.again, true, holes);
		assert.deepEqual(factsOf(back.result), factsOf(pages[holes].result), holes);
		assert.equal(back.page, pages[holes].page, holes);
	}
});

test('a page that enter changed otherwise (one change more under the settle) is settled afresh, without a try', () => {
	const { view, ctx, first } = settledOnce();
	ctx.ledger.restore();
	const more = view.enter({}, { more: (one) => one.ledger.attr(view.doc.body, 'data-more', '') });
	const second = count(view, more);
	assert.equal('again' in second, false);
	assert.deepEqual(stepsOf(view, 'again'), []);
	assert.deepEqual(factsOf(second), factsOf(first));
	assert.equal(count(view, more).again, true, 'and is kept as a page of its own');
	more.ledger.restore();
	assert.equal(count(view, view.enter()).again, true, 'beside the first');
});

test('a page that enter changed by as many changes, but by others, is told apart when it is checked, and ends as one entered that way first', () => {
	const enter = (view, lines) => view.enter({}, { more: (ctx) => ctx.ledger.attr(view.block(0), 'data-lines', String(lines)) });
	const view = paperView(PAGE);
	const stay = enter(view, 8);
	const first = count(view, stay);
	const page = comparable(view.doc);
	stay.ledger.restore();

	const other = enter(view, 20);
	const second = count(view, other);
	const twin = paperView(PAGE);
	const alone = enter(twin, 20);
	const only = count(twin, alone);
	assertAfresh(view, other, second, { like: only, page: comparable(twin.doc), size: alone.ledger.size });
	other.ledger.restore();

	const back = enter(view, 8);
	assert.deepEqual(factsOf(count(view, back)), factsOf(first));
	assert.equal(comparable(view.doc), page);
});

test('a page something else changed since the count is settled on top of the change, which stays; asked again it is made again from there', () => {
	const { view, ctx, size } = settledOnce();
	const p = view.block(0);
	ctx.ledger.attr(p, 'data-other', '');
	const top = count(view, ctx);
	assert.equal('again' in top, false);
	assert.deepEqual(stepsOf(view, 'again'), []);
	assert.match(view.log.read().notes.settle, /settled on top/);
	assert.equal(p.getAttribute('data-other'), '');
	const page = comparable(view.doc);
	const second = count(view, ctx);
	assert.equal(second.again, true);
	assert.deepEqual(factsOf(second), factsOf(top));
	assert.equal(comparable(view.doc), page);
	assert.equal(p.getAttribute('data-other'), '', 'the change under it is not taken back');
	assert.ok(ctx.ledger.size > size);
	// (the same after a settle that was made again itself: it, too, says where it ended)
	ctx.ledger.attr(p, 'data-more', '');
	const higher = count(view, ctx);
	assert.equal('again' in higher, false);
	assert.deepEqual([p.getAttribute('data-other'), p.getAttribute('data-more')], ['', '']);
	assert.equal(count(view, ctx).again, true);
	assert.deepEqual(factsOf(higher), factsOf(top));
});

test('what is kept is the page view\'s own: a page opened anew has nothing to be made again from', () => {
	const { view, ctx, first } = settledOnce();
	ctx.ledger.restore();
	const stay = view.enter();
	const second = count(view, Object.create(stay, { cache: { value: new Map() } }));
	assert.equal('again' in second, false);
	assert.deepEqual(stepsOf(view, 'again'), []);
	assert.deepEqual(factsOf(second), factsOf(first));
	stay.ledger.restore();
	assert.equal(count(view, view.enter()).again, true, 'and the first view keeps its own');
});

test('a page with an element more, or one fewer, is settled afresh, without a try', () => {
	for (const [name, change] of [
		['one more', (view) => view.block(0).appendChild(h(view.doc, 'em', {}, 'more'))],
		['one fewer', (view) => view.text.removeChild(view.block(AT.box))],
	]) {
		const { view, ctx } = settledOnce();
		change(view);
		const second = count(view, ctx);
		assert.equal('again' in second, false, name);
		assert.deepEqual(stepsOf(view, 'again'), [], name);
		assert.equal(count(view, ctx).again, true, name);
	}
});

test('what a loaded code editor does inside itself leaves the page as it was known: its lines coloured anew, its scroll bars faded, other lines shown; an element or a word more beside it does not', () => {
	// settle.js > sizeOf: "An editor draws the lines it shows by itself, and draws them again after the options step has opened"
	const withEditor = () => {
		const view = paperView(PAGE);
		const { doc } = view;
		const line = h(doc, 'div', { class: 'view-line' }, h(doc, 'span', { class: 'mtk1' }, 'return n'));
		const bar = h(doc, 'div', { class: 'visible scrollbar vertical' }, h(doc, 'div', { class: 'slider' }));
		const editor = h(doc, 'section', { 'data-ce-mode': 'edit' }, h(doc, 'div', { class: 'monaco-editor' }, line, bar));
		view.block(0).appendChild(editor);
		const ctx = view.enter();
		count(view, ctx);
		assert.equal(count(view, ctx).again, true, 'made again as it stands');
		return { view, ctx, doc, line, bar, editor };
	};
	{
		const { view, ctx, doc, line, bar } = withEditor();
		// (the same characters in two spans of other colours, and the bar's classes turned)
		line.removeChild(line.firstChild);
		line.appendChild(h(doc, 'span', { class: 'mtk6' }, 'return'));
		line.appendChild(h(doc, 'span', { class: 'mtk1' }, ' n'));
		bar.setAttribute('class', 'invisible scrollbar vertical fade');
		assert.equal(count(view, ctx).again, true, 'an element more inside the editor: the page as it was known');
	}
	{
		const { view, ctx, doc, editor } = withEditor();
		editor.parentNode.appendChild(h(doc, 'em', {}));
		assert.equal('again' in count(view, ctx), false, 'an element more beside the editor: another page');
	}
	{
		// (the lines an editor shows are its own: what prints of it is the listing the edition makes of its code)
		const { view, ctx, doc, line } = withEditor();
		line.appendChild(h(doc, 'span', { class: 'mtk1' }, ' + 1'));
		assert.equal(count(view, ctx).again, true, 'more words inside the editor: the page as it was known');
		line.parentNode.removeChild(line);
		assert.equal(count(view, ctx).again, true, 'a line fewer inside the editor');
	}
	{
		const { view, ctx, doc, editor } = withEditor();
		editor.parentNode.appendChild(doc.createTextNode(' more'));
		assert.equal('again' in count(view, ctx), false, 'a word more beside the editor: another page, by the length of its words');
	}
});

test('a picture that has loaded since the page was settled has it settled afresh; one that failed meanwhile, or still loads, does not', () => {
	const view = paperView(PAGE);
	const picture = view.block(AT.picture);
	const loading = (complete, naturalWidth) => Object.assign(picture, { complete, naturalWidth });
	const ctx = view.enter();
	loading(false, 0);
	count(view, ctx);
	assert.equal(count(view, ctx).again, true, 'still loading');
	loading(false, 800);
	assert.equal(count(view, ctx).again, true, 'still loading, its size known already');
	loading(true, 0);
	assert.equal(count(view, ctx).again, true, 'failed: complete, with nothing to show');
	loading(true, 800);
	const tries = stepsOf(view, 'again').length;
	assert.equal('again' in count(view, ctx), false, 'loaded');
	assert.equal(stepsOf(view, 'again').length, tries, 'without a try');
	assert.equal(count(view, ctx).again, true, 'and from then on it is the page with its picture');
});

test('a picture of the article outside its text counts as well: a page is known by every picture its article has loaded', () => {
	const { view, ctx } = settledOnce();
	assert.equal(ctx.root.contains(ctx.text) && ctx.root !== ctx.text, true, 'the text stands inside the article');
	const portrait = ctx.root.appendChild(h(view.doc, 'img', { src: '/portrait.png' }));
	Object.assign(portrait, { complete: true, naturalWidth: 40 });
	assert.equal('again' in count(view, ctx), false);
});

test('a picture of the site around the article leaves the page as it was known: the logo the site draws anew for the light look, loaded after the first count', () => {
	// settle.js > pageKey: "Only the pictures of the article, the part of the page that prints"
	for (const [name, change] of [
		['a picture that loads', (logo) => Object.assign(logo, { complete: true, naturalWidth: 40 })],
		['a picture the site gives another class', (logo) => logo.setAttribute('class', 'themed themed--light')],
		['a picture from elsewhere', (logo) => logo.setAttribute('src', '/logo-light.svg')],
	]) {
		const view = paperView(PAGE);
		const logo = view.doc.body.appendChild(h(view.doc, 'img', { src: '/logo.svg', class: 'themed' }));
		const ctx = view.enter();
		assert.equal(ctx.root.contains(logo), false, 'outside the article');
		count(view, ctx);
		change(logo);
		assert.equal(count(view, ctx).again, true, name);
	}
	// (and one more of them, added since)
	const { view, ctx } = settledOnce();
	const added = view.doc.body.appendChild(h(view.doc, 'img', { src: '/logo.svg' }));
	Object.assign(added, { complete: true, naturalWidth: 40 });
	assert.equal(count(view, ctx).again, true, 'a picture added outside the article');
});

test('one of the edition\'s own pictures that has loaded since leaves the page as it was known: its box was given it when it was made', () => {
	// settle.js > pageKey: "whether one of the edition's own pictures has loaded" is left out of the key
	for (const [name, made] of [
		['by its class', (doc) => h(doc, 'div', { class: 'pe-colophon' }, h(doc, 'img', { src: '/logo.svg', alt: '' }))],
		['by the mark of what the edition made', (doc) => h(doc, 'span', { 'data-pe-gen': '' }, h(doc, 'img', { src: '/logo.svg', alt: '', width: '40', height: '40' }))],
	]) {
		const view = paperView(PAGE);
		// (in the article, where the edition puts what it makes: a picture outside it is in no key)
		const box = view.article.appendChild(made(view.doc));
		const logo = box.querySelector('img');
		Object.assign(logo, { complete: false, naturalWidth: 0 });
		const ctx = view.enter();
		assert.equal(ctx.root.contains(logo), true, name);
		count(view, ctx);
		Object.assign(logo, { complete: true, naturalWidth: 40, naturalHeight: 40 });
		assert.equal(count(view, ctx).again, true, `${name}: loaded since`);
		// (what the edition wrote on it is in the key as on every picture: another address is another page)
		logo.setAttribute('src', '/other.svg');
		assert.equal('again' in count(view, ctx), false, `${name}: from elsewhere`);
	}
});

test('the class a zoom script puts on a picture after the load leaves the page as it was known; any other class does not', () => {
	// settle.js > pageKey: "The class a zoom script puts on the pictures it serves, a second after the load"
	const zoom = HOOKS.embeds.zoomClass;
	for (const [name, before, after, same] of [
		['on a picture without a class', null, zoom, true],
		['beside the picture\'s own', 'figure', `figure ${zoom}`, true],
		['before the picture\'s own', 'figure wide', `${zoom} figure wide`, true],
		['taken off again', zoom, null, true],
		['an empty class for none', null, '', true],
		['another class', null, 'wide', false],
		['another class beside it', 'figure', `figure wide ${zoom}`, false],
		['a class that only starts like it', null, `${zoom}--opened`, false],
	]) {
		const view = paperView(PAGE);
		const picture = view.block(AT.picture);
		const dress = (value) => (value === null ? picture.removeAttribute('class') : picture.setAttribute('class', value));
		dress(before);
		const ctx = view.enter();
		count(view, ctx);
		assert.equal(count(view, ctx).again, true, name);
		dress(after);
		assert.equal(count(view, ctx).again === true, same, name);
	}
});

test('a mark the edition writes on a picture leaves the page as it was known; an attribute of the page\'s own does not', () => {
	// settle.js > pageKey: the edition's own marks (data-pe-…) are no part of the page it was given
	for (const [name, key, same] of [
		['a mark of the edition', 'data-pe-probe', true],
		['an attribute of the page', 'data-zoom-src', false],
		['a name that only holds the mark\'s', 'data-x-data-pe-probe', false],
	]) {
		const view = paperView(PAGE);
		const picture = view.block(AT.picture);
		const ctx = view.enter();
		count(view, ctx);
		assert.equal(count(view, ctx).again, true, name);
		picture.setAttribute(key, '1');
		assert.equal(count(view, ctx).again === true, same, name);
	}
});

/** A page on whose first sheet a picture is drawn smaller, at 0.73 of its size, so that the hole under the text before it closes. */
const FITTED = [{ p: 10 }, { pic: 160 }, { p: 9 }, { end: true }];

test('a picture of another shape, or from elsewhere, has the page settled afresh, without a try, whether the settle drew it smaller or not', () => {
	// settle.js, SETTLED AGAIN: "the same pictures loaded, each of its own size"; pageKey: "each with where it comes from
	// and its own size"
	const changes = {
		'a pixel wider': (img) => (img.naturalWidth += 1),
		'a pixel lower': (img) => (img.naturalHeight -= 1),
		'on its side': (img) => Object.assign(img, { naturalWidth: 1000, naturalHeight: 1600 }),
		'from another file': (img) => img.setAttribute('src', '/b.png'),
		'another of its files taken by the browser': (img) => (img.currentSrc = '/a-2x.png'),
	};
	for (const [blocks, at] of [[PAGE, AT.picture], [FITTED, 1]]) {
		for (const [name, change] of Object.entries(changes)) {
			const { view, ctx, first } = settledOnce(blocks);
			assert.equal(view.block(at).hasAttribute('data-pe-fitted'), blocks === FITTED);
			change(view.block(at));
			const second = count(view, ctx);
			assert.equal('again' in second, false, name);
			assert.deepEqual(stepsOf(view, 'again'), [], `${name}: without a try`);
			assert.deepEqual(factsOf(second), factsOf(first), `${name}: its box on the page is the same`);
			assert.equal(count(view, ctx).again, true, `${name}: and from then on it is that page`);
		}
	}
});

test('a picture written into the page (data:) is told apart by the length of its source and its two ends, a short one by all of it', () => {
	// settle.js > pageKey: a source over 256 letters is read by its length, its first 96 letters and its last 96
	const head = 'data:image/png;base64,';
	const long = (start, middle, end, more = 4000) => `${head}${start.repeat(200)}${middle.repeat(more)}${end.repeat(200)}`;
	const short = (length, letter) => `${head}${'A'.repeat(100)}${letter}`.padEnd(length, 'A');
	assert.deepEqual([short(256, 'B').length, short(257, 'B').length], [256, 257]);
	const again = (from, to) => {
		const view = paperView(FITTED);
		const ctx = view.enter();
		view.block(1).setAttribute('src', from);
		const first = count(view, ctx);
		view.block(1).setAttribute('src', to);
		const second = count(view, ctx);
		// (whichever way it was settled, the page is right: the picture has the shape it had)
		assert.deepEqual(factsOf(second), factsOf(first));
		assert.equal(count(view, ctx).again, true);
		return second.again === true;
	};
	assert.equal(again(long('A', 'M', 'Z'), long('A', 'M', 'Z')), true, 'the same source');
	assert.equal(again(long('A', 'M', 'Z'), long('B', 'M', 'Z')), false, 'it begins otherwise');
	assert.equal(again(long('A', 'M', 'Z'), long('A', 'M', 'Y')), false, 'it ends otherwise');
	assert.equal(again(long('A', 'M', 'Z'), long('A', 'M', 'Z', 4001)), false, 'it is a letter longer');
	assert.equal(again(long('A', 'M', 'Z'), long('A', 'N', 'Z')), true, 'as long, with the same ends and of the same shape, it takes the same place');
	assert.equal(again(short(256, 'B'), short(256, 'C')), false, 'of 256 letters every one counts');
	assert.equal(again(short(257, 'B'), short(257, 'C')), true, 'of 257 no longer');
});

test('a picture still loading, or one that says no size of its own, is in the key by what the page says of it: from elsewhere, or as high as it is told to be, it is another page', () => {
	// settle.js > pageKey: "of every picture, loaded or not, what the page itself says of it, attribute for attribute"
	for (const [name, own] of [['still loading', { complete: false, naturalWidth: 0, naturalHeight: 0 }], ['without a size of its own', { complete: true, naturalWidth: 0, naturalHeight: 0 }]]) {
		const view = paperView(PAGE);
		const picture = view.block(AT.picture);
		Object.assign(picture, own);
		const ctx = view.enter();
		count(view, ctx);
		assert.equal(count(view, ctx).again, true, name);
		const tries = () => stepsOf(view, 'again').length;
		let before = tries();
		picture.setAttribute('src', '/b.svg');
		assert.equal('again' in count(view, ctx), false, `${name}: from elsewhere`);
		assert.equal(tries(), before, `${name}: from elsewhere: another page, and nothing is tried`);
		assert.equal(count(view, ctx).again, true, `${name}: from elsewhere, a second time`);
		for (const high of [151, 90]) {
			before = tries();
			picture.setAttribute('data-high', String(high));
			const second = count(view, ctx);
			const twin = paperView(PAGE);
			Object.assign(twin.block(AT.picture), own).setAttribute('src', '/b.svg');
			twin.block(AT.picture).setAttribute('data-high', String(high));
			assert.equal(tries(), before, `${name}, ${high} px high: another page, and nothing is tried`);
			assert.deepEqual(factsOf(second), factsOf(count(twin, twin.enter())), `${name}, ${high} px high`);
			assert.equal(comparable(view.doc), comparable(twin.doc), `${name}, ${high} px high`);
			assert.equal(count(view, ctx).again, true, `${name}, ${high} px high, a second time`);
		}
	}
});

test('a picture drawn smaller for a hole that the page has shown lower since is drawn as the page has it', () => {
	// settle.js, SETTLED AGAIN: "Anything else, and the page goes back to where the settle started and is settled afresh".
	// (A picture the reader makes smaller or larger on the page is the same picture: its file and its shape stay.)
	for (const [name, own] of [['loaded', {}], ['still loading', { complete: false, naturalWidth: 0, naturalHeight: 0 }], ['without a size of its own', { naturalWidth: 0, naturalHeight: 0 }]]) {
		const view = paperView(FITTED);
		Object.assign(view.block(1), own);
		const ctx = view.enter();
		assert.equal(count(view, ctx).holes.closed[0].scale, 0.73);
		view.block(1).setAttribute('data-high', '80');
		const second = count(view, ctx);
		const twin = paperView(FITTED);
		Object.assign(twin.block(1), own).setAttribute('data-high', '80');
		const only = count(twin, twin.enter());
		assert.equal(view.block(1).getAttribute('style'), twin.block(1).getAttribute('style'), name);
		assert.deepEqual(factsOf(second), factsOf(only), name);
	}
});

test('the options step\'s edition and a plain print\'s are two pages, and so is one made with named pieces only', () => {
	const view = paperView(PAGE);
	const ways = [{}, { studio: true }, { studio: 'tall' }, { only: [] }, { only: ['contents'] }, { only: ['contents', 'title'] }];
	const settled = (how) => {
		const ctx = view.enter({}, how);
		const { again = false } = count(view, ctx);
		ctx.ledger.restore();
		return again;
	};
	// (no piece named is no choice of pieces: the same edition as the first)
	assert.deepEqual(ways.map(settled), [false, false, false, true, false, false]);
	assert.deepEqual(ways.map(settled), [true, true, true, true, true, true]);
});

test('again: false settles afresh whatever is kept, keeps nothing itself, and leaves what is kept to the next', () => {
	const { view, ctx, first, page, size } = settledOnce();
	const asked = view.standing.log.length;
	const afresh = count(view, ctx, { again: false });
	assert.equal('again' in afresh, false);
	assert.deepEqual([afresh.measures, afresh.layouts], [first.measures, first.layouts], 'the whole course');
	assert.ok(view.standing.log.length - asked > 4);
	assert.deepEqual(factsOf(afresh), factsOf(first));
	assert.deepEqual([comparable(view.doc) === page, ctx.ledger.size], [true, size]);
	assert.deepEqual(stepsOf(view, 'again'), []);
	assert.equal(count(view, ctx).again, true, 'the first is still kept');

	const other = paperView(PAGE);
	const stay = other.enter();
	count(other, stay, { again: false });
	assert.equal('again' in count(other, stay), false, 'a settle asked for that way is not kept');
	assert.equal(count(other, stay).again, true);
});

test('where the count is not exact, or the ledger keeps no logbook, every settle is made afresh and nothing is said of one kept', () => {
	const without = (...names) => (ctx) => {
		for (const name of names) delete ctx.ledger[name];
		return ctx;
	};
	const inexact = (ctx) => Object.create(ctx, { caps: { value: { ...ctx.caps, exactCount: false } } });
	for (const [name, make] of [
		['a count that is not exact', inexact],
		['no logbook', without('logbook')],
		['no notes', without('since')],
		['no way to make them again', without('redo')],
		['a ledger that knows none of it', without('logbook', 'since', 'unnoted', 'redo')],
	]) {
		const view = paperView(PAGE);
		const ctx = make(view.enter());
		const first = count(view, ctx);
		const page = comparable(view.doc);
		const second = count(view, ctx);
		assert.equal('again' in second, false, name);
		assert.deepEqual(factsOf(second), factsOf(first), name);
		assert.equal(comparable(view.doc), page, name);
		assert.deepEqual([stepsOf(view, 'again'), stepsOf(view, 'again-kept')], [[], []], name);
		assert.deepEqual(issuesOf(view), [], name);
	}
});

// ---------------------------------------------------------------- how many are kept

/** A page the reader goes through in many states: visit(n) settles state n and says whether it was made again. */
function states() {
	const view = paperView([{ p: 3 }, { h2: 'one' }, { p: 25 }]);
	return (n) => {
		const ctx = view.enter({ keep: n });
		const { again = false } = count(view, ctx);
		ctx.ledger.restore();
		return again;
	};
}

test('six states of a page are kept; with a seventh the one settled longest ago is let go, and only that one', () => {
	const visit = states();
	const six = [1, 2, 3, 4, 5, 6];
	assert.deepEqual(six.map(visit), six.map(() => false));
	assert.deepEqual(six.map(visit), six.map(() => true), 'all six');
	assert.equal(visit(7), false);
	assert.deepEqual([2, 3, 4, 5, 6, 7].map(visit), [true, true, true, true, true, true]);
	assert.equal(visit(1), false, 'the first of them was let go');
});

test('a state made again counts as the newest: the seventh lets go the one the reader has not come back to for longest', () => {
	const visit = states();
	[1, 2, 3, 4, 5, 6].forEach(visit);
	assert.equal(visit(1), true);
	assert.equal(visit(2), true);
	assert.equal(visit(7), false, 'which lets go 3');
	assert.equal(visit(8), false, 'and this one 4');
	assert.deepEqual([1, 2, 5, 6, 7, 8].map(visit), [true, true, true, true, true, true]);
	assert.equal(visit(3), false);
});

test('a state that was tried in vain and settled afresh takes one place, not two', () => {
	const view = paperView(PAGE);
	const visit = (n, deps) => {
		const ctx = view.enter({ keep: n });
		const { again = false } = count(view, ctx, deps);
		ctx.ledger.restore();
		return again;
	};
	[1, 2, 3, 4, 5, 6].forEach((n) => visit(n));
	assert.equal(visit(1, { standing: once(view, { result: (m) => ({ ...m, sheets: m.sheets + 1 }) }) }), false, 'one check fails, once');
	assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => visit(n)), [true, true, true, true, true, true]);
});

// ---------------------------------------------------------------- what is not kept

test('a settle with a change that cannot be made again is not kept, and the log says which; without it the next one is', () => {
	for (const [change, name, says = true] of [
		[(ledger) => ledger.undo(() => {}), 'undo'],
		[(ledger) => ledger.prop({ zoom: 1 }, 'zoom', 2), 'prop zoom'],
		[(ledger) => ledger.undo(() => {}), '?', false], // (a ledger that cannot say)
	]) {
		const view = paperView(PAGE);
		const ctx = view.enter();
		if (!says) delete ctx.ledger.unnoted;
		let due = true;
		// (made while the columns are, as what a layout changes of the page itself is)
		const standing = (one, options) => {
			const layout = view.standing(one, options);
			if (due) change(one.ledger);
			due = false;
			return layout;
		};
		const first = count(view, ctx, { standing });
		const page = comparable(view.doc);
		assert.deepEqual(stepsOf(view, 'again-kept'), [{ kept: false, why: `a change that cannot be made again: ${name}` }]);
		assert.equal(first.converged, true, 'the count is as good as any');
		const second = count(view, ctx, { standing });
		assert.equal('again' in second, false);
		assert.deepEqual(stepsOf(view, 'again'), [], 'nothing was there to try');
		// (a settle that has no way back tries nothing for its last sheet either; the next one has one, and settles the page afresh at 0.92 and at 0.85, two rounds of the numbering each, in vain:
		// lastsheet.js > SETTLED AFRESH ALL THE SAME. What stands is the page of the first settle, by the same changes)
		const lasts = stepsOf(view, 'last-sheet').map(({ why, afresh = null }) => [why, afresh]);
		assert.deepEqual(lasts, [['no logbook of the settle that stands', null], ['the least factor saves no sheet', { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' }]]);
		assert.deepEqual([first.rounds, second.rounds], [2, 2 + 2 * 2]);
		assert.deepEqual({ ...factsOf(second), rounds: first.rounds }, factsOf(first));
		assert.equal(comparable(view.doc), page);
		assert.equal(stepsOf(view, 'again-kept').length, 1);
		const third = count(view, ctx, { standing });
		assert.equal(third.again, true);
		assert.deepEqual(factsOf(third), factsOf(second));
	}
});

test('what enter registered before the settle does not matter to it, though it could not be made again either (the preview\'s one entry in the ledger)', () => {
	const view = paperView(PAGE);
	let undone = 0;
	const enter = () => view.enter({}, { more: (ctx) => ctx.ledger.undo(() => { undone += 1; }) });
	const ctx = enter();
	count(view, ctx);
	assert.deepEqual(stepsOf(view, 'again-kept'), []);
	assert.equal(count(view, ctx).again, true);
	assert.equal(undone, 0, 'the settle starts above it');
	ctx.ledger.restore();
	assert.equal(count(view, enter()).again, true);
});

test('a settle that never came to rest is not kept: asked again, the page is settled again', () => {
	const view = paperView(PAGE);
	const ctx = view.enter();
	let measures = 0;
	const restless = (one, options) => {
		const layout = view.standing(one, options);
		return {
			...layout,
			measure: ({ read } = {}) => layout.measure({
				read: read && ((given) => {
					measures += 1;
					return read({ ...given, textSheetOf: () => measures });
				}),
			}),
		};
	};
	const first = count(view, ctx, { standing: restless });
	assert.equal(first.converged, false);
	assert.deepEqual(stepsOf(view, 'again-kept'), [{ kept: false, why: 'not firm' }]);
	assert.equal('again' in count(view, ctx), false);
	assert.deepEqual(stepsOf(view, 'again'), []);
	assert.deepEqual(numbers(view), ['1', '3', '5'], 'on a page that rests the numbers are its own, none of the first settle\'s');
});

test('a settle whose measuring failed, or whose measure is an estimate or says nothing of the sheets, is not kept: there is nothing to hold the page to', () => {
	const failing = (at) => (view) => {
		let asked = 0;
		return (one, options) => {
			const layout = view.standing(one, options);
			return {
				...layout,
				measure(what) {
					asked += 1;
					if (asked === at) throw new Error('no layout');
					return layout.measure(what);
				},
			};
		};
	};
	const saying = (more) => (view) => (one, options) => {
		const layout = view.standing(one, options);
		return { ...layout, measure: (what) => ({ ...layout.measure(what), ...more }) };
	};
	for (const [name, make, exact] of [
		['the first measure', failing(1), false],
		['a later one', failing(5), false],
		['a measure that lists no sheets', saying({ perSheet: [] }), true],
		['a measure that says it is an estimate', saying({ exact: false }), false],
	]) {
		const view = paperView(PAGE);
		view.article.offsetWidth = SHEET.W;
		const ctx = view.enter();
		const first = count(view, ctx, { standing: make(view) });
		assert.equal(first.exact, exact, name);
		assert.deepEqual(stepsOf(view, 'again-kept'), [{ kept: false, why: 'not measured' }], name);
		const second = count(view, ctx);
		assert.equal('again' in second, false, name);
		assert.deepEqual([second.exact, second.sheets], [true, 7], name);
		assert.equal(count(view, ctx).again, true, name);
	}
});

// ---------------------------------------------------------------- the check

test('another number of sheets: the changes go back, the page is settled afresh, and is not described before', () => {
	for (const by of [-1, 1]) {
		const { view, ctx, first, page, size } = settledOnce();
		const asked = view.standing.log.length;
		const second = count(view, ctx, { standing: once(view, { result: (m) => ({ ...m, sheets: m.sheets + by }) }) });
		assertAfresh(view, ctx, second, { like: first, page, size });
		assert.deepEqual(view.standing.log.slice(asked, asked + 4), ['up 2', 'read 2', 'end 2', 'up 3'], 'one look at the sheets was enough; the settle afresh has a layout of its own');
		assert.equal(count(view, ctx).again, true, 'and that settle is kept in its turn');
	}
});

test('the ink of one sheet ends elsewhere, by a pixel: settled afresh; by less than what counts as one: made again', () => {
	const moved = (sheet, by) => (m, read) => (read ? m : { ...m, perSheet: m.perSheet.map((page) => (page.n === sheet ? { ...page, used: page.used + by } : page)) });
	for (const [sheet, by] of [[1, -1], [3, 1], [7, -1]]) {
		const { view, ctx, first, page, size } = settledOnce();
		const second = count(view, ctx, { standing: once(view, { result: moved(sheet, by) }) });
		assertAfresh(view, ctx, second, { like: first, page, size });
		assert.equal(count(view, ctx).again, true);
	}
	const { view, ctx, page } = settledOnce();
	assert.equal(count(view, ctx, { standing: once(view, { result: moved(3, 0.4) }) }).again, true, 'the boxes\' ends are read to a tenth and held to the pixel');
	assert.equal(comparable(view.doc), page);
});

test('a block that stands a pixel lower or higher, every sheet as full as before, has the page settled afresh; by less than what counts as a pixel it is made again', () => {
	// settle.js, SETTLED AGAIN: "every block of the text stands where it stood and is as tall"
	const moved = (view, [at, above, below], by) => {
		view.block(at).style.setProperty('margin-top', `${above + by}px`);
		view.block(at).style.setProperty('margin-bottom', `${below - by}px`);
	};
	// (each in the middle of its sheet, with the space above and below it that t2-paper.mjs gives its kind: what it
	// takes above it gives below)
	const blocks = { 'a heading on sheet 1': [1, 24, 8], 'a picture on sheet 2': [AT.picture, 12, 12], 'a heading on sheet 3': [5, 24, 8] };
	for (const [name, block] of Object.entries(blocks)) {
		for (const by of [1, -1]) {
			const { view, ctx, first } = settledOnce();
			moved(view, block, by);
			const second = count(view, ctx);
			const twin = paperView(PAGE);
			moved(twin, block, by);
			const stay = twin.enter();
			const only = count(twin, stay);
			assert.deepEqual(only.perSheet.map((page) => page.used), first.perSheet.map((page) => page.used), `${name}: no sheet is fuller or emptier for it`);
			const places = [first, only].map((result) => result.blocks.map((one) => one.y));
			assert.equal(places[0].filter((y, k) => y !== places[1][k]).length, 1, `${name}: it alone has moved`);
			// (a picture's own style is in the key, settle.js > pageKey: the page is another one, and nothing is tried)
			assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), block[0] === AT.picture ? [] : [false], `${name}, ${by} px`);
			assertAfresh(view, ctx, second, { like: only, page: comparable(twin.doc), size: stay.ledger.size, tried: block[0] !== AT.picture });
		}
		const { view, ctx } = settledOnce();
		moved(view, block, 0.4);
		// (a picture's own style is in the key, however little it moves the picture: another page, settled afresh)
		assert.equal(count(view, ctx).again, block[0] === AT.picture ? undefined : true, `${name}, by 0.4 px`);
	}
});

test('a round of the numbering that would write anything has the page settled afresh: a sheet number, a mark, the picture of a cut rule, the mark of a rule at a sheet\'s edge', () => {
	const ruled = [{ p: 4 }, { h2: 'one' }, { p: 2 }, { hr: true }, { p: 5 }, { p: 30 }];
	const box = (sheet, top) => [{ left: (sheet - 1) * SHEET.pitch, right: (sheet - 1) * SHEET.pitch + 600, top, bottom: top + 30, width: 600, height: 30 }];
	const cases = [
		['a heading\'s sheet', PAGE, () => ({ api: (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el.id === 'two' ? 1 : 0) }) })],
		// (the same sheet, at its very top: the number stands, and the heading is to drop its rule)
		['a heading that opens its sheet', PAGE, (view) => ({
			strange() {
				const two = view.doc.getElementById('two');
				two.getClientRects = () => box(3, 0);
				return () => delete two.getClientRects;
			},
		})],
		['a heading that opens its sheet no more', PAGE, (view) => ({
			strange() {
				const three = view.block(AT.three);
				three.getClientRects = () => box(5, 40);
				return () => delete three.getClientRects;
			},
		})],
		['the colour of a cut rule', PAGE, (view) => ({
			strange() {
				const { getComputedStyle } = view.win;
				view.win.getComputedStyle = (el) => (el === view.block(AT.quote) ? { ...getComputedStyle(el), borderLeftColor: 'blue' } : getComputedStyle(el));
				return () => {
					view.win.getComputedStyle = getComputedStyle;
				};
			},
		})],
		// (a rule ends its sheet where what follows it first DRAWS something on the next one: the words go over with their box)
		['a rule that ends its sheet', ruled, (view, ctx) => ({
			strange() {
				const after = view.block(4);
				after.getClientRects = () => box(2, 0);
				// (the enter's one Range, paginate.js > rangeOf: what it answers is changed for the length of a measure)
				const range = rangeOf(ctx);
				const answers = { ...range };
				let moved = false;
				const of = (node) => node === after || node.parentNode === after;
				range.setStart = (node, at) => {
					moved = of(node);
					answers.setStart(node, at);
				};
				range.selectNodeContents = (node) => {
					moved = of(node);
					answers.selectNodeContents(node);
				};
				range.getClientRects = () => (moved ? box(2, 0) : answers.getClientRects());
				return () => {
					delete after.getClientRects;
					Object.assign(range, answers);
				};
			},
		})],
	];
	for (const [name, blocks, make] of cases) {
		const { view, ctx, first, page, size } = settledOnce(blocks);
		const asked = view.standing.log.length;
		const second = count(view, ctx, { standing: once(view, make(view, ctx)) });
		assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [false], name);
		assertAfresh(view, ctx, second, { like: first, page, size });
		assert.equal(view.standing.log.slice(asked).includes('plain 2'), false, `${name}: the page was not described before it was settled afresh`);
		assert.equal(count(view, ctx).again, true, name);
	}
});

test('a node the first settle changed that the page has drawn anew since: the changes made up to it go back and the page is settled afresh, on the new node', () => {
	const { view, ctx, first, page, size } = settledOnce();
	const old = view.block(AT.three);
	assert.equal(old.hasAttribute(MARKS.top), true);
	const drawn = h(view.doc, 'h2', { id: 'three' }, 'About three');
	view.text.insertBefore(drawn, old);
	view.text.removeChild(old);
	const asked = view.standing.log.length;
	const second = count(view, ctx);
	assertAfresh(view, ctx, second, { like: first, page, size });
	assert.deepEqual([drawn.hasAttribute(MARKS.top), old.hasAttribute(MARKS.top)], [true, false]);
	assert.equal(view.standing.log.length - asked, asked, 'no layout was made to find that out: the course is the first settle\'s and no more');
	assert.equal(count(view, ctx).again, true);
});

test('a measure that fails while the page is checked: said once, and the page is settled afresh, exactly', () => {
	const failing = (view, what) => {
		let due = true;
		return (one, options) => {
			if (due && what === 'up') {
				due = false;
				throw new Error('no columns');
			}
			const layout = view.standing(one, options);
			if (!due) return layout;
			due = false;
			return {
				...layout,
				measure(asked = {}) {
					if (Boolean(asked.read) === (what === 'read')) throw new Error('no answer');
					return layout.measure(asked);
				},
			};
		};
	};
	for (const [what, why, message] of [['up', 'again', 'no columns'], ['read', 'again', 'no answer'], ['plain', 'final', 'no answer']]) {
		const { view, ctx, first, page, size } = settledOnce();
		const second = count(view, ctx, { standing: failing(view, what) });
		assertAfresh(view, ctx, second, { like: first, page, size });
		assert.equal(second.exact, true, what);
		assert.deepEqual(issuesOf(view), [['failed:measure', 'error', { why, message }, 1]], what);
		assert.equal(count(view, ctx).again, true, what);
	}
});

/** Changes one block's size, as a component that draws itself again would: no element more or fewer. */
function changed(view, [at, attribute, value]) {
	const el = view.block(at);
	for (const one of [el, ...el.querySelectorAll(`[${attribute}]`)]) if (one.hasAttribute(attribute)) one.setAttribute(attribute, String(value));
}

test('a page that changed since is settled afresh, and ends as one that was that way from the start: the same page, the same result', () => {
	for (const [name, change, sheets] of [
		['the first paragraph a line longer', [0, 'data-lines', 7], 7],
		['the first paragraph much longer', [0, 'data-lines', 40], 8],
		['the last paragraph gone short', [AT.last, 'data-lines', 1], 6],
		['a taller picture', [AT.picture, 'data-high', 200], 7],
		['a smaller picture', [AT.picture, 'data-high', 90], 6],
		['a longer box', [AT.box, 'data-lines', 12], 7],
		['a long paragraph under the third heading', [AT.long, 'data-lines', 33], 8],
	]) {
		const { view, ctx } = settledOnce();
		changed(view, change);
		const second = count(view, ctx);

		const twin = paperView(PAGE);
		changed(twin, change);
		const stay = twin.enter();
		const only = count(twin, stay);

		assert.equal(only.sheets, sheets, name);
		// (what the page says of a picture is in the key, settle.js > pageKey: nothing is tried; the rest the check sees)
		assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), change[0] === AT.picture ? [] : [false], name);
		assertAfresh(view, ctx, second, { like: only, page: comparable(twin.doc), size: stay.ledger.size, tried: change[0] !== AT.picture });
		const third = count(view, ctx);
		assert.equal(third.again, true, `${name}: and from then on that page is made again`);
		assert.deepEqual(factsOf(third), factsOf(only), name);
		assert.equal(comparable(view.doc), comparable(twin.doc), name);
	}
});

test('a page that changed back is not made again from before the change: what was tried in vain is let go', () => {
	const { view, ctx, first, page, size } = settledOnce();
	changed(view, [0, 'data-lines', 40]);
	count(view, ctx);
	changed(view, [0, 'data-lines', 6]);
	const third = count(view, ctx);
	assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [false, false]);
	assert.deepEqual(factsOf(third), factsOf(first));
	assert.deepEqual([comparable(view.doc) === page, ctx.ledger.size], [true, size]);
});

test('a page tried in vain that then does not come to rest leaves nothing kept: the settle before it is gone as well', () => {
	const { view, ctx, first } = settledOnce();
	let measures = 0;
	const restless = (one, options) => {
		const layout = view.standing(one, options);
		return {
			...layout,
			measure: ({ read } = {}) => layout.measure({
				read: read && ((given) => {
					measures += 1;
					return read({ ...given, textSheetOf: () => measures + 1 });
				}),
			}),
		};
	};
	assert.equal(count(view, ctx, { standing: restless }).converged, false);
	assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [false]);
	assert.deepEqual(stepsOf(view, 'again-kept'), [{ kept: false, why: 'not firm' }]);
	const third = count(view, ctx);
	assert.equal('again' in third, false);
	assert.equal(stepsOf(view, 'again').length, 1, 'nothing to try');
	assert.deepEqual(factsOf(third), factsOf(first));
});

test('something that throws while the page is checked never reaches the caller: the page is as enter left it, and the next settle is a whole one', () => {
	const { view, ctx, first, page } = settledOnce();
	ctx.ledger.rollback(1);
	const entered = comparable(view.doc);
	assert.equal(count(view, ctx).again, true);
	view.article.offsetWidth = SHEET.W;
	// (what throws is read by the check alone, settle.js > writeNumbers: the key reads the text's words, and in
	// this stand-in a text is read through its children)
	const slot = view.doc.querySelector('.pe-toc-page');
	Object.defineProperty(slot, 'closest', { configurable: true, value() { throw new Error('a broken slot'); } });
	let second;
	assert.doesNotThrow(() => {
		second = count(view, ctx);
	});
	delete slot.closest;
	assert.deepEqual([second.exact, second.converged, 'again' in second], [false, false, false]);
	assert.deepEqual(issuesOf(view), [['failed:settle', 'error', { message: 'a broken slot' }, 1]]);
	assert.equal(comparable(view.doc), entered);
	assert.equal(ctx.ledger.size, 1);
	const tries = stepsOf(view, 'again').length;
	const third = count(view, ctx);
	assert.deepEqual(['again' in third, stepsOf(view, 'again').length], [false, tries], 'what threw is not tried a second time');
	assert.deepEqual(factsOf(third), factsOf(first));
	assert.equal(comparable(view.doc), page);
});

// ---------------------------------------------------------------- a layout that is not what one of its own would be

/**
 * The view's layout, unsound until every walk is whole: such a layout reads the heading 'two' a sheet too late, and
 * its audit says no. `asked` lists, for each layout made, whether whole walks were asked for.
 */
function unsound(view) {
	const asked = [];
	const standing = (ctx, options) => {
		const { whole } = options;
		asked.push(whole);
		const layout = view.standing(ctx, options);
		return {
			...layout,
			audit: () => whole === true,
			measure: ({ read } = {}) => layout.measure({ read: read && ((given) => read({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (!whole && el.id === 'two' ? 1 : 0) })) }),
		};
	};
	return { asked, standing };
}

test('a settle over a layout that is not what one of its own would be is made once more from the start, every walk whole: nothing of the first is left, and the issue is logged once', () => {
	const sound = settledOnce();
	const view = paperView(PAGE);
	const { asked, standing } = unsound(view);
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.deepEqual(asked, [false, true]);
	assert.deepEqual(issuesOf(view), [['walk-not-whole', 'warn', { sheets: 7 }, 1]]);
	assert.deepEqual(factsOf(result), factsOf(sound.first), 'the result is a sound settle\'s, and says nothing of the first');
	assert.deepEqual([result.measures, result.layouts], [sound.first.measures, sound.first.layouts], 'its own measures only');
	assert.deepEqual(numbers(view), ['1', '3', '5']);
	assert.equal(comparable(view.doc), sound.page);
	assert.equal(ctx.ledger.size, sound.size);
	assert.equal(view.log.read().notes.settle, undefined, 'it started where the first did, not on top of it');
	assert.deepEqual(stepsOf(view, 'again'), [], 'and was not made again from it');
});

test('of a settle made once more, the second is the one that is kept and made again', () => {
	const view = paperView(PAGE);
	const ctx = view.enter();
	const first = count(view, ctx, { standing: unsound(view).standing });
	const page = comparable(view.doc);
	assert.deepEqual(stepsOf(view, 'again-kept'), []);
	const { asked, standing } = unsound(view);
	const second = count(view, ctx, { standing: (one, options) => ({ ...standing(one, options), measure: view.standing(one, options).measure }) });
	assert.equal(second.again, true);
	assert.deepEqual(asked, [false], 'one layout, whose walk is whole as the first of any layout is: no audit is asked');
	assert.deepEqual(factsOf(second), factsOf(first));
	assert.equal(comparable(view.doc), page);
	assert.equal(issuesOf(view)[0][3], 1, 'and the issue is not said again');
});

test('a settle made once more is also made once more when it was not to be made again (again: false), and keeps nothing', () => {
	const view = paperView(PAGE);
	const { asked, standing } = unsound(view);
	const ctx = view.enter();
	assert.equal(count(view, ctx, { standing, again: false }).converged, true);
	assert.deepEqual(asked, [false, true]);
	assert.deepEqual(numbers(view), ['1', '3', '5']);
	assert.equal(issuesOf(view).length, 1);
	assert.equal('again' in count(view, ctx), false);
});

test('with show, the layout the first of the two settles kept is taken away before the second starts, and the second\'s is the one handed on', () => {
	const view = paperView(PAGE);
	const { standing } = unsound(view);
	const ctx = view.enter();
	const result = count(view, ctx, { standing, show: true });
	const { log } = view.standing;
	const away = log.indexOf('away 1');
	assert.ok(away > 0 && log[away - 1] === 'keep 1' && log[away + 1] === 'up 2 whole', log.join(', '));
	assert.equal(log.at(-1), 'keep 2');
	assert.ok(result.shown);
	assert.equal(log.filter((line) => line.startsWith('away')).length, 1);
	ctx.cache.get('measure:shown').undo();
	assert.equal(log.at(-1), 'away 2', 'the layout that stands for the preview is the second\'s');
});

test('one settle more is all there is: when the second is not sound either, the page stays as it left it', () => {
	const view = paperView(PAGE);
	const asked = [];
	const standing = (ctx, options) => {
		asked.push(options.whole);
		return { ...view.standing(ctx, options), audit: () => false };
	};
	const result = count(view, view.enter(), { standing });
	assert.deepEqual(asked, [false, true]);
	assert.deepEqual([result.exact, result.converged, result.sheets], [true, true, 7]);
	assert.deepEqual(issuesOf(view), [['walk-not-whole', 'warn', { sheets: 7 }, 1]]);
});

// ---------------------------------------------------------------- a layout that stays up through changes

/**
 * The view's layout as one that stays up through every change (paginate.js > THE COLUMNS THAT STAY). `asked` lists
 * what each layout made was told, [whole, stand]. With `apart`, what stands after a change is described otherwise
 * than a layout made afresh describes the page, as a browser's layout made from another might be.
 * `misread(n, { read, stood })` is asked before the n-th measure of a layout (from 1): where it changes the page's own
 * answers and returns the way back, that one measure reads the page so laid out, and the next reads it as it is: a
 * layout the browser made from the one before, for the length of one reading. `api(given)` is what a reader gets
 * instead of the layout's own while the layout has stayed up through a change.
 * `takes(nodes, n)`: whether the columns stay up through a change of these nodes, `n` measures after the layout was
 * made (left out: through every change); where not, the layout rests, as paginate.js's does where it cannot vouch.
 * `tells(m, { n, read, stood })`: what the n-th measure says in place of `m`, once it was read.
 */
function staying(view, { apart = false, misread = null, api = null, takes = () => true, tells = (m) => m } = {}) {
	const asked = [];
	const standing = (ctx, options) => {
		asked.push([options.whole, options.stand]);
		const layout = view.standing(ctx, options);
		let stood = 0;
		let stale = false;
		let calls = 0;
		return {
			...layout,
			stand: (nodes) => {
				if (options.stand === false || !takes(nodes || [], calls)) return false;
				stood += 1;
				stale = true;
				return true;
			},
			stood: () => stood,
			rest: () => {
				stood = 0;
				stale = false;
				layout.rest();
			},
			measure: ({ read } = {}) => {
				// (the browser lays the change out under the columns)
				if (stale) layout.up();
				stale = false;
				calls += 1;
				const back = misread ? misread(calls, { read: Boolean(read), stood }) : null;
				if (back) {
					layout.up();
					back();
					try {
						return layout.measure({ read });
					} finally {
						layout.up();
					}
				}
				const m = layout.measure({ read: read && api && stood > 0 ? (given) => read(api(given)) : read });
				if (apart && stood > 0 && !read && m.perSheet.length) m.perSheet[0] = { ...m.perSheet[0], used: m.perSheet[0].used + 7 };
				return tells(m, { n: calls, read: Boolean(read), stood });
			},
		};
	};
	return { asked, standing };
}

test('a settle over a layout that stays up through its changes ends on a layout made afresh, and is the settle that a layout which rests makes', () => {
	const sound = settledOnce();
	const view = paperView(PAGE);
	const { asked, standing } = staying(view);
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.deepEqual(asked, [[false, true]]);
	assert.deepEqual(issuesOf(view), []);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
	const [stood] = stepsOf(view, 'stood');
	assert.deepEqual(['unsound' in result, stood.changes > 0, stood.checked, stood.fresh, stepsOf(sound.view, 'stood')], [false, true, true, true, []]);
	assert.ok(result.layouts < sound.first.layouts, `${result.layouts} layouts for ${sound.first.layouts}`);
	assert.deepEqual(numbers(view), ['1', '3', '5']);
	assert.equal(comparable(view.doc), sound.page);
	assert.equal(ctx.ledger.size, sound.size);
	// (the columns that stood are described; then columns made again after a rest are read as a round of the
	// numbering reads them, which finds what it told true, and described: the last thing read)
	const { log } = view.standing;
	assert.deepEqual(log.slice(-6), ['plain 1', 'rest 1', 'again 1', 'read 1', 'plain 1', 'end 1'], log.join(', '));
	assert.deepEqual(stepsOf(view, 'told').map((step) => [step.changed, step.numbers, step.marks]), [[0, true, []]]);
	assert.deepEqual(stepsOf(sound.view, 'told'), [], 'a settle whose layouts all rested is not asked');
	// (and it is made again as any settle is)
	const second = count(view, ctx, { standing: staying(view).standing });
	assert.deepEqual([second.again, factsOf(second)], [true, factsOf(result)]);
});

/** The reasons of a view's measures, in order: 'number' is a round of the numbering. */
const whysOf = (view) => view.log.read().steps.filter((step) => /^measure#/.test(step.name)).map((step) => step.data.why);

/**
 * Which measures of a settle of PAGE read a round of the numbering on columns that had stayed up: those of the settle that stands, which ends where the last sheet is first looked at ('last'). What is settled
 * after that for the last sheet's sake (at 0.92 and at 0.85, in vain) is taken back whole, with whatever a round of it had read.
 */
function roundsThatStayed() {
	const dry = paperView(PAGE);
	const met = [];
	count(dry, dry.enter(), { standing: staying(dry, { misread: (n, at) => void (met[n] = at) }).standing });
	const whys = whysOf(dry);
	const stands = whys.slice(0, whys.indexOf('last'));
	assert.ok(whys.lastIndexOf('number') > stands.length, 'there are rounds after it, of settles that are taken back');
	return stands.map((why, k) => (why === 'number' && met[k + 1].stood > 0 ? k + 1 : 0)).filter(Boolean);
}

test('a round of the numbering that read a layout the browser had made otherwise leaves no rule painted for it: the page made afresh is read once more', () => {
	// settle.js > toldTrue. The round that ends the last numbering reads the long text a line taller than it stands, so
	// the quotation's cut rule is painted for a quotation 20 px further down; the page stands right again by the end.
	const sound = settledOnce();
	// (which measure that round is: the last one read for the numbering, on columns that had stayed up)
	const rounds = roundsThatStayed();
	assert.ok(rounds.length > 0, 'a round of the numbering reads columns that stayed up');
	const view = paperView(PAGE);
	const long = view.block(AT.long);
	let misreads = 0;
	const taller = () => {
		misreads += 1;
		const lines = long.getAttribute('data-lines');
		long.setAttribute('data-lines', String(Number(lines) + 1));
		return () => long.setAttribute('data-lines', lines);
	};
	const { asked, standing } = staying(view, { misread: (n) => (n === rounds.at(-1) ? taller() : null) });
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.equal(misreads, 1);
	const [told] = stepsOf(view, 'told');
	assert.deepEqual([told.changed, told.numbers], [0, true], 'no mark that moves the page and no number is another');
	assert.deepEqual([asked, issuesOf(view), 'unsound' in result], [[[false, true]], [], false], 'one settle, and it is sound');
	assert.equal(comparable(view.doc), sound.page, 'the rule is painted for the page as it stands');
	assert.deepEqual(factsOf(result), factsOf(sound.first));
});

test('a rule that such a round called whole is cut again, and the page is described from columns made afresh after that', () => {
	// The round that ends the last numbering reads the long text as one line: the quotation then stands whole on its
	// sheet, and the round takes its rule's cut away. That moves nothing, so the round ends the numbering.
	const sound = settledOnce();
	const last = roundsThatStayed().at(-1);
	const view = paperView(PAGE);
	const long = view.block(AT.long);
	const seen = [];
	const short = () => {
		const lines = long.getAttribute('data-lines');
		long.setAttribute('data-lines', '1');
		return () => {
			long.setAttribute('data-lines', lines);
			seen.push(view.made().find((line) => line.startsWith('blockquote')));
		};
	};
	const { asked, standing } = staying(view, { misread: (n) => (n === last ? short() : null) });
	const ctx = view.enter();
	const quote = view.block(AT.quote);
	let cut = null;
	const result = count(view, ctx, {
		standing: (given, options) => {
			const layout = standing(given, options);
			// (what the page says of the rule when the columns that stood are described: the round has taken the cut away)
			return { ...layout, measure: (how = {}) => {
				if (!how.read && layout.stood() > 0) cut = quote.hasAttribute(MARKS.cut);
				return layout.measure(how);
			} };
		},
	});
	assert.equal(seen.length, 1, 'the round was misread once');
	assert.equal(cut, false, 'and took the cut away');
	assert.equal(quote.hasAttribute(MARKS.cut), true, 'the page made afresh has it again');
	assert.deepEqual([asked, issuesOf(view), 'unsound' in result], [[[false, true]], [], false], 'a mark that moves nothing asks for no settle more');
	assert.equal(comparable(view.doc), sound.page);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
	// (the mark was written under columns that stayed up: they rest once more before the page is described)
	assert.deepEqual(view.standing.log.slice(-5), ['read 1', 'rest 1', 'again 1', 'plain 1', 'end 1'], view.standing.log.join(', '));
});

test('a sheet number told of a layout that stayed up and not true of the page made afresh has the page settled once more, nothing staying up', () => {
	const sound = settledOnce();
	const view = paperView(PAGE);
	// (while columns have stayed up, the second heading is read a sheet further on than it stands)
	const two = view.doc.getElementById('two');
	const { asked, standing } = staying(view, { api: (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el === two ? 1 : 0) }) });
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.deepEqual(asked, [[false, true], [true, false]]);
	assert.deepEqual(issuesOf(view), [['told-not-true', 'warn', { sheets: 7 }, 1]]);
	const [told] = stepsOf(view, 'told');
	assert.deepEqual([told.changed, told.numbers], [0, false]);
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.checked, step.fresh, step.told]), [[true, true, false]], 'the layouts said the same; what was told of one was not true');
	assert.deepEqual(numbers(view), ['1', '3', '5']);
	assert.deepEqual(factsOf(result), factsOf(sound.first), 'the result is a settle\'s whose layouts all rested');
	assert.equal(comparable(view.doc), sound.page);
	assert.equal(ctx.ledger.size, sound.size);
});

test('a heading that stands alone at its sheet\'s foot on the page made afresh, and was not given room, has the page settled once more', () => {
	// A page whose first heading stands at the foot of sheet 1 before a quotation that begins on sheet 2: a settle gives
	// it room below, and it goes over. Here the rounds are kept from it as rounds that had read it otherwise on columns
	// that stayed up would be (the mark of a heading no room can help, set by hand and gone when those columns are described).
	const page = [{ p: 11 }, { h2: 'one' }, { quote: [{ p: 6 }] }, { p: 8 }, { h2: 'two' }, { p: 4 }, { end: true }];
	const sound = settledOnce(page);
	assert.equal(sound.view.doc.getElementById('one').style.getPropertyValue(MARKS.needProperty), '18px', 'the page has a heading to give room to');
	const view = paperView(page);
	const heading = view.doc.getElementById('one');
	const { asked, standing } = staying(view, {
		misread: (n, at) => {
			if (!at.read && at.stood > 0) heading.removeAttribute(MARKS.needNo);
			return null;
		},
	});
	const ctx = view.enter();
	heading.setAttribute(MARKS.needNo, '');
	const result = count(view, ctx, { standing });
	assert.deepEqual(asked, [[false, true], [true, false]]);
	assert.deepEqual(issuesOf(view), [['told-not-true', 'warn', { sheets: 3 }, 1]]);
	const [told] = stepsOf(view, 'told');
	assert.deepEqual([told.changed, told.numbers, told.marks.map((one) => one.mark)], [1, true, [MARKS.need]]);
	// (the page that reading changed is not compared with the page that stood: it is settled once more for what was told)
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.checked, step.fresh, step.told]), [[true, true, false]]);
	assert.equal(heading.style.getPropertyValue(MARKS.needProperty), '18px');
	assert.equal(comparable(view.doc), sound.page);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
});

/** The columns as paginate.js lets them stay: through a change of any box, not through one of the page's root (the spaces' tokens stand there). */
const notTheRoot = (view) => (nodes) => !nodes.includes(view.doc.documentElement);

/** What each round of a view's numberings read: true for columns that had stayed up through a change (`met`: by measure, from 1). */
const roundsMet = (view, met) => whysOf(view).flatMap((why, k) => (why === 'number' ? [met[k + 1] > 0] : []));

test('what a numbering told of columns that stayed up is held against the page also where a later step made the columns afresh: true, nothing more happens', () => {
	// settle.js > toldTrue: "Asked where the numbering ended firm and either the layout that stands at the settle's end
	// stayed up, or the numbering's last round read one that had". The tries of smaller spaces (0.92 and 0.85, in vain)
	// write on the root and take it back: the page's end finds columns at rest, and nothing says of them that they stayed.
	const sound = settledOnce();
	const view = paperView(PAGE);
	const met = [];
	const { asked, standing } = staying(view, { takes: notTheRoot(view), tells: (m, { n, stood }) => { met[n] = stood; return m; } });
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.deepEqual(roundsMet(view, met).slice(0, 2), [false, true], 'the numbering of the page that stands: its last round read columns that had stayed up, its first did not');
	assert.deepEqual(whysOf(view).slice(-3), ['last', 'told', 'final'], 'no columns that stayed are described: none stand');
	assert.deepEqual(stepsOf(view, 'told'), [{ sheets: 7, changed: 0, numbers: true, marks: [] }]);
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.changes > 0, step.checked, step.fresh, 'told' in step]), [[true, false, true, false]]);
	assert.deepEqual([asked, issuesOf(view), 'unsound' in result], [[[false, true]], [], false]);
	assert.equal(result.measures, whysOf(view).length, 'one settle: the check is one measure of it');
	assert.deepEqual(factsOf(result), factsOf(sound.first));
	assert.equal(comparable(view.doc), sound.page);
	assert.equal(ctx.ledger.size, sound.size);
});

test('and where it is not true of the page made afresh, the page is settled once more with nothing staying up, said once', () => {
	// (as the test above, but that the second heading is read a sheet further on than it stands while columns have stayed up)
	const sound = settledOnce();
	const view = paperView(PAGE);
	const two = view.doc.getElementById('two');
	const { asked, standing } = staying(view, { takes: notTheRoot(view), api: (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el === two ? 1 : 0) }) });
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.deepEqual(asked, [[false, true], [true, false]]);
	assert.deepEqual(issuesOf(view), [['told-not-true', 'warn', { sheets: 7 }, 1]]);
	assert.deepEqual(stepsOf(view, 'told').map((step) => [step.changed, step.numbers]), [[0, false]], 'the settle made once more is not asked: nothing stayed up');
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.checked, step.fresh, step.told]), [[false, true, false]], 'nothing else was held against the page');
	assert.deepEqual(numbers(view), ['1', '3', '5'], 'the contents list says the sheets the headings stand on');
	assert.equal('unsound' in result, false);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
	assert.equal(comparable(view.doc), sound.page);
	assert.equal(ctx.ledger.size, sound.size);
});

test('whatever is misread in columns that stayed up, the contents\' numbers are true of the page the settle ends on', () => {
	// "WHAT IS HELD SO IS THE NUMBERING: the contents' numbers ...". On each of forty pages one block is read shorter or taller than it
	// is, from the first round of a numbering that reads columns that stayed up, as long as columns stay up: by every look and every round
	const lot = lots(7);
	const seen = { misread: 0, numbers: 0, wrong: 0, more: 0 };
	for (let page = 1; page <= 40; page += 1) {
		const blocks = blocksByLot(lot);
		const which = lot.one(blocks.flatMap((block, k) => (block.p || block.pic ? [k] : [])));
		const [name, by] = blocks[which].p ? ['data-lines', lot.from(1, 6)] : ['data-high', 10 * lot.from(1, 6)];
		const off = by * lot.one([-1, 1]);
		const view = paperView(blocks);
		let lies = 0;
		const { asked, standing } = staying(view, { misread: (n, { read, stood }) => {
			if (!read || stood === 0) return null;
			lies += 1;
			const el = view.block(which);
			const was = el.getAttribute(name);
			el.setAttribute(name, String(Math.max(1, Number(was) + off)));
			return () => el.setAttribute(name, was);
		} });
		const result = count(view, view.enter(), { standing });
		// (what the reader sees: every number in the contents, and the sheet its heading starts on in a layout made for the asking)
		const slots = view.doc.querySelectorAll('.pe-toc-page');
		const made = view.made();
		const sheets = slots.map((slot) => made[view.text.children.findIndex((el) => el.id === slot.getAttribute('data-pe-page'))].split(' ')[1].split(':')[0]);
		const what = `page ${page}, block ${which} read ${off} off: ${JSON.stringify(blocks)}`;
		assert.deepEqual(slots.map((slot) => slot.textContent), sheets, what);
		assert.deepEqual([result.exact, result.converged], [true, true], what);
		seen.misread += lies > 0 ? 1 : 0;
		seen.numbers += slots.length;
		seen.wrong += stepsOf(view, 'told').filter((step) => !step.numbers).length;
		seen.more += asked.length - 1;
	}
	// (so much was held; and on several of these pages a number that was told was not true, and the page was settled once more for it)
	assert.ok(seen.misread >= 35 && seen.numbers >= 80 && seen.wrong >= 4 && seen.more >= seen.wrong, JSON.stringify(seen));
});

// THE CODE DOES NOT KEEP THIS. The header of settle.js: "WHAT IS HELD SO IS THE NUMBERING: the contents' numbers and the marks of
// breaks.js". A heading that a round reads below its sheet's head loses the mark that takes its rule away and is barred from it for
// good (data-pe-top-no: breaks.js > writeBreaks). The page made afresh has the heading at the head; read as a round reads it, it asks
// for no mark, since the heading is barred: toldTrue answers true, nothing is said, and the heading prints its rule right under the
// running head's. (The room that a round gave a heading which was not alone stays so too.)
test('a heading that opens its sheet has no rule over it also where one round read it further down, in columns that stayed up', {
	todo: 'settle.js > toldTrue reads the page made afresh as a round would with the marks as they are: a heading barred by a round that misread the page asks for nothing',
}, () => {
	// (fifteen lines to 390 px, and the heading opens the second sheet. The numbering's second round is the first to read columns that
	// stayed up; it reads seventeen lines, two of them on the second sheet, and the heading under them)
	const blocks = [{ p: 15 }, { h2: 'one' }, { p: 17 }];
	const sound = settledOnce(blocks);
	assert.equal(sound.view.block(1).getAttribute(MARKS.top), '');
	const view = paperView(blocks);
	let misreads = 0;
	const { standing } = staying(view, { misread: (n, { stood }) => {
		if (stood === 0 || misreads > 0) return null;
		misreads += 1;
		view.block(0).setAttribute('data-lines', '17');
		return () => view.block(0).setAttribute('data-lines', '15');
	} });
	count(view, view.enter(), { standing });
	assert.deepEqual([misreads, whysOf(view).slice(0, 3)], [1, ['holes', 'number', 'number']]);
	assert.equal(view.made().find((line) => line.startsWith('h2')), 'h2 2:0-30');
	assert.equal(view.block(1).getAttribute(MARKS.top), '');
	assert.equal(comparable(view.doc), sound.page);
});

test('a numbering whose last round read columns made afresh is not asked about, whatever its rounds before had read: the check costs a layout', () => {
	// settle.js > numberSheets: "stood: the round that read last read a layout that had stayed up through a change".
	// The picture misses sheet 1 by 24 px (it would stand from 304 to 424) and is drawn smaller for it: a change of the picture alone, and
	// the only kind the columns stay up through here. The first round reads them so; the numbers it writes have them made afresh.
	const page = [{ p: 2 }, { h2: 'one' }, { p: 4 }, { pic: 120 }, { p: 10 }, { h2: 'two' }, { p: 4 }];
	const sound = settledOnce(page);
	const view = paperView(page);
	const met = [];
	const { asked, standing } = staying(view, { takes: (nodes) => nodes.every((node) => node.localName === 'img'), tells: (m, { n, stood }) => { met[n] = stood; return m; } });
	const result = count(view, view.enter(), { standing });
	assert.deepEqual(roundsMet(view, met), [true, false], 'the first round read columns that had stayed up, the last did not');
	assert.deepEqual([stepsOf(view, 'told'), whysOf(view).slice(-2)], [[], ['last', 'final']], 'no measure for the check');
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.changes > 0, step.checked, step.fresh]), [[true, false, true]]);
	assert.deepEqual([asked, issuesOf(view)], [[[false, true]], []]);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
	assert.equal(comparable(view.doc), sound.page);
});

test('one change that the columns stayed up through before the numbering\'s last round is reason enough to ask', () => {
	// (No numbers here, and one mark: fifteen lines to 390 px, and the heading opens the second sheet. The picture has no room under
	// the twelve lines there at any size it may have: its hole stays, and the tries of smaller spaces make the columns afresh.)
	const view = paperView([{ p: 15 }, { h2: 'one' }, { p: 12 }, { pic: 256 }, { p: 5 }]);
	const met = [];
	const { asked, standing } = staying(view, { takes: notTheRoot(view), tells: (m, { n, stood }) => { met[n] = stood; return m; } });
	count(view, view.enter({ toc: 'off' }), { standing });
	assert.deepEqual(whysOf(view).slice(0, 3).map((why, k) => [why, met[k + 1]]), [['holes', 0], ['number', 0], ['number', 1]]);
	assert.deepEqual(whysOf(view).slice(-2), ['told', 'final']);
	assert.equal(whysOf(view).includes('stood'), false, 'no columns that stayed are described: none stand at the end');
	assert.deepEqual([stepsOf(view, 'told').map((step) => [step.changed, step.numbers]), asked, issuesOf(view)], [[[0, true]], [[false, true]], []]);
});

test('columns that stay up only after the numbering are reason enough: the page is described as it stood, made afresh, and what was told is held against it', () => {
	const sound = settledOnce();
	const looked = whysOf(sound.view).indexOf('last') + 1;
	const view = paperView(PAGE);
	const met = [];
	// (every change rests the columns until the last sheet is first looked at, and none after that)
	const { asked, standing } = staying(view, { takes: (nodes, n) => n >= looked, tells: (m, { n, stood }) => { met[n] = stood; return m; } });
	const result = count(view, view.enter(), { standing });
	assert.deepEqual(roundsMet(view, met).slice(0, 2), [false, false], 'the numbering of the page that stands read columns made afresh');
	assert.deepEqual(whysOf(view).slice(-3), ['stood', 'told', 'final']);
	assert.deepEqual(stepsOf(view, 'told').map((step) => [step.changed, step.numbers]), [[0, true]]);
	assert.deepEqual([asked, issuesOf(view)], [[[false, true]], []]);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
});

test('the step `told` says the time of the check alone: its measure less what making the columns afresh took in it, the measure\'s own where the columns stood, never under nothing', () => {
	// settle.js > toldTrue: "The step `told` says the time of the check itself, which is the reading: where the layout made
	// afresh falls into its measure, that layout's time is the measure's own step's"
	const dry = paperView(PAGE);
	count(dry, dry.enter(), { standing: staying(dry, { takes: notTheRoot(dry) }).standing });
	const nth = whysOf(dry).indexOf('told') + 1;
	assert.ok(nth > 0);
	for (const [name, ms, laid, expected] of [
		// (4.1 + 2.2 + 30.4 = 36.7, and 42 - 36.7 = 5.3)
		['made afresh for it: less the probe, the walk and the columns', 42, { probe: 4.1, walk: 2.2, columns: 30.4, whole: true }, 5.3],
		['a part that is not told took nothing', 42, { columns: 30.5, whole: false }, 11.5],
		['no part told at all', 42, { whole: false }, 42],
		['columns another measure had read before it: nothing was made', 12.4, null, 12.4],
		['columns that stayed up through a change: the whole measure is the reading, whatever is told of them', 12.4, { stood: true, look: 3.1, probe: 1, walk: 1, columns: 1 }, 12.4],
		// (each part is a figure of its own, rounded to a tenth: their sum can pass the measure's)
		['the parts a tenth more than the whole', 36.6, { probe: 4.1, walk: 2.2, columns: 30.4, whole: true }, 0],
		// (0.3 - 0.1 is a hair under 0.2 in these sums)
		['to the nearest tenth', 0.3, { columns: 0.1, whole: true }, 0.2],
	]) {
		const view = paperView(PAGE);
		const { asked, standing } = staying(view, { takes: notTheRoot(view), tells: (m, { n }) => (n === nth ? { ...m, ms, ...(laid ? { laid } : {}) } : m) });
		count(view, view.enter(), { standing });
		const said = view.log.read().steps;
		assert.deepEqual(said.filter((step) => step.name === 'told').map((step) => step.ms), [expected], name);
		assert.equal(said.find((step) => step.data && step.data.why === 'told').ms, ms, `${name}: the measure's own step says the whole`);
		assert.deepEqual([asked, issuesOf(view)], [[[false, true]], []], name);
	}
});

// (Restated: such a settle was the count's last word, with the issue `settle-not-converged`. A layout the browser
// made from the one before may be what kept the numbering from ending; with nothing staying up it may end. So
// the page is settled once more, as for the settle's other three reasons: settle.js > settleWith, `adrift`.)
test('a numbering that did not end firm while columns stayed up is not held against the page, there is no page its numbers are known to be true of: the page is settled once more with nothing staying up, and says so', () => {
	const sound = settledOnce();
	const view = paperView(PAGE);
	const two = view.doc.getElementById('two');
	let asks = 0;
	// (while columns have stayed up the second heading is read on its sheet and on the next by turns: the rounds run out)
	const { asked, standing } = staying(view, { api: (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el === two ? (asks += 1) % 2 : 0) }) });
	const result = count(view, view.enter(), { standing });
	assert.deepEqual(asked, [[false, true], [true, false]], 'a second settle, every walk whole, nothing staying up');
	assert.equal(result.converged, true, 'which ends firm');
	assert.equal('unsound' in result, false);
	assert.deepEqual(stepsOf(view, 'told'), [], 'the numbering that ran out is held against no page');
	assert.deepEqual(issuesOf(view).map(([code, level]) => [code, level]), [['not-firm-stood', 'warn']], 'the first settle is not called unsettled: the second is the count');
	assert.equal(comparable(view.doc), sound.page);
	assert.deepEqual(factsOf(result), factsOf(sound.first));
});

test('a numbering that does not end firm with nothing staying up is the count, and says so: it is not settled again', () => {
	const view = paperView(PAGE);
	const two = view.doc.getElementById('two');
	let asks = 0;
	// (the same turns, read off layouts that all rested: no layout made from another is there to blame)
	const turns = (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el === two ? (asks += 1) % 2 : 0) });
	const asked = [];
	const standing = (ctx, options) => {
		asked.push([options.whole, options.stand]);
		const layout = view.standing(ctx, options);
		return { ...layout, measure: ({ read } = {}) => layout.measure({ read: read ? (given) => read(turns(given)) : read }) };
	};
	const result = count(view, view.enter(), { standing, stand: false });
	assert.equal(result.converged, false);
	assert.equal(asked.length, 1, 'one settle');
	assert.deepEqual(stepsOf(view, 'told'), []);
	assert.deepEqual(issuesOf(view).map(([code]) => code), ['settle-not-converged']);
});

/** A layout on which the second heading is read on its sheet and on the next by turns, stayed up or not: no numbering ends on it. */
function byTurns(view, stays) {
	const two = view.doc.getElementById('two');
	let asks = 0;
	const turns = (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el === two ? (asks += 1) % 2 : 0) });
	return (ctx, options) => {
		const layout = stays(ctx, options);
		return { ...layout, measure: ({ read } = {}) => layout.measure({ read: read && ((given) => read(turns(given))) }) };
	};
}

test('where the settle made once more does not end firm either, it is the count and says so itself, once: there is no third', () => {
	// settle.js > settleWith: "a numbering adrift is settled once more before anything is said of it: the settle that
	// follows says it, if it must"
	const view = paperView(PAGE);
	const { asked, standing } = staying(view);
	const result = count(view, view.enter(), { standing: byTurns(view, standing) });
	assert.deepEqual(asked, [[false, true], [true, false]]);
	assert.deepEqual([result.converged, 'unsound' in result], [false, false]);
	assert.deepEqual(issuesOf(view), [
		['not-firm-stood', 'warn', { sheets: 7 }, 1],
		['settle-not-converged', 'warn', { rounds: result.rounds, sheets: 7 }, 1],
	]);
	assert.deepEqual(stepsOf(view, 'told'), [], 'and nothing is held against a page no numbers are known to be true of');
});

test('one change that columns stayed up through is enough for that, and columns that might have stayed and never did are no reason', () => {
	const settledWith = (takes) => {
		const view = paperView(PAGE);
		const { asked, standing } = staying(view, { takes });
		const result = count(view, view.enter(), { standing: byTurns(view, standing) });
		return { asked, converged: result.converged, said: issuesOf(view).map(([code, , , times]) => [code, times]), stood: stepsOf(view, 'stood').map((step) => step.changes) };
	};
	let taken = 0;
	assert.deepEqual(settledWith(() => (taken += 1) === 1), {
		asked: [[false, true], [true, false]], converged: false, said: [['not-firm-stood', 1], ['settle-not-converged', 1]], stood: [1],
	});
	assert.deepEqual(settledWith(() => false), {
		asked: [[false, true]], converged: false, said: [['settle-not-converged', 1]], stood: [],
	}, 'the count is what it was before columns could stay');
});

test('a settle that fails after columns stayed up is not made once more: the count is an estimate and says why, and nothing is said of its numbering', () => {
	const view = paperView(PAGE);
	const { asked, standing } = staying(view, { tells: (m, { stood }) => {
		if (stood > 3) throw new Error('no answer');
		return m;
	} });
	const result = count(view, view.enter(), { standing });
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.changes > 3, step.checked, step.fresh]), [[true, false, true]], 'columns had stayed up');
	assert.deepEqual([asked, result.exact, result.converged, 'unsound' in result], [[[false, true]], false, false, false]);
	assert.deepEqual(issuesOf(view).map(([code, level, data]) => [code, level, data.message]), [['failed:measure', 'error', 'no answer']]);
});

/** One settle of PAGE whose columns stay up through every change and whose `back`-th measure from its end (0: the last) fails: { why, asked, result, view }. */
function failingAtTheEnd(back) {
	const dry = paperView(PAGE);
	count(dry, dry.enter(), { standing: staying(dry).standing });
	const whys = whysOf(dry);
	const nth = whys.length - back;
	const view = paperView(PAGE);
	let n = 0;
	const { asked, standing } = staying(view, { tells: (m) => {
		n += 1;
		if (n === nth) throw new Error('no answer');
		return m;
	} });
	const result = count(view, view.enter(), { standing });
	return { why: whys[nth - 1], asked, result, view };
}

test('where the page as it stood cannot be described at the settle\'s end, the settle ends as any whose measure fails', () => {
	const { why, asked, result, view } = failingAtTheEnd(2);
	assert.equal(why, 'stood');
	assert.deepEqual([asked, result.exact, result.converged], [[[false, true]], false, false]);
	assert.deepEqual(issuesOf(view), [['failed:measure', 'error', { why, message: 'no answer' }, 1]]);
});

// THE CODE DOES NOT KEEP THIS. The header of settle.js: "A measure that fails ends the measuring: the issue `failed:measure` is logged and
// the count is the estimate, with `exact: false`"; and toldTrue: "a measure that failed has said so itself, and the settle ends as one whose
// measure failed". Where one of the two measures after the page as it stood was described fails, there is no description to hold against it,
// and that is taken for one that differs: `stood-not-fresh` is logged, which nothing found, and the page is settled a second time, whole. (That
// settle's count is exact, so no reader gets a wrong page: a settle's time, and an issue that says what was not seen.)
test('and so it does where the check of what the numbering told fails, or the description after it', {
	todo: 'settle.js > settleWith: `fresh` is false where the last description could not be made, and the page is settled once more as if it stood otherwise',
}, () => {
	const ends = [1, 0].map(failingAtTheEnd);
	assert.deepEqual(ends.map(({ why }) => why), ['told', 'final']);
	assert.deepEqual(ends.map(({ view }) => issuesOf(view).map(([code]) => code)), [['failed:measure'], ['failed:measure']]);
	assert.deepEqual(ends.map(({ asked, result }) => [asked.length, result.exact]), [[1, false], [1, false]]);
});

test('a page that is unsound for two reasons at once is settled once more, once, and one reason is told: that of the page before that of its numbering', () => {
	const view = paperView(PAGE);
	const two = view.doc.getElementById('two');
	let asks = 0;
	const { asked, standing } = staying(view, { apart: true, api: (given) => ({ ...given, textSheetOf: (el) => given.textSheetOf(el) + (el === two ? (asks += 1) % 2 : 0) }) });
	const result = count(view, view.enter(), { standing });
	assert.deepEqual(asked, [[false, true], [true, false]]);
	assert.deepEqual(issuesOf(view).map(([code, , , times]) => [code, times]), [['stood-not-fresh', 1]]);
	assert.deepEqual([result.converged, 'unsound' in result], [true, false]);
});

test('where the layout that stayed up does not say what one made afresh says, the page is settled once more with nothing staying up, and says so', () => {
	const sound = settledOnce();
	const view = paperView(PAGE);
	const { asked, standing } = staying(view, { apart: true });
	const ctx = view.enter();
	const result = count(view, ctx, { standing });
	assert.deepEqual(asked, [[false, true], [true, false]]);
	assert.deepEqual(issuesOf(view), [['stood-not-fresh', 'warn', { sheets: 7 }, 1]]);
	assert.deepEqual(factsOf(result), factsOf(sound.first), 'the result is a settle\'s whose layouts all rested');
	assert.deepEqual([result.measures, result.layouts, 'unsound' in result], [sound.first.measures, sound.first.layouts, false]);
	assert.deepEqual(stepsOf(view, 'stood').map((step) => [step.checked, step.fresh]), [[true, false]], 'the first settle said so; the second let nothing stay');
	assert.deepEqual(numbers(view), ['1', '3', '5']);
	assert.equal(comparable(view.doc), sound.page);
	assert.equal(ctx.ledger.size, sound.size);
});

/** A settle of PAGE whose columns stay up, described by `says(m, stood)` in place of m, as they stood and made afresh: was it made once more? */
function madeOnceMore(says) {
	const view = paperView(PAGE);
	const { asked, standing } = staying(view, { tells: (m, { read, stood }) => (read ? m : says(m, stood > 0)) });
	count(view, view.enter(), { standing });
	const codes = issuesOf(view).map(([code]) => code);
	assert.deepEqual(stepsOf(view, 'stood').map((step) => step.checked), [true], 'the columns that stood were described');
	assert.deepEqual([asked, codes], codes.length ? [[[false, true], [true, false]], ['stood-not-fresh']] : [[[false, true]], []]);
	return codes.length > 0;
}

/** One item of a list changed: `change(item)` in its place. */
const but = (list, at, change) => list.map((one, k) => (k === at ? change(one) : one));

test('the page as it stood is the page made afresh where nothing in the two is half a px apart: a sheet\'s use, how far down a block stands, how tall it is', () => {
	// settle.js > SAME_PX: "Two descriptions of one page say the same where nothing in them is this far apart, in px"
	const told = {
		'how far a sheet is used': (m, px) => ({ ...m, perSheet: but(m.perSheet, 1, (sheet) => ({ ...sheet, used: px })) }),
		'how far down a block stands': (m, px) => ({ ...m, blocks: but(m.blocks, 4, (block) => ({ ...block, y: px })) }),
		'how tall a block is': (m, px) => ({ ...m, blocks: but(m.blocks, 4, (block) => ({ ...block, h: px })) }),
	};
	for (const [what, says] of Object.entries(told)) {
		for (const [stands, afresh, same] of [
			[10, 10, true],
			[10, 10.49, true], [10.49, 10, true],
			[10, 10.51, false], [10.51, 10, false],
			[10, 10.5, false],
			// (Held as whole px, as it was: 10.49 and 10.51 are 0.02 apart and were 10 and 11; 10.51 and 11.49 are nearly
			// a px apart and were both 11; 10.4 and 10.95, 0.55 apart, are another page either way.)
			[10.49, 10.51, true], [10.51, 11.49, false], [10.4, 10.95, false],
		]) assert.equal(madeOnceMore((m, stood) => says(m, stood ? stands : afresh)), !same, `${what}: ${stands} as it stood, ${afresh} made afresh`);
	}
});

test('a block that runs on over a sheet\'s edge reaches the foot afresh and may end at its last line where it stood: no other page', () => {
	// settle.js > sameLayout > A BLOCK THAT RUNS ON. The made-up page's first sheet is told to end in a block that goes
	// on to the second: its piece ends `gap` px above the foot, and the block is that much less tall for it.
	let facts = null;
	const runsOn = (m, gap, { spans = 2, more = 0 } = {}) => {
		const page = m.perSheet[0];
		const H = page.used + page.free;
		facts = facts || { n: page.n, last: page.last, blocks: m.blocks.length };
		return {
			...m,
			perSheet: but(m.perSheet, 0, (sheet) => ({ ...sheet, used: H - gap, free: gap })),
			blocks: but(m.blocks, page.last, (block) => ({ ...block, spans, h: 600 - gap + more })),
		};
	};
	for (const [what, stands, afresh, same] of [
		['a piece that ends 1.9 px above the foot where it stood, at the foot afresh', [1.9], [0], true],
		['a whole row above the foot', [13.2], [0], true],
		['the other way round', [0], [1.9], true],
		['at the foot in both', [0], [0], true],
		['above the foot in both, as far', [7], [7], true],
		['the block itself is 0.6 px taller afresh, its piece at the foot in both', [0], [0, { more: 0.6 }], false],
		['its piece ends above the foot, and the block is 0.6 px taller afresh beyond that', [1.9], [0, { more: 0.6 }], false],
		['and 0.4 px taller is the same page still', [1.9], [0, { more: 0.4 }], true],
		// (a sheet whose last block ends on it is used as far as that block reaches: nothing is forgiven there)
		['a block that ends on its sheet, the sheet used 1.9 px less where it stood', [1.9, { spans: 1 }], [0, { spans: 1 }], false],
		['a block that runs on in one description only', [1.9], [0, { spans: 1 }], false],
		['and in the other only', [1.9, { spans: 1 }], [0], false],
	]) assert.equal(madeOnceMore((m, stood) => runsOn(m, ...(stood ? stands : afresh))), !same, what);
	// (the made-up page tells its sheets by number and each sheet's last block, as paginate.js > describe does)
	assert.ok(facts && facts.n === 1 && Number.isInteger(facts.last) && facts.last < facts.blocks - 1, JSON.stringify(facts));
});

test('a page of another number of sheets or of blocks, or with a block on another sheet, is never the same page, however near the rest is', () => {
	const next = (block) => ({ ...block, sheet: block.sheet + 1 });
	for (const [what, change] of [
		['a sheet less is told of', (m) => ({ ...m, perSheet: m.perSheet.slice(0, -1) })],
		['a sheet more is told of', (m) => ({ ...m, perSheet: [...m.perSheet, m.perSheet.at(-1)] })],
		['a sheet more is counted', (m) => ({ ...m, sheets: m.sheets + 1 })],
		['a block less', (m) => ({ ...m, blocks: m.blocks.slice(0, -1) })],
		['a block more', (m) => ({ ...m, blocks: [...m.blocks, m.blocks.at(-1)] })],
		['a block on the next sheet, as far down and as tall', (m) => ({ ...m, blocks: but(m.blocks, 4, next) })],
		['the last block on the next sheet', (m) => ({ ...m, blocks: but(m.blocks, m.blocks.length - 1, next) })],
	]) assert.equal(madeOnceMore((m, stood) => (stood ? change(m) : m)), true, what);
	// (a layout that describes no blocks is held to its sheets)
	assert.equal(madeOnceMore((m) => ({ ...m, blocks: undefined })), false);
	assert.equal(madeOnceMore((m, stood) => ({ ...m, blocks: undefined, ...(stood ? { perSheet: m.perSheet.slice(0, -1) } : {}) })), true);
});

test('a settle told never to let a layout stay up (stand: false) asks that of every layout it makes', () => {
	const view = paperView(PAGE);
	const { asked, standing } = staying(view);
	const result = count(view, view.enter(), { standing, stand: false });
	assert.deepEqual([asked, stepsOf(view, 'stood'), result.converged], [[[false, false]], [], true]);
});

test('the measurer: audit() is true where the layout cannot say or need not (none yet, at rest, failed, ended, one without audit()), and otherwise what the layout says, a throw counting as no', () => {
	const view = paperView([{ p: 3 }]);
	const measuring = (audit) => {
		const ctx = view.enter();
		const answers = [];
		const standing = (one, options) => {
			const layout = view.standing(one, options);
			return audit ? { ...layout, audit: () => { answers.push(1); return audit(); } } : layout;
		};
		const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
		return { ctx, state, answers, measureOnce: measurer(ctx, { standing }, state) };
	};
	for (const [name, audit, expected] of [
		['true', () => true, true], ['false', () => false, false], ['no answer', () => undefined, true],
		['a throw', () => { throw new Error('cannot tell'); }, false],
	]) {
		const { ctx, answers, measureOnce } = measuring(audit);
		assert.equal(measureOnce.audit(), true, `${name}: no layout was made yet`);
		measureOnce('read', () => 1);
		assert.equal(measureOnce.audit(), expected, name);
		assert.equal(answers.length, 1, name);
		ctx.ledger.attr(view.doc.body, 'data-change', name);
		assert.equal(measureOnce.audit(), true, `${name}: the columns are at rest`);
		measureOnce('again', () => 2);
		assert.equal(measureOnce.audit(), expected, name);
		measureOnce.done();
		assert.equal(measureOnce.audit(), true, `${name}: the layout has ended`);
		assert.equal(answers.length, 2, `${name}: it was asked only while it stood`);
	}
	const { measureOnce: plain } = measuring(null);
	plain('read', () => 1);
	assert.equal(plain.audit(), true, 'a layout that has no audit()');
	plain.done();
	const { measureOnce: failing, answers } = measuring(() => false);
	failing('read', () => { throw new Error('no answer'); });
	assert.equal(failing.audit(), true, 'a measure failed: the count is an estimate, and nothing is gained by another');
	assert.equal(answers.length, 0);
	assert.deepEqual(view.log.read().issues.map((issue) => issue.data.why), ['read'], 'what an audit throws is not an issue of its own');
});

test('the measurer: what the columns took (laid) and how heads are repeated (heads) are in a measure\'s step where the measure says so, and in no other', () => {
	const view = paperView([{ p: 3 }]);
	const ctx = view.enter();
	const laid = { probe: 1.5, walk: 2, columns: 3.5, whole: true };
	const answers = [{ sheets: 3, shrink: 1, ms: 7, heads: 'browser', laid }, { sheets: 3, shrink: 1, ms: 0.4, heads: 'browser' }, { sheets: 4, shrink: 1.1, ms: 2, laid: { ...laid, whole: false } }, { sheets: 4, shrink: 1.1, ms: 0 }];
	const standing = () => ({ measure: () => answers.shift(), end() {} });
	const measureOnce = measurer(ctx, { standing }, { measures: 0, layouts: 0, failed: null, rounds: 0 });
	for (const why of ['first', 'second', 'third', 'fourth']) measureOnce(why);
	measureOnce.done();
	assert.deepEqual(view.log.read().steps.map(({ name, ms, data }) => [name, ms, data]), [
		['measure#1', 7, { why: 'first', sheets: 3, shrink: 1, heads: 'browser', laid }],
		['measure#2', 0.4, { why: 'second', sheets: 3, shrink: 1, heads: 'browser' }],
		['measure#3', 2, { why: 'third', sheets: 4, shrink: 1.1, laid: { ...laid, whole: false } }],
		['measure#4', 0, { why: 'fourth', sheets: 4, shrink: 1.1 }],
	]);
});

// ---------------------------------------------------------------- pieces on landscape sheets

/** A page with two tables, each of which the reader can turn to a landscape sheet, and the first one's name. */
const TABLES = [{ p: 4 }, { h2: 'one' }, { p: 5 }, { table: 6 }, { p: 9 }, { h2: 'two' }, { p: 8 }, { table: 4 }, { p: 5 }];
const TABLE = '#one/table[1]';
const OTHER = '#two/table[1]';

/** The tables that stand on a landscape sheet now, by their place in TABLES. */
const turnedNow = (view) => [3, 7].filter((at) => view.block(at).closest('.pe-land'));

test('a piece turned to a landscape sheet is made again on it, in a sheet of its own as before; two choices of pieces are two pages; leaving gives the page back', () => {
	const view = paperView(TABLES);
	const rest = comparable(view.doc);
	const settled = (turned) => {
		const ctx = view.enter({ turned });
		const result = count(view, ctx);
		const seen = { result: factsOf(result), page: comparable(view.doc), tables: turnedNow(view) };
		ctx.ledger.restore();
		assert.equal(comparable(view.doc), rest);
		return { again: result.again === true, ...seen };
	};
	const choices = [[TABLE], [OTHER], [TABLE, OTHER], []];
	const first = choices.map(settled);
	assert.deepEqual(first.map(({ again, tables, result }) => [again, tables, result.turned]), [[false, [3], [TABLE]], [false, [7], [OTHER]], [false, [3, 7], [TABLE, OTHER]], [false, [], []]]);
	const second = choices.map(settled);
	assert.deepEqual(second.map(({ again }) => again), [true, true, true, true]);
	second.forEach((one, at) => {
		assert.deepEqual(one.result, first[at].result);
		assert.equal(one.page, first[at].page);
		assert.deepEqual(one.tables, first[at].tables);
	});
	assert.deepEqual(issuesOf(view), []);
});

/**
 * A reader at the turn button of the first table, as the preview does it (Preview.jsx turnPiece): press() takes the
 * list the next count is given from what the last settle left (piecesOf, handOf), and returns which tables then stand
 * on a landscape sheet and whether the button reads as pressed.
 */
function atTheButton() {
	const view = paperView(TABLES);
	let ctx = null;
	const settled = (options) => {
		if (ctx) ctx.ledger.restore();
		ctx = view.enter(options, { studio: true });
		return count(view, ctx);
	};
	settled({});
	const piece = () => piecesOf(ctx).find((one) => one.name === TABLE);
	const press = () => {
		const { again = false } = settled({ turned: toggled(handOf(ctx), piece(), ctx.options.wide) });
		return { turned: turnedNow(view), pressed: piece().turned, again };
	};
	return { view, press, ctx: () => ctx, settled };
}

test('a piece turned, turned back and turned once more stands on its landscape sheet each time it is turned', () => {
	const { press } = atTheButton();
	const presses = [press(), press(), press()];
	assert.deepEqual(presses.map((one) => one.turned), [[3], [], [3]]);
	assert.deepEqual(presses.map((one) => one.again), [false, true, true], 'turned back, the page is the one of its opening, made again; the third press is the first made again');
});

test('the button of a turned piece is pressed when its sheet is made again, and turns the piece back', () => {
	const { press } = atTheButton();
	const presses = [press(), press(), press(), press(), press(), press()];
	assert.deepEqual(presses.map((one) => one.turned), [[3], [], [3], [], [3], []], 'each press turns it over');
	assert.deepEqual(presses.map((one) => one.pressed), [true, false, true, false, true, false]);
});

test('a stay whose page is made again knows its wide pieces: the facts the options step reads are told by every settle', () => {
	const view = paperView(TABLES);
	const stay = view.enter({ turned: [TABLE] });
	count(view, stay);
	const told = stay.facts.landscape;
	assert.deepEqual([told.namedPages, told.pieces, told.turned], [true, 2, [TABLE]]);
	stay.ledger.restore();
	const later = view.enter({ turned: [TABLE] });
	assert.equal(count(view, later).again, true);
	assert.deepEqual(later.facts.landscape, told);
});

test('a page opened again without a choice of its own has the pieces the reader turned in between: they are remembered for the session', () => {
	const { view, press, settled } = atTheButton();
	press();
	assert.deepEqual(JSON.parse(view.win.sessionStorage.getItem('pe-turned')), { '/docs/sample': [TABLE] });
	const opened = settled({});
	assert.deepEqual(opened.turned, [TABLE], 'the list is the session\'s where the options give none');
	assert.deepEqual(turnedNow(view), [3]);
});

test('and a piece turned back since the first opening stays upright when the page is opened again', () => {
	const view = paperView(TABLES);
	view.win.sessionStorage.setItem('pe-turned', JSON.stringify({ '/docs/sample': [TABLE] }));
	const settled = (options) => {
		const ctx = view.enter(options);
		const { turned } = count(view, ctx);
		ctx.ledger.restore();
		return turned;
	};
	assert.deepEqual(settled({}), [TABLE], 'turned in an earlier page view');
	assert.deepEqual(settled({ turned: [] }), [], 'turned back: the page is forgotten');
	assert.equal(view.win.sessionStorage.getItem('pe-turned'), '{}');
	assert.deepEqual(settled({}), []);
});

test('a list of turned pieces the options give is remembered for the session whether the page is settled afresh or made again', () => {
	const { view, press } = atTheButton();
	const remembered = () => JSON.parse(view.win.sessionStorage.getItem('pe-turned') || '{}');
	press();
	assert.deepEqual(remembered(), { '/docs/sample': [TABLE] });
	press();
	assert.deepEqual(remembered(), {});
	press();
	assert.deepEqual(turnedNow(view), [3]);
	assert.deepEqual(remembered(), { '/docs/sample': [TABLE] });
});

/** What the session remembers of turned pieces, or null; remember() sets the sample page's list. */
const remembered = (view) => JSON.parse(view.win.sessionStorage.getItem('pe-turned') || 'null');
const remember = (view, list) => view.win.sessionStorage.setItem('pe-turned', JSON.stringify({ '/docs/sample': list }));

test('the list of turned pieces in the options, in the session, in both, and changed between two settles: the options\' counts and is remembered, the session\'s counts where they give none, and each list is a page of its own', () => {
	// settle.js, SETTLED AGAIN: "the same pieces turned by the reader, whether the options name them or the session
	// remembers them"; landscape.js > askedOf: "the option's list when it holds one, else the one remembered"
	const view = paperView(TABLES);
	let ctx = null;
	/** One settle: with `options` in a stay of its own, without them once more in the stay there is. */
	const settled = (options) => {
		if (options) {
			if (ctx) ctx.ledger.restore();
			ctx = view.enter(options);
		}
		const { again = false, turned } = count(view, ctx);
		assert.deepEqual(handOf(ctx), turned);
		assert.deepEqual(ctx.facts.landscape.turned, turned);
		assert.deepEqual(piecesOf(ctx).filter((piece) => piece.turned).map((piece) => piece.name), turned);
		return { again, turned, session: remembered(view) };
	};
	const only = (name) => ({ '/docs/sample': [name] });
	remember(view, [OTHER]);
	assert.deepEqual(settled({ turned: [TABLE] }), { again: false, turned: [TABLE], session: only(TABLE) }, 'in both: the options\'');
	remember(view, [OTHER]);
	assert.deepEqual(settled(), { again: true, turned: [TABLE], session: only(TABLE) }, 'another one remembered in between: made again, and the options\' remembered again');
	assert.deepEqual(settled({}), { again: true, turned: [TABLE], session: only(TABLE) }, 'none in the options: the session\'s, which is the page made before');
	remember(view, [OTHER]);
	assert.deepEqual(settled(), { again: false, turned: [OTHER], session: only(OTHER) }, 'the session\'s changed within a stay');
	remember(view, [TABLE]);
	assert.deepEqual(settled(), { again: true, turned: [TABLE], session: only(TABLE) }, 'and changed back');
	view.win.sessionStorage.removeItem('pe-turned');
	assert.deepEqual(settled(), { again: false, turned: [], session: null }, 'and forgotten');
	remember(view, [TABLE]);
	assert.deepEqual(settled({ turned: [] }), { again: true, turned: [], session: {} }, 'an empty list in the options is a list: nothing is turned, and the page is forgotten');
	assert.deepEqual(issuesOf(view), []);
});

test('a name in the session\'s list that finds no piece any more does not have the page found out a second time', () => {
	// settle.js, SETTLED AGAIN: "is not found out a second time". (A page a table was taken from since the reader turned it.)
	const view = paperView(TABLES);
	remember(view, [TABLE, '#gone/table[1]']);
	const ctx = view.enter();
	assert.deepEqual(count(view, ctx).turned, [TABLE]);
	assert.deepEqual(remembered(view), { '/docs/sample': [TABLE] });
	const second = count(view, ctx);
	assert.deepEqual([second.again, second.measures], [true, 2]);
});

test('the same pieces turned in another order are the same page', () => {
	// settle.js, SETTLED AGAIN: "the same pieces turned by the reader"
	const { view, settled, ctx } = atTheButton();
	const press = (name) => settled({ turned: toggled(handOf(ctx()), piecesOf(ctx()).find((one) => one.name === name), ctx().options.wide) });
	press(TABLE);
	press(OTHER);
	const both = comparable(view.doc);
	press(TABLE);
	const last = press(TABLE);
	assert.deepEqual(turnedNow(view), [3, 7]);
	assert.equal(comparable(view.doc), both, 'it is the page there was');
	assert.deepEqual([last.again, last.measures], [true, 2]);
});

test('the wide pieces told of a page made again are the elements that stand on it', () => {
	// landscape.js, THE CONTRACT: "the preview's buttons and the options step then read the page that stands, not the settle before it"
	const view = paperView(TABLES);
	const stay = view.enter();
	count(view, stay);
	stay.ledger.restore();
	const old = view.block(7);
	const drawn = view.text.insertBefore(old.cloneNode(true), old);
	view.text.removeChild(old);
	const later = view.enter();
	const { again = false } = count(view, later);
	const piece = piecesOf(later).find((one) => one.name === OTHER);
	assert.equal(piece.el.isConnected, true, `${again ? 'made again' : 'settled afresh'}: the table told of stands on the page`);
	assertSame(piece.el, drawn);
});

// ---------------------------------------------------------------- a change that cannot be made where the note says

test('a page whose blocks stand elsewhere than the notes say is settled afresh, as one whose nodes are gone', () => {
	const blocks = [{ quote: [{ p: 2 }] }, { p: 4 }, { h2: 'one' }, { table: 6 }, { p: 9 }];
	const turned = ['#one/table[1]'];
	const move = (view) => view.block(0).appendChild(view.block(2));
	const { view, ctx } = settledOnce(blocks, { turned });
	// (the heading goes with its table into the unit, which was put in before it; the page then draws it elsewhere)
	ctx.ledger.restore();
	move(view);
	view.article.offsetWidth = SHEET.W;
	const later = view.enter({ turned });
	const second = count(view, later);
	assert.deepEqual(issuesOf(view), []);
	assert.equal(second.exact, true);
	assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [false]);
	const twin = paperView(blocks);
	move(twin);
	const only = count(twin, twin.enter({ turned }));
	assert.deepEqual(factsOf(second), factsOf(only));
	assert.equal(comparable(view.doc), comparable(twin.doc));
});
