/**
 * forms-text.test.mjs: the paper forms that dress what the page already holds (../forms/details.js,
 * tabs.js, admonitions.js, mermaid.js, pseudocode.js) on a fake page: a dropdown's note and its
 * opening, what a closed one stays with, a set of tabs labelled by position (a lazy set's open panel
 * as what it is, the tabs paper cannot show named; the strip of names over a panel is in
 * tab-strip.test.mjs), the panels a reader left out, an admonition's
 * colours moved only where they fall short, a diagram drawn for the other tone turned over, the
 * page's wait for the diagrams that are not drawn yet and for their twins, those that come late told, a
 * block of pseudocode its library never drew set as a listing, and the page given back to the letter.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new rule of one of these forms is a case here with the smallest page that shows it. Colours
 *   as a browser computes them are for a real page (dom-compare on the fixtures).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runApply } from '../registry.js';
import admonitions from '../forms/admonitions.js';
import details from '../forms/details.js';
import mermaid, { WORKPLACE, diagramsReady, seeLate, waitNumber } from '../forms/mermaid.js';
import pseudocode from '../forms/pseudocode.js';
import tabs from '../forms/tabs.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, itemsOf, listsOf, tabSet, textOf } from './formsPage.mjs';

test('a dropdown gets the note for a closed one; "open" opens it by its attribute only where the stylesheet cannot', () => {
	for (const [option, cssOpens, opened] of [['asis', false, false], ['open', false, true], ['open', true, false]]) {
		const view = formsView({ supports: () => cssOpens });
		const box = view.text.querySelector('details');
		const before = pageText(view.doc);
		const ctx = view.contextFor({ details: option });
		runApply(ctx, listsOf(details));
		assert.equal(box.querySelector('summary').getAttribute('data-pe-shut'), 'COLLAPSED', option);
		assert.equal(box.hasAttribute('open'), opened, `${option}, the stylesheet opens: ${cssOpens}`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
});

test('a dropdown open on screen stays as it is, and is not opened twice', () => {
	const view = formsView({ build: (doc) => [h(doc, 'details', { open: '' }, h(doc, 'summary', {}, 'Open one'), h(doc, 'p', {}, 'Shown'))] });
	const ctx = view.contextFor({ details: 'open' });
	runApply(ctx, listsOf(details));
	assert.deepEqual(itemsOf(view.log, 'details').map(({ what }) => what), ['opened by the attribute', 'opened by the attribute']);
	ctx.ledger.restore();
	assert.equal(view.text.querySelectorAll('details')[1].getAttribute('open'), '', 'its own open attribute stays');
});

test('a closed dropdown is tied to the block before it, and a single short line between the two to what is before that', () => {
	const blocks = {};
	const view = formsView({
		build: (doc) => {
			const p = (text, ...more) => h(doc, 'p', {}, text, ...more);
			const shut = () => h(doc, 'details', {}, h(doc, 'summary', {}, 'Shown on a click'), h(doc, 'p', {}, 'Hidden'));
			const long = 'A paragraph that is longer than one line of a sheet can be, so that it is no label and no placeholder.';
			Object.assign(blocks, {
				statement: h(doc, 'blockquote', {}, p('One.'), p('Two.'), p('Three.'), p('Four.')),
				label: h(doc, 'div', { class: 'answer' }, h(doc, 'div', {}, p('None yet'))),
				first: shut(),
				short: h(doc, 'blockquote', {}, p('One.'), p('Two.')),
				second: shut(),
				third: shut(),
				long: p(long),
				fourth: shut(),
				heading: h(doc, 'h3', { id: 'last' }, 'Last'),
				fifth: shut(),
				picture: h(doc, 'p', {}, h(doc, 'img', { src: '/a.png' })),
				under: p('Its caption'),
				sixth: shut(),
				two: p('Two lines', h(doc, 'br', {}), 'in one'),
				seventh: shut(),
				before: p('Before an open one'),
				open: h(doc, 'details', { open: '' }, h(doc, 'summary', {}, 'Open'), h(doc, 'p', {}, 'Shown')),
				above: p(long),
				mark: h(doc, 'span', { class: 'page-mark', id: 'p-9' }, h(doc, 'span', { class: 'page-mark__label' }, 'p. 9')),
				eighth: shut(),
			});
			return Object.values(blocks);
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor({ details: 'asis' });
	runApply(ctx, listsOf(details));
	const marks = (block) => ['data-pe-tied', 'data-pe-stub', 'data-pe-leads'].filter((name) => block.hasAttribute(name)).map((name) => `${name.slice(8)}${block.getAttribute(name) && `=${block.getAttribute(name)}`}`).join(' ');
	assert.deepEqual(Object.fromEntries(Object.entries(blocks).map(([name, block]) => [name, marks(block)])), {
		statement: 'leads=parts',
		label: 'tied stub',
		first: 'tied',
		short: 'leads=whole',
		second: 'tied',
		third: '',
		long: '',
		fourth: 'tied',
		heading: '',
		fifth: 'tied',
		picture: '',
		under: 'stub',
		sixth: 'tied',
		two: '',
		seventh: 'tied',
		before: '',
		open: '',
		above: '',
		mark: 'tied',
		eighth: 'tied',
	});
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	const opened = view.contextFor({ details: 'open' });
	runApply(opened, listsOf(details));
	assert.equal(view.doc.querySelectorAll('[data-pe-tied]').length, 0, 'an opened dropdown is no single line');
	opened.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a closed dropdown right under the title is tied to the title, and the empty boxes that wait around it change nothing', () => {
	const marks = ['data-pe-tied', 'data-pe-stub', 'data-pe-leads'];
	const run = (boxes) => {
		const view = formsView();
		const { doc, text, header } = view;
		const shut = h(doc, 'details', {}, h(doc, 'summary', {}, 'Shown on a click'), h(doc, 'p', {}, 'Hidden'));
		text.insertBefore(shut, header.nextSibling);
		const ctx = view.contextFor({ details: 'asis' });
		const waiting = boxes ? [ctx.ledger.insert(h(doc, 'div', { class: 'pe-mast' }), text, header), ctx.ledger.insert(h(doc, 'div', { class: 'pe-meta' }), text, shut)] : [];
		runApply(ctx, listsOf(details));
		assert.deepEqual(waiting.flatMap((box) => marks.filter((name) => box.hasAttribute(name))), [], 'a box of the engine gets no mark');
		return [shut, header].map((block) => marks.filter((name) => block.hasAttribute(name)));
	};
	assert.deepEqual(run(false), [['data-pe-tied'], ['data-pe-stub']], 'the title is the short line above it');
	assert.deepEqual(run(true), run(false));
});

test('every panel is labelled with its tab by position; a lazy set\'s one panel is the open tab, and "all" names the tabs paper cannot show', () => {
	let lazy;
	let full;
	const view = formsView({
		build: (doc) => {
			lazy = tabSet(doc, ['Python', 'Java', 'Go'], 1, [1]);
			full = tabSet(doc, ['Question', 'Answer'], 0, [0, 1]);
			return [lazy, full];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor({ tabs: 'all' });
	runApply(ctx, listsOf(tabs));
	const [only] = lazy.querySelectorAll('[role="tabpanel"]');
	assert.equal(only.getAttribute('data-pe-label'), 'Java');
	const note = lazy.querySelector('.pe-tabs-more');
	assert.equal(note.parentNode, only.parentNode, 'under the panels');
	assert.equal(textOf(note), 'missing Python, Go at site.test/docs/sample#second-part');
	assert.deepEqual(note.querySelectorAll('b').map((name) => name.textContent), ['Python', 'Go']);
	assert.deepEqual(full.querySelectorAll('[role="tabpanel"]').map((panel) => panel.getAttribute('data-pe-label')), ['Question', 'Answer']);
	assert.equal(full.querySelector('.pe-tabs-more'), null, 'a set that has every panel needs no note');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);

	runApply(view.contextFor({ tabs: 'active' }), listsOf(tabs));
	assert.equal(lazy.querySelector('.pe-tabs-more'), null, 'as on screen: no note');
});

test('the panels a reader left out are marked, and a set left with none is marked whole', () => {
	let set;
	const view = formsView({
		build: (doc) => {
			set = tabSet(doc, ['Question', 'Answer'], 0, [0, 1]);
			return [set];
		},
	});
	const one = view.contextFor({ tabs: 'all', tabsOff: ['Answer'] });
	runApply(one, listsOf(tabs));
	assert.deepEqual(set.querySelectorAll('[role="tabpanel"]').map((panel) => panel.hasAttribute('data-pe-skip')), [false, true]);
	assert.equal(set.hasAttribute('data-pe-skip'), false);
	one.ledger.restore();
	const both = view.contextFor({ tabs: 'all', tabsOff: ['Answer', 'Question'] });
	runApply(both, listsOf(tabs));
	assert.equal(set.getAttribute('data-pe-skip'), '');
	both.ledger.restore();
	runApply(view.contextFor({ tabs: 'active', tabsOff: ['Answer'] }), listsOf(tabs));
	assert.equal(set.querySelectorAll('[data-pe-skip]').length, 0, 'only with every tab printed');
});

/**
 * A page of note boxes, each { kind, bar, ink, fill } (colours as a browser computes them; `fill` is the text of the
 * kind's own background property, '' for none), with the browser's part played by hand: a hidden probe answers its
 * own colour, a box its bar, its property and the ground it is painted with, a label its ink.
 */
