/**
 * b6c-closed.test.mjs: attacks on the paper form of a closed part (../forms/closed.js) and on what the
 * stylesheet makes of it: a part that is not wholly hidden on the screen, a control the screen does not
 * show, a control that names two parts, a part that is a row of a table, a control whose words stand in
 * boxes of its own, a heading that holds a control and stands in the contents, and a quotation that is
 * divided although no place in it is free. The last was found on a real page; the others were made up as
 * markup on a lab page first, printed and looked at; what is here is the smallest page of each. Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A test marked `todo` shows a fault that stands: it fails today and says in its mark what is wrong.
 *   Once the fault is cured the mark goes and the test stays. The cure may be made in the form or in the
 *   stylesheet: where both can do it, the test asks for what comes out and not for the way.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply } from '../registry.js';
import closed from '../forms/closed.js';
import details from '../forms/details.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, listsOf } from './formsPage.mjs';
import { applyAll, furnitureView } from './furniturePage.mjs';

/** The rules of the section on what opens and closes: [{ selectors, body }], comments left out, a rule nested in another as it stands. */
const RULES = Array.from(
	readFileSync(new URL('../../../css/print/_dropdowns-tabs.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g),
	([, selector, body]) => ({ selectors: selector.split(',').map((one) => one.trim()), body }),
);

const button = (doc, words, attributes = {}, ...more) => h(doc, 'button', { type: 'button', 'aria-expanded': 'false', ...attributes }, words, ...more);
const p = (doc, words) => h(doc, 'p', {}, words);

/** The computed style of a page where nothing is out of the ordinary but what `styles` (element -> values) says. */
const styled = (view, styles) => {
	view.win.getComputedStyle = (element) => ({ display: 'block', visibility: 'visible', maxHeight: 'none', getPropertyValue: () => '', ...(styles.get(element) || {}) });
};

/**
 * The value a property gets on an element from the rules whose last part names one of its marks (with its tag, or none).
 * A rule may name the mark a second time, bare, for its weight (the stylesheet says why where it does).
 */
function drawnAs(element, property, name) {
	let value = null;
	for (const { selectors, body } of RULES) {
		const hit = selectors.some((selector) => {
			const last = /(^|[ >])([a-z0-9]*)\[([\w-]+)(~?=)'([^']*)'\](?:\[\3\])?$/.exec(selector);
			if (!last || last[3] !== name || (last[2] && last[2] !== element.localName)) return false;
			const has = element.getAttribute(name) || '';
			return last[4] === '~=' ? has.split(' ').includes(last[5]) : has === last[5];
		});
		const found = hit && new RegExp(`(?:^|[\\s;])${property}:\\s*([^;!]+)`).exec(body);
		if (found) value = found[1].trim();
	}
	return value;
}

test('the attacks that found nothing: a closed part inside a closed part, one part of two controls, an empty name; each option gives the page back', () => {
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.outer = button(doc, 'Outer', { 'aria-controls': 'outer' });
			at.inner = button(doc, 'Inner', { 'aria-controls': 'inner' });
			at.above = button(doc, 'Above', { 'aria-controls': 'both' });
			at.below = button(doc, 'Below', { 'aria-controls': 'both' });
			at.nameless = button(doc, 'Nameless', { 'aria-controls': ' ' });
			return [
				at.outer, h(doc, 'div', { id: 'outer', hidden: '' }, p(doc, 'The outer text.'), at.inner, h(doc, 'div', { id: 'inner', hidden: '' }, p(doc, 'The inner text.'))),
				at.above, h(doc, 'div', { id: 'both', hidden: '' }, p(doc, 'The text of the two.')), at.below,
				at.nameless,
			];
		},
	});
	const part = (id) => view.doc.getElementById(id);
	const before = pageText(view.doc);
	const open = view.contextFor({ details: 'open' });
	open.facts.has = { details: 0 };
	runApply(open, listsOf(closed));
	for (const id of ['outer', 'inner', 'both']) {
		assert.equal(part(id).hasAttribute('hidden'), false, id);
		assert.match(part(id).getAttribute('data-pe-folded-part'), /^open/, id);
	}
	assert.equal(at.nameless.getAttribute('data-pe-folded'), 'COLLAPSED');
	open.ledger.restore();
	assert.equal(pageText(view.doc), before);

	const asis = view.contextFor({ details: 'asis' });
	asis.facts.has = { details: 0 };
	runApply(asis, listsOf(closed));
	for (const id of ['outer', 'inner', 'both']) assert.equal(part(id).getAttribute('data-pe-folded-part'), 'shut', id);
	for (const name of Object.keys(at)) assert.equal(at[name].getAttribute('data-pe-folded'), 'COLLAPSED', name);
	asis.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a text cut to its first lines on the screen keeps those lines on paper, over the control that shows the rest', () => {
	// (it stood as a fault: closed.js sets data-pe-folded-part="shut" on every part a closed control names, and the stylesheet does not display it: "Show more" under a clamped text takes the lines that are seen off the sheet)
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.teaser = h(doc, 'div', { id: 'teaser', class: 'clamped' }, p(doc, 'The first lines of the text are seen on the screen, and the rest is cut.'));
			at.more = button(doc, 'Show more', { 'aria-controls': 'teaser' });
			at.folded = h(doc, 'div', { id: 'folded', class: 'collapse' }, p(doc, 'Nothing of this one is seen.'));
			return [at.teaser, at.more, button(doc, 'More of it', { 'aria-controls': 'folded' }), at.folded];
		},
	});
	styled(view, new Map([[at.teaser, { maxHeight: '69px', overflow: 'hidden' }], [at.folded, { display: 'none' }]]));
	const ctx = view.contextFor({ details: 'asis' });
	runApply(ctx, listsOf(closed));
	assert.equal(at.more.getAttribute('data-pe-folded'), 'COLLAPSED', 'the rest of it is closed, and the sheet says so');
	assert.equal(drawnAs(at.folded, 'display', 'data-pe-folded-part'), 'none', 'a part of which nothing is seen stays off paper');
	assert.notEqual(drawnAs(at.teaser, 'display', 'data-pe-folded-part'), 'none', 'what a reader sees on the screen is on the sheet');
});

