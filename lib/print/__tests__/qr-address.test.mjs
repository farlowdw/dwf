/**
 * qr-address.test.mjs: the code that leads to an address, as the edition prints it (../qr/address.js), on a fake page:
 * the printed size of each version, the level and the box a code takes with the site's mark and without, for every
 * length of an address; how a code is drawn over the edges of its box and stays inside its card; the fallbacks of a
 * long one (without the mark, with the reason; none at all) and the switch for the codes; what is drawn (the size
 * written into the picture, the mark, the plate, the label), the same box in both tones; and that a page view makes the
 * modules of an address once. The numbers the sizes stand on are held by qr-sizes.test.mjs, the mark's making by
 * qr-mark.test.mjs. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new place for a code (a new size or room, other plain levels) is a case of its own beside CARD, and a line of
 *   PLACES. Lengths are bytes: the version depends on them alone. WITH_MARK, WITHOUT, the editor's and the noted grid's
 *   are read off byteCapacity() and inchesFor(): where a level, a room or the least width of a module changes, write them again from
 *   planOf() once the new codes were read back.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CODE_PLACE as CARD, EDITOR_PLACE as EDITOR, GRID_PLACE as GRID, NOTED_GRID_PLACE as NOTED } from '../forms/frame.js';
import { MARKED_LEVELS, MODULE_IN, codeTo, inchesFor, planOf } from '../qr/address.js';
import { QUIET_ON_PLATE } from '../qr/draw.js';
import { formsView } from './formsPage.mjs';

/** The site's mark, as makeMark() leaves it in the page view's cache. */
const MARK = 'data:image/svg+xml;base64,TUFSSw==';

/** An address of `bytes` bytes. */
const addressOf = (bytes) => 'https://site.test/'.padEnd(bytes, 'a');

/** A context for an enter with these options, on a site with a mark or without. */
function contextFor(options = {}, { mark = true } = {}) {
	const view = formsView();
	if (mark) view.contextFor().cache.set('qr:mark', { address: MARK, making: Promise.resolve(null) });
	return { view, ctx: view.contextFor(options) };
}

/** What the code of a card (or of another place) is for an address of `bytes` bytes, in a few words, with the size of its box. */
function said(ctx, bytes, place = CARD) {
	const plan = planOf(ctx, addressOf(bytes), place);
	return plan && `${plan.level} v${plan.version} ${plan.inches}in ${plan.marked ? 'marked' : 'plain'}`;
}

/** The lengths at which a card's code changes: [the longest address in bytes, the code it has, with the size of its box]. */
const WITH_MARK = [
	[24, 'H v3 0.86in marked'],
	[34, 'H v4 0.86in marked'],
	[44, 'H v5 0.86in marked'],
	[58, 'H v6 0.86in marked'],
	[64, 'H v7 0.86in marked'],
	[74, 'Q v6 0.86in marked'],
	[86, 'Q v7 0.86in marked'],
	[108, 'Q v8 0.94in marked'],
	[130, 'Q v9 1.02in marked'],
	[151, 'Q v10 1.09in marked'],
	[154, 'L v7 0.86in plain'],
	[192, 'L v8 0.94in plain'],
	[230, 'L v9 1.02in plain'],
	[271, 'L v10 1.09in plain'],
];
const WITHOUT = [
	[32, 'L v2 0.86in plain'],
	[53, 'L v3 0.86in plain'],
	[78, 'L v4 0.86in plain'],
	[106, 'L v5 0.86in plain'],
	[134, 'L v6 0.86in plain'],
	[154, 'L v7 0.86in plain'],
	[192, 'L v8 0.94in plain'],
	[230, 'L v9 1.02in plain'],
	[271, 'L v10 1.09in plain'],
];

/** The same in the line under an editor's listing, whose padding is narrower. */
const IN_AN_EDITOR = [
	[24, 'H v3 0.86in marked'],
	[34, 'H v4 0.86in marked'],
	[44, 'H v5 0.86in marked'],
	[58, 'H v6 0.86in marked'],
	[60, 'Q v5 0.86in marked'],
	[74, 'Q v6 0.86in marked'],
	[86, 'Q v7 0.92in marked'],
	[108, 'Q v8 1in marked'],
	[130, 'Q v9 1.07in marked'],
	[151, 'Q v10 1.15in marked'],
	[154, 'L v7 0.92in plain'],
];

