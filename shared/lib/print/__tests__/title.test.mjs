/**
 * title.test.mjs: the title block and the page's title while printing (../furniture/title.js), the
 * masthead's logo (its proportions, and the copy it is drawn from once that was read), the
 * boxes it waits in, the heading right under it, the header made on a page that hides its title, and the helpers the
 * other pieces of furniture share: the page read once, an address as printed, a heading as text and as a copy. Run with
 * `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   A new part of the title block gets a case that reads it from the page, as the reader would.
 *   When the logo is printed from the copy and when from where it stands is qr-mark.test.mjs's (logoPrinted).
 *   The words are furniturePage.mjs's, which show their slots.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import colophon from '../furniture/colophon.js';
import running, { describe } from '../furniture/running.js';
import title, { address, anchorUrl, build, decodeId, headingCopy, headingText, openingHeading, pageInfo, putIn, shortUrl } from '../furniture/title.js';
import { readMargins, textArea } from '../measure/constants.js';
import { normalize } from '../options.js';
import { MADE } from '../page.js';
import { assertSame, blogPage, docsPage, h, pageText } from './fakeDom.mjs';
import { fakeImage } from './formsPage.mjs';
import { applyAll, furnitureView, markup, retitle, textOf } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** The date as the furniture writes it, today, in this process's language. */
const TODAY = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/** The copy of the logo at an address, as withLogo's reader gives it: what the masthead prints once that logo was read. */
const copyOf = (src) => `data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}`;

/** A logo fetched as the site's own, read as a data: address and loaded from it (ready()'s three browser parts). */
function withLogo(win, { ok = true } = {}) {
	const fetched = [];
	win.Image = fakeImage(() => [40, 40]);
	win.fetch = async (src) => {
		fetched.push(src);
		return { ok, status: ok ? 200 : 404, blob: async () => ({ src }) };
	};
	win.FileReader = class {
		readAsDataURL(blob) {
			this.result = copyOf(blob.src);
			queueMicrotask(() => this.onload());
		}
	};
	return fetched;
}

test('the PDF is named after the page and the site while printing, and the page gets its own title back', () => {
	const view = furnitureView();
	const ctx = view.contextFor({});
	title.apply(ctx);
	assert.equal(view.doc.title, 'Sample - Site');
	ctx.ledger.restore();
	assert.equal(view.doc.title, 'Sample | Site');
});

test('a title the site wrote while the edition was on stays when it ends', () => {
	const view = furnitureView();
	const ctx = view.contextFor({});
	title.apply(ctx);
	view.doc.title = 'Changed by the site';
	ctx.ledger.restore();
	assert.equal(view.doc.title, 'Changed by the site');
});

test('the masthead\'s logo has its proportions from the start: from the navbar\'s picture when that has loaded', () => {
	const withNavbar = (natural) => {
		const view = furnitureView({});
		const picture = h(view.doc, 'img', { src: '/img/mark.svg', alt: 'The site' });
		Object.assign(picture, natural);
		view.doc.body.appendChild(h(view.doc, 'a', { class: 'navbar__logo', href: '/' }, picture));
		const ctx = view.contextFor({ qr: 'off' });
		title.apply(ctx);
		return markup(view.header.previousElementSibling.querySelector('.pe-brand img'));
	};
	assert.equal(withNavbar({ naturalWidth: 150, naturalHeight: 75 }), '<img src="/img/mark.svg" alt="" width="150" height="75"></img>');
	assert.equal(withNavbar({ naturalWidth: 0, naturalHeight: 0 }), '<img src="/img/mark.svg" alt=""></img>', 'never seen loaded: as before');
	assert.equal(withNavbar({}), '<img src="/img/mark.svg" alt=""></img>');
});

test('a size seen once is kept for the page view: the navbar\'s picture is a new one when the tone changes', async () => {
	const view = furnitureView({});
	const old = h(view.doc, 'img', { src: '/img/mark.svg', alt: '' });
	Object.assign(old, { naturalWidth: 300, naturalHeight: 100 });
	const link = h(view.doc, 'a', { class: 'navbar__logo', href: '/' }, old);
	view.doc.body.appendChild(link);
	withLogo(view.win);
	await title.ready(view.contextFor({}));
	// The site draws the other mode's picture in its place: the same file, not loaded yet.
	link.removeChild(old);
	link.appendChild(h(view.doc, 'img', { src: '/img/mark.svg', alt: '' }));
	const ctx = view.contextFor({ qr: 'off' });
	title.apply(ctx);
	assert.equal(markup(view.header.previousElementSibling.querySelector('.pe-brand img')), `<img src="${copyOf('/img/mark.svg')}" alt="" width="300" height="100"></img>`, 'the size of the file, on the copy of it that was read');
});

