/**
 * forms-document.test.mjs: the paper form of an embedded PDF (../forms/document.js) on a fake
 * page, with a fake pdf.js. The card alone (`docs: 'card'`): what it says of the file, each thing where the
 * page knows it, where it leads, and that nothing is loaded or drawn for it. A choice made after ready():
 * the pages are drawn then, each once, and a wait that runs out prints the ones that are there. The card in
 * place of the pages when the site gives no pdf.js (no bridge, a load that answers nothing), with the reason in
 * the facts and no issue; the card, the reason and an issue where pdf.js, its worker or the file does not load, and
 * the pages once the choice is made again with the line back; the card, and `not-ready`, for a print before the
 * pages are drawn; the drawn pages, their captions, the card's facts and the line for the pages left out,
 * in the singular for one page; how large a page is drawn, by the size of its own words, and the
 * stylesheet that takes it; and settled(): the look, for as long as it takes and nine seconds at the most, at a viewer
 * that is on screen and has not opened its file yet, so that the card of a print icon pressed at once has its line of
 * facts, by itself and under the real life cycle. Run with `npm run test:shared`.
 *
 * HOW IT IS MADE UP
 *   A viewer's box is below the screen unless a test puts it somewhere (`top`): there it opens nothing, and nothing is
 *   waited for. opens() is what a viewer does once it is on screen: React's record names the document from then on, and
 *   the browser lists the fetch of its file.
 *
 * HOW TO CHANGE IT
 *   What the page says of a file is viewer-file.test.mjs's. A new way pdf.js can be missing is one more
 *   row in the case without it; one more thing that must load for a page, a row in the case where one does not. What a drawn page looks like is for a real page (dom-compare on
 *   /docs/noteworthy-books/how-to-solve-it).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EARLY_LIMIT_MS, READY_LIMIT_MS, runApply, runAsked, runEarly, runReady } from '../registry.js';
import documentForm from '../forms/document.js';
import { h } from './fakeDom.mjs';
import { WORDS, formsView, issuesOf, itemsOf, listsOf, textOf, viewerBox } from './formsPage.mjs';
import { pageWith, quiet, timed, watched } from './lateFaces.mjs';

/** The address the viewer fetched, with the build's hash in the name. */
const FILE = 'https://site.test/assets/files/the-list-f92fab19ac68621ad52b21e7c0b9d994.pdf';

/** The address of pdf.js's worker. */
const WORKER = '/vendor/pdf.worker.js';

/**
 * A pdf.js stand-in: a document of `pages` US Letter pages, each with one run of words; or each `paper` (width
 * and height in points) with the runs of `type`: [how many letters, their size in points].
 */
function fakePdfjs(pages, opened = [], paper = [612, 792], type = null) {
	const run = (str, size) => ({ str, transform: [size, 0, 0, size, 72, 72], width: size * str.length * 0.5, height: size });
	const page = {
		getViewport: ({ scale }) => ({ width: paper[0] * scale, height: paper[1] * scale, transform: [1, 0, 0, -1, 0, paper[1]] }),
		render: () => ({ promise: Promise.resolve() }),
		getTextContent: async () => ({ items: type ? type.map(([letters, size]) => run('x'.repeat(letters), size)) : [run('Words', 12), { ...run('  ', 12), width: 0 }] }),
	};
	return {
		GlobalWorkerOptions: { workerSrc: WORKER },
		Util: { transform: (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]] },
		getDocument: ({ url }) => {
			opened.push(url);
			return { promise: Promise.resolve({ numPages: pages, getPage: async () => page, destroy: async () => {} }) };
		},
	};
}

/** What the viewer has opened: 3 US Letter pages. */
const OPENED = Object.freeze({ pages: 3, paper: [612, 792] });

/** The window's height, and the height of a viewer in it. */
const SCREEN = 900;
const TALL = 600;

/** Puts a viewer's box on the page, its top edge `top` px under that of the window. */
function standsAt(box, top, { width = 640, height = TALL } = {}) {
	const viewer = box.querySelector('.rpv-core__viewer');
	viewer.getBoundingClientRect = () => ({ left: 0, top, right: width, bottom: top + height, width, height });
	return viewer;
}

/** A page with one viewer (viewerBox()'s `file` and `opened`; `top`: standsAt()), whose box is returned, and the files the page fetched. */
function viewerPage({ bridge, entries = [{ name: FILE, decodedBodySize: 208714 }], file = null, opened = OPENED, top = 5 * SCREEN }) {
	let box;
	const view = formsView({
		bridge,
		build: (doc) => {
			box = viewerBox(doc, { file, opened });
			return [box];
		},
	});
	view.win.performance.getEntriesByType = (type) => (type === 'resource' ? entries : []);
	view.win.fetch = async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) });
	view.win.innerHeight = SCREEN;
	return { view, box, viewer: standsAt(box, top) };
}

