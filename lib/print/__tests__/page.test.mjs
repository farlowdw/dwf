/**
 * page.test.mjs: what the print engine knows about a page (../page.js), on fake pages: the
 * roots of each kind of page and the pages that have none, when React has the page, what the
 * text holds (the counts the options step's rows ask about), which nodes are the engine's own,
 * when two page records are the same page view, and the fingerprint taken before and after an
 * edition. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of page gets a builder in fakeDom.mjs and a case under the roots. A new count in
 *   describePage() gets a line in the counts' case, with something in the page for it to count.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
	MADE, describePage, findRoots, fingerprint, fingerprintDifference, isAnimation, isHydrated, isOurs, isShownGif, noteFile, samePage, sourceOf, whenHydrated,
} from '../page.js';
import { assertSame, blogPage, docsPage, fakeWindow, h, mdxPage } from './fakeDom.mjs';

/** Fails unless the roots found are these: { article, text, header, kind }. */
function assertRoots(found, expected) {
	assert.ok(found !== null, 'the page has roots');
	assertSame(found.article, expected.article, 'article');
	assertSame(found.text, expected.text, 'text');
	assertSame(found.header, expected.header, 'header');
	assert.equal(found.kind, expected.kind);
	assert.deepEqual(Object.keys(found), ['article', 'text', 'header', 'kind']);
}

test('a docs page: the text is the named element inside the article, the title header inside the text', () => {
	const { doc, article, text, header } = docsPage(fakeWindow());
	assertRoots(findRoots(doc), { article, text, header, kind: 'doc' });
});

test('a blog post: the text is the post\'s own, the title header stands before it', () => {
	const { doc, article, text, header } = blogPage(fakeWindow());
	assertRoots(findRoots(doc), { article, text, header, kind: 'post' });
});

test('a standalone page: the article itself is the text', () => {
	const { doc, article, header } = mdxPage(fakeWindow());
	assertRoots(findRoots(doc), { article, text: article, header, kind: 'page' });
});

test('a page without an article the edition can work on has no roots', () => {
	const bare = fakeWindow();
	assertSame(findRoots(bare.document), null, 'no article at all');

	const list = fakeWindow();
	list.document.documentElement.setAttribute('class', 'blog-wrapper blog-list-page');
	list.document.body.appendChild(h(list.document, 'article', {}, h(list.document, 'div', { class: 'markdown' }, 'A post in a list')));
	assertSame(findRoots(list.document), null, 'a list of posts is not a post');

	const app = fakeWindow();
	app.document.body.appendChild(h(app.document, 'article', {}, 'An app'));
	assertSame(findRoots(app.document), null, 'an article that is no docs page, post or standalone page');

	const headless = docsPage(fakeWindow());
	headless.header.parentNode.removeChild(headless.header);
	assertSame(findRoots(headless.doc).header, null, 'a page without a title header still has roots');
});

test('React has the page once the mark says true, or where there is no mark at all', async () => {
	const win = fakeWindow();
	const html = win.document.documentElement;
	assert.equal(isHydrated(win.document), true, 'no mark: nothing to wait for');
	for (const state of ['false', '', 'maybe']) {
		html.setAttribute('data-has-hydrated', state);
		assert.equal(isHydrated(win.document), false, JSON.stringify(state));
	}
	let done = false;
	const waiting = whenHydrated(win.document, win).then(() => { done = true; });
	html.setAttribute('data-other', 'x');
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(done, false, 'another attribute changing is not the mark');
	html.setAttribute('data-has-hydrated', 'true');
	await waiting;
	assert.equal(done, true);
	assert.equal(html.watchers.length, 0, 'the watch is over once the page is there');
	await whenHydrated(win.document, win);
});