test('the site\'s own logo, when the navbar never showed it loaded, gets its size from the copy ready() read', async () => {
	const view = furnitureView({ site: { logo: { src: '/img/logo.svg', alt: '' } } });
	withLogo(view.win);
	view.win.Image = class {
		set src(address) {
			this.naturalWidth = address.startsWith('data:image/svg+xml') ? 48 : 0;
			this.naturalHeight = 24;
			queueMicrotask(() => this.onload());
		}
	};
	await title.ready(view.contextFor({}));
	const ctx = view.contextFor({ qr: 'off' });
	title.apply(ctx);
	assert.equal(markup(view.header.previousElementSibling.querySelector('.pe-brand img')), `<img src="${copyOf('/img/logo.svg')}" alt="" width="48" height="24"></img>`, 'and is drawn from that copy');
});

test('a logo no script may read, on a host of its own, gets its size from where it stands: the codes are plain, the masthead is as high as it will be', async () => {
	const view = furnitureView({ site: { logo: { src: 'https://cdn.test/logo.svg', alt: '' } } });
	const loaded = [];
	view.win.fetch = async () => { throw new TypeError('Failed to fetch'); };
	view.win.Image = fakeImage((address) => { loaded.push(address); return [48, 24]; });
	await title.ready(view.contextFor({}));
	assert.deepEqual(loaded, ['https://cdn.test/logo.svg']);
	const ctx = view.contextFor({});
	title.apply(ctx);
	assert.equal(markup(view.header.previousElementSibling.querySelector('.pe-brand img')), '<img src="https://cdn.test/logo.svg" alt="" width="48" height="24"></img>');
	assertSame(view.text.querySelector('.pe-mast-qr svg image'), null);
});

test('the title block stands around the page title: the mark, the code, the path, the line, in that order', () => {
	const view = furnitureView({ site: { logo: { src: '/img/logo.svg', alt: '' } } });
	view.doc.body.appendChild(h(view.doc, 'nav', { class: 'theme-doc-breadcrumbs' }, h(view.doc, 'ul', {},
		h(view.doc, 'li', { class: 'breadcrumbs__item' }, ' Guides '),
		h(view.doc, 'li', { class: 'breadcrumbs__item' }, 'Print'),
		h(view.doc, 'li', { class: 'breadcrumbs__item breadcrumbs__item--active' }, 'Sample'))));
	const ctx = view.contextFor({ qrLogo: 'off' });
	title.apply(ctx);
	const mast = view.header.previousElementSibling;
	const meta = view.header.nextElementSibling;
	assert.equal(mast.getAttribute('class'), 'pe-mast');
	assert.equal(mast.hasAttribute(MADE), true);
	assert.deepEqual(mast.children.map((child) => child.getAttribute('class')), ['pe-brand', 'pe-mast-qr', 'pe-kicker']);
	assert.equal(markup(mast.children[0]), '<div class="pe-brand"><img src="/img/logo.svg" alt=""></img><span>Site</span></div>');
	assert.equal(markup(mast.children[2]), '<div class="pe-kicker">Guides<i>/</i>Print</div>');
	const code = mast.querySelector('svg');
	assert.equal(code.getAttribute('role'), 'img');
	assert.equal(code.getAttribute('aria-label'), 'QR site.test/docs/sample');
	assertSame(code.querySelector('image'), null, 'no mark: the reader left it out');
	assert.equal(textOf(mast.children[1].querySelector('.pe-mast-qr-words')), 'LIVE');
	assert.equal(meta.getAttribute('class'), 'pe-meta');
	assert.equal(markup(meta.querySelector('.pe-date')), `<span class="pe-date">PRINTED <b>${TODAY}</b></span>`);
	assertSame(meta.querySelector('.pe-meta-flag'), null);
	assert.deepEqual(ctx.facts.steps, {});
	assert.deepEqual(title.facts(ctx), { title: 'Sample - Site', block: true, code: true, mark: false });
	ctx.ledger.restore();
	assertSame(view.text.querySelector('.pe-mast, .pe-meta'), null);
});

test('a title that wraps is parted into lines of about one length, a post\'s as a docs page\'s', () => {
	// (a post's title stands before its text, where the rule of the headings does not reach: one word stood alone under five)
	for (const title of ['.theme-doc-markdown > header h1', 'header[data-pe-head] h1']) assert.match(rulesFor(title), /text-wrap: balance;/, title);
});