/** The viewer opens its file: from now on React's record names the document, and the browser its fetch. */
function opens(viewer, entries, opened = OPENED) {
	const shown = viewerBox(viewer.ownerDocument, { file: FILE, opened }).querySelector('.rpv-core__viewer');
	viewer.__reactFiber$test = shown.__reactFiber$test;
	entries.push({ name: FILE, decodedBodySize: 208714 });
}

/** Prepares for a reader whose choice is `options`, then enters with them: the ctx of the enter. */
async function readyThenApply(view, options = {}) {
	await runReady(view.contextFor(options, { idle: true }), listsOf(documentForm));
	const ctx = view.contextFor(options);
	runApply(ctx, listsOf(documentForm));
	return ctx;
}

/** A bridge that must not be asked for pdf.js: it writes down that it was. */
function noBridge() {
	const asked = [];
	return { asked, load: (name) => { asked.push(name); return Promise.reject(new Error('nobody asked for a page')); } };
}

test('the card alone: what the page knows of the file, a line and a code to the place where it is shown, and nothing loaded or drawn for it', async () => {
	const bridge = noBridge();
	const { view, box } = viewerPage({ bridge, file: FILE });
	assert.deepEqual(await runReady(view.contextFor({ docs: 'card' }, { idle: true }), listsOf(documentForm)), { started: 1, ready: 1, failed: 0, late: 0 }, 'all that is begun is the look whether its file is open, which is over at once');
	const ctx = view.contextFor({ docs: 'card' });
	runApply(ctx, listsOf(documentForm));
	const figure = box.nextSibling;
	assert.equal(box.getAttribute('data-pe-hide'), '');
	assert.equal(figure.getAttribute('data-pe-docs'), 'card');
	assert.equal(textOf(figure), 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part');
	assert.equal(figure.querySelectorAll('.pe-online-qr svg').length, 1);
	assert.equal(figure.querySelectorAll('.pe-doc-page, .pe-doc-more, canvas').length, 0);
	assert.deepEqual(bridge.asked, [], 'pdf.js was not asked for, at idle neither');
	assert.equal(view.win.timers.length, 0, 'and nothing is waited for');
	assert.equal(runAsked(view.contextFor({ docs: 'card' }, { idle: true }), listsOf(documentForm)), null);
	assert.deepEqual(itemsOf(view.log, 'document').map(({ el, ...said }) => said), [{ what: 'card', name: 'the-list.pdf', total: 3 }]);
	assert.deepEqual(ctx.facts.forms.document, { found: 1, applied: 1, failed: 0, notReady: 0 });
	assert.deepEqual(issuesOf(view.log), []);
	ctx.ledger.restore();
	assert.equal(box.hasAttribute('data-pe-hide'), false);
});

test('the card says only what is known: the name of a file nobody opened, and no more than that there is one where not even that is', () => {
	const cases = [
		[{ file: FILE, opened: null, entries: [] }, 'DOCthe-list.pdfread site.test/docs/sample#second-part', { what: 'card', name: 'the-list.pdf', total: 0 }],
		[{ file: 'blob:https://site.test/9b1c', entries: [] }, 'DOC3 pages · LETTERread site.test/docs/sample#second-part', { what: 'card', name: '', total: 3 }],
		[{ file: FILE, opened: { pages: 1, paper: [609.4, 374.2] }, entries: [] }, 'DOCthe-list.pdf1 page · 8.5x5.2inread site.test/docs/sample#second-part', { what: 'card', name: 'the-list.pdf', total: 1 }],
		[{ opened: null, entries: [] }, 'DOCplain site.test/docs/sample#second-part', { what: 'card', why: 'the page does not say which file it shows' }],
	];
	for (const [page, text, said] of cases) {
		const { view, box } = viewerPage({ bridge: noBridge(), ...page });
		runApply(view.contextFor({ docs: 'card' }), listsOf(documentForm));
		assert.equal(textOf(box.nextSibling), text);
		assert.equal(box.nextSibling.querySelectorAll('.pe-doc-name, .pe-doc-facts').some((part) => part.textContent === ''), false, 'and no line of nothing');
		assert.deepEqual(itemsOf(view.log, 'document').map(({ el, ...rest }) => rest), [said]);
		assert.deepEqual(issuesOf(view.log), []);
	}
});

/** The pages under a card, by their captions. */
const captionsOf = (box) => box.nextSibling.querySelectorAll('.pe-doc-page').map((page) => textOf(page.querySelector('.pe-doc-caption')));

test('pages asked for after ready(): the choice draws them, a promise says when they are there, and each page is drawn once', async () => {
	const drawn = [];
	const opened = [];
	const library = fakePdfjs(3, opened);
	const { getDocument } = library;
	library.getDocument = (source) => ({ promise: getDocument(source).promise.then((pdf) => ({ ...pdf, getPage: (number) => { drawn.push(number); return pdf.getPage(number); } })) });
	const { view, box } = viewerPage({ bridge: { load: async () => library }, file: FILE });
	const lists = listsOf(documentForm);
	await runReady(view.contextFor({ docs: 'card' }, { idle: true }), lists);
	assert.deepEqual(opened, []);
	const first = runAsked(view.contextFor({ docs: 'first' }, { idle: true }), lists);
	assert.equal(typeof first.then, 'function', 'the first page is on its way');
	// (the edition stands with the card alone until then, as for any print before ready())
	const early = view.contextFor({ docs: 'first' });
	runApply(early, lists);
	assert.deepEqual([box.nextSibling.getAttribute('data-pe-docs'), captionsOf(box).length], ['card', 0]);
	assert.deepEqual(itemsOf(view.log, 'document').map(({ what, why }) => [what, why]), [['card', 'not ready']]);
	early.ledger.restore();
	// (all of them, a moment later: it goes on where the first drawing is)
	const all = runAsked(view.contextFor({ docs: 'pages' }, { idle: true }), lists);
	await Promise.all([first, all]);
	assert.deepEqual(drawn, [1, 2, 3], 'no page twice');
	for (const [docs, captions] of [['pages', ['the-list.pdf p1/3', 'the-list.pdf p2/3', 'the-list.pdf p3/3']], ['first', ['the-list.pdf p1/3']], ['card', []]]) {
		assert.equal(runAsked(view.contextFor({ docs }, { idle: true }), lists), null, `${docs}: there already`);
		const ctx = view.contextFor({ docs });
		runApply(ctx, lists);
		assert.deepEqual(captionsOf(box), captions, docs);
		ctx.ledger.restore();
	}
	assert.deepEqual(drawn, [1, 2, 3]);
	assert.equal(opened.length, 2);
});

test('a drawing that the wait\'s limit cuts short: the pages that are there print, and the line names the rest', async () => {
	const library = fakePdfjs(5);
	const { getDocument } = library;
	library.getDocument = (source) => ({ promise: getDocument(source).promise.then((pdf) => ({ ...pdf, getPage: (number) => (number > 2 ? new Promise(() => {}) : pdf.getPage(number)) })) });
	const { view, box } = viewerPage({ bridge: { load: async () => library }, file: FILE, opened: null });
	const lists = listsOf(documentForm);
	const wait = runAsked(view.contextFor({ docs: 'pages' }, { idle: true }), lists);
	for (let round = 0; round < 50; round++) await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(view.win.timers.map((timer) => timer.ms), [READY_LIMIT_MS]);
	view.win.runTimers();
	await wait;
	runApply(view.contextFor({ docs: 'pages' }), lists);
	assert.deepEqual(captionsOf(box), ['the-list.pdf p1/5', 'the-list.pdf p2/5']);
	assert.equal(box.nextSibling.querySelector('.pe-doc-more').textContent, 'more: 3-5');
	assert.equal(textOf(box.nextSibling.querySelector('.pe-doc-facts')), '5 pages · LETTER · 204KB', 'opened to be drawn, so its pages are known');
	assert.equal(runAsked(view.contextFor({ docs: 'pages' }, { idle: true }), lists), null, 'nobody waits for it a second time');
});

test('pages drawn of a file the viewer no longer shows are not printed for the one it shows', async () => {
	const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(3) }, file: FILE });
	await runReady(view.contextFor({ docs: 'pages' }, { idle: true }), listsOf(documentForm));
	const record = box.querySelector('.rpv-core__viewer').__reactFiber$test;
	record.return.return.return.memoizedProps = { fileUrl: '/assets/files/the-next.pdf' };
	runApply(view.contextFor({ docs: 'pages' }), listsOf(documentForm));
	assert.equal(textOf(box.nextSibling), 'DOCthe-next.pdfread site.test/docs/sample#second-part');
});

