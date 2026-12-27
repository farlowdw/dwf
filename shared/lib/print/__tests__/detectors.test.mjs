/**
 * detectors.test.mjs: every detector of ../diagnostics/detectors.js on a made-up measure in the
 * SPEC's shape (5.6) over a small fake page, or on made-up facts for the ones that read a laid-out
 * page (their readers run in a real browser, where the report's proof uses them):
 *   - why a sheet ends where it does, and the chain of blocks that went over together;
 *   - gap, stranded-heading, orphan-label, overflow, settle-not-converged from the measure;
 *   - broken-picture, unsized, fonts-late, zoomed, paper-unpinned, approximate from the page;
 *   - shrunk, wrapped-code, clipped, overflow and slow from facts;
 *   - beforeCount reads, before the count, whether the pictures pictures() will ask about take up
 *     room, and those answers hold after it;
 *   - afterEnter and afterCount log what they find, and only that.
 * HOW TO CHANGE IT: a new detector gets a test here with the smallest page that shows its issue,
 * and one that shows the page it must leave alone. Something new that afterCount asks of the page
 * as it is laid out is read in beforeCount, and gets its case beside picturePage()'s. Run on its own with
 * `node --test shared/lib/print/__tests__/detectors.test.mjs` from a site.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
	LIMIT, afterCount, afterEnter, approximate, beforeCount, clippedIssues, emptySheets, fontsLate, freedOnPaper, gaps, inkPast, inkSeen, listingIssues, loadingFaces, notConverged, noteRoom, orphanLabels,
	paperOnlyRules,
	paperUnpinned, pictures, scaleIssues, sheetEnding, slowSteps, strandedHeadings, wideBlocks, wideIssues, windowRatio, zoomOf, zoomed,
} from '../diagnostics/detectors.js';
import pictureRule from '../fit/pictures.js';
import { assertSame, h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const TEXT_AREA = Object.freeze({ w: 663, h: 879 });

/**
 * A fake page whose text holds `parts` (each [tag, attributes, ...children]) and a measure that puts
 * block i on sheets[i] with why[i]. Returns { view, text, blocks, measured, nameOf }.
 */
function measuredPage(parts, sheets, why = {}) {
	const view = fakeView();
	const { doc, text } = view;
	for (const child of Array.from(text.childNodes)) text.removeChild(child);
	for (const [tag, attributes, ...children] of parts) text.appendChild(h(doc, tag, attributes, ...children));
	const elements = Array.from(text.children);
	const blocks = elements.map((el, i) => ({ el, i, tag: el.localName, sheet: sheets[i], x: 0, y: 0, w: 600, h: 40, spans: 1, why: why[i] || 'flow' }));
	const count = Math.max(...sheets);
	const perSheet = Array.from({ length: count }, (_, k) => {
		const on = blocks.filter((block) => block.sheet === k + 1);
		// (a sheet that no block stands on: an empty one)
		if (!on.length) return { n: k + 1, used: 0, free: 879, first: null, last: null, landscape: false };
		return { n: k + 1, used: 779, free: 100, first: on[0].i, last: on[on.length - 1].i, landscape: false };
	});
	const measured = { exact: true, paper: 'letter', textArea: TEXT_AREA, sheets: count, blocks, headings: new Map(), perSheet, rounds: 2, converged: true, holes: { before: 0, closed: [], left: [] }, ms: 5 };
	return { view, text, blocks, measured, nameOf: (element) => view.log.el(element) };
}

test('why a sheet ends: the last sheet, a block that runs on, a chain kept together, a block that did not fit', () => {
	const { measured } = measuredPage(
		[['p', {}, 'one'], ['h2', { id: 'a' }, 'A'], ['p', {}, 'two'], ['pre', {}, 'code'], ['p', {}, 'three']],
		[1, 2, 2, 3, 3],
		{ 1: 'keep', 3: 'nofit' },
	);
	assert.deepEqual(sheetEnding(measured, 1), { why: 'keep', next: 1, chain: [1, 2] });
	assert.deepEqual(sheetEnding(measured, 2), { why: 'nofit', next: 3, chain: [3] });
	assert.deepEqual(sheetEnding(measured, 3), { why: 'end', next: null, chain: [] });
	measured.blocks[3].sheet = 2;
	measured.perSheet[2].first = 3;
	assert.equal(sheetEnding(measured, 2).why, 'split', 'block 3 starts on sheet 2 and runs on');
	assert.deepEqual(sheetEnding({ blocks: [], perSheet: [] }, 1), { why: 'end', next: null, chain: [] });
	const label = measuredPage([['p', {}, 'one'], ['p', { 'data-pe-lead': '' }, 'Output:'], ['div', { class: 'theme-code-block' }, 'code'], ['p', {}, 'after']], [1, 2, 2, 2], { 1: 'nofit' });
	assert.deepEqual(sheetEnding(label.measured, 1), { why: 'nofit', next: 1, chain: [1, 2] }, 'a label went over with its box');
});

test('empty-sheet: a sheet on which nothing stands, told with what ends the sheet before and what opens the next; never the last, never a landscape one', () => {
	const { measured, nameOf } = measuredPage(
		[['p', {}, 'one'], ['h2', { id: 'a' }, 'A'], ['p', {}, 'two'], ['h2', { id: 'b' }, 'B'], ['p', {}, 'three']],
		[1, 1, 1, 3, 3],
		{ 3: 'forced' },
	);
	assert.deepEqual(measured.perSheet.map((sheet) => [sheet.n, sheet.used, sheet.first]), [[1, 779, 0], [2, 0, null], [3, 779, 3]], 'the made-up measure has a sheet that no block stands on');
	assert.deepEqual(emptySheets(measured, nameOf), [{ code: 'empty-sheet', severity: 'warn', data: { sheet: 2, after: '#a/p[1]', el: '#b', why: 'forced' } }]);
	measured.perSheet[1].used = LIMIT.emptyPx;
	assert.equal(emptySheets(measured, nameOf).length, 1, 'half a px of a box that draws nothing is still an empty sheet');
	measured.perSheet[1].used = 12;
	assert.deepEqual(emptySheets(measured, nameOf), [], 'a line on the sheet, and it is not empty');
	measured.perSheet[1].used = 0;
	measured.perSheet[1].landscape = true;
	assert.deepEqual(emptySheets(measured, nameOf), [], 'a landscape sheet is read otherwise');
	measured.perSheet[1].landscape = false;
	measured.perSheet[2].used = 0;
	assert.deepEqual(emptySheets(measured, nameOf).map((one) => one.data.sheet), [2], 'the last sheet is never told');
	assert.deepEqual(emptySheets({ blocks: [], perSheet: [] }, nameOf), [], 'nothing measured, nothing told');
});

