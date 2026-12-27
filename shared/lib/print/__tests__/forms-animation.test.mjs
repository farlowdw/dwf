/**
 * forms-animation.test.mjs: the paper form of an animated GIF (../forms/animation.js) on a fake
 * page, with a fake decoder: which frames are kept (one still when nothing really changes, else
 * up to four that differ most), the strip and its line on paper, the one still with the `anim`
 * option at "still", the card without a decoder (no issue) and when the file cannot be read (the
 * failure logged), the strip kept once per address, and with it each frame's picture, asked for and
 * not waited for (the strip is whole and in its time whatever becomes of them). Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new rule for picking frames is a case for choose() with made-up greys. How a strip looks on
 *   a sheet is for a real page (dom-compare on /docs/backtracking, where the GIF is another site's).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { runApply, runReady } from '../registry.js';
import animation, { choose } from '../forms/animation.js';
import { kept } from '../forms/frame.js';
import { describePage, findRoots } from '../page.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, itemsOf, listsOf, textOf } from './formsPage.mjs';

/** The greys of a frame all of one shade, on the 48 by 48 grid the form compares. */
const flat = (shade) => new Uint8Array(48 * 48).fill(shade);

/** A decoder of `count` frames, each frame's shade given by shadeOf(index), each `w` by `h`. */
function fakeDecoder(count, shadeOf, w = 300, height = 100) {
	const made = [];
	return {
		made,
		ImageDecoder: class {
			constructor({ type }) {
				assert.equal(type, 'image/gif');
				this.tracks = { ready: Promise.resolve(), selectedTrack: { frameCount: count } };
				this.completed = Promise.resolve();
				made.push(this);
			}

			async decode({ frameIndex }) {
				return { image: { shade: shadeOf(frameIndex), displayWidth: w, displayHeight: height, close() {} } };
			}

			close() {
				this.closed = true;
			}
		},
	};
}

/** A page whose text holds the GIFs at these addresses; returns the view and the pictures. */
function gifPage(sources) {
	const pictures = [];
	const view = formsView({
		build: (doc) => sources.map((src) => {
			const picture = h(doc, 'img', { src, alt: 'moving' });
			pictures.push(picture);
			return h(doc, 'p', {}, picture);
		}),
	});
	view.win.fetch = async (url) => {
		view.fetched = [...(view.fetched || []), url];
		return { arrayBuffer: async () => new ArrayBuffer(8) };
	};
	return { view, pictures };
}

test('frames that do not really change give one still: the one most like the others', () => {
	assert.deepEqual(choose([flat(10), flat(12), flat(11)]), { chosen: [0], changed: 0 });
	const almost = [flat(0), flat(0), flat(0)];
	almost[2] = flat(0).fill(200, 0, 48);
	assert.deepEqual(choose(almost).chosen, [0], 'a change in one row of 48 is under the share that counts');
});

test('frames that change give the first, then each time the one least like those kept, at most four, in order', () => {
	assert.deepEqual(choose([0, 40, 80, 120, 160, 200].map(flat)), { chosen: [0, 1, 2, 3], changed: 1 });
	assert.deepEqual(choose([0, 0, 0, 200, 200].map(flat)).chosen, [0, 3], 'two looks, two frames');
});

