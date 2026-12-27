/**
 * standin-notes.test.mjs: what a settle keeps of itself when it ended with a face of the page (a font file) on its
 * way (../measure/settle.js > settle): nothing. "A settle that ends with a face of the page on its way went by the
 * widths of the family that stands in for it. Its notes make the same page again once the face is there, wherever
 * every block ends on the px it did." So the next settle of the same page is a whole one, and the log says why.
 *
 * HOW IT IS MADE UP
 *   The page is one of t2-paper.mjs, which has a small layout of its own; no block of it moves when a face comes. That
 *   is the case that counts here: the check of a page made again compares where the blocks stand, and would see
 *   nothing. The first tests drive settle() itself, the last ones the whole edition (../lifecycle.js) with the real
 *   settle in it. When a settle looks for the faces, and what it does with them, is settle-faces.test.mjs's.
 *
 * HOW TO CHANGE IT
 *   Another reason for a settle to keep no notes: a test like the first, with the word the log has for it. What makes
 *   the count itself be made anew is in standin-count.test.mjs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../lifecycle.js';
import { settle } from '../measure/settle.js';
import { comparable, factsOf, issuesOf, paperView, stepsOf } from './t2-paper.mjs';

/** A page of seven sheets on which a settle writes sheet numbers, a cut rule and a heading's mark (settle-again.test.mjs). */
const PAGE = [
	{ p: 6 }, { h2: 'one' }, { p: 9 }, { pic: 150 }, { p: 12 }, { h2: 'two' }, { p: 8 }, { box: 8 }, { p: 10 },
	{ h2: 'three' }, { p: 14 }, { quote: [{ p: 5 }, { pic: 160 }] }, { p: 10 }, { end: true },
];

/** What the log says of a settle that kept no notes for that reason. */
const NOT_KEPT = Object.freeze({ kept: false, why: 'a face was on its way' });

/** Gives a page its set of faces, one for each status, as a browser lists them; returns them. comes(): the file is there. */
function facesIn(doc, ...statuses) {
	const faces = statuses.map((status, at) => {
		let keep = null;
		const face = { family: '"Mono"', weight: String(400 + 100 * at), style: 'normal', status, loaded: new Promise((resolve) => { keep = resolve; }) };
		face.comes = () => {
			face.status = 'loaded';
			keep(face);
			return face.loaded;
		};
		return face;
	});
	doc.fonts = { forEach: (visit) => faces.forEach((face) => visit(face)) };
	return faces;
}

/** One stay in the edition with one settle in it: its result, and the page it left. */
function stay(view, options = {}, deps = {}) {
	const ctx = view.enter(options);
	const result = settle(ctx, { standing: view.standing, ...deps });
	const page = comparable(view.doc);
	ctx.ledger.restore();
	return { result, page, again: result.again === true };
}

test('a settle that ends with a face on its way keeps no notes and says so; the next settles of the same page are whole ones, until one ends with every face there: that one is kept', () => {
	const view = paperView(PAGE);
	const [face] = facesIn(view.doc, 'loading');
	const first = stay(view);
	assert.equal(first.result.converged && first.result.exact, true, 'the settle itself is as good as any');
	assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT]);

	const second = stay(view);
	assert.equal(second.again, false, 'found out afresh');
	assert.deepEqual(stepsOf(view, 'again'), [], 'and nothing was tried: there were no notes to try');
	assert.deepEqual([second.result.measures, second.result.layouts], [first.result.measures, first.result.layouts], 'all of it');
	assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT, NOT_KEPT], 'the face is on its way still');

	// The face comes, and no block of the page ends on another px for it.
	face.status = 'loaded';
	const third = stay(view);
	assert.equal(third.again, false, 'the first settle with the face there is a first settle');
	assert.equal(third.result.measures, first.result.measures);
	assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT, NOT_KEPT], 'and is kept: no word of the contrary');

	const fourth = stay(view);
	assert.equal(fourth.again, true, 'made again from the third');
	assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [true]);
	assert.deepEqual(factsOf(fourth.result), factsOf(third.result));
	assert.equal(fourth.page, third.page);
	assert.deepEqual(issuesOf(view), []);
});

test('nor do such notes serve the same page under another ink, or with another choice for a kind of thing that it holds none of', () => {
	// (both are made again from the settle that stands where it ended with every face there: settle-key-forms.test.mjs)
	for (const other of [{ ink: 'gray' }, { video: 'card' }]) {
		const none = { details: 0, tabs: 0, animations: 0, videos: 0, documents: 0 };
		const run = (status) => {
			const view = paperView(PAGE);
			const [face] = facesIn(view.doc, status);
			const count = (options) => {
				const ctx = view.enter(options);
				ctx.facts.has = none;
				const result = settle(ctx, { standing: view.standing });
				ctx.ledger.restore();
				return result.again === true;
			};
			count({ ink: 'color' });
			face.status = 'loaded';
			return count({ ink: 'color', ...other });
		};
		assert.deepEqual([run('loaded'), run('loading')], [true, false], JSON.stringify(other));
	}
});

test('with no face on its way the notes are kept as ever: every face there, one that nothing on the page needs, one whose file failed', () => {
	for (const statuses of [[], ['loaded'], ['unloaded'], ['error'], ['loaded', 'unloaded', 'error', 'loaded']]) {
		const view = paperView(PAGE);
		facesIn(view.doc, ...statuses);
		const first = stay(view);
		assert.deepEqual(stepsOf(view, 'again-kept'), [], statuses.join(', '));
		const second = stay(view);
		assert.equal(second.again, true, statuses.join(', '));
		assert.equal(second.page, first.page);
	}
});

