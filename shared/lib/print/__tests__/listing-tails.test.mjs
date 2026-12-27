/**
 * listing-tails.test.mjs: the last lines of a listing that a sheet cuts (../measure/tails.js), with the places
 * ../fit/code.js tells as soft (cutPlan). code.test.mjs has the plan itself.
 * Run with `node --test shared/lib/print/__tests__/listing-tails.test.mjs`.
 *
 * WHAT WAS SEEN
 *   Six lines of text stay together at a listing's end. On a card of the notes a sheet had room for all but one
 *   of them: it ended ten rows above its foot (some of the six wrap, blank lines stand between them), a sixth of
 *   the sheet white inside the card, and the rest of a marked block opened the next sheet. Eight readers of the
 *   printed sheets named the same on the public pages. Now a sheet that ends three rows or more above its foot
 *   for those lines gets back as many of them as find room, where three lines at the least go over.
 *
 * HOW TO CHANGE IT
 *   The page lays itself out (t5-sheets.mjs), 1000 px a sheet, 20 px a line. A listing here is marked as
 *   fit/code.js marks one, from the same plan, and a line holds on to the next one while it has the mark: so a
 *   test says how many lines of text stand over a listing, and the layout says where the cut falls. `white` is
 *   what a sheet has left under the last line before the cut.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cutPlan } from '../fit/code.js';
import { HOLD, TAILS_MOST, WHITE_ROWS, releaseTails } from '../measure/tails.js';
import { LINE, sheets } from './t5-sheets.mjs';
import { toldGuard } from './told.mjs';

/** What a listing's lines are, in short: '14.6' is fourteen lines of text, a blank one, six more (as code.test.mjs has it). */
const filledFrom = (text) => text.split('.').flatMap((run, at) => [...(at ? [false] : []), ...Array.from({ length: Number(run) }, () => true)]);

/**
 * A listing as fit/code.js leaves it: its blank lines out of the flow (data-pe-hide) and given back as space above
 * the next line, the lines no cut may fall after marked (data-pe-hold, "soft" where the settle may open one). What a
 * line holds is what the page says now. `rows` are all its lines, `lines` those that are lines on paper.
 */
function listing(p, said, look = {}) {
	const filled = filledFrom(said);
	const plan = cutPlan(filled);
	const soft = new Set(plan.soft);
	const rows = filled.map((_, at) => {
		const hidden = plan.blanks.includes(at);
		const row = p.box('div', { class: 'token-line', ...(hidden ? { 'data-pe-hide': 'blank' } : {}) }, { lines: 1, ...(hidden ? { none: true } : {}), ...(plan.above.has(at) ? { above: plan.above.get(at) * LINE } : {}) }, 'code');
		Object.defineProperty(p.looks.get(row), 'after', { configurable: true, enumerable: true, get: () => (row.hasAttribute(HOLD) ? 'avoid' : undefined) });
		return row;
	});
	for (const at of plan.held) rows[at].setAttribute(HOLD, soft.has(at) ? 'soft' : '');
	const block = p.box('div', { class: 'theme-code-block' }, { above: 10, padTop: 10, padBottom: 10, ...look }, ...rows);
	return { block, rows, lines: rows.filter((row) => !row.hasAttribute('data-pe-hide')), soft: plan.soft };
}

/** releaseTails() on the page, under the watch of told.mjs: { report, step, calls }. */
function run(p) {
	p.calls.length = 0;
	p.guard = toldGuard(p.ctx);
	const report = releaseTails(p.ctx, p.measureOnce);
	p.guard.done();
	const told = p.ctx.log.read().steps.filter((one) => one.name === 'tails').at(-1);
	const step = told ? { released: told.data.released.map(({ sheet, white, lines }) => ({ sheet, white, lines })), closed: told.data.closed } : null;
	return { report, step, calls: p.calls.length };
}

/** The sheets a listing's lines stand on, in short: '14+6' is fourteen on its first sheet and six on the next. */
const split = (p, code) => {
	const on = code.lines.map((line) => p.where(line).first);
	const counts = [];
	for (let sheet = on[0]; sheet <= on.at(-1); sheet += 1) counts.push(on.filter((one) => one === sheet).length);
	return counts.join('+');
};

/**
 * So many lines of text, then a listing (of twenty lines, where nothing else is said), then four lines more. Under
 * 30 lines of text the listing's first fourteen lines end 100 px above the foot (five rows), and each line of text
 * more takes 20 px of that.
 */
function page(over, said = '20', look = {}) {
	const p = sheets();
	const code = listing(p, said, look);
	p.write(p.words(over), code.block, p.words(4, { above: 10 }));
	return { p, code, still: p.still() };
}

