/**
 * scale.test.mjs: measure/scale.js against a model of how Chrome sizes a border: the length times the
 * layout's scale (the window's scale times every zoom above, kept and multiplied as floats), rounded down to
 * whole device pixels and never under one; the style then says it in px of the box (over the same scale), to
 * six digits. The model is what a real Chrome showed at scales of 1, 1.5 and 2; the proof in a real browser is
 * the hub's print proof with its browser started at a scale of 2.
 *
 * HOW TO CHANGE IT
 *   The model of the browser: used() and fakeWindow(). A new way the scale can be said or read gets a window of
 *   its own here (real: what the layout is made at; said: what devicePixelRatio reports). `screen` moves a
 *   window to another screen. The probe's box goes under <html>: a window whose <body> takes it has no <html>
 *   to give and reads nothing.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backFor, dialogRule, holdPaperScale, paperScale, scaleRules, zoomFor } from '../measure/scale.js';

const f32 = Math.fround;

/** A used border width as the style says it: `px` under a layout scale of `scale` (floats multiplied), six digits. */
function used(px, scale) {
	const device = Math.max(1, Math.floor(px * scale));
	return `${Number((device / scale).toPrecision(6))}px`;
}

/** A window that lays out at `real` and says `said`, with the zoom the engine needs (`modern`) or without. */
function fakeWindow({ real, said = real, modern = true, broken = false }) {
	const boxes = [];
	const screen = { real };
	const doc = {
		createElement() {
			const style = new Map();
			return {
				attributes: new Map(),
				setAttribute(name, value) {
					this.attributes.set(name, value);
				},
				style: { setProperty: (name, value) => style.set(name, value) },
				own: style,
				remove() {
					boxes.splice(boxes.indexOf(this), 1);
				},
			};
		},
		body: {},
		documentElement: {
			appendChild(box) {
				boxes.push(box);
			},
		},
	};
	const win = {
		devicePixelRatio: said,
		Element: function Element() {},
		getComputedStyle(box) {
			if (broken) throw new Error('no style');
			const scale = f32(f32(screen.real) * f32(Number(box.own.get('zoom') || 1)));
			const [top, right] = box.own.get('border-width').split(' ').map((part) => parseFloat(part));
			return { borderTopWidth: used(top, scale), borderRightWidth: used(right, scale) };
		},
	};
	if (modern) win.Element.prototype.currentCSSZoom = 1;
	return { ctx: { win, doc, caps: { exactCount: true } }, boxes, screen };
}

test('the zoom is the least float that brings the scale to no less than one', () => {
	for (const scale of [0.5, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 4 / 3, 1.5, 1.75, 2, 2.2, 2.5, 2.75, 3, 3.5, 4, 5]) {
		const zoom = zoomFor(scale);
		const s = f32(scale);
		assert.ok(f32(s * zoom) >= 1, `${scale}: under one`);
		const under = new Float32Array([zoom]);
		new Uint32Array(under.buffer)[0] -= 1;
		assert.ok(f32(s * under[0]) < 1, `${scale}: not the least`);
		assert.ok(Math.abs(backFor(scale, zoom) / s - 1) < 2e-7, `${scale}: back`);
	}
	assert.equal(zoomFor(2), 0.5);
	assert.equal(backFor(2, 0.5), 2);
	assert.equal(zoomFor(1), 1);
	assert.equal(zoomFor(0), 1);
	assert.equal(zoomFor(NaN), 1);
});

test('a screen of paper\'s scale: nothing is written', () => {
	const { ctx, boxes } = fakeWindow({ real: 1 });
	const paper = paperScale(ctx);
	assert.deepEqual(paper, { zoom: 1, back: 1, sure: true, scale: 1 });
	assert.equal(scaleRules(paper), '');
	assert.equal(dialogRule(paper), '');
	assert.equal(boxes.length, 0, 'the probe is gone');
});

test('a dense screen: the zoom of one half, drawn back at two', () => {
	const { ctx, boxes } = fakeWindow({ real: 2 });
	const paper = paperScale(ctx);
	assert.deepEqual(paper, { zoom: 0.5, back: 2, sure: true, scale: 2 });
	assert.equal(scaleRules(paper), ' zoom: 0.5 !important; transform: scale(2) !important; transform-origin: 0 0 !important;');
	assert.equal(dialogRule(paper), ' body > dialog { zoom: 2 !important; }');
	assert.equal(boxes.length, 0);
});

test('scales that are no power of two, and a window zoomed out', () => {
	for (const real of [0.5, 0.75, 0.8, 0.9, 1.1, 1.25, 4 / 3, 1.5, 1.75, 2.2, 2.5, 3, 4]) {
		const { ctx } = fakeWindow({ real: f32(real) });
		const paper = paperScale(ctx);
		assert.equal(paper.sure, true, `${real}`);
		assert.equal(paper.zoom, zoomFor(real), `${real}`);
		assert.ok(f32(f32(real) * paper.zoom) >= 1, `${real}`);
		assert.ok(Math.abs(paper.back * paper.zoom - 1) < 3e-7, `${real}`);
	}
});

