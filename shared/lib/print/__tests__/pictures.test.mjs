/**
 * pictures.test.mjs: the fitting rule for pictures (../fit/pictures.js) on a fake page whose
 * pictures the test loads by hand: which pictures count as failed (what the browser says of a file,
 * not what its name ends in), what stands in a failed picture's place (a box alone, a sign among
 * words, nothing for a speck) and what it says, the shape a picture with a width says of itself,
 * the log, and the page given back to the letter. Lazy pictures: ready() loads each
 * one's file into a copy off the page (with its <picture> sources), waits for it up to a time limit
 * and changes nothing on the page; apply() makes the picture eager through the ledger, and a picture
 * whose copy failed is left out. A diagram still being drawn is waited for, and told when it is late; the
 * white margins the diagrams bring are cut.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   picture() gives an <img> what a browser reports of it (complete, naturalWidth and
 *   naturalHeight, its box on the page, whether decode() can draw it); lazyPicture() one put off
 *   until it nears the window, whose copies load, or fail, when the test calls finish(). layOut()
 *   says how each element is displayed: in a line (LINE_TAGS) or as a block. A new mark gets a case
 *   with the picture that calls for it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import pictures, { failed } from '../fit/pictures.js';
import { isAnimation } from '../page.js';
import { runApply, runReady } from '../registry.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** The elements that stand in a line of text; every other is a block. */
const LINE_TAGS = ['img', 'picture', 'a', 'em', 'strong', 'code', 'span', 'br'];

/**
 * A browser's styles for the fake page: every picture fills its box, as an <img> does unless told otherwise, and an
 * element stands in a line or as a block by its tag. `hidden` are elements that show nothing (the other colour mode's).
 */
function layOut(view, hidden = []) {
	view.win.getComputedStyle = (element) => ({ objectFit: 'fill', display: hidden.includes(element) ? 'none' : LINE_TAGS.includes(element.localName) ? 'inline' : 'block', getPropertyValue: () => '' });
}

/** A picture as a browser reports it: done or not, its own size, its box on the page, and whether it can be drawn (`loads`). */
function picture(doc, { src = 'a.png', alt = '', complete = true, natural = [0, 0], box = [0, 0], loads = natural[0] > 0, ...attributes } = {}) {
	const element = h(doc, 'img', { ...(src === null ? {} : { src }), alt, ...attributes });
	Object.assign(element, { complete, naturalWidth: natural[0], naturalHeight: natural[1], currentSrc: src ? new URL(src, 'https://site.test/docs/sample').href : '' });
	element.getBoundingClientRect = () => ({ left: 0, top: 0, right: box[0], bottom: box[1], width: box[0], height: box[1] });
	element.decode = () => (loads ? Promise.resolve() : Promise.reject(new Error('The source image cannot be decoded.')));
	return element;
}

/** What stands in a picture's place, right after it (or after its <picture>): its element, or null. */
function standInOf(element) {
	const next = (element.parentElement.localName === 'picture' ? element.parentElement : element).nextElementSibling;
	return next && next.classList.contains('pe-nopic') ? next : null;
}

/** The same as a word: 'box', 'line' or 'none'. */
function placeOf(element) {
	const standIn = standInOf(element);
	return standIn ? (standIn.classList.contains('pe-nopic-line') ? 'line' : 'box') : 'none';
}

/** The rule's log entry for this enter. */
const logged = (view) => view.log.read().steps.find((step) => step.name === 'fit:pictures').data;

test('a picture that did not load is left out and marked, and a box with its own words stands in its place; one still on its way is not broken', () => {
	const view = fakeView();
	layOut(view);
	const broken = view.text.appendChild(h(view.doc, 'p', {}, picture(view.doc, { alt: 'Two made-up curves' }))).firstChild;
	const loading = view.text.appendChild(h(view.doc, 'p', {}, picture(view.doc, { complete: false }))).firstChild;
	pictures.apply(view.contextFor({}));
	assert.equal(broken.hasAttribute('data-pe-hide'), true);
	assert.equal(broken.hasAttribute('data-pe-broken'), true);
	const box = standInOf(broken);
	assert.equal(box.localName, 'span', 'an element a paragraph may hold');
	assert.equal(box.getAttribute('class'), 'pe-nopic');
	assert.equal(box.hasAttribute('data-pe-gen'), true, 'the engine\'s own');
	assert.equal(box.textContent, 'Two made-up curves');
	assert.equal(box.childNodes[1].getAttribute('class'), 'pe-nopic-words', 'what the stylesheet lets grow narrower than its words');
	assert.equal(box.firstChild.localName, 'svg');
	assert.equal(box.firstChild.getAttribute('aria-hidden'), 'true', 'the sign says nothing to a screen reader: the words do');
	assert.equal(loading.hasAttribute('data-pe-broken'), false, 'not yet loaded is not broken');
	assert.equal(standInOf(loading), null);
	assert.deepEqual(logged(view).broken.map(({ place }) => place), ['box']);
});

