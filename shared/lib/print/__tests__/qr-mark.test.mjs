/**
 * qr-mark.test.mjs: the site's mark for the middle of the edition's codes (../qr/mark.js), on a fake page: where the
 * logo is taken from, that it is read once per page view whoever asks first, what a code drawn now is given, and what
 * the piece says of the page's codes. Then every code of a page through the registry, with the mark and without: the
 * title block's and the cards', on a site that switched its title block or the mark off, before the mark was made, and
 * for a logo that does not load or is no picture. And the logo itself, which the title block and the closing lines
 * print: from the copy that was read for the mark, which is in the browser's memory as a page prints, at no request
 * more and with nothing more waited for; and from where it stands wherever it is not the logo that was read
 * (logoPrinted). Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   Another picture than the logo: the first case. Which codes carry the mark, and at what size, is held by
 *   qr-address.test.mjs; how the picture sits in the modules by qr-draw.test.mjs. Another place that prints the logo
 *   goes into logosOf(). That a browser paused for a print shows such a picture, and not the other, needs a browser.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import frame from '../forms/frame.js';
import colophon from '../furniture/colophon.js';
import title from '../furniture/title.js';
import mark, { logoPrinted, makeMark, markOf } from '../qr/mark.js';
import { FURNITURE, runApply, runReady } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeImage, formsView, issuesOf } from './formsPage.mjs';
import { applyAll, furnitureView } from './furniturePage.mjs';

/**
 * The window's three browser parts the reading uses: a fetch that answers with the address asked for, a reader, and a
 * picture that loads from any address that holds one (`isPicture`).
 */
function withLogo(win, { ok = true, isPicture = () => true } = {}) {
	const fetched = [];
	win.Image = fakeImage((address) => (isPicture(address) ? [300, 100] : null));
	win.fetch = async (src) => {
		fetched.push(src);
		return { ok, status: ok ? 200 : 404, blob: async () => ({ src }) };
	};
	win.FileReader = class {
		readAsDataURL(blob) {
			this.result = `data:image/svg+xml;base64,${Buffer.from(blob.src).toString('base64')}`;
			queueMicrotask(() => this.onload());
		}
	};
	return fetched;
}

/** The mark made of the logo at an address, as withLogo's reader gives it. */
const madeOf = (src) => `data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}`;

/** Puts a navbar with a logo on a page. */
const navbar = (doc, src) => doc.body.appendChild(h(doc, 'a', { class: 'navbar__logo', href: '/' }, h(doc, 'img', { src, alt: '' })));

/** A page with two framed pages in its text, and a site with or without a logo. */
function pageWithCards({ logo = '/img/logo.svg', config = {} } = {}) {
	const view = formsView({
		config,
		build: (doc) => ['https://example.com/one', 'https://example.com/two'].map((src) => h(doc, 'div', {}, h(doc, 'iframe', { src }))),
	});
	if (logo) navbar(view.doc, logo);
	return view;
}

/** Every code on the page: true for one with the mark in it. */
const codesOf = (view) => view.text.querySelectorAll('.pe-online-qr svg, .pe-mast-qr svg').map((svg) => Boolean(svg.querySelector('image')));

/** The addresses the logo is printed from: the title block's, the closing lines'. */
const logosOf = (view) => view.text.querySelectorAll('.pe-brand img, .pe-colophon img').map((logo) => logo.getAttribute('src'));

/** Time for whatever was begun to end. (Every answer here comes at once: what has not ended by then waits for one that never comes.) */
const atRest = () => new Promise((resolve) => { setImmediate(resolve); });

