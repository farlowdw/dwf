/**
 * rules.test.js — which pages are printable (../rules.js): docs of every instance and blog posts on unless
 * listed, standalone pages only when written in MDX and listed, a docs instance left out by its plugin id,
 * the switch, and the matching of list entries. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT  A new rule in rules.js gets its case here, beside the kind it is about.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { KIND, LIST_OF_KIND, PAGE_TYPE, isPrintable, listed, normalisePath, readSettings } from '../rules.js';

const doc = (permalink, pluginId = 'default') => ({ kind: KIND.doc, permalink, pluginId, unlisted: false });
const post = (permalink) => ({ kind: KIND.post, permalink, pluginId: 'default', unlisted: false });
const page = (permalink, pageType = PAGE_TYPE.mdx) => ({ kind: KIND.page, permalink, pluginId: 'default', unlisted: false, pageType });

test('with no lists: every doc and post prints, no standalone page does', () => {
	const settings = readSettings({});
	assert.equal(isPrintable(doc('/docs/intro'), settings), true);
	assert.equal(isPrintable(doc('/lab-versioned/alpha', 'lab-versioned'), settings), true, 'a second docs instance');
	assert.equal(isPrintable(post('/blog/2026/12/14/print-lab'), settings), true);
	assert.equal(isPrintable(page('/about'), settings), false, 'a standalone page needs the permission list');
});

test('a listed doc or post is left alone, with or without a trailing slash on either side', () => {
	const settings = readSettings({ forbiddenPrintDocPaths: ['/docs/intro', '/docs/admonitions/'], forbiddenPrintBlogPaths: ['/blog/one'] });
	assert.equal(isPrintable(doc('/docs/intro'), settings), false);
	assert.equal(isPrintable(doc('/docs/intro/'), settings), false);
	assert.equal(isPrintable(doc('/docs/admonitions'), settings), false);
	assert.equal(isPrintable(doc('/docs/other'), settings), true);
	assert.equal(isPrintable(post('/blog/one/'), settings), false);
	assert.equal(isPrintable(post('/blog/two'), settings), true);
});

test('each list governs its own kind only', () => {
	const settings = readSettings({ forbiddenPrintDocPaths: ['/same'], forbiddenPrintBlogPaths: [], allowedPrintPagePaths: [] });
	assert.equal(isPrintable(doc('/same'), settings), false);
	assert.equal(isPrintable(post('/same'), settings), true, 'the docs list says nothing about posts');
});

test('a docs instance named in excludeDocsPlugins is left out whole; other instances are not', () => {
	const settings = readSettings({}, ['lab-versioned']);
	assert.equal(isPrintable(doc('/lab-versioned/alpha', 'lab-versioned'), settings), false);
	assert.equal(isPrintable(doc('/docs/intro', 'default'), settings), true);
});

test('a standalone page prints only when written in MDX and listed', () => {
	const settings = readSettings({ allowedPrintPagePaths: ['/print-lab-page', '/resume'] });
	assert.equal(isPrintable(page('/print-lab-page'), settings), true);
	assert.equal(isPrintable(page('/print-lab-page/'), settings), true);
	assert.equal(isPrintable(page('/about'), settings), false, 'not listed');
	assert.equal(isPrintable(page('/resume', PAGE_TYPE.jsx), settings), false, 'a React page never prints, listed or not');
});

test('printEnabled: false turns every page off; a missing printEnabled counts as on', () => {
	const off = readSettings({ printEnabled: false, allowedPrintPagePaths: ['/print-lab-page'] });
	assert.equal(isPrintable(doc('/docs/intro'), off), false);
	assert.equal(isPrintable(post('/blog/one'), off), false);
	assert.equal(isPrintable(page('/print-lab-page'), off), false);
	assert.equal(readSettings({}).printEnabled, true);
	assert.equal(isPrintable(doc('/docs/intro'), {}), true, 'settings with every key missing');
});

test('unlisted pages print like any other (the engine marks them)', () => {
	assert.equal(isPrintable({ ...doc('/docs/hidden'), unlisted: true }, readSettings({})), true);
});

test('no page, or a kind the rules do not know, is never printable', () => {
	assert.equal(isPrintable(null, readSettings({})), false);
	assert.equal(isPrintable({ kind: 'tags', permalink: '/docs/tags' }, readSettings({})), false);
});

test('matching: one address per entry, no wildcards, the root stays itself', () => {
	assert.equal(listed(['/docs/*'], '/docs/intro'), false, 'no wildcards');
	assert.equal(listed(['/docs'], '/docs/intro'), false, 'no prefixes');
	assert.equal(listed(undefined, '/docs/intro'), false, 'a missing list is empty');
	assert.equal(normalisePath('/'), '/');
	assert.equal(normalisePath('/docs/intro//'), '/docs/intro');
});

test('readSettings fills every default and keeps the option it is given', () => {
	assert.deepEqual(readSettings(), {
		printEnabled: true,
		forbiddenPrintDocPaths: [],
		forbiddenPrintBlogPaths: [],
		allowedPrintPagePaths: [],
		excludeDocsPlugins: [],
	});
	assert.deepEqual(Object.values(LIST_OF_KIND).sort(), ['allowedPrintPagePaths', 'forbiddenPrintBlogPaths', 'forbiddenPrintDocPaths']);
});
