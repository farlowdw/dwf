/**
 * references.test.mjs: the works the page cites, listed at its end (../furniture/references.js):
 * the list page fetched once at idle, the entries read from it, the list written in the order of
 * the works' numbers; and on a server that sends no drawn pages the same page read from a frame
 * that is not displayed, which is taken away again whatever comes of it. Run with `node --test`
 * on this file.
 *
 * HOW TO CHANGE IT
 *   A new rule of the list gets a case with the citations it needs and a list page made by
 *   listPage(). The fake has no HTML parser: DOMParser hands over the page the test made. Nor has it
 *   frames: framesOf() gives a page some, and says what stands in one at the moment it is looked at.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import references, { endSection } from '../furniture/references.js';
import { READY_LIMIT_MS } from '../registry.js';
import { assertSame, fakeWindow, h, pageText } from './fakeDom.mjs';
import { furnitureView, markup, textOf } from './furniturePage.mjs';
import { pageWith, quiet, timed, watched } from './lateFaces.mjs';
import { rulesFor } from './sheetRules.mjs';

/** A reference list page: each entry a heading with the work's number as its id, and the entry after it. */
function listPage(entries) {
	const doc = fakeWindow().document;
	for (const [id, ...body] of entries) {
		doc.body.appendChild(h(doc, 'h3', { id }, `[${id}]`));
		doc.body.appendChild(h(doc, 'p', {}, ...body.map((part) => (typeof part === 'function' ? part(doc) : part))));
	}
	return doc;
}

/** A page citing works 12, 3 and 12 again, one more in a section left out, one inside the engine's own nodes. */
function citingView() {
	return furnitureView({
		build: (doc) => [
			h(doc, 'p', {}, 'As shown ', h(doc, 'a', { href: '/docs/reference-list#12' }, '[12]'), ' and ', h(doc, 'a', { href: '/docs/reference-list#3' }, '[3]'), '.'),
			h(doc, 'p', {}, 'Again ', h(doc, 'a', { href: '/docs/reference-list#12' }, '[12]'), '.'),
			h(doc, 'h2', { id: 'later' }, 'Later'),
			h(doc, 'p', {}, h(doc, 'a', { href: '/docs/reference-list#7' }, '[7]')),
			h(doc, 'div', { class: 'pe-card' }, h(doc, 'a', { href: '/docs/reference-list#9' }, '[9]')),
		],
	});
}

/** The list page of citingView's works. */
const LIST = [
	['3', 'Ann. ', (doc) => h(doc, 'em', {}, 'A book'), '. ', (doc) => h(doc, 'a', { href: 'https://books.test/a' }, 'link')],
	['7', 'Bo. A paper.'],
	['9', 'Cy. A note.'],
	['12', (doc) => h(doc, 'style', {}, '.x{}'), 'Di. ', (doc) => h(doc, 'svg', {}, ''), 'Two links ', (doc) => h(doc, 'a', { href: 'https://one.test/' }, 'one'), (doc) => h(doc, 'a', { href: 'https://two.test/b' }, 'two')],
];

/** Gives the view's window a fetch that answers with `status`, and a DOMParser that hands over `page`. */
function serve(win, page, { status = 200 } = {}) {
	const asked = [];
	win.fetch = async (url) => {
		asked.push(url);
		if (status !== 200) throw new Error(`HTTP ${status}`);
		return { ok: true, text: async () => '<html></html>' };
	};
	win.DOMParser = class {
		parseFromString(text, type) {
			assert.equal(type, 'text/html');
			return page;
		}
	};
	return asked;
}