test('without pdf.js the card prints alone, the facts say why, and nothing is logged as an issue', async () => {
	const cases = [
		[{}, 'this site gives the edition no pdf.js'],
		[{ load: async () => null }, 'this site has no pdf.js'],
	];
	for (const [bridge, why] of cases) {
		const { view, box } = viewerPage({ bridge });
		const ctx = await readyThenApply(view, { docs: 'pages' });
		const figure = box.nextSibling;
		assert.equal(box.getAttribute('data-pe-hide'), '', why);
		assert.equal(figure.getAttribute('class'), 'pe-doc');
		assert.equal(figure.getAttribute('data-pe-docs'), 'card');
		assert.equal(textOf(figure), 'DOCthe-list.pdf204KBread site.test/docs/sample#second-part', `${why}: the card still names the document`);
		assert.equal(figure.querySelectorAll('.pe-doc-page').length, 0);
		assert.deepEqual(issuesOf(view.log), [], why);
		assert.deepEqual(itemsOf(view.log, 'document').map(({ what, why: reason }) => [what, reason]), [['card', why]]);
		assert.deepEqual(ctx.facts.forms.document, { found: 1, applied: 1, failed: 0, notReady: 0 });
	}
});

test('pdf.js, its worker or the file does not load: the card prints, the facts and an issue say why, and the choice made again draws the page once the line is back', async () => {
	const broken = (why) => Promise.reject(new Error(why));
	// (what fails, and how the page says it; each breaks one part of a line that is up for the rest)
	const cases = [
		['pdf.js', (line) => ({ load: () => (line.up ? Promise.resolve(line.library) : broken('no line')) }), 'pdf.js did not load: no line'],
		['worker', (line, view) => { view.win.fetch = async (address) => (line.up ? { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) } : { ok: false, status: 404, address }); }, 'pdf.js did not load: its worker answered 404'],
		['file', (line) => { const { getDocument } = line.library; line.library.getDocument = (source) => (line.up ? getDocument(source) : { promise: broken('no such file') }); }, 'no such file'],
	];
	const lists = listsOf(documentForm);
	for (const [name, fail, why] of cases) {
		const line = { up: false, library: fakePdfjs(3) };
		const bridge = { load: async () => line.library };
		const { view, box } = viewerPage({ bridge, file: FILE });
		Object.assign(bridge, fail(line, view));
		const idle = (docs) => view.contextFor({ docs }, { idle: true });
		await runAsked(idle('first'), lists, idle('card'));
		const ctx = view.contextFor({ docs: 'first' });
		runApply(ctx, lists);
		assert.equal(box.nextSibling.getAttribute('data-pe-docs'), 'card', name);
		assert.deepEqual(itemsOf(view.log, 'document').map((item) => [item.what, item.why]), [['card', why]]);
		assert.deepEqual(issuesOf(view.log).map(([code, , data]) => [code, data.message || data.state]), [['failed:document', why], ['not-ready', 'failed']]);
		ctx.ledger.restore();
		line.up = true;
		await runAsked(idle('first'), lists, idle('card'));
		runApply(view.contextFor({ docs: 'first' }), lists);
		assert.deepEqual(captionsOf(box), ['the-list.pdf p1/3'], name);
		assert.equal(itemsOf(view.log, 'document').at(-1).what, 'first');
	}
});