test('the mark is the site\'s own logo: what the site says, else the navbar\'s picture; a site without one has none', async () => {
	const readFrom = async (view) => {
		const fetched = withLogo(view.win);
		const ctx = view.contextFor({}, { idle: true });
		const made = await makeMark(ctx);
		return [fetched, made && { src: made.src, address: made.address, picture: made.picture.src }, markOf(view.contextFor())];
	};
	const readAs = (src) => ({ src, address: madeOf(src), picture: madeOf(src) });
	const told = furnitureView({ site: { logo: { src: '/img/light.svg', alt: '' } } });
	navbar(told.doc, '/img/dark.svg');
	assert.deepEqual(await readFrom(told), [['/img/light.svg'], readAs('/img/light.svg'), madeOf('/img/light.svg')], 'the light one: the mark stands on a white square');
	const shown = furnitureView({});
	navbar(shown.doc, '/img/bar.svg');
	assert.deepEqual(await readFrom(shown), [['/img/bar.svg'], readAs('/img/bar.svg'), madeOf('/img/bar.svg')]);
	assert.deepEqual(await readFrom(furnitureView({})), [[], null, null]);
});

test('the logo is read once per page view, whoever asks first, and the mark is there only once it was read', async () => {
	const view = pageWithCards();
	const fetched = withLogo(view.win);
	const making = makeMark(view.contextFor({}, { idle: true }));
	assert.equal(markOf(view.contextFor()), null, 'a print in the first instant has plain codes');
	assert.equal(makeMark(view.contextFor({}, { idle: true })), making);
	await making;
	await makeMark(view.contextFor());
	assert.deepEqual(fetched, ['/img/logo.svg']);
	assert.equal(markOf(view.contextFor()), madeOf('/img/logo.svg'));
	assert.equal(markOf(view.contextFor({ qrLogo: 'off' })), null, 'a site that prints plain codes');
});

test('the title block and the closing lines print the logo from the copy that was read, which is in the browser\'s memory as a page prints; the file the navbar had loaded no longer is, and nothing more is asked of the host for it', async () => {
	// ("no file comes in that pause, and the reading's own fetch puts the picture the navbar had loaded out of the browser's
	//  memory, so both logos were missing from the first such paper of a tab")
	const view = pageWithCards();
	const inMemory = new Set(['/img/logo.svg']);
	const loaded = [];
	const fetched = withLogo(view.win, {
		isPicture: (address) => {
			loaded.push(address);
			inMemory.add(address);
			return true;
		},
	});
	const { fetch } = view.win;
	view.win.fetch = async (src) => {
		inMemory.delete(src);
		const response = await fetch(src);
		return {
			...response,
			blob: async () => {
				inMemory.delete(src);
				return response.blob();
			},
		};
	};
	const lists = { forms: [], fit: [], furniture: [title, colophon, mark] };
	await runReady(view.contextFor({}, { idle: true }), lists);
	runApply(view.contextFor(), lists);
	assert.deepEqual(logosOf(view), [madeOf('/img/logo.svg'), madeOf('/img/logo.svg')], 'the title block\'s, the closing lines\'');
	assert.deepEqual(logosOf(view).map((address) => inMemory.has(address)), [true, true]);
	assert.deepEqual([fetched, loaded], [['/img/logo.svg'], [madeOf('/img/logo.svg')]], 'one request, and one picture');
	assert.equal(inMemory.has('/img/logo.svg'), false, 'printed from its own address the logo would be missing');
	const { src, address, picture } = await makeMark(view.contextFor());
	assert.deepEqual([src, address], ['/img/logo.svg', madeOf('/img/logo.svg')]);
	assert.deepEqual([picture instanceof view.win.Image, picture.src, picture.naturalWidth], [true, address, 300], 'the loaded picture itself is kept with the reading: while it is, its file is there');
	assert.deepEqual(issuesOf(view.log), []);
});

test('a host that answers for the logo no more once it was read holds nothing back: the mark is there, every code carries it, both logos are printed, and nothing is logged', async () => {
	// ("The logo loaded once more from where it is, and kept, brought it to paper as well: at one more request on every page
	//  view, and with the mark held back until that was answered.")
	const view = pageWithCards();
	withLogo(view.win);
	view.win.Image = class extends view.win.Image {
		/** (only the copy, which needs no host, ever says that it has loaded) */
		set src(address) {
			if (address.startsWith('data:')) super.src = address;
		}

		get src() {
			return super.src;
		}
	};
	const lists = { forms: [frame], fit: [], furniture: [title, colophon, mark] };
	runReady(view.contextFor({}, { idle: true }), lists);
	await atRest();
	assert.equal(markOf(view.contextFor()), madeOf('/img/logo.svg'), 'nothing more is waited for');
	runApply(view.contextFor(), lists);
	assert.deepEqual(codesOf(view), [true, true, true]);
	assert.deepEqual(logosOf(view), [madeOf('/img/logo.svg'), madeOf('/img/logo.svg')]);
	assert.deepEqual(issuesOf(view.log), []);
});