test('a long title is set smaller, in two steps by its characters: the engine marks its header, the stylesheet has the sizes', () => {
	const stepOf = (characters, options = {}) => {
		const view = retitle(furnitureView(), 'x'.repeat(characters - 4), ' end');
		title.apply(view.contextFor({ paper: 'letter', ...options }));
		return view.header.getAttribute('data-pe-title-step');
	};
	// (the numbers were counted on Letter at the middle size, with the code beside the title)
	assert.deepEqual([4, 58, 59, 110, 111, 160].map((characters) => stepOf(characters)), [null, null, '1', '1', '2', '2']);
	const share = (step) => Number(/font-size: calc\(var\(--pe-title-size\) \* ([0-9.]+)\) !important;/.exec(rulesFor(`header[data-pe-title-step='${step}'] h1`))[1]);
	assert.ok(share(1) < 1 && share(2) < share(1), 'each step is smaller than the one before');
	const tokens = readFileSync(new URL('../../../css/print/_tokens.scss', import.meta.url), 'utf8');
	const token = (name) => Number(new RegExp(`${name}: ([0-9.]+)em;`).exec(tokens)[1]);
	assert.ok(token('--pe-title-size') * share(2) > 1.15 * token('--pe-h2-size'), 'and the smallest title is still larger than a main heading');
	const { view, ctx } = hiddenTitle({ paper: 'letter' }, { page: { title: 'x'.repeat(59) } });
	title.apply(ctx);
	assert.equal(ctx.header.getAttribute('data-pe-title-step'), '1', 'also in a header the edition made');
	ctx.ledger.restore();
	assertSame(view.doc.querySelector('[data-pe-title-step]'), null);
});

test('a title\'s steps begin where its lines are as full: later with more room or smaller type, sooner with less', () => {
	// What a line holds goes with the room over the size of the type. The room and the sizes are the stylesheet's, read
	// here from it: the engine repeats the code's room and the three sizes (title.js: CODE_ROOM, BASE_PT), and this holds
	// them to the stylesheet.
	const tokens = readFileSync(new URL('../../../css/print/_tokens.scss', import.meta.url), 'utf8');
	const base = { m: Number(/^\t--pe-base: ([0-9.]+)pt;/m.exec(tokens)[1]) };
	for (const size of ['s', 'l']) base[size] = Number(new RegExp(`\\[data-pe-size='${size}'\\] \\{ --pe-base: ([0-9.]+)pt;`).exec(tokens)[1]);
	assert.deepEqual(base, { m: 10, s: 9, l: 11.5 });
	const code = Number(/padding-right: ([0-9.]+)in;/.exec(rulesFor('.theme-doc-markdown > header'))[1]) * 96;
	const line = (paper) => textArea(normalize({ paper }, null, 'en-US'), readMargins(null, null)).w;
	const holds = ({ paper = 'letter', size = 'm', qr = 'on' }) => (line(paper) - (qr === 'off' ? 0 : code)) / base[size];
	const stepOf = (characters, options) => {
		const view = retitle(furnitureView(), 'x'.repeat(characters - 4), ' end');
		title.apply(view.contextFor(options));
		return view.header.getAttribute('data-pe-title-step');
	};
	const cases = [{ paper: 'letter' }, { paper: 'a4' }, { paper: 'letter', qr: 'off' }, { paper: 'a4', qr: 'off' }, { paper: 'letter', size: 's' }, { paper: 'letter', size: 'l' }, { paper: 'a4', size: 'l', qr: 'off' }];
	const firsts = cases.map((options) => {
		const [one, two] = [58, 110].map((most) => Math.floor((most * holds(options)) / holds({})));
		assert.deepEqual([one, one + 1, two, two + 1].map((characters) => stepOf(characters, options)), [null, '1', '1', '2'], JSON.stringify(options));
		return [one, two];
	});
	// (in numbers: A4 is a little narrower; without the code a title of up to 72 characters keeps its size, where 13 of
	// 18 real titles of 59 to 73 took two lines at the full size and were set smaller for nothing; large type steps sooner)
	assert.deepEqual(firsts, [[58, 110], [55, 105], [72, 137], [70, 133], [64, 122], [50, 95], [61, 115]]);
});