test('the worker\'s file is looked for once, however many pages are asked for', async () => {
	const { view, box } = viewerPage({ bridge: { load: async () => library }, file: FILE });
	const library = fakePdfjs(3);
	const fetched = [];
	const { fetch } = view.win;
	view.win.fetch = (address) => { fetched.push(address); return fetch(address); };
	const lists = listsOf(documentForm);
	for (const docs of ['first', 'pages']) await runAsked(view.contextFor({ docs }, { idle: true }), lists);
	runApply(view.contextFor({ docs: 'pages' }), lists);
	assert.equal(captionsOf(box).length, 3);
	assert.deepEqual(fetched, [WORKER]);
});

test('a print before ready() is done gets the card alone, and the registry logs not-ready', () => {
	const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(3) } });
	runApply(view.contextFor({ docs: 'pages' }), listsOf(documentForm));
	assert.equal(box.nextSibling.getAttribute('data-pe-docs'), 'card');
	assert.deepEqual(issuesOf(view.log).map(([code, severity, data]) => [code, severity, data.state]), [['not-ready', 'info', 'never']]);
});

test('the drawn pages print under the card, each with its caption; the card names the file without its hash', async () => {
	const opened = [];
	const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(3, opened) } });
	const ctx = await readyThenApply(view, { docs: 'pages' });
	const figure = box.nextSibling;
	assert.deepEqual(opened, [FILE]);
	assert.equal(figure.getAttribute('data-pe-docs'), 'pages');
	assert.equal(textOf(figure.querySelector('.pe-doc-card')), 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part');
	const pages = figure.querySelectorAll('.pe-doc-page');
	assert.equal(pages.length, 3);
	assert.deepEqual(pages.map((page) => textOf(page.querySelector('.pe-doc-caption'))), ['the-list.pdf p1/3', 'the-list.pdf p2/3', 'the-list.pdf p3/3']);
	assert.match(pages[0].querySelector('.pe-doc-sheet').getAttribute('style'), /^width:min\(100%,612pt,calc\(max\(var\(--pe-doc-h\),[\d.]+pt\) \* 0\.7727\)\)$/);
	assert.equal(pages[0].querySelector('img').getAttribute('src'), 'data:image/png;base64,1500x1941');
	assert.deepEqual(['width', 'height'].map((name) => pages[0].querySelector('img').getAttribute(name)), ['1500', '1941'], 'each page carries its size before it is decoded');
	const words = pages[0].querySelectorAll('.pe-doc-words .pe-doc-run');
	assert.deepEqual(words.map((run) => run.textContent), ['Words'], 'a run of blanks is left out');
	assert.equal(figure.querySelector('.pe-doc-more'), null, 'every page is drawn');
	assert.deepEqual(itemsOf(view.log, 'document').map(({ what, total, shown }) => [what, total, shown]), [['pages', 3, 3]]);
	assert.deepEqual(issuesOf(view.log), []);
	assert.ok(ctx);
});

