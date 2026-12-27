/**
 * la2-specks.test.mjs: attacks on what is an animation and what is none (../page.js isAnimation, ../forms/animation.js):
 * a speck that counts readers in the ways a page writes one, a GIF of one frame, and both among real animations when the
 * options change and when the edition ends. Seen on made-up pages in a real browser as well. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A page is a list of pictures, each the attributes it has and what the browser says of its file (seen).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import animation from '../forms/animation.js';
import { describePage, findRoots, isAnimation } from '../page.js';
import { runApply, runReady } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, listsOf, textOf } from './formsPage.mjs';

/** A decoder of the browser's: a file named one-*.gif holds one frame, any other twenty that differ. */
function decoder() {
	return class {
		constructor({ data }) {
			this.count = data.one ? 1 : 20;
			this.tracks = { ready: Promise.resolve(), selectedTrack: { frameCount: this.count } };
			this.completed = Promise.resolve();
		}

		async decode({ frameIndex }) {
			return { image: { shade: frameIndex < 10 ? 0 : 200, displayWidth: 300, displayHeight: 100, close() {} } };
		}

		close() {}
	};
}

/** What the browser says of a picture: loaded at this size, not there, or not asked for yet. */
const seen = (w, high) => ({ complete: true, naturalWidth: w, naturalHeight: high });
const NOT_THERE = seen(0, 0);
const NOT_YET = Object.freeze({ complete: false, naturalWidth: 0, naturalHeight: 0 });

/** A page of these pictures ([attributes, what the browser says]), each in a paragraph; another site's file cannot be read. */
function gifPage(list) {
	const pictures = [];
	const view = formsView({
		build: (doc) => list.map(([attrs, says]) => {
			const picture = Object.assign(h(doc, 'img', { alt: 'made up', ...attrs }), says);
			pictures.push(picture);
			return h(doc, 'p', {}, 'Made-up words, then: ', picture);
		}),
	});
	view.win.ImageDecoder = decoder();
	view.win.fetch = async (url) => {
		if (/^https:\/\/other/.test(url)) throw new TypeError('Failed to fetch');
		return { arrayBuffer: async () => ({ one: /one-/.test(url) }) };
	};
	return { view, pictures };
}

/** What stands after each picture on paper: a class name, or null. */
const after = (pictures) => pictures.map((picture) => (picture.nextSibling ? picture.nextSibling.getAttribute('class') : null));

test('a speck by any one side, however the number is written; a share, an em, a word or nothing says nothing of the size', () => {
	const { view } = gifPage([]);
	const ask = (attrs, says = NOT_THERE) => isAnimation(Object.assign(h(view.doc, 'img', { src: 'https://other.test/x.gif', ...attrs }), says));
	for (const attrs of [{ width: '1' }, { height: '1' }, { width: ' 1 ', height: '200' }, { width: '0' }, { height: '0px' }, { width: '7.9' }, { width: '300', height: '4px' }]) {
		assert.equal(ask(attrs), false, JSON.stringify(attrs));
	}
	for (const attrs of [{}, { width: '' }, { width: '8' }, { width: '100%' }, { width: '1em' }, { height: 'auto' }, { width: '5%', height: '5%' }]) {
		assert.equal(ask(attrs), true, JSON.stringify(attrs));
	}
	assert.equal(ask({}, seen(1, 1)), false);
	assert.equal(ask({ width: '100%' }, seen(1, 1)), false, 'a speck stretched over the line is one all the same');
	assert.equal(ask({}, seen(600, 6)), false, 'a moving line');
	assert.equal(ask({ width: '640', height: '360' }, seen(640, 360)), true);
	for (const src of ['/a.GIF', '/a.gif?t=1&u=2']) assert.equal(ask({ src }, seen(300, 100)), true, src);
	for (const src of ['/a.gif.png', '/gif', '']) assert.equal(ask({ src }, seen(300, 100)), false, src);
});