test('a formula in a title counts by the signs it is drawn with, not by its source', () => {
	const view = furnitureView();
	const { doc } = view;
	const formula = (source, drawn) => h(doc, 'span', { class: 'katex' },
		h(doc, 'span', { class: 'katex-mathml' }, h(doc, 'math', {}, h(doc, 'annotation', { encoding: 'application/x-tex' }, source))),
		h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' }, drawn));
	retitle(view, 'Made-up spaces over the field ', formula('\\left(\\mathbb{R}^{n}, \\lVert \\cdot \\rVert_{\\infty}\\right)', '(Rn)'));
	const ctx = view.contextFor({ paper: 'letter' });
	title.apply(ctx);
	assert.equal(pageInfo(ctx).title.length > 58, true, 'the title as it is told (the head, the file) keeps the source');
	assert.equal(view.header.getAttribute('data-pe-title-step'), null, '34 drawn characters');
	// (and a long formula still counts: 70 drawn signs are a long title)
	const long = furnitureView();
	retitle(long, 'Made up ', formula('x', 'x'.repeat(70)));
	title.apply(long.contextFor({ paper: 'letter' }));
	assert.equal(long.header.getAttribute('data-pe-title-step'), '1');
});

test('where the reader leaves the code out, the title has the whole width', () => {
	// (it kept clear of a code that was not there: a title that fits on one line stood on two beside an empty third of the sheet)
	for (const header of ['.theme-doc-markdown > header', 'header[data-pe-head]']) {
		assert.match(rulesFor(header), /padding-right: 1\.39in;/);
		assert.match(rulesFor(`html[data-pe][data-pe-qr='off'] ${header}`), /padding-right: 0;/);
	}
});

test('the code carries the site\'s mark once ready() has made it, at the level that reads with its middle covered', async () => {
	const view = furnitureView({ site: { logo: { src: '/img/logo.svg', alt: '' } } });
	const fetched = withLogo(view.win);
	await title.ready(view.contextFor({}, { idle: true }));
	assert.deepEqual(fetched, ['/img/logo.svg']);
	const ctx = view.contextFor({ qrLogo: 'on', tone: 'dark' });
	title.apply(ctx);
	const code = view.text.querySelector('.pe-mast-qr svg');
	const mark = code.querySelector('image');
	assert.match(mark.getAttribute('href'), /^data:image\/svg\+xml;base64,/);
	assert.equal(code.querySelector('rect').getAttribute('rx'), '2', 'on the dark tone the code stands on its plate');
	assert.equal(title.facts(ctx).mark, true);
	ctx.ledger.restore();
	const plain = view.contextFor({ qrLogo: 'off' });
	title.apply(plain);
	assertSame(view.text.querySelector('.pe-mast-qr svg image'), null);
});

test('a site without a logo, or a logo that does not load, gets the plain code; the title block is there all the same', async () => {
	const view = furnitureView();
	const fetched = withLogo(view.win);
	await title.ready(view.contextFor({}, { idle: true }));
	assert.deepEqual(fetched, [], 'nothing to fetch');
	const failing = furnitureView({ site: { logo: { src: '/img/logo.svg' } } });
	withLogo(failing.win, { ok: false });
	// (that the logo did not load is said once, by the piece that reads it: qr-mark.test.mjs)
	await title.ready(failing.contextFor({}, { idle: true }));
	const ctx = failing.contextFor({ qrLogo: 'on' });
	title.apply(ctx);
	assertSame(failing.text.querySelector('.pe-mast-qr svg image'), null);
	assert.equal(title.facts(ctx).mark, false);
	assert.equal(failing.text.querySelector('.pe-mast-qr svg').getAttribute('width'), '1.16in');
});

test('the line under the title holds a post\'s date and authors, the tags, and the flag of an unlisted page', () => {
	const view = furnitureView({ make: blogPage, page: { unlisted: true } });
	const { doc, header, article } = view;
	header.appendChild(h(doc, 'time', {}, 'December 14, 2026'));
	header.appendChild(h(doc, 'div', {}, h(doc, 'span', { class: 'avatar__name' }, 'Ann'), h(doc, 'span', { class: 'avatar__name' }, 'Bo')));
	article.appendChild(h(doc, 'footer', {}, h(doc, 'a', { href: '/blog/tags/one' }, 'one'), h(doc, 'a', { href: '/blog/tags/two' }, 'two'), h(doc, 'a', { href: '/blog/tags/one' }, 'one')));
	const ctx = view.contextFor({});
	title.apply(ctx);
	const meta = header.nextElementSibling;
	assert.deepEqual(meta.children.map(textOf), ['site.test/docs/sample', 'December 14, 2026', 'Ann, Bo', `PRINTED ${TODAY}`, 'one · two', 'UNLISTED']);
	assert.equal(meta.querySelector('.pe-meta-tags svg').getAttribute('aria-hidden'), 'true');
	assert.equal(header.previousElementSibling.getAttribute('class'), 'pe-mast', 'a post\'s header sits before its text: the block goes around it there');
});

test('the page\'s own notice of an unlisted page flags it where the shell does not say', () => {
	const view = furnitureView({ page: { unlisted: undefined } });
	view.doc.body.appendChild(h(view.doc, 'div', { class: 'theme-unlisted-banner' }, 'Unlisted page'));
	title.apply(view.contextFor({}));
	assert.equal(textOf(view.text.querySelector('.pe-meta-flag')), 'UNLISTED');
});

test('the notice of an old version is one quiet line in its own words, its links kept', () => {
	const view = furnitureView();
	const { doc } = view;
	doc.body.appendChild(h(doc, 'div', { class: 'theme-doc-version-banner' },
		h(doc, 'div', {}, '  This is   documentation for ', h(doc, 'b', {}, 'v1'), '.'),
		h(doc, 'div', {}, 'See the ', h(doc, 'a', { href: '/docs/next/sample' }, h(doc, 'b', {}, 'latest  version')), ' instead.  ')));
	title.apply(view.contextFor({}));
	const notice = view.header.nextElementSibling.nextElementSibling;
	assert.equal(markup(notice), '<div class="pe-notice" data-pe-gen="">This is documentation for v1. See the <a href="https://site.test/docs/next/sample">latest version</a> instead.</div>');
});

/** A view with the notice of an old version (`words` in it, or none), and the ctx of an enter on it. */
function bannerView(words) {
	const view = furnitureView();
	if (words !== null) view.doc.body.appendChild(h(view.doc, 'div', { class: 'theme-doc-version-banner' }, words));
	return { view, ctx: view.contextFor({}) };
}

test('the title block\'s boxes wait empty around the header; filled, the page is to the letter what it is without them', () => {
	for (const words of [null, 'An old version.']) {
		const { view, ctx } = bannerView(words);
		const before = pageText(view.doc);
		const boxes = title.boxes(ctx);
		assert.deepEqual(boxes.map(markup), ['pe-mast', 'pe-meta', ...(words ? ['pe-notice'] : [])].map((name) => `<div class="${name}" data-pe-gen=""></div>`));
		assertSame(view.header.previousElementSibling, boxes[0]);
		assertSame(view.header.nextElementSibling, boxes[1]);
		if (words) assertSame(boxes[1].nextElementSibling, boxes[2]);
		title.apply(ctx);
		assertSame(view.header.previousElementSibling, boxes[0], 'the box itself is the masthead now');
		assert.equal(boxes[0].children.length, 3);
		const { view: other, ctx: without } = bannerView(words);
		title.apply(without);
		assert.equal(pageText(view.doc), pageText(other.doc));
		ctx.ledger.restore();
		view.doc.title = 'Sample | Site';
		assert.equal(pageText(view.doc), before);
	}
});

test('a notice without a word leaves its box empty, for the registry to take out; a page with no header has no boxes', () => {
	const { view, ctx } = bannerView('  ');
	const boxes = title.boxes(ctx);
	title.apply(ctx);
	assert.deepEqual(boxes.map((box) => box.childNodes.length > 0), [true, true, false]);
	assertSame(boxes[1].nextElementSibling, boxes[2]);
	assert.deepEqual(title.boxes(hiddenTitle().ctx), []);
	assert.equal(view.text.querySelectorAll('.pe-meta').length, 1);
});

test('putIn: the box that waits gets the block\'s parts and attributes, and is empty again when they are taken back', () => {
	const view = furnitureView();
	const { doc, text } = view;
	const { ledger } = view.contextFor({});
	const ctx = { ledger };
	const block = (words) => build(doc, 'nav', { class: 'pe-toc', 'data-pe-depth': '2', style: '--n: 1' }, [build(doc, 'b', null, [words]), ' and more']);
	const box = ledger.insert(build(doc, 'nav', { class: 'pe-toc' }), text, text.childNodes[0]);
	const mark = ledger.mark();
	assertSame(putIn(ctx, block('one'), text, null), box);
	assert.equal(markup(box), '<nav class="pe-toc" data-pe-gen="" data-pe-depth="2" style="--n: 1"><b>one</b> and more</nav>');
	ledger.rollback(mark);
	assert.equal(markup(box), '<nav class="pe-toc" data-pe-gen=""></nav>');
	putIn(ctx, block('two'), text, null);
	assert.equal(textOf(box), 'two and more');
	const second = putIn(ctx, block('three'), text, null);
	assertSame(text.childNodes[text.childNodes.length - 1], second, 'a box that is filled waits for nobody: the block goes in itself');
	assert.equal(textOf(second), 'three and more');
	ledger.restore();
	assertSame(text.querySelector('.pe-toc'), null);
});

/** A page whose text is what `build` gives and nothing else, below its title. */
function textOnly(make, build) {
	return furnitureView({
		make: (win) => {
			const parts = make(win);
			for (const node of [...parts.text.childNodes]) if (node !== parts.header) parts.text.removeChild(node);
			return parts;
		},
		build,
	});
}

/** The mark on a heading that stands right under the title block, and the headings that have it. */
const UNDER = 'data-pe-after';
const under = (view) => view.doc.querySelectorAll(`[${UNDER}]`).map((heading) => `${heading.localName}#${heading.id} ${heading.getAttribute(UNDER)}`);

test('the main heading right under the title block is marked by the block itself, over what surely does not print', () => {
	const section = (doc) => [h(doc, 'h2', { id: 'one' }, 'One'), h(doc, 'p', {}, 'Words.'), h(doc, 'h2', { id: 'two' }, 'Two')];
	const between = {
		nothing: () => [],
		'white space': (doc) => [doc.createTextNode('\n')],
		'the print button': (doc) => [h(doc, 'button', { class: 'pe-print-btn' }, 'a button')],
		'what the page hides, or runs': (doc) => [h(doc, 'div', { hidden: '' }, 'words of the screen'), h(doc, 'script', {}, 'code'), h(doc, 'template', {}, h(doc, 'p', {}, 'words'))],
		'what a paper form left out': (doc) => [h(doc, 'div', { 'data-pe-hide': '' }, 'words of the screen')],
		'a page mark whose words stand beside the next line': (doc) => [h(doc, 'span', { class: 'page-mark', 'data-pe-moved': '' }, h(doc, 'span', {}, 'p. 31'))],
		'the theme\'s own contents list': (doc) => [h(doc, 'div', { class: 'tableOfContentsInline_ab12' }, h(doc, 'ul', {}, h(doc, 'li', {}, 'One')))],
		'a section the reader left out': (doc) => [h(doc, 'h2', { id: 'zero', 'data-pe-skip': '' }, 'Zero'), h(doc, 'p', { 'data-pe-skip': '' }, 'Words.')],
	};
	for (const make of [docsPage, blogPage]) {
		for (const [what, build] of Object.entries(between)) {
			const view = textOnly(make, (doc) => [...build(doc), ...section(doc)]);
			const before = pageText(view.doc);
			const ctx = view.contextFor();
			title.apply(ctx);
			assert.deepEqual(under(view), ['h2#one title'], what);
			ctx.ledger.restore();
			assert.equal(pageText(view.doc), before, what);
		}
	}
	const commented = textOnly(docsPage, (doc) => [Object.assign(doc.createTextNode(' words of a comment '), { nodeType: 8 }), ...section(doc)]);
	assertSame(openingHeading(commented.contextFor()), commented.doc.getElementById('one'), 'a comment');
});

test('a heading with something above it that prints, or that may, keeps its own line; so does one that is no main heading', () => {
	const heading = (doc) => h(doc, 'h2', { id: 'one' }, 'One');
	const above = {
		words: (doc) => [doc.createTextNode('Words.')],
		'a paragraph': (doc) => [h(doc, 'p', {}, 'Words.')],
		'a picture': (doc) => [h(doc, 'img', {})],
		// (the card that stands in for a film is the engine's own, and prints; the film beside it does not)
		'a card for a film': (doc) => [h(doc, 'div', { 'data-pe-hide': '' }), h(doc, 'div', { class: 'pe-card', 'data-pe-gen': '' }, 'a film')],
		'a part': (doc) => [h(doc, 'h3', { id: 'part' }, 'A part')],
		// (whether it prints is a question of the layout, which is not asked here: furniture/neighbours.js does)
		'an anchor': (doc) => [h(doc, 'a', { id: 'here' })],
	};
	for (const [what, build] of Object.entries(above)) {
		const view = textOnly(docsPage, (doc) => [...build(doc), heading(doc)]);
		title.apply(view.contextFor());
		assert.deepEqual(under(view), [], what);
	}
	const inside = textOnly(docsPage, (doc) => [h(doc, 'div', {}, heading(doc))]);
	title.apply(inside.contextFor());
	assert.deepEqual(under(inside), [], 'a box may have an edge of its own');
	const empty = textOnly(docsPage, () => []);
	title.apply(empty.contextFor());
	assert.deepEqual(under(empty), []);
	const untitled = textOnly(docsPage, (doc) => [heading(doc)]);
	const ctx = untitled.contextFor();
	ctx.header = null;
	assertSame(openingHeading(ctx), null, 'a page without a title has no block');
});

/** A page whose front matter hides its title: no header, `build(doc)` at its end, and the ctx its enter would make. */
function hiddenTitle(options = {}, { build: add, page } = {}) {
	const view = furnitureView({ build: add, page });
	view.header.parentNode.removeChild(view.header);
	const ctx = view.contextFor(options);
	ctx.header = null;
	return { view, ctx };
}

test('a page that hides its title gets the header made, first in the text, with the title block around it; both go with the edition', () => {
	const { view, ctx } = hiddenTitle({}, { page: { title: 'Part 3 - Rivers' } });
	const before = pageText(view.doc);
	const first = view.text.firstElementChild;
	title.apply(ctx);
	const [mast, header, line, next] = view.text.children;
	assert.equal(mast.getAttribute('class'), 'pe-mast');
	assert.equal(markup(header).replace(/\u00a0/g, '~'), '<header data-pe-gen=""><h1>Part~3~- Rivers</h1></header>', 'its spaces are held as those of any title (../frame.js)');
	assert.equal(line.getAttribute('class'), 'pe-meta');
	assertSame(next, first);
	assertSame(ctx.header, header, 'the header of this enter: the contents list stands under it');
	assert.equal(view.doc.title, 'Part 3 - Rivers - Site');
	assert.equal(title.facts(ctx).block, true);
	ctx.ledger.restore();
	assertSame(ctx.header, null);
	view.doc.title = 'Sample | Site';
	assert.equal(pageText(view.doc), before);
});

test('no header is made where the text has a title of its own, or where the shell tells none: the page is renamed and nothing else', () => {
	for (const how of [{ build: (doc) => h(doc, 'h1', {}, 'Its own') }, { page: { title: '' } }]) {
		const { view, ctx } = hiddenTitle({}, how);
		const before = pageText(view.doc);
		title.apply(ctx);
		assertSame(ctx.header, null);
		assert.match(view.doc.title, / - Site$/);
		view.doc.title = 'Sample | Site';
		assert.equal(pageText(view.doc), before);
	}
});

test('a title block that fails takes the made header back with it', () => {
	const { view, ctx } = hiddenTitle({});
	const before = pageText(view.doc);
	const mark = ctx.ledger.mark();
	title.apply(ctx);
	ctx.ledger.rollback(mark);
	assertSame(ctx.header, null, 'the pieces after it find no header, as on the page itself');
	assert.equal(pageText(view.doc), before);
});

test('pageInfo takes from the shell what it tells: the address, whether the page is unlisted, the title of a page that shows none', () => {
	const view = furnitureView({ site: { url: 'https://example.test' }, page: { permalink: '/docs/other', title: 'From the shell', unlisted: false } });
	const info = pageInfo(view.contextFor({}));
	assert.equal(info.url, 'https://example.test/docs/other');
	assert.equal(info.unlisted, false);
	assert.equal(info.site, 'Site');
	assert.equal(info.date, TODAY);
	const { ctx } = hiddenTitle({}, { page: { title: 'From the shell' } });
	assert.equal(pageInfo(ctx).title, 'From the shell');
	const picture = furnitureView({ page: { title: 'From the shell' } });
	retitle(picture, h(picture.doc, 'img', { src: '/a.png' }));
	assert.equal(pageInfo(picture.contextFor({})).title, 'From the shell', 'a title drawn as a picture');
	assert.equal(pageInfo(hiddenTitle({}, { page: { title: '' } }).ctx).title, 'Sample', 'the window\'s ("Sample | Site") without the site, which stands beside it');
});

test('one title on the sheets: the one in the title block is also the closing lines\', the running head\'s and the file\'s', () => {
	// (a page with its title hidden in the front matter and a heading of its own: the shell tells the first, the page shows the second)
	const view = furnitureView({ page: { title: 'Of the front matter' } });
	retitle(view, 'Of\u00a01 the\n page', h(view.doc, 'a', { class: 'hash-link', href: '#x' }, '#'));
	const ctx = view.contextFor({});
	assert.equal(pageInfo(ctx).title, 'Of 1 the page', 'plain: no anchor link, no held space');
	applyAll(ctx, [title, colophon, running]);
	assert.equal(view.doc.title, 'Of 1 the page - Site');
	assert.equal(ctx.root.querySelector('.pe-colophon b').textContent, 'Of 1 the page');
	assert.match(view.doc.head.querySelector('style').textContent, /@top-right \{ content: "Of 1 the page";/);
	assert.equal(describe(ctx).topRight, 'Of 1 the page');
});

test('a heading as text: no anchor link, no node of the engine, a formula as its source, white space made plain', () => {
	const view = furnitureView();
	const { doc } = view;
	const heading = h(doc, 'h2', {}, ' Area\n of ',
		h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, h(doc, 'annotation', {}, 'x^2')), h(doc, 'span', { class: 'katex-html' }, 'x2')),
		h(doc, 'span', { [MADE]: '' }, '9 '),
		h(doc, 'a', { class: 'hash-link', href: '#a' }, '#'));
	assert.equal(headingText(view.contextFor({}), heading), 'Area of x^2');
});