function noteBoxes(kinds) {
	const boxes = [];
	const styles = new Map();
	const view = formsView({
		styles,
		build: (doc) => {
			for (const { kind, bar, ink } of kinds) {
				const heading = h(doc, 'div', { class: 'admonitionHeading_x1' }, kind);
				const box = h(doc, 'div', { class: `theme-admonition theme-admonition-${kind} alert` }, heading, h(doc, 'div', { class: 'admonitionContent_x2' }, h(doc, 'p', {}, 'Made-up words.')));
				styles.set(box, { borderLeftColor: bar });
				styles.set(heading, { color: ink });
				boxes.push(box);
			}
			return boxes;
		},
	});
	const tally = { reads: 0, again: 0, dirty: false };
	const colours = { '#fff': 'rgb(255, 255, 255)', '#123': 'rgb(17, 34, 51)' };
	const plain = view.win.getComputedStyle;
	view.win.getComputedStyle = (element) => {
		tally.reads += 1;
		if (tally.dirty) tally.again += 1;
		tally.dirty = false;
		if (element === view.doc.documentElement) return { getPropertyValue: () => '' };
		if (element.style.getPropertyValue('display') === 'none') {
			const asked = element.style.getPropertyValue('color');
			return { color: colours[asked] || asked };
		}
		const at = boxes.indexOf(element);
		if (at < 0) return plain(element);
		return { ...plain(element), backgroundColor: element.style.getPropertyValue('--pe-adm-fill') || 'rgba(0, 0, 0, 0)', getPropertyValue: () => kinds[at].fill || '' };
	};
	return { view, boxes, tally };
}