test('specks, a still and a film on one page: each its own form at both choices, after a click as after a fresh start, and the page as it was', async () => {
	const list = [
		[{ src: '/count.gif' }, seen(1, 1)],
		[{ src: '/one-chart.gif' }, seen(300, 100)],
		[{ src: '/film.gif' }, seen(300, 100)],
		[{ src: 'https://other.test/one-far.gif' }, seen(300, 100)],
		[{ src: 'https://other.test/count.gif', width: '1', height: '1' }, NOT_THERE],
		[{ src: '/film.gif', width: '300', height: '100' }, seen(300, 100)],
	];
	const wanted = [null, null, 'pe-anim', 'pe-card', null, 'pe-anim'];
	const { view, pictures } = gifPage(list);
	const before = pageText(view.doc);
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	assert.equal(pageText(view.doc), before, 'nothing is written while the page rests');
	const texts = {};
	for (const anim of ['frames', 'still', 'frames', 'still']) {
		const ctx = view.contextFor({ anim });
		runApply(ctx, listsOf(animation));
		assert.deepEqual(after(pictures), wanted, anim);
		const now = pageText(view.doc);
		texts[anim] = texts[anim] || now;
		assert.equal(now, texts[anim], `the same the second time (${anim})`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before, `given back (${anim})`);
	}
	assert.notEqual(texts.frames, texts.still);
	assert.deepEqual(issuesOf(view.log), []);
});

test('a GIF of one frame is a picture to whatever comes after it: not hidden, not switched, not marked', async () => {
	const { view, pictures } = gifPage([[{ src: '/one-chart.gif', loading: 'lazy' }, NOT_YET]]);
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	const names = pictures[0].getAttributeNames().join(' ');
	const ctx = view.contextFor({ anim: 'frames' });
	runApply(ctx, listsOf(animation));
	assert.equal(pictures[0].getAttributeNames().join(' '), names, 'what a lazy picture needs is fit/pictures.js\'s, as for any other');
	assert.equal(ctx.ledger.size, 0);
});

test('a speck whose author wrote its size in its style is a speck', async () => {
	for (const style of ['width: 1px; height: 1px', 'height: 0']) {
		const { view, pictures } = gifPage([[{ src: 'https://other.test/count.gif', style }, NOT_THERE]]);
		await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
		runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
		assert.deepEqual(after(pictures), [null], `${style}: ${pictures[0].nextSibling ? textOf(pictures[0].nextSibling) : ''}`);
	}
});

test('a GIF the page never shows (display: none, hidden) gets nothing on paper either', async () => {
	for (const attrs of [{ style: 'display: none' }, { hidden: '' }]) {
		for (const [src, says] of [['https://other.test/count.gif', NOT_THERE], ['/film.gif', seen(300, 100)]]) {
			const { view, pictures } = gifPage([[{ src, ...attrs }, says]]);
			await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
			runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
			assert.deepEqual(after(pictures), [null], `${src} ${JSON.stringify(attrs)}`);
		}
	}
});

test('a speck the browser put off (as every picture written in Markdown is) prints the same at the first enter as after an option is clicked', async () => {
	const { view, pictures } = gifPage([[{ src: 'https://other.test/count.gif', loading: 'lazy' }, NOT_YET]]);
	const [picture] = pictures;
	// (the copy ready() asks for the file: it loads, 1 by 1 px)
	picture.cloneNode = () => ({ ...seen(1, 1), addEventListener: (type, run) => { if (type === 'load') queueMicrotask(run); } });
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	const first = view.contextFor({ anim: 'frames' });
	runApply(first, listsOf(animation));
	const fresh = after(pictures);
	Object.assign(picture, seen(1, 1));
	first.ledger.restore();
	runApply(view.contextFor({ anim: 'frames', density: 'compact' }), listsOf(animation));
	assert.deepEqual([fresh, after(pictures)], [[null], [null]]);
});

test('a page whose only GIF does not move is not asked how its animations should print', async () => {
	const { view } = gifPage([[{ src: '/one-chart.gif' }, seen(300, 100)]]);
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	const ctx = view.contextFor({ anim: 'frames' });
	// (as an enter does it: the page is described, then dressed; what the options step reads is facts.has)
	ctx.facts.has = { ...describePage(findRoots(view.doc), view.win) };
	runApply(ctx, listsOf(animation));
	assert.equal(ctx.facts.has.animations, 0);
});