test('gap: a sheet more than a quarter empty, with what went over; a forced break is only info; never the last sheet', () => {
	const { measured, nameOf } = measuredPage(
		[['p', {}, 'one'], ['h2', { id: 'a' }, 'A'], ['p', {}, 'two'], ['h2', { id: 'b' }, 'B'], ['p', {}, 'three']],
		[1, 2, 2, 3, 3],
		{ 1: 'keep', 3: 'forced' },
	);
	measured.perSheet[0].free = 400;
	measured.perSheet[1].free = 300;
	measured.perSheet[2].free = 800;
	const found = gaps(measured, nameOf);
	assert.deepEqual(found.map((one) => [one.code, one.severity, one.data.sheet]), [['gap', 'warn', 1], ['gap', 'info', 2]]);
	assert.deepEqual(found[0].data, { sheet: 1, blocks: [1, 2], el: '#a', chain: ['#a', '#a/p[1]'], why: 'keep', free: 400, share: 0.46 });
	measured.perSheet[0].free = TEXT_AREA.h * LIMIT.gapShare;
	assert.equal(gaps(measured, nameOf).length, 1, 'exactly a quarter is no gap');
});

test('stranded-heading: a heading or a run of headings at a sheet\'s foot, its text on the next sheet', () => {
	const { measured, nameOf } = measuredPage(
		[['p', {}, 'one'], ['h2', { id: 'a' }, 'A'], ['h3', { id: 'b' }, 'B'], ['p', {}, 'two'], ['h2', { id: 'c' }, 'C'], ['p', {}, 'three'], ['p', {}, 'four']],
		[1, 1, 1, 2, 2, 2, 3],
	);
	assert.deepEqual(strandedHeadings(measured, nameOf), [{ code: 'stranded-heading', severity: 'warn', data: { sheet: 1, blocks: [1, 2], el: '#a' } }]);
	measured.blocks[2].sheet = 2;
	measured.perSheet[0].last = 1;
	measured.perSheet[1].first = 2;
	assert.deepEqual(strandedHeadings(measured, nameOf).map((one) => one.data.blocks), [[1]]);
});

test('stranded-heading looks past a block the engine made at the foot', () => {
	const { measured, nameOf } = measuredPage(
		[['p', {}, 'one'], ['h2', { id: 'a' }, 'A'], ['div', { class: 'pe-spacer' }], ['p', {}, 'two']],
		[1, 1, 1, 2],
	);
	assert.deepEqual(strandedHeadings(measured, nameOf).map((one) => one.data.blocks), [[1]]);
});

test('orphan-label: a bold label or a line that leads into a box, left at the foot while the box starts the next sheet', () => {
	const page = (second, mark = {}) => measuredPage([['p', {}, 'one'], ['p', mark, 'Some words'], second, ['p', {}, 'after']], [1, 1, 2, 2]);
	const bold = measuredPage([['p', {}, 'one'], ['p', {}], ['p', {}, 'plain'], ['p', {}, 'after']], [1, 1, 2, 2]);
	bold.text.children[1].appendChild(h(bold.view.doc, 'strong', {}, 'Output:'));
	assert.deepEqual(orphanLabels(bold.measured, bold.nameOf), [{ code: 'orphan-label', severity: 'warn', data: { sheet: 1, blocks: [1, 2], el: '/p[2]', next: '/p[3]' } }], 'a line that is only a bold label');
	const intoCode = page(['div', { class: 'theme-code-block' }, 'code'], { 'data-pe-next': '' });
	assert.deepEqual(orphanLabels(intoCode.measured, intoCode.nameOf).map((one) => one.data.next), ['/div[1]'], 'the engine held it to the box after it');
	const free = page(['div', { class: 'theme-code-block' }, 'code']);
	assert.equal(orphanLabels(free.measured, free.nameOf).length, 0, 'a sentence the engine left free before a box is no label: nothing is guessed from its length');
	const intoText = page(['p', {}, 'more words']);
	assert.equal(orphanLabels(intoText.measured, intoText.nameOf).length, 0, 'a sentence followed by running text is no label');
	const marked = page(['p', {}, 'more words'], { 'data-pe-lead': '' });
	assert.equal(orphanLabels(marked.measured, marked.nameOf).length, 1, 'the engine marked it a label');
	const figure = page(['p', { 'data-pe-figure': '' }]);
	assert.equal(orphanLabels(figure.measured, figure.nameOf).length, 1, 'a sentence before a picture leads into it');
	const long = measuredPage([['p', {}, 'one'], ['p', {}, 'word '.repeat(50)], ['div', { class: 'theme-code-block' }, 'code'], ['p', {}, 'after']], [1, 1, 2, 2]);
	assert.equal(orphanLabels(long.measured, long.nameOf).length, 0, 'a long paragraph is no label');
	const leadIn = measuredPage([['p', {}, 'one'], ['p', {}, `${'word '.repeat(50)}as follows:`], ['div', { class: 'theme-code-block' }, 'code'], ['p', {}, 'after']], [1, 1, 2, 2]);
	assert.equal(orphanLabels(leadIn.measured, leadIn.nameOf).length, 1, 'a long one that ends with a colon leads into what follows');
	const runsOn = page(['div', { class: 'theme-code-block' }, 'code'], { 'data-pe-next': '' });
	runsOn.measured.blocks[1].spans = 2;
	runsOn.measured.perSheet[1].first = 1;
	assert.equal(orphanLabels(runsOn.measured, runsOn.nameOf).length, 0, 'it runs on to the sheet its box is on');
	const together = page(['div', { class: 'theme-code-block' }, 'code'], { 'data-pe-next': '' });
	together.measured.blocks[2].sheet = 1;
	together.measured.perSheet[0].last = 2;
	together.measured.perSheet[1].first = 3;
	assert.equal(orphanLabels(together.measured, together.nameOf).length, 0, 'kept together');
});