test('logoPrinted() gives the copy for the very logo that was read, however its address is written, and any other logo as it is asked for', async () => {
	const view = pageWithCards();
	withLogo(view.win);
	const printed = (src, options) => logoPrinted(view.contextFor(options), src);
	assert.equal(printed('/img/logo.svg'), '/img/logo.svg', 'nobody has asked for the mark yet');
	const making = makeMark(view.contextFor({}, { idle: true }));
	assert.equal(printed('/img/logo.svg'), '/img/logo.svg', 'the reading has not ended');
	await making;
	for (const same of ['/img/logo.svg', 'https://site.test/img/logo.svg', '../img/logo.svg']) assert.equal(printed(same), madeOf('/img/logo.svg'), same);
	assert.equal(printed('/img/logo.svg', { qrLogo: 'off', qr: 'off' }), madeOf('/img/logo.svg'), 'whatever the reader has of the codes: the logo is no part of them');
	for (const other of ['/img/logo-dark.svg', '/img/logo.svg?v=2', 'https://cdn.test/img/logo.svg', 'http://[']) assert.equal(printed(other), other, 'not the one that was read');
	for (const none of [null, undefined, '']) assert.equal(printed(none), none, 'a page that shows no logo');
	assert.equal(logoPrinted({ doc: view.doc }, '/img/logo.svg'), '/img/logo.svg', 'a page read with nothing kept for it');
	// (a document that tells no address of its own: the two are compared as they are written)
	const plain = furnitureView({ site: { logo: { src: '/img/logo.svg', alt: '' } } });
	withLogo(plain.win);
	await makeMark(plain.contextFor({}, { idle: true }));
	assert.equal(plain.doc.baseURI, undefined);
	assert.deepEqual(['/img/logo.svg', '/img/logo-dark.svg'].map((src) => logoPrinted(plain.contextFor(), src)), [madeOf('/img/logo.svg'), '/img/logo-dark.svg']);
});

test('logoPrinted() gives the logo as it is asked for where no copy was made: the reading failed, the site switched the mark off, or it has no logo to read', async () => {
	const cases = {
		'a host that answers with an error': [{}, { ok: false }],
		'an address that gives no picture': [{}, { isPicture: () => false }],
		'the mark switched off': [{ config: { forms: { mark: false } } }, {}],
		'no logo to read': [{ logo: null }, {}],
	};
	for (const [why, [page, host]] of Object.entries(cases)) {
		const view = pageWithCards(page);
		withLogo(view.win, host);
		assert.equal(await makeMark(view.contextFor({}, { idle: true })).catch(() => null), null, why);
		assert.equal(logoPrinted(view.contextFor(), '/img/logo.svg'), '/img/logo.svg', why);
	}
});

test('the title block and the closing lines print the logo that the page shows: the copy only where that is the logo that was read, else the logo from where it stands', async () => {
	const LIGHT = '/img/light.svg';
	const DARK = '/img/dark.svg';
	const printed = async ({ bar, reads = true, host = {} }) => {
		const view = furnitureView({ site: { logo: { src: LIGHT, alt: '' } } });
		if (bar) navbar(view.doc, bar);
		withLogo(view.win, host);
		if (reads) await makeMark(view.contextFor({}, { idle: true })).catch(() => null);
		applyAll(view.contextFor(), [title, colophon]);
		return logosOf(view);
	};
	assert.deepEqual(await printed({ bar: LIGHT }), [madeOf(LIGHT), madeOf(LIGHT)]);
	assert.deepEqual(await printed({ bar: null }), [madeOf(LIGHT), madeOf(LIGHT)], 'a page without a navbar has the site\'s own');
	assert.deepEqual(await printed({ bar: DARK }), [DARK, DARK], 'the dark colour mode\'s own, never the light one in its place');
	assert.deepEqual(await printed({ bar: LIGHT, reads: false }), [LIGHT, LIGHT], 'printed before it was read');
	assert.deepEqual(await printed({ bar: LIGHT, host: { ok: false } }), [LIGHT, LIGHT], 'the reading failed');
});

