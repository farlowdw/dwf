/**
 * forms-cards.test.mjs: the cards of the paper forms (../forms/frame.js and the forms that use
 * it: frame, video, audio, grid) on a fake page: the printed address and where it leads, the box
 * a widget is taken out with, what a frame's address shows, the line that leads back with its QR
 * code (as large as its address needs, and the card says so), each card's parts, the poster rules (and the
 * picture itself kept with it, a poster's as that of the frame a film without one stands on), the mark on
 * the box that holds a card, a video player's box (one card for it whatever it has drawn, where its
 * address is read), the grid's table and its count of rows, and the page given back to the letter on
 * restore. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of card is a case that builds its element, runs its form alone (listsOf) and reads
 *   the card. A player is made by playerOf(), which says what stands in its box and what React's
 *   record of it holds. Sizes and looks are not for this file: a real page shows them (dom-compare).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply, runReady } from '../registry.js';
import audio from '../forms/audio.js';
import frame, { CODE_PLACE, anchorUrl, boxOf, codeFact, frameOf, kept, mediaCard, online, printUrl, titleOf } from '../forms/frame.js';
import grid from '../forms/grid.js';
import video from '../forms/video.js';
import { encode } from '../qr/encode.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeImage, formsView, issuesOf, itemsOf, listsOf, textOf } from './formsPage.mjs';

/** A YouTube embed's address, and the poster addresses its host gives. */
const YOUTUBE = 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0';
const MAXRES = 'https://i.ytimg.com/vi/aqz-KE-bpKQ/maxresdefault.jpg';
const MEDIUM = 'https://i.ytimg.com/vi/aqz-KE-bpKQ/mqdefault.jpg';

/** What an address, or a name in it, is broken into where a line ends at every place it may: at each <wbr> that is its own. */
function partsOf(node) {
	const parts = [''];
	for (const child of node.childNodes) {
		if (child.localName === 'wbr') parts.push('');
		else parts[parts.length - 1] += child.textContent;
	}
	return parts;
}

test('an address prints without its scheme and breaks after a slash; a name with hyphens is a box, broken before a hyphen where no line holds it', () => {
	const { doc } = formsView();
	const address = printUrl(doc, 'https://site.test/docs/how-to-solve-it/');
	assert.equal(address.getAttribute('class'), 'pe-addr');
	assert.equal(address.textContent, 'site.test/docs/how-to-solve-it');
	assert.deepEqual(partsOf(address), ['site.test/', 'docs/', 'how-to-solve-it']);
	const [name, ...others] = address.querySelectorAll('.pe-name');
	assert.deepEqual([name.textContent, others.length], ['how-to-solve-it', 0], 'a name with none is words like any other');
	assert.deepEqual(partsOf(name), ['how', '-to', '-solve', '-it']);
	assert.deepEqual(name.querySelectorAll('.pe-nobr').map((run) => run.textContent), ['-t', '-s', '-i'], 'and no line ends after a hyphen');
	const names = printUrl(doc, 'https://a-site.test/one-two/x#three--four-').querySelectorAll('.pe-name');
	assert.deepEqual(names.map((one) => one.textContent), ['a-site.test/', 'one-two/', '#three--four-'], 'the slash that ends a name is in its box: a line does not begin with it');
	assert.deepEqual(partsOf(names[2]), ['#three', '--four', '-']);
	const css = readFileSync(new URL('../../../css/print/_furniture.scss', import.meta.url), 'utf8');
	assert.match(css, /\.pe-addr \.pe-name \{ display: inline-block; overflow-wrap: anywhere; \}/, 'what makes it a box');
	assert.match(css, /\.pe-addr \.pe-nobr \{ white-space: nowrap; \}/);
});

test('an address may also break before the # of a place, and only there: the words of the place stay together', () => {
	const { doc } = formsView();
	const parts = (url) => partsOf(printUrl(doc, url));
	assert.deepEqual(parts('https://site.test/docs/window-functions#frame-units'), ['site.test/', 'docs/', 'window-functions', '#frame-units']);
	assert.deepEqual(parts('https://site.test/docs/window-functions/#frame-units'), ['site.test/', 'docs/', 'window-functions/', '#frame-units'], 'a page whose address ends in a slash');
	assert.deepEqual(parts('https://site.test/app#/a/b'), ['site.test/', 'app', '#/a/b'], 'what stands after the # is one part, its slashes too');
	assert.deepEqual(parts('https://site.test/docs/sample'), ['site.test/', 'docs/', 'sample']);
	assert.equal(printUrl(doc, 'https://site.test/docs/a#b-c').textContent, 'site.test/docs/a#b-c', 'nothing is added to what is copied out');
});