test('overflow from the measure: a block past the text area, and every sheet shrunk', () => {
	const { measured, nameOf } = measuredPage([['p', {}, 'one'], ['table', { id: 't' }], ['p', {}, 'two']], [1, 1, 1]);
	measured.blocks[1].w = 700;
	measured.blocks[2].w = TEXT_AREA.w + 1;
	assert.deepEqual(wideBlocks(measured, nameOf), [{ code: 'overflow', severity: 'warn', data: { sheet: 1, blocks: [1], el: '#t', by: 37 } }]);
	measured.shrink = 1.2;
	measured.docWidth = 795.6;
	assert.deepEqual(wideBlocks(measured, nameOf), [{ code: 'overflow', severity: 'error', data: { shrink: 1.2, docWidth: 795.6 } }], 'laid out 1.2 times as wide, both fit');
	measured.blocks[1].w = 900;
	assert.deepEqual(wideBlocks(measured, nameOf)[1].data, { sheet: 1, blocks: [1], el: '#t', by: 104.4 }, 'wider than even the shrunk layout');
});

test('settle-not-converged: rounds run out with two rounds apart; nothing to say where no settle ran', () => {
	assert.deepEqual(notConverged({ rounds: 10, converged: false, sheets: 7 }), [{ code: 'settle-not-converged', severity: 'warn', data: { rounds: 10, sheets: 7 } }]);
	assert.deepEqual(notConverged({ rounds: 0, converged: false, sheets: 0 }), []);
	assert.deepEqual(notConverged({ rounds: 3, converged: true, sheets: 7 }), []);
	assert.deepEqual(notConverged(null), []);
});

test('broken-picture and unsized: what the count was made with; a picture with a size, or the engine\'s own, is left alone', () => {
	const view = fakeView();
	const { doc, text } = view;
	const picture = (attributes, state) => {
		const image = h(doc, 'img', attributes);
		Object.assign(image, state);
		text.appendChild(image);
		return image;
	};
	picture({ src: 'https://site.test/img/missing.png?x=1' }, { complete: true, naturalWidth: 0 });
	picture({ src: '/img/late.png' }, { complete: false, naturalWidth: 0 });
	picture({ src: '/img/sized.png', width: '200' }, { complete: false, naturalWidth: 0 });
	picture({ src: '/img/fine.png' }, { complete: true, naturalWidth: 300 });
	picture({ src: '/img/ours.png', class: 'pe-logo' }, { complete: true, naturalWidth: 0 });
	const ctx = view.contextFor();
	assert.deepEqual(pictures(ctx), [
		{ code: 'broken-picture', severity: 'warn', data: { el: '#second-part/img[1]', src: '/img/missing.png' } },
		{ code: 'unsized', severity: 'warn', data: { el: '#second-part/img[2]', src: '/img/late.png' } },
	]);
});

test('fonts-late, zoomed, paper-unpinned, approximate', () => {
	const faces = [{ family: '"KaTeX_Main"', weight: '700', style: 'normal', status: 'loading' }, { family: 'Body', weight: '400', style: 'italic', status: 'loaded' }];
	const fonts = { status: 'loading', forEach: (visit) => faces.forEach((face) => visit(face)) };
	assert.deepEqual(fontsLate({ doc: { fonts } }), [{ code: 'fonts-late', severity: 'warn', data: { faces: 1, loading: ['KaTeX_Main 700 normal'] } }]);
	faces[0].status = 'loaded';
	assert.deepEqual(fontsLate({ doc: { fonts } }), [], 'the set says loading, no face is');
	assert.deepEqual(fontsLate({ doc: {} }), []);
	assert.equal(zoomOf({ outerWidth: 0, innerWidth: 1280 }), null);
	assert.deepEqual(zoomed({ win: { outerWidth: 1408, innerWidth: 1280, devicePixelRatio: 2.2 } }), [{ code: 'zoomed', severity: 'info', data: { zoom: 1.1, dpr: 2.2 } }]);
	assert.deepEqual(zoomed({ win: { outerWidth: 1280, innerWidth: 1280, devicePixelRatio: 2 } }), []);
	assert.deepEqual(zoomed({ win: { outerWidth: 1880, innerWidth: 1280, devicePixelRatio: 2 } }), [], 'developer tools beside the page, at 100%');
	assert.deepEqual(zoomed({ win: { outerWidth: 800, innerWidth: 1280, devicePixelRatio: 1 } }), [], 'a headless window');
	assert.deepEqual(paperUnpinned({ options: { pin: 'off', paper: 'a4' } }), [{ code: 'paper-unpinned', severity: 'warn', data: { paper: 'a4' } }]);
	assert.deepEqual(paperUnpinned({ options: { pin: 'on', paper: 'a4' } }), []);
	assert.deepEqual(approximate({ caps: { exactCount: false, engine: 'gecko' } }), [{ code: 'approximate', severity: 'info', data: { engine: 'gecko' } }]);
	assert.deepEqual(approximate({ caps: { exactCount: true, engine: 'chromium' } }), []);
});

test('afterEnter and afterCount log what they find, and only that', () => {
	const { view, measured } = measuredPage([['p', {}, 'one'], ['h2', { id: 'a' }, 'A'], ['p', {}, 'two']], [1, 1, 2]);
	const ctx = view.contextFor({ pin: 'off' });
	afterEnter(ctx);
	afterCount(ctx, measured);
	afterCount(ctx, measured);
	const issues = view.log.read().issues.map(({ code, severity, count }) => [code, severity, count]);
	assert.deepEqual(issues, [['paper-unpinned', 'warn', 1], ['stranded-heading', 'warn', 2]], 'a second count counts the same issue');
	const quiet = fakeView();
	afterCount(quiet.contextFor(), { exact: false, textArea: TEXT_AREA, sheets: 0, blocks: [], perSheet: [], rounds: 0, converged: false });
	assert.deepEqual(quiet.log.read().issues, [], 'an empty measure says nothing');
});