test('the first page alone with "first", none with "card"', async () => {
	const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(3) } });
	await runReady(view.contextFor({ docs: 'first' }, { idle: true }), listsOf(documentForm));
	for (const [docs, count] of [['first', 1], ['card', 0]]) {
		const ctx = view.contextFor({ docs });
		runApply(ctx, listsOf(documentForm));
		assert.equal(box.nextSibling.querySelectorAll('.pe-doc-page').length, count, docs);
		assert.equal(box.nextSibling.getAttribute('data-pe-docs'), docs);
		// the pages left out are named on paper under the one drawn; the card alone names none (it says where to read)
		const more = box.nextSibling.querySelector('.pe-doc-more');
		assert.equal(more && more.textContent, docs === 'first' ? 'more: 2-3' : null, docs);
		ctx.ledger.restore();
	}
});

test('the pages past the twelfth are named under the last: one page in the singular, never "pages 13 to 13"', async () => {
	for (const [total, line] of [[13, 'more: 13'], [15, 'more: 13-15']]) {
		const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(total) } });
		await readyThenApply(view, { docs: 'pages' });
		const figure = box.nextSibling;
		assert.equal(figure.querySelectorAll('.pe-doc-page').length, 12);
		assert.equal(figure.querySelector('.pe-doc-more').textContent, line);
	}
});

test('a viewer whose file nobody can tell: ready() gives up before the registry would give it up, the card prints and the failure is logged', async () => {
	const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(3) }, entries: [] });
	const pass = timed(view.win);
	const waiting = runReady(view.contextFor({ docs: 'pages' }, { idle: true }), listsOf(documentForm));
	const over = watched(waiting);
	await pass(8900);
	assert.equal(await over(), false, 'looked for, a capped number of times');
	await pass(READY_LIMIT_MS - 8900);
	assert.deepEqual(await waiting, { started: 2, ready: 1, failed: 1, late: 0 }, 'the look at the viewer, over at once, and the pages');
	assert.deepEqual(pass.ticking(), [], 'the wait ended by itself');
	runApply(view.contextFor({ docs: 'pages' }), listsOf(documentForm));
	assert.equal(box.nextSibling.getAttribute('data-pe-docs'), 'card');
	assert.deepEqual(issuesOf(view.log).map(([code, severity, data]) => [code, severity, data.state || null]), [['failed:document', 'error', null], ['not-ready', 'info', 'failed']]);
});

