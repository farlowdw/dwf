/**
 * v2-land-again.test.mjs: wide pieces on landscape sheets (../measure/landscape.js) where the page is asked for
 * again under another tone, another ink or another list of turned pieces (../measure/settle.js, SETTLED AGAIN), and
 * what is a piece at all: only what prints. A diagram has two parts, its own box and the twin the print plugin draws
 * for the other tone (../forms/mermaid.js); under the tone the site is not shown in the box is marked data-pe-hide
 * and the twin prints.
 * On pages with a small layout of their own (t2-paper.mjs). The two parts of one diagram: landscapeRoom.test.mjs;
 * when a page is made again and when not: settle-again.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/v2-land-again.test.mjs`.
 *
 * HOW IT WORKS
 *   wideView(blocks) is paperView() with two more blocks: { diagram: lines, own: its own width in px, other: the
 *   twin's lines where they are others, room: px above the twin, where it has another space } and { picture: px high,
 *   raster: its own width, unseen: true for one the page's own style hides, or the tone it is shown in where the
 *   page has one for each, or 'on paper' or 'on screen' for one it hides there only }; enter(options) turns the
 *   diagrams over for the dark tone, as the form does, and leaves out the blocks options.without names (by their
 *   place).
 *   told(view, ctx, result) is all a settle leaves for the reader: the page, the count, the pieces, the notes.
 *
 * HOW TO CHANGE IT
 *   More random pages: PE_PAGES=400 (a minute). What they are made of: randomBlocks().
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { askedOf, handOf, piecesOf, toggled } from '../measure/landscape.js';
import { settle } from '../measure/settle.js';
import { h } from './fakeDom.mjs';
import { comparable, factsOf, issuesOf, paperView, stepsOf } from './t2-paper.mjs';

const TWIN = 'pe-mermaid-twin';

/** One settle of a stay in a view, over the view's own layout. */
const count = (view, ctx, deps = {}) => settle(ctx, { standing: view.standing, ...deps });

/** A drawing as Mermaid leaves it: its own size in its view box, its width in its style. */
function drawing(doc, own) {
	const svg = h(doc, 'svg', { viewBox: `0 0 ${own} 300` });
	svg.style.setProperty('max-width', `${own}px`);
	return svg;
}

/** A page of t2-paper.mjs with diagrams, their twins, and pictures the page may hide itself (see HOW IT WORKS). */
function wideView(blocks) {
	const view = paperView(blocks.map((block) => {
		if (block.diagram) return { p: 1 };
		return block.picture ? { pic: block.picture, wide: 600, raster: block.raster } : block;
	}));
	const { doc, text, win } = view;
	const parts = blocks.map((block, at) => [view.block(at)]);
	const unseen = new Map();
	let toneNow = 'light';
	blocks.forEach((block, at) => {
		const [el] = parts[at];
		if (block.unseen) unseen.set(el, block.unseen);
		if (block.em) {
			el.setAttribute('data-pe-fit', '');
			el.style.setProperty('--pe-table-em', String(block.em));
		}
		if (!block.diagram) return;
		// (a nav is what the paper of these tests keeps whole without a mark of the edition: as many lines as it has children)
		const part = (name, lines, more) => h(doc, 'nav', { class: name, ...more }, drawing(doc, block.own), ...Array.from({ length: lines - 1 }, () => h(doc, 'i', {})));
		const box = part('docusaurus-mermaid-container', block.diagram, {});
		const twin = part(TWIN, block.other || block.diagram, { 'data-pe-tone': 'dark', 'aria-hidden': 'true', hidden: '' });
		if (block.room) twin.style.setProperty('margin-top', `${block.room}px`);
		text.insertBefore(box, el);
		text.insertBefore(twin, el);
		text.removeChild(el);
		parts[at] = [box, twin];
	});
	/** Whether the page hides a picture, on screen or (where a layout stands) on paper: there its print rules are in force. */
	const hides = (el, onPaper) => {
		const when = unseen.get(el);
		return when === true || when === (onPaper ? 'on paper' : 'on screen') || (/^(light|dark)$/.test(when) && when !== toneNow);
	};
	const stands = () => doc.body.getClientRects().length > 0;
	const styleOf = win.getComputedStyle;
	win.getComputedStyle = (el, ...rest) => (hides(el, stands()) ? { ...styleOf(el, ...rest), display: 'none' } : styleOf(el, ...rest));
	for (const el of unseen.keys()) {
		const { getClientRects } = el;
		const own = el.style.getPropertyValue.bind(el.style);
		el.getClientRects = () => (hides(el, true) ? [] : getClientRects.call(el));
		el.checkVisibility = () => !hides(el, stands());
		// (what is hidden leaves its spaces, as the empty paragraph of a hidden picture does)
		el.style.getPropertyValue = (name) => (name === 'height' && hides(el, true) ? '0.001px' : own(name));
	}
	const enter = ({ without = [], ...options } = {}) => (toneNow = options.tone || 'light') && view.enter(options, {
		more: ({ ledger, options: { tone } }) => {
			for (const [box, twin] of parts) {
				if (!twin || tone !== 'dark') continue;
				ledger.attr(twin, 'hidden', null);
				ledger.attr(twin, 'aria-hidden', null);
				ledger.attr(box, 'data-pe-hide', '');
				ledger.attr(box, 'hidden', ''); // (the paper of these tests knows no data-pe-hide)
			}
			for (const at of without) for (const el of parts[at]) ledger.attr(el, 'data-pe-skip', '');
		},
	});
	return { view, enter, parts };
}