test('one face on its way among others that are there is enough', () => {
	const view = paperView(PAGE);
	facesIn(view.doc, 'loaded', 'loading', 'unloaded');
	stay(view);
	assert.equal(stay(view).again, false);
	assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT, NOT_KEPT]);
});

test('notes of a settle that had every face there serve while a face is on its way too, and are not lost for it: what is not kept is what was found out in a stand-in', () => {
	// (the browser makes the faces of a document anew where a stylesheet comes late with one of its own: ../faces.js)
	const view = paperView(PAGE);
	const [face] = facesIn(view.doc, 'loaded');
	const first = stay(view);
	face.status = 'loading';
	const second = stay(view);
	assert.equal(second.again, true, 'the page stands as it was settled: nothing is found out afresh');
	assert.equal(second.page, first.page);
	assert.deepEqual(stepsOf(view, 'again-kept'), [], 'and nothing is said to be thrown away');
	face.status = 'loaded';
	assert.equal(stay(view).again, true);
	assert.deepEqual(stepsOf(view, 'again').map((step) => step.made), [true, true]);
});

test('a page whose document tells of no faces keeps the notes: nobody can say that one was on its way', () => {
	for (const fonts of [undefined, null, {}, { status: 'loading' }]) {
		const view = paperView(PAGE);
		view.doc.fonts = fonts;
		stay(view);
		assert.equal(stay(view).again, true, JSON.stringify(fonts));
		assert.deepEqual(stepsOf(view, 'again-kept'), []);
		assert.deepEqual(issuesOf(view), []);
	}
});

test('a face that the settle\'s own layout calls for is on its way at its end: it is asked about then, and not as the settle begins', () => {
	const view = paperView(PAGE);
	const [face] = facesIn(view.doc, 'unloaded');
	const calling = (ctx, options) => {
		face.status = 'loading';
		return view.standing(ctx, options);
	};
	stay(view, {}, { standing: calling });
	assert.deepEqual(stepsOf(view, 'again-kept'), [NOT_KEPT]);
	face.status = 'loaded';
	assert.equal(stay(view).again, false);
});

test('a settle that keeps nothing for another reason says that reason: a count without a firm end is not firm, face or no face', () => {
	// (no word is lost or put in the place of another: where a face is on its way that is the word, whatever else holds)
	const view = paperView(PAGE);
	const [face] = facesIn(view.doc, 'loaded');
	const loose = (ctx, options) => {
		const layout = view.standing(ctx, options);
		return { ...layout, measure: (how) => ({ ...layout.measure(how), exact: false }) };
	};
	stay(view, {}, { standing: loose });
	assert.equal(stepsOf(view, 'again-kept').length, 1);
	assert.notEqual(stepsOf(view, 'again-kept')[0].why, NOT_KEPT.why);
	face.status = 'loading';
	stay(view, {}, { standing: loose });
	assert.deepEqual(stepsOf(view, 'again-kept')[1], NOT_KEPT);
});

// ---------------------------------------------------------------- in the edition

/** An edition on a page of t2-paper.mjs, counted by the real settle over the page's own layout; nothing else of the engine's is on it. */
function editionOn(blocks) {
	const view = paperView(blocks);
	const engine = createEngine(view.win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture: [] },
		settle: (ctx, deps) => settle(ctx, { ...deps, standing: view.standing }),
		afterEnter() {},
		beforeCount: () => null,
		afterCount() {},
		unshow() {},
	});
	const edition = engine.setPage({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false });
	const steps = (name) => {
		const log = edition.log.read();
		return log.steps.filter((step) => step.run === log.run && step.name === name).map((step) => step.data);
	};
	return { ...view, edition, steps };
}

test('the count made anew once the face has come is a first count: nothing of the one in the stand-in is used, though every block ends where it did; and the next stay is made again from it', async () => {
	const { edition, doc, steps } = editionOn(PAGE);
	const [face] = facesIn(doc, 'loading');
	edition.enter();
	const standIn = edition.count();
	assert.equal(standIn.exact && standIn.converged, true);
	assert.deepEqual(steps('again-kept'), [NOT_KEPT]);

	await face.comes();
	const inFace = edition.count();
	assert.notEqual(inFace, standIn);
	assert.equal('again' in edition.measured, false, 'settled, and not made again');
	assert.deepEqual(steps('again'), [], 'nor tried');
	assert.equal(edition.count(), inFace);
	const { measures } = edition.measured;

	edition.exit();
	edition.enter();
	assert.equal(edition.count().sheets, inFace.sheets);
	assert.equal(edition.measured.again, true);
	assert.ok(edition.measured.measures < measures, 'which is what the notes are for');
	assert.deepEqual(edition.log.read().issues.filter((issue) => issue.severity === 'error'), []);
});

test('a set of faces that cannot be read costs a count nothing', () => {
	// ("A set of faces that cannot be read names none, here as in lifecycle.js: asked bare, what it threw had the
	//  finished settle thrown away as failed, the page rolled back and the count an estimate.")
	const count = (fonts) => {
		const { edition, doc } = editionOn(PAGE);
		doc.fonts = fonts;
		edition.enter();
		const { sheets, exact, converged } = edition.count();
		return { sheets, exact, converged, errors: edition.log.read().issues.filter((issue) => issue.severity === 'error').map((issue) => issue.code) };
	};
	const plain = count(undefined);
	assert.deepEqual([plain.exact, plain.converged, plain.errors], [true, true, []]);
	assert.deepEqual(count({ forEach: () => { throw new Error('no faces to list'); } }), plain);
});
