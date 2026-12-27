/**
 * codes-check.test.mjs: a second reading of the edition's codes (../qr/address.js, ../qr/draw.js, ../qr/mark.js) and of
 * the wait for what a choice asks for (../lifecycle.js), by somebody who wrote neither. For every length of an address a
 * card's code is read off the picture as it is drawn: how much of each block the mark's white square takes, reckoned
 * here from the standard's own tables and the order its modules are laid in; that the square and the mark stand in the
 * middle, on whole modules, clear of the finder and timing patterns; and that no module is too small to be read on the
 * white sheet or on the dark one's plate. Then what a site gets that switches the mark off, and when a press of Print
 * is answered that follows one still waiting. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   BLOCKS is the standard's table of error correction (ISO/IEC 18004) for the versions and levels that may carry the
 *   mark: a level or a version more needs its line there. The place under test is CARD, the cards' own. The last three
 *   cases were written as `todo`, each on a fault as it stood, and hold what mended it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import frame, { CODE_PLACE as CARD } from '../forms/frame.js';
import title from '../furniture/title.js';
import { createEngine } from '../lifecycle.js';
import { codeTo } from '../qr/address.js';
import { encode } from '../qr/encode.js';
import mark from '../qr/mark.js';
import { runApply, runReady } from '../registry.js';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';
import { fakeImage, formsView } from './formsPage.mjs';

/** The narrowest module that was still read at 150 dots per inch, in pixels (the brief's number). */
const READS_FROM_PX = 2.85;

/** The most of what a block can correct that the mark may take. */
const MOST_TAKEN = 0.5;