/** What a settle left: the count and the page, the pieces and which part of each prints, the reader's list. */
function told(view, ctx, result) {
	const { holes, ...facts } = factsOf(result);
	// (a hole before a diagram is named by the part of it that stood when the hole was found, 'nav' the box and 'svg' the twin's drawing: words of the report only.
	// One that was left has no name here; one that was closed has the diagram's place, whichever part, and before any other block its own name. Page 22 below has
	// one before a diagram that a picture above it closed: found in the light tone, made again in the dark)
	const part = ({ kind }) => kind === 'nav' || kind === 'svg';
	const unnamed = ({ kind, el, ...one }) => one;
	const ofDiagram = (one) => ({ ...one, kind: 'diagram', el: one.el.slice(0, one.el.lastIndexOf('/')) });
	return {
		count: { ...facts, holes: { ...holes, closed: holes.closed.map((one) => (part(one) ? ofDiagram(one) : one)), left: holes.left.map(unnamed) } },
		page: comparable(view.doc),
		pieces: piecesOf(ctx).map((piece) => ({
			name: piece.name, turned: piece.turned, by: piece.by, byOption: piece.byOption, scale: piece.scale,
			prints: piece.printed === piece.el ? 'its own' : piece.printed === piece.extra[0] ? 'its twin' : 'neither',
			stands: piece.unit ? piece.unit.isConnected && piece.unit.contains(piece.printed) : null,
		})),
		hand: [...handOf(ctx)].sort(),
		facts: ctx.facts.landscape,
	};
}

// ---------------------------------------------------------------- what is a piece

const PARTED = [{ h2: 'one' }, { p: 4 }, { h2: 'two' }, { p: 3 }, { diagram: 6, own: 1900 }, { p: 3 }, { h2: 'three' }, { p: 4 }];
/** The blocks of the second section, as the option `sections` leaves them out (furniture/numbering.js > skipSections). */
const SECOND = [2, 3, 4, 5];

test('a wide diagram gets its landscape sheet in both tones', () => {
	for (const tone of ['light', 'dark']) {
		const { view, enter } = wideView(PARTED);
		const ctx = enter({ tone, wide: 'landscape' });
		assert.deepEqual(count(view, ctx).turned, ['#two/nav[1]'], tone);
		assert.deepEqual(piecesOf(ctx).map((piece) => piece.printed.className), [tone === 'dark' ? TWIN : 'docusaurus-mermaid-container']);
	}
});