test('a card leads to the nearest heading with an id above its element, else to the page', () => {
	let early;
	let late;
	const view = formsView({
		build: (doc) => {
			late = h(doc, 'p', {}, 'after the headings');
			return [late];
		},
	});
	early = view.text.querySelector('p');
	assert.equal(anchorUrl(view.contextFor(), late), 'https://site.test/docs/sample#second-part');
	assert.equal(anchorUrl(view.contextFor(), early), 'https://site.test/docs/sample');
});

test('a widget is taken out with the wrappers that hold nothing else, never past a box of its own', () => {
	let inWrappers;
	let inItem;
	let withText;
	let outer;
	const ctx = formsView({
		build: (doc) => {
			inWrappers = h(doc, 'iframe', { src: 'https://example.com/' });
			inItem = h(doc, 'iframe', { src: 'https://example.com/' });
			withText = h(doc, 'iframe', { src: 'https://example.com/' });
			outer = h(doc, 'div', { class: 'player' }, h(doc, 'div', { style: 'padding-top:56%' }, inWrappers));
			return [outer, h(doc, 'ul', {}, h(doc, 'li', {}, h(doc, 'div', {}, inItem))), h(doc, 'div', {}, 'Caption', withText)];
		},
	}).contextFor();
	assertSame(boxOf(ctx, inWrappers), outer, 'up to the text root, not into it');
	assertSame(boxOf(ctx, inItem), inItem.parentNode, 'an item is a box of its own');
	assertSame(boxOf(ctx, withText), withText, 'a wrapper with words of its own stays');
});

test('a frame\'s address says what it shows', () => {
	const ctx = formsView().contextFor();
	assert.deepEqual(frameOf(ctx, YOUTUBE), { kind: 'video', host: 'YouTube', id: 'aqz-KE-bpKQ', watch: 'https://youtu.be/aqz-KE-bpKQ', posters: [MAXRES, MEDIUM] });
	assert.deepEqual(frameOf(ctx, 'https://player.vimeo.com/video/76979871'), { kind: 'video', host: 'Vimeo', id: '76979871', watch: 'https://vimeo.com/76979871', posters: [] });
	assert.deepEqual(frameOf(ctx, 'https://example.com/page#part'), { kind: 'page', watch: 'https://example.com/page' });
	assert.equal(frameOf(ctx, 'about:blank'), null);
	assert.equal(frameOf(ctx, '/local/page'), null);
});

/** The line a card ends with, for an address, on a page view with the site's mark or without. */
function lineTo(view, target, options = {}) {
	return online(view.contextFor(options), { label: 'LABEL', key: 'cardFrameOpen', target, icon: 'page' });
}

test('a card\'s QR code: labelled, on a plate only on the dark sheet, at the stylesheet\'s own size for a short address', () => {
	const view = formsView();
	const address = 'https://site.test/docs/sample';
	const light = lineTo(view, address, { tone: 'light' });
	const [code, onPlate] = [light, lineTo(view, address, { tone: 'dark' })].map((line) => line.querySelector('.pe-online-qr svg'));
	const modules = encode(address, 'L').size;
	assert.deepEqual([code.getAttribute('width'), code.getAttribute('height')], ['0.86in', '0.86in']);
	assert.equal(light.hasAttribute('style'), false, 'the stylesheet\'s --pe-qr is right as it is');
	assert.equal(code.getAttribute('aria-label'), 'QR');
	assert.equal(code.getAttribute('viewBox'), `0 0 ${modules + 2} ${modules + 2}`, 'one module of quiet zone on white paper');
	assert.equal(onPlate.getAttribute('viewBox'), `0 0 ${modules + 8} ${modules + 8}`, 'four on the plate');
	assert.equal(code.querySelector('rect').getAttribute('rx'), null);
	assert.equal(onPlate.querySelector('rect').getAttribute('rx'), '2');
});

test('a card grows for a code only when its padding cannot hold it: then the line says the size of the box, and a card with a still says it for the still as well', () => {
	const view = formsView();
	view.contextFor().cache.set('qr:mark', { address: 'data:image/svg+xml;base64,TUFSSw==', making: null });
	const short = lineTo(view, 'https://site.test/'.padEnd(86, 'a'));
	assert.deepEqual([short.hasAttribute('style'), short.querySelector('.pe-online-qr svg').getAttribute('width')], [false, '0.86in']);
	const address = 'https://site.test/'.padEnd(100, 'a');
	const line = lineTo(view, address);
	const code = line.querySelector('.pe-online-qr svg');
	assert.deepEqual([line.getAttribute('style'), code.getAttribute('width'), code.querySelectorAll('image').length], ['--pe-qr:0.94in', '0.94in', 1]);
	const card = (poster) => mediaCard(view.contextFor(), { poster, label: 'VIDEO', key: 'cardVideoWatch', target: address, icon: 'play' });
	assert.equal(card(null).getAttribute('style'), '--pe-qr:0.94in');
	const still = card({ url: 'data:image/jpeg;base64,AA==', ratio: 16 / 9 });
	assert.equal(still.getAttribute('style'), '--pe-qr:0.94in');
	assert.equal(still.querySelector('.pe-video-poster').getAttribute('style'), 'aspect-ratio:1.778', 'the still\'s width follows its height, and that the code\'s');
	assert.equal(mediaCard(view.contextFor(), { label: 'VIDEO', key: 'cardVideoWatch', target: 'https://youtu.be/aqz-KE-bpKQ' }).hasAttribute('style'), false);
});

