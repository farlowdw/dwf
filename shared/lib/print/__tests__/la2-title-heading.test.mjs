/**
 * la2-title-heading.test.mjs: attacks on the main heading right under the title block since it is asked for by its mark
 * only (../furniture/neighbours.js, css/print/_headings.scss). The stylesheet used to say the same for the heading that
 * is the next element after the title block's line or notice, with the print button between them or not. Here many
 * made-up pages are dressed by the furniture itself, and every heading that rule reached must carry the mark, also where
 * a site has switched the marks off: the title block says it by itself then (../furniture/title.js).
 *
 * HOW TO CHANGE IT
 *   One more thing that may stand before the first heading: one entry in BEFORE.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import contents from '../furniture/contents.js';
import { markNeighbours, NEAR, prints, seeNeighbours } from '../furniture/neighbours.js';
import numbering from '../furniture/numbering.js';
import title from '../furniture/title.js';
import { runApply } from '../registry.js';
import { blogPage, docsPage, h, pageText } from './fakeDom.mjs';
import { furnitureView } from './furniturePage.mjs';

/** A partial of the print stylesheet, its comments left out. */
const sheet = (name) => readFileSync(new URL(`../../../css/print/${name}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The pieces that make the title block, the contents list and the marks. */
const FURNITURE = [numbering, title, contents, seeNeighbours, markNeighbours];

/** What a page may have before its first main heading: things that print and things that do not. */
const BEFORE = {
	button: (doc) => h(doc, 'div', { class: 'pe-print-btn', hidden: '' }, 'a button'),
	widget: (doc) => h(doc, 'div', { hidden: '' }, 'words of the screen'),
	anchor: (doc) => h(doc, 'a', { id: 'here' }),
	space: (doc) => doc.createTextNode('\n'),
	rule: (doc) => h(doc, 'hr'),
	spacer: (doc) => h(doc, 'br'),
	words: (doc) => h(doc, 'p', {}, 'Words.'),
	part: (doc) => h(doc, 'h3', {}, 'A part'),
};

/** Numbers that come out the same on every run. */
function chance(seed) {
	let state = seed;
	return () => {
		state = (state * 1103515245 + 12345) % 2147483648;
		return state / 2147483648;
	};
}

/** A page of the given blocks alone, laid out: what is hidden, here or above it, and what holds nothing has no box. */
function laidOut(build, make, page = {}) {
	const view = furnitureView({
		make: (win) => {
			const parts = make(win);
			for (const block of parts.text.children) if (block !== parts.header) block.remove();
			return parts;
		},
		build,
		page,
		styles: (element) => ({ display: /^(span|a|b|br)$/.test(element.localName) ? 'inline' : 'block' }),
	});
	Object.defineProperties(Object.getPrototypeOf(view.text), {
		offsetWidth: { configurable: true, get: () => 600 },
		getBoundingClientRect: {
			configurable: true,
			value() {
				if (this.closest('[hidden]')) return { width: 0, height: 0 };
				return { width: this.localName === 'br' ? 0 : 600, height: this.textContent.trim() || this.localName === 'hr' ? 20 : 0 };
			},
		},
	});
	return view;
}

/** The headings the rule that is gone reached: the next element after the title block's line or notice, the print button passed over. */
function reached(view) {
	const top = (element) => element && element.matches('.pe-meta, .pe-notice');
	return view.text.querySelectorAll('h2').filter((heading) => {
		const before = heading.previousElementSibling;
		return top(before) || (before && before.matches('.pe-print-btn') && top(before.previousElementSibling));
	});
}

test('every heading the stylesheet found next to the title block has the mark, whatever else the page is', () => {
	const next = chance(20261222);
	const names = Object.keys(BEFORE);
	const tally = { pages: 0, reached: 0, marked: 0, further: 0 };
	for (let at = 0; at < 300; at += 1) {
		const first = Array.from({ length: Math.floor(next() * 4) }, () => names[Math.floor(next() * names.length)]);
		const sections = 1 + Math.floor(next() * 4);
		const options = { toc: next() < 0.5 ? 'on' : 'off', breaks: next() < 0.5 ? 'flow' : 'section', density: next() < 0.5 ? 'regular' : 'compact', footUrl: next() < 0.5, date: next() < 0.5 };
		const build = (doc) => [
			...first.map((name) => BEFORE[name](doc)),
			...Array.from({ length: sections }, (_, i) => [h(doc, 'h2', { id: `s${i}` }, `Section ${i}`), next() < 0.8 ? h(doc, 'p', {}, 'Words.') : null].filter(Boolean)).flat(),
		];
		const view = laidOut(build, next() < 0.7 ? docsPage : blogPage, { unlisted: next() < 0.3 });
		const before = pageText(view.doc);
		const ctx = view.contextFor(options);
		for (const piece of FURNITURE) piece.apply(ctx);
		const says = `${JSON.stringify(options)} ${first.join(' ')}`;
		const found = reached(view);
		const marked = view.text.querySelectorAll(`h2[${NEAR.after}="title"], h2[${NEAR.after}="nothing"]`);
		tally.pages += 1;
		tally.reached += found.length;
		tally.marked += marked.length;
		for (const heading of found) if (prints(heading)) assert.ok(marked.includes(heading), `not marked: ${says}`);
		assert.ok(marked.length <= 1, `one heading at most is the first: ${says}`);
		if (marked.length && !found.includes(marked[0])) tally.further += 1;
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before, says);
	}
	assert.ok(tally.reached > 30, `the made-up pages have the case (${JSON.stringify(tally)})`);
	assert.ok(tally.further > 30, `and the mark reaches further than the rule did (${JSON.stringify(tally)})`);
});

test('the mark says all the rule said: no rule above the heading, no space of its own, 4pt to the title block', () => {
	const rule = sheet('_headings.scss').split('}').find((one) => one.includes(`h2:is([${NEAR.after}='title'], [${NEAR.after}='nothing'])`));
	assert.match(rule, /border-top: 0;/);
	assert.match(rule, /padding-top: 0;/);
	assert.match(rule, /margin-top: 4pt !important;/);
	// (nothing later in the stylesheet asks for a heading by what stands next to it and gives a line or a space back)
	for (const name of ['_furniture.scss', '_page.scss', '_type.scss', '_boxes.scss', '_button.scss']) {
		assert.doesNotMatch(sheet(name), /\+ h2\b/, name);
	}
});

test('on a site that switches the marks off the heading under the title block still has no second rule', () => {
	const view = laidOut((doc) => [BEFORE.button(doc), h(doc, 'h2', { id: 'one' }, 'One'), h(doc, 'p', {}, 'Words.')], docsPage);
	const ctx = view.contextFor({ toc: 'off' });
	ctx.config = { ...ctx.config, forms: { neighbours: false } };
	runApply(ctx, { forms: [], fit: [], furniture: FURNITURE });
	assert.equal(reached(view).length, 1, 'the heading is the next element after the title block');
	const heading = view.doc.getElementById('one');
	const asked = /:is\(\.pe-meta, \.pe-notice\) \+ (?:\.pe-print-btn \+ )?h2/.test(sheet('_furniture.scss'));
	assert.ok(heading.hasAttribute(NEAR.after) || asked, 'neither a mark nor a rule takes its line away');
});