test('the counts tell what the text holds', () => {
	const win = fakeWindow();
	const { doc, text, first } = docsPage(win);
	const roots = findRoots(doc);
	assert.deepEqual(describePage(roots, win), {
		details: 1, tabs: 0, tabLabels: [], code: 1, animations: 0, documents: 0, editors: 0, videos: 0, grids: 0, cited: 0, links: 1, sections: 2, subsections: 1,
	});
	const tab = (label) => h(doc, 'li', { role: 'tab', class: 'tabs__item' }, label);
	const tabs = (...labels) => h(doc, 'div', { class: 'tabs-container' }, h(doc, 'ul', { role: 'tablist', class: 'tabs' }, labels.map(tab)), h(doc, 'div', {}, labels.map(() => h(doc, 'div', { role: 'tabpanel' }, 'panel'))));
	text.insertBefore(tabs('Question', 'Answer'), first);
	text.insertBefore(tabs('Question', 'Answer', 'Hint'), first);
	text.insertBefore(h(doc, 'img', { src: '/img/loop.gif' }), first);
	text.insertBefore(h(doc, 'img', { src: '/img/still.png' }), first);
	// (a speck that counts readers is a GIF nobody looks at: no animation)
	text.insertBefore(Object.assign(h(doc, 'img', { src: '/img/counter.gif' }), { naturalWidth: 1, naturalHeight: 1 }), first);
	text.insertBefore(h(doc, 'img', { src: 'https://elsewhere.test/counter.gif', width: '1', height: '1' }), first);
	text.insertBefore(h(doc, 'video', { src: '/v.mp4' }), first);
	// (a player's box is one video, empty or with its frame in it; a player of a sound is none)
	text.insertBefore(h(doc, 'div', { class: 'react-player' }), first);
	text.insertBefore(h(doc, 'div', { class: 'react-player' }, h(doc, 'iframe', { src: 'https://www.youtube.com/embed/abcdefghijk' })), first);
	text.insertBefore(h(doc, 'div', { class: 'react-player' }, h(doc, 'audio', { src: '/a.mp3' })), first);
	text.insertBefore(h(doc, 'a', { href: 'https://site.test/docs/other' }, 'an inside link'), first);
	const more = describePage(roots, win);
	assert.equal(more.tabs, 2);
	assert.deepEqual(more.tabLabels, [{ label: 'Question', count: 2 }, { label: 'Answer', count: 2 }, { label: 'Hint', count: 1 }]);
	assert.equal(more.animations, 1);
	assert.equal(more.videos, 3, 'the film, the empty player and the player with its frame');
	assert.equal(more.links, 1, 'a link to the site itself is not an outside link');
});

test('a GIF its author hides is no animation; one in something shut is: whether that opens is the reader\'s choice', () => {
	const { doc } = docsPage(fakeWindow());
	const film = (attributes = {}) => Object.assign(h(doc, 'img', { src: '/img/film.gif', ...attributes }), { complete: true, naturalWidth: 300, naturalHeight: 100 });
	for (const attributes of [{ hidden: '' }, { style: 'display: none' }, { style: 'visibility: hidden' }]) assert.equal(isAnimation(film(attributes)), false, JSON.stringify(attributes));
	for (const attributes of [{}, { style: 'display: block' }, { style: 'visibility: visible' }]) assert.equal(isAnimation(film(attributes)), true, JSON.stringify(attributes));
	const inside = [film(), film(), film()];
	h(doc, 'div', { role: 'tabpanel', hidden: '' }, inside[0]);
	h(doc, 'details', {}, h(doc, 'summary', {}, 'Shut'), h(doc, 'div', { style: 'display: none' }, inside[1]));
	h(doc, 'div', { style: 'height: 0px; overflow: hidden' }, inside[2]);
	assert.deepEqual(inside.map(isAnimation), [true, true, true]);
});

test('what is known of a picture\'s file adds up: a look that finds nothing takes nothing back, and another document knows nothing of it', () => {
	const { doc } = docsPage(fakeWindow());
	const picture = (where, name) => h(where, 'img', { src: `https://elsewhere.test/${name}.gif` });
	const say = (where, name) => [isShownGif(picture(where, name)), isAnimation(picture(where, name))];
	const note = (name, what) => noteFile(doc, sourceOf(picture(doc, name)), what);
	assert.deepEqual(say(doc, 'chart'), [true, true], 'nobody has looked: it may move');
	note('chart', { frames: 1 });
	note('chart', { width: 300, height: 100 });
	note('chart', {});
	assert.deepEqual(say(doc, 'chart'), [true, false], 'a picture of one frame');
	note('counter', { width: 1, height: 1 });
	note('counter', { width: 0, height: 0, frames: 20 });
	assert.deepEqual(say(doc, 'counter'), [false, false], 'a speck');
	assert.deepEqual(say(doc, 'film'), [true, true]);
	const { doc: other } = docsPage(fakeWindow());
	assert.deepEqual(['chart', 'counter'].map((name) => say(other, name)), [[true, true], [true, true]]);
});

