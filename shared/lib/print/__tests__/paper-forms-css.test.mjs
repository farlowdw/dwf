/**
 * paper-forms-css.test.mjs: the stylesheet of the paper forms (shared/css/print/_paper-forms.scss) where a
 * rule of it was there and did nothing, or did the wrong thing, on paper: the edition's own notes under a
 * document's page and under a data grid must outweigh the text's paragraph rules, being paragraphs; cards one under
 * the other have the space of any two blocks between them; a film's still is as high as its card; an editor that loads
 * while the edition is on is not printed under the listing made for its frame. Reads the partials as they are written;
 * no browser. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new note of the edition's that is a <p> is one more line in NOTES. The rules it is held against are read
 *   from _type.scss: every one whose selector ends in the text's own `p`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { runApply } from '../registry.js';
import editor from '../forms/editor.js';
import { said as winning } from './cascade.mjs';
import { h } from './fakeDom.mjs';
import { formsView, listsOf } from './formsPage.mjs';
import { rulesOf, said, weight } from './printCss.mjs';

/** The edition's own notes that are paragraphs, with the partial that dresses them. */
const NOTES = [['pe-doc-more', '_paper-forms.scss'], ['pe-grid-more', '_paper-forms.scss'], ['pe-tabs-more', '_dropdowns-tabs.scss']];

test('the edition\'s own notes outweigh the text\'s paragraph rules: their size, their leading and their room are what they say', () => {
	const paragraphs = rulesOf('_type.scss').filter(({ selector }) => /\sp$/.test(selector));
	const sized = paragraphs.filter((rule) => said(rule, 'font-size') || said(rule, 'line-height'));
	const spaced = paragraphs.filter((rule) => said(rule, 'margin'));
	assert.ok(sized.length > 0 && spaced.length > 0, 'the text gives its paragraphs a size and a margin');
	for (const [note, partial] of NOTES) {
		const dress = rulesOf(partial).find((rule) => new RegExp(`\\.${note}$`).test(rule.selector) && said(rule, 'font'));
		assert.ok(dress, note);
		for (const rule of [...sized, ...spaced]) assert.ok(weight(dress.selector) > weight(rule.selector), `${dress.selector} against ${rule.selector}`);
		assert.match(said(dress, 'font').value, /^400 7\.6pt\/1\.4/, `${note}: the size of a card's line`);
		assert.equal(said(dress, 'margin').insists, spaced.some((rule) => said(rule, 'margin').insists), `${note}: insists on its room where the text's rule does`);
	}
});

test('the line that names a document\'s pages left online stays with its page, but for the document that ends the text', () => {
	const rules = rulesOf('_paper-forms.scss').filter((rule) => /p\.pe-doc-more$/.test(rule.selector) && said(rule, 'break-before'));
	assert.deepEqual(rules.map((rule) => [rule.selector.includes('[data-pe-last]'), said(rule, 'break-before').value]), [[false, 'avoid'], [true, 'auto']]);
	assert.ok(weight(rules[1].selector) > weight(rules[0].selector));
});

test('a contents list of the author\'s is left out where the edition\'s own stands for it, and prints where it is what a dropdown or a tab holds', () => {
	// (an opened dropdown with nothing but such a list stood on the sheet empty: the theme hides the list on paper as well)
	const rules = rulesOf('_furniture.scss').filter((rule) => rule.selector.includes('tableOfContentsInline'));
	const hidden = rules.filter((rule) => (said(rule, 'display') || {}).value === 'none');
	assert.equal(hidden.length, 1);
	for (const box of ['details', '[role=\'tabpanel\']']) {
		assert.ok(hidden[0].selector.includes(`:not(${box} *)`), `not in ${box}`);
		const shown = rules.filter((rule) => rule.selector.includes(` ${box} `) && rule.selector.endsWith('> .table-of-contents'));
		assert.equal(shown.length, 1, box);
		assert.deepEqual(said(shown[0], 'display'), { value: 'block', insists: true }, 'the theme\'s rule for paper is undone');
	}
	assert.equal(said(hidden[0], 'display').insists, true);
	// (the theme sets every list in that box to the browser's own size, 16px at any size of the print: each level is the text's again)
	for (const box of ['details', '[role=\'tabpanel\']']) {
		const sized = rules.filter((rule) => rule.selector.includes(` ${box} `) && said(rule, 'font-size'));
		assert.equal(sized.length, 1, box);
		assert.ok(sized[0].selector.endsWith(' ul'), `${box}: every list of the box, at each level`);
		assert.deepEqual(said(sized[0], 'font-size'), { value: '1em', insists: true }, box);
	}
});

test('cards one under the other stand as far apart as any two blocks', () => {
	const rules = rulesOf('_paper-forms.scss');
	const nearer = rules.filter((rule) => /\.pe-(?:card|video)\b.*[+~]\s*\.pe-(?:card|video)$/.test(rule.selector) && /margin/.test(rule.body));
	assert.deepEqual(nearer.map((rule) => `${rule.selector} { ${rule.body.trim()} }`), [], 'no card is drawn nearer to the one over it');
	const card = rules.find((rule) => /\s\.pe-card$/.test(rule.selector) && said(rule, 'margin'));
	assert.equal(said(card, 'margin').value, '2pt 0 var(--pe-gap)', 'the space of the page, which is drawn in with it');
});