/** The same under a grid's rows, where a line between says how many of them are printed: the code may rise beside that line. */
const UNDER_A_NOTE = [
	[24, 'H v3 0.86in marked'],
	[34, 'H v4 0.86in marked'],
	[44, 'H v5 0.86in marked'],
	[58, 'H v6 0.86in marked'],
	[64, 'H v7 0.86in marked'],
	[84, 'H v8 0.86in marked'],
	[86, 'Q v7 0.86in marked'],
	[108, 'Q v8 0.86in marked'],
	[130, 'Q v9 0.94in marked'],
	[151, 'Q v10 1.01in marked'],
	[192, null],
	[230, 'L v9 0.94in plain'],
	[271, 'L v10 1.01in plain'],
];

/**
 * The places of a card's code, with what may be drawn over the box's upper and lower edges and at its right, in points: the
 * card's padding; and over that, what a code may rise by that needs more.
 */
const PLACES = [['a card', CARD, 7, 8, 0], ['an editor', EDITOR, 5, 8, 0], ['a grid', GRID, 5, 0, 0], ['a grid with a line about its rows', NOTED, 5, 0, 9.64]];

/** What a dark card shows of itself around the plate, in points (address.js, RIM_IN). */
const RIM = 1.7;

/** What is drawn of a code, in points: how far it reaches over each edge of its box, and how wide a module is. */
function drawnOf(svg) {
	const [x, y, across] = svg.getAttribute('viewBox').split(' ').map(Number);
	const whole = Number(svg.querySelector('rect').getAttribute('width'));
	const module = (Number.parseFloat(svg.getAttribute('width')) * 72) / across;
	return { module, up: y * module, down: (whole - y - across) * module, right: (whole - x - across) * module };
}

test('the printed size of a version: every module MODULE_IN wide on the plate, to the next hundredth of an inch; its box needs less by what is drawn over its edges', () => {
	assert.deepEqual([4, 5, 6, 7, 8, 9, 10].map((version) => inchesFor(version)), [0.78, 0.86, 0.94, 1.01, 1.09, 1.16, 1.24]);
	for (let version = 1; version <= 40; version += 1) {
		const across = 4 * version + 17 + 2 * QUIET_ON_PLATE;
		assert.ok(inchesFor(version) / across >= MODULE_IN - 1e-9, `version ${version}: no module is narrower`);
		assert.ok((inchesFor(version) - 0.01) / across < MODULE_IN, `version ${version}: and none wider than it has to be`);
		const box = inchesFor(version, 0.1);
		assert.ok((box + 0.1) / across >= MODULE_IN - 1e-9 && (box + 0.09) / across < MODULE_IN, `version ${version}: a tenth of an inch over the edges`);
	}
});

test('a card\'s code for every length of an address: with the mark at the level whose box is the smaller, H where both are alike', () => {
	const { ctx } = contextFor();
	for (const [table, place] of [[WITH_MARK, CARD], [IN_AN_EDITOR, EDITOR], [IN_AN_EDITOR, GRID], [UNDER_A_NOTE, NOTED]]) {
		let from = 'https://site.test/'.length;
		for (const [most, code] of table) {
			if (code !== null) assert.deepEqual([said(ctx, from, place), said(ctx, most, place)], [code, code], `${from} to ${most} bytes`);
			else assert.deepEqual([from, most].map((bytes) => said(ctx, bytes, place)), ['L v7 0.86in plain', 'L v8 0.86in plain']);
			from = most + 1;
		}
	}
	assert.equal(said(ctx, WITH_MARK.at(-1)[0] + 1), null, 'an address too long for any code that reads has none');
	assert.deepEqual(MARKED_LEVELS, ['H', 'Q']);
});