/** For each version and level that may carry the mark: codewords of correction a block, then [how many blocks, data codewords in each]. */
const BLOCKS = {
	3: { Q: [18, [2, 17]], H: [22, [2, 13]] },
	4: { Q: [26, [2, 24]], H: [16, [4, 9]] },
	5: { Q: [18, [2, 15], [2, 16]], H: [22, [2, 11], [2, 12]] },
	6: { Q: [24, [4, 19]], H: [28, [4, 15]] },
	7: { Q: [18, [2, 14], [4, 15]], H: [26, [4, 13], [1, 14]] },
	8: { Q: [22, [4, 18], [2, 19]], H: [26, [4, 14], [2, 15]] },
	9: { Q: [20, [4, 16], [4, 17]], H: [24, [4, 12], [4, 13]] },
	10: { Q: [24, [6, 19], [2, 20]], H: [28, [6, 15], [2, 16]] },
};
const ALIGNMENT = { 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

/** The codeword each module of a version belongs to, by the standard's walk: up and down in pairs of columns, from the right. */
function codewordsOf(version) {
	const size = 4 * version + 17;
	const taken = Array.from({ length: size }, () => new Array(size).fill(false));
	const take = (top, bottom, left, right) => {
		for (let y = Math.max(0, top); y < Math.min(size, bottom); y += 1) for (let x = Math.max(0, left); x < Math.min(size, right); x += 1) taken[y][x] = true;
	};
	take(0, 9, 0, 9);
	take(0, 9, size - 8, size);
	take(size - 8, size, 0, 9);
	take(6, 7, 0, size);
	take(0, size, 6, 7);
	const centres = ALIGNMENT[version];
	const last = centres.at(-1);
	for (const y of centres) for (const x of centres) if (![[6, 6], [6, last], [last, 6]].some(([a, b]) => a === y && b === x)) take(y - 2, y + 3, x - 2, x + 3);
	if (version >= 7) {
		take(0, 6, size - 11, size - 8);
		take(size - 11, size - 8, 0, 6);
	}
	const owner = Array.from({ length: size }, () => new Array(size).fill(null));
	let bit = 0;
	let up = true;
	for (let right = size - 1; right > 0; right -= 2) {
		if (right === 6) right -= 1;
		for (let step = 0; step < size; step += 1) {
			const y = up ? size - 1 - step : step;
			for (const x of [right, right - 1]) {
				if (taken[y][x]) continue;
				owner[y][x] = Math.floor(bit / 8);
				bit += 1;
			}
		}
		up = !up;
	}
	return owner;
}

/** The block each codeword belongs to, in the order they are sent: the blocks' data in turn, then their correction in turn. */
function blocksOf(version, level) {
	const [correction, ...groups] = BLOCKS[version][level];
	const data = groups.flatMap(([many, codewords]) => new Array(many).fill(codewords));
	const sent = [];
	for (let i = 0; i < Math.max(...data); i += 1) data.forEach((codewords, block) => { if (i < codewords) sent.push(block); });
	for (let i = 0; i < correction; i += 1) data.forEach((_, block) => sent.push(block));
	return { sent, corrects: Math.floor(correction / 2) };
}

/** A code as it is drawn: its dark modules and the mark's box, in modules from the code's own corner, the side of the picture's box in inches, and a module's width there. */
function readBack(svg) {
	const quiet = svg.querySelector('rect').getAttribute('rx') === null ? 1 : 4;
	const size = Number(svg.querySelector('rect').getAttribute('width')) - 2 * quiet;
	const dark = Array.from({ length: size }, () => new Array(size).fill(false));
	for (const [, x, y, wide] of svg.querySelector('path').getAttribute('d').matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
		for (let i = 0; i < Number(wide); i += 1) dark[Number(y) - quiet][Number(x) - quiet + i] = true;
	}
	const image = svg.querySelector('image');
	const box = image && Object.fromEntries(['x', 'y', 'width', 'height'].map((name) => [name, Number(image.getAttribute(name)) - (name.length === 1 ? quiet : 0)]));
	const inches = Number.parseFloat(svg.getAttribute('width'));
	return { size, dark, box, inches, module: inches / Number(svg.getAttribute('viewBox').split(' ')[2]) };
}

/** An address of `bytes` bytes, no two lengths alike in their letters. */
const addressOf = (bytes) => `https://site.test/${Array.from({ length: bytes - 18 }, (_, i) => 'abcdefghijklmnopqrstuvwxyz-0123456789'[(i * 7 + bytes) % 37]).join('')}`;

/** A context whose page view holds the site's mark. */
function markedContext(options) {
	const view = formsView();
	view.contextFor().cache.set('qr:mark', { address: 'data:image/svg+xml;base64,TUFSSw==', making: Promise.resolve(null) });
	return view.contextFor(options);
}

test('the mark takes no more than half of what any block can correct, in the middle, on whole modules, clear of the finders and the timing, at every length of an address', () => {
	const ctx = markedContext({ tone: 'light' });
	const taken = new Map();
	for (let bytes = 18; bytes <= 151; bytes += 1) {
		const address = addressOf(bytes);
		const code = codeTo(ctx, address, CARD, 'x');
		assert.equal(code.marked, true, `${bytes} bytes`);
		const { size, dark, box } = readBack(code.svg);
		assert.equal(size, 4 * code.version + 17);
		assert.ok(Math.abs(2 * box.x + box.width - size) < 0.01 && Math.abs(2 * box.y + box.height - size) < 0.01, `${bytes} bytes: the mark is in the middle`);
		// The white square: the least odd number of modules that leaves the mark half a module of white at each side.
		const half = Math.ceil(box.width + 1);
		const side = half + (half % 2 === 0 ? 1 : 0);
		const from = (size - side) / 2;
		const covered = (y, x) => [y, x].every((at) => at >= from && at < from + side);
		const drawn = encode(address, code.level).modules.every((row, y) => row.every((on, x) => dark[y][x] === (on && !covered(y, x))));
		assert.ok(drawn, `${bytes} bytes: every module outside the square is drawn, none inside it`);
		assert.ok(from >= 9 && from + side <= size - 9, `${bytes} bytes: clear of the finders, their edges and the timing`);
		const key = `${code.level}${code.version} ${side}`;
		if (!taken.has(key)) {
			const owner = codewordsOf(code.version);
			const { sent, corrects } = blocksOf(code.version, code.level);
			const hit = new Map();
			for (let y = from; y < from + side; y += 1) for (let x = from; x < from + side; x += 1) {
				const codeword = owner[y][x];
				if (codeword === null || codeword >= sent.length) continue;
				if (!hit.has(sent[codeword])) hit.set(sent[codeword], new Set());
				hit.get(sent[codeword]).add(codeword);
			}
			taken.set(key, Math.max(...Array.from(hit.values(), (codewords) => codewords.size)) / corrects);
		}
		assert.ok(taken.get(key) <= MOST_TAKEN, `${bytes} bytes (${key}): ${Math.round(taken.get(key) * 100)}% of what a block can correct`);
	}
	const looked = new Set(Array.from(taken.keys(), (key) => key.split(' ')[0]));
	assert.deepEqual(Array.from(looked).sort(), ['H3', 'H4', 'H5', 'H6', 'H7', 'Q10', 'Q6', 'Q7', 'Q8', 'Q9'], 'every code a card can have was looked at');
});

test('no module of any code is too small to be read, on the white sheet and on the plate, and the box of both is as wide', () => {
	const [light, dark] = [markedContext({ tone: 'light' }), markedContext({ tone: 'dark' })];
	for (let bytes = 18; bytes <= 271; bytes += 1) {
		const codes = [light, dark].map((ctx) => codeTo(ctx, addressOf(bytes), CARD, 'x'));
		const [one, other] = codes.map((code) => readBack(code.svg));
		assert.equal(one.inches, other.inches, `${bytes} bytes`);
		for (const { module } of [one, other]) assert.ok(module * 150 >= READS_FROM_PX - 1e-3, `${bytes} bytes: ${module * 150} px`);
		assert.equal(codes[0].marked, bytes <= 151, `${bytes} bytes`);
	}
	assert.equal(codeTo(light, addressOf(272), CARD, 'x'), null, 'past that there is no code: the address stands in words');
});

test('a site that switches the mark off prints plain codes, with its title block on as well', async () => {
	const view = formsView({ config: { forms: { mark: false } }, build: (doc) => [h(doc, 'div', {}, h(doc, 'iframe', { src: 'https://example.com/one' }))] });
	view.doc.body.appendChild(h(view.doc, 'a', { class: 'navbar__logo', href: '/' }, h(view.doc, 'img', { src: '/img/logo.svg', alt: '' })));
	let read = 0;
	view.win.fetch = async () => { read += 1; return { ok: true, status: 200, blob: async () => ({}) }; };
	view.win.Image = fakeImage(() => [300, 100]);
	view.win.FileReader = class { readAsDataURL() { this.result = 'data:image/svg+xml;base64,TUFSSw=='; queueMicrotask(() => this.onload()); } };
	const lists = { forms: [frame], fit: [], furniture: [title, mark] };
	await runReady(view.contextFor({}, { idle: true }), lists);
	runApply(view.contextFor(), lists);
	assert.deepEqual(view.text.querySelectorAll('.pe-online-qr svg, .pe-mast-qr svg').map((svg) => Boolean(svg.querySelector('image'))), [false, false]);
	assert.equal(read, 0, 'and its logo is not read');
});

/** A page whose text has a form that asks for something with `docs: 'first'`, which never comes. */
function pageThatWaits() {
	const win = fakeWindow();
	docsPage(win);
	const asker = { id: 'asker', order: 1, find: (ctx) => [ctx.text], asked: (ctx) => ctx.options.docs !== 'card', ready: () => new Promise(() => {}), apply() {} };
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [asker], fit: [], furniture: [] },
		settle: () => ({ exact: true, paper: 'a4', textArea: { w: 641, h: 945 }, sheets: 1, blocks: [], headings: new Map(), perSheet: [], ms: 1, rounds: 1, converged: true, holes: { before: 0, closed: [], left: [] } }),
		afterEnter() {},
		afterCount() {},
	});
	return { win, edition: engine.setPage({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false }) };
}

/** Lets every promise that is already kept run on. */
const settled = async () => { for (let i = 0; i < 20; i += 1) await null; };

test('a press of Print once the reader took back the choice that was waited for is answered at once, and once', async () => {
	const { win, edition } = pageThatWaits();
	edition.enter({ docs: 'card' }, { studio: true });
	edition.apply({ docs: 'first' });
	edition.print();
	edition.apply({ docs: 'card' });
	assert.equal(edition.faces(), null, 'nothing is waited for any more');
	edition.print();
	await settled();
	assert.equal(win.printed, 1);
});

test('a press of Print in a new stay is answered at once, and once: the press of the stay before was called off when the reader left', async () => {
	const { win, edition } = pageThatWaits();
	edition.enter({ docs: 'first' }, { studio: true });
	edition.print();
	edition.exit();
	edition.enter({ docs: 'card' }, { studio: true });
	edition.print();
	await settled();
	assert.equal(win.printed, 1);
});
