/**
 * told-again.test.mjs: what a settle told the log of the page's last sheet and of its spaces (the steps `last-sheet` and
 * `spaces`, ../measure/lastsheet.js), kept with its notes and given to whoever logs a count that is made from them
 * (../measure/settle.js > toldBefore). A page made again from the notes is asked nothing a second time, so without that the
 * report of such a count said nothing of a list in two columns or of a page drawn from smaller spaces. Held here, in whole
 * settles of pages with a small layout of their own (t2-paper.mjs): what is kept is what was told, all of it, in its order;
 * each state of the page has its own; a settle that takes the place of another leaves nothing of that one. That a count
 * writes it into the log, marked as told again, is in lifecycle.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/told-again.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A step more that says why the page stands as it does: its name in TELLING (../measure/settle.js), and a page here whose
 *   settle tells it. The pages are small ones of settle-again.test.mjs and settle-again-holes.test.mjs, which reckon their px;
 *   where a limit was changed on purpose and one of them ends otherwise, the first test says what it tells now.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { settle, toldBefore } from '../measure/settle.js';
import { comparable, issuesOf, paperView, stepsOf } from './t2-paper.mjs';

/** One settle of a stay in a view, over the view's own layout unless `deps` brings another. */
const count = (view, ctx, deps = {}) => settle(ctx, { standing: view.standing, ...deps });

/** A page of seven sheets whose last holds little: with nine lines in its last text a picture gives for them, with ten the picture has too little to give and the spaces are tried in vain. */
const longPage = (last) => [
	{ p: 6 }, { h2: 'one' }, { p: 9 }, { pic: 150 }, { p: 12 }, { h2: 'two' }, { p: 8 }, { box: 8 }, { p: 10 },
	{ h2: 'three' }, { p: 14 }, { quote: [{ p: 5 }, { pic: 160 }] }, { p: last }, { end: true },
];

/** The place of the last text on it. */
const LAST = 12;

/** Pages whose settle tells something: of the last sheet alone, saved or not; of the spaces, and then of the last sheet of the page they gave. */
const TELLING = {
	'saved by a picture': longPage(9),
	'not saved': longPage(10),
	'kept from smaller spaces, then saved by a picture': [{ pic: 201 }, { pic: 186 }, { end: true }],
	'kept from smaller spaces, then not saved': [{ pic: 90 }, { p: 3 }, { pic: 245 }, { end: true }],
};

/** What a view's log holds of the two steps, in the order they were told: [{ name, data }]. `from`: the steps before it are left out. */
function toldIn(view, from = 0) {
	return view.log.read().steps.slice(from).filter(({ name }) => name === 'last-sheet' || name === 'spaces').map(({ name, data }) => ({ name, data }));
}

/** Whether a page's last sheet was saved, and its spaces kept, as the steps say it: for a look at what a page tells. */
const short = (told) => told.map(({ name, data }) => `${name} ${data.saved ?? data.kept}`);

test('a page made again from a settle\'s notes has all that this settle told of its last sheet and its spaces, in its order, and tells none of it by itself', () => {
	const seen = [];
	for (const [name, blocks] of Object.entries(TELLING)) {
		const view = paperView(blocks);
		const ctx = view.enter();
		assert.deepEqual(toldBefore(ctx), [], 'nothing was settled yet');
		count(view, ctx);
		const told = toldIn(view);
		const page = comparable(view.doc);
		for (let time = 0; time < 3; time += 1) {
			const from = view.log.read().steps.length;
			assert.equal(count(view, ctx).again, true, name);
			assert.deepEqual(toldBefore(ctx), told, name);
			assert.deepEqual(toldIn(view, from), [], 'the settle itself found nothing out, and says nothing');
		}
		assert.equal(comparable(view.doc), page);
		assert.deepEqual(issuesOf(view), []);
		seen.push(short(told));
	}
	assert.deepEqual(seen, [['last-sheet true'], ['last-sheet false'], ['spaces 0.85', 'last-sheet true'], ['spaces 0.85', 'last-sheet false']], 'the pages tell what they are here for');
});

