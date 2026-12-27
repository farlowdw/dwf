/**
 * settle-margins.test.mjs: the sheet's margins, which a settle reads once (../measure/settle.js > measurer, margins())
 * and hands to the step that asks for them each time the page is settled (../measure/landscape.js > turnWide).
 *
 * WHY ONCE, AND WHAT CAN GO WRONG
 *   The margins are three plain lengths of the stylesheet's, and no step of a settle changes them. The question is one
 *   about a style all the same: asked just after the page was changed it has the browser lay the whole page out for the
 *   answer. turnWide is the first step of every try of smaller spaces, and asked just then. So a settle keeps its first
 *   answer. That answer can be asked for again after all, which costs a layout and shows in no result; or it can be kept
 *   too long, for a settle after it: the pieces of the page are then held against a sheet the page does not have.
 *
 * HOW THE TESTS SEE IT
 *   The page is t3-paper.mjs's, whose stylesheet is css/print/_tokens.scss; asked(p) says how often the root was asked for
 *   each margin. What a settle goes by shows in the sizes it finds for the wide pieces (piecesOf(ctx), `scale`: the part
 *   of its own size a piece keeps on the page's sheet and on one turned): a table as wide as a line of so many letters
 *   goes by the width of the sheet's text, a tall picture on a turned sheet by its height.
 *   Letter's text is 663 px wide between margins of 0.8 in, 509 between margins of 1.6 in; A4's is 642.
 *
 * HOW TO CHANGE IT
 *   A second step that wants the margins takes them from measureOnce.margins() too and gets a line in the second test.
 *   If a step ever changes a margin on purpose, the first test is the place to say when it is read again.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { piecesOf, turnWide } from '../measure/landscape.js';
import { measurer, settle } from '../measure/settle.js';
import { paper } from './t3-paper.mjs';

/** The three tokens, and the margins of the stylesheet's own (in inches) with the ones of the tighter density. */
const TOKENS = ['--pe-margin-top', '--pe-margin-side', '--pe-margin-bottom'];
const REGULAR = { top: 0.95, side: 0.8, bottom: 0.9 };
const COMPACT = { top: 0.8, side: 0.8, bottom: 0.75 };

/** Every margin asked for so many times. */
const each = (times) => TOKENS.map((token) => [token, times]);

/** A page by its blocks: ['words', lines], ['picture', height], and the closing lines. */
function pageOf(blocks) {
	const p = paper();
	for (const [kind, size] of blocks) p[kind](size, kind === 'picture' ? { width: 300 } : undefined);
	p.colophon();
	return watched(p);
}

/** A page with a table so many letters wide and a tall picture. */
function widePage(letters) {
	const p = paper();
	const table = p.make('table', { 'data-pe-fit': '' }, p.make('tbody', {}, p.make('tr', {}, p.make('td', {}, 'one'))));
	table.style.setProperty('--pe-table-em', String(letters));
	p.words(3);
	p.block(table, { below: '--pe-table-gap', rows: () => [{ height: 60, node: table.querySelector('td').childNodes[0] }] });
	p.picture(1200);
	p.words(3);
	p.colophon();
	return watched(p);
}

/** The page with `asked()`: how often its root was asked for each margin since the last time. */
function watched(p) {
	const times = new Map();
	const { getComputedStyle } = p.win;
	p.win.getComputedStyle = (node) => {
		const style = getComputedStyle(node);
		if (node !== p.html) return style;
		return { ...style, getPropertyValue: (name) => {
			if (TOKENS.includes(name)) times.set(name, (times.get(name) || 0) + 1);
			return style.getPropertyValue(name);
		} };
	};
	const asked = () => {
		const all = TOKENS.map((token) => [token, times.get(token) || 0]);
		times.clear();
		return all;
	};
	return Object.assign(p, { asked });
}

/** What the pieces of a page keep of their size: the table on the page's sheet, the picture on a turned one. */
const sizesOf = (ctx) => {
	const [table, picture] = piecesOf(ctx);
	return { table: table.scale.portrait, picture: picture.scale.land };
};

/** Sets margins (in inches) on the page's root, as another density's rule does. */
function giveMargins(p, margins) {
	for (const [side, inches] of Object.entries(margins)) p.html.style.setProperty(`--pe-margin-${side}`, `${inches}in`);
}