test('ready() keeps the frames that differ, drawn whole; paper shows them in a strip with the count and the way to play it', async () => {
	const { view, pictures } = gifPage(['/img/sort.gif']);
	const decoder = fakeDecoder(20, (index) => (index < 10 ? 0 : 200));
	view.win.ImageDecoder = decoder.ImageDecoder;
	const before = pageText(view.doc);
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	assert.deepEqual(view.fetched, ['/img/sort.gif']);
	assert.equal(decoder.made[0].closed, true, 'the decoder is let go of');
	const ctx = view.contextFor({ anim: 'frames' });
	ctx.facts.strips = [];
	runApply(ctx, listsOf(animation));
	const [picture] = pictures;
	const figure = picture.nextSibling;
	assert.equal(picture.getAttribute('data-pe-hide'), '');
	assert.equal(figure.getAttribute('class'), 'pe-anim');
	assert.equal(figure.getAttribute('data-pe-count'), '2');
	assert.equal(figure.querySelector('.pe-anim-frames').getAttribute('style'), '--pe-across:2');
	const frames = figure.querySelectorAll('.pe-anim-frame');
	assert.deepEqual(frames.map((frame) => frame.querySelector('img').getAttribute('src')), ['data:image/png;base64,300x100', 'data:image/png;base64,300x100']);
	assert.deepEqual(frames.map((frame) => ['width', 'height'].map((name) => frame.querySelector('img').getAttribute(name))), [['300', '100'], ['300', '100']], 'each frame carries its size before it is decoded');
	assert.equal(frames[0].querySelector('img').getAttribute('style'), 'width:min(100%,300px,calc(var(--pe-frame-cap) * 300 / 100));height:auto', 'its box comes from that size, not from the decoded picture');
	assert.deepEqual(frames.map((frame) => textOf(frame.querySelector('.pe-anim-number'))), ['1 / 20', '11 / 20'], 'each frame says which it is');
	assert.equal(textOf(figure.querySelector('.pe-online-text')), 'ANIM2/20 play site.test/docs/sample#second-part');
	assert.equal(figure.querySelector('.pe-card-icon'), null);
	assert.deepEqual(ctx.facts.strips, [{ src: 'sort.gif', count: 20, picks: [0, 10], changed: 1 }]);
	assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, shown, count, w, h: high }) => [what, shown, count, w, high]), [['frames', 2, 20, 300, 100]]);
	assert.deepEqual(issuesOf(view.log), []);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

/**
 * A page with one GIF of two looks, read in a window with this Image (none where undefined is given): the view, the
 * strip as ready() keeps it, the addresses of the pictures kept with it by the time ready() is done (null for none),
 * and those on paper. Each frame has an address of its own here, as a real canvas gives them. Whatever the form asks of
 * the window but its Image is there at once, so a ready() that has not ended by the next turn of the loop never will.
 */
async function stripWith(Image, shadeOf = (index) => (index < 10 ? 0 : 200)) {
	const { view, pictures } = gifPage(['/img/sort.gif']);
	view.win.ImageDecoder = fakeDecoder(20, shadeOf).ImageDecoder;
	view.win.Image = Image;
	const make = view.doc.createElement;
	view.doc.createElement = (tag) => {
		const element = make(tag);
		if (tag === 'canvas') element.toDataURL = () => `data:image/png;base64,shade${element.getContext('2d').shade}`;
		return element;
	};
	const read = runReady(view.contextFor({}, { idle: true }), listsOf(animation)).then(() => 'done');
	assert.equal(await Promise.race([read, new Promise((resolve) => { setImmediate(resolve, 'waiting for a picture'); })]), 'done');
	const { strip } = kept(view.contextFor(), 'animation').get('/img/sort.gif');
	assert.ok(strip, 'the strip is made');
	const held = strip.held.map((picture) => picture && picture.src);
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	const onPaper = pictures[0].nextSibling.querySelectorAll('.pe-anim-frame img').map((picture) => picture.getAttribute('src'));
	return { view, strip, held, onPaper };
}

const FIRST = 'data:image/png;base64,shade0';
const SECOND = 'data:image/png;base64,shade200';

test('each frame\'s picture is asked for as the strip is made, and kept with it, by the very address paper shows: none is asked for the first time as the page prints', async () => {
	// ("a picture the edition puts on the page in that pause is only there where its file is in the browser's memory: a
	//  frame not kept so printed as an empty box")
	const { view, strip, held, onPaper } = await stripWith(class {});
	assert.deepEqual(onPaper, [FIRST, SECOND]);
	assert.deepEqual(held, onPaper, 'by the time ready() is done');
	assert.equal(strip.held.every((picture) => picture instanceof view.win.Image), true, 'the pictures themselves: while they are kept, their files are there');
	assert.deepEqual(issuesOf(view.log), []);
	const still = await stripWith(class {}, () => 0);
	assert.deepEqual([still.onPaper, still.held], [[FIRST], [FIRST]], 'one still is kept as well');
});