test('a heading as a copy keeps its typeset maths and code, without its anchor, its links, its ids or the MathML', () => {
	const view = furnitureView();
	const { doc } = view;
	const heading = h(doc, 'h2', { id: 'h' }, h(doc, 'code', { id: 'c' }, 'f()'), ' in ',
		h(doc, 'a', { href: '/x' }, 'the ', h(doc, 'b', {}, 'guide')),
		h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, 'x'), h(doc, 'span', { class: 'katex-html' }, 'x')),
		h(doc, 'a', { class: 'hash-link', href: '#h' }, '#'));
	const before = markup(heading);
	const copy = headingCopy(view.contextFor({}), heading);
	assert.equal(copy.map(markup).join(''), '<code>f()</code> in the <b>guide</b><span class="katex"><span class="katex-html">x</span></span>');
	assert.equal(markup(heading), before, 'the heading itself is untouched');
});

test('a control in a heading is no part of its copy: a link or a button without a word goes whole, with its picture', () => {
	const view = furnitureView();
	const { doc } = view;
	const picture = () => h(doc, 'svg', { 'aria-hidden': 'true' }, h(doc, 'path', { d: 'M0 0' }));
	const drawn = h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' }, 'x'));
	const heading = h(doc, 'h2', { id: 'h' },
		h(doc, 'a', { href: '#up', 'aria-label': 'Back' }, '\u2060', picture()),
		'Lakes of ', drawn,
		h(doc, 'a', { href: '/x' }, 'and', picture()),
		h(doc, 'button', { type: 'button' }, picture(), ' \u200b'));
	const before = markup(heading);
	const copy = headingCopy(view.contextFor({}), heading);
	assert.equal(copy.map(markup).join(''),
		'Lakes of <span class="katex"><span class="katex-html" aria-hidden="true">x</span></span>and<svg aria-hidden="true"><path d="M0 0"></path></svg>',
		'a link with a word keeps what it holds, and a formula its drawn half');
	assert.equal(markup(heading), before, 'the heading itself is untouched');
});

