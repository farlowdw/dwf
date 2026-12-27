/**
 * settle-looks.test.mjs: the looks for holes after the sheets are numbered (../measure/settle.js > settleSteps,
 * lookAgain). The numbers and the heading marks move what follows them, and so does every hole that is closed: a look
 * that closed a hole, or gave a picture its size again, is followed by a numbering, and that by the next look, until
 * one finds nothing to do, HOLE_LOOKS (4) at most. Held here: that a page whose numbering opens a hole, and whose next
 * one opens another, has them all closed in one settle; what the run then tells of its holes; that a page whose
 * numbering opens none pays one look and no more; where the looks end; that a measure that fails among them ends the
 * settle; and the same after the closing lines were set close, where they are made only on a page that has a hole left.
 * Run with `node --test shared/lib/print/__tests__/settle-looks.test.mjs`.
 *
 * THE PAGES (t2-paper.mjs: sheets of 400 px, lines of 20, a picture's margins of 12)
 *   Those of the first test were found by search: there it is the headings' room and the squeezed spaces that move what
 *   follows. The others are worked out by hand, a sheet for each unit: twelve lines (0 to 240) and a picture of 120 px
 *   (252 to 372), under which nothing more fits. Such a page stands still by itself; moving() changes it once a numbering
 *   has come to rest, as a component that draws itself again does: a picture of 160 px goes over to the next sheet and
 *   leaves 160 of 400 px empty, a hole that is closed by drawing it at 0.85 (136 px: 12 px of the foot stay free).
 *
 * HOW TO CHANGE IT
 *   Another number of looks: `LOOKS`, with the reason in the test's own comment. A new step between a look and the next
 *   one: looksOf() tells it by the name its measure has in the log.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { closeHoles } from '../measure/holes.js';
import { settle } from '../measure/settle.js';
import { HOLD } from '../measure/tails.js';
import { blocksByLot, comparable, issuesOf, lots, paperView } from './t2-paper.mjs';

/** HOLE_LOOKS of settle.js, which it does not say: looks after a numbering at the most. */
const LOOKS = 4;

/** One sheet: twelve lines, and a picture with room for 16 px more under it. */
const UNIT = Object.freeze([{ p: 12 }, { pic: 120 }]);

/** The first sheet of such a page: a heading (so that there is a number to write) and twelve lines under it, to 382 px. */
const HEAD = Object.freeze([{ h2: 'one' }, { p: 12 }]);

/** Changes of the block made from blocks[at]: its height, its lines. */
const high = (at, px) => (view) => view.block(at).setAttribute('data-high', px);
const lines = (at, count) => (view) => view.block(at).setAttribute('data-lines', count);
const all = (...changes) => (view) => changes.forEach((change) => change(view));

/**
 * A view's layout under which the page changes by itself: changes[k] is made once the (k + 1)th numbering has come to rest,
 * before anything else is read, and what stands is laid out anew as a browser does at once. `each(view)`, where there is
 * one, may change it before every measure.
 */