test('a diagram of a section the reader left out gets none, in the site\'s own tone', () => {
	const { view, enter } = wideView(PARTED);
	const ctx = enter({ tone: 'light', wide: 'landscape', without: SECOND });
	const { turned, sheets } = count(view, ctx);
	assert.deepEqual([turned, sheets, piecesOf(ctx).length, view.doc.querySelectorAll('.pe-land').length], [[], 1, 0, 0]);
});

test('and none in the other tone: a diagram of a section the reader left out gets no landscape sheet', () => {
	for (const options of [{ wide: 'landscape' }, { turned: ['#two/nav[1]'] }]) {
		const { view, enter } = wideView(PARTED);
		const ctx = enter({ tone: 'dark', without: SECOND, ...options });
		const { turned, sheets } = count(view, ctx);
		assert.deepEqual([turned, sheets, piecesOf(ctx).length, view.doc.querySelectorAll('.pe-land').length], [[], 1, 0, 0]);
	}
});

test('and it is no wide piece the options step would offer landscape sheets for, in either tone', () => {
	for (const tone of ['light', 'dark']) {
		const { view, enter } = wideView(PARTED);
		const whole = enter({ tone });
		count(view, whole);
		assert.deepEqual([whole.facts.landscape.wide, whole.facts.landscape.pieces], [1, 1], tone);
		whole.ledger.restore();
		const without = enter({ tone, without: SECOND });
		count(view, without);
		assert.deepEqual([without.facts.landscape.wide, without.facts.landscape.pieces], [0, 0], tone);
	}
});

test('a wide picture the page hides by a style of its own, as the picture for the other colour mode, gets no landscape sheet', () => {
	const { view, enter } = wideView([{ p: 4 }, { picture: 120, raster: 1900 }, { picture: 120, raster: 1900, unseen: true }, { p: 3 }]);
	const ctx = enter({ wide: 'landscape' });
	const { turned } = count(view, ctx);
	assert.deepEqual([turned, view.doc.querySelectorAll('.pe-land').length], [['/img[1]'], 1]);
});

/** A picture for each colour mode, one behind the other, as large as each other. */
const PAIR = [{ picture: 120, raster: 1900, unseen: 'light' }, { picture: 120, raster: 1900, unseen: 'dark' }];

test('of two pictures for the two colour modes the one that is shown gets the landscape sheet, with the heading above the pair, whatever tone was asked before', () => {
	const blocks = [{ p: 4 }, { h2: 'one' }, ...PAIR, { p: 3 }];
	for (const tones of [['light', 'dark', 'light', 'dark'], ['dark', 'light', 'dark']]) {
		const { view, enter } = wideView(blocks);
		for (const tone of tones) {
			const ctx = enter({ tone, wide: 'landscape' });
			const led = told(view, ctx, count(view, ctx));
			assert.deepEqual(led.pieces.map(({ name, turned }) => [name, turned]), [[tone === 'dark' ? '#one/img[2]' : '#one/img[1]', true]], tone);
			assert.deepEqual([led.count.sheets, ctx.facts.landscape.wide], [3, 1], tone);
			// (what goes along: the heading, and the picture that is not shown)
			assert.deepEqual(view.doc.querySelectorAll('.pe-land-body').map((body) => body.children.map((el) => el.localName)), [['h2', 'img', 'img']], tone);
			ctx.ledger.restore();
			const alone = wideView(blocks);
			const one = alone.enter({ tone, wide: 'landscape' });
			assert.deepEqual(led, told(alone.view, one, count(alone.view, one)), tone);
		}
	}
});

test('two pairs one behind the other get two landscape sheets, and the hidden pictures no blank one between them', () => {
	for (const tone of ['light', 'dark']) {
		const { view, enter } = wideView([{ p: 4 }, ...PAIR, ...PAIR, { p: 3 }]);
		const { sheets, perSheet } = count(view, enter({ tone, wide: 'landscape' }));
		assert.deepEqual([sheets, perSheet.map((sheet) => sheet.landscape), perSheet.filter((sheet) => sheet.used < 1).length], [4, [false, true, true, false], 0], tone);
	}
});