test('no code for an address none can hold, nor for a reader who switched the codes off; a card\'s facts say what became of a code', () => {
	const view = formsView();
	const long = `https://site.test/${'x'.repeat(3000)}`;
	assert.equal(lineTo(view, long).querySelector('.pe-online-qr'), null);
	assert.equal(lineTo(view, long).children.length, 2, 'the icon and the words stay');
	const off = lineTo(view, 'https://site.test/docs/sample', { qr: 'off' });
	assert.equal(off.querySelector('.pe-online-qr'), null);
	assert.deepEqual(codeFact(view.contextFor(), 'https://site.test/docs/sample'), {});
	assert.deepEqual(codeFact(view.contextFor(), long), { code: 'none: no code holds the address' });
	assert.deepEqual(codeFact(view.contextFor({ qr: 'off' }), long), {});
	view.contextFor().cache.set('qr:mark', { address: 'data:image/svg+xml;base64,TUFSSw==', making: null });
	assert.deepEqual(codeFact(view.contextFor(), 'https://site.test/'.padEnd(200, 'a')), { code: 'plain: the address is too long for the mark (200 bytes)' });
	assert.deepEqual([CODE_PLACE.least, CODE_PLACE.most, CODE_PLACE.plain], [0.86, 1.24, ['L']]);
});