test('whether a picture failed is what the browser says of it, not what its file\'s name ends in', async () => {
	const view = fakeView();
	layOut(view);
	// A drawing with no size of its own may report none once loaded (not in Chrome): decode() tells it from one that failed.
	const drawing = view.text.appendChild(picture(view.doc, { src: '/img/chart.svg?v=2', loads: true }));
	const gone = view.text.appendChild(picture(view.doc, { src: '/img/gone.svg' }));
	const missing = view.text.appendChild(picture(view.doc, { src: '/img/gone.png' }));
	const before = pageText(view.doc);
	await pictures.ready(view.contextFor({}, { idle: true }));
	assert.equal(pageText(view.doc), before, 'asking changes nothing');
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	assert.deepEqual([drawing, gone, missing].map((one) => one.hasAttribute('data-pe-broken')), [false, true, true]);
	// What was learnt of one address says nothing of another (a component gave the picture a new one since).
	drawing.setAttribute('src', '/img/other.png');
	assert.equal(failed(ctx, drawing), true, 'done, no size, and no answer for this address');
	drawing.complete = false;
	assert.equal(failed(ctx, drawing), false, 'still on its way');
	// One that shows has loaded, whatever was learnt before.
	gone.naturalWidth = 300;
	assert.equal(failed(ctx, gone), false);
});

test('with no answer yet, a drawing that reports no size counts as failed in Chrome only, where a loaded one always has a size', () => {
	const view = fakeView();
	const ctx = view.contextFor({});
	const elsewhere = { ...ctx, cache: ctx.cache, caps: { ...ctx.caps, exactCount: false } };
	const drawing = picture(view.doc, { src: '/img/chart.svg#part' });
	const versioned = picture(view.doc, { src: '/img/chart.svg?v=2' });
	const raster = picture(view.doc, { src: '/img/gone.png' });
	assert.equal(ctx.caps.exactCount, true);
	assert.deepEqual([drawing, versioned, raster].map((one) => failed(ctx, one)), [true, true, true]);
	assert.deepEqual([drawing, versioned, raster].map((one) => failed(elsewhere, one)), [false, false, true]);
});

test('a failed picture is named by its alt text, else by its file: no build\'s hash, no query, no server of the site\'s own', () => {
	const view = fakeView();
	layOut(view);
	const named = [
		[{ src: '/img/a.png', alt: '  Its own words ' }, 'Its own words', null],
		[{ src: '/assets/images/two-curves-0123456789abcdef0123456789abcdef.png' }, 'two-curves.png', 'i'],
		[{ src: 'https://pictures.test/deep/down/a%20plain%20name.jpeg?size=2#top' }, 'a plain name.jpeg', 'i'],
		[{ src: '/img/100%.png' }, '100%.png', 'i'],
		[{ src: 'https://pictures.test/300/' }, 'pictures.test/300', 'i'],
		[{ src: '/pictures/300' }, '/pictures/300', 'i'],
		[{ src: 'data:image/png;base64,AAAA' }, '', null],
		[{ src: 'blob:https://site.test/3f1c' }, '', null],
	];
	const made = named.map(([options]) => view.text.appendChild(h(view.doc, 'p', {}, picture(view.doc, options))).firstChild);
	pictures.apply(view.contextFor({}));
	assert.deepEqual(made.map((one) => standInOf(one).textContent), named.map(([, text]) => text));
	assert.deepEqual(made.map((one) => Boolean(standInOf(one).querySelector('i'))), named.map(([, , tag]) => tag === 'i'), 'a file\'s name is set as code is');
	assert.equal(made.every((one) => standInOf(one).querySelectorAll('svg').length === 1), true);
});

test('among words a sign and the alt text stand in the line, and never a file\'s name; alone, a box', () => {
	const view = fakeView();
	layOut(view);
	const { doc } = view;
	const put = (...children) => view.text.appendChild(h(doc, 'p', {}, ...children));
	const one = (alt = 'a gear') => picture(doc, { src: '/img/gone.png', alt });
	const cases = {
		'words before': (at) => put('Press ', at),
		'words after': (at) => put(at, ' to begin.'),
		'words past another picture': (at) => put(at, ' ', picture(doc, { src: '/img/there.png', natural: [10, 10], box: [10, 10] }), ' and words'),
		'words around the link it is in': (at) => put('See ', h(doc, 'a', { href: '/x' }, h(doc, 'em', {}, at)), '.'),
		'words in a cell': (at) => view.text.appendChild(h(doc, 'table', {}, h(doc, 'tr', {}, h(doc, 'td', {}, at, ' ok')))),
		'alone': (at) => put(at),
		'white space beside it': (at) => put('\n  ', at, '\n'),
		'alone in a link': (at) => put(h(doc, 'a', { href: '/x' }, at)),
		'on a line of its own': (at) => put('A label', h(doc, 'br', {}), at, h(doc, 'br', {}), 'more words'),
		'words in the block after it': (at) => view.text.appendChild(h(doc, 'div', {}, at, h(doc, 'p', {}, 'words'))),
		'between blocks': (at) => view.text.appendChild(at),
		'alone in a cell': (at) => view.text.appendChild(h(doc, 'table', {}, h(doc, 'tr', {}, h(doc, 'td', {}, at), h(doc, 'td', {}, 'words')))),
	};
	const made = Object.entries(cases).map(([name, build]) => {
		const at = one();
		build(at);
		return [name, at];
	});
	const wordless = one('');
	put('Press ', wordless, ' to begin.');
	pictures.apply(view.contextFor({}));
	assert.deepEqual(Object.fromEntries(made.map(([name, at]) => [name, placeOf(at)])), {
		'words before': 'line', 'words after': 'line', 'words past another picture': 'line', 'words around the link it is in': 'line', 'words in a cell': 'line',
		alone: 'box', 'white space beside it': 'box', 'alone in a link': 'box', 'on a line of its own': 'box', 'words in the block after it': 'box', 'between blocks': 'box', 'alone in a cell': 'box',
	});
	assert.equal(placeOf(wordless), 'line');
	assert.equal(standInOf(wordless).textContent, '', 'the sign alone');
	assert.equal(standInOf(wordless).querySelectorAll('svg').length, 1);
});

