/**
 * running.test.mjs: the sheet and its margins (../furniture/running.js): the @page rules (size,
 * margins, the dark sheet, the corner boxes, the head and foot the reader chose), the dark sheet
 * in Firefox, room for margin notes, describe() for the preview, and the preview's own copy of the
 * head's and the foot's distances. Run with `node --test` on this file. What Chrome prints from these rules is proved with PDFs (see the maintainer's notes).
 *
 * HOW TO CHANGE IT
 *   A new box or a new choice of the head and foot gets a case for describe() and one for the
 *   rule's text.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import running, { describe } from '../furniture/running.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { furnitureView, retitle } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** The style elements the edition added to the document's head. */
const stylesOf = (view) => view.doc.head.querySelectorAll('style');

/** The margin boxes of a rule's text, by name, each with its declarations. */
function boxesOf(rule) {
	const out = {};
	for (const [, name, body] of rule.matchAll(/@([a-z-]+) \{ ([^{}]*) \}/g)) out[name] = body;
	return out;
}

const CORNERS = '@top-left-corner { content: ""; } @top-right-corner { content: ""; } @bottom-left-corner { content: ""; } @bottom-right-corner { content: ""; }';

test('the sheet\'s rule: the pinned paper, the measure\'s margins, the corners, the head and foot, the first sheet, the landscape sheet', () => {
	const view = furnitureView();
	const before = pageText(view.doc);
	const ctx = view.contextFor({ paper: 'letter' });
	running.apply(ctx);
	const styles = stylesOf(view);
	assert.equal(styles.length, 1, 'no Firefox block on the light tone');
	const rule = styles[0].textContent;
	assert.ok(rule.startsWith(`@page { size: letter; margin: 91.203125px 76.515625px 85.828125px 76.515625px; ${CORNERS} @top-left { content: "SITE"; white-space: nowrap; letter-spacing: 0.1em;  print-color-adjust: exact;`), rule);
	const boxes = boxesOf(rule.split('}@page')[0]);
	assert.equal(boxes['top-center'], undefined, 'no box between the two: each takes the room its words need, and the rule runs across under both');
	assert.match(boxes['top-right'], /^content: "Sample"; .*font: 500 6\.6pt\/1 "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif; color: #6b7280; vertical-align: bottom;.*border-bottom: 0\.5pt solid #d7dbe2;$/);
	assert.match(boxes['bottom-left'], /^content: "site\.test\/docs\/sample"; .*font: 400 6\.6pt\/1 .*vertical-align: top; padding-top: 14pt;$/);
	assert.match(boxes['bottom-right'], /^content: counter\(page\) " \/ " counter\(pages\); white-space: nowrap; font-weight: 600; font-size: 7\.4pt; .*font: 600 7\.4pt\/6\.6pt /, 'on a line as high as the words\' (6.6pt/1): the number and the address stand on one baseline');
	assert.equal(boxes['bottom-center'], undefined);
	assert.ok(rule.endsWith(' }@page :first { @top-left { content: ""; border: 0; } @top-right { content: ""; border: 0; } }@page pe-land { size: letter landscape; }'), rule);
	assert.deepEqual(running.facts(ctx), { pinned: true, notes: false });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('on paper that is not pinned the rule names no size; A4 pinned is A4', () => {
	const loose = furnitureView();
	running.apply(loose.contextFor({ paper: 'a4', pin: 'off' }));
	const rule = stylesOf(loose)[0].textContent;
	assert.ok(rule.startsWith('@page { margin: 91.203125px 76.34375px 85.484375px 76.34375px; '), rule);
	assert.ok(rule.endsWith('@page pe-land { size: landscape; }'));
	const pinned = furnitureView();
	running.apply(pinned.contextFor({ paper: 'a4', pin: 'on' }));
	const a4 = stylesOf(pinned)[0].textContent;
	assert.ok(a4.startsWith('@page { size: A4; margin: 91.203125px 76.375px 86.34375px 76.375px; '), a4);
	assert.ok(a4.endsWith('@page pe-land { size: A4 landscape; }'));
});

test('margins set by the stylesheet\'s tokens are the ones the rule holds', () => {
	const view = furnitureView({ styles: (element) => (element.localName === 'html' ? { '--pe-margin-top': '1in', '--pe-margin-side': '0.5in', '--pe-margin-bottom': '0.75in' } : {}) });
	running.apply(view.contextFor({ paper: 'letter' }));
	assert.match(stylesOf(view)[0].textContent, /^@page \{ size: letter; margin: 96px 48\.015625px 72\.03125px 48\.015625px; /);
});

test('on the dark tone the sheet is the stylesheet\'s dark colour, the inks are the dark ones, and Firefox gets its own block', () => {
	const view = furnitureView({ styles: (element) => (element.localName === 'html' ? { '--pe-sheet': ' #101418 ' } : {}) });
	running.apply(view.contextFor({ paper: 'letter', tone: 'dark' }));
	const [page, firefox] = stylesOf(view);
	assert.match(page.textContent, /^@page \{ size: letter; margin: [^;]+; background: #101418; @top-left-corner/);
	assert.match(page.textContent, /color: #8e97a5; vertical-align: bottom; padding-bottom: 8pt; margin-bottom: 9pt; border-bottom: 0\.5pt solid #2c3642;/);
	assert.equal(firefox.getAttribute('data-pe-measure-off'), '');
	assert.equal(firefox.textContent, '@supports (-moz-appearance: none) { @media print { @page { margin: 0; } html[data-pe] body::before { content: ""; position: fixed; inset: 0; background: #101418; z-index: -1; } '
		+ 'html[data-pe] article:not(.markdown *) { padding: 0.95in 0.8in 0.9in 0.8in !important; box-decoration-break: clone; } } }');
	const plain = furnitureView();
	running.apply(plain.contextFor({ tone: 'dark' }));
	assert.match(stylesOf(plain)[0].textContent, /background: #15181d; /, 'no colour from the stylesheet: the edition\'s own');
});

test('describe() gives each box\'s text for every choice of the head and foot, and the first sheet without the running head', () => {
	const view = furnitureView();
	const sheet = (options) => describe(view.contextFor(options));
	assert.deepEqual(sheet({}), {
		topLeft: 'SITE', topCenter: '', topRight: 'Sample', bottomLeft: 'site.test/docs/sample', bottomCenter: '', bottomRight: '{n} / {N}',
		first: { topLeft: '', topCenter: '', topRight: '', bottomLeft: 'site.test/docs/sample', bottomCenter: '', bottomRight: '{n} / {N}' },
	});
	assert.deepEqual(sheet({ pageNumbers: 'top-right' }), {
		topLeft: 'SITE', topCenter: 'Sample', topRight: '{n} / {N}', bottomLeft: 'site.test/docs/sample', bottomCenter: '', bottomRight: '',
		first: { topLeft: '', topCenter: '', topRight: '{n} / {N}', bottomLeft: 'site.test/docs/sample', bottomCenter: '', bottomRight: '' },
	});
	assert.deepEqual(sheet({ pageNumbers: 'bottom-center', headTitle: 'off', footUrl: 'off' }), {
		topLeft: '', topCenter: '', topRight: '', bottomLeft: '', bottomCenter: '{n} / {N}', bottomRight: '',
		first: { topLeft: '', topCenter: '', topRight: '', bottomLeft: '', bottomCenter: '{n} / {N}', bottomRight: '' },
	});
	assert.deepEqual(sheet({ heads: 'off' }).first, { topLeft: '', topCenter: '', topRight: '', bottomLeft: '', bottomCenter: '', bottomRight: '' });
});

test('every choice keeps a box on every edge: the corners stand in each rule, whatever is filled', () => {
	for (const pageNumbers of ['bottom-right', 'bottom-center', 'top-right', 'off']) {
		for (const headTitle of ['on', 'off']) {
			for (const footUrl of ['on', 'off']) {
				const view = furnitureView();
				running.apply(view.contextFor({ pageNumbers, headTitle, footUrl }));
				const rule = stylesOf(view)[0].textContent;
				const label = JSON.stringify({ pageNumbers, headTitle, footUrl });
				assert.ok(rule.includes(CORNERS), label);
				const boxes = boxesOf(rule.split('}@page')[0]);
				assert.equal('top-left' in boxes, headTitle === 'on', label);
				assert.equal('bottom-left' in boxes, footUrl === 'on', label);
				assert.equal(/counter\(page\)/.test(boxes[pageNumbers] || ''), pageNumbers !== 'off', label);
				assert.equal(rule.includes('@page :first'), headTitle === 'on', label);
				if (pageNumbers === 'top-right' && headTitle === 'off') assert.doesNotMatch(boxes['top-right'], /border-bottom/, `${label}: a number alone at the top has no rule`);
			}
		}
	}
});

test('margin notes get room in the left margin, and the boxes on the left are moved back over the text', () => {
	const view = furnitureView({ build: (doc) => h(doc, 'div', { class: 'page-mark' }, h(doc, 'span', { class: 'page-mark__label' }, 'p. 4')) });
	const ctx = view.contextFor({ paper: 'letter', pageNumbers: 'top-right' });
	running.apply(ctx);
	assert.equal(view.html.hasAttribute('data-pe-notes'), true);
	const rule = stylesOf(view)[0].textContent;
	assert.match(rule, /margin: 91\.203125px 76\.515625px 85\.828125px 28\.515625px; /);
	const boxes = boxesOf(rule.split('}@page')[0]);
	assert.match(boxes['top-left'], / margin-left: 0\.5in;$/);
	assert.match(boxes['top-center'], / padding-left: 0\.5in;$/, 'a centred box with text: inside it, or the head\'s rule, which is each box\'s own edge, would stop for as much');
	assert.doesNotMatch(boxes['top-right'], /margin-left/);
	assert.match(boxes['bottom-left'], / margin-left: 0\.5in;$/);
	assert.deepEqual(running.facts(ctx), { pinned: true, notes: true });
	ctx.ledger.restore();
	assert.equal(view.html.hasAttribute('data-pe-notes'), false);
	assertSame(view.doc.head.querySelector('style'), null);
});

test('the preview draws the head and the foot as far from the text area as the sheet has them', () => {
	const view = furnitureView();
	running.apply(view.contextFor({ paper: 'letter' }));
	const boxes = boxesOf(stylesOf(view)[0].textContent.split('}@page')[0]);
	const css = readFileSync(new URL('../../../css/print/_preview.scss', import.meta.url), 'utf8');
	const rule = (selector) => Array.from(css.matchAll(new RegExp(`\\n${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'g')), (match) => match[1]).join(' ');
	const [, foot] = /padding-top: ([0-9.]+pt);/.exec(boxes['bottom-left']);
	assert.equal(/padding-top: ([0-9.]+pt);/.exec(rule('.pe-preview-foot'))[1], foot);
	assert.equal(/padding-top: ([0-9.]+pt);/.exec(boxes['bottom-right'])[1], foot, 'the number stands on the address\'s line');
	const [, head] = /margin-bottom: ([0-9.]+pt);/.exec(boxes['top-left']);
	assert.equal(/padding-bottom: ([0-9.]+pt);/.exec(rule('.pe-preview-head'))[1], head);
});

/** A title of 160 characters, as one of the lab's pages has it. */
const LONG_TITLE = 'Made up: a page title of about one hundred and sixty characters that is long on purpose, so that it cannot stand on one line beside the name, and must be cut to';

test('the running head is one line: a title too long for it is cut at a word, on the sheet and in the preview alike', () => {
	const headOf = (title, options = {}, pen = null) => {
		const view = retitle(furnitureView(), title);
		if (pen) {
			const make = view.doc.createElement;
			view.doc.createElement = (tag) => Object.assign(make.call(view.doc, tag), tag === 'canvas' ? { getContext: () => pen } : {});
		}
		const ctx = view.contextFor(options);
		running.apply(ctx);
		return { said: describe(ctx), boxes: boxesOf(stylesOf(view)[0].textContent.split('}@page')[0]) };
	};
	const { said, boxes } = headOf(LONG_TITLE);
	assert.match(said.topRight, /\w\u2026$/, 'the sign of a cut, right after a word');
	const kept = said.topRight.slice(0, -1);
	assert.ok(LONG_TITLE.startsWith(kept) && /^\W/.test(LONG_TITLE.slice(kept.length)), kept);
	assert.ok(kept.length > 100, 'the whole line but the site\'s name is the title\'s: a page\'s own titles are not cut (the longest has 89 characters)');
	assert.ok(boxes['top-right'].startsWith(`content: "${said.topRight}"; `), 'the sheet says what the preview says');
	for (const box of ['top-left', 'top-right']) assert.match(boxes[box], / white-space: nowrap;/, box);
	assert.equal(headOf('x '.repeat(44).trim()).said.topRight, 'x '.repeat(44).trim());
	// (centred between the name and the number, it has the line less twice the wider of the two)
	const centred = headOf(LONG_TITLE, { pageNumbers: 'top-right' });
	assert.ok(centred.said.topCenter.endsWith('\u2026') && centred.said.topCenter.length < said.topRight.length);
	assert.match(centred.boxes['top-center'], / white-space: nowrap;/);
	// (measured with the browser's own pen where there is one: letters twice as wide as those reckoned with above)
	const wide = headOf(LONG_TITLE, {}, { measureText: (text) => ({ width: text.length * 8.8 }) });
	assert.ok(wide.said.topRight.length < 0.6 * said.topRight.length, wide.said.topRight);
	// a comma or a colon before the sign goes; a word without an end is cut in the word
	const words = (many) => headOf(`${'word '.repeat(many)}last, and more words than the line can hold, one after the other, on and on, up to the end of it all`).said.topRight;
	for (let many = 10; many < 26; many += 1) assert.match(words(many), /\w\u2026$/);
	assert.match(headOf('x'.repeat(400)).said.topRight, /^x{60,}\u2026$/);
});

test('the running foot is one line: an address too long for its room loses its first folders, never its page\'s name', () => {
	const footOf = (permalink, options = {}) => {
		const view = furnitureView({ site: { url: 'https://site.test' }, page: { permalink } });
		const ctx = view.contextFor(options);
		running.apply(ctx);
		const boxes = boxesOf(stylesOf(view)[0].textContent.split('}@page')[0]);
		const said = describe(ctx).bottomLeft;
		assert.ok(boxes['bottom-left'].startsWith(`content: "${said}"; white-space: nowrap;`), 'the sheet says what the preview says');
		return { said, boxes };
	};
	const long = '/docs/noteworthy-courses/a-whole-course/the-first-of-its-many-chapters';
	assert.equal(footOf(long).said, `site.test${long}`, 'the number at the right: there is room for all of it');
	// (seen on a public page with the number in the middle: the address on two lines, and "1 /" over "1")
	const middle = footOf(long, { pageNumbers: 'bottom-center' });
	assert.equal(middle.said, 'site.test/\u2026/a-whole-course/the-first-of-its-many-chapters');
	assert.match(middle.boxes['bottom-center'], /white-space: nowrap;/);
	assert.equal(footOf('/docs/sample', { pageNumbers: 'bottom-center' }).said, 'site.test/docs/sample');
	// (a name longer than the line is cut itself, behind the host alone: its folders go before any of its letters)
	assert.match(footOf(`/docs/${'x'.repeat(300)}`, { pageNumbers: 'bottom-center' }).said, /^site\.test\/\u2026\/x+\u2026$/);
	assert.match(footOf(`/${'x'.repeat(300)}`, { pageNumbers: 'bottom-center' }).said, /^site\.test\/x+\u2026$/, 'and with no folder there is none to give up');
});

test('the preview\'s copy of the running head and foot keeps to one line too', () => {
	assert.match(rulesFor('.pe-preview-box'), /white-space: nowrap; line-height: 6\.6pt;/);
});

test('a title with quotes and a backslash is written as a CSS string', () => {
	const view = retitle(furnitureView(), 'Say "hi" \\ bye');
	running.apply(view.contextFor({}));
	assert.ok(stylesOf(view)[0].textContent.includes('@top-right { content: "Say \\"hi\\" \\\\ bye";'));
});
