/**
 * b5c-running.test.mjs: attacks on the one-line head and foot (../furniture/running.js: headWords(), footWords(),
 * fitted()): a site with a long name, an address whose last part alone is too long for its room, titles without a
 * space, titles that end their line on a sign, every room there is. The pen here reckons each character alike, as where
 * a browser gives none. Run with `node --test` on this file.
 *
 * The words are made up. The cases that showed a fault when they were written hold since the engine was cured of it.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import running, { describe } from '../furniture/running.js';
import { readMargins, textArea } from '../measure/constants.js';
import { normalize } from '../options.js';
import { furnitureView, retitle } from './furniturePage.mjs';

/** A character of the head's type and the foot's, in px, where no pen is there to ask (running.js: MEAN_WIDTH, WORDS_PX), and what the name is spaced out by. */
const CHARACTER = 0.5 * 8.8;
const SPACED = 0.1 * 8.8;

/** The length of the line on Letter, in px. */
const LINE = textArea(normalize({}, null, 'en-US'), readMargins(null, null)).w;

/** What stands in the head and the foot of a page with this title on a site of this name. */
function said({ name = 'Site', title = 'A made-up title', permalink = '/docs/sample', options = {} } = {}) {
	const view = retitle(furnitureView({ site: { title: name, url: 'https://site.test' }, page: { permalink } }), title);
	return describe(view.contextFor(options));
}

/** Px the texts of a line take, the name's letters spaced out. */
const across = ({ name = '', others = [] }) => name.length * (CHARACTER + SPACED) + others.reduce((sum, text) => sum + text.length * CHARACTER, 0);

test('whatever the title and the name, the words of the head keep to the line, with a gap between them', () => {
	const letters = 'abcdefghij klmno pq rstuvwxyz, abc: def; (gh) ijk. lmn - opq ';
	for (let many = 1; many <= 420; many += 7) for (const name of ['Site', 'A Made-up Name', 'A Name Of Some Thirty Letters X']) {
		const title = letters.repeat(8).slice(0, many).trim();
		const { topLeft, topRight } = said({ name, title });
		assert.ok(across({ name: topLeft, others: [topRight] }) + 24 <= LINE + 0.01, `${topLeft} | ${topRight}`);
		assert.ok(title.startsWith(topRight.replace(/\u2026$/, '')), 'what is kept is the title\'s beginning, as it is written');
		assert.ok(!/[\s,;:.([\u2013\u2014-]\u2026$/.test(topRight), topRight);
		if (!topRight.endsWith('\u2026')) assert.equal(topRight, title);
		const middle = said({ name, title, options: { pageNumbers: 'top-right' } });
		assert.ok(across({ others: [middle.topCenter] }) / 2 + Math.max(across({ name: middle.topLeft }), 48) + 24 <= LINE / 2 + 0.01, `centred: ${middle.topLeft} | ${middle.topCenter}`);
	}
});

test('a centred title beside a long name is left out, or keeps a word at least', () => {
	for (const letters of [40, 45, 50, 55, 60, 90]) {
		const name = 'Made Up Name '.repeat(9).slice(0, letters).trim();
		const { topCenter } = said({ name, title: 'A made-up title of about forty characters', options: { pageNumbers: 'top-right' } });
		assert.ok(topCenter === '' || topCenter.replace(/\u2026$/, '').length >= 'A made-up'.length, `a name of ${letters} letters: ${JSON.stringify(topCenter)}`);
	}
});

test('an address whose last part alone is too long gives up its folders before a letter of that part', () => {
	const name = 'a-made-up-name-of-a-page-that-is-rather-long-for-a-foot-of-one-line';
	const foot = said({ permalink: `/docs/a-first-folder/a-second-folder/${name}`, options: { pageNumbers: 'bottom-center' } }).bottomLeft;
	const kept = foot.replace(/\u2026$/, '').split('/').pop();
	assert.ok(name.startsWith(kept));
	const best = said({ permalink: `/${name}`, options: { pageNumbers: 'bottom-center' } }).bottomLeft.replace(/\u2026$/, '').split('/').pop();
	// (two characters for the folders' place, the sign and the stroke, and one where the cut falls after a hyphen, which is not left before the sign)
	assert.ok(kept.length >= best.length - 3, `${foot}: ${kept.length} of the name's ${name.length} characters, where the host and the name alone keep ${best.length}`);
});

test('the foot keeps clear of the number in every place, for addresses of every length', () => {
	for (const pageNumbers of ['bottom-right', 'bottom-center', 'top-right', 'off']) for (let many = 1; many < 220; many += 3) {
		const folder = 'abcdefghi/'.repeat(30).slice(0, many).replace(/\/$/, '');
		const { bottomLeft } = said({ permalink: `/docs/${folder}`, options: { pageNumbers } });
		const room = { 'bottom-right': LINE - 48 - 24, 'bottom-center': (LINE - 48) / 2 - 12 }[pageNumbers] || LINE;
		assert.ok(across({ others: [bottomLeft] }) <= room + 0.01, `${pageNumbers}: ${bottomLeft}`);
		assert.ok(bottomLeft.startsWith('site.test/'), 'the site is always named');
	}
});

test('the sheet and the preview say the same whatever the title, quotes and backslashes too', () => {
	for (const title of ['Say "x" \\ y', `${'word "quoted" '.repeat(30)}end`, 'x'.repeat(500), `${'\\'.repeat(300)}`]) for (const pageNumbers of ['bottom-right', 'top-right', 'bottom-center']) {
		const view = retitle(furnitureView(), title);
		const ctx = view.contextFor({ pageNumbers });
		running.apply(ctx);
		const rule = view.doc.head.querySelectorAll('style')[0].textContent;
		const box = pageNumbers === 'top-right' ? 'top-center' : 'top-right';
		const written = new RegExp(`@${box} \\{ content: "((?:[^"\\\\]|\\\\.)*)"`).exec(rule)[1].replace(/\\(.)/g, '$1');
		const told = describe(ctx);
		assert.equal(written, pageNumbers === 'top-right' ? told.topCenter : told.topRight);
	}
});