test('a control the screen does not show is no part of the text', () => {
	// (it stood as a fault: otherControls() does not ask how a control is displayed, and [data-pe-folded-bare] is display: inline !important: a button for small screens, or one with display: none, comes onto the paper with the note)
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.small = button(doc, 'Menu of the small screen', { class: 'only-small' });
			at.hidden = button(doc, 'Hidden', { hidden: '' });
			at.seen = button(doc, 'Seen');
			return Object.values(at).map((one) => h(doc, 'div', { class: 'bar' }, one));
		},
	});
	styled(view, new Map([[at.small, { display: 'none' }], [at.hidden, { display: 'none' }]]));
	const ctx = view.contextFor({ details: 'asis' });
	runApply(ctx, listsOf(closed));
	assert.equal(at.seen.getAttribute('data-pe-folded'), 'COLLAPSED');
	for (const name of ['small', 'hidden']) assert.equal(at[name].hasAttribute('data-pe-folded-bare'), false, name);
});

test('a control that names two parts opens both of them with everything open', () => {
	// (it stood as a fault: partOf() takes the first part that has words: the second stays closed, the control gets the open sign, and neither the sheet nor the report says that something is missing)
	const view = formsView({
		build: (doc) => [
			button(doc, 'Both answers', { 'aria-controls': 'one two' }),
			h(doc, 'div', { id: 'one', hidden: '' }, p(doc, 'The first answer.')),
			h(doc, 'div', { id: 'two', hidden: '' }, p(doc, 'The second answer.')),
		],
	});
	runApply(view.contextFor({ details: 'open' }), listsOf(closed));
	assert.equal(view.doc.getElementById('one').hasAttribute('hidden'), false);
	assert.equal(view.doc.getElementById('two').hasAttribute('hidden'), false);
});

test('a folded row of a table is opened as a row', () => {
	// (it stood as a fault: what is not displayed is opened with display: block, and a row that is a block sets its cells one after the other in the first column)
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.row = h(doc, 'tr', { id: 'keel', class: 'folded' }, h(doc, 'td', {}, 'its keel'), h(doc, 'td', {}, 'oak'));
			at.box = h(doc, 'div', { id: 'box', class: 'folded' }, p(doc, 'A box.'));
			return [
				h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, button(doc, 'The Heron', { 'aria-controls': 'keel' })), h(doc, 'td', {}, '1911')), at.row)),
				button(doc, 'More', { 'aria-controls': 'box' }), at.box,
			];
		},
	});
	styled(view, new Map([[at.row, { display: 'none' }], [at.box, { display: 'none' }]]));
	runApply(view.contextFor({ details: 'open' }), listsOf(closed));
	assert.match(drawnAs(at.box, 'display', 'data-pe-folded-part'), /^(block|revert)$/);
	assert.match(drawnAs(at.row, 'display', 'data-pe-folded-part'), /^(table-row|revert)$/);
});

