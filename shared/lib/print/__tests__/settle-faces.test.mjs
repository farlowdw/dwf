/**
 * settle-faces.test.mjs: when a settle looks for the faces of the page (its font files) that are on their way, and
 * what it does with them (../measure/settle.js > measurer > facesLook, and the end of settle()). "Looked up here,
 * right after the reading, while the layout stands, and nowhere later: the layout's end takes the print rules back, a
 * browser makes every face of the document anew as it does, and until the next layout the document's list shows none
 * on its way." The settle then keeps no notes of itself, and the edition is told (ctx.onWay), which hears when they
 * come.
 *
 * HOW IT IS MADE UP
 *   The page is one of t2-paper.mjs, which has a small layout of its own. faced() gives it a set of faces that does as
 *   a browser's does: whether a face is on its way is asked of the test at every look, with what stands at that
 *   moment. The order of things is the layout's own log, with every look at the faces written into it.
 *
 * HOW TO CHANGE IT
 *   A new moment at which a settle looks for the faces: a case in the test of the order, and one with a face that is
 *   on its way at that moment alone. What such a settle's notes would have done is in standin-notes.test.mjs, and
 *   what the edition does once a face has come is in standin-count.test.mjs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { faceName, facesLoading } from '../faces.js';
import { createEngine } from '../lifecycle.js';
import { measurer, settle } from '../measure/settle.js';
import { assertSame } from './fakeDom.mjs';
import { comparable, factsOf, issuesOf, paperView, stepsOf } from './t2-paper.mjs';

/** A page of seven sheets on which a settle writes sheet numbers, a cut rule and a heading's mark (settle-again.test.mjs). */
const PAGE = [
	{ p: 6 }, { h2: 'one' }, { p: 9 }, { pic: 150 }, { p: 12 }, { h2: 'two' }, { p: 8 }, { box: 8 }, { p: 10 },
	{ h2: 'three' }, { p: 14 }, { quote: [{ p: 5 }, { pic: 160 }] }, { p: 10 }, { end: true },
];

/** What the log says of a settle that kept no notes for that reason. */
const NOT_KEPT = Object.freeze({ kept: false, why: 'a face was on its way' });

/**
 * A page with one face of its own, 'Mono 400', in its document's list. `onWay({ up, measure, whole })` answers at every
 * look whether that face is on its way: `up` is true while a layout stands (its columns, at rest they are gone),
 * `measure` is the number of the measure read last in this page's life, `whole` is true in a settle made once more
 * with every walk whole; where it is not on its way the list shows it as one that nothing has asked for, as a
 * browser's does. Returns the view of t2-paper.mjs with
 *   standing          its layout, watched
 *   face              the face; face.comes() and face.fails() settle its file, for good
 *   order             the layout's log, with 'look' for a look at the faces under it and 'late look' for one without
 */
function faced(onWay = ({ up }) => up) {
	const view = paperView(PAGE);
	const order = view.standing.log;
	const now = { up: false, measure: 0, whole: false };
	let ended = null;
	let keep = null;
	let lose = null;
	const face = {
		family: '"Mono"', weight: '400', style: 'normal',
		loaded: new Promise((resolve, reject) => { keep = resolve; lose = reject; }),
		get status() {
			return ended || (onWay({ ...now }) ? 'loading' : 'unloaded');
		},
		comes() {
			ended = 'loaded';
			keep(face);
			return face.loaded;
		},
		fails() {
			ended = 'error';
			lose(new Error('no such file'));
			return face.loaded.catch(() => {});
		},
	};
	view.doc.fonts = {
		forEach(visit) {
			order.push(now.up ? 'look' : 'late look');
			visit({ family: '"Text"', weight: '400', style: 'normal', status: 'loaded', loaded: Promise.resolve() });
			visit(face);
		},
	};
	const standing = (ctx, options) => {
		const layout = view.standing(ctx, options);
		now.up = true;
		now.whole = options.whole === true;
		const goes = (away) => () => {
			away();
			now.up = false;
		};
		return {
			...layout,
			measure(how) {
				now.measure += 1;
				return layout.measure(how);
			},
			up() {
				layout.up();
				now.up = true;
			},
			rest: goes(layout.rest),
			end: goes(layout.end),
			keep(boxes, write) {
				const more = layout.keep(boxes, write);
				const kept = ctx.cache.get('measure:shown');
				kept.undo = goes(kept.undo);
				return more;
			},
		};
	};
	return { ...view, standing, face, order };
}

/** One stay in the edition with one settle in it: its result, the page it left, and what the edition was told of faces. */
function stay(view, { deps = {}, onWay = null, options = {} } = {}) {
	const told = [];
	const ctx = view.enter(options);
	ctx.onWay = (faces) => {
		told.push(faces);
		if (onWay) onWay(faces);
	};
	const result = settle(ctx, { standing: view.standing, ...deps });
	const page = comparable(view.doc);
	if (ctx.cache.get('measure:shown')) ctx.cache.get('measure:shown').undo();
	ctx.ledger.restore();
	return { result, page, told, again: result.again === true };
}

