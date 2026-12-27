/**
 * viewer-file.test.mjs: what a page says by itself of the PDF an embedded viewer shows (../forms/viewer-file.js), on
 * fake pages with a stand-in for React's record of the viewer: the file's address and name while the viewer was never
 * on screen; its pages, their paper and its size once it was; two records that name two files; a file the reader opened
 * in the viewer; the files the page fetched, where the record says nothing; a record that is not as expected; and that
 * nothing of it takes longer on a large page. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   The viewer's box and its record are made by viewerBox() (formsPage.mjs), to the shape read off the two public pages
 *   that show a document (/docs/noteworthy-books/how-to-solve-it, /docs/teaching-portfolio/educational-philosophy). A
 *   new version of the viewer that keeps them another way: that shape there, the names in selectors.js
 *   (HOOKS.pdfViewer). What is right on a real page is for a real page: print one of the two with `docs: 'card'`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { fileOf, viewersOf } from '../forms/viewer-file.js';
import { h } from './fakeDom.mjs';
import { component, formsView, viewerBox } from './formsPage.mjs';

const HASH = 'f92fab19ac68621ad52b21e7c0b9d994';
const LIST = `https://site.test/assets/files/the-list-${HASH}.pdf`;
const OTHER = `https://site.test/assets/files/another%20one-${HASH}.pdf`;
const LETTER = [612, 792];

/** A page with these viewers and these fetches: { ctx, viewers }. `boxes`: what viewerBox() takes, one for each. */
function pageOf(boxes, fetched = []) {
	const view = formsView({ build: (doc) => boxes.map((box) => viewerBox(doc, box)) });
	view.fetched = [...fetched];
	view.win.performance.getEntriesByType = (type) => (type === 'resource' ? view.fetched : []);
	const ctx = view.contextFor({}, { idle: true });
	return { ...view, ctx, viewers: viewersOf(ctx) };
}

const whole = (name, bytes = 208714) => ({ name, decodedBodySize: bytes, responseStatus: 200 });
const range = (name, bytes = 65536) => ({ name, decodedBodySize: bytes, responseStatus: 206 });

test('a viewer that was never on screen: the page knows which file it was given, and no more', () => {
	const { ctx, viewers } = pageOf([{ file: `/assets/files/the-list-${HASH}.pdf` }]);
	assert.equal(viewers.length, 1);
	assert.deepEqual(fileOf(ctx, viewers[0]), { address: LIST, name: 'the-list.pdf', total: 0, wpt: 0, hpt: 0, bytes: 0 }, 'the address in full, the name without the build\'s hash');
});

test('a viewer that was on screen: its pages, the first one\'s paper, and the size of the whole file', () => {
	const { ctx, viewers } = pageOf([{ file: LIST, opened: { pages: 3, paper: LETTER } }], [range(LIST), whole(LIST), range(LIST, 12106)]);
	assert.deepEqual(fileOf(ctx, viewers[0]), { address: LIST, name: 'the-list.pdf', total: 3, wpt: 612, hpt: 792, bytes: 208714 });
	const pieces = pageOf([{ file: LIST, opened: { pages: 3, paper: LETTER } }], [range(LIST), range(LIST)]);
	assert.equal(fileOf(pieces.ctx, pieces.viewers[0]).bytes, 0, 'only pieces of it were fetched: its size is not known');
	const cached = pageOf([{ file: LIST, opened: { pages: 1, paper: LETTER } }], [{ name: LIST, decodedBodySize: 0, encodedBodySize: 90, responseStatus: 200 }]);
	assert.equal(fileOf(cached.ctx, cached.viewers[0]).bytes, 90);
});

test('each viewer of a page has its own file, whatever the page fetched last', () => {
	const { ctx, viewers } = pageOf([{ file: LIST, opened: { pages: 3, paper: LETTER } }, { file: OTHER }], [whole(OTHER, 500), whole(LIST), whole(`https://site.test/assets/files/of-a-page-before-${HASH}.pdf`)]);
	assert.deepEqual(viewers.map((viewer) => fileOf(ctx, viewer).name), ['the-list.pdf', 'another one.pdf']);
	assert.deepEqual(viewers.map((viewer) => fileOf(ctx, viewer).total), [3, 0]);
});

test('where React\'s two records name two files, the one the page fetched last is shown', () => {
	for (const [fetched, name] of [[[whole(OTHER), whole(LIST)], 'the-list.pdf'], [[whole(LIST), whole(OTHER)], 'another one.pdf']]) {
		const { ctx, viewers } = pageOf([{ file: LIST, before: OTHER }], fetched);
		assert.equal(fileOf(ctx, viewers[0]).name, name);
	}
	const { ctx, viewers } = pageOf([{ file: LIST, before: OTHER }]);
	assert.equal(fileOf(ctx, viewers[0]), null, 'neither was fetched: nobody can say which');
	const same = pageOf([{ file: LIST, before: LIST }]);
	assert.equal(fileOf(same.ctx, same.viewers[0]).name, 'the-list.pdf');
});