test('what stands inside a control prints in the control\'s line: a box in it would part the sign, the words and the note', () => {
	// (the accordion of the UI library has its words in a flex box in the button: the sign, the words and the note
	// printed on three lines. The form marks what holds the words, one by one, and the stylesheet draws each in the
	// line; a formula's own boxes, a drawing's and what the control does not display are left as they are.)
	const at = {};
	const view = formsView({
		build: (doc) => {
			at.words = h(doc, 'span', {}, 'Section one');
			at.box = h(doc, 'div', { class: 'content' }, h(doc, 'h3', {}, at.words));
			at.strut = h(doc, 'span', { class: 'strut' });
			at.formula = h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-html' }, at.strut));
			at.other = h(doc, 'span', { class: 'when-open' }, 'Hide');
			at.stroke = h(doc, 'svg', {}, h(doc, 'path', {}));
			at.control = button(doc, '', { 'aria-controls': 'part' }, at.box, at.formula, at.other, at.stroke);
			return [at.control, h(doc, 'div', { id: 'part', hidden: '' }, p(doc, 'The text of the part.'))];
		},
	});
	styled(view, new Map([[at.other, { display: 'none' }]]));
	for (const options of [{ details: 'asis' }, { details: 'open' }]) {
		const ctx = view.contextFor(options);
		ctx.facts.has = { details: 0 };
		const before = pageText(view.doc);
		runApply(ctx, listsOf(closed));
		for (const name of ['box', 'words']) assert.equal(at[name].hasAttribute('data-pe-folded-in'), true, `${name}, ${options.details}`);
		assert.equal(at.words.parentElement.hasAttribute('data-pe-folded-in'), true, 'a heading in the control');
		for (const name of ['formula', 'strut', 'other', 'stroke', 'control']) assert.equal(at[name].hasAttribute('data-pe-folded-in'), false, `${name}, ${options.details}`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
	const drawn = RULES.filter(({ selectors, body }) => /display:\s*inline\s*!important/.test(body) && selectors.some((selector) => /(^|\s)\[data-pe-folded-in\]$/.test(selector)));
	assert.equal(drawn.length, 1, 'one rule draws what is marked in the line');
	// (and no rule asks every box or span of the page whether a control is around it)
	const costly = RULES.filter(({ selectors }) => selectors.some((selector) => /\[data-pe-folded-bare[^\]]*\]\s+(span|div|p|h\d)$/.test(selector)));
	assert.deepEqual(costly.map(({ selectors }) => selectors.join(', ')), []);
});

test('the contents do not say that a section is closed: an entry has the words of its heading and no more', () => {
	// (it stood as a fault: furniture/title.js copies a heading with the marks in it, and the stylesheet draws the sign and the note on whatever has them: an entry of the contents gets both, and wraps)
	const view = furnitureView({
		build: (doc) => ['One', 'Two', 'Three', 'Four'].flatMap((words) => [h(doc, 'h2', { id: `s-${words}` }, button(doc, `Section ${words}`)), p(doc, `The text of section ${words}.`)]),
	});
	const ctx = view.contextFor({});
	runApply(ctx, listsOf(closed));
	applyAll(ctx);
	const list = view.doc.querySelector('.pe-toc');
	assert.ok(list && list.textContent.includes('Section Three'), 'the page has its contents');
	const drawnOff = RULES.some(({ selectors, body }) => /content:\s*none/.test(body) && selectors.some((selector) => /\.pe-toc .*\[data-pe-folded\]::after$/.test(selector)));
	assert.ok(drawnOff || list.querySelectorAll('[data-pe-folded]').length === 0, `${list.querySelectorAll('[data-pe-folded]').length} entries carry the note`);
});

test('a quotation is divided only where a place in it is free: two texts, a formula between them and a closed line have none', () => {
	// (it stood as a fault: markLead() counts four blocks and marks the quotation "parts", but each place in it is held (the formula to the words on both sides, the closed line to the words over it): the browser then gives up every keep, and the closed line stands alone at the next sheet's head (one of the 758 closed lines of seven long pages, at the compact density))
	const at = {};
	const view = formsView({
		build: (doc) => {
			const trigger = h(doc, 'span', { class: 'trigger_x1', role: 'button', 'aria-expanded': 'false' }, h(doc, 'span', { class: 'title_x1' }, 'A hint'));
			at.closed = h(doc, 'div', { class: 'block_x1' }, trigger, h(doc, 'div', { class: 'panel_x1', inert: '' }, p(doc, 'Kept closed.')));
			at.quote = h(doc, 'blockquote', {}, p(doc, 'The keeper reckons the tide by a rule of his own,'), h(doc, 'span', { class: 'katex-display' }, 't = 6'), p(doc, 'and how high does it stand at noon?'), at.closed);
			return [at.quote, p(doc, 'He does not say.'), h(doc, 'details', {}, h(doc, 'summary', {}, 'The harbour book'), p(doc, 'Also kept closed.'))];
		},
	});
	runApply(view.contextFor({ details: 'asis' }), listsOf(closed, details));
	assert.ok(at.closed.hasAttribute('data-pe-tied'), 'the closed line belongs to the words over it');
	assert.equal(at.quote.getAttribute('data-pe-leads'), 'whole');
});