/** What a settle of the page comes to where no face is ever on its way. */
const PLAIN = stay(faced(() => false));

test('a face that the document names only while a measure\'s layout stands leaves no notes, and the edition is told of it at every measure', () => {
	assert.ok(PLAIN.result.converged && PLAIN.result.exact && PLAIN.result.measures > 2);
	for (const show of [false, true]) {
		const view = faced();
		const first = stay(view, { deps: { show } });
		assert.deepEqual(facesLoading(view.doc), [], 'once the layout is gone the list names none');
		assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT], `show: ${show}`);
		assert.equal(first.told.length, first.result.measures);
		for (const faces of first.told) {
			assert.equal(faces.length, 1, 'the faces on their way, and no other');
			assertSame(faces[0], view.face);
		}
		assert.equal(first.page, PLAIN.page, 'the settle itself is as good as any');
		if (!show) assert.deepEqual(factsOf(first.result), factsOf(PLAIN.result));
		assert.deepEqual(issuesOf(view), []);

		// (nothing is held against the next settle: with the face there its notes are kept, and serve)
		view.face.comes();
		const second = stay(view);
		assert.deepEqual([second.again, second.told.length], [false, 0], 'settled afresh');
		assert.equal(stepsOf(view, 'again-kept').length, 1);
		assert.equal(stay(view).again, true);
	}
});

test('of several faces on their way the edition is told of every one, at every measure', () => {
	const view = faced();
	const { forEach } = view.doc.fonts;
	const second = { family: '"Serif"', weight: '700', style: 'italic', status: 'loading', loaded: new Promise(() => {}) };
	view.doc.fonts = {
		forEach(visit) {
			forEach(visit);
			visit(second);
		},
	};
	const { result, told } = stay(view);
	assert.equal(told.length, result.measures);
	for (const faces of told) assert.deepEqual(faces.map(faceName), ['Mono 400 normal', 'Serif 700 italic']);
});

test('the faces are looked up once for every measure, right after it is read and before its layout goes, and once more as the settle ends', () => {
	const view = faced(() => false);
	const { result } = stay(view);
	const { order } = view;
	const measured = order.flatMap((line, at) => (/^(read|plain) /.test(line) ? [at] : []));
	assert.equal(measured.length, result.measures);
	for (const at of measured) assert.equal(order[at + 1], 'look', order.slice(Math.max(0, at - 2), at + 3).join(', '));
	assert.equal(order.filter((line) => line === 'look').length, measured.length, 'at no other time while a layout stands');
	assert.ok(order.some((line) => line.startsWith('rest ')), 'layouts went between the measures');
	assert.equal(order.at(-1), 'late look');
	assert.equal(order.filter((line) => line === 'late look').length, 1);
});

test('where a reader changes the page the look comes first: its change has the layout taken away', () => {
	const view = faced();
	const told = [];
	const ctx = view.enter();
	ctx.onWay = (faces) => told.push(faces.length);
	const faces = { onWay: false };
	const measureOnce = measurer(ctx, { standing: view.standing, faces }, { measures: 0, layouts: 0, failed: null, rounds: 0 });
	measureOnce('changed', () => ctx.ledger.attr(view.block(1), 'data-pe-mark', '1'));
	assert.deepEqual(view.order, ['up 1', 'read 1', 'look', 'rest 1']);
	assert.deepEqual([faces.onWay, told], [true, [1]]);
	measureOnce.done();
	ctx.ledger.restore();
});

test('one measure of many with a face on its way is enough, whichever it is', () => {
	assert.equal(PLAIN.told.length, 0);
	for (let nth = 1; nth <= PLAIN.result.measures; nth += 1) {
		const view = faced(({ up, measure }) => up && measure === nth);
		const { told } = stay(view);
		assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT], `measure ${nth} of ${PLAIN.result.measures}`);
		assert.equal(told.length, 1);
	}
});

test('a face that is on its way only as the settle ends, its last layout gone, counts as well', () => {
	// ("Asked of every measure as it was read, measurer > facesLook, and once more here.")
	const view = faced(({ up, measure }) => !up && measure === PLAIN.result.measures);
	const { told } = stay(view);
	assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT]);
	assert.equal(told.length, 0, 'no measure went by its stand-in, and the edition asks for itself when the settle has ended');
	assert.equal(stay(view).again, false);
});

test('with none on its way at any measure or at the end the notes are kept as before, and nobody is told', () => {
	const pages = {
		'nothing asked for it': () => faced(() => false),
		'it is there': () => {
			const view = faced();
			view.face.comes();
			return view;
		},
		'its file failed': () => {
			const view = faced();
			view.face.fails();
			return view;
		},
		'the document tells of no faces': () => {
			const view = faced();
			view.doc.fonts = undefined;
			return view;
		},
	};
	for (const [name, make] of Object.entries(pages)) {
		const view = make();
		const first = stay(view);
		assert.deepEqual([first.told.length, stepsOf(view, 'again-kept')], [0, []], name);
		const second = stay(view);
		assert.deepEqual([second.again, second.told.length], [true, 0], name);
		assert.equal(second.page, first.page, name);
	}
});