test('in a line the sign keeps to the first word of its text; a text that opens with a very long word breaks after the sign', () => {
	const view = fakeView();
	layOut(view);
	const line = (alt) => view.text.appendChild(h(view.doc, 'p', {}, 'Press ', picture(view.doc, { alt }), ' now.')).childNodes[1];
	const [plain, long] = [line('the  second\n gear'), line(`${'x'.repeat(40)} gear`)];
	pictures.apply(view.contextFor({}));
	assert.equal(standInOf(plain).textContent, 'the second gear');
	assert.equal(standInOf(plain).querySelector('.pe-nobr').textContent, 'the');
	assert.equal(standInOf(plain).querySelector('.pe-nobr').firstChild.localName, 'svg');
	assert.equal(standInOf(plain).querySelector('.pe-nopic-first').textContent, 'the', 'the first word, which the stylesheet parts from the sign');
	assert.equal(standInOf(long).querySelector('.pe-nobr').textContent, '');
	assert.equal(standInOf(long).textContent, ` ${'x'.repeat(40)} gear`);
});

test('a small picture gets a sign, a speck and a picture with no address nothing, and one a form has replaced nothing more', () => {
	const view = fakeView();
	layOut(view);
	const alone = (options) => view.text.appendChild(h(view.doc, 'p', {}, picture(view.doc, options))).firstChild;
	const badge = alone({ height: '20' });
	const styled = alone({ style: 'width: 24px' });
	const wide = alone({ width: '300', height: '200' });
	const share = alone({ width: '30%' });
	const speck = alone({ width: '1', height: '1' });
	const empty = alone({ src: null });
	const replaced = view.text.appendChild(h(view.doc, 'div', { 'data-pe-hide': '' }, picture(view.doc, { src: '/img/film.gif' }))).firstChild;
	const all = [badge, styled, wide, share, speck, empty, replaced];
	pictures.apply(view.contextFor({}));
	assert.deepEqual(all.map(placeOf), ['line', 'line', 'box', 'box', 'none', 'none', 'none']);
	assert.equal(all.every((one) => one.hasAttribute('data-pe-broken') && one.hasAttribute('data-pe-hide')), true, 'each is off the sheet all the same, and named');
	assert.deepEqual(logged(view).broken.map(({ place }) => place), ['line', 'line', 'box', 'box', 'none', 'none', 'none']);
});

test('what its author wrote makes a picture a speck for this rule and for the animations alike: its style first, else its attribute', () => {
	const view = fakeView();
	layOut(view);
	const written = [
		[{ width: '1', height: '1' }, true],
		[{ style: 'width: 1px; height: 1px' }, true],
		[{ style: 'height: 0' }, true],
		[{ style: 'height: 7.5px', height: '200' }, true],
		[{ style: 'width: 300px', width: '1' }, false],
		[{ style: 'width: 100%', width: '1' }, false],
		[{ style: 'width: 8px' }, false],
		[{ width: '50%' }, false],
		[{}, false],
	];
	const all = written.map(([attributes]) => view.text.appendChild(h(view.doc, 'p', {}, picture(view.doc, { src: '/img/none.gif', ...attributes }))).firstChild);
	assert.deepEqual(all.map((one) => !isAnimation(one)), written.map(([, speck]) => speck), 'to the animations');
	pictures.apply(view.contextFor({}));
	assert.deepEqual(all.map((one) => placeOf(one) === 'none'), written.map(([, speck]) => speck), 'to this rule');
});

test('a failed picture made for the other colour mode is left alone: nothing of it shows, and nothing stands for it', () => {
	const view = fakeView();
	const [light, dark] = ['light.png', 'dark.png'].map((src) => picture(view.doc, { src, alt: src }));
	view.text.appendChild(h(view.doc, 'p', {}, light, dark));
	layOut(view, [dark]);
	pictures.apply(view.contextFor({}));
	assert.deepEqual([light, dark].map(placeOf), ['box', 'none']);
	assert.equal(dark.hasAttribute('data-pe-broken'), false);
	assert.equal(standInOf(light).nextElementSibling, dark);
});