test('a sheet that ends five rows above its foot for a listing\'s last six lines gets three of them back: three go over', () => {
	const { p, code } = page(30);
	assert.deepEqual(code.soft, [14, 15, 16], 'the plan: after the 15th, 16th and 17th line');
	assert.equal(split(p, code), '14+6', 'as the rule of six has it');
	assert.equal(p.count(), 2);
	const { report, step, calls } = run(p);
	assert.deepEqual(report, { released: 1, tried: 1 });
	assert.deepEqual(step, { released: [{ sheet: 1, white: 100, lines: 3 }], closed: 0 });
	assert.equal(split(p, code), '17+3');
	assert.equal(p.count(), 2);
	// one place is opened, the last that finds room: the two before it hold as they did
	assert.deepEqual(code.rows.slice(13, 20).map((row) => row.getAttribute(HOLD)), [null, 'soft', 'soft', null, '', '', null]);
	assert.equal(calls, 2, 'one layout to find it, one to see the lines come back (it looks for the next place too)');
});

test('as many lines come back as find room: with three rows of white two, since a line does not stand on the foot itself', () => {
	const { p, code } = page(32);
	assert.equal(split(p, code), '14+6');
	const { report, step } = run(p);
	assert.deepEqual(report, { released: 1, tried: 1 });
	assert.deepEqual(step, { released: [{ sheet: 1, white: WHITE_ROWS * LINE, lines: 2 }], closed: 0 });
	assert.equal(split(p, code), '16+4');
});

test('under three rows of white nothing is opened: the cut stands at its sheet\'s foot', () => {
	const { p, code, still } = page(33);
	assert.equal(split(p, code), '14+6');
	const { report, step, calls } = run(p);
	assert.deepEqual(report, { released: 0, tried: 0 });
	assert.equal(step, null, 'and the log has no step');
	assert.equal(p.still(), still);
	assert.equal(calls, 1, 'the one layout that looked');
});

test('a listing that no sheet cuts before its last lines is left alone', () => {
	// whole on its sheet
	const whole = page(10);
	assert.equal(split(whole.p, whole.code), '20');
	assert.deepEqual(run(whole.p).report, { released: 0, tried: 0 });
	assert.equal(whole.p.still(), whole.still);
	// cut further up, at a place that is open anyway: the six stand together on the next sheet, behind two other lines
	const up = page(37);
	assert.equal(split(up.p, up.code), '12+8');
	assert.deepEqual(run(up.p).report, { released: 0, tried: 0 });
	assert.equal(up.p.still(), up.still);
});

test('a page without a soft place costs no layout', () => {
	// eleven lines are never cut: the plan has no soft place
	const { p, code, still } = page(40, '11');
	assert.deepEqual(code.soft, []);
	const { report, calls } = run(p);
	assert.deepEqual(report, { released: 0, tried: 0 });
	assert.equal(calls, 0);
	assert.equal(p.still(), still);
});

test('a blank line over the last lines needs its row where they come back: the head of a sheet had dropped it', () => {
	// fourteen lines, a blank one, six: the cut falls at the blank line, and the one place that may open is after the third of the six
	const tight = page(31, '14.6');
	assert.deepEqual(tight.code.soft, [17]);
	assert.equal(split(tight.p, tight.code), '14+6');
	// 80 px of white: three lines would stand in them, three lines under a blank one do not
	assert.deepEqual(run(tight.p).report, { released: 0, tried: 0 });
	assert.equal(tight.p.still(), tight.still);
	const roomy = page(30, '14.6');
	const { report, step } = run(roomy.p);
	assert.deepEqual(report, { released: 1, tried: 1 });
	assert.deepEqual(step, { released: [{ sheet: 1, white: 100, lines: 3 }], closed: 0 });
	assert.equal(split(roomy.p, roomy.code), '17+3');
	// (the blank line is a row again: the first of the three stands 20 px under the line before it)
	assert.equal(roomy.p.where(roomy.code.lines[14]).top - roomy.p.where(roomy.code.lines[13]).bottom, LINE);
});

/**
 * The listing in a box that is closed at the foot of every sheet it goes on from (a card of the notes): `floor` says
 * with what, `above` how far under the text the box stands. Under 30 lines of text the listing's first fourteen lines
 * end 100 px above the foot, less `above`.
 */
function card(over, floor, above = 0) {
	const p = sheets();
	const code = listing(p, '20', { above: 0 });
	const box = p.box('div', { class: 'card' }, { copied: true, above, padTop: 10, ...floor }, code.block);
	p.write(p.words(over), box, p.words(4, { above: 10 }));
	return { p, code, still: p.still() };
}