test('a page whose settle told nothing of either has nothing to tell again', () => {
	const view = paperView([{ p: 3 }, { p: 5 }]);
	const ctx = view.enter();
	count(view, ctx);
	assert.equal(count(view, ctx).again, true);
	assert.deepEqual([toldIn(view), toldBefore(ctx)], [[], []]);
});

test('in a later stay, and under another tone or ink, it is what the first settle told', () => {
	const view = paperView(TELLING['kept from smaller spaces, then saved by a picture']);
	const first = view.enter();
	count(view, first);
	const told = toldIn(view);
	first.ledger.restore();
	for (const options of [{}, { tone: 'dark' }, { ink: 'gray' }, { tone: 'dark', ink: 'gray' }, {}]) {
		const later = view.enter(options);
		assert.equal(count(view, later).again, true, JSON.stringify(options));
		assert.deepEqual(toldBefore(later), told, JSON.stringify(options));
		later.ledger.restore();
	}
	assert.deepEqual(toldIn(view), told, 'told once');
});

test('of two states settled in turn each has what its own settle told, whichever was settled last', () => {
	const view = paperView(TELLING['kept from smaller spaces, then saved by a picture']);
	const states = [{}, { holes: 'off' }].map((options) => {
		const from = view.log.read().steps.length;
		const ctx = view.enter(options);
		count(view, ctx);
		ctx.ledger.restore();
		return { options, told: toldIn(view, from) };
	});
	assert.deepEqual(states.map(({ told }) => short(told)), [['spaces 0.85', 'last-sheet true'], []], 'with its holes left as they are the page is asked nothing');
	for (const { options, told } of [...states, ...states.toReversed(), ...states]) {
		const ctx = view.enter(options);
		assert.equal(count(view, ctx).again, true, JSON.stringify(options));
		assert.deepEqual(toldBefore(ctx), told, JSON.stringify(options));
		ctx.ledger.restore();
	}
});

test('a page that is not as it was is settled afresh: what that settle told is what is kept, and nothing of the one before it', () => {
	const view = paperView(longPage(10));
	const ctx = view.enter();
	count(view, ctx);
	assert.deepEqual(short(toldIn(view)), ['last-sheet false']);
	view.block(LAST).setAttribute('data-lines', '8');
	const from = view.log.read().steps.length;
	assert.equal('again' in count(view, ctx), false, 'the last text is two lines shorter');
	const told = toldIn(view, from);
	assert.deepEqual(short(told), ['last-sheet true']);
	assert.equal(count(view, ctx).again, true);
	assert.deepEqual(toldBefore(ctx), told);
});

test('of a settle that was made once more with every walk whole, what the second told is kept, once', () => {
	const sound = paperView(longPage(9));
	count(sound, sound.enter());
	const view = paperView(longPage(9));
	const ctx = view.enter();
	// (a layout whose audit says no until every walk is whole, as in settle-again.test.mjs)
	const standing = (one, options) => ({ ...view.standing(one, options), audit: () => options.whole === true });
	count(view, ctx, { standing });
	assert.deepEqual(issuesOf(view).map(([code]) => code), ['walk-not-whole']);
	assert.deepEqual(short(toldIn(view)), ['last-sheet true', 'last-sheet true'], 'both told the log');
	assert.equal(count(view, ctx).again, true);
	assert.deepEqual(toldBefore(ctx), toldIn(sound));
});

test('a settle that is not to be made again keeps nothing to tell, and a log that cannot be read costs the settle nothing', () => {
	const view = paperView(longPage(9));
	const ctx = view.enter();
	count(view, ctx, { again: false });
	assert.deepEqual([stepsOf(view, 'last-sheet').length, toldBefore(ctx)], [1, []]);
	ctx.ledger.restore();

	const deaf = paperView(longPage(9));
	const stay = deaf.enter();
	const { read, ...writers } = stay.log;
	stay.log = writers;
	const first = count(deaf, stay);
	const second = count(deaf, stay);
	assert.deepEqual([typeof read, first.sheets, second.sheets, second.again], ['function', 6, 6, true]);
	assert.deepEqual(toldBefore(stay), []);
});