test('shrunk and wrapped-code from a listing\'s facts; wrapping the reader chose is only info', () => {
	// (0: a line left out on paper, which is no line of the listing)
	const facts = { el: '#a/div[1]', pt: 6, heights: [14, 14, 0, 29, 14, 43] };
	assert.deepEqual(listingIssues(facts, { code: 'fit' }), [
		{ code: 'shrunk', severity: 'warn', data: { el: '#a/div[1]', kind: 'code', pt: 6 } },
		{ code: 'wrapped-code', severity: 'warn', data: { el: '#a/div[1]', lines: 5, wrapped: 2, pt: 6 } },
	]);
	assert.equal(listingIssues({ ...facts, pt: 7 }, { code: 'wrap' })[0].severity, 'info');
	assert.deepEqual(listingIssues({ el: 'x', pt: 8, heights: [14, 14, 20] }, { code: 'fit' }), []);
	assert.deepEqual(listingIssues({ el: 'x', pt: 8, heights: [] }, { code: 'fit' }), []);
	assert.deepEqual(listingIssues({ el: 'x', pt: 8, heights: [0, 0] }, { code: 'fit' }), []);
});

test('shrunk from a table\'s or a drawing\'s facts', () => {
	assert.deepEqual(scaleIssues({ el: '#t', kind: 'table', scale: 0.62 }), [{ code: 'shrunk', severity: 'warn', data: { el: '#t', kind: 'table', scale: 0.62 } }]);
	assert.deepEqual(scaleIssues({ el: '#t', kind: 'table', scale: 0.7 }), []);
	assert.deepEqual(scaleIssues({ el: '#t', kind: 'table', scale: null }), []);
	assert.deepEqual(scaleIssues({ el: '#d', kind: 'drawing', pt: 4.4 }), [{ code: 'shrunk', severity: 'warn', data: { el: '#d', kind: 'drawing', pt: 4.4 } }]);
	assert.deepEqual(scaleIssues({ el: '#d', kind: 'drawing', pt: null }), []);
	assert.deepEqual(scaleIssues({ el: '#p', kind: 'picture', scale: 0.69 })[0].data.kind, 'picture');
});

test('clipped: a box that hides what does not fit; a box that shows it, or that is no content, is left alone', () => {
	const box = { el: '#x', across: 1337, down: 0, clientWidth: 663, overflowX: 'auto', overflowY: 'hidden', position: 'static', hidden: false };
	assert.deepEqual(clippedIssues({ ...box, hidden: true }), [], 'a text for screen readers');
	assert.deepEqual(clippedIssues({ ...box, position: 'absolute' }), [], 'a handle laid over the page');
	assert.deepEqual(clippedIssues({ ...box, clientWidth: 36, across: 20 }), [], 'a field');
	assert.deepEqual(clippedIssues(box), [{ code: 'clipped', severity: 'warn', data: { el: '#x', by: [1337, 0], overflow: ['auto', 'hidden'] } }]);
	assert.deepEqual(clippedIssues({ ...box, overflowX: 'visible' }), []);
	assert.deepEqual(clippedIssues({ ...box, across: 1 }), [], 'one pixel is rounding');
	assert.deepEqual(clippedIssues({ ...box, across: 0, down: 40, overflowY: 'clip' }), [{ code: 'clipped', severity: 'warn', data: { el: '#x', by: [0, 40], overflow: ['auto', 'clip'] } }], 'clip cuts too');
});

test('overflow from the page: past the right edge and wider than a hairline, unless a box around it clips it', () => {
	assert.deepEqual(wideIssues({ el: '#w', by: 120.25, w: 900, inClip: false }), [{ code: 'overflow', severity: 'warn', data: { el: '#w', by: 120.3 } }]);
	assert.deepEqual(wideIssues({ el: '#w', by: 120, w: 900, inClip: true }), []);
	assert.deepEqual(wideIssues({ el: '#w', by: 1, w: 900, inClip: false }), []);
	assert.deepEqual(wideIssues({ el: '#w', by: 30, w: 3, inClip: false }), []);
});

test('slow: a step of the last enter, or of preparing the page, over its limit', () => {
	const steps = [
		{ run: 1, name: 'enter', ms: 900 }, { run: 2, name: 'enter', ms: 450 }, { run: 2, name: 'settle', ms: 100 },
		{ run: 0, name: 'ready', ms: 13000 }, { run: 2, name: 'forms', ms: 5000 },
	];
	assert.deepEqual(slowSteps(steps, 2), [
		{ code: 'slow', severity: 'info', data: { step: 'enter', ms: 450, limit: LIMIT.slowMs.enter } },
		{ code: 'slow', severity: 'info', data: { step: 'ready', ms: 13000, limit: LIMIT.slowMs.ready } },
	]);
});

/**
 * A fake page whose text holds `parts`, measured like measuredPage() except that an element the
 * measure does not see (one with data-pe-hide, off paper) is no block. `sheets` has one entry per
 * block, in order.
 */
function measuredWithHidden(parts, sheets) {
	const page = measuredPage(parts, parts.map(() => 1));
	const shown = Array.from(page.text.children).filter((el) => !el.hasAttribute('data-pe-hide'));
	const blocks = shown.map((el, i) => ({ el, i, tag: el.localName, sheet: sheets[i], x: 0, y: 0, w: 600, h: 40, spans: 1, why: 'flow' }));
	const perSheet = Array.from({ length: Math.max(...sheets) }, (_, k) => {
		const on = blocks.filter((block) => block.sheet === k + 1);
		return { n: k + 1, used: 779, free: 100, first: on[0].i, last: on[on.length - 1].i, landscape: false };
	});
	return { ...page, blocks, measured: { ...page.measured, sheets: perSheet.length, blocks, perSheet } };
}