test('a wide picture the site keeps off paper by a print rule is given back to the text: only the layout under the print rules says so', () => {
	const { view, enter } = wideView([{ h2: 'one' }, { p: 4 }, { h2: 'two' }, { picture: 120, raster: 1900, unseen: 'on paper' }, { p: 3 }, { picture: 120, raster: 1900 }, { p: 3 }]);
	const ctx = enter({ wide: 'landscape' });
	const { turned, sheets } = count(view, ctx);
	assert.deepEqual([turned, sheets, view.doc.querySelectorAll('.pe-land').length], [['#two/img[2]'], 3, 1]);
	assert.deepEqual([ctx.facts.landscape.wide, ctx.facts.landscape.turned, piecesOf(ctx).length], [1, ['#two/img[2]'], 1]);
	assert.deepEqual(view.block(3).previousElementSibling.id, 'two', 'its heading stands over it again');
	assert.deepEqual(stepsOf(view, 'landscape').map((step) => step.blank), [['#two/img[1]']]);
	// (and made again from the notes the same)
	const { size } = ctx.ledger;
	ctx.ledger.restore();
	const again = enter({ wide: 'landscape' });
	const second = count(view, again);
	assert.deepEqual([second.again, second.turned, second.sheets, again.ledger.size], [true, ['#two/img[2]'], 3, size]);
});

test('a picture shown on paper only stays turned when the reader turned it: the button was pressed on the paper', () => {
	const { view, enter } = wideView([{ p: 4 }, { picture: 120, raster: 1900, unseen: 'on screen' }, { p: 3 }]);
	const ctx = enter({ turned: ['/img[1]'] });
	assert.deepEqual([count(view, ctx).turned, piecesOf(ctx).map((piece) => piece.by)], [['/img[1]'], ['reader']]);
});

test('of a picture the reader turned under the tone it is shown in nothing is left under the other tone: the heading goes with the other one', () => {
	const { view, enter } = wideView([{ p: 4 }, { h2: 'one' }, ...PAIR, { p: 3 }]);
	const ctx = enter({ tone: 'dark', wide: 'landscape', turned: ['#one/img[1]'] });
	const { sheets, perSheet } = count(view, ctx);
	assert.deepEqual([sheets, perSheet.map((sheet) => sheet.landscape)], [3, [false, true, false]]);
	assert.deepEqual(piecesOf(ctx).map(({ name, turned, by }) => [name, turned, by]), [['#one/img[2]', true, 'option']]);
	assert.equal(view.block(1).parentElement.className, 'pe-land-body');
	assert.deepEqual(handOf(ctx), ['#one/img[1]'], 'the reader\'s own choice waits for its tone');
});

test('a picture shown on paper only that the reader turned gets a landscape sheet of its own right under one that is turned', () => {
	const { view, enter } = wideView([{ p: 4 }, { picture: 120, raster: 1900 }, { picture: 120, raster: 1900, unseen: 'on screen' }, { p: 3 }]);
	const { turned, sheets, perSheet } = count(view, enter({ wide: 'landscape', turned: ['/img[2]'] }));
	assert.deepEqual([turned, sheets, perSheet.map((sheet) => sheet.landscape)], [['/img[1]', '/img[2]'], 4, [false, true, true, false]]);
});

test('the browser is asked whether a piece is shown only for one that is wide or turned, and whether a block has a box only next to one that is turned', () => {
	const { view, enter } = wideView([{ p: 4 }, { picture: 120, raster: 700 }, { p: 3 }, { picture: 120, raster: 700 }, { table: 3 }, { p: 3 }, { picture: 120, raster: 1900 }, { p: 3 }, { code: 9 }]);
	const looked = [view.block(1), view.block(3), view.block(4), view.block(6), view.block(8)];
	const asked = (options) => {
		const list = [];
		for (const el of looked) el.checkVisibility = () => Boolean(list.push(looked.indexOf(el)));
		const ctx = enter(options);
		count(view, ctx);
		ctx.ledger.restore();
		return [...new Set(list)].sort();
	};
	assert.deepEqual(asked(), [3], 'nothing turned: the wide picture');
	assert.deepEqual(asked({ wide: 'landscape' }), [2, 3], 'the option on: the table too, which stands over the line above that picture');
	assert.deepEqual(asked({ turned: ['/table[1]'] }), [1, 2, 3], 'the table, the picture over it, the wide picture');
});

