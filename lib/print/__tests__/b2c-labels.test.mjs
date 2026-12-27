/**
 * b2c-labels.test.mjs: attacks on the word that names a listing's language: what ../fit/code.js takes for a
 * language and for a title that stands in its place, and where the stylesheet (css/print/_code.scss) sets the word
 * in a listing that opens a sheet. Four of the cases showed a fault when they were written (a language followed by a
 * comma, the word in Compact, a habit of Chrome alone, the order the title bar is copied out in) and hold since the
 * engine was cured of it; the others are attacks that found nothing. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   told() is the rule on a page that lays nothing out, one listing for each fence. The label's place is reckoned
 *   from the stylesheet's own numbers and the measures of its face (IBM Plex Sans), in px. All words are made up.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import code from '../fit/code.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/**
 * What the rule makes of fences, each as [its first word, the rest of it]: [the label, the words of a title bar] of
 * each. `record` makes React's own record of a listing from the two.
 */
function told(fences, record = ([, rest]) => ({ memoizedProps: null, return: { memoizedProps: { metastring: rest }, return: null } })) {
	const view = fakeView();
	const base = { display: 'block', zoom: '1', fontSize: '16px', lineHeight: '20px', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)' };
	view.win.getComputedStyle = () => ({ ...base, getPropertyValue: () => '' });
	Object.getPrototypeOf(view.doc.body).getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
	const blocks = fences.map((fence) => {
		const inner = h(view.doc, 'code', {}, h(view.doc, 'span', { class: 'token-line' }, 'a', '\n'));
		const block = view.text.appendChild(h(view.doc, 'div', { class: `language-${fence[0]} theme-code-block` }, h(view.doc, 'pre', {}, inner)));
		if (fence.length > 1) block.__reactFiber$b2 = record(fence);
		return block;
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	code.apply(ctx);
	const said = blocks.map((block) => [block.getAttribute('data-pe-lang'), block.firstElementChild.matches('[class*="codeBlockTitle"]') ? block.firstElementChild.textContent : null]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before, 'the page comes back to the letter');
	return said;
}

test('a language keeps its name where the fence says more of it after a comma', () => {
	assert.deepEqual(told([['rust,ignore'], ['python,linenos'], ['js:main.js']]).map(([label]) => label), ['rust', 'python', 'js']);
});

test('the title a fence begins with is found whole, and nothing else is taken for one', () => {
	assert.deepEqual(told([
		['title="One', 'two" {1,3} showLineNumbers'],
		['title="a.py"', '{2}'],
		['title="It\'s', 'here"'],
		['title=\'Say', '"yes"\''],
		['title="{x}', '= y"'],
		['title="One', 'title="Two"'],
	]), [[null, 'One two'], [null, 'a.py'], [null, 'It\'s here'], [null, 'Say "yes"'], [null, '{x} = y'], [null, 'One title=']], 'as Docusaurus reads a title');
	assert.deepEqual(told([['title=bare', 'x'], ['title=""', 'x'], ['subtitle="A', 'b"'], ['titled'], ['c++'], ['c#'], ['.env'], ['asp.net']]), [
		[null, null], [null, null], [null, null], ['titled', null], ['c++', null], ['c#', null], ['.env', null], ['asp.net', null],
	]);
});

test('a record that is not as expected costs the title, never the print', () => {
	const fence = [['title="One', 'two"']];
	const lost = [[null, null]];
	assert.deepEqual(told(fence, () => null), lost);
	assert.deepEqual(told(fence, () => ({ get memoizedProps() { throw new Error('no'); } })), lost);
	assert.deepEqual(told(fence, () => { const ring = { memoizedProps: {} }; ring.return = ring; return ring; }), lost, 'a record that is its own parent');
	assert.deepEqual(told(fence, () => ({ memoizedProps: { metastring: 7 }, return: null })), lost);
	const deep = (steps) => (steps === 0 ? { memoizedProps: { metastring: 'two"' }, return: null } : { memoizedProps: {}, return: deep(steps - 1) });
	assert.deepEqual([deep(8), deep(9)].map((one) => told(fence, () => one)[0][1]), ['One two', null], 'looked for eight steps up and no further');
});

/** A file of the print styles, comments out. */
const styles = (file) => readFileSync(new URL(`../../../css/print/${file}`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');

/** The declarations it gives a selector (outside any block of conditions), as one text. */
const rule = (file, selector) => styles(file).split('}').map((one) => one.split('{')).filter(([head]) => head.trim() === selector).map(([, body]) => body).join(';');

/** The word on every listing that has one, and what is said besides of the word on the frame. */
const LABEL = 'html[data-pe] .theme-code-block[data-pe-lang]::before';
const ON_THE_FRAME = "html[data-pe] .theme-code-block[data-pe-lang]:not(:has([class*='codeBlockTitle']))::before";

/**
 * Where the letters of a label inside the frame end, and where the listing's first line begins, from the sheet's head,
 * in px; and whether the label is painted over that line's band (`over`: the band comes later in the page).
 */
function atTheHead(density) {
	const label = rule('_code.scss', ON_THE_FRAME);
	const line = Number(/line-height: (\d+)px;/.exec(label)[1]);
	const size = (Number(/font: 600 ([\d.]+)pt/.exec(rule('_code.scss', LABEL))[1]) * 96) / 72;
	const pad = (selector) => /--pe-code-pad: ([\d.]+)pt/.exec(rule('_tokens.scss', selector));
	const [, inset] = (density === 'compact' && pad("html[data-pe][data-pe-density='compact']")) || pad('html[data-pe]');
	// IBM Plex Sans: 1.025 em over the baseline and 0.275 under it; its capitals stand on the baseline.
	const letters = (line - (1.025 + 0.275) * size) / 2 + 1.025 * size;
	const over = styles('_code.scss').split('}').some((one) => /\[data-pe-lang\][^{]*::before\s*\{[^{]*z-index: [1-9]/.test(one));
	return { letters, first: 1 + (Number(inset) * 96) / 72, over };
}

test('in a listing that opens a sheet the label ends above the first line, so that a marked one does not hide it', () => {
	const { letters, first } = atTheHead('regular');
	assert.ok(letters <= first, `${letters.toFixed(1)}px and ${first.toFixed(1)}px`);
});

test('and in Compact it ends there too, or is painted over the band', () => {
	const { letters, first, over } = atTheHead('compact');
	assert.ok(letters <= first || over, `${letters.toFixed(1)}px and ${first.toFixed(1)}px`);
});

test('the label counts on a habit of Chrome only where Chrome reads it', () => {
	const back = ['_code.scss', '_firefox.scss', '_webkit.scss'].map(styles).some((css) => /@supports[^{]*\{[^@]*data-pe-lang[^@]*align-content:\s*normal/.test(css));
	assert.ok(!/align-content:\s*unsafe end/.test(rule('_code.scss', ON_THE_FRAME)) || back);
});

test('in a title bar the label is written after the title, as the text was copied before', () => {
	const label = rule('_code.scss', LABEL);
	assert.ok(!/float:\s*right/.test(label) || /position:\s*relative/.test(label));
});