test('what stands for a picture in a <picture> comes after the <picture>', () => {
	const view = fakeView();
	layOut(view);
	const img = picture(view.doc, { alt: 'From its sources' });
	const holder = h(view.doc, 'picture', {}, h(view.doc, 'source', { srcset: 'wide.avif' }), img);
	view.text.appendChild(h(view.doc, 'p', {}, holder));
	pictures.apply(view.contextFor({}));
	assert.equal(img.nextSibling, null, 'a <picture> shows its image only');
	assert.equal(holder.nextSibling.textContent, 'From its sources');
});

test('a picture says its shape, so that its width follows where a sheet holds its height: with a width of its own, and without one', () => {
	const view = fakeView();
	layOut(view);
	const add = (options) => view.text.appendChild(picture(view.doc, options));
	const shapeOf = (one) => (one.hasAttribute('data-pe-ratio') ? Number(one.style.getPropertyValue('--pe-ratio')) : null);
	const byAttribute = add({ natural: [736, 934], width: '700px' });
	const byStyle = add({ natural: [400, 200], style: 'width: 50%' });
	const none = add({ natural: [400, 200] });
	const left = add({ natural: [400, 200], width: 'auto' });
	const hidden = add({ natural: [400, 200], width: '300', 'data-pe-hide': '' });
	pictures.apply(view.contextFor({}));
	// (one without a width of its own says it too: a class of the site's may give it one, and the sheet then holds its height alone)
	assert.deepEqual([byAttribute, byStyle, none, left, hidden].map(shapeOf), [0.78801, 2, 2, 2, null], 'every picture whose shape is known, but one that does not print');
	assert.equal(byAttribute.getAttribute('width'), '700px', 'the width stays its author\'s');
	assert.deepEqual([none, left].map((one) => one.style.getPropertyValue('width')), ['', ''], 'and none is given to one that has none');
	assert.equal(logged(view).shaped, 4);
});

test('a height alone holds as on the screen: it becomes the width that goes with it; beside a width, the width holds', () => {
	const view = fakeView();
	layOut(view);
	const add = (options) => view.text.appendChild(picture(view.doc, { natural: [1100, 550], ...options }));
	const byAttribute = add({ height: '350' });
	const byStyle = add({ style: 'height: 120px' });
	const small = add({ natural: [30, 30], height: '60' });
	const both = add({ width: '1100', height: '550' });
	const share = add({ height: '50%' });
	const unknown = add({ natural: [0, 0], complete: false, height: '350' });
	pictures.apply(view.contextFor({}));
	assert.deepEqual([byAttribute, byStyle, small, both, share, unknown].map((one) => one.style.getPropertyValue('width')), ['700px', '240px', '60px', '', '', '']);
	// (a share of the height gives no width, but the file says the shape; one whose file is not there says nothing)
	assert.deepEqual([byAttribute, byStyle, small, both, share, unknown].map((one) => one.hasAttribute('data-pe-ratio')), [true, true, true, true, true, false], 'held to the column and to the sheet as any with a width');
	assert.equal(logged(view).byHeight.length, 3);
});

test('pictures set side by side that the column sets one under the other are blocks of their own; a pair that fits is left alone', () => {
	const view = fakeView();
	layOut(view);
	const at = (one, left, top, width, height) => { one.getBoundingClientRect = () => ({ left, top, right: left + width, bottom: top + height, width, height }); return one; };
	const sized = (left, top, width, height, options = {}) => at(picture(view.doc, { natural: [width, height], ...options }), left, top, width, height);
	const box = (...children) => view.text.appendChild(h(view.doc, 'div', {}, ...children));
	const margin = { style: 'margin-right: 20px' };
	// The column takes the first alone, and the second, as wide as the column, under it.
	const [narrow, wide] = box(sized(0, 0, 140, 350, margin), ' ', sized(0, 354, 663, 331, margin)).children;
	// Both fit in a line: the margin parts them.
	const [left, right] = box(sized(0, 700, 300, 200, margin), sized(324, 700, 300, 200)).children;
	// One has the margin, the other stands under it without.
	const [over, under] = box(sized(0, 1000, 500, 200, margin), sized(0, 1204, 500, 200)).children;
	// A picture that never had a fellow keeps its author's margin; so does one with words on its line.
	const [single] = box(sized(0, 1500, 300, 200, { style: 'margin-left: 40px' })).children;
	const [, inText] = [...box('See ', sized(0, 1800, 300, 200, margin), ' and ', sized(0, 2100, 663, 200)).childNodes];
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	const marked = (one) => one.getAttribute('data-pe-alone');
	assert.deepEqual([narrow, wide, left, right, over, under, single, inText].map(marked), ['start', 'start', null, null, 'start', 'start', null, null]);
	assert.equal(logged(view).apart, 4);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	// Where the box sets its lines in the middle, or at its end, the mark says so.
	const aligned = view.win.getComputedStyle;
	for (const [textAlign, said] of [['-webkit-center', 'center'], ['center', 'center'], ['right', 'end'], ['start', 'start']]) {
		view.win.getComputedStyle = (element) => ({ ...aligned(element), textAlign });
		const again = view.contextFor({});
		pictures.apply(again);
		assert.equal(marked(wide), said, textAlign);
		again.ledger.restore();
	}
});