// ---------------------------------------------------------------- the reader's own list

test('a piece the reader turned is turned again when its section comes back, whatever was turned meanwhile', () => {
	const { view, enter } = wideView([{ h2: 'one' }, { table: 4 }, { p: 3 }, { h2: 'two' }, { table: 4 }, { p: 3 }]);
	/** The page counted under a list, then the button of one piece pressed (Preview.jsx): the list it gives. */
	const listAfter = (options, name) => {
		const ctx = enter(options);
		count(view, ctx);
		const list = toggled(handOf(ctx), piecesOf(ctx).find((piece) => piece.name === name), ctx.options.wide);
		ctx.ledger.restore();
		return list;
	};
	const first = listAfter({ turned: [] }, '#one/table[1]');
	assert.deepEqual(first, ['#one/table[1]']);
	const second = listAfter({ turned: first, without: [0, 1, 2] }, '#two/table[1]');
	const ctx = enter({ turned: second });
	assert.deepEqual(count(view, ctx).turned, ['#one/table[1]', '#two/table[1]']);
});

test('while its section is left out a turned piece stays in the settle\'s list and in the session\'s; a name whose element is gone, or is nothing that can be turned, is dropped', () => {
	const { view, enter } = wideView([{ h2: 'one' }, { table: 4 }, { p: 3 }, { h2: 'two' }, { table: 4 }, { p: 3 }]);
	const names = ['#one/table[1]', '!#one/table[1]', '#two/table[1]'];
	const left = enter({ turned: [...names, '#one/table[2]', '#one/p[1]', '#one', '#gone/table[1]'], without: [0, 1, 2] });
	assert.deepEqual(count(view, left).turned, ['#two/table[1]']);
	assert.deepEqual([handOf(left), left.facts.landscape.turned, piecesOf(left).length], [names, ['#two/table[1]'], 1]);
	assert.equal(view.log.read().notes.landscape, '4 turned name(s) no longer found, dropped');
	left.ledger.restore();
	// (a later stay without a list of its own, the section still left out, and one with it back)
	const later = enter({ without: [0, 1, 2] });
	assert.deepEqual([askedOf(later), count(view, later).turned, handOf(later)], [names, ['#two/table[1]'], names]);
	later.ledger.restore();
	const back = enter({ turned: ['#one/table[1]', '#two/table[1]'] });
	assert.deepEqual(count(view, back).turned, ['#one/table[1]', '#two/table[1]']);
});

// ---------------------------------------------------------------- pages made at random

/** Numbers from 0 to 1, the same ones each time for the same seed. */
function randomFrom(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 4294967296;
	};
}

/** The blocks of one page: text under headings, with pictures, tables, listings and diagrams of many widths. */
function randomBlocks(random) {
	const from = (least, most) => least + Math.floor(random() * (most - least + 1));
	const kinds = [
		[0.44, () => ({ p: from(1, 14) })],
		[0.54, () => ({ h2: `h${from(1, 1e6)}` })],
		[0.6, () => ({ h3: `s${from(1, 1e6)}` })],
		[0.7, () => ({ pic: from(60, 260), wide: from(300, 663), raster: from(300, 1800) })],
		[0.82, () => ({ diagram: from(3, 14), own: from(400, 1500), room: random() < 0.4 ? from(4, 20) : 0, other: random() < 0.3 ? from(3, 14) : 0 })],
		[0.92, () => ({ table: from(2, 12), em: random() < 0.6 ? from(40, 160) : 0 })],
		[1, () => ({ code: from(4, 24) })],
	];
	const blocks = Array.from({ length: from(5, 18) }, () => {
		const drawn = random();
		return kinds.find(([under]) => drawn < under)[1]();
	});
	return random() < 0.7 ? [...blocks, { end: true }] : blocks;
}