test('a list of faces that cannot be read, and an edition that cannot be told or does not listen, cost the settle nothing', () => {
	// ("Never throws.")
	const failing = (when) => {
		const view = faced(({ up }) => up);
		const { forEach } = view.doc.fonts;
		view.doc.fonts.forEach = (visit) => {
			forEach(visit);
			if (view.order.at(-1) === when) throw new Error('the faces cannot be read');
		};
		return view;
	};
	const same = (view, how, name) => {
		const { result, page } = stay(view, how);
		assert.deepEqual(factsOf(result), factsOf(PLAIN.result), name);
		assert.equal(page, PLAIN.page, name);
		assert.deepEqual(issuesOf(view), [], name);
	};
	const never = failing('look');
	same(never, {}, 'while a layout stands');
	assert.deepEqual(stepsOf(never, 'again-kept'), [], 'a list that cannot be read names none');
	const late = failing('late look');
	same(late, {}, 'as the settle ends');
	assert.deepEqual(stepsOf(late, 'again-kept'), [NOT_KEPT], 'what the measures saw holds');

	const deaf = faced();
	same(deaf, { onWay: () => { throw new Error('not now'); } }, 'the edition throws');
	assert.deepEqual(stepsOf(deaf, 'again-kept'), [NOT_KEPT], 'and the settle knows all the same');

	for (const onWay of [undefined, null, 'no function']) {
		const view = faced();
		const ctx = view.enter();
		ctx.onWay = onWay;
		assert.deepEqual(factsOf(settle(ctx, { standing: view.standing })), factsOf(PLAIN.result), String(onWay));
		assert.deepEqual([issuesOf(view), stepsOf(view, 'again-kept')], [[], [NOT_KEPT]], String(onWay));
	}
});

test('a settle made once more from the start is one settle for the faces: on its way in the first of the two alone, in the second alone, or in neither', () => {
	const run = (onWay) => {
		const view = faced(onWay);
		// (a layout whose walk is not whole says so, and the settle is made once more, every walk whole)
		const standing = (ctx, options) => ({ ...view.standing(ctx, options), audit: () => options.whole === true });
		const first = stay(view, { deps: { standing } });
		assert.deepEqual(issuesOf(view).map(([code]) => code), ['walk-not-whole']);
		assert.equal(first.page, PLAIN.page);
		return [first.told.length > 0, stepsOf(view, 'again-kept'), stay(view).again];
	};
	assert.deepEqual(run(({ up, whole }) => up && !whole), [true, [NOT_KEPT], false], 'in the first');
	assert.deepEqual(run(({ up, whole }) => up && whole), [true, [NOT_KEPT], false], 'in the second');
	assert.deepEqual(run(() => false), [false, [], true], 'in neither');
});

test('a page made again from its notes looks for the faces too: the edition is told, and the notes that serve are not lost', () => {
	let late = false;
	const view = faced(({ up }) => up && late);
	assert.equal(stay(view).told.length, 0);
	late = true;
	const second = stay(view);
	assert.equal(second.again, true);
	assert.ok(second.result.measures > 0);
	assert.equal(second.told.length, second.result.measures);
	assert.equal(second.page, PLAIN.page);
	assert.deepEqual(stepsOf(view, 'again-kept'), []);
	assert.equal(stay(view).again, true, 'and serve the next one');
});

// ---------------------------------------------------------------- in the edition

/** An edition on a page of faced(), counted by the real settle over the page's own layout; nothing else of the engine's is on it. */
function editionOn(view) {
	const engine = createEngine(view.win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture: [] },
		settle: (ctx, deps) => settle(ctx, { ...deps, standing: view.standing }),
		afterEnter() {},
		beforeCount: () => null,
		afterCount() {},
		unshow() {},
	});
	return engine.setPage({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false });
}

test('in the edition: a face that only a measure saw on its way is heard when it comes, and the next count is made anew; one whose file fails leaves the count as it stands', async () => {
	// ("right after a layout is taken away the list names no face loaded and none on its way": asked of the list, the
	//  count found that nothing had come)
	for (const [ending, anew] of [['comes', true], ['fails', false]]) {
		const view = faced();
		const edition = editionOn(view);
		edition.enter();
		const first = edition.count();
		assert.equal(first.exact, true);
		assert.deepEqual(facesLoading(view.doc), []);
		assert.equal(edition.count(), first, 'the count stands while the file is on its way');
		await view.face[ending]();
		await Promise.resolve();
		const second = edition.count();
		assert.equal(second !== first, anew, ending);
		assert.equal(edition.count(), second, 'and one more finds nothing new');
		assert.deepEqual(edition.log.read().issues.filter((issue) => issue.severity === 'error'), []);
		edition.exit();
	}
});