test('what a box around the listing draws at the foot of a sheet is room the lines cannot have', () => {
	// the card closes with 40 px (padding and rule) on every sheet; the fourteen lines end 100 px above the foot: 60 px are free
	const { p, code } = card(30, { padBottom: 30, ruleBottom: 10 });
	assert.equal(1000 - p.where(code.lines[13]).bottom, 100);
	assert.equal(split(p, code), '14+6');
	const { report, step, calls } = run(p);
	assert.deepEqual(report, { released: 1, tried: 1 });
	assert.deepEqual(step, { released: [{ sheet: 1, white: 60, lines: 2 }], closed: 0 }, 'two lines, not the three that 100 px would take');
	assert.equal(split(p, code), '16+4');
	assert.equal(calls, 2);
	// and where it leaves under three rows, nothing is tried: 90 px under the line, 50 of them free
	const less = card(30, { padBottom: 30, ruleBottom: 10 }, 10);
	assert.equal(1000 - less.p.where(less.code.lines[13]).bottom, 90);
	const none = run(less.p);
	assert.deepEqual(none.report, { released: 0, tried: 0 });
	assert.equal(none.calls, 1, 'no layout is spent on a place that would not hold');
	assert.equal(less.p.still(), less.still);
});

test('a place the page does not take is closed again, and the page is as it was', () => {
	// here the card closes with 40 px that no padding and no rule tells of: the reckoning sees 90 px and tries three lines
	const { p, code, still } = card(30, { descent: 40 }, 10);
	assert.equal(split(p, code), '14+6');
	assert.equal(1000 - p.where(code.lines[13]).bottom, 90);
	const { report, step, calls } = run(p);
	assert.deepEqual(report, { released: 0, tried: 1 });
	assert.deepEqual(step, { released: [], closed: 1 });
	assert.equal(split(p, code), '14+6');
	assert.equal(p.still(), still);
	assert.equal(calls, 3, 'the look, the try, and a look at the page as it is again');
});

test('a layout that fails ends the step as the page stood', () => {
	// the first look fails: nothing is tried
	const first = page(30);
	first.p.fails = (why, n) => n === 1;
	assert.deepEqual(run(first.p).report, { released: 0, tried: 0 });
	assert.equal(first.p.still(), first.still);
	// the look after the change fails: the change is taken back
	const second = page(30);
	second.p.fails = (why, n) => n === 2;
	const { report, step, calls } = run(second.p);
	assert.deepEqual(report, { released: 0, tried: 1 });
	assert.deepEqual(step, { released: [], closed: 1 });
	assert.equal(second.p.still(), second.still);
	assert.equal(calls, 2);
});

test('two listings: the look that sees the first one\'s lines come back finds the second, which the first had moved', () => {
	const p = sheets();
	const one = listing(p, '20');
	const two = listing(p, '20', { above: 20 });
	p.write(p.words(30), one.block, p.words(26), two.block, p.words(4, { above: 10 }));
	assert.equal(split(p, one), '14+6');
	// (behind six lines of the first the second is cut two rows above the foot: no place for it yet)
	assert.equal(split(p, two), '14+6');
	assert.equal(1000 - p.where(two.lines[13]).bottom, 40);
	const { report, step, calls } = run(p);
	assert.deepEqual(report, { released: 2, tried: 2 });
	assert.deepEqual(step, { released: [{ sheet: 1, white: 100, lines: 3 }, { sheet: 2, white: 100, lines: 3 }], closed: 0 });
	assert.equal(split(p, one), '17+3');
	assert.equal(split(p, two), '17+3');
	assert.equal(calls, 3, 'a layout a listing, and the first look');
});

test(`one asking tries ${TAILS_MOST} listings at the most`, () => {
	const p = sheets();
	const all = Array.from({ length: TAILS_MOST + 1 }, () => listing(p, '20'));
	// (each on a sheet of its own under thirty lines of text, its last six lines on the sheet after it)
	p.write(...all.flatMap((code) => [p.words(30, { before: 'page' }), code.block]));
	const sheetsBefore = p.count();
	assert.equal(sheetsBefore, 2 * (TAILS_MOST + 1));
	const { report, calls } = run(p);
	assert.deepEqual(report, { released: TAILS_MOST, tried: TAILS_MOST });
	assert.deepEqual(all.map((code) => split(p, code)), [...Array.from({ length: TAILS_MOST }, () => '17+3'), '14+6']);
	assert.equal(p.count(), sheetsBefore);
	assert.equal(calls, TAILS_MOST + 1);
});

test('the mark is the one the stylesheet holds a line by, whatever its value', () => {
	assert.equal(HOLD, 'data-pe-hold');
	const css = readFileSync(new URL('../../../css/print/_code.scss', import.meta.url), 'utf8');
	// (presence, not a value: a soft line holds until the settle takes the mark off)
	assert.match(css, /\.token-line\[data-pe-hold\]\s*\{\s*break-after:\s*avoid;?\s*\}/);
	assert.doesNotMatch(css, /data-pe-hold[~^$*|]?=/);
});