test('the list page is fetched once at idle, and the works cited are listed at the end in the order of their numbers', async () => {
	const view = citingView();
	const asked = serve(view.win, listPage(LIST));
	await references.ready(view.contextFor({}, { idle: true }));
	assert.deepEqual(asked, ['/docs/reference-list']);
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	// (the section "Later" left out, as furniture/numbering.js marks it)
	ctx.ledger.attr(view.doc.getElementById('later'), 'data-pe-skip', '');
	ctx.ledger.attr(view.doc.getElementById('later').nextElementSibling, 'data-pe-skip', '');
	references.apply(ctx);
	const end = view.text.children[view.text.children.length - 1];
	assert.equal(end.getAttribute('class'), 'pe-end');
	assert.equal(textOf(end.querySelector('.pe-end-title')), 'REFERENCES');
	const lines = end.querySelectorAll('li');
	assert.deepEqual(lines.map((line) => textOf(line.querySelector('b'))), ['[3]', '[12]'], 'one line a work, by number; none for a section left out or the engine\'s nodes');
	assert.equal(lines[0].querySelector('span').childNodes[0].nodeValue, 'Ann. <em>A book</em>. ', 'the entry as the list page has it, without its links');
	assert.equal(markup(lines[0].querySelector('.pe-url')), '<i class="pe-url"><span class="pe-addr">books.test/<wbr></wbr>a</span></i>');
	assert.equal(lines[1].querySelector('span').childNodes[0].nodeValue, 'Di. Two links ', 'no styles, no pictures');
	assert.equal(textOf(lines[1].querySelector('.pe-url')), 'two.test/b', 'the address of the entry\'s last link');
	// (AN ENTRY OF THE LIST PAGE: "Where that is an address on the web it is a link to it (a.pe-end-link), as an address in the list of links is")
	assert.deepEqual(lines.map((line) => line.querySelector('a.pe-end-link').getAttribute('href')), ['https://books.test/a', 'https://two.test/b'], 'each address a link to the whole of it');
	for (const line of lines) {
		const link = line.querySelector('a.pe-end-link');
		assert.deepEqual([link.parentNode.getAttribute('class'), link.children.length, link.children[0].getAttribute('class')], ['pe-end-words', 1, 'pe-url'], 'the link holds the address as it was printed, and nothing else');
		assert.equal(line.querySelectorAll('a').length, 1, 'no link of the list page itself is kept');
	}
	assert.deepEqual(references.facts(ctx), { entries: 4 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('an entry without an address has none printed after it', async () => {
	const view = furnitureView({ build: (doc) => h(doc, 'p', {}, h(doc, 'a', { href: '/docs/reference-list#7' }, '[7]')) });
	serve(view.win, listPage(LIST));
	await references.ready(view.contextFor({}, { idle: true }));
	references.apply(view.contextFor({}));
	const line = view.text.querySelector('.pe-end li');
	assert.equal(line.querySelector('.pe-end-words').childNodes[0].nodeValue, 'Bo. A paper.');
	assertSame(line.querySelector('.pe-url'), null);
});

test('an address that is none on the web is printed as it was, and is no link; one written from the site\'s root is read against the list page\'s address', async () => {
	// ("It is read against the list page's own address, where the entry stands, not against the page that cites the work.")
	const works = [
		['1', 'A letter. ', (doc) => h(doc, 'a', { href: 'mailto:ann@books.test' }, 'write')],
		['2', 'A script. ', (doc) => h(doc, 'a', { href: 'javascript:void(0)' }, 'run')],
		['3', 'A file of the site. ', (doc) => h(doc, 'a', { href: '/files/a-paper.pdf' }, 'file')],
		['4', 'A file beside the list. ', (doc) => h(doc, 'a', { href: 'more/b.pdf' }, 'file')],
		['5', 'An old address. ', (doc) => h(doc, 'a', { href: 'HTTP://Old.test/x/' }, 'old')],
		['6', 'No address at all. ', (doc) => h(doc, 'a', { href: 'https://' }, 'none')],
	];
	const citing = (doc) => h(doc, 'p', {}, ...works.map(([id]) => h(doc, 'a', { href: `/docs/reference-list#${id}` }, `[${id}]`)));
	const linksOf = async (view) => {
		serve(view.win, listPage(works));
		await references.ready(view.contextFor({}, { idle: true }));
		references.apply(view.contextFor({}));
		return view.text.querySelectorAll('.pe-end li').map((line) => [textOf(line.querySelector('.pe-url')), (line.querySelector('a.pe-end-link') || { getAttribute: () => null }).getAttribute('href')]);
	};
	// a window that does not say where it is: only a whole address on the web is a link; what is printed is what it was
	const printed = ['mailto:ann@books.test', 'javascript:void(0)', '/files/a-paper.pdf', 'more/b.pdf', 'HTTP://Old.test/x', ''];
	assert.deepEqual(await linksOf(furnitureView({ build: citing })), printed.map((words, at) => [words, at === 4 ? 'http://old.test/x/' : null]));
	// a window that does: the list page is https://site.test/docs/reference-list, whatever page cites the work
	const placed = furnitureView({ build: citing });
	placed.win.location.href = 'https://site.test/blog/2026/a-post/';
	assert.deepEqual(await linksOf(placed), printed.map((words, at) => [words, [null, null, 'https://site.test/files/a-paper.pdf', 'https://site.test/docs/more/b.pdf', 'http://old.test/x/', null][at]]));
});

test('without the list page, with the option off, or with no work cited, the end has no list', async () => {
	const failing = citingView();
	serve(failing.win, listPage(LIST), { status: 404 });
	await assert.rejects(references.ready(failing.contextFor({}, { idle: true })), /404/);
	const ctx = failing.contextFor({});
	references.apply(ctx);
	assertSame(failing.text.querySelector('.pe-end'), null);
	assert.deepEqual(references.facts(ctx), { entries: null });

	const off = citingView();
	serve(off.win, listPage(LIST));
	await references.ready(off.contextFor({}, { idle: true }));
	references.apply(off.contextFor({ refs: 'off' }));
	assertSame(off.text.querySelector('.pe-end'), null);

	const none = furnitureView();
	const asked = serve(none.win, listPage(LIST));
	await references.ready(none.contextFor({}, { idle: true }));
	assert.deepEqual(asked, [], 'no citation: nothing fetched');
	references.apply(none.contextFor({}));
	assertSame(none.text.querySelector('.pe-end'), null);
});

test('a work the list page does not hold is left out', async () => {
	const view = citingView();
	serve(view.win, listPage(LIST.filter(([id]) => id !== '12')));
	await references.ready(view.contextFor({}, { idle: true }));
	const ctx = view.contextFor({});
	references.apply(ctx);
	assert.deepEqual(view.text.querySelectorAll('.pe-end li b').map(textOf), ['[3]', '[7]']);
});

test('a list of one or two works is held whole on its sheet; three to six may break with the first left at the head; a longer one may break', () => {
	const { document: doc } = fakeWindow();
	const listOf = (many, how) => endSection(doc, 'WORKS', Array.from({ length: many }, (_, at) => h(doc, 'li', {}, `Entry ${at + 1}`)), how);
	const marks = (list) => ['data-pe-whole', 'data-pe-brief'].filter((mark) => list.hasAttribute(mark));
	for (const many of [1, 2]) assert.deepEqual(marks(listOf(many)), ['data-pe-whole'], `${many} entries: whole`);
	// (held whole, three works and the closing lines were more than the last-sheet step looks at: a sheet more and a hole)
	for (const many of [3, 4, 6]) assert.deepEqual(marks(listOf(many)), ['data-pe-brief'], `${many} entries: it may break, as a short list of links`);
	for (const many of [7, 40]) assert.deepEqual(marks(listOf(many)), [], `${many} entries: it may break`);
	// (who makes the list may say otherwise: the links never hold, and a list told to is held up to six)
	assert.deepEqual([1, 2, 6, 7].map((many) => marks(listOf(many, { whole: false }))), [['data-pe-brief'], ['data-pe-brief'], ['data-pe-brief'], []]);
	assert.deepEqual([3, 6, 7].map((many) => marks(listOf(many, { whole: true }))), [['data-pe-whole'], ['data-pe-whole'], []]);
	assert.match(rulesFor('.pe-end[data-pe-whole]'), /break-inside: avoid;/);
	assert.match(rulesFor('.pe-end[data-pe-brief] ol > li:first-child'), /break-after: auto;/);
});

test('where a list of works breaks, its head keeps two entries under it, no entry is left alone on either side, and none is cut', () => {
	// (two entries, 104 to 113 px with their head, were cut one and one on two public pages: the closing lines are held to
	// the last entry, and took it over with them)
	assert.match(rulesFor('.pe-end-title'), /break-after: avoid;/, 'the head with the first entry');
	assert.match(rulesFor('.pe-end ol > li:first-child'), /break-before: avoid;/);
	assert.match(rulesFor('.pe-end ol > li:first-child'), /break-after: avoid;/, 'the first entry with the second');
	assert.match(rulesFor('.pe-end ol > li:last-child'), /break-before: avoid;/, 'the last entry with the one before it');
	assert.match(rulesFor('.pe-end li'), /break-inside: avoid;/);
});

// ---------------------------------------------------------------- a server that sends no drawn pages

/** A page as a development server sends every page: the site's root, and nothing in it. `blocks(doc)`: what stands in the root after all. */
function sentPage(blocks = () => []) {
	const doc = fakeWindow().document;
	doc.body.appendChild(h(doc, 'div', { id: '__docusaurus' }, ...blocks(doc)));
	return doc;
}

/** Gives a document frames: `holds()` is the document that stands in one now (null, or a throw, as a browser may give). Returns the frames made. */
function framesOf(doc, holds) {
	const made = [];
	const create = doc.createElement.bind(doc);
	doc.createElement = (tag) => {
		const element = create(tag);
		if (tag === 'iframe') {
			made.push(element);
			Object.defineProperty(element, 'contentDocument', { get: () => (element.isConnected ? holds() : null) });
		}
		return element;
	};
	return made;
}

/** The numbers of the works listed at a page's end. */
const listed = (view, ctx = view.contextFor({})) => {
	references.apply(ctx);
	return view.text.querySelectorAll('.pe-end li b').map(textOf);
};

test('a server that sends no drawn pages: the list page is read from a frame that is not displayed, once a cited work stands in it, and the works are listed as from a page sent drawn', async () => {
	// ("So where the fetched page has an empty root, the list page is loaded in a frame that is not displayed, read once a
	//  cited work stands in it (DRAWN_LIMIT_MS at the most), and the frame is taken away.")
	const view = citingView();
	view.win.location.href = 'https://site.test/blog/a-post';
	const asked = serve(view.win, sentPage());
	const pass = timed(view.win);
	let holds = null;
	const frames = framesOf(view.doc, () => holds);
	const before = pageText(view.doc);
	const over = watched(references.ready(view.contextFor({}, { idle: true })));
	await quiet();
	assert.equal(frames.length, 1);
	const [frame] = frames;
	assertSame(frame.parentNode, view.doc.body);
	assert.equal(frame.getAttribute('src'), '/docs/reference-list');
	assert.match(frame.getAttribute('style'), /^display:\s*none/, 'nothing in it is laid out: it fetches no face');
	assert.deepEqual([frame.getAttribute('aria-hidden'), frame.getAttribute('tabindex')], ['true', '-1'], 'and no reader comes into it');
	assert.ok(frame.getAttributeNames().some((name) => name.startsWith('data-pe')) || /(^|\s)pe-/.test(frame.className || ''), 'and whoever finds it on the page can tell whose it is');
	// (nothing there yet; the page as it was sent; the page drawn without any work that is cited here)
	for (const stands of [null, sentPage(), sentPage((doc) => [h(doc, 'h3', { id: '99' }, '[99]'), h(doc, 'p', {}, 'Another work.')])]) {
		holds = stands;
		await pass(1000);
		assert.equal(await over(), false);
		assertSame(frame.parentNode, view.doc.body);
	}
	holds = listPage(LIST);
	await pass(200);
	assert.equal(await over(), true, 'read soon after it is drawn');
	assert.deepEqual([pageText(view.doc) === before, frames.length, asked, pass.ticking()], [true, 1, ['/docs/reference-list'], []], 'the frame is gone, the page as it was, one page fetched and one framed');
	const ctx = view.contextFor({});
	assert.deepEqual(listed(view, ctx), ['[3]', '[7]', '[12]']);
	assert.deepEqual(view.text.querySelectorAll('a.pe-end-link').map((link) => link.getAttribute('href')), ['https://books.test/a', 'https://two.test/b'], 'the addresses are links as well');
	assert.deepEqual(references.facts(ctx), { entries: 4, drawn: true }, 'and the report says where they were read');
});

test('the address of a work that was read from the frame is read against the list page\'s address, as that of a page sent drawn is, wherever the page that cites it stands', async () => {
	const works = () => listPage([
		['3', 'A file of the site. ', (doc) => h(doc, 'a', { href: '/files/a-paper.pdf' }, 'file')],
		['7', 'A file beside the list. ', (doc) => h(doc, 'a', { href: 'more/b.pdf' }, 'file')],
	]);
	const read = async (sent, framed) => {
		const view = citingView();
		view.win.location.href = 'https://site.test/blog/2026/a-post/';
		serve(view.win, sent);
		const pass = timed(view.win);
		const frames = framesOf(view.doc, () => framed);
		const over = watched(references.ready(view.contextFor({}, { idle: true })));
		await quiet();
		await pass(200);
		assert.equal(await over(), true);
		references.apply(view.contextFor({}));
		return [frames.length, view.text.querySelectorAll('a.pe-end-link').map((link) => link.getAttribute('href'))];
	};
	const addresses = ['https://site.test/files/a-paper.pdf', 'https://site.test/docs/more/b.pdf'];
	assert.deepEqual(await read(works(), null), [0, addresses], 'the ground: a page sent drawn');
	assert.deepEqual(await read(sentPage(), works()), [1, addresses]);
});

test('a page that was sent drawn never has a frame: not where it holds the works, not where it holds none of them, nor one that has no root of the site at all; the report says nothing of one', async () => {
	// ("A built site sends its pages drawn and never comes here")
	const pages = {
		'it holds the works': [listPage(LIST), 4],
		'the works stand outside a root that is empty': [(() => { const page = listPage(LIST); page.body.appendChild(h(page, 'div', { id: '__docusaurus' })); return page; })(), 4],
		'it holds none of them': [sentPage((doc) => [h(doc, 'main', {}, 'Page not found')]), 0],
		'it has no root: another server\'s answer': [listPage([]), 0],
	};
	for (const [what, [page, entries]] of Object.entries(pages)) {
		const view = citingView();
		serve(view.win, page);
		const pass = timed(view.win);
		const frames = framesOf(view.doc, () => listPage(LIST));
		await references.ready(view.contextFor({}, { idle: true }));
		assert.deepEqual([frames.length, pass.ticking()], [0, []], what);
		const ctx = view.contextFor({});
		assert.equal(listed(view, ctx).length, entries ? 3 : 0, what);
		assert.deepEqual(references.facts(ctx), { entries }, what);
	}
});

test('the frame is taken away whatever comes of it, and the wait for it ends within the time the registry gives a ready(): where no cited work ever stands in it, or it cannot be read', async () => {
	// ("How long the page drawn in a frame is waited for: DRAWN_LIMIT_MS (under the registry's own limit for a ready(), or the
	//  wait is told as late)")
	const never = {
		'nothing is ever drawn': () => sentPage(),
		'no document in it': () => null,
		'its document cannot be asked': () => { throw new Error('another place\'s page'); },
		'a document that finds nothing by its id': () => ({}),
	};
	for (const [what, holds] of Object.entries(never)) {
		const view = citingView();
		serve(view.win, sentPage());
		const pass = timed(view.win);
		const frames = framesOf(view.doc, holds);
		const before = pageText(view.doc);
		const over = watched(references.ready(view.contextFor({}, { idle: true })));
		let waited = 0;
		while (!(await over()) && waited < 5 * READY_LIMIT_MS) {
			await pass(100);
			waited += 100;
		}
		assert.ok(waited >= 5000, `${what}: a page is drawn in seconds there, the first time it is asked for`);
		assert.ok(waited < READY_LIMIT_MS, `${what}: ${waited} ms`);
		assert.deepEqual([frames.length, pageText(view.doc) === before, pass.ticking()], [1, true, []], what);
		const ctx = view.contextFor({});
		assert.deepEqual([listed(view, ctx), references.facts(ctx)], [[], { entries: 0 }], `${what}: the end has no list, and the report says that none was read`);
	}
});

test('where the frame cannot be made, or put on the page, the end has no list, nothing is left on the page and nothing waits', async () => {
	const breaks = {
		'no frame can be made': (doc) => { doc.createElement = () => { throw new Error('refused'); }; },
		'it cannot be put on the page': (doc) => { doc.body.appendChild = () => { throw new Error('refused'); }; },
		'it is there, and what came after threw': (doc) => {
			const { body } = doc;
			body.appendChild = (node) => {
				Object.getPrototypeOf(body).appendChild.call(body, node);
				throw new Error('refused after all');
			};
		},
		'the page has no body': (doc) => { doc.body = null; },
	};
	for (const [what, happens] of Object.entries(breaks)) {
		const view = citingView();
		serve(view.win, sentPage());
		const pass = timed(view.win);
		const { createElement } = view.doc;
		const before = pageText(view.doc);
		happens(view.doc);
		await references.ready(view.contextFor({}, { idle: true }));
		view.doc.createElement = createElement;
		assert.deepEqual([pageText(view.doc) === before, pass.ticking()], [true, []], what);
		const ctx = view.contextFor({});
		assert.deepEqual([listed(view, ctx), references.facts(ctx)], [[], { entries: 0 }], what);
	}
});

test('a page that is itself in a frame draws no other; one that is the window\'s own page does', async () => {
	// ("a page that is itself in a frame draws no other": the list page in its frame has the edition's engine as every page has)
	for (const [top, frames] of [['another window', 0], ['its own', 1]]) {
		const view = citingView();
		view.win.top = top === 'its own' ? view.win : fakeWindow();
		serve(view.win, sentPage());
		const pass = timed(view.win);
		const made = framesOf(view.doc, () => listPage(LIST));
		const over = watched(references.ready(view.contextFor({}, { idle: true })));
		await pass(200);
		assert.deepEqual([made.length, await over()], [frames, true], top);
		assert.equal(listed(view).length, frames ? 3 : 0, top);
	}
});

test('the edition put on while that frame stands, or taken off, gives the page back as it was: the frame is none of the reader\'s, and the report tells of no difference', async () => {
	furnitureView(); // (gives the fake's elements the innerHTML that an entry is read with)
	for (const when of ['put on while it stands', 'taken off while it stands']) {
		const page = pageWith({ furniture: [references] });
		page.text.appendChild(h(page.doc, 'p', {}, h(page.doc, 'a', { href: '/docs/reference-list#3' }, '[3]')));
		serve(page.win, sentPage());
		const pass = timed(page.win);
		let holds = null;
		const frames = framesOf(page.doc, () => holds);
		if (when === 'put on while it stands') {
			page.edition.ready();
			await quiet();
			page.edition.enter({}, { studio: true });
		} else {
			page.edition.enter({}, { studio: true });
			page.edition.ready();
			await quiet();
		}
		assert.equal(frames.filter((frame) => frame.isConnected).length, 1, when);
		if (when === 'put on while it stands') {
			holds = listPage(LIST);
			await pass(200);
			assert.equal(frames.filter((frame) => frame.isConnected).length, 0);
		}
		page.edition.exit();
		await pass(2000);
		assert.deepEqual(page.edition.log.read().issues.map((issue) => issue.code).filter((code) => code !== 'not-ready'), [], when);
	}
});