test('stranded-heading, the real case (bctci highlights, sheets 61 and 62): chapters with nothing under them are not stranded', () => {
	// Sheet 61 ends with "26 Chapter 25" and "27 Chapter 26", each an h2 followed by the next h2; sheet 62 opens with "28 Chapter 27".
	const { measured, nameOf } = measuredPage(
		[['p', {}, 'text'], ['h2', { id: 'c25' }, '26 Chapter 25'], ['h2', { id: 'c26' }, '27 Chapter 26'], ['h2', { id: 'c27' }, '28 Chapter 27'], ['h2', { id: 'c28' }, '29 Chapter 28'], ['h2', { id: 'c29' }, '30 Chapter 29']],
		[1, 1, 1, 2, 2, 3],
	);
	assert.deepEqual(strandedHeadings(measured, nameOf), [], 'a heading followed by one of the same level holds nothing');
	const higher = measuredPage([['p', {}, 'text'], ['h3', { id: 'a' }, 'A'], ['h2', { id: 'b' }, 'B'], ['p', {}, 'text']], [1, 1, 2, 2]);
	assert.deepEqual(strandedHeadings(higher.measured, higher.nameOf), [], 'nor one followed by a higher level');
	const mixed = measuredPage([['p', {}, 'text'], ['h2', { id: 'a' }, 'A'], ['h2', { id: 'b' }, 'B'], ['h3', { id: 'c' }, 'C'], ['p', {}, 'text']], [1, 1, 1, 1, 2]);
	assert.deepEqual(strandedHeadings(mixed.measured, mixed.nameOf).map((one) => [one.data.blocks, one.data.el]), [[[2, 3], '#b']], 'of a run, only the headings that lead into the text');
});