test('a page in a frame becomes a card with its title, the address to open it at and a QR code; restore gives the page back', () => {
	let iframe;
	const view = formsView({
		build: (doc) => {
			iframe = h(doc, 'iframe', { src: 'https://example.com/', title: 'Example frame' });
			return [h(doc, 'div', {}, iframe)];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(frame));
	const box = iframe.parentNode;
	const card = box.nextSibling;
	assert.equal(box.getAttribute('data-pe-hide'), '');
	assert.equal(card.getAttribute('class'), 'pe-card pe-video');
	assert.equal(card.getAttribute('data-pe-gen'), '');
	assert.equal(card.hasAttribute('data-pe-poster'), false);
	assert.equal(card.querySelector('.pe-card-icon path').getAttribute('d').slice(0, 6), 'M20 4H');
	assert.equal(textOf(card.querySelector('.pe-online-text')), 'FRAMEExample frameopen example.com');
	assert.equal(card.querySelector('.pe-video-title').textContent, 'Example frame');
	assert.equal(card.querySelector('.pe-online-text > i > .pe-addr').textContent, 'example.com');
	assert.equal(card.querySelector('.pe-online-qr svg').getAttribute('role'), 'img');
	assert.deepEqual(ctx.facts.forms.frame, { found: 1, applied: 1, failed: 0, notReady: 0 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a video in a frame: the host\'s poster when it gives one (its largest real size first), else the card with a mark', async () => {
	const posters = new Map([[MAXRES, [120, 90]], [MEDIUM, [320, 180]]]);
	let iframe;
	const view = formsView({
		build: (doc) => {
			iframe = h(doc, 'iframe', { src: YOUTUBE, title: 'Test video frame' });
			return [h(doc, 'div', { class: 'videos' }, iframe)];
		},
	});
	view.win.Image = fakeImage((url) => posters.get(url));
	await runReady(view.contextFor({}, { idle: true }), listsOf(video));
	const ctx = view.contextFor({ video: 'poster' });
	runApply(ctx, listsOf(video));
	const card = iframe.parentNode.nextSibling;
	assert.equal(card.getAttribute('data-pe-poster'), '');
	assert.equal(card.querySelector('.pe-video-poster img').getAttribute('src'), MEDIUM, 'a 120 px answer is the host\'s stand-in');
	assert.deepEqual(['width', 'height'].map((name) => card.querySelector('.pe-video-poster img').getAttribute(name)), ['320', '180'], 'the poster carries its size');
	assert.equal(card.querySelector('.pe-video-poster').getAttribute('style'), 'aspect-ratio:1.778');
	assert.equal(card.querySelector('.pe-card-icon'), null, 'a card with a poster has no icon');
	assert.equal(textOf(card.querySelector('.pe-online-text')), 'VIDEO YouTubeTest video framewatch youtu.be/aqz-KE-bpKQ');
	ctx.ledger.restore();

	const plain = view.contextFor({ video: 'card' });
	runApply(plain, listsOf(video));
	const card2 = iframe.parentNode.nextSibling;
	assert.equal(card2.hasAttribute('data-pe-poster'), false);
	assert.ok(card2.querySelector('.pe-card-icon svg'));
	assert.deepEqual(issuesOf(view.log), []);
});

test('a video whose host gives no poster (or is not reached) prints the card, and nothing is logged', async () => {
	let iframe;
	const view = formsView({
		build: (doc) => {
			iframe = h(doc, 'iframe', { src: YOUTUBE });
			return [iframe];
		},
	});
	view.win.Image = fakeImage(() => null);
	await runReady(view.contextFor({}, { idle: true }), listsOf(video));
	runApply(view.contextFor(), listsOf(video));
	const card = iframe.nextSibling;
	assert.equal(card.hasAttribute('data-pe-poster'), false);
	assert.equal(textOf(card.querySelector('.pe-online-text')), 'VIDEO YouTubewatch youtu.be/aqz-KE-bpKQ');
	assert.deepEqual(issuesOf(view.log), []);
});

test('a plain <video> shows its own poster, loaded at idle with its size; a sound becomes a card titled by its file without the build\'s hash', async () => {
	let film;
	let sound;
	const view = formsView({
		build: (doc) => {
			film = h(doc, 'video', { controls: '', poster: '/img/still.png' });
			sound = h(doc, 'audio', { controls: '', src: '/assets/medias/tone-0123456789abcdef0123456789abcdef.wav' });
			return [h(doc, 'p', {}, film), h(doc, 'p', {}, sound)];
		},
	});
	film.poster = 'https://site.test/img/still.png';
	view.win.Image = fakeImage((url) => (url === film.poster ? [400, 300] : null));
	await runReady(view.contextFor({}, { idle: true }), listsOf(video, audio));
	const ctx = view.contextFor();
	runApply(ctx, listsOf(video, audio));
	const filmCard = film.parentNode.nextSibling;
	assert.equal(film.parentNode.getAttribute('data-pe-hide'), '', 'the paragraph that holds nothing else goes with it');
	assert.equal(filmCard.querySelector('.pe-video-poster img').getAttribute('src'), 'https://site.test/img/still.png');
	assert.deepEqual(['width', 'height'].map((name) => filmCard.querySelector('.pe-video-poster img').getAttribute(name)), ['400', '300']);
	assert.equal(filmCard.querySelector('.pe-video-poster').getAttribute('style'), 'aspect-ratio:1.333', 'a film not loaded yet takes its poster\'s shape');
	assert.equal(textOf(filmCard.querySelector('.pe-online-text')), 'VIDEOwatch site.test/docs/sample#second-part');
	assert.deepEqual(issuesOf(view.log), []);
	const soundCard = sound.parentNode.nextSibling;
	assert.equal(textOf(soundCard.querySelector('.pe-online-text')), 'AUDIOtone.wavlisten site.test/docs/sample#second-part');
	assert.equal(soundCard.querySelector('.pe-card-icon path').getAttribute('d').slice(0, 6), 'M3 9v6');
});

test('a poster\'s loaded picture is kept with its address and its size, a host\'s as a <video>\'s own: the very address the card shows', async () => {
	// ("let go, the browser may drop its file from memory, and a print that a script began, which pauses the page, printed the card black")
	let iframe;
	let film;
	const view = formsView({
		build: (doc) => {
			iframe = h(doc, 'iframe', { src: YOUTUBE });
			film = h(doc, 'video', { controls: '' });
			return [iframe, film];
		},
	});
	film.poster = 'https://site.test/img/still.png';
	const sizes = new Map([[MAXRES, [120, 90]], [MEDIUM, [320, 180]], [film.poster, [400, 300]]]);
	view.win.Image = fakeImage((url) => sizes.get(url));
	await runReady(view.contextFor({}, { idle: true }), listsOf(video));
	runApply(view.contextFor({ video: 'poster' }), listsOf(video));
	const store = kept(view.contextFor(), 'video');
	for (const [element, url, width, height] of [[iframe, MEDIUM, 320, 180], [film, film.poster, 400, 300]]) {
		const { held, ...poster } = store.get(element);
		assert.deepEqual(poster, { url, width, height });
		assert.equal(held instanceof view.win.Image, true, `${url}: the picture itself`);
		assert.deepEqual([held.src, held.naturalWidth, held.naturalHeight], [url, width, height], 'loaded, and not the host\'s stand-in');
		assert.equal(element.nextSibling.querySelector('.pe-video-poster img').getAttribute('src'), held.src);
	}
	assert.deepEqual(issuesOf(view.log), []);
});

test('a <video> without a poster shows the frame it stands on, and the picture of that is kept with it by the very address its card shows; where a window can keep none the card has the frame all the same', async () => {
	// ("without it a print that a script began showed the card black")
	for (const Image of [class {}, undefined]) {
		let film;
		const view = formsView({
			build: (doc) => {
				film = h(doc, 'video', { controls: '' });
				return film;
			},
		});
		Object.assign(film, { readyState: 4, videoWidth: 640, videoHeight: 360 });
		view.win.Image = Image;
		await runReady(view.contextFor({}, { idle: true }), listsOf(video));
		const drawn = kept(view.contextFor(), 'video').get(film);
		runApply(view.contextFor({ video: 'poster' }), listsOf(video));
		const shown = film.nextSibling.querySelector('.pe-video-poster img');
		assert.ok(shown, 'the card has the frame');
		assert.match(shown.getAttribute('src'), /^data:image\/jpeg;/);
		assert.deepEqual([drawn.url, drawn.width, drawn.height], [shown.getAttribute('src'), 640, 360]);
		assert.equal(Boolean(drawn.held), Boolean(Image), 'its picture is kept with it, where one can be made');
		if (Image) assert.deepEqual([drawn.held instanceof Image, drawn.held.src], [true, shown.getAttribute('src')], 'the picture itself, by that address');
		assert.deepEqual(issuesOf(view.log), []);
	}
});

test('the box that holds a card is marked for the stylesheet, which stacks the cards of widgets that sat side by side; the text is not', () => {
	let row;
	let alone;
	let holder;
	const view = formsView({
		build: (doc) => {
			row = h(doc, 'div', { style: 'display:flex' }, h(doc, 'iframe', { src: YOUTUBE }), h(doc, 'video', { controls: '' }));
			alone = h(doc, 'iframe', { src: 'https://frame.test/page' });
			holder = h(doc, 'section', {}, h(doc, 'h3', { id: 'heard' }, 'Heard'), h(doc, 'p', {}, h(doc, 'audio', { controls: '', src: '/a.wav' })));
			return [row, alone, holder];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(video, audio, frame));
	const marked = view.doc.querySelectorAll('[data-pe-cards]');
	assert.equal(marked.length, 2);
	assertSame(marked[0], row, 'two videos in a row: one box, one mark');
	assert.equal(row.querySelectorAll('.pe-video').length, 2);
	assertSame(marked[1], holder, 'a sound, taken out with its paragraph: the box around that');
	assert.equal(alone.nextSibling.getAttribute('class'), 'pe-card pe-video');
	for (const card of view.text.querySelectorAll('.pe-video')) assert.equal(card.parentNode === view.text || card.parentNode.hasAttribute('data-pe-cards'), true, 'the mark stands on every box with a card');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a player with its own <video> gets one card, the player\'s; what an earlier form took off paper gets none', () => {
	const view = formsView({
		build: (doc) => [
			h(doc, 'div', { class: 'react-player' }, h(doc, 'video', {})),
			h(doc, 'div', { 'data-pe-hide': '' }, h(doc, 'audio', { src: '/a.wav' }), h(doc, 'div', { class: 'react-player' })),
			h(doc, 'iframe', { src: '/same-site/page' }),
		],
	});
	const ctx = view.contextFor();
	assert.deepEqual([video, audio, frame].map((form) => form.find(ctx).length), [1, 0, 0]);
	assertSame(video.find(ctx)[0], view.text.querySelector('.react-player'), 'the player, not the film in it');
});

/** A video player as the player component leaves it on the page: its box, in the wrapper that gives it its shape. */
function playerOf(doc, { attributes = {}, record = null, key = '__reactFiber$a1b2c3', holds = [] } = {}) {
	const box = h(doc, 'div', { class: 'react-player', style: 'width: 100%', ...attributes }, h(doc, 'div', {}, ...holds));
	if (record) box[key] = record;
	return h(doc, 'div', { class: 'player-wrapper' }, box);
}

/** React's record of a box whose component, `up` steps above it, was given `url`; `now`: what a component written as a class holds as its props. */
function recordOf(url, { up = 1, now } = {}) {
	let record = { memoizedProps: { url }, stateNode: now === undefined ? null : { props: { url: now } }, return: null };
	for (let step = 0; step < up; step += 1) record = { memoizedProps: { className: 'x' }, stateNode: null, return: record };
	return record;
}

/** What the video form makes of one player: { line: its card's words, address: where the address was read, cards }; the page is checked to come back. */
function cardOf(options) {
	let player;
	const view = formsView({
		build: (doc) => {
			player = playerOf(doc, typeof options === 'function' ? options(doc) : options);
			return [player];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(video, audio, frame));
	const cards = view.text.querySelectorAll('.pe-card');
	assert.equal(player.getAttribute('data-pe-hide'), '', 'the wrapper that gives the player its shape goes with it');
	const line = cards.length === 1 ? textOf(cards[0].querySelector('.pe-online-text')) : null;
	const { address } = itemsOf(view.log, 'video')[0] || {};
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	return { line, address, cards: cards.length };
}

const LECTURE = 'https://www.youtube.com/watch?v=abcdefghijk';
const OTHER = 'https://youtu.be/ABCDEFGHIJK';
const TO_LECTURE = 'VIDEO YouTubewatch youtu.be/abcdefghijk';
const TO_OTHER = 'VIDEO YouTubewatch youtu.be/ABCDEFGHIJK';
const TO_PAGE = 'VIDEOwatch site.test/docs/sample#second-part';

test('a player that has drawn nothing prints one card; its address: the public attribute, React\'s record, the frame, else the page at the nearest heading', () => {
	const framed = (src) => (doc) => ({ holds: [h(doc, 'iframe', { src, title: 'YouTube video player' })] });
	assert.deepEqual(cardOf({ attributes: { 'data-video-url': LECTURE }, record: recordOf(OTHER) }), { line: TO_LECTURE, address: 'attribute', cards: 1 }, 'what a site writes goes first');
	assert.deepEqual(cardOf({ record: recordOf(LECTURE) }), { line: TO_LECTURE, address: 'record', cards: 1 });
	assert.deepEqual(cardOf({ record: recordOf(LECTURE), key: '__reactInternalInstance$a1b2c3' }), { line: TO_LECTURE, address: 'record', cards: 1 }, 'React 16');
	assert.deepEqual(cardOf(framed('https://www.youtube.com/embed/abcdefghijk?autoplay=0')), { line: TO_LECTURE, address: 'frame', cards: 1 });
	assert.deepEqual(cardOf((doc) => ({ ...framed('https://www.youtube.com/embed/abcdefghijk')(doc), record: recordOf(LECTURE) })), { line: TO_LECTURE, address: 'record', cards: 1 }, 'drawn: still one card');
	assert.deepEqual(cardOf({}), { line: TO_PAGE, address: 'unknown', cards: 1 }, 'nothing is lost silently: the card leads to the player');
	assert.deepEqual(cardOf({ attributes: { 'data-video-url': '' }, record: recordOf(LECTURE) }), { line: TO_LECTURE, address: 'record', cards: 1 }, 'an empty attribute says nothing');
});

test('React\'s record is read with care: what a component holds now, one wrapper more and no further, and anything unexpected gives no address', () => {
	assert.deepEqual(cardOf({ record: recordOf(OTHER, { now: LECTURE }) }).line, TO_LECTURE, 'the older of React\'s two records may be the one at hand');
	assert.deepEqual(cardOf({ record: recordOf(LECTURE, { up: 2 }) }).line, TO_LECTURE);
	assert.deepEqual(cardOf({ record: recordOf(LECTURE, { up: 3 }) }), { line: TO_PAGE, address: 'unknown', cards: 1 }, 'an address further up is something else\'s');
	const throwing = { get memoizedProps() { throw new Error('not for you'); }, stateNode: null, return: null };
	for (const record of [throwing, {}, 'a text', { memoizedProps: { url: ['a', 'list'] }, return: null }, { memoizedProps: null, stateNode: { props: null }, return: undefined }]) {
		assert.deepEqual(cardOf({ record }), { line: TO_PAGE, address: 'unknown', cards: 1 });
	}
});

test('a player\'s address in the forms an author writes: a video\'s page of a known host leads there; a file, a list, another host lead to this page', () => {
	const to = (url) => cardOf({ attributes: { 'data-video-url': url } }).line;
	for (const url of ['https://www.youtube.com/watch?v=abcdefghijk&t=42s', 'https://www.youtube.com/watch?list=PL0123456789&v=abcdefghijk', 'youtube.com/watch?v=abcdefghijk', 'https://m.youtube.com/shorts/abcdefghijk',
		'https://www.youtube.com/live/abcdefghijk?feature=share', 'https://youtu.be/abcdefghijk?si=x', 'https://www.youtube-nocookie.com/embed/abcdefghijk', ' https://youtu.be/abcdefghijk ']) {
		assert.equal(to(url), TO_LECTURE, url);
	}
	for (const url of ['https://vimeo.com/76979871', 'https://vimeo.com/channels/staffpicks/76979871', 'https://player.vimeo.com/video/76979871?h=0123abcd']) {
		assert.equal(to(url), 'VIDEO Vimeowatch vimeo.com/76979871', url);
	}
	for (const url of ['/assets/films/lecture.mp4', 'https://films.test/lecture.m3u8', 'https://www.youtube.com/playlist?list=PL0123456789', 'https://www.youtube.com/embed/videoseries?list=PL0123456789',
		'https://www.youtube.com/embed/live_stream?channel=UC0123456789', 'https://vimeo.com/76979871/0123abcd', 'https://www.twitch.tv/videos/12345678', 'about:blank']) {
		assert.equal(to(url), TO_PAGE, url);
	}
});

test('a host\'s script that answers after ready(): the card keeps the poster fetched for the empty box, and is one card', async () => {
	let player;
	const view = formsView({
		build: (doc) => {
			player = playerOf(doc, { record: recordOf(LECTURE) });
			return [player];
		},
	});
	const asked = [];
	view.win.Image = fakeImage((url) => {
		asked.push(url);
		return url.endsWith('/maxresdefault.jpg') ? [1280, 720] : null;
	});
	await runReady(view.contextFor({}, { idle: true }), listsOf(video));
	assert.deepEqual(asked, ['https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg'], 'the empty box is asked for by its address');
	player.querySelector('.react-player').firstChild.appendChild(h(view.doc, 'iframe', { src: 'https://www.youtube.com/embed/abcdefghijk', title: 'A lecture on proofs' }));
	const before = pageText(view.doc);
	const ctx = view.contextFor({ video: 'poster' });
	runApply(ctx, listsOf(video, frame));
	const cards = view.text.querySelectorAll('.pe-card');
	assert.equal(cards.length, 1);
	assert.equal(cards[0].querySelector('.pe-video-poster img').getAttribute('src'), 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg');
	assert.equal(textOf(cards[0].querySelector('.pe-online-text')), 'VIDEO YouTubeA lecture on proofswatch youtu.be/abcdefghijk', 'the frame\'s own title, now that there is one');
	assert.deepEqual(issuesOf(view.log), []);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a player that plays a film shows the film\'s poster, also one it draws after ready(); one that plays a sound prints the sound\'s card', async () => {
	const film = (doc) => Object.assign(h(doc, 'video', { poster: '/img/still.png' }), { poster: 'https://site.test/img/still.png' });
	const boxes = [];
	const view = formsView({
		build: (doc) => {
			boxes.push(playerOf(doc, { holds: [film(doc)] }), playerOf(doc), playerOf(doc, { holds: [h(doc, 'audio', { src: '/media/tone.wav' })] }));
			return boxes;
		},
	});
	view.win.Image = fakeImage(() => [400, 300]);
	await runReady(view.contextFor({}, { idle: true }), listsOf(video, audio));
	boxes[1].querySelector('.react-player').firstChild.appendChild(film(view.doc));
	const before = pageText(view.doc);
	const ctx = view.contextFor({ video: 'poster' });
	runApply(ctx, listsOf(video, audio));
	const cards = boxes.map((box) => box.nextSibling);
	assert.equal(view.text.querySelectorAll('.pe-card').length, 3);
	assert.deepEqual(cards.slice(0, 2).map((card) => card.querySelector('.pe-video-poster img').getAttribute('src')), ['https://site.test/img/still.png', 'https://site.test/img/still.png']);
	assert.deepEqual(cards.slice(0, 2).map((card) => card.querySelector('.pe-video-poster img').getAttribute('width')), ['400', null], 'the one drawn later has its size from its box');
	assert.equal(textOf(cards[2].querySelector('.pe-online-text')), 'AUDIOtone.wavlisten site.test/docs/sample#second-part');
	assert.equal(boxes[2].getAttribute('data-pe-hide'), '');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a data grid prints its rows as a table: empty columns left out, right alignment kept, the count of rows in words', () => {
	let root;
	const styles = new Map();
	const view = formsView({
		styles,
		build: (doc) => {
			const cell = (text, attributes = {}) => h(doc, 'div', { role: 'gridcell', ...attributes }, text);
			const amount = cell('12.50');
			styles.set(amount, { textAlign: 'right' });
			root = h(doc, 'div', { class: 'MuiDataGrid-root' },
				h(doc, 'div', { role: 'grid', 'aria-rowcount': '11' },
					h(doc, 'div', { role: 'row' }, h(doc, 'div', { role: 'columnheader' }, 'Name'), h(doc, 'div', { role: 'columnheader' }, ''), h(doc, 'div', { role: 'columnheader' }, 'Amount')),
					h(doc, 'div', { role: 'row' }, cell('Ada'), cell(' '), amount)));
			return [root];
		},
	});
	const ctx = view.contextFor();
	runApply(ctx, listsOf(grid));
	const figure = root.nextSibling;
	assert.equal(root.getAttribute('data-pe-hide'), '');
	assert.equal(figure.getAttribute('class'), 'pe-grid');
	assert.deepEqual(figure.querySelectorAll('th').map((th) => th.textContent), ['Name', 'Amount']);
	assert.deepEqual(figure.querySelectorAll('td').map((td) => [td.textContent, td.getAttribute('style')]), [['Ada', null], ['12.50', 'text-align:right']]);
	const more = figure.querySelector('.pe-grid-more');
	assert.equal(more.textContent, 'one row of 10', 'one row shown says so: never "rows 1 to 1"');
	assert.equal(more.localName, 'div', 'no paragraph: the rules for the text\'s own paragraphs would outweigh the note\'s');
	assert.equal(textOf(figure.querySelector('.pe-online-text')), 'GRIDuse site.test/docs/sample#second-part');
});

test('a grid\'s card with a long address is no higher where a line over it says how many rows are printed: its code rises beside that line', () => {
	const row = (doc, role, text) => h(doc, 'div', { role: 'row' }, h(doc, 'div', { role }, text));
	const view = formsView({
		build: (doc) => [h(doc, 'h3', { id: 'a-heading'.padEnd(76, 'a') }, 'Heading'), ...['9', '2'].map((total) => h(doc, 'div', { role: 'grid', 'aria-rowcount': total }, row(doc, 'columnheader', 'A'), row(doc, 'gridcell', '1')))],
	});
	view.contextFor().cache.set('qr:mark', { address: 'data:image/svg+xml;base64,TUFSSw==', making: null });
	runApply(view.contextFor(), listsOf(grid));
	const figures = view.text.querySelectorAll('figure.pe-grid');
	assert.deepEqual(figures.map((figure) => Boolean(figure.querySelector('.pe-grid-more'))), [true, false]);
	assert.deepEqual(figures.map((figure) => figure.querySelector('.pe-online').getAttribute('style')), [null, '--pe-qr:1in'], '106 bytes');
	assert.deepEqual(figures.map((figure) => figure.querySelector('.pe-online-qr svg').getAttribute('width')), ['0.86in', '1in']);
});

test('a grid that shows every row it has prints no line about the others', () => {
	let root;
	const view = formsView({
		build: (doc) => {
			root = h(doc, 'div', { role: 'grid', 'aria-rowcount': '3' },
				h(doc, 'div', { role: 'row' }, h(doc, 'div', { role: 'columnheader' }, 'A')),
				h(doc, 'div', { role: 'row' }, h(doc, 'div', { role: 'gridcell' }, '1')),
				h(doc, 'div', { role: 'row' }, h(doc, 'div', { role: 'gridcell' }, '2')));
			return [root];
		},
	});
	runApply(view.contextFor(), listsOf(grid));
	assert.equal(root.nextSibling.querySelector('.pe-grid-more'), null);
	assert.equal(root.nextSibling.querySelectorAll('tbody tr').length, 2);
});

test('a frame keeps a title of its own; the title a player gives every video is left out in any language', () => {
	const view = formsView();
	const ctx = view.contextFor();
	const titled = (title, src = YOUTUBE) => h(view.doc, 'iframe', { src, title });
	assert.equal(titleOf(ctx, titled('  A lecture on proofs ')), 'A lecture on proofs');
	assert.equal(titleOf(ctx, h(view.doc, 'iframe', { src: YOUTUBE })), '');
	for (const generic of ['YouTube video player', 'Lecteur vidéo YouTube', 'Reproductor de video de YouTube', 'YouTube-Videoplayer', 'youtube']) {
		assert.equal(titleOf(ctx, titled(generic)), '', generic);
	}
	assert.equal(titleOf(ctx, titled('Vimeo video player', 'https://player.vimeo.com/video/76979871')), '');
	assert.equal(titleOf(ctx, titled('Lecture 3', 'https://player.vimeo.com/video/76979871')), 'Lecture 3');
	assert.equal(titleOf(ctx, titled('A YouTube clone, in a frame', 'https://example.com/clone')), 'A YouTube clone, in a frame', 'a page in a frame has no host to name');
});

test('a <video> whose poster does not load prints the card without it, never a broken picture; before ready() it shows its poster unsized', async () => {
	let film;
	const view = formsView({
		build: (doc) => {
			film = h(doc, 'video', { controls: '', poster: '/img/gone.png' });
			return [h(doc, 'p', {}, film)];
		},
	});
	film.poster = 'https://site.test/img/gone.png';
	const early = view.contextFor();
	runApply(early, listsOf(video));
	const unsized = film.parentNode.nextSibling.querySelector('.pe-video-poster img');
	assert.equal(unsized.getAttribute('src'), 'https://site.test/img/gone.png');
	assert.equal(unsized.hasAttribute('width'), false, 'its size is not known yet; its box takes the video\'s shape');
	assert.deepEqual(issuesOf(view.log).map(([code, , data]) => [code, data && data.state]), [['not-ready', 'never']]);
	early.ledger.restore();
	view.win.Image = fakeImage(() => null);
	await runReady(view.contextFor({}, { idle: true }), listsOf(video));
	runApply(view.contextFor(), listsOf(video));
	const card = film.parentNode.nextSibling;
	assert.equal(card.querySelector('.pe-video-poster'), null);
	assert.ok(card.querySelector('.pe-card-icon svg'));
});