test('no strip waits for its pictures: with one whose decode() never settles, and with one whose load never ends, ready() ends, the pictures are kept and paper has the strip', async () => {
	// ("Waited for by its decode(), every strip of a page stood back that much longer at idle, and a tab that is not shown
	//  may take its time over a decode")
	const endless = {
		'its decode() never settles': class {
			decode() {
				return new Promise(() => {});
			}
		},
		'its load never ends: nobody is told of it': class {
			async decode() {}
		},
		'it has no decode()': class {},
	};
	for (const [why, Image] of Object.entries(endless)) {
		const { view, held, onPaper } = await stripWith(Image);
		assert.deepEqual([held, onPaper], [[FIRST, SECOND], [FIRST, SECOND]], why);
		assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, shown }) => [what, shown]), [['frames', 2]], why);
		assert.deepEqual(issuesOf(view.log), [], why);
	}
});

test('a frame whose picture cannot be kept costs the strip nothing: a window without Image, one that makes no picture, an address that one of them does not take', async () => {
	const no = () => {
		throw new Error('no');
	};
	const cases = [
		['no Image in this window', undefined, [null, null]],
		['no picture can be made', class { constructor() { no(); } }, [null, null]],
		['the first frame\'s address is not taken', class {
			set src(address) {
				if (address === FIRST) no();
				this.address = address;
			}

			get src() {
				return this.address;
			}
		}, [null, SECOND]],
	];
	for (const [why, Image, wanted] of cases) {
		const { view, strip, held, onPaper } = await stripWith(Image);
		assert.deepEqual(held, wanted, why);
		assert.deepEqual([strip.frames, strip.picks, strip.width, strip.height], [[FIRST, SECOND], [0, 10], 300, 100], why);
		assert.deepEqual(onPaper, [FIRST, SECOND], why);
		assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, shown }) => [what, shown]), [['frames', 2]], why);
		assert.deepEqual(issuesOf(view.log), [], why);
	}
});

test('with "still" one frame prints, with its place among the frames', async () => {
	const { view, pictures } = gifPage(['/img/sort.gif']);
	view.win.ImageDecoder = fakeDecoder(30, (index) => index * 8).ImageDecoder;
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	runApply(view.contextFor({ anim: 'still' }), listsOf(animation));
	const figure = pictures[0].nextSibling;
	assert.equal(figure.getAttribute('data-pe-count'), '1');
	assert.equal(figure.querySelector('.pe-anim-frames').getAttribute('style'), '--pe-across:1');
	assert.equal(figure.querySelectorAll('.pe-anim-frame').length, 1);
	assert.equal(figure.querySelector('.pe-anim-frame span'), null, 'one frame carries no number');
	assert.match(textOf(figure.querySelector('.pe-online-text')), /^ANIMframe \d+\/30 play /);
});