test('the box of a picture in a list item, under the item\'s words, is marked; one that opens its item, or holds words, is not', () => {
	const view = fakeView();
	layOut(view);
	const make = () => picture(view.doc, { natural: [400, 200] });
	const list = (...items) => Array.from(view.text.appendChild(h(view.doc, 'ul', {}, ...items.map((nodes) => h(view.doc, 'li', {}, ...nodes)))).children);
	const box = (...nodes) => h(view.doc, 'div', {}, ...nodes);
	const items = list(
		[h(view.doc, 'p', {}, 'Words that lead to it:'), box(make())],
		['Words of a tight item:', box(make(), make())],
		[h(view.doc, 'p', {}, 'Words.'), h(view.doc, 'p', {}, make())],
		[box(make())],
		[h(view.doc, 'p', {}, 'Words.'), box(make(), 'Words under it.')],
		['Words with a sign ', make(), ' among them.'],
		[h(view.doc, 'p', {}, 'Words.'), h(view.doc, 'span', {}, make())],
	);
	view.text.appendChild(box(make()));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	// (which child of each item has the mark, if one has)
	const marked = items.map((item) => Array.from(item.children).findIndex((child) => child.hasAttribute('data-pe-in-item')));
	assert.deepEqual(marked, [1, 0, 1, -1, -1, -1, -1]);
	assert.equal(logged(view).inItems, 3);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the page comes back to the letter', () => {
	const view = fakeView();
	layOut(view);
	view.text.appendChild(picture(view.doc, { alt: 'Gone' }));
	view.text.appendChild(h(view.doc, 'p', {}, 'Press ', picture(view.doc, { alt: 'the gear' }), ' to begin.'));
	view.text.appendChild(h(view.doc, 'picture', {}, picture(view.doc, {})));
	view.text.appendChild(picture(view.doc, { natural: [400, 200], width: '300px' }));
	view.text.appendChild(picture(view.doc, { natural: [400, 200], style: 'width:300px' }));
	view.text.appendChild(picture(view.doc, { natural: [400, 200], height: '300', style: 'margin-right:20px' }));
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	assert.notEqual(pageText(view.doc), before);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

/** `loading` as a browser's <img> has it: the attribute, eager when there is none. */
function reflectLoading(element) {
	Object.defineProperty(element, 'loading', {
		configurable: true,
		get: () => element.getAttribute('loading') || 'eager',
		set: (value) => element.setAttribute('loading', value),
	});
	return element;
}

/**
 * The copy a browser's cloneNode() gives of a lazy picture: its attributes, how it was set when the
 * browser started on it (`startedAs`, read when its listeners go on), and finish(natural, loads), which
 * loads it, or fails it when `loads` is false (as a size of 0 means unless told otherwise).
 */
function copyOf(doc, element, copies) {
	const copy = reflectLoading(doc.createElement('img'));
	for (const name of element.getAttributeNames()) copy.setAttribute(name, element.getAttribute(name));
	const heard = {};
	Object.assign(copy, { complete: false, naturalWidth: 0, naturalHeight: 0, currentSrc: '' });
	copy.addEventListener = (type, run) => {
		copy.startedAs = copy.loading;
		(heard[type] ||= []).push(run);
	};
	copy.finish = ([width, height], loads = width > 0) => {
		Object.assign(copy, { complete: true, naturalWidth: width, naturalHeight: height, currentSrc: copy.src });
		for (const run of heard[loads ? 'load' : 'error'] || []) run();
	};
	copies.push(copy);
	return copy;
}

/** A lazy picture far below the window, not loaded; its copies go into `copies`. */
function lazyPicture(doc, copies, { src = 'far.png' } = {}) {
	const element = reflectLoading(picture(doc, { src, complete: false }));
	element.setAttribute('loading', 'lazy');
	element.cloneNode = () => copyOf(doc, element, copies);
	return element;
}

/** Lets every promise that is due settle. */
const turn = () => new Promise((resolve) => { setImmediate(resolve); });

test('ready() loads each lazy picture\'s file into a copy off the page, and changes nothing on it', async () => {
	const view = fakeView();
	layOut(view);
	const copies = [];
	const far = view.text.appendChild(lazyPicture(view.doc, copies));
	view.text.appendChild(picture(view.doc, { natural: [40, 20], box: [40, 20] }));
	const before = pageText(view.doc);
	let settled = false;
	pictures.ready(view.contextFor({}, { idle: true })).then(() => { settled = true; });
	assert.equal(copies.length, 1, 'only the lazy picture is copied');
	assert.equal(copies[0].startedAs, 'eager', 'the copy is eager before the browser starts on it');
	assert.equal(copies[0].getAttribute('src'), 'far.png');
	assert.equal(copies[0].isConnected, false, 'the copy is never on the page');
	assert.equal(pageText(view.doc), before);
	assert.equal(far.loading, 'lazy');
	await turn();
	assert.equal(settled, false, 'ready waits for the file');
	copies[0].finish([800, 2600]);
	await turn();
	assert.equal(settled, true);
	assertSame(view.cache.get('fit:pictures').get(far), copies[0], 'the copy is kept, and with it the file');
});

test('a diagram the site is still drawing is a picture to wait for: ready() waits for it, and apply() says when it is not there', async () => {
	const view = fakeView();
	layOut(view);
	const place = view.doc.body.appendChild(h(view.doc, 'div', { id: 'dmermaid-svg-7' }));
	let settled = false;
	pictures.ready(view.contextFor({}, { idle: true })).then(() => { settled = true; });
	await turn();
	assert.equal(settled, false);
	const early = view.contextFor({});
	pictures.apply(early);
	assert.equal(logged(view).late, 1);
	assert.deepEqual(view.log.read().issues.map(({ code, data }) => [code, data]), [['drawings-late', { drawings: 1 }]]);
	early.ledger.restore();
	view.doc.body.removeChild(place);
	view.win.runTimers();
	await turn();
	assert.equal(settled, true);
});

/** A diagram's box with its drawing: its view box, what it draws (its ink: left, top, width, height, as getBBox() says it), its natural width. */
function diagram(doc, { box, ink, natural = `${box[2]}px`, ...attributes }) {
	const drawing = h(doc, 'svg', { viewBox: box.join(' '), ...attributes });
	if (natural) drawing.style.setProperty('max-width', natural);
	drawing.getBBox = () => {
		if (!ink) throw new Error('not laid out');
		const [x, y, width, height] = ink;
		return { x, y, width, height };
	};
	return h(doc, 'div', { class: 'docusaurus-mermaid-container' }, drawing);
}

test('while the edition is on the follower draws no twin: ready() waits for the diagrams alone there, and for the twins too while it is off', async () => {
	const lookAgain = (view) => {
		for (const timer of view.win.timers.filter(({ run, ms }) => run && ms < 1000)) {
			const run = timer.run;
			timer.run = null;
			run();
		}
	};
	for (const on of [true, false]) {
		const view = fakeView();
		layOut(view);
		view.text.appendChild(diagram(view.doc, { box: [0, 0, 100, 50], ink: [0, 0, 100, 50] }));
		if (on) view.doc.documentElement.setAttribute('data-pe', '');
		let settled = false;
		pictures.ready(view.contextFor({}, { idle: true })).then(() => { settled = true; });
		for (let look = 0; look < 3; look += 1) {
			await turn();
			lookAgain(view);
		}
		await turn();
		assert.equal(settled, on, on ? 'a drawn diagram without a twin keeps nothing back while the edition is on' : 'with the edition off its twin is still to come');
	}
});

test('the white margins a drawing brings are cut down to a flowchart\'s, its natural width with them; a drawing keeps its scale, and the page comes back', () => {
	const view = fakeView();
	layOut(view);
	const add = (options) => view.text.appendChild(diagram(view.doc, options)).firstChild;
	const drawings = {
		// (a C4 diagram as Mermaid draws it: 150 units of white beside it, 75 over it, 100 under it)
		wide: add({ box: [0, -70, 832, 472], ink: [150, 5, 532, 297] }),
		// (one Mermaid was told to draw at twice its units: its natural width is no longer its view box's)
		doubled: add({ box: [0, 0, 200, 100], ink: [50, 10, 100, 80], natural: '400px' }),
		fixed: add({ box: [0, 0, 700, 700], ink: [19, 8, 600, 663], natural: null, width: '700', height: '700' }),
		// (nothing to cut: a flowchart's 8 units; a chart whose ground fills it; a line that reaches far out of a chart)
		flowchart: add({ box: [0, 0, 312, 465], ink: [8, 8, 296, 449] }),
		sixteen: add({ box: [0, 0, 100, 100], ink: [16, 16, 68, 68] }),
		filled: add({ box: [0, 0, 700, 500], ink: [0, 0, 700, 500] }),
		reaching: add({ box: [0, 0, 640, 120], ink: [2, 8, 24766, 104] }),
		closed: add({ box: [0, 0, 300, 300], ink: null }),
		empty: add({ box: [0, 0, 300, 300], ink: [0, 0, 0, 0] }),
	};
	const before = pageText(view.doc);
	const was = Object.values(drawings).map((drawing) => [drawing.getAttribute('viewBox'), drawing.style.getPropertyValue('max-width'), drawing.getAttribute('width')]);
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	const now = Object.values(drawings).map((drawing) => [drawing.getAttribute('viewBox'), drawing.style.getPropertyValue('max-width'), drawing.getAttribute('width')]);
	assert.deepEqual(now.slice(0, 3), [['142 1 548 305', '548px', null], ['42 0 116 100', '232px', null], ['11 0 616 675', '', '616']], 'eight units kept beside it, four over and under it');
	assert.deepEqual(now.slice(3), was.slice(3));
	assert.equal(logged(view).margins, 3);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('of a diagram and its twin the one that prints is cut, and all the drawings are asked before the first is changed', () => {
	const view = fakeView();
	layOut(view);
	const box = [0, 0, 300, 300];
	const ink = [50, 50, 200, 200];
	const asked = [];
	const all = [];
	const drawing = (name, attributes = {}) => {
		const one = diagram(view.doc, { box, ink, ...attributes }).firstChild;
		const { getBBox } = one;
		one.getBBox = () => {
			asked.push([name, all.filter((other) => other.getAttribute('viewBox') !== box.join(' ')).length]);
			return getBBox();
		};
		all.push(one);
		return one;
	};
	const twinOf = (attributes, ...drawings) => h(view.doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'light', ...attributes }, ...drawings);
	const containerOf = (attributes, one) => h(view.doc, 'div', { class: 'docusaurus-mermaid-container', ...attributes }, one);
	for (const element of [
		containerOf({}, drawing('own')), twinOf({ hidden: '' }, drawing('twin that waits')),
		containerOf({ 'data-pe-hide': '' }, drawing('own off paper')), twinOf({}, drawing('twin'), drawing('its other', { 'data-pe-hide': '' })),
		h(view.doc, 'section', { 'data-pe-skip': '' }, containerOf({}, drawing('in a part left out'))),
	]) view.text.appendChild(element);
	pictures.apply(view.contextFor({}));
	assert.deepEqual(asked, [['own', 0], ['twin', 0]]);
	assert.deepEqual(all.map((one) => one.getAttribute('viewBox')), ['42 46 216 208', '0 0 300 300', '0 0 300 300', '42 46 216 208', '0 0 300 300', '0 0 300 300']);
});

test('a name that reaches out of a chart made for the sheet is let in; what lies far off, and any other drawing, is not', () => {
	const view = fakeView();
	layOut(view);
	const chartOf = (ink) => {
		const drawing = diagram(view.doc, { box: [0, 0, 692, 156], ink }).firstChild;
		drawing.setAttribute('data-pe-own-mode', '');
		view.text.appendChild(h(view.doc, 'div', { class: 'docusaurus-mermaid-container', 'data-pe-hide': '' }));
		view.text.appendChild(h(view.doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'dark' }, drawing));
		return drawing;
	};
	const [reaching, far] = [chartOf([-60, 30, 714.5, 90]), chartOf([-9000, 30, 9654.5, 90])];
	const other = view.text.appendChild(diagram(view.doc, { box: [0, 0, 692, 156], ink: [-60, 0, 752, 156] })).firstChild;
	pictures.apply(view.contextFor({}));
	assert.deepEqual([reaching, far, other].map((one) => one.getAttribute('viewBox')), ['-68 26 730.5 98', '0 26 662.5 98', '0 0 692 156']);
	assert.equal(reaching.style.getPropertyValue('max-width'), '730.5px');
});

test('ready() asked again waits again only while the site draws its diagrams once more, and fetches no file a second time', async () => {
	const view = fakeView();
	layOut(view);
	const copies = [];
	view.text.appendChild(lazyPicture(view.doc, copies));
	const lists = { forms: [], fit: [pictures], furniture: [] };
	const again = () => runReady(view.contextFor({}, { idle: true }), lists);
	const first = again();
	copies[0].finish([40, 20]);
	assert.equal((await first).started, 1);
	assert.equal((await again()).started, 0, 'nothing is new');
	// The reader changes the colour mode: every diagram is drawn again.
	const place = view.doc.body.appendChild(h(view.doc, 'div', { id: 'dmermaid-svg-7' }));
	let settled = null;
	const redrawn = again().then((result) => { settled = result; });
	await turn();
	assert.equal(settled, null);
	view.doc.body.removeChild(place);
	// (the next look only: the fake window's timers know no time, and the registry's limit is one of them)
	for (const timer of view.win.timers.filter(({ run, ms }) => run && ms < 1000)) timer.run();
	await redrawn;
	assert.equal(settled.started, 1);
	assert.equal(copies.length, 1, 'the picture\'s file is known');
	const ctx = view.contextFor({});
	runApply(ctx, lists);
	assert.deepEqual(view.log.read().issues, [], 'and an enter finds the last ready() done');
	assert.equal(logged(view).loaded, 1);
});

test('a lazy picture in a <picture> is copied with its sources, so the browser picks the same file', () => {
	const view = fakeView();
	const copies = [];
	const img = lazyPicture(view.doc, copies, { src: 'narrow.png' });
	const holder = view.text.appendChild(h(view.doc, 'picture', {}, h(view.doc, 'source', { srcset: 'wide.avif', media: '(min-width: 800px)' }), img));
	holder.cloneNode = () => h(view.doc, 'picture', {}, h(view.doc, 'source', { srcset: 'wide.avif', media: '(min-width: 800px)' }), img.cloneNode(false));
	pictures.ready(view.contextFor({}, { idle: true }));
	assert.equal(copies.length, 1);
	assert.equal(copies[0].parentElement.localName, 'picture');
	assert.equal(copies[0].parentElement.querySelector('source').getAttribute('srcset'), 'wide.avif');
	assert.equal(copies[0].startedAs, 'eager');
	assert.equal(holder.parentElement, view.text, 'the page keeps its own picture');
});

test('a copy that never loads is given up after the time limit', async () => {
	const view = fakeView();
	const copies = [];
	view.text.appendChild(lazyPicture(view.doc, copies));
	let settled = false;
	pictures.ready(view.contextFor({}, { idle: true })).then(() => { settled = true; });
	await turn();
	assert.equal(settled, false);
	assert.deepEqual(view.win.timers.filter((timer) => timer.run).map((timer) => timer.ms), [10000]);
	view.win.runTimers();
	await turn();
	assert.equal(settled, true);
});

test('apply() makes every lazy picture eager through the ledger; exit puts lazy back', async () => {
	const view = fakeView();
	layOut(view);
	const copies = [];
	const loaded = view.text.appendChild(lazyPicture(view.doc, copies, { src: 'one.png' }));
	const late = view.text.appendChild(lazyPicture(view.doc, copies, { src: 'two.png' }));
	const ready = pictures.ready(view.contextFor({}, { idle: true }));
	copies[0].finish([400, 200]);
	view.win.runTimers();
	await ready;
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	assert.equal(loaded.loading, 'eager');
	assert.equal(late.loading, 'eager', 'one whose file is late is asked for all the same');
	assert.equal(late.hasAttribute('data-pe-broken'), false, 'late is not broken');
	const data = logged(view);
	assert.equal(data.lazy, 2);
	assert.equal(data.loaded, 1);
	ctx.ledger.restore();
	assert.equal(loaded.loading, 'lazy');
	assert.equal(late.loading, 'lazy');
	assert.equal(pageText(view.doc), before);
});

test('the shape of a picture whose file has not come is its copy\'s, else what its two attributes say', async () => {
	const view = fakeView();
	layOut(view);
	const copies = [];
	const lazy = view.text.appendChild(lazyPicture(view.doc, copies));
	lazy.setAttribute('width', '300');
	const wanted = view.text.appendChild(picture(view.doc, { complete: false, width: '1200', height: '3000' }));
	const unknown = view.text.appendChild(picture(view.doc, { complete: false, width: '300' }));
	const ready = pictures.ready(view.contextFor({}, { idle: true }));
	copies[0].finish([640, 400]);
	await ready;
	pictures.apply(view.contextFor({}));
	assert.deepEqual([lazy, wanted, unknown].map((one) => one.style.getPropertyValue('--pe-ratio')), ['1.6', '0.4', '']);
	assert.equal(unknown.hasAttribute('data-pe-ratio'), false, 'nothing is known, so nothing is said');
});

test('a lazy picture whose copy failed is left out and marked, as a picture that did not load is; its copy\'s events say so, whatever the file', async () => {
	const view = fakeView();
	layOut(view);
	const copies = [];
	const gone = view.text.appendChild(lazyPicture(view.doc, copies, { src: 'missing.png' }));
	const drawing = view.text.appendChild(lazyPicture(view.doc, copies, { src: 'chart.svg' }));
	const noDrawing = view.text.appendChild(lazyPicture(view.doc, copies, { src: 'missing.svg' }));
	const ready = pictures.ready(view.contextFor({}, { idle: true }));
	copies[0].finish([0, 0]);
	copies[1].finish([0, 0], true);
	copies[2].finish([0, 0]);
	await ready;
	const ctx = view.contextFor({});
	pictures.apply(ctx);
	assert.deepEqual([gone, noDrawing].map((one) => [one.hasAttribute('data-pe-broken'), one.hasAttribute('data-pe-hide'), placeOf(one)]), [[true, true, 'box'], [true, true, 'box']]);
	assert.equal(standInOf(noDrawing).textContent, 'missing.svg');
	assert.equal(drawing.hasAttribute('data-pe-broken'), false, 'a drawing that has loaded and reports no size is not broken');
	assert.deepEqual([logged(view).lazy, logged(view).loaded, logged(view).broken.length], [3, 1, 2]);
	ctx.ledger.restore();
	assert.equal(standInOf(gone), null);
});

test('without ready() (a print before idle), apply() still makes lazy pictures eager', () => {
	const view = fakeView();
	layOut(view);
	const far = view.text.appendChild(lazyPicture(view.doc, []));
	pictures.apply(view.contextFor({}));
	assert.equal(far.loading, 'eager');
	assert.deepEqual([logged(view).lazy, logged(view).loaded], [1, 0]);
});