test('a file the reader opened in the viewer says nothing of the page\'s own', () => {
	for (const data of [new Uint8Array(4), 'https://site.test/their-own.pdf']) {
		const { ctx, viewers } = pageOf([{ file: LIST, opened: { pages: 40, paper: [595, 842], data } }], [whole(LIST)]);
		assert.deepEqual(fileOf(ctx, viewers[0]), { address: LIST, name: 'the-list.pdf', total: 0, wpt: 0, hpt: 0, bytes: 208714 });
	}
});

test('without React\'s record: the newest files the page fetched, in page order, once every viewer shows its pages', () => {
	const opened = { pages: 3, paper: LETTER };
	const early = `https://site.test/assets/files/of-a-page-before-${HASH}.pdf`;
	const waiting = pageOf([{ opened }, {}], [whole(early), whole(LIST)]);
	assert.deepEqual(waiting.viewers.map((viewer) => fileOf(waiting.ctx, viewer)), [null, null], 'one of them has not opened its file: the newest may be a page\'s seen earlier');
	const { ctx, viewers, fetched } = pageOf([{ opened }, { opened }], [whole(early), whole(LIST), whole(OTHER, 500)]);
	assert.deepEqual(viewers.map((viewer) => fileOf(ctx, viewer)), [
		{ address: LIST, name: 'the-list.pdf', total: 0, wpt: 0, hpt: 0, bytes: 208714 },
		{ address: OTHER, name: 'another one.pdf', total: 0, wpt: 0, hpt: 0, bytes: 500 },
	]);
	// (drawing the first one's pages fetches it again: the newest are in another order now)
	fetched.push(range(LIST));
	assert.deepEqual(viewers.map((viewer) => fileOf(ctx, viewer).name), ['the-list.pdf', 'another one.pdf'], 'the answer is kept for the page view');
	const few = pageOf([{ opened }, { opened }], [whole(LIST)]);
	assert.equal(fileOf(few.ctx, few.viewers[0]), null, 'fewer files than viewers');
});

test('a record that is not as expected costs nothing: the next way answers, or none', () => {
	const { ctx, viewers, fetched } = pageOf([{ file: LIST, opened: { pages: 3, paper: LETTER } }]);
	const broken = { get memoizedProps() { throw new Error('kept another way'); }, return: null, child: null };
	viewers[0].__reactFiber$test = broken;
	assert.equal(fileOf(ctx, viewers[0]), null);
	fetched.push(whole(LIST));
	assert.equal(fileOf(ctx, viewers[0]).name, 'the-list.pdf');
	for (const opened of [{ numPages: 'three' }, null]) {
		const page = pageOf([{ file: LIST, opened: { pages: 3, paper: LETTER } }]);
		page.viewers[0].__reactFiber$test.child.child.child.memoizedProps.doc = opened;
		assert.deepEqual(fileOf(page.ctx, page.viewers[0]), { address: LIST, name: 'the-list.pdf', total: 0, wpt: 0, hpt: 0, bytes: 0 });
	}
	const flat = pageOf([{ file: LIST, opened: { pages: 3, paper: LETTER } }]);
	flat.viewers[0].__reactFiber$test.child.child.child.memoizedProps.pageSizes = [];
	assert.deepEqual([fileOf(flat.ctx, flat.viewers[0]).total, fileOf(flat.ctx, flat.viewers[0]).wpt], [3, 0], 'pages, and no paper');
});

test('an address that is none on the web gives no name; the query and the hash of one that is are no part of it', () => {
	for (const [file, name] of [['blob:https://site.test/9b1c', ''], ['data:application/pdf;base64,JVBERi0/xx', ''], [`/files/a%20b.pdf?v=2#page=3`, 'a b.pdf'], ['/files/100%.pdf', '100%.pdf']]) {
		const { ctx, viewers } = pageOf([{ file }]);
		assert.equal(fileOf(ctx, viewers[0]).name, name, file);
	}
	const bytes = pageOf([{ file: new Uint8Array(4) }]);
	assert.equal(fileOf(bytes.ctx, bytes.viewers[0]), null, 'a viewer that was given the bytes themselves has no address');
});

test('a viewer that shows no document yet is not searched through: at most some hundred of its components are looked at', () => {
	const { ctx, viewers } = pageOf([{ file: LIST }]);
	let looked = 0;
	const many = Array.from({ length: 5000 }, () => {
		const one = component(null);
		Object.defineProperty(one, 'memoizedProps', { get: () => { looked += 1; return {}; } });
		return one;
	});
	const record = viewers[0].__reactFiber$test;
	record.child = component({}, ...many);
	assert.equal(fileOf(ctx, viewers[0]).total, 0);
	assert.ok(looked > 0 && looked <= 200, `${looked} components`);
});

test('the engine\'s own copies of a viewer are not the page\'s', () => {
	const { ctx, doc } = pageOf([{ file: LIST }]);
	const copy = h(doc, 'div', { 'data-pe-gen': '' }, viewerBox(doc, { file: LIST }));
	ctx.text.appendChild(copy);
	assert.equal(viewersOf(ctx).length, 1);
});