test('a code is drawn over the edges of its box and stays inside its card, in the middle of the square at the card\'s end or on that square\'s foot, whatever its address, in either tone; the box is the same in both', () => {
	const { view } = contextFor();
	const [light, dark] = ['light', 'dark'].map((tone) => view.contextFor({ tone }));
	const near = (got, want, about) => assert.ok(Math.abs(got - want) < 0.02, `${about}: ${got}, not ${want}`);
	for (const [name, place, room, beside, above] of PLACES) {
		const rises = new Set();
		for (let bytes = 18; bytes <= 271; bytes += 1) {
			const about = `${name}, ${bytes} bytes`;
			const [paper, plate] = [light, dark].map((ctx) => codeTo(ctx, addressOf(bytes), place, 'QR'));
			assert.deepEqual([paper.svg.getAttribute('width'), paper.svg.getAttribute('height')], [plate.svg.getAttribute('width'), plate.svg.getAttribute('height')], about);
			assert.ok(paper.inches >= place.least && paper.marked === bytes <= 151, about);
			const [white, on] = [drawnOf(paper.svg), drawnOf(plate.svg)];
			assert.ok(white.module >= MODULE_IN * 72 - 1e-3 && on.module >= MODULE_IN * 72 - 1e-3, `${about}: no module narrower than MODULE_IN`);
			// Over the square at the card's end: nothing, but for a code too large for it where the paper over it is clear.
			const rise = on.up - (room - RIM);
			assert.ok(rise > -0.02 && rise < above + 0.02, `${about}: ${rise} over the square`);
			rises.add(rise > 0.02);
			// The plate: the card's own ground shows all round it, as much over it as under it and at the right.
			near(on.down, room - RIM, `${about}, the plate's foot`);
			near(on.right, beside === 0 ? 0 : beside - RIM, `${about}, the plate at the right`);
			// The white sheet: the code and three modules of clear paper take the room, up to the card's border. One of the three is drawn.
			near(white.up + 2 * white.module, room + rise, `${about}, the white over it`);
			near(white.down + 2 * white.module, room, `${about}, the white under it`);
			near(white.right + (beside === 0 ? 0 : 2 * white.module), beside, `${about}, the white at the right`);
		}
		assert.deepEqual([...rises], above > 0 ? [false, true] : [false], `${name}: a code rises only where the paper over it is clear, and only one that needs it`);
	}
});

test('a plain code that its box holds is as large as that box, as on a site without a mark; one its box cannot hold is drawn over it too', () => {
	const { ctx } = contextFor({}, { mark: false });
	for (const [name, place, room] of PLACES) {
		for (const bytes of [18, 60, 106]) {
			const { svg } = codeTo(ctx, addressOf(bytes), place, 'QR');
			assert.deepEqual([svg.getAttribute('width'), svg.getAttribute('viewBox').split(' ').slice(0, 2), svg.getAttribute('overflow')], ['0.86in', ['0', '0'], null], `${name}, ${bytes} bytes`);
		}
		const long = drawnOf(codeTo(ctx, addressOf(107), place, 'QR').svg);
		assert.ok(long.up > 0 && long.up < room, name);
	}
});

test('without a mark a card\'s code is plain, at level L: 0.86in up to 106 bytes, and larger only so that it can still be read', () => {
	for (const [options, how] of [[{}, { mark: false }], [{ qrLogo: 'off' }, {}]]) {
		const { ctx } = contextFor(options, how);
		let from = 'https://site.test/'.length;
		for (const [most, code] of WITHOUT) {
			assert.deepEqual([said(ctx, from), said(ctx, most)], [code, code], `${from} to ${most} bytes`);
			assert.equal(planOf(ctx, addressOf(most), CARD).why, null, 'and nothing is said of it: the site prints plain codes');
			from = most + 1;
		}
		assert.equal(said(ctx, from), null);
	}
});

test('a code the mark was left out of says why, and how long the address is', () => {
	const { ctx } = contextFor();
	assert.equal(planOf(ctx, addressOf(151), CARD).why, null);
	assert.equal(planOf(ctx, addressOf(152), CARD).why, 'the address is too long for the mark (152 bytes)');
});