test('the window says another ratio than it lays out at (an emulated device)', () => {
	// (a test's viewport says 1 on a screen of 2)
	let paper = paperScale(fakeWindow({ real: 2, said: 1 }).ctx);
	assert.deepEqual(paper, { zoom: 0.5, back: 2, sure: true, scale: 2 });
	// (the developer tools' device bar says 3 on a screen of 1)
	paper = paperScale(fakeWindow({ real: 1, said: 3 }).ctx);
	assert.deepEqual(paper, { zoom: 1, back: 1, sure: true, scale: 1 });
	// (a reading that is a plain step is taken for it)
	paper = paperScale(fakeWindow({ real: 1.5, said: 1 }).ctx);
	assert.equal(paper.zoom, zoomFor(1.5));
	assert.equal(paper.sure, true);
	// (one that is not is used, and not trusted to the last digit)
	paper = paperScale(fakeWindow({ real: f32(4 / 3), said: 1 }).ctx);
	assert.ok(Math.abs(paper.zoom - 0.75) < 1e-6);
	assert.equal(paper.sure, false);
});

test('where the zoom cannot be had or the style cannot be read, the layout stays the screen\'s', () => {
	assert.deepEqual(paperScale(fakeWindow({ real: 2, modern: false }).ctx), { zoom: 1, back: 1, sure: false, scale: 2 });
	assert.deepEqual(paperScale(fakeWindow({ real: 1, modern: false }).ctx), { zoom: 1, back: 1, sure: true, scale: 1 });
	const lost = fakeWindow({ real: 2, broken: true });
	assert.deepEqual(paperScale(lost.ctx), { zoom: 1, back: 1, sure: false, scale: 2 });
	assert.equal(lost.boxes.length, 0, 'the probe is gone after a throw');
	// (a page of the tests, with no Element and no ratio)
	assert.deepEqual(paperScale({ win: {}, doc: {}, caps: { exactCount: true } }), { zoom: 1, back: 1, sure: true, scale: 1 });
});

test('an engine whose count is an estimate is left alone', () => {
	const { ctx, boxes } = fakeWindow({ real: 2 });
	ctx.caps = { exactCount: false };
	const paper = paperScale(ctx);
	assert.deepEqual(paper, { zoom: 1, back: 1, sure: true, scale: 1 });
	assert.equal(scaleRules(paper), '');
	assert.equal(boxes.length, 0);
});

/** A ledger that puts a node into the page, as far as these tests look: what it was given, and the node in the page. */
function fakeLedger() {
	const put = [];
	return {
		put,
		insert(node, parent, before) {
			node.isConnected = true;
			put.push({ node, parent, before });
		},
	};
}

const AT_TWO = 'body { zoom: 0.5 !important; transform: scale(2) !important; transform-origin: 0 0 !important; width: 50%; } body > dialog { zoom: 2 !important; }';

test('held, the page stands at paper\'s scale: one rule for the screen, through the ledger', () => {
	const { ctx, boxes } = fakeWindow({ real: 2 });
	ctx.doc.head = {};
	ctx.ledger = fakeLedger();
	assert.deepEqual(holdPaperScale(ctx), { zoom: 0.5, back: 2, sure: true, scale: 2 });
	assert.equal(ctx.ledger.put.length, 1);
	const [{ node, parent, before }] = ctx.ledger.put;
	assert.equal(parent, ctx.doc.head);
	assert.equal(before, null);
	assert.equal(node.attributes.get('media'), 'screen');
	assert.equal(node.textContent, AT_TWO);
	assert.equal(boxes.length, 0, 'the probe is gone');
});

test('at a scale of 1, in another engine and with no ledger nothing is held', () => {
	const plain = fakeWindow({ real: 1 });
	plain.ctx.doc.head = {};
	plain.ctx.ledger = fakeLedger();
	assert.deepEqual(holdPaperScale(plain.ctx), { zoom: 1, back: 1, sure: true, scale: 1 });
	assert.equal(plain.ctx.ledger.put.length, 0);
	const other = fakeWindow({ real: 2 });
	other.ctx.caps = { exactCount: false };
	other.ctx.doc.head = {};
	other.ctx.ledger = fakeLedger();
	assert.deepEqual(holdPaperScale(other.ctx), { zoom: 1, back: 1, sure: true, scale: 1 });
	assert.equal(other.ctx.ledger.put.length, 0);
	const bare = fakeWindow({ real: 2 });
	assert.deepEqual(holdPaperScale(bare.ctx), { zoom: 0.5, back: 2, sure: true, scale: 2 });
});

test('a rule that stands follows the window to another screen, and is left alone once it is out of the page', () => {
	const { ctx, screen } = fakeWindow({ real: 2 });
	ctx.doc.head = {};
	ctx.ledger = fakeLedger();
	holdPaperScale(ctx);
	const [{ node }] = ctx.ledger.put;
	paperScale(ctx);
	assert.equal(node.textContent, AT_TWO, 'the same screen: as it was');
	screen.real = 1;
	ctx.win.devicePixelRatio = 1;
	assert.deepEqual(paperScale(ctx), { zoom: 1, back: 1, sure: true, scale: 1 });
	assert.equal(node.textContent, '', 'a screen of 1: the rule says nothing');
	screen.real = 2;
	ctx.win.devicePixelRatio = 2;
	paperScale(ctx);
	assert.equal(node.textContent, AT_TWO, 'back on the dense screen');
	node.isConnected = false;
	screen.real = 1;
	ctx.win.devicePixelRatio = 1;
	paperScale(ctx);
	assert.equal(node.textContent, AT_TWO, 'taken out of the page: not touched');
});

test('the box that reads the screen stands beside <body>: a zoom on <body> does not reach it', () => {
	const { ctx } = fakeWindow({ real: 2 });
	const under = [];
	ctx.doc.documentElement.appendChild = (box) => under.push(box);
	ctx.doc.body.appendChild = () => assert.fail('the probe went into <body>');
	paperScale(ctx);
	assert.equal(under.length, 1);
});