const PALE = Object.freeze({ kind: 'pale', bar: 'rgb(240, 240, 240)', ink: 'rgb(200, 200, 200)', fill: '' });
const CALM = Object.freeze({ kind: 'calm', bar: 'rgb(20, 90, 50)', ink: 'rgb(20, 22, 26)', fill: '' });
const FILLED = Object.freeze({ kind: 'filled', bar: 'rgb(20, 90, 50)', ink: 'rgb(20, 22, 26)', fill: 'rgb(60, 160, 90)' });

test('an admonition\'s bar, fill and label move only where they fall short on the sheet, and come back on restore', () => {
	const { view, boxes } = noteBoxes([PALE, CALM, FILLED]);
	const [pale, calm, filled] = boxes;
	const before = pageText(view.doc);
	const ctx = view.contextFor({ tone: 'light' });
	runApply(ctx, listsOf(admonitions));
	assert.match(pale.style.getPropertyValue('--pe-adm-c'), /^rgb\(\d+,\d+,\d+\)$/);
	assert.match(pale.style.getPropertyValue('--pe-adm-label'), /^rgb\(\d+,\d+,\d+\)$/);
	assert.equal(pale.style.getPropertyValue('--pe-adm-fill'), '', 'no fill of its own: none on paper');
	assert.equal(calm.hasAttribute('style'), false, 'what reads well is left alone');
	assert.match(filled.style.getPropertyValue('--pe-adm-fill'), /^rgb\(2\d\d,2\d\d,2\d\d\)$/, 'the kind\'s own fill, made calm');
	assert.equal(view.doc.querySelectorAll('span[style*="display:none"]').length, 0, 'the probes are gone');
	assert.deepEqual(itemsOf(view.log, 'admonitions').map(({ what, moved }) => [what, moved]), [['colours moved', ['--pe-adm-c', '--pe-adm-label']], ['colours kept', []], ['colours moved', ['--pe-adm-fill']]]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	const dark = view.contextFor({ tone: 'dark' });
	runApply(dark, listsOf(admonitions));
	assert.equal(filled.style.getPropertyValue('--pe-adm-fill'), '', 'the dark sheet keeps the bar\'s tint');
	dark.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the boxes of a page are dressed together: thirty cost the browser no more fresh looks at the page than three', () => {
	const looks = (kinds) => {
		const { view, boxes, tally } = noteBoxes(kinds);
		const ctx = view.contextFor({ tone: 'light' });
		ctx.ledger.watch(() => {
			tally.dirty = true;
		});
		runApply(ctx, listsOf(admonitions));
		assert.equal(boxes.filter((box) => box.hasAttribute('style')).length, kinds.filter((one) => one !== CALM).length);
		return tally.again;
	};
	const few = looks([PALE, CALM, FILLED]);
	const many = looks(Array.from({ length: 30 }, (_, at) => [PALE, CALM, FILLED][at % 3]));
	assert.equal(many, few, 'a read after a write: once per colour asked of the page, not once per box');
	assert.ok(few <= 6, `${few} fresh looks`);
});

test('a box whose colours cannot be read is logged as its own failure, and the others are dressed', () => {
	const { view, boxes } = noteBoxes([PALE, PALE, PALE]);
	const [first, second, third] = boxes;
	const answer = view.win.getComputedStyle;
	view.win.getComputedStyle = (element) => {
		if (element === second) throw new Error('no style for this one');
		return answer(element);
	};
	const ctx = view.contextFor({ tone: 'light' });
	runApply(ctx, listsOf(admonitions));
	assert.deepEqual([first, second, third].map((box) => box.style.getPropertyValue('--pe-adm-c') !== ''), [true, false, true]);
	assert.deepEqual([ctx.facts.forms.admonitions.applied, ctx.facts.forms.admonitions.failed], [2, 1]);
	ctx.ledger.restore();
});

test('a diagram drawn for the other tone is turned over; one drawn for the edition\'s tone, or not drawn yet, is left alone', () => {
	const boxes = [];
	const styles = new Map();
	const view = formsView({
		styles,
		build: (doc) => {
			for (const fill of ['rgb(204, 204, 204)', 'rgb(51, 51, 51)', null]) {
				const drawing = fill ? h(doc, 'svg', {}) : null;
				if (drawing) styles.set(drawing, { fill });
				boxes.push(h(doc, 'div', { class: 'docusaurus-mermaid-container' }, drawing));
			}
			return boxes;
		},
	});
	const light = view.contextFor({ tone: 'light' });
	runApply(light, listsOf(mermaid));
	assert.deepEqual(boxes.map((box) => box.hasAttribute('data-pe-invert')), [true, false, false]);
	light.ledger.restore();
	const dark = view.contextFor({ tone: 'dark' });
	runApply(dark, listsOf(mermaid));
	assert.deepEqual(boxes.map((box) => box.hasAttribute('data-pe-invert')), [false, true, false]);
});

test('the twin drawn for the edition\'s tone prints in place of the diagram, even while the diagram is being drawn again; restore hides it again', () => {
	const styles = new Map();
	const made = {};
	const view = formsView({
		styles,
		build: (doc) => {
			const box = (fill) => {
				const drawing = fill ? h(doc, 'svg', {}) : null;
				if (drawing) styles.set(drawing, { fill });
				return h(doc, 'div', { class: 'docusaurus-mermaid-container' }, drawing);
			};
			const twin = (tone) => h(doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': tone, 'aria-hidden': 'true', hidden: '' }, h(doc, 'svg', { id: `twin-${tone}` }));
			made.dark = box('rgb(204, 204, 204)');
			made.darkTwin = twin('light');
			made.empty = box(null);
			made.emptyTwin = twin('light');
			made.wrongTwin = box('rgb(204, 204, 204)');
			made.darkOnly = twin('dark');
			made.light = box('rgb(51, 51, 51)');
			made.lightTwin = twin('dark');
			return [made.dark, made.darkTwin, made.empty, made.emptyTwin, made.wrongTwin, made.darkOnly, made.light, made.lightTwin];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor({ tone: 'light' });
	runApply(ctx, listsOf(mermaid));
	const shown = (twin) => !twin.hasAttribute('hidden') && !twin.hasAttribute('aria-hidden');
	assert.ok(shown(made.darkTwin), 'a dark drawing gives way to its light twin');
	assert.equal(made.dark.getAttribute('data-pe-hide'), '');
	assert.equal(made.dark.hasAttribute('data-pe-invert'), false);
	assert.ok(shown(made.emptyTwin), 'a box the theme is drawing again (empty) gives way to its twin');
	assert.equal(made.empty.getAttribute('data-pe-hide'), '');
	assert.equal(shown(made.darkOnly), false, 'a twin for the other tone is no use');
	assert.equal(made.wrongTwin.getAttribute('data-pe-invert'), '', 'then the colour guard');
	assert.equal(shown(made.lightTwin), false, 'a diagram drawn for the edition\'s tone needs no twin');
	assert.equal(made.light.hasAttribute('data-pe-hide'), false);
	assert.deepEqual(itemsOf(view.log, 'mermaid').map(({ what }) => what), ['twin', 'twin', 'inverted', 'as drawn']);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a chart\'s twin holds a drawing made for the sheet in either tone: the one for the edition\'s prints, whatever tone the page\'s own has', () => {
	const styles = new Map();
	const made = {};
	const view = formsView({
		styles,
		build: (doc) => {
			// (the page shows its light mode: the twin's tone is dark, its marked drawing is the light one)
			made.screen = h(doc, 'svg', {});
			styles.set(made.screen, { fill: 'rgb(51, 51, 51)' });
			made.box = h(doc, 'div', { class: 'docusaurus-mermaid-container' }, made.screen);
			made.dark = h(doc, 'svg', { id: 'dark' });
			made.light = h(doc, 'svg', { id: 'light', 'data-pe-own-mode': '' });
			made.twin = h(doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'dark', 'aria-hidden': 'true', hidden: '' }, made.dark, made.light);
			return [made.box, made.twin];
		},
	});
	const before = pageText(view.doc);
	const off = (element) => element.hasAttribute('data-pe-hide');
	for (const tone of ['light', 'dark']) {
		const ctx = view.contextFor({ tone });
		runApply(ctx, listsOf(mermaid));
		assert.ok(off(made.box), `${tone}: the page's own drawing is as wide as the window, none for a sheet`);
		assert.equal(made.twin.hasAttribute('hidden') || made.twin.hasAttribute('aria-hidden'), false, tone);
		assert.deepEqual([off(made.dark), off(made.light)], [tone === 'light', tone === 'dark'], `${tone}: one of the two`);
		assert.deepEqual(itemsOf(view.log, 'mermaid').at(-1).what, 'twin');
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
});

/**
 * React's own record of a page whose components hold `held`: one list for each, of what it holds in the order it asked
 * for it (a diagram's: its drawing, null while there is none, then the drawing's id). It is hung on the text as React
 * does it; the text's own record is the one put aside, which knows nothing of the diagrams. Given again, it is the
 * record of the page as it is then.
 */
function reactHolds(text, held) {
	const chain = (values) => values.reduceRight((next, memoizedState) => ({ memoizedState, next }), null);
	const components = held.map((values) => ({ type: () => null, memoizedState: chain(values), child: null, sibling: null }));
	components.forEach((component, at) => {
		component.sibling = components[at + 1] || null;
	});
	const page = { type: 'div', memoizedState: null, child: components[0] || null, sibling: null };
	const shown = { type: null, memoizedState: { element: null }, child: page, sibling: null };
	text.__reactFiber$made = { type: 'div', memoizedState: null, child: null, sibling: null, return: { stateNode: { current: shown }, return: null } };
}

/** A page of diagrams on a site in its dark mode: its boxes and twins as build() gives them by name, and what the wait of the whole page (diagramsReady) answered so far. */
function waitingPage(build) {
	const made = {};
	const view = formsView({
		build: (doc) => {
			made.box = (text) => h(doc, 'div', { class: 'docusaurus-mermaid-container' }, h(doc, 'svg', {}, text));
			made.twin = (...drawing) => h(doc, 'div', { class: 'pe-mermaid-twin', 'data-pe-tone': 'light', 'aria-hidden': 'true', hidden: '' }, ...drawing);
			return build(made, doc);
		},
	});
	const page = { ...view, made, answer: undefined };
	page.ask = async () => {
		diagramsReady(view.contextFor({}, { idle: true })).then((answer) => { page.answer = answer; });
		await Promise.resolve();
	};
	/** The page `ms` later: every look that was due by then has been made. */
	page.later = async (ms = 100) => {
		for (let passed = 0; passed < ms; passed += 100) {
			view.win.clock += 100;
			view.win.runTimers();
			await Promise.resolve();
		}
	};
	return page;
}

test('a print waits for the twins of the diagrams; a box that goes is not waited for, a twin that never comes only so long, and waiting changes nothing', async () => {
	const page = waitingPage((made) => {
		made.first = made.box('one');
		made.gone = made.box('two');
		made.last = made.box('three');
		return [made.first, made.gone, made.last, made.twin(h(made.first.ownerDocument, 'svg', {}))];
	});
	const { made, doc, text } = page;
	const before = pageText(doc);
	await page.ask();
	await page.later(300);
	assert.equal(page.answer, undefined, 'two of three have no twin');
	assert.equal(pageText(doc), before);
	// The follower's twin comes a moment later; an empty twin (no drawing yet) is not enough.
	const empty = made.twin();
	text.insertBefore(empty, made.gone);
	text.removeChild(made.gone);
	await page.later();
	assert.equal(page.answer, undefined);
	empty.appendChild(h(doc, 'svg', {}));
	await page.later();
	assert.equal(page.answer, undefined, 'one look is not enough: a change of the colour mode shows a moment before the diagrams go');
	await page.later();
	assert.equal(page.answer, true);
	const never = waitingPage((made2) => [made2.box('alone')]);
	await never.ask();
	await never.later(10900);
	assert.equal(never.answer, undefined);
	await never.later();
	assert.equal(never.answer, false, 'no twin after the longest wait, a second short of the registry\'s limit');
	const none = waitingPage(() => []);
	await none.ask();
	assert.equal(none.answer, true, 'a page with no diagram is ready at once');
});

test('a diagram that is not drawn yet leaves no trace in the page, and is waited for all the same, with its twin', async () => {
	const page = waitingPage((made, doc) => {
		made.drawn = made.box('one');
		return [made.drawn, made.twin(h(doc, 'svg', {}))];
	});
	const { made, doc, text } = page;
	const svg = { svg: '<svg></svg>' };
	// (another component's states are no diagram's: null and then a text that is no drawing's id)
	const others = [[null, 'mermaid'], ['mermaid-svg-3', null], [{ current: null }]];
	reactHolds(text, [...others, [svg, 'mermaid-svg-1'], [null, 'mermaid-svg-2']]);
	await page.ask();
	await page.later(500);
	assert.equal(page.answer, undefined, 'every box there is has its twin, but one diagram has no box yet');
	const second = text.appendChild(made.box('two'));
	reactHolds(text, [...others, [svg, 'mermaid-svg-1'], [svg, 'mermaid-svg-2']]);
	await page.later();
	assert.equal(page.answer, undefined, 'its twin is still to come');
	text.insertBefore(made.twin(h(doc, 'svg', {})), second.nextSibling);
	await page.later(200);
	assert.equal(page.answer, true);
});

test('a drawing in work is waited for, and a box whose drawing was taken away to be made again; a page that is left is not', async () => {
	const page = waitingPage((made, doc) => {
		made.again = made.box('one');
		return [made.again, made.twin(h(doc, 'svg', {}))];
	});
	const { made, doc, text } = page;
	const place = doc.body.appendChild(h(doc, 'div', { id: `${WORKPLACE}77` }));
	await page.ask();
	await page.later(500);
	assert.equal(page.answer, undefined);
	// (Mermaid's part is done, its place is gone, and the page has not taken the new drawing up yet)
	const old = made.again.firstChild;
	made.again.removeChild(old);
	doc.body.removeChild(place);
	await page.later(200);
	assert.equal(page.answer, undefined);
	made.again.appendChild(h(doc, 'svg', {}));
	await page.later(200);
	assert.equal(page.answer, true);
	doc.body.appendChild(place);
	page.answer = undefined;
	await page.ask();
	text.parentNode.removeChild(text);
	await page.later();
	assert.equal(page.answer, false);
});

test('after a change of the site\'s colour mode the twin of before is not the one to wait for, except while the edition is on; asked again, it is a new wait only after a change or while diagrams are to come', async () => {
	const page = waitingPage((made, doc) => [made.box('one'), made.twin(h(doc, 'svg', {}))]);
	const { doc } = page;
	const html = doc.documentElement;
	const idle = () => page.contextFor({}, { idle: true });
	const first = waitNumber(idle());
	html.setAttribute('data-theme', 'light');
	const place = doc.body.appendChild(h(doc, 'div', { id: `${WORKPLACE}77` }));
	assert.equal(waitNumber(idle()), first, 'the wait that has not ended is the one that counts');
	await page.ask();
	doc.body.removeChild(place);
	await page.later(300);
	assert.equal(page.answer, undefined, 'the light twin is of before the change');
	html.setAttribute('data-pe', 'on');
	await page.later(200);
	assert.equal(page.answer, true);
	html.removeAttribute('data-pe');
	assert.equal(waitNumber(idle()), first, 'every diagram is drawn: nothing new to wait for');
	doc.body.appendChild(place);
	assert.equal(waitNumber(page.contextFor({})), first, 'an enter asks for the last wait, and begins none');
	const second = waitNumber(idle());
	assert.notEqual(second, first, 'a drawing is in work');
	assert.equal(waitNumber(idle()), second, 'and once begun it is the one that counts');
	doc.body.removeChild(place);
	html.setAttribute('data-pe', 'on');
	await page.ask();
	await page.later();
	html.removeAttribute('data-pe');
	assert.equal(waitNumber(idle()), second);
	html.setAttribute('data-theme', 'dark');
	assert.notEqual(waitNumber(idle()), second, 'the mode has just changed: the diagrams are about to go');
});

test('React\'s record read another way than this one knows tells of no diagram, and nothing breaks', async () => {
	for (const record of [null, 7, {}, { return: { return: null } }, { return: { stateNode: { current: { type: () => null, memoizedState: 'text', get child() { throw new Error('gone'); } } } } }]) {
		const page = waitingPage((made, doc) => [made.box('one'), made.twin(h(doc, 'svg', {}))]);
		page.text.__reactFiber$made = record;
		await page.ask();
		await page.later();
		assert.equal(page.answer, true);
	}
});

test('diagrams still to come when the edition is put on are told, and so is each that comes while it is on; the watch ends with the edition', async () => {
	const page = waitingPage((made) => [made.box('one')]);
	const { made, log, text } = page;
	const late = () => log.read().issues.filter(({ code }) => code === 'drawings-late').map(({ severity, data }) => [severity, data]);
	const whole = page.contextFor({});
	assert.equal(seeLate(whole), 0);
	assert.deepEqual(late(), [], 'nothing is to come');
	assert.equal(text.watchers.length, 0, 'and nothing is watched');
	reactHolds(text, [[null, 'mermaid-svg-2'], [null, 'mermaid-svg-3']]);
	const emptied = text.appendChild(h(page.doc, 'div', { class: 'docusaurus-mermaid-container' }));
	const before = pageText(page.doc);
	const ctx = page.contextFor({});
	assert.equal(seeLate(ctx), 3);
	assert.deepEqual(late(), [['warn', { drawings: 3 }]]);
	assert.equal(pageText(page.doc), before, 'it only looks');
	const [watch] = text.watchers;
	const second = text.appendChild(made.box('two'));
	watch.callback([]);
	watch.callback([]);
	ctx.facts.count = { sheets: 4 };
	const third = text.appendChild(made.box('three'));
	emptied.appendChild(h(page.doc, 'svg', {}));
	watch.callback([]);
	assert.deepEqual(late().slice(1).map(([, data]) => data), [{ el: log.el(second), counted: null }, { el: log.el(emptied), counted: 4 }, { el: log.el(third), counted: 4 }], 'each once, with the sheets counted without it');
	ctx.ledger.restore();
	assert.equal(text.watchers.length, 0);
});

test('the place Mermaid makes a drawing in keeps its room while the edition is on: the stylesheet names it as the form does', () => {
	const css = readFileSync(new URL('../../../css/print/_pictures.scss', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
	const rule = css.split('}').map((part) => part.split('{')).find(([selectors]) => selectors.includes(`[id^='${WORKPLACE}']`));
	assert.ok(rule, 'a rule for the place');
	const [selectors, body] = rule;
	// (heavier than the rule that leaves out what stands beside the article: _page.scss, [data-pe-off]. With them the
	// bare <svg> Mermaid puts at the end of <body> to take the size of a line of text: it has no id to go by, and
	// while the sheets were shown it was not laid out, so a diagram drawn then failed for good.)
	assert.deepEqual(selectors.trim().split(/,\s*/), [...['dmermaid-svg-', 'dpe-mermaid-'].map((name) => `html[data-pe] body > [id^='${name}']:not(#pe-a):not(#pe-b)`), 'html[data-pe] body > svg:not(#pe-a):not(#pe-b)']);
	const page = readFileSync(new URL('../../../css/print/_page.scss', import.meta.url), 'utf8');
	assert.match(page, /html\[data-pe\] \[data-pe-off\]:not\(#pe-a\):not\(#pe-b\) \{\s*display: none !important;/);
	// (and heavier than the paper's rule for what lives on <body> beside the site's root, which is on while the sheets
	// are shown: one id against two)
	assert.match(page, /html\[data-pe\] body > :not\(#__docusaurus\):not\(script\):not\(style\) \{ display: none !important; \}/);
	for (const said of ['display: block !important', 'width: 100% !important', 'height: 0 !important', 'overflow: hidden !important', 'visibility: hidden !important', 'position: absolute !important']) assert.ok(body.includes(said), said);
});

test('a drawn block of pseudocode is the stylesheet\'s alone: the form finds nothing and changes nothing', () => {
	const view = formsView({ build: (doc) => [h(doc, 'div', {}, h(doc, 'div', { class: 'ps-root' }, h(doc, 'div', { class: 'ps-algorithm' }, 'x')))] });
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	assert.deepEqual(pseudocode.find(ctx), []);
	runApply(ctx, listsOf(pseudocode));
	assert.equal(pageText(view.doc), before);
});

test('a block of pseudocode its library never drew prints its source as a listing, and the box it stood in goes with it', () => {
	const source = '\n\n\\begin{algorithm}\n  \\caption{Made up}\n\n\\end{algorithm}\n\n';
	let boxed;
	let beside;
	const view = formsView({
		build: (doc) => {
			boxed = h(doc, 'div', {}, h(doc, 'pre', { class: 'pseudocode', style: 'white-space: pre-wrap' }, source));
			beside = h(doc, 'div', {}, h(doc, 'p', {}, 'A sentence of its own.'), h(doc, 'pre', { class: 'pseudocode' }, 'one line'));
			return [boxed, beside, h(doc, 'pre', { class: 'pseudocode' }, 'between the blocks'), h(doc, 'pre', { class: 'pseudocode' }, ' \n '), h(doc, 'pre', {}, 'a listing of another kind')];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(pseudocode));
	assert.equal(boxed.getAttribute('data-pe-hide'), '', 'the component\'s box: the library would draw in there, and print beside the listing');
	const listing = boxed.nextSibling;
	assert.equal(listing.hasAttribute('data-pe-gen'), true);
	assert.equal(listing.matches(ctx.sel.docusaurus.codeBlock), true, 'a code block like the site\'s own');
	assert.equal(listing.classList.contains('language-latex'), true, 'named by its language, as fit/code.js reads it');
	const lines = listing.querySelectorAll('.token-line');
	assert.deepEqual(lines.map((line) => line.textContent), ['\\begin{algorithm}\n', '  \\caption{Made up}\n', '\n', '\\end{algorithm}\n'], 'every line as written, without the empty ones around them');
	assert.equal(beside.hasAttribute('data-pe-hide'), false, 'a box with words of its own stays');
	assert.equal(beside.childNodes[2].textContent, 'one line\n');
	assert.equal(beside.childNodes[1].getAttribute('data-pe-hide'), '');
	assert.equal(view.text.hasAttribute('data-pe-hide'), false, 'never the text itself');
	assert.deepEqual(itemsOf(view.log, 'pseudocode').map(({ lines: count }) => count), [4, 1, 1], 'an empty source and a plain <pre> are not blocks of pseudocode');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});
