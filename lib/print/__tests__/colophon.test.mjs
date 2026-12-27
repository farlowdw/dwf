/**
 * colophon.test.mjs: the closing lines (../furniture/colophon.js): what they hold, the date in
 * its own span or left out with its half of the sentence, where the sentence may break, the
 * stylesheet's rules that keep the block whole, and what closes the text. Run with `node --test`
 * on this file.
 *
 * HOW TO CHANGE IT
 *   A new part of the lines gets a case that reads them from the page. The words are
 *   furniturePage.mjs's, which show their slots. From which address the logo is printed once it
 *   was read for the codes is qr-mark.test.mjs's, with the title block's.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import colophon from '../furniture/colophon.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { furnitureView, markup, textOf, WORDS } from './furniturePage.mjs';

/** The date as the furniture writes it, today, in this process's language. */
const TODAY = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

test('the closing lines hold the mark, the title and the site, where and when the page was printed, and the copyright', () => {
	const view = furnitureView();
	const { doc } = view;
	doc.querySelector('nav').appendChild(h(doc, 'a', { class: 'navbar__brand' }, h(doc, 'div', { class: 'navbar__logo' }, h(doc, 'img', { src: '/img/logo.svg' }))));
	doc.querySelector('footer.footer').appendChild(h(doc, 'div', { class: 'footer__copyright' }, ' Copyright 2026 '));
	const before = pageText(doc);
	const ctx = view.contextFor({});
	colophon.apply(ctx);
	const lines = view.text.children[view.text.children.length - 1];
	assert.equal(markup(lines), '<div class="pe-colophon" data-pe-gen=""><img src="/img/logo.svg" alt=""></img><div><b>Sample</b> · Site<br></br>FROM <i><span class="pe-addr">site.test/<wbr></wbr>docs/<wbr></wbr>sample</span></i> ON '
		+ `<span class="pe-date">${TODAY}</span>. <span class="pe-colophon-rest">CHANGED.</span><br></br>Copyright 2026</div></div>`);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('with the date left out the sentence is the one without a date, not half of the other', () => {
	const view = furnitureView();
	colophon.apply(view.contextFor({ date: 'off' }));
	const lines = view.text.querySelector('.pe-colophon');
	assertSame(lines.querySelector('.pe-date'), null);
	assert.equal(markup(lines.querySelector('div')), '<div><b>Sample</b> · Site<br></br>FROM <i><span class="pe-addr">site.test/<wbr></wbr>docs/<wbr></wbr>sample</span></i>. <span class="pe-colophon-rest">CHANGED.</span></div>');
	assertSame(lines.querySelector('img'), null, 'no logo: no mark');
});

test('the words after the sentence\'s last slot are one piece, whatever a site\'s sentence says; a sentence that ends there has none', () => {
	const rest = (sentence) => {
		const view = furnitureView({ words: { ...WORDS, paperColophonNoDate: sentence } });
		colophon.apply(view.contextFor({ date: 'off' }));
		const lines = view.text.querySelector('.pe-colophon div');
		const piece = lines.querySelector('.pe-colophon-rest');
		return [textOf(lines).replace('Sample · Site', '').replace('site.test/docs/sample', '{url}'), piece ? textOf(piece) : null];
	};
	assert.deepEqual(rest('FROM {url}. ONE. TWO.'), ['FROM {url}. ONE. TWO.', 'ONE. TWO.']);
	assert.deepEqual(rest('FROM {url} \u2013 (ONE)'), ['FROM {url} \u2013 (ONE)', '(ONE)'], 'the marks before the words stay with the slot');
	assert.deepEqual(rest('FROM {url} AGAIN'), ['FROM {url} AGAIN', 'AGAIN']);
	assert.deepEqual(rest('FROM {url}.'), ['FROM {url}.', null]);
	assert.deepEqual(rest('FROM {url}'), ['FROM {url}', null]);
	assert.deepEqual(rest('NO SLOT. TWO.'), ['NO SLOT. TWO.', null]);
});

test('the stylesheet keeps the block whole: its picture and its lines are two boxes on one line, as wide together as the text', () => {
	const css = readFileSync(new URL('../../../css/print/_furniture.scss', import.meta.url), 'utf8');
	const rule = (selector) => new RegExp(`html\\[data-pe\\] ${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`, 'g');
	const all = (selector) => Array.from(css.matchAll(rule(selector)), (match) => match[1]).join(' ');
	assert.match(all('.pe-colophon'), /break-inside: avoid;/);
	assert.match(all('.pe-colophon'), /break-before: avoid;/);
	assert.match(all('.pe-colophon'), /white-space: nowrap;/);
	assert.doesNotMatch(all('.pe-colophon'), /display:/, 'a flex row is cut between its lines when it does not fit');
	const picture = all('.pe-colophon > img');
	const lines = all('.pe-colophon > div');
	assert.match(picture, /display: inline-block; vertical-align: top;/);
	assert.match(lines, /display: inline-block; vertical-align: top;/);
	assert.match(lines, /white-space: normal;/);
	const [, size] = /width: ([0-9.]+)pt;/.exec(picture);
	const [, gap] = /margin: 1pt ([0-9.]+)pt 0 0;/.exec(picture);
	assert.equal(/width: calc\(100% - ([0-9.]+)pt\);/.exec(lines)[1], String(Number(size) + Number(gap)));
	assert.match(all('.pe-colophon > div:only-child'), /width: 100%;/, 'a site without a logo');
	assert.match(all('.pe-colophon .pe-colophon-rest'), /display: inline-block; max-width: 100%;/);
});

test('a document that ends the text is marked, past the rules, breaks, empty and hidden blocks and the end matter after it', () => {
	const hidden = new Set();
	const view = furnitureView({
		build: (doc) => {
			const gone = h(doc, 'div', {}, 'shown on screen only');
			hidden.add(gone);
			return [
				h(doc, 'div', { class: 'pe-doc' }, h(doc, 'img', { src: '/a.png' })),
				h(doc, 'hr'),
				h(doc, 'div', {}, '  '),
				gone,
				h(doc, 'br'),
				h(doc, 'section', { class: 'pe-end' }, 'REFERENCES'),
			];
		},
		styles: (element) => (hidden.has(element) ? { display: 'none' } : {}),
	});
	const ctx = view.contextFor({});
	colophon.apply(ctx);
	const [paperDoc, rule] = view.text.querySelectorAll('.pe-doc, hr');
	assert.equal(paperDoc.hasAttribute('data-pe-last'), true);
	assert.equal(rule.hasAttribute('data-pe-off'), true);
	assert.equal(view.text.querySelector('br').hasAttribute('data-pe-off'), true);
	assert.deepEqual(view.text.querySelectorAll('[data-pe-closes]').map((block) => block.getAttribute('class')), ['pe-end'], 'the colophon stands under the end matter');
	assert.deepEqual(colophon.facts(ctx), { last: true });
});

test('a text that ends in words marks the block the colophon stands under, and nothing else', () => {
	const view = furnitureView({ build: (doc) => [h(doc, 'p', { id: 'end' }, 'Its last words.'), h(doc, 'hr'), h(doc, 'div', {}, ' ')] });
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	colophon.apply(ctx);
	assertSame(view.text.querySelector('[data-pe-last]'), null);
	assert.deepEqual(view.text.querySelectorAll('[data-pe-closes]').map((block) => block.id), ['end']);
	assert.deepEqual(colophon.facts(ctx), { last: false });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the block above the colophon gives its own space below to the colophon\'s, so that the points taken there are gained', () => {
	const css = readFileSync(new URL('../../../css/print/_furniture.scss', import.meta.url), 'utf8');
	assert.match(css, /html\[data-pe\] \.theme-doc-markdown > \[data-pe-closes\] \{ margin-bottom: 0 !important; \}/);
});