test('a speck that counts readers is no animation, by the size of its file or the one its author wrote, there or not: no strip, no card, not read', async () => {
	const { view, pictures } = gifPage(['/img/counter.gif', 'https://other.test/counter.gif', 'https://other.test/none.gif', '/img/sort.gif', '/img/late.gif']);
	const [seen, given, none, sort, late] = pictures;
	Object.assign(seen, { complete: true, naturalWidth: 1, naturalHeight: 1 });
	Object.assign(given, { complete: true, naturalWidth: 0, naturalHeight: 0 });
	given.setAttribute('width', '1');
	given.setAttribute('height', '1px');
	none.setAttribute('height', '0');
	Object.assign(sort, { complete: true, naturalWidth: 300, naturalHeight: 100 });
	sort.setAttribute('width', '5%');
	Object.assign(late, { complete: false, naturalWidth: 0, naturalHeight: 0 });
	view.win.ImageDecoder = fakeDecoder(20, (index) => (index < 10 ? 0 : 200)).ImageDecoder;
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	assert.deepEqual(view.fetched, ['/img/sort.gif', '/img/late.gif'], 'a size not known yet, or a share of the line, rules nothing out');
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	assert.deepEqual(pictures.map((picture) => (picture.nextSibling ? picture.nextSibling.getAttribute('class') : null)), [null, null, null, 'pe-anim', 'pe-anim']);
	assert.deepEqual([seen, given, none].map((picture) => picture.hasAttribute('data-pe-hide')), [false, false, false]);
});

test('a GIF of one frame does not move: it prints as itself, and nothing is said of frames or of playing it', async () => {
	for (const anim of ['frames', 'still']) {
		const { view, pictures } = gifPage(['/img/chart.gif']);
		view.win.ImageDecoder = fakeDecoder(1, () => 120).ImageDecoder;
		await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
		const before = pageText(view.doc);
		runApply(view.contextFor({ anim }), listsOf(animation));
		assert.equal(Boolean(pictures[0].nextSibling), false, `nothing stands after it (${anim})`);
		assert.equal(pageText(view.doc), before);
		assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, why }) => [what, why]), [['picture', 'one frame']]);
		assert.deepEqual(issuesOf(view.log), []);
	}
});

test('a GIF of one frame is not counted among the animations once ready() has looked, and is known for one on the page\'s next view', async () => {
	for (const [frames, counted, after] of [[1, 0, null], [2, 1, 'pe-anim']]) {
		const { view, pictures: [picture] } = gifPage(['/img/chart.gif']);
		const count = () => describePage(findRoots(view.doc), view.win).animations;
		view.win.ImageDecoder = fakeDecoder(frames, (index) => index * 200).ImageDecoder;
		assert.equal(count(), 1, 'until then it may move');
		await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
		assert.equal(count(), counted, `${frames} frames`);
		const ctx = view.contextFor({ anim: 'frames' });
		runApply(ctx, listsOf(animation));
		assert.equal(picture.nextSibling ? picture.nextSibling.getAttribute('class') : null, after);
		assert.equal(count(), counted, 'the same with the edition on');
		ctx.ledger.restore();
		// (the reader goes to another page and comes back: what ready() kept is gone, the file is the same)
		ctx.cache.clear();
		assert.equal(count(), counted);
		runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
		assert.equal(picture.nextSibling ? picture.nextSibling.getAttribute('class') : null, after && 'pe-card');
	}
});

test('without a decoder the browser\'s still prints with a card under it, and nothing is logged', async () => {
	const { view, pictures } = gifPage(['/img/sort.gif']);
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	const ctx = view.contextFor({ anim: 'frames' });
	runApply(ctx, listsOf(animation));
	const [picture] = pictures;
	assert.equal(picture.hasAttribute('data-pe-hide'), false);
	assert.equal(picture.nextSibling.getAttribute('class'), 'pe-card');
	assert.equal(textOf(picture.nextSibling), 'ANIMstill play site.test/docs/sample#second-part');
	assert.ok(picture.nextSibling.querySelector('.pe-card-icon svg'));
	assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, why }) => [what, why]), [['card', 'no decoder in this browser']]);
	assert.equal(view.fetched, undefined, 'nothing is fetched');
	assert.deepEqual(issuesOf(view.log), []);
	assert.equal(picture.loading, undefined, 'a picture that was not put off is left alone');
	ctx.ledger.restore();
});

test('a GIF that prints as itself and was put off by the browser is asked for at once, and put off again after the print', async () => {
	const { view, pictures } = gifPage(['/img/sort.gif']);
	const [picture] = pictures;
	picture.setAttribute('loading', 'lazy');
	picture.loading = 'lazy';
	const ctx = view.contextFor({ anim: 'frames' });
	runApply(ctx, listsOf(animation));
	assert.equal(picture.loading, 'eager');
	ctx.ledger.restore();
	assert.equal(picture.loading, 'lazy');
});