test('a note with its videos beside it flows as text does on paper, and a sheet may end between the two', () => {
	const rules = rulesOf('_paper-forms.scss');
	const note = rules.find((rule) => /\sarticle:has\(> \[data-pe-cards\]\)$/.test(rule.selector));
	assert.ok(note, 'the box around a box of cards');
	assert.equal(said(note, 'display').value, 'block', 'in a grid margins add up');
	const breaks = rules.filter((rule) => /\s\[data-pe-cards\]$/.test(rule.selector) && said(rule, 'break-before'));
	assert.deepEqual(breaks.map((rule) => [/article > /.test(rule.selector), said(rule, 'break-before').value]), [[false, 'avoid'], [true, 'auto']]);
	assert.ok(weight(breaks[1].selector) > weight(breaks[0].selector));
});

test('an item of a list that holds a film stays an item, with its number, and a cell a cell', () => {
	const rules = rulesOf('_paper-forms.scss');
	const stacked = rules.find((rule) => /\.theme-doc-markdown \[data-pe-cards\]$/.test(rule.selector));
	assert.deepEqual(said(stacked, 'display'), { value: 'block', insists: true }, 'any other box of cards is a block');
	for (const [tag, display] of [['li', 'list-item'], ['td', 'table-cell'], ['th', 'table-cell']]) {
		const own = rules.find((rule) => rule.selector.endsWith(` ${tag}[data-pe-cards]`));
		assert.ok(own, tag);
		assert.deepEqual(said(own, 'display'), { value: display, insists: true }, tag);
		assert.equal(said(own, 'break-before').value, 'auto', `${tag}: a list of films is not one piece`);
		assert.ok(weight(own.selector) > weight(stacked.selector), `${tag}: whichever rule comes last`);
	}
});

test('a film\'s still is as high as its card: at the least as the code beside it with its room, and more where the words need more', () => {
	const rules = rulesOf('_paper-forms.scss');
	const rule = (end) => rules.find(({ selector }) => selector.endsWith(end));
	assert.equal(said(rule(' .pe-video-poster'), 'height'), null, 'no height of its own, so that the card can stretch it');
	const [, over, under] = /^(\d+)pt \S+ (\d+)pt /.exec(said(rule('html[data-pe] .pe-online'), 'padding').value);
	const strut = rule(' .pe-video-poster::before');
	assert.ok(strut, 'something says how wide it is');
	assert.equal(said(strut, 'height').value, `calc(${said(rule(' .pe-online-qr svg'), 'height').value} + ${Number(over) + Number(under)}pt)`);
	assert.equal(said(strut, 'aspect-ratio').value, 'inherit', 'the film\'s shape, written on the box (forms/frame.js > mediaCard)');
	const picture = rule(' .pe-video-poster img');
	assert.deepEqual([said(picture, 'position').value, said(picture, 'height').value, said(picture, 'object-fit').value], ['absolute', '100%', 'cover']);
});

test('an editor that loads while the edition is on is off paper where the site puts it: right after the listing made for the frame it waited in', () => {
	// ("the site draws it in place of the frame it waited in, which is right after the listing that stands for that frame, and
	//  nothing has taken it off paper. It printed whole under its own listing, toolbar and all")
	let frame;
	let after;
	const view = formsView({
		build: (doc) => {
			frame = h(doc, 'div', { class: 'frame_f1' }, h(doc, 'pre', { class: 'waitingCode_w1' }, 'SELECT 1;'));
			after = h(doc, 'p', {}, 'words');
			return [frame, after];
		},
	});
	view.doc.documentElement.setAttribute('data-pe', '');
	const ctx = view.contextFor();
	runApply(ctx, listsOf(editor));
	const listing = frame.nextSibling;
	assert.equal(listing.getAttribute('class'), 'pe-editor');
	// (React puts the editor before what it knows to stand next, and takes the frame away with the mark it had)
	const loaded = () => h(view.doc, 'section', { 'data-ce-mode': 'desktop' }, h(view.doc, 'pre', {}, 'SELECT 1;'));
	const box = frame.parentNode;
	const section = box.insertBefore(loaded(), after);
	box.removeChild(frame);
	assert.equal(section.previousSibling, listing);
	assert.ok(section.matches(ctx.sel.shared.editor), 'the engine knows it for an editor');
	assert.equal(winning(section, 'display'), 'none');
	assert.equal(winning(section, 'display', { media: 'screen' }), 'none', 'nor is it counted, while the sheets are shown');
	assert.notEqual(winning(listing, 'display'), 'none', 'the listing says the code');
	// (one that no listing stands for is what the page says: it prints)
	assert.notEqual(winning(box.insertBefore(loaded(), null), 'display'), 'none', 'after the words');
	assert.notEqual(winning(box.insertBefore(loaded(), after), 'display'), 'none', 'after the other editor');
});

test('the rule that keeps it off paper names a loaded editor as the engine does, and weighs no less than the one for every piece the edition leaves out', () => {
	const [rule, ...more] = rulesOf('_paper-forms.scss').filter(({ selector }) => /\.pe-editor \+/.test(selector));
	assert.deepEqual(more, []);
	assert.deepEqual(said(rule, 'display'), { value: 'none', insists: true });
	const { sel } = formsView({ build: () => [] }).contextFor();
	assert.equal(rule.selector.replace(/:not\(#pe-[ab]\)/g, ''), `html[data-pe] .pe-editor + ${sel.shared.editor}`);
	const leftOut = rulesOf('_page.scss').filter((one) => /^html\[data-pe\] \[data-pe-(?:skip|hide|off)\]/.test(one.selector) && said(one, 'display')?.value === 'none');
	assert.equal(leftOut.length, 3, 'what is passed over, what a form stands for, and what is beside the article');
	const ids = (selector) => Math.floor(weight(selector) / 10000);
	for (const one of leftOut) {
		assert.deepEqual(said(one, 'display'), said(rule, 'display'), one.selector);
		assert.ok(ids(rule.selector) === ids(one.selector) && weight(rule.selector) >= weight(one.selector), `${rule.selector} against ${one.selector}`);
	}
});