test('a settle reads the margins once, however often it settles the page: with no try of smaller spaces, with one, with two', () => {
	const PAGES = [
		[[], [['words', 30], ['words', 30]]],
		[[0.92], [...Array.from({ length: 11 }, () => ['words', 10]), ['picture', 380], ['words', 12]]],
		[[0.92, 0.85], [['picture', 360], ['picture', 780]]],
	];
	for (const [tries, blocks] of PAGES) {
		// (measured afresh each time, and from a layout that stands and rests)
		for (const how of ['measure', 'standing']) {
			const p = pageOf(blocks);
			assert.equal(settle(p.ctx, { [how]: p[how] }).exact, true);
			// (each try is the page settled from its first step on, and that step wants the margins)
			const spaces = p.log.read().steps.find((step) => step.name === 'spaces');
			assert.deepEqual(spaces ? spaces.data.tried.map((one) => one.factor) : [], tries);
			assert.deepEqual(p.asked(), each(1), `${tries.length} tries, ${how}`);
		}
	}
});

test('turnWide goes by the margins the settle read, and asks the page for none', () => {
	const p = widePage(56);
	const margins = { ...REGULAR, side: 1.6 };
	turnWide(p.ctx, Object.assign(() => null, { margins: () => margins }));
	assert.deepEqual(sizesOf(p.ctx), { table: 0.773, picture: 0.453 });
	assert.equal(p.ctx.facts.landscape.wide, 1, 'the table is too wide between those margins');
	assert.deepEqual(p.asked(), each(0));
});

test('where no settle read them, turnWide reads the page\'s own margins', () => {
	for (const measureOnce of [() => null, null, undefined]) {
		const p = widePage(56);
		turnWide(p.ctx, measureOnce);
		assert.deepEqual([sizesOf(p.ctx), p.ctx.facts.landscape.wide], [{ table: 1, picture: 0.453 }, 0]);
		assert.deepEqual(p.asked(), each(1));
		giveMargins(p, { side: 1.6 });
		turnWide(p.ctx, measureOnce);
		assert.deepEqual([sizesOf(p.ctx), p.ctx.facts.landscape.wide], [{ table: 0.773, picture: 0.453 }, 1]);
	}
});

test('the next settle reads the margins the page has then: other tokens, another density, on the page view the last one settled', () => {
	const p = widePage(56);
	const settled = (ctx = p.ctx) => {
		// (`again`: never made again from the notes of a settle before it, which asks for no margins: settle.js > settleAgain)
		settle(ctx, { measure: p.measure, again: false });
		assert.deepEqual(p.asked(), each(1));
		return sizesOf(ctx);
	};
	assert.deepEqual(settled(), { table: 1, picture: 0.453 });
	// (in the same stay, from the page as it was before the first settle)
	giveMargins(p, { side: 1.6 });
	assert.deepEqual(settled(), { table: 0.773, picture: 0.453 });
	// (and in a stay of its own, with the cache of the page view the first ones filled)
	p.ctx.ledger.restore();
	giveMargins(p, COMPACT);
	const next = p.view.contextFor({ paper: 'letter', density: 'compact' });
	assert.equal(next.cache, p.ctx.cache);
	assert.deepEqual(settled(next), { table: 1, picture: 0.473 });
});

test('from the same margins each settle reckons the sheet of its own paper', () => {
	const p = widePage(64);
	const found = ['letter', 'a4', 'letter'].map((name) => {
		const ctx = p.view.contextFor({ paper: name });
		settle(ctx, { measure: p.measure, again: false });
		const { wide } = ctx.facts.landscape;
		const sizes = sizesOf(ctx);
		ctx.ledger.restore();
		return [name, wide, sizes];
	});
	assert.deepEqual(found, [
		['letter', 0, { table: 0.881, picture: 0.453 }],
		['a4', 1, { table: 0.852, picture: 0.437 }],
		['letter', 0, { table: 0.881, picture: 0.453 }],
	]);
});

test('the measurer asks for the margins when a step does and not before, and hands every step the same answer; the next one asks for itself', () => {
	const p = widePage(56);
	const measurerOf = () => measurer(p.ctx, { measure: p.measure }, { measures: 0, layouts: 0, failed: null });
	const first = measurerOf();
	first('a round', (api) => api.sheets);
	assert.deepEqual(p.asked(), each(0));
	assert.deepEqual(first.margins(), REGULAR);
	giveMargins(p, COMPACT);
	first('a round', (api) => api.sheets);
	assert.equal(first.margins(), first.margins());
	assert.deepEqual([first.margins(), p.asked()], [REGULAR, each(1)]);
	first.done();
	const second = measurerOf();
	assert.deepEqual([second.margins(), p.asked()], [COMPACT, each(1)]);
	second.done();
});