test('a file that cannot be fetched (another site\'s, on a site served offline) gives the card; the facts say why, and no issue', async () => {
	const { view, pictures } = gifPage(['https://other.test/sort.gif']);
	view.win.ImageDecoder = fakeDecoder(5, () => 0).ImageDecoder;
	view.win.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
	const result = await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	assert.deepEqual([result.ready, result.failed], [1, 0], 'ready() resolves');
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	assert.equal(pictures[0].nextSibling.getAttribute('class'), 'pe-card');
	assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, why }) => [what, why]), [['card', 'the file could not be read: Failed to fetch']]);
	assert.deepEqual(issuesOf(view.log), []);
});

test('a GIF printed before ready() is done prints as itself with the card, and the registry logs not-ready', () => {
	const { view, pictures } = gifPage(['/img/sort.gif']);
	view.win.ImageDecoder = fakeDecoder(5, () => 0).ImageDecoder;
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	assert.equal(pictures[0].nextSibling.getAttribute('class'), 'pe-card');
	assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, why }) => [what, why]), [['card', 'not ready']]);
	assert.deepEqual(issuesOf(view.log).map(([code, severity, data]) => [code, severity, data.state]), [['not-ready', 'info', 'never']]);
});

test('one address is read once, however many pictures show it; another GIF is not mixed up with it', async () => {
	const { view, pictures } = gifPage(['/img/a.gif', '/img/a.gif', '/img/b.gif?v=2']);
	view.win.ImageDecoder = fakeDecoder(4, (index) => index * 60).ImageDecoder;
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	assert.deepEqual(view.fetched, ['/img/a.gif', '/img/b.gif?v=2']);
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	assert.deepEqual(pictures.map((picture) => picture.nextSibling.getAttribute('class')), ['pe-anim', 'pe-anim', 'pe-anim']);
});

test('a GIF whose picture never loaded either (offline): the picture is left out and the card says only where to play it', async () => {
	const { view, pictures } = gifPage(['https://other.test/sort.gif']);
	view.win.ImageDecoder = fakeDecoder(5, () => 0).ImageDecoder;
	view.win.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
	const [picture] = pictures;
	Object.assign(picture, { complete: true, naturalWidth: 0, naturalHeight: 0 });
	const before = pageText(view.doc);
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	const ctx = view.contextFor({ anim: 'frames' });
	runApply(ctx, listsOf(animation));
	assert.equal(picture.getAttribute('data-pe-hide'), '', 'no empty picture on paper');
	assert.equal(picture.nextSibling.getAttribute('class'), 'pe-card');
	assert.equal(textOf(picture.nextSibling), 'ANIMplay site.test/docs/sample#second-part', 'no frame is said to be shown');
	assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, shown, picture: state }) => [what, shown, state]), [['card', 0, 'not loaded']]);
	assert.deepEqual(issuesOf(view.log), []);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a GIF the browser put off whose frames could not be read: ready() asks a copy, and a copy that fails gives the card with no frame', async () => {
	const { view, pictures } = gifPage(['https://other.test/sort.gif']);
	view.win.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
	view.win.ImageDecoder = fakeDecoder(5, () => 0).ImageDecoder;
	const [picture] = pictures;
	picture.complete = false;
	const heard = {};
	const copy = { loading: 'lazy', addEventListener: (type, run) => { heard[type] = run; } };
	picture.cloneNode = (deep) => {
		assert.equal(deep, false);
		return copy;
	};
	const ready = runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	for (let round = 0; round < 20 && !heard.error; round++) await Promise.resolve();
	assert.equal(copy.loading, 'eager', 'the copy is not put off');
	heard.error();
	await ready;
	const ctx = view.contextFor({ anim: 'frames' });
	runApply(ctx, listsOf(animation));
	assert.equal(picture.getAttribute('data-pe-hide'), '');
	assert.equal(textOf(picture.nextSibling), 'ANIMplay site.test/docs/sample#second-part');
	ctx.ledger.restore();
});