function moving(view, changes = [], each = null) {
	let numberings = 0;
	let told = 0; // the steps of the log that were read
	return (ctx, options) => {
		const layout = view.standing(ctx, options);
		const change = (what) => {
			what(view);
			layout.rest();
			layout.up();
		};
		const measure = (asked) => {
			const { steps } = view.log.read();
			for (; told < steps.length; told += 1) {
				const { name, data } = steps[told];
				// (the round of a numbering that changes nothing and writes no number is its last one)
				if (!/^round#/.test(name) || data.changed > 0 || data.numbers > 0) continue;
				numberings += 1;
				if (changes[numberings - 1]) change(changes[numberings - 1]);
			}
			if (each) change(each);
			return layout.measure(asked);
		};
		return { ...layout, measure };
	};
}

/**
 * What the settle did until it came to the page's last sheet, step by step as its log says it: 'look 1/0' a look for holes
 * that closed 1 and left 0 ('look 0/0 +1': and gave 1 picture its size again), 'tails' the last lines of cut listings asked
 * about, 'numbers' a numbering that came to rest, 'end' the closing lines looked at or set close.
 */
function looksOf(view) {
	const said = [];
	for (const { name, data } of view.log.read().steps) {
		if (name === 'holes') said.push(`look ${data.closed.length}/${data.left.length}${data.grown ? ` +${data.grown.length}` : ''}`);
		else if (/^round#/.test(name) && data.changed === 0 && data.numbers === 0) said.push('numbers');
		else if (/^measure#/.test(name) && data.why === 'tails') said.push('tails');
		else if (/^measure#/.test(name) && data.why === 'tighten') said.push('end');
		else if (/^measure#/.test(name) && (data.why === 'last' || data.why === 'final')) break;
	}
	return said;
}

/** One settle of a page of `blocks`: { view, ctx, result, looks }. `more(view)` changes the page before the edition is entered; `changes`, `each`: moving(). */
function settled(blocks, { changes, each, more } = {}) {
	const view = paperView(blocks);
	if (more) more(view);
	const ctx = view.enter();
	const result = settle(ctx, { standing: moving(view, changes, each), again: false });
	return { view, ctx, result, looks: looksOf(view) };
}

/** The report of a look of its own at the page as it stands, with every try before it. (It changes the page where it closes something.) */
function lookAt({ view, ctx }) {
	return closeHoles(ctx, (why, read) => {
		const layout = view.standing(ctx);
		try {
			return layout.measure({ read });
		} finally {
			layout.end();
		}
	}, new Map(), { tries: 0 });
}

/** How many holes such a look closes and leaves: [closed, left]. */
function lookNow(page) {
	const { closed, left } = lookAt(page);
	return [closed.length, left.length];
}

/** What a report tells of the pictures and tables it closed or left: "sheet el". */
const named = (list) => list.map(({ sheet, el }) => `${sheet} ${el}`);

test('holes that a numbering opens, and those that the numbering after closing them opens, are all closed in one settle', () => {
	// settleSteps: "where that look closed one, the sheets are numbered again, which moves what follows once more: asked
	// again, until a look closes nothing". With one look after the numbering, what the numbering after that look opened stayed
	// open: on the first two of these pages.
	for (const [blocks, looks, closed] of [
		// (one after another: the heading's room opens the first; the spaces squeezed for it send the next heading over)
		[[{ p: 3 }, { p: 8 }, { h2: 'one' }, { table: 3 }, { p: 1 }, { pic: 120 }, { p: 2 }, { h2: 'two' }, { table: 8 }, { p: 8 }, { pic: 80 }],
			['look 0/0', 'numbers', 'look 1/0', 'numbers', 'look 1/0', 'numbers', 'look 0/0'], ['2 #two/tr[1]', '3 #two/img[1]']],
		// (one before the numbering and two after it, the same sheet each time; the picture drawn smaller for the first has some of its size again)
		[[{ p: 4 }, { p: 7 }, { h2: 'one' }, { table: 5 }, { p: 5 }, { pic: 185 }, { p: 8 }, { p: 7 }, { h2: 'two' }, { table: 3 }, { p: 7 }, { pic: 83 }],
			['look 1/0', 'numbers', 'look 1/0 +1', 'numbers', 'look 1/0', 'numbers', 'look 0/0'], ['2 #one/img[1]', '2 #one/img[1]', '2 #one/img[1]']],
		// (one, which a single look after the numbering closed as well)
		[[{ p: 4 }, { p: 7 }, { h2: 'one' }, { table: 5 }, { p: 2 }, { pic: 92 }, { p: 6 }], ['look 0/0', 'numbers', 'look 1/0', 'numbers', 'look 0/0'], ['1 #one/tr[1]']],
	]) {
		const page = settled(blocks);
		assert.deepEqual(page.looks, looks);
		assert.deepEqual([named(page.result.holes.closed), page.result.holes.left], [closed, []]);
		assert.deepEqual(lookNow(page), [0, 0], 'nothing is left on the page that stands');
		assert.equal(page.result.converged, true);
	}
});

test('the run tells the holes of the page that stands: how many the first look found, what every look closed, what the last one left', () => {
	// (bothAskings. Two units and a picture of 256 px, which no share of its size a picture may have fits under the lines before
	// it: that hole is found first and left by every look. The numberings open the two others, one after the other)
	const { result, looks, view } = settled([...HEAD, ...UNIT, ...UNIT, { p: 12 }, { pic: 256 }, { p: 5 }], { changes: [high(3, 160), high(5, 160)] });
	assert.deepEqual(looks, ['look 0/1', 'numbers', 'look 1/1', 'numbers', 'look 1/1', 'numbers', 'look 0/1']);
	const { before, closed, left } = result.holes;
	assert.deepEqual([before, named(closed), named(left)], [1, ['2 #one/img[1]', '3 #one/img[2]'], ['4 #one/img[3]']]);
	assert.deepEqual(closed.map(({ empty, scale }) => [empty, scale]), [[0.4, 0.85], [0.4, 0.85]]);
	assert.deepEqual(view.made().slice(4), ['p 2:0-240', 'img 2:252-388', 'p 3:0-240', 'img 3:252-388', 'p 4:0-240', 'img 5:0-256', 'p 5:268-368']);
});

test('whatever a page holds, a look of its own at the page a settle leaves closes nothing, and finds the holes that the settle told as left', () => {
	// "The holes the run tells are then the holes of the page that stands, which is what a try of smaller spaces is judged by."
	const lot = lots(12);
	const seen = { closed: 0, left: 0 };
	for (let page = 1; page <= 60; page += 1) {
		const blocks = blocksByLot(lot);
		const one = settled(blocks);
		const { closed, left } = one.result.holes;
		const now = lookAt(one);
		assert.deepEqual([named(now.closed), named(now.left)], [[], named(left)], `page ${page}: ${JSON.stringify(blocks)}`);
		seen.closed += closed.length;
		seen.left += left.length;
	}
	assert.ok(seen.closed >= 30 && seen.left >= 10, JSON.stringify(seen));
});

test('a page whose numbering opens no hole pays one look after it, and no numbering more', () => {
	// "A look that closes nothing ends the asking, so a page whose numbering opens no hole pays the one look it paid before."
	const { result, view, looks } = settled([...HEAD, ...UNIT, ...UNIT]);
	assert.deepEqual(looks, ['look 0/0', 'numbers', 'look 0/0']);
	assert.deepEqual(view.log.read().steps.filter(({ name }) => /^measure#/.test(name)).map(({ data }) => data.why), ['holes', 'number', 'number', 'holes', 'last', 'final']);
	assert.deepEqual(result.holes, { before: 0, closed: [], left: [] });
	// (nor does one whose holes were closed before the numbering)
	const once = settled([...HEAD, ...UNIT, { p: 12 }, { pic: 160 }, { p: 6 }]);
	assert.deepEqual([once.looks, named(once.result.holes.closed)], [['look 1/0', 'numbers', 'look 0/0'], ['3 #one/img[2]']]);
});

test(`the looks end after ${LOOKS} where each finds one more hole, with a numbering after the last of them`, () => {
	// (six units, and after every numbering the next picture has grown over its sheet)
	const blocks = [...HEAD, ...UNIT, ...UNIT, ...UNIT, ...UNIT, ...UNIT, ...UNIT];
	const grows = [3, 5, 7, 9, 11].map((at) => high(at, 160));
	const page = settled(blocks, { changes: grows });
	assert.deepEqual(page.looks, ['look 0/0', 'numbers', ...Array.from({ length: LOOKS }, () => ['look 1/0', 'numbers']).flat()]);
	assert.deepEqual(named(page.result.holes.closed), ['2 #one/img[1]', '3 #one/img[2]', '4 #one/img[3]', '5 #one/img[4]']);
	assert.equal(page.result.converged, true);
	// (the fifth picture grew when the numbering after the last look was done: its hole is nobody's to close any more)
	assert.deepEqual(lookNow(page), [1, 0]);
	// (one hole less, and the look after the last numbering is the fourth: it finds none)
	const four = settled(blocks, { changes: grows.slice(0, LOOKS - 1) });
	assert.deepEqual(four.looks.slice(-3), ['look 1/0', 'numbers', 'look 0/0']);
	assert.deepEqual([four.looks.filter((one) => /^look/.test(one)).length, lookNow(four)], [1 + LOOKS, [0, 0]]);
});

test('a look that closes nothing and only gives a picture its size again is followed by a numbering and another look', () => {
	// "a picture given its size again moves what follows as a hole closed does". A picture of 180 px under twelve lines is drawn
	// at 0.76 before the numbering (136 of 180 px); then the lines above it are ten, and it stands at 212 with 188 px to the foot
	const blocks = [...HEAD, { p: 12 }, { pic: 180 }, ...UNIT];
	const one = settled(blocks, { changes: [lines(2, 10)] });
	assert.deepEqual(one.looks, ['look 1/0', 'numbers', 'look 0/0 +1', 'numbers', 'look 0/0']);
	assert.deepEqual(one.result.holes.grown.map(({ sheet, el, from }) => [sheet, el, from]), [[2, '#one/img[1]', 0.76]]);
	// (two pictures, one given its size after each numbering: the run tells both)
	const two = settled([...HEAD, { p: 12 }, { pic: 180 }, { p: 12 }, { pic: 180 }, ...UNIT], { changes: [lines(2, 10), lines(4, 10)] });
	assert.deepEqual(two.looks, ['look 2/0', 'numbers', 'look 0/0 +1', 'numbers', 'look 0/0 +1', 'numbers', 'look 0/0']);
	assert.deepEqual([two.result.holes.grown.map(({ el }) => el), two.result.holes.closed.length], [['#one/img[1]', '#one/img[2]'], 2]);
	// (a look that does both is one look: eleven lines, and the picture at 232 has 156 px with the foot's 12 left free, 0.867 of
	// its size; the next sheet's picture has gone over)
	const both = settled([...HEAD, { p: 12 }, { pic: 180 }, ...UNIT, ...UNIT], { changes: [all(lines(2, 11), high(5, 160))] });
	assert.deepEqual(both.looks, ['look 1/0', 'numbers', 'look 1/0 +1', 'numbers', 'look 0/0']);
	assert.deepEqual([named(both.result.holes.closed), named(both.result.holes.grown)], [['2 #one/img[1]', '3 #one/img[2]'], ['2 #one/img[1]']]);
});

test('after a look that closed something the last lines of a cut listing are asked about once more, before the numbering; after one that did not they are not', () => {
	// "(a picture given its size again moves what follows as a hole closed does: holes.js > growBack; and a listing's cut with it:
	// its last lines are asked about once more)". A listing of ten lines on the first sheet, one of them soft: tails.js asks
	// nothing of a page without one.
	const soft = (view) => view.text.querySelectorAll('.token-line')[7].setAttribute(HOLD, 'soft');
	const blocks = [{ h2: 'one' }, { p: 3 }, { code: 10 }, ...UNIT, ...UNIT];
	const { looks } = settled(blocks, { more: soft, changes: [high(4, 160), high(6, 160)] });
	assert.deepEqual(looks, ['look 0/0', 'tails', 'numbers', 'look 1/0', 'tails', 'numbers', 'look 1/0', 'tails', 'numbers', 'look 0/0']);
	assert.deepEqual(settled(blocks, { more: soft }).looks, ['look 0/0', 'tails', 'numbers', 'look 0/0']);
	assert.deepEqual(settled(blocks).looks, ['look 0/0', 'numbers', 'look 0/0']);
});

test('the numbering that follows a look is the run\'s: one that does not end firm is said, though the one before the look was', () => {
	// (two entries in the contents, so eleven lines on the first sheet; after the last unit two lines and a heading. With twenty
	// lines there the heading stands a sheet further on, and so it does at every other measure once the first look is over)
	const blocks = [{ h2: 'one' }, { p: 11 }, ...UNIT, ...UNIT, { p: 2 }, { h2: 'two' }, { p: 6 }];
	const firm = settled(blocks, { changes: [high(3, 160)] });
	assert.deepEqual([firm.looks, firm.result.converged], [['look 0/0', 'numbers', 'look 1/0', 'numbers', 'look 0/0'], true]);
	const looksMade = (view) => view.log.read().steps.filter(({ name }) => name === 'holes').length;
	let twenty = false;
	const each = (view) => {
		if (looksMade(view) < 2) return;
		twenty = !twenty;
		lines(6, twenty ? 20 : 2)(view);
	};
	const page = settled(blocks, { changes: [high(3, 160)], each });
	assert.deepEqual(page.looks.slice(0, 4), ['look 0/0', 'numbers', 'look 1/0', 'look 0/0'], 'no numbering came to rest after the look');
	assert.equal(page.result.converged, false);
	assert.deepEqual(issuesOf(page.view).map(([code, severity, , count]) => [code, severity, count]), [['settle-not-converged', 'warn', 1]]);
});

test('whichever measure fails, in a look, in its tries or in the numbering after it, the settle ends there: an estimate, the failure said once, and all it wrote can be taken back', () => {
	// (a page with two looks that close something: 14 measures. closeHoles, releaseTails and numberSheets each end as they stand
	// where a measure fails, and the measurer answers nothing any more: lookAgain must come to its end with what they give back)
	const blocks = [...HEAD, ...UNIT, ...UNIT];
	const changes = [high(3, 160), high(5, 160)];
	const whys = settled(blocks, { changes }).view.log.read().steps.filter(({ name }) => /^measure#/.test(name)).map(({ data }) => data.why);
	assert.deepEqual(whys, ['holes', 'number', 'number', 'holes', 'fit', 'holes', 'number', 'holes', 'fit', 'holes', 'number', 'holes', 'last', 'final']);
	for (let at = 0; at < whys.length; at += 1) {
		const view = paperView(blocks);
		const ctx = view.enter();
		const entered = comparable(view.doc);
		const mark = ctx.ledger.mark();
		let n = 0;
		const move = moving(view, changes);
		const standing = (...given) => {
			const layout = move(...given);
			return { ...layout, measure(asked) {
				n += 1;
				if (n === at + 1) throw new Error('no layout');
				return layout.measure(asked);
			} };
		};
		const result = settle(ctx, { standing, again: false });
		const why = `measure ${at + 1}, for ${whys[at]}`;
		assert.equal(n, at + 1, `${why}: none is made after it`);
		assert.deepEqual(issuesOf(view), [['failed:measure', 'error', { why: whys[at], message: 'no layout' }, 1]], why);
		assert.deepEqual([result.exact, result.converged], [false, false], why);
		// (all but what the page changed by itself, which is no settle's to take back)
		ctx.ledger.rollback(mark);
		[[3, 120], [5, 120]].forEach(([block, px]) => high(block, px)(view));
		assert.equal(comparable(view.doc), entered, why);
	}
});

/**
 * A page whose closing lines go over the edge when its first numbering is done. Three sheets as above, twelve lines and
 * `last`, then a sheet that has `last` or its end down to 256 px, two lines to 308, and one line (to 338) that is two then
 * (to 358): the closing lines, 20 px with 26.67 above them, have no room under it, and with 12 px above them they do (390).
 */
const ending = (last) => [...HEAD, ...UNIT, ...UNIT, { p: 12 }, last, { p: 2 }, { p: 1 }, { end: true }];
const OVER = lines(9, 2);

test('after the closing lines were set close, on a page that has a hole left, the holes are asked again, and again after every numbering that follows', () => {
	// "Where one was left the holes are asked once more, so that the run tells the page that stands." (A picture of 256 px, which
	// no share a picture may have fits under twelve lines: the hole that is left)
	const set = ['end', 'end', 'numbers']; // (looked at, set close, and the page numbered)
	const still = settled(ending({ pic: 256 }), { changes: [OVER] });
	assert.deepEqual(still.looks, ['end', 'look 0/1', 'numbers', 'look 0/1', ...set, 'look 0/1']);
	const page = settled(ending({ pic: 256 }), { changes: [OVER, high(3, 160), high(5, 160)] });
	assert.deepEqual(page.looks, ['end', 'look 0/1', 'numbers', 'look 0/1', ...set, 'look 1/1', 'numbers', 'look 1/1', 'numbers', 'look 0/1']);
	assert.deepEqual([named(page.result.holes.closed), named(page.result.holes.left), page.result.tightened], [['2 #one/img[1]', '3 #one/img[2]'], ['4 #one/img[3]'], true]);
	assert.deepEqual(lookNow(page), [0, 1]);
});

test('on a page with no hole left the closing lines set close are followed by their numbering alone', () => {
	// (Nineteen lines in place of the picture: 7 of them stand under the twelve, 250 to 390, and 12 on the next sheet, to 240;
	// then two lines to 290 and one to 320, which is three to 360 when the numbering is done: the closing lines end at 392 with
	// 12 px above them, at 406.67 with their own space. What the numbering after them opens is not looked for: a look costs a
	// layout, and no hole was told as left that could be none any more.)
	const page = settled(ending({ p: 19 }), { changes: [lines(9, 3), high(3, 160)] });
	assert.deepEqual(page.looks, ['end', 'look 0/0', 'numbers', 'look 0/0', 'end', 'end', 'numbers']);
	assert.deepEqual([page.result.holes, page.result.tightened], [{ before: 0, closed: [], left: [] }, true]);
	assert.deepEqual(lookNow(page), [1, 0]);
});