test('the card prints the file\'s whole size: never a range\'s, and none when only ranges were fetched and pdf.js names no length', async () => {
	const whole = { name: FILE, decodedBodySize: 208714, responseStatus: 200 };
	const pieces = [0, 1, 2].map(() => ({ name: FILE, decodedBodySize: 65536, responseStatus: 206 }));
	const last = { name: FILE, decodedBodySize: 12106, responseStatus: 206 };
	const facts = (figure) => textOf(figure.querySelector('.pe-doc-card'));
	const cases = [
		[[whole, ...pieces, last], {}, 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part', 'the newest fetch is the last range'],
		[[...pieces, last, whole], {}, 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part', 'the whole fetch last'],
		[[...pieces, last], {}, 'DOCthe-list.pdf3 pages · LETTERread site.test/docs/sample#second-part', 'only ranges: no size'],
		[[...pieces, last], { total: 208714 }, 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part', 'only ranges, and pdf.js read the length'],
		[[{ name: FILE, decodedBodySize: 40000, responseStatus: 200 }], { total: 208714 }, 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part', 'a whole fetch cut short'],
	];
	for (const [entries, progress, text, why] of cases) {
		const library = fakePdfjs(3);
		const getDocument = library.getDocument;
		library.getDocument = (source) => {
			const task = getDocument(source);
			const promise = task.promise;
			task.promise = promise.then((pdf) => {
				if (progress.total && task.onProgress) task.onProgress({ loaded: 65536, total: progress.total });
				return pdf;
			});
			return task;
		};
		const { view, box } = viewerPage({ bridge: { load: async () => library }, entries });
		await readyThenApply(view, { docs: 'pages' });
		assert.equal(facts(box.nextSibling), text, why);
	}
});

/** What the form says of the first page's size, with `docs` at "pages" or "first", on Letter: { least, tall, share, tallLast, shareLast }, points and shares. */
async function drawnAt(docs, paper, type, options = {}) {
	const { view, box } = viewerPage({ bridge: { load: async () => fakePdfjs(1, [], paper, type) } });
	await readyThenApply(view, { docs, paper: 'letter', ...options });
	const page = box.nextSibling.querySelector('.pe-doc-page');
	const said = (name) => Number.parseFloat(page.style.getPropertyValue(name));
	assert.equal(page.getAttribute('data-pe-frame'), '--pe-doc-h');
	return {
		least: Number(/max\(var\(--pe-doc-h\),([\d.]+)pt\)/.exec(page.querySelector('.pe-doc-sheet').getAttribute('style'))[1]),
		tall: said('--pe-doc-tall'),
		share: said('--pe-doc-share'),
		tallLast: said('--pe-doc-tall-last'),
		shareLast: said('--pe-doc-share-last'),
	};
}

const LETTER = [612, 792];

test('a document\'s pages are never drawn so small that their words fall under 6.5 pt, whatever asks for it; a first page alone has that size where it has the room, and 0.72 of it at the least', async () => {
	// (a page of 10 pt text: /docs/teaching-portfolio/educational-philosophy; its few larger letters are its title's.
	// 6.5 pt words are 792 * 6.5 / 10 = 514.8 pt of height; 0.72 of that are 370.7)
	const text = [[21, 14.3], [3993, 10]];
	assert.deepEqual(await drawnAt('pages', LETTER, text), { least: 514.8, tall: 586.8, share: 0.878, tallLast: 522, shareLast: 0.987 });
	assert.deepEqual(await drawnAt('first', LETTER, text), { least: 370.7, tall: 514.8, share: 0.72, tallLast: 522, shareLast: 0.711 }, 'the 3.7 in of a first page are too few for it: it is drawn readable, and a hole or a last sheet may take 0.72 of that');
	for (const [docs, bar] of [['pages', 6.5], ['first', 6.5 * 0.72]]) {
		const { least, tall, share, tallLast, shareLast } = await drawnAt(docs, LETTER, text);
		for (const onPaper of [least, tall * share, tallLast * shareLast]) assert.ok((onPaper / 792) * 10 >= bar - 1e-3, `${docs}: ${onPaper} pt tall`);
		for (const whole of [tall, tallLast]) assert.ok((whole / 792) * 10 >= 6.5 - 1e-3, `${docs}: ${whole} pt tall where it has the room`);
	}
	// (a page wider than tall, 9.8 pt: /docs/noteworthy-books/how-to-solve-it; the column's width holds it, not a height.
	// Readable at 374 * 6.5 / 9.8 = 248.1 pt, 0.72 of that 178.6; the column makes 497.25 * 374 / 609 = 305.4 of it at most)
	assert.deepEqual(await drawnAt('pages', [609, 374], [[9, 8.9], [814, 9.8], [165, 10.1], [21, 12]]), { least: 248.1, tall: 305.4, share: 0.813, tallLast: 305.4, shareLast: 0.813 });
	assert.deepEqual(await drawnAt('first', [609, 374], [[9, 8.9], [814, 9.8], [165, 10.1], [21, 12]]), { least: 178.6, tall: 266.4, share: 0.72, tallLast: 305.4, shareLast: 0.72 }, 'that page\'s last sheet, one line and the closing lines, is saved at 0.76 of it');
});

test('small notes on a page do not count, small text does; a page too small to read on any sheet is as large as the sheet takes it', async () => {
	assert.equal((await drawnAt('pages', LETTER, [[3000, 10], [600, 7]])).least, 514.8, 'a sixth of the letters are notes');
	assert.equal((await drawnAt('pages', LETTER, [[2000, 10], [1000, 9]])).least, 572, 'a third of them is text');
	const small = await drawnAt('pages', LETTER, [[4000, 6]]);
	assert.deepEqual(small, { least: 643.5, tall: 643.5, share: 1, tallLast: 643.5, shareLast: 1 }, 'the column\'s whole width');
	const wide = await drawnAt('first', [2384, 1684], [[4000, 20]]);
	assert.equal(wide.least, 351.2, 'a poster');
	assert.equal(wide.share, 1);
	assert.equal((await drawnAt('pages', [420, 595], [[900, 5]])).tall, 595, 'and never larger than life');
});

test('large words leave a page the sizes it had: a picture\'s smallest share, and for the page that ends the text the height of a first page', async () => {
	assert.deepEqual(await drawnAt('pages', LETTER, [[900, 24]]), { least: 214.5, tall: 586.8, share: 0.72, tallLast: 522, shareLast: 0.511 });
	// (the first page alone: 0.72 of the 214.5 its words need are 154.4, under what a picture's smallest share leaves of its 266.4)
	assert.deepEqual(await drawnAt('first', LETTER, [[900, 24]]), { least: 154.4, tall: 266.4, share: 0.72, tallLast: 522, shareLast: 0.511 });
	assert.deepEqual(await drawnAt('pages', [960, 540], [[400, 30]]), { least: 117, tall: 279.7, share: 0.72, tallLast: 279.7, shareLast: 0.72 }, 'a slide');
});

test('in a compact print the first page alone is smaller, as every picture is, down to what its words need; the others are not', async () => {
	const compact = { density: 'compact' };
	assert.equal((await drawnAt('first', LETTER, [[900, 30]], compact)).tall, 207.8);
	// (2.9 in are 5.4 pt words on /docs/noteworthy-books/how-to-solve-it: 3.45 in it is, and the page fits one sheet as it did)
	assert.deepEqual(await drawnAt('first', [609, 374], [[1009, 9.8]], compact), { least: 178.6, tall: 248.1, share: 0.72, tallLast: 305.4, shareLast: 0.72 });
	assert.deepEqual(await drawnAt('pages', LETTER, [[900, 30]], compact), await drawnAt('pages', LETTER, [[900, 30]]));
});

test('where the file does not say how large its words are, the page keeps 0.85 of the width the column gives it', async () => {
	// (40 letters of 8 pt: a stamp. As many of 12 pt are a cover's or a title page's words, and it goes by them: b3c-document.test.mjs)
	for (const type of [[], [[40, 8]]]) {
		// (Letter in a column of 497.25 pt: 422.7 pt across)
		assert.deepEqual(await drawnAt('pages', LETTER, type), { least: 547, tall: 586.8, share: 0.933, tallLast: 547, shareLast: 1 }, `${type.length} runs: a scan has no words, or a stamp's`);
		assert.equal((await drawnAt('first', LETTER, type)).tall, 547);
	}
	assert.equal((await drawnAt('pages', LETTER, [], { paper: 'a4' })).least, 528.8, 'on A4 its column\'s');
	const { view } = viewerPage({ bridge: { load: async () => fakePdfjs(1, [], LETTER, []) } });
	await readyThenApply(view, { docs: 'pages' });
	assert.equal(itemsOf(view.log, 'document')[0].words, 0, 'the facts say what the size went by');
});

test('the stylesheet takes a page\'s height and its smallest share from the form, for the page that ends the text the other pair', () => {
	const sheet = readFileSync(new URL('../../../css/print/_paper-forms.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const rules = Array.from(sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selector, body]) => [selector.trim(), body]);
	const sets = rules.filter(([, body]) => /--pe-doc-h\s*:|--pe-fit-min\s*:/.test(body));
	assert.deepEqual(sets.map(([selector, body]) => [selector, /--pe-doc-h:\s*([^;]+);/.exec(body)[1], /--pe-fit-min:\s*([^;]+);/.exec(body)[1]]), [
		['html[data-pe] .pe-doc-page', 'var(--pe-doc-tall)', 'var(--pe-doc-share)'],
		['html[data-pe] .pe-doc[data-pe-last] .pe-doc-page:last-child', 'var(--pe-doc-tall-last)', 'var(--pe-doc-share-last)'],
	], 'no rule gives a height of its own');
	// (a compact print holds every other picture to 6.5 in: a page's, its width kept, would be drawn flat)
	const [, picture] = rules.find(([selector]) => selector === 'html[data-pe] .theme-doc-markdown .pe-doc-sheet img');
	assert.match(picture, /width: 100%; height: auto; max-height: none;/);
});

// ---------------------------------------------------------------- settled(): WHAT IS DRAWN, AND WHEN (../forms/document.js)

test('settled() is over at once where the viewer has opened its file, and where nothing of it is on screen, for there it opens none: no clock is begun', () => {
	// ("A viewer that is not on screen opens nothing, and nothing is waited for: its card says what the page says, as before.")
	const cases = [
		['open, on screen', { opened: OPENED, top: 100 }, {}],
		['open, out of sight', { opened: OPENED, top: 2 * SCREEN }, {}],
		['under the window', { opened: null, top: SCREEN }, {}],
		['above it', { opened: null, top: -TALL }, {}],
		['no width', { opened: null, top: 100 }, { width: 0 }],
		['no height', { opened: null, top: 100 }, { height: 0 }],
	];
	for (const [what, page, size] of cases) {
		const { view, box } = viewerPage({ bridge: noBridge(), file: FILE, entries: [], ...page });
		const viewer = standsAt(box, page.top, size);
		assert.equal(documentForm.settled(viewer, view.contextFor({ docs: 'card' }, { idle: true })), true, what);
		assert.deepEqual(view.win.timers, [], what);
	}
});

test('settled(): a viewer with any part on screen is looked at until its file is open, and true from then on; with nothing where it has not opened it in nine seconds, which is within the time the registry gives it', async () => {
	// ("for a viewer that is on screen and has not opened its file yet, it looks until it has (OPENS_WAIT_MS at the most)")
	for (const top of [100, SCREEN - 1, 1 - TALL]) for (const after of [50, 3000, null]) {
		const entries = [];
		const { view, viewer } = viewerPage({ bridge: noBridge(), file: FILE, opened: null, entries, top });
		const pass = timed(view.win);
		const name = `its top at ${top}, open after ${after} ms`;
		const wait = documentForm.settled(viewer, view.contextFor({ docs: 'card' }, { idle: true }));
		const told = watched(wait);
		if (after !== null) {
			await pass(after);
			assert.equal(await told(), false, name);
			opens(viewer, entries);
			await pass(150);
			assert.equal(await told(), true, `${name}: seen within the time between two looks`);
			assert.equal(await wait, true, name);
		} else {
			await pass(8900);
			assert.equal(await told(), false, name);
			await pass(100);
			assert.equal(await told(), true, name);
			assert.equal(Boolean(await wait), false, `${name}: nothing to show for it`);
			assert.ok(9000 < READY_LIMIT_MS);
		}
		assert.deepEqual(pass.ticking(), [], name);
	}
	// (a viewer of which the page does not even say which file it shows is one that has not opened it)
	const { view, viewer } = viewerPage({ bridge: noBridge(), opened: null, entries: [], top: 100 });
	const pass = timed(view.win);
	const told = watched(documentForm.settled(viewer, view.contextFor({ docs: 'card' }, { idle: true })));
	await pass(9000);
	assert.equal(await told(), true);
});

test('a file that opens a moment after the page is there: the wait before the dressing has it, and the card its line; a slower one has the line once the pieces run again, and nobody misses it before', async () => {
	const bare = 'DOCthe-list.pdfread site.test/docs/sample#second-part';
	const whole = 'DOCthe-list.pdf3 pages · LETTER · 204KBread site.test/docs/sample#second-part';
	const lists = listsOf(documentForm);
	const entries = [];
	const { view, box, viewer } = viewerPage({ bridge: noBridge(), file: FILE, opened: null, entries, top: 100 });
	const pass = timed(view.win);
	const early = runEarly(view.contextFor({ docs: 'card' }, { idle: true }), lists);
	await pass(100);
	opens(viewer, entries);
	await pass(120);
	assert.deepEqual(await early, { awaited: 1, left: 0 });
	const ctx = view.contextFor({ docs: 'card' });
	runApply(ctx, lists);
	assert.equal(textOf(box.nextSibling), whole);
	assert.deepEqual(issuesOf(view.log), []);

	const files = [];
	const slow = viewerPage({ bridge: noBridge(), file: FILE, opened: null, entries: files, top: 100 });
	const passed = timed(slow.view.win);
	const wait = runEarly(slow.view.contextFor({ docs: 'card' }, { idle: true }), lists);
	await passed(EARLY_LIMIT_MS);
	assert.deepEqual(await wait, { awaited: 1, left: 1 });
	const before = slow.view.contextFor({ docs: 'card' });
	runApply(before, lists);
	assert.equal(textOf(slow.box.nextSibling), bare);
	assert.deepEqual([before.facts.forms.document.notReady, issuesOf(slow.view.log)], [0, []]);
	before.ledger.restore();
	opens(slow.viewer, files);
	runApply(slow.view.contextFor({ docs: 'card' }), lists);
	assert.equal(textOf(slow.box.nextSibling), whole);
});

/** A page with a viewer at the top of the window and the real life cycle around it: its card's text, and what makes the viewer open its file. */
function livePage() {
	const page = pageWith({ forms: [documentForm], env: { words: WORDS } });
	const { win, doc, text } = page;
	const entries = [];
	const box = text.appendChild(viewerBox(doc, { file: FILE, opened: null }));
	const viewer = standsAt(box, 100);
	Object.assign(win, { innerHeight: SCREEN, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
	win.performance.getEntriesByType = (type) => (type === 'resource' ? entries : []);
	doc.createElementNS = (namespace, tag) => doc.createElement(tag);
	doc.baseURI = 'https://site.test/docs/sample';
	return { ...page, pass: timed(win), card: () => textOf(box.nextSibling.querySelector('.pe-doc-facts') || h(doc, 'i')), opens: () => opens(viewer, entries) };
}

test('under the life cycle: the options step opened before the viewer has its file waits that moment and is dressed once, with the line; one opened after the limit is told when the file is there, and the count that follows has the line', async () => {
	// ("the edition waits that moment before it is put on, or is told when the file was slower")
	const facts = '3 pages · LETTER · 204KB';
	const quick = livePage();
	const wait = quick.edition.prepared();
	assert.equal(typeof wait.then, 'function');
	await quick.pass(100);
	quick.opens();
	await quick.pass(120);
	await wait;
	quick.edition.enter({ docs: 'card' }, { studio: true });
	quick.edition.count();
	assert.deepEqual([quick.card(), quick.runs.length, quick.edition.faces({ patient: true })], [facts, 1, null]);

	for (const opensAfter of [4000, null]) {
		const slow = livePage();
		const limit = slow.edition.prepared();
		await slow.pass(EARLY_LIMIT_MS);
		await limit;
		slow.edition.enter({ docs: 'card' }, { studio: true });
		const counted = slow.edition.count();
		assert.equal(slow.card(), '');
		const patient = slow.edition.faces({ patient: true });
		const told = watched(patient);
		if (opensAfter) {
			await slow.pass(opensAfter);
			assert.equal(await told(), false);
			slow.opens();
			await slow.pass(120);
			assert.equal((await patient).pieces, 1);
			assert.notEqual(slow.edition.count(), counted);
			assert.deepEqual([slow.card(), slow.runs.length], [facts, 2]);
		} else {
			await slow.pass(9000);
			assert.equal(await told(), true);
			assert.equal((await patient).pieces, 0, 'nothing came of it');
			assert.equal(slow.edition.count(), counted, 'and nothing is counted again for it');
			assert.equal(slow.runs.length, 1);
			await quiet();
			assert.deepEqual(issuesOf(slow.edition.log).filter(([code]) => code === 'not-ready' || code.startsWith('failed:document')), []);
		}
		assert.equal(slow.edition.faces({ patient: true }), null, 'nobody waits for it any more');
	}
});