test('what ready() finds out of a file the browser put off is known from the first enter on: the sheet and the count say the same then, after a click and entered again', async () => {
	// (what the page holds, what a copy of it says once asked: its size, or null for one that fails)
	const list = [
		['https://other.test/counter.gif', [1, 1], null, 0],
		['https://other.test/film.gif', [350, 200], 'pe-card', 1],
		['https://other.test/blocked.gif', null, 'pe-card', 1],
		['/img/own-counter.gif', [1, 1], null, 0],
	];
	for (const [src, size, wanted, counted] of list) {
		const { view, pictures: [picture] } = gifPage([src]);
		const count = () => describePage(findRoots(view.doc), view.win).animations;
		Object.assign(picture, { complete: false, naturalWidth: 0, naturalHeight: 0 });
		picture.cloneNode = () => ({ naturalWidth: size ? size[0] : 0, naturalHeight: size ? size[1] : 0, addEventListener: (type, run) => { if (type === (size ? 'load' : 'error')) queueMicrotask(run); } });
		if (src.startsWith('/')) view.win.ImageDecoder = fakeDecoder(20, (index) => (index < 10 ? 0 : 200), ...size).ImageDecoder;
		assert.equal(count(), 1, `${src}: before ready() has looked it may be one`);
		await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
		const seen = [];
		for (const options of [{ anim: 'frames' }, { anim: 'still' }, { anim: 'frames' }]) {
			seen.push(count());
			const ctx = view.contextFor(options);
			runApply(ctx, listsOf(animation));
			seen.push(picture.nextSibling ? picture.nextSibling.getAttribute('class') : null);
			// (the enter has made the browser load it)
			if (size) Object.assign(picture, { complete: true, naturalWidth: size[0], naturalHeight: size[1] });
			ctx.ledger.restore();
		}
		assert.deepEqual(seen, [counted, wanted, counted, wanted, counted, wanted], src);
	}
});

test('a speck stays one when its element is made anew', async () => {
	const { view, pictures: [picture] } = gifPage(['https://other.test/counter.gif']);
	const late = { complete: false, naturalWidth: 0, naturalHeight: 0 };
	Object.assign(picture, late);
	picture.cloneNode = () => ({ naturalWidth: 1, naturalHeight: 1, addEventListener: (type, run) => { if (type === 'load') queueMicrotask(run); } });
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	const again = Object.assign(h(view.doc, 'img', { src: 'https://other.test/counter.gif' }), late);
	picture.parentNode.insertBefore(again, picture);
	picture.remove();
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	assert.equal(Boolean(again.nextSibling), false, 'nothing stands after the new one');
	assert.equal(describePage(findRoots(view.doc), view.win).animations, 0);
});

test('a GIF whose frames could not be read but whose picture loaded keeps its still and the card that says one is shown', async () => {
	const { view, pictures } = gifPage(['https://other.test/sort.gif']);
	view.win.ImageDecoder = fakeDecoder(5, () => 0).ImageDecoder;
	view.win.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
	const [picture] = pictures;
	Object.assign(picture, { complete: true, naturalWidth: 300, naturalHeight: 100 });
	await runReady(view.contextFor({}, { idle: true }), listsOf(animation));
	runApply(view.contextFor({ anim: 'frames' }), listsOf(animation));
	assert.equal(picture.hasAttribute('data-pe-hide'), false);
	assert.equal(textOf(picture.nextSibling), 'ANIMstill play site.test/docs/sample#second-part');
	assert.deepEqual(itemsOf(view.log, 'animation').map(({ what, picture: state }) => [what, state]), [['card', undefined]]);
});