test('orphan-label and stranded-heading, the real case (input-output-templates, light): a paper form\'s stand-in after the label is the box it announces', () => {
	// "Output:" (#flowchart/p[2]), the theme's diagram box off paper (data-pe-hide, no block), its light twin on the same sheet, the next section on the next.
	const twin = (k) => [['div', { class: 'docusaurus-mermaid-container', 'data-pe-hide': '' }, `dark drawing ${k}`], ['div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'light' }, `light drawing ${k}`]];
	const page = measuredWithHidden(
		[['h2', { id: 'flowchart' }, 'Flowchart'], ['p', {}, 'words'], ['p', { 'data-pe-lead': '' }, 'Output:'], ...twin(1), ['h2', { id: 'sequence-diagram' }, 'Sequence diagram'], ['p', {}, 'words']],
		[1, 1, 1, 1, 2, 2],
	);
	assert.deepEqual(orphanLabels(page.measured, page.nameOf), [], 'the label sits with its diagram');
	const headed = measuredWithHidden([['p', {}, 'words'], ['h2', { id: 'flowchart' }, 'Flowchart'], ...twin(2), ['p', {}, 'words']], [1, 1, 1, 2]);
	assert.deepEqual(strandedHeadings(headed.measured, headed.nameOf), [], 'the heading sits with its diagram');
	const parted = measuredWithHidden([['p', {}, 'words'], ['p', { 'data-pe-lead': '' }, 'Output:'], ...twin(3), ['p', {}, 'words']], [1, 1, 2, 2]);
	assert.deepEqual(orphanLabels(parted.measured, parted.nameOf).map((one) => one.data.blocks), [[1, 2]], 'a label whose stand-in starts the next sheet is parted from it');
	const spacer = measuredPage([['p', {}, 'one'], ['p', { 'data-pe-lead': '' }, 'Output:'], ['div', { class: 'pe-spacer' }], ['div', { class: 'theme-code-block' }, 'code']], [1, 1, 1, 2]);
	assert.deepEqual(orphanLabels(spacer.measured, spacer.nameOf).map((one) => one.data.blocks), [[1, 3]], 'a block the engine made that stands for nothing is still looked past');
});

test('clipped, the real case (input-output-templates, dark): a label\'s background below its letters is no ink cut', () => {
	// The class diagram's edge label: its foreignObject, the labelBkg box that paints and runs 6.3 px below it, the text inside.
	const inside = { left: 412, top: 1180, right: 498, bottom: 1204 };
	const background = { rect: { left: 412, top: 1180, right: 498, bottom: 1210.3, width: 86, height: 30.3 }, kind: 'box', holds: true };
	const letters = { rect: { left: 418, top: 1183, right: 492, bottom: 1201, width: 74, height: 18 }, kind: 'text' };
	const facts = (pieces) => {
		const [across, down] = inkPast(inside, pieces);
		return { el: '#class-diagram/foreignObject[5]', across, down, clientWidth: 86, overflowX: 'hidden', overflowY: 'hidden', position: 'static', hidden: false };
	};
	assert.deepEqual(clippedIssues(facts([background, letters])), [], 'every letter inside');
	const cut = { rect: { ...letters.rect, bottom: 1210, height: 27 }, kind: 'text' };
	assert.deepEqual(clippedIssues(facts([background, cut])).map((one) => one.data.by), [[0, 6]], 'a line of text past the foot is cut');
	const swatch = { rect: { left: 412, top: 1190, right: 450, bottom: 1212, width: 38, height: 22 }, kind: 'box', holds: false };
	assert.deepEqual(clippedIssues(facts([swatch])).map((one) => one.data.by), [[0, 8]], 'an empty box that paints is ink itself');
	assert.deepEqual(inkPast(inside, [{ rect: { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }, kind: 'graphic' }]), [0, 0]);
});

test('zoom and fonts as far as the window can tell: headless Chrome\'s 0.59 is no zoom; a face swapped by Chrome is not loading', () => {
	const headless = { outerWidth: 756, innerWidth: 1280, devicePixelRatio: 1 };
	assert.equal(windowRatio(headless), 0.59);
	assert.equal(zoomOf(headless), null, 'the env line writes no zoom it cannot tell');
	assert.equal(zoomOf({ outerWidth: 1280, innerWidth: 1280, devicePixelRatio: 2 }), 1);
	assert.equal(zoomOf({ outerWidth: 1408, innerWidth: 1280, devicePixelRatio: 2.2 }), 1.1);
	// window-functions at the count: the set says 'loading', the code face is a fresh 'unloaded' copy of its rule, every other face loaded.
	const faces = [{ family: 'IBM Plex Mono', weight: '400', style: 'normal', status: 'unloaded' }, { family: 'IBM Plex Mono', weight: '400', style: 'normal', status: 'loaded' }];
	const doc = { fonts: { status: 'loading', forEach: (visit) => faces.forEach((face) => visit(face)) } };
	assert.deepEqual(loadingFaces(doc), []);
	assert.deepEqual(fontsLate({ doc }), []);
	faces[0].status = 'loading';
	assert.deepEqual(loadingFaces(doc), ['IBM Plex Mono 400 normal']);
	assert.equal(loadingFaces({}), null);
});

test('broken-picture: a picture the engine left out because it failed to load is an issue of the sheet it would have been on', () => {
	// The faults fixture: "#a-picture-that-fails/img[1]" (a 404) was marked data-pe-broken and hidden,
	// so it took no room, and the report named it only in the console and the step fit:pictures.
	const view = fakeView();
	const { doc, text } = view;
	const before = h(doc, 'p', {}, 'FX-faults-03: a picture that fails to load');
	const image = h(doc, 'img', { src: '/img/print-lab-no-such-picture.png', alt: 'A picture that is not there', 'data-pe-hide': '', 'data-pe-broken': '' });
	Object.assign(image, { complete: true, naturalWidth: 0, getClientRects: () => [] });
	const after = h(doc, 'h2', { id: 'a-part-left-closed' }, 'A part left closed');
	for (const element of [before, image, after]) text.appendChild(element);
	const order = [before, image, after];
	for (const element of [before, after]) element.compareDocumentPosition = (other) => (order.indexOf(other) > order.indexOf(element) ? 4 : 2);
	const measured = { blocks: [{ el: before, sheet: 1, spans: 2 }, { el: after, sheet: 3, spans: 1 }] };
	const ctx = view.contextFor();
	const name = ctx.log.el(image);
	assert.deepEqual(pictures(ctx, measured), [{ code: 'broken-picture', severity: 'warn', data: { el: name, src: '/img/print-lab-no-such-picture.png', left: true, sheet: 2 } }]);
	// No measure known: the issue still stands, without a sheet.
	assert.deepEqual(pictures(ctx), [{ code: 'broken-picture', severity: 'warn', data: { el: name, src: '/img/print-lab-no-such-picture.png', left: true } }]);
	// A block that holds the picture gives its own sheet.
	const holder = h(doc, 'div', {});
	text.appendChild(holder);
	holder.appendChild(image);
	assert.equal(pictures(ctx, { blocks: [{ el: holder, sheet: 4, spans: 1 }] })[0].data.sheet, 4);
	// Another site's picture (backtracking: a file of a picture library, refused in an offline print): `outside`, no host.
	const far = h(doc, 'img', { src: 'https://upload.example.org/commons/8/8c/Sudoku.gif?x=1', 'data-pe-hide': '', 'data-pe-broken': '' });
	Object.assign(far, { complete: true, naturalWidth: 0 });
	holder.appendChild(far);
	const [, farIssue] = pictures(ctx, { blocks: [{ el: holder, sheet: 23, spans: 1 }] });
	assert.deepEqual(farIssue.data, { el: ctx.log.el(far), src: '/commons/8/8c/Sudoku.gif', left: true, outside: true, sheet: 23 });
	// One inside a part that is off the sheets anyway (a closed part) was not to be printed.
	holder.getClientRects = () => [];
	assert.deepEqual(pictures(ctx, { blocks: [] }), []);
});

test('broken-picture: a drawing\'s file that failed is told as any other\'s is, and one that loaded without a size of its own is not named', async () => {
	// (The detector asks what the rule that leaves a failed picture out asks, so what is named is what was left out.)
	const view = fakeView();
	const drawing = (src, loads) => {
		const image = view.text.appendChild(h(view.doc, 'img', { src }));
		return Object.assign(image, { complete: true, naturalWidth: 0, naturalHeight: 0, decode: () => (loads ? Promise.resolve() : Promise.reject(new Error('no picture'))) });
	};
	drawing('/img/gone.svg', false);
	drawing('/img/no-size.svg', true);
	await pictureRule.ready(view.contextFor({}, { idle: true }));
	const ctx = view.contextFor();
	assert.deepEqual(pictures(ctx).map(({ code, data }) => [code, data.src]), [['broken-picture', '/img/gone.svg']]);
	assert.equal(beforeCount(ctx).shown.size, 1, 'only the failed one is asked about');
});

test('overflow from the measure on a page with margin notes: the column is the note room wider, and its blocks start that far in', () => {
	// A made-up book page: every block at x = 48 (the article's padding), as wide as the text area (r1, 2026-12-15).
	const { view, measured, nameOf } = measuredPage([['p', {}, 'one'], ['table', { id: 't' }], ['p', {}, 'two']], [1, 1, 1]);
	for (const block of measured.blocks) Object.assign(block, { x: 48, w: TEXT_AREA.w });
	assert.equal(wideBlocks(measured, nameOf).length, 3, 'held against the text area alone, every block is 48 px past it');
	assert.deepEqual(wideBlocks(measured, nameOf, 48), [], 'held against the column the measure laid out: all fit');
	measured.blocks[1].w = TEXT_AREA.w + 30;
	assert.deepEqual(wideBlocks(measured, nameOf, 48), [{ code: 'overflow', severity: 'warn', data: { sheet: 1, blocks: [1], el: '#t', by: 30 } }], 'one really past the right edge');
	assert.equal(noteRoom(view.doc), 0, 'no mark, no room');
	view.doc.documentElement.setAttribute('data-pe-notes', '');
	assert.equal(noteRoom(view.doc), 48);
	measured.blocks[1].w = TEXT_AREA.w;
	const ctx = view.contextFor();
	afterCount(ctx, measured);
	assert.deepEqual(view.log.read().issues.filter((one) => one.code === 'overflow'), [], 'afterCount reads the mark itself');
});

test('gap: a sheet that ends early for a landscape sheet is info, as is a landscape sheet itself; a plain gap stays a warning', () => {
	const { measured, nameOf } = measuredPage([['p', {}, 'one'], ['table', { id: 'wide' }], ['p', {}, 'two'], ['p', {}, 'three']], [1, 2, 3, 4], { 1: 'landscape', 2: 'landscape' });
	for (const sheet of measured.perSheet) sheet.free = 400;
	measured.perSheet[1].landscape = true;
	assert.deepEqual(gaps(measured, nameOf).map((one) => [one.data.sheet, one.severity, one.data.why]), [[1, 'info', 'landscape'], [2, 'info', 'landscape'], [3, 'warn', 'flow']]);
	measured.blocks[1].why = 'flow';
	assert.equal(gaps(measured, nameOf)[0].severity, 'info', 'the next sheet marked landscape is enough');
});

test('clipped: ink that is not seen is not cut (an outlined text field\'s notch: fieldset > legend > span at opacity 0)', () => {
	// Made-up markup of the same structure as the MUI outlined field's notch; styles as Chrome computes them.
	const view = fakeView();
	const { doc } = view;
	const span = h(doc, 'span', {}, 'Label');
	const legend = h(doc, 'legend', {}, span);
	const fieldset = h(doc, 'fieldset', { class: 'MuiOutlinedInput-notchedOutline' }, legend);
	const styles = new Map([[fieldset, { visibility: 'visible', opacity: '1' }], [legend, { visibility: 'hidden', opacity: '1' }], [span, { visibility: 'visible', opacity: '0' }]]);
	const styleOf = (element) => styles.get(element) || { visibility: 'visible', opacity: '1' };
	assert.equal(inkSeen(span, legend, styleOf), false, 'the label\'s letters are drawn at opacity 0');
	assert.equal(inkSeen(legend, legend, styleOf), false, 'the legend itself is hidden');
	styles.set(span, { visibility: 'visible', opacity: '1' });
	assert.equal(inkSeen(span, legend, styleOf), true, 'a visible span inside a hidden legend is seen');
	styles.set(fieldset, { visibility: 'visible', opacity: '0' });
	assert.equal(inkSeen(span, legend, styleOf), true, 'what is above the box that cuts is not asked');
	assert.equal(inkSeen(span, fieldset, styleOf), false);
});

test('clipped: a box cut on screen that a rule of paper\'s own frees is not cut (an index folded on screen, unfolded in print)', () => {
	const folded = { width: '629px', maxWidth: 'none', height: '416px', maxHeight: '416px' };
	const down = { across: false, down: true };
	assert.equal(freedOnPaper(down, [{ overflowX: 'visible', overflowY: 'visible', maxWidth: '', maxHeight: 'none' }], folded), true, 'max-height: none and overflow: visible in print');
	assert.equal(freedOnPaper(down, [{ overflowX: '', overflowY: '', maxWidth: '', maxHeight: 'none' }], folded), true, 'the max-height that cut it is lifted');
	assert.equal(freedOnPaper(down, [{ overflowX: '', overflowY: '', maxWidth: '', maxHeight: 'none' }], { ...folded, maxHeight: 'none' }), false, 'a box of a fixed height stays cut');
	assert.equal(freedOnPaper(down, [], folded), false, 'no rule of paper\'s own');
	assert.equal(freedOnPaper({ across: true, down: true }, [{ overflowX: '', overflowY: 'visible', maxWidth: '', maxHeight: '' }], folded), false, 'freed down, still cut across');
	// Which rules hold on paper only: made-up sheets in the CSSOM's shape, a window 1280 px wide on screen.
	const rule = (selectorText) => ({ type: 1, selectorText, style: {} });
	const media = (mediaText, ...cssRules) => ({ type: 4, media: { mediaText }, cssRules });
	const doc = { styleSheets: [
		{ media: { mediaText: '' }, cssRules: [rule('.fold'), media('print', rule('.folded'), media('(min-width: 1px)', rule('.deeper'))), media('(min-width: 997px)', rule('.wide-screen')), media('(max-width: 996px)', rule('.narrow')), media('screen', rule('.screen-only'))] },
		{ media: { mediaText: 'print' }, cssRules: [rule('.print-sheet')] },
		{ get cssRules() { throw new Error('another origin'); }, media: { mediaText: '' } },
	] };
	const screen = (text) => ({ matches: /^(?:screen|all|\(min-width: (?:1|997)px\))$/.test(text) });
	const env = { w: 663, h: 879, unknown: [], matchMedia: screen };
	assert.deepEqual(paperOnlyRules(doc, env).map((one) => one.selectorText), ['.folded', '.deeper', '.narrow', '.print-sheet']);
});

test('broken-picture: one of another host that did not load (an offline print refused it) says outside, with no host', () => {
	const view = fakeView();
	const { doc, text } = view;
	const far = h(doc, 'img', { src: 'https://pictures.example.org/made/up.png?x=1' });
	Object.assign(far, { complete: true, naturalWidth: 0 });
	const near = h(doc, 'img', { src: '/img/made-up.png' });
	Object.assign(near, { complete: true, naturalWidth: 0 });
	text.appendChild(far);
	text.appendChild(near);
	const ctx = view.contextFor();
	assert.deepEqual(pictures(ctx).map((one) => one.data), [
		{ el: ctx.log.el(far), src: '/made/up.png', outside: true },
		{ el: ctx.log.el(near), src: '/img/made-up.png' },
	]);
});

/** What a browser says of a picture: it failed to load, it is still loading, it is there. */
const FAILED = Object.freeze({ complete: true, naturalWidth: 0 });
const LATE = Object.freeze({ complete: false, naturalWidth: 0 });
const LOADED = Object.freeze({ complete: true, naturalWidth: 300 });

/** The marks of a picture the engine left out of the sheets because it failed to load (fit/pictures.js). */
const LEFT_OUT = Object.freeze({ 'data-pe-broken': '', 'data-pe-hide': '' });

/** The result of a count of a page with nothing on it: what afterCount() needs, and nothing to say of it. */
const NO_SHEETS = Object.freeze({ exact: false, textArea: TEXT_AREA, sheets: 0, blocks: [], perSheet: [], rounds: 0, converged: false });

/**
 * A page of pictures, each in a paragraph of its own. `kinds` names them, in the page's order: [what the browser
 * says of it, whether its paragraph takes up room, its other attributes]; the address is the name's. A picture
 * the engine left out takes up none itself. Returns { view, ctx, picture(name), box(name), turnRound(), asked }:
 * turnRound() gives every paragraph the other answer, and `asked` lists who was asked, in order.
 */
function picturePage(kinds) {
	const view = fakeView();
	const { doc, text } = view;
	const asked = [];
	const parts = new Map();
	let turned = false;
	for (const [name, [state, room, attributes = {}]] of Object.entries(kinds)) {
		const image = h(doc, 'img', { src: `/img/${name}.png`, ...attributes });
		const box = h(doc, 'p', {}, image);
		const answer = (who, takesRoom) => () => {
			asked.push(who);
			return takesRoom() ? [{}] : [];
		};
		box.getClientRects = answer(`${name}'s paragraph`, () => room !== turned);
		Object.assign(image, state, { getClientRects: answer(name, () => room !== turned && !image.hasAttribute('data-pe-hide')) });
		text.appendChild(box);
		parts.set(name, { image, box });
	}
	return {
		view,
		ctx: view.contextFor(),
		asked,
		picture: (name) => parts.get(name).image,
		box: (name) => parts.get(name).box,
		turnRound() {
			turned = !turned;
		},
	};
}

/** Every kind of picture the detectors ask about, once in an open part of the page and once in a closed one. */
const ASKED_ABOUT = Object.freeze({
	failed: [FAILED, true],
	'failed-closed': [FAILED, false],
	late: [LATE, true],
	'late-closed': [LATE, false],
	'left-out': [FAILED, true, LEFT_OUT],
	'left-out-closed': [FAILED, false, LEFT_OUT],
});

/** The issues a list of pictures gives, each as "code address". */
const said = (issues) => issues.map((one) => `${one.code} ${one.data.src}`);

test('beforeCount: whether each picture that failed or has no size yet takes up room, and the parent of one already left out; nobody else is asked', () => {
	const { ctx, picture, box, asked } = picturePage({ ...ASKED_ABOUT, fine: [LOADED, true], sized: [LATE, true, { width: '200' }] });
	const seen = beforeCount(ctx);
	assert.deepEqual(Object.keys(seen), ['shown']);
	assert.ok(seen.shown instanceof Map);
	assertSame(Array.from(seen.shown), [
		[picture('failed'), true],
		[picture('failed-closed'), false],
		[picture('late'), true],
		[picture('late-closed'), false],
		// (The picture itself takes up none: the engine hid it. Whether it was to be printed is its parent's to say.)
		[box('left-out'), true],
		[box('left-out-closed'), false],
	]);
	assert.deepEqual(asked, ['failed', 'failed-closed', 'late', 'late-closed', 'left-out\'s paragraph', 'left-out-closed\'s paragraph'], 'each once');
});

test('beforeCount asks nothing of a page whose pictures are there, have a size, are the engine\'s own or name no file', () => {
	const { ctx, asked } = picturePage({
		fine: [LOADED, true],
		'wide-known': [LATE, true, { width: '200' }],
		'height-known': [LATE, true, { height: '90' }],
		ours: [FAILED, true, { class: 'pe-logo' }],
		'ours-late': [LATE, true, { class: 'pe-logo' }],
		'ours-left-out': [FAILED, true, { class: 'pe-logo', ...LEFT_OUT }],
		'no-file': [FAILED, true, { src: '' }],
	});
	assert.equal(beforeCount(ctx).shown.size, 0);
	assert.deepEqual(asked, [], 'to ask is to have the page laid out');
	assert.equal(beforeCount(fakeView().contextFor()).shown.size, 0, 'nor of one without pictures');
	assert.equal(beforeCount({ text: null }).shown.size, 0, 'nor where there is no text');
});

test('broken-picture and unsized go by what was seen before the count, whatever the page says after it; what was not seen is asked now', () => {
	const { ctx, picture, turnRound, asked } = picturePage(ASKED_ABOUT);
	const seen = beforeCount(ctx);
	const open = ['broken-picture /img/failed.png', 'unsized /img/late.png', 'broken-picture /img/left-out.png'];
	const closed = ['broken-picture /img/failed-closed.png', 'unsized /img/late-closed.png', 'broken-picture /img/left-out-closed.png'];
	assert.deepEqual(said(pictures(ctx)), open, 'asked before the count, the page gives the same');
	// The count left its own layout up for the preview: every part would now give the other answer.
	turnRound();
	asked.length = 0;
	assert.deepEqual(said(pictures(ctx, null, seen)), open);
	assert.deepEqual(asked, [], 'nobody is asked a second time');
	assert.deepEqual(said(pictures(ctx)), closed, 'nothing seen: the page as it is now');
	assert.deepEqual(said(pictures(ctx, null, { shown: new Map() })), closed);
	asked.length = 0;
	const some = { shown: new Map([[picture('failed'), true], [picture('late-closed'), false]]) };
	assert.deepEqual(said(pictures(ctx, null, some)), ['broken-picture /img/failed.png', 'broken-picture /img/failed-closed.png', 'broken-picture /img/left-out-closed.png']);
	assert.deepEqual(asked, ['failed-closed', 'late', 'left-out\'s paragraph', 'left-out-closed\'s paragraph'], 'the two that were seen are not asked');
});

test('afterCount logs the pictures by what beforeCount saw; without it, it asks the page, as before', () => {
	const { view, ctx, turnRound } = picturePage(ASKED_ABOUT);
	const seen = beforeCount(ctx);
	turnRound();
	afterCount(ctx, NO_SHEETS, seen);
	const first = said(view.log.read().issues);
	assert.deepEqual(first, ['broken-picture /img/failed.png', 'unsized /img/late.png', 'broken-picture /img/left-out.png']);
	afterCount(ctx, NO_SHEETS);
	assert.deepEqual(said(view.log.read().issues).slice(first.length), ['broken-picture /img/failed-closed.png', 'unsized /img/late-closed.png', 'broken-picture /img/left-out-closed.png']);
	assert.ok(view.log.read().issues.every((one) => one.count === 1), 'and each count says each once');
});