test('an address is printed without its scheme, may break after a slash and never at its own hyphens', () => {
	const view = furnitureView();
	assert.equal(shortUrl('https://site.test/docs/a-b/'), 'site.test/docs/a-b');
	assert.equal(markup(address(view.doc, 'https://site.test/docs/window-functions')),
		'<span class="pe-addr">site.test/<wbr></wbr>docs/<wbr></wbr>windo<span class="pe-nobr">w-f</span>unctions</span>');
});

test('the small helpers: an element, an id, the address of the heading above', () => {
	const view = furnitureView();
	const { doc, text } = view;
	assertSame(markup(build(doc, 'p', { class: 'x' }, ['a', null, 'b', build(doc, 'i', null, ['c']), undefined, ''])), '<p class="x">ab<i>c</i></p>');
	assert.equal(decodeId('caf%C3%A9'), 'café');
	assert.equal(decodeId('100%'), '100%');
	const ctx = view.contextFor({});
	const info = pageInfo(ctx);
	const inside = text.querySelector('details p');
	assert.equal(anchorUrl(ctx, inside, info), 'https://site.test/docs/sample#second');
	assertSame(text.querySelector('p'), text.children[1]);
	assert.equal(anchorUrl(ctx, text.children[1], info), 'https://site.test/docs/sample', 'above the first heading: the page');
});