test('a place that takes one size only: the level that forgives most of those that fit it', () => {
	const place = { least: 1.16, most: 1.16, plain: ['M', 'L'] };
	const words = (ctx, bytes) => {
		const plan = planOf(ctx, addressOf(bytes), place);
		return plan && `${plan.level} v${plan.version} ${plan.inches}in`;
	};
	const { ctx } = contextFor();
	assert.deepEqual([87, 98, 99, 130, 131, 180, 181, 230, 231].map((bytes) => words(ctx, bytes)), ['H v9 1.16in', 'H v9 1.16in', 'Q v8 1.16in', 'Q v9 1.16in', 'M v8 1.16in', 'M v9 1.16in', 'L v8 1.16in', 'L v9 1.16in', null]);
	const { ctx: plain } = contextFor({}, { mark: false });
	assert.deepEqual([56, 180, 181].map((bytes) => words(plain, bytes)), ['M v4 1.16in', 'M v9 1.16in', 'L v8 1.16in']);
});

test('what is drawn: the size of the box written into the picture, the mark, a plate on the dark sheet only, the label', () => {
	const address = addressOf(100);
	const { ctx, view } = contextFor({ tone: 'light' });
	const light = codeTo(ctx, address, CARD, 'OPEN IT');
	assert.deepEqual([light.inches, light.level, light.version, light.marked, light.why], [0.94, 'Q', 8, true, null]);
	assert.deepEqual(['width', 'height', 'role', 'aria-label'].map((name) => light.svg.getAttribute(name)), ['0.94in', '0.94in', 'img', 'OPEN IT']);
	assert.deepEqual(['width', 'rx'].map((name) => light.svg.querySelector('rect').getAttribute(name)), ['51', null], 'a module of quiet zone on white paper');
	assert.equal(light.svg.querySelector('image').getAttribute('href'), MARK);
	const dark = codeTo(view.contextFor({ tone: 'dark' }), address, CARD, 'OPEN IT');
	assert.deepEqual([dark.svg.getAttribute('width'), ...['width', 'rx'].map((name) => dark.svg.querySelector('rect').getAttribute(name))], ['0.94in', '57', '2'], 'four on the plate');
	assert.equal(dark.svg.querySelector('image').getAttribute('href'), MARK);
	const plain = codeTo(view.contextFor({ qrLogo: 'off' }), address, CARD, 'OPEN IT');
	assert.deepEqual([plain.svg.getAttribute('width'), plain.svg.getAttribute('viewBox'), plain.svg.querySelector('image')], ['0.86in', '0 0 39 39', null]);
	const { svg: title } = codeTo(ctx, address, { least: 1.16, most: 1.16, plain: ['M', 'L'] }, 'OPEN IT');
	assert.deepEqual([title.getAttribute('width'), title.getAttribute('viewBox'), title.getAttribute('overflow')], ['1.16in', '0 0 51 51', null], 'where there is no room around the box, the code fills it');
});

test('a reader who switches the codes off gets none, and none is made', () => {
	const { ctx } = contextFor({ qr: 'off' });
	assert.equal(codeTo(ctx, addressOf(60), CARD, 'QR'), null);
	assert.equal(ctx.cache.has('qr:matrices'), false);
	assert.equal(ctx.facts.codes, undefined);
});

test('the modules of an address are made once per page view, and each enter counts its codes and those with the mark', () => {
	const { ctx, view } = contextFor();
	const made = (options) => codeTo(view.contextFor(options), addressOf(60), CARD, 'QR');
	made({ tone: 'light' });
	const [matrix] = ctx.cache.get('qr:matrices').values();
	made({ tone: 'dark' });
	made({ size: 'l' });
	assert.equal(ctx.cache.get('qr:matrices').size, 1);
	assert.equal([...ctx.cache.get('qr:matrices').values()][0], matrix);
	made({ qrLogo: 'off' });
	assert.equal(ctx.cache.get('qr:matrices').size, 2, 'the plain code is another');
	for (const bytes of [60, 60, 200]) codeTo(ctx, addressOf(bytes), CARD, 'QR');
	assert.deepEqual(ctx.facts.codes, { codes: 3, marked: 2 });
});