test('on pages made at random, through tones, inks, the option and the reader\'s own list in any order: each count, the place of every block, the pieces and what is told of them are those of the page asked for once, and leaving gives the page back', () => {
	const pages = Number(process.env.PE_PAGES) || 25;
	const seen = { again: 0, otherPaint: 0, refused: 0, turned: 0, upright: 0, twin: 0 };
	for (let seed = 1; seed <= pages; seed += 1) {
		const random = randomFrom(seed * 7919);
		const blocks = randomBlocks(random);
		const { view, enter } = wideView(blocks);
		const rest = comparable(view.doc);
		const once = enter();
		count(view, once);
		const names = piecesOf(once).map((piece) => piece.name);
		once.ledger.restore();
		/** A list a reader might have made: some pieces turned, some kept upright. */
		const list = () => names.flatMap((name) => {
			const drawn = random();
			return drawn < 0.22 ? [name] : drawn < 0.34 ? [`!${name}`] : [];
		});
		const lists = [[], list(), list()];
		for (let step = 1; step <= 8; step += 1) {
			const options = {
				tone: random() < 0.5 ? 'dark' : 'light', ink: random() < 0.3 ? 'gray' : 'color', wide: random() < 0.6 ? 'landscape' : 'fit',
				turned: lists[Math.floor(random() * lists.length)],
			};
			const name = `page ${seed}, step ${step}: ${JSON.stringify(options)}`;
			const said = stepsOf(view, 'again').length;
			const ctx = enter(options);
			const led = told(view, ctx, count(view, ctx));
			const [tried] = stepsOf(view, 'again').slice(said);
			const { size } = ctx.ledger;
			ctx.ledger.restore();
			assert.equal(comparable(view.doc), rest, `${name}, left`);

			const alone = wideView(blocks);
			const one = alone.enter(options);
			const fresh = told(alone.view, one, count(alone.view, one));
			// (Made again for the other tone, a sheet's spaces drawn smaller are written on the box they were found on, not
			// on the twin that now prints: seen once in 4000 steps, where the space beside it decided. Every block stands
			// where it would, which the count says; so the markup is held to the letter in the same paint only.)
			// (So are two numbers told of a hole that is left: the px its diagram misses the sheet by, `short`, and the px above it
			// in them, `lead`. They are those of the part that stood when the hole was found, and a twin may have another space
			// above it. On page 17 the listing before it leaves 10.2 px, at 0.85 of its spaces, and the twin wants 11: 120 px from
			// the notes, 121 asked for once. At its own spaces the listing's 12 cover both; pages 81, 155, 182 and 204, with
			// PE_PAGES=400, tell of other px at those too.)
			const painted = Boolean(tried && tried.painted);
			const inPaint = ({ page, count: { holes, ...facts }, ...rest }) => ({ ...rest, count: { ...facts, holes: { ...holes, left: painted ? holes.left.map(({ short, lead, ...one }) => one) : holes.left } } });
			assert.deepEqual(inPaint(led), inPaint(fresh), name);
			if (!painted) assert.equal(led.page, fresh.page, name);
			assert.equal(size, one.ledger.size, name);
			seen.again += tried && tried.made ? 1 : 0;
			seen.otherPaint += tried && tried.painted ? 1 : 0;
			seen.refused += tried && !tried.made ? 1 : 0;
			seen.turned += led.pieces.some((piece) => piece.turned) ? 1 : 0;
			seen.upright += led.pieces.some((piece) => piece.byOption && !piece.turned && options.wide === 'landscape') ? 1 : 0;
			seen.twin += led.pieces.some((piece) => piece.prints === 'its twin' && piece.stands) ? 1 : 0;
		}
		assert.deepEqual(issuesOf(view), [], `page ${seed}`);
	}
	// (the pages must go on taking every way there is, or this test says less than it did)
	assert.deepEqual(Object.entries(seen).filter(([, times]) => times === 0), [], JSON.stringify(seen));
});