test('nodes the engine made are not counted, so the counts are the same with the edition on', () => {
	const win = fakeWindow();
	const { doc, text, first } = docsPage(win);
	const roots = findRoots(doc);
	const before = describePage(roots, win);
	text.insertBefore(h(doc, 'details', { [MADE]: '' }, h(doc, 'summary', {}, 'made')), first);
	text.insertBefore(h(doc, 'div', { class: 'pe-contents' }, h(doc, 'h2', {}, 'Contents'), h(doc, 'a', { href: 'https://elsewhere.test/y' }, 'x')), first);
	assert.deepEqual(describePage(roots, win), before);
});

test('a node is the engine\'s own when it, or one around it, carries the mark or a pe- class', () => {
	const { doc } = docsPage(fakeWindow());
	const made = h(doc, 'figure', { [MADE]: '' }, h(doc, 'img', {}));
	const classed = h(doc, 'div', { class: 'note pe-panel' }, h(doc, 'button', {}, 'x'));
	const page = h(doc, 'div', { class: 'type-pe-like shape' }, h(doc, 'p', {}, 'x'));
	assert.equal(isOurs(made), true);
	assert.equal(isOurs(made.querySelector('img')), true);
	assert.equal(isOurs(classed), true);
	assert.equal(isOurs(classed.querySelector('button')), true);
	assert.equal(isOurs(page), false, 'pe- inside a class name is no mark');
	assert.equal(isOurs(page.querySelector('p')), false);
	assert.equal(isOurs(null), false);
});

test('two page records are the same page view when address and kind agree', () => {
	const page = { kind: 'doc', permalink: '/docs/a', title: 'A' };
	assert.equal(samePage(page, { ...page, title: 'A, renamed' }), true);
	assert.equal(samePage(page, { ...page, permalink: '/docs/b' }), false);
	assert.equal(samePage(page, { ...page, kind: 'page' }), false);
	assert.equal(samePage(page, null), false);
	assert.equal(samePage(null, null), false);
});

test('the fingerprint is the same for the same page, differs when something is left behind, and leaves the engine\'s own nodes out', () => {
	const { doc, html, article, text } = docsPage(fakeWindow());
	const roots = findRoots(doc);
	const before = fingerprint(doc, roots);
	assert.deepEqual(fingerprintDifference(before, fingerprint(doc, roots)), []);

	const panel = h(doc, 'div', { class: 'pe-panel' }, h(doc, 'button', {}, 'Print'));
	doc.body.appendChild(panel);
	const made = h(doc, 'p', { [MADE]: '' }, h(doc, 'span', {}, ''));
	text.appendChild(made);
	assert.deepEqual(fingerprintDifference(before, fingerprint(doc, roots)), [], 'the engine\'s own nodes are no difference');
	doc.body.removeChild(panel);
	text.removeChild(made);

	doc.head.appendChild(h(doc, 'link', { rel: 'prefetch', href: '/assets/js/next-page.js' }));
	assert.deepEqual(fingerprintDifference(before, fingerprint(doc, roots)), [], 'what the site adds to the head while a reader looks is nobody\'s leftover');
	const stray = h(doc, 'div', {}, 'left outside the article');
	doc.body.appendChild(stray);
	assert.deepEqual(fingerprintDifference(before, fingerprint(doc, roots)), ['elements'], 'an unmarked element anywhere in the body is one');
	doc.body.removeChild(stray);

	html.setAttribute('data-left', '');
	assert.deepEqual(fingerprintDifference(before, fingerprint(doc, roots)), ['html']);
	html.removeAttribute('data-left');
	article.setAttribute('class', 'changed');
	text.appendChild(h(doc, 'p', {}, 'left behind'));
	doc.title = 'Another title';
	assert.deepEqual(fingerprintDifference(before, fingerprint(doc, roots)), ['elements', 'text', 'article', 'title']);
});