test('every code of a page carries the mark, the title block\'s and the cards\'; restore gives the page back', async () => {
	const view = pageWithCards();
	const before = pageText(view.doc);
	const fetched = withLogo(view.win);
	const lists = { forms: [frame], fit: [], furniture: [title, mark] };
	const first = view.contextFor();
	runApply(first, lists);
	assert.deepEqual(codesOf(view), [false, false, false], 'before ready() all are plain');
	assert.deepEqual(first.facts.steps.mark, { applied: true, made: false, codes: 3, marked: 0 });
	first.ledger.restore();
	await runReady(view.contextFor({}, { idle: true }), lists);
	assert.deepEqual(fetched, ['/img/logo.svg'], 'one reading for the title block and the mark');
	const ctx = view.contextFor();
	runApply(ctx, lists);
	assert.deepEqual(codesOf(view), [true, true, true]);
	assert.deepEqual(ctx.facts.steps.mark, { applied: true, made: true, codes: 3, marked: 3 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	const plain = view.contextFor({ qrLogo: 'off' });
	runApply(plain, lists);
	assert.deepEqual([codesOf(view), plain.facts.steps.mark], [[false, false, false], { applied: true, made: false, codes: 3, marked: 0 }]);
	plain.ledger.restore();
	const none = view.contextFor({ qr: 'off' });
	runApply(none, lists);
	assert.deepEqual([codesOf(view), none.facts.steps.mark], [[], { applied: true, made: true }], 'a reader who switched the codes off gets none');
});

test('the cards keep the mark on a site that switched its title block off; no code has it where the site switched the mark off, and the title block still knows how large the logo is', async () => {
	const printed = async (forms) => {
		const view = pageWithCards({ config: { forms } });
		const fetched = withLogo(view.win);
		const lists = { forms: [frame], fit: [], furniture: FURNITURE.filter((piece) => ['title', 'mark'].includes(piece.id)) };
		await runReady(view.contextFor({}, { idle: true }), lists);
		runApply(view.contextFor(), lists);
		const logo = view.text.querySelector('.pe-brand img');
		return [codesOf(view), fetched.length, logo && [logo.getAttribute('src'), logo.getAttribute('width'), logo.getAttribute('height')]];
	};
	assert.deepEqual(await printed({ title: false }), [[true, true], 1, null]);
	assert.deepEqual(await printed({ title: false, mark: false }), [[false, false], 0, null], 'and the logo is not even read');
	assert.deepEqual(await printed({ mark: false }), [[false, false, false], 0, ['/img/logo.svg', '300', '100']], 'the title block does not bring the mark back');
});

test('a logo that does not load, or an address that answers with something else than a picture: plain codes, and it is said once', async () => {
	for (const [how, why] of [[{ ok: false }, /the logo answered 404/], [{ isPicture: () => false }, /no picture/]]) {
		const view = pageWithCards();
		withLogo(view.win, how);
		const lists = { forms: [frame], fit: [], furniture: [title, mark] };
		await runReady(view.contextFor({}, { idle: true }), lists);
		const said = issuesOf(view.log);
		assert.deepEqual(said.map(([code, severity]) => [code, severity]), [['failed:mark', 'error']], JSON.stringify(said));
		assert.match(JSON.stringify(said[0][2]), why);
		assert.equal(markOf(view.contextFor()), null);
		runApply(view.contextFor(), lists);
		assert.deepEqual(codesOf(view), [false, false, false]);
	}
});
