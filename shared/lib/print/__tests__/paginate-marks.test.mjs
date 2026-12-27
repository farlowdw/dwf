/**
 * paginate-marks.test.mjs: what of the measure's layout (../measure/paginate.js) needs no layout to test:
 * which closed dropdowns are marked (markClosed); what the engine is asked about table heads (headsRepeat);
 * and what a layout for several measures (standing) leaves on the page and takes off it: its frame and its
 * columns at rest and up again, a style sheet that came meanwhile, a layout kept for the preview, the page
 * back to the letter in the end. What the marks, the browser's own heads and the columns do to a layout is
 * proved on real pages (the print proof and the lab's probes); here: the rules.
 *
 * HOW TO CHANGE IT
 *   A page is the fake tree; `styles` says what getComputedStyle answers for an element (or for its
 *   ::details-content). A new rule of markClosed gets a dropdown here that it must or must not mark. A new
 *   part of the layout's frame or columns gets its place on layoutStage()'s page, for the tests after it.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { headsRepeat, markClosed, standing, unshow, unshowWhole, withContainment } from '../measure/paginate.js';
import { MADE } from '../page.js';
import { assertSame, docsPage, fakeWindow, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const CLOSED = 'data-pe-closed';

/** A window whose computed styles the test sets: styles.set(element, { display, whiteSpace, part }). */
function stage({ parts = true } = {}) {
	const win = fakeWindow();
	const doc = win.document;
	const styles = new Map();
	win.CSS = { supports: (text) => parts && text === 'selector(::details-content)' };
	win.getComputedStyle = (element, pseudo) => {
		const own = styles.get(element) || {};
		if (pseudo === '::details-content') return { contentVisibility: own.part || 'hidden' };
		return { display: own.display || 'block', whiteSpace: own.whiteSpace || 'normal' };
	};
	/** A dropdown as the theme writes it: a summary and one box that holds the content, not laid out while closed. */
	const dropdown = ({ open = false, shut = true, text = '', summaryFirst = true } = {}) => {
		const summary = h(doc, 'summary', {}, 'More');
		const content = h(doc, 'div', {}, h(doc, 'p', {}, 'Inside.'));
		styles.set(content, { display: shut ? 'none' : 'block' });
		const kids = summaryFirst ? [summary, content] : [content, summary];
		const details = h(doc, 'details', open ? { open: '' } : {}, ...kids);
		if (text) details.insertBefore(doc.createTextNode(text), content);
		doc.body.appendChild(details);
		return details;
	};
	return { ctx: { win, doc }, doc, styles, dropdown };
}

test('a closed dropdown whose content is not laid out is marked, and the undo takes every mark off', () => {
	const { ctx, dropdown } = stage();
	const a = dropdown();
	const b = dropdown();
	const undo = markClosed(ctx);
	assert.equal(a.hasAttribute(CLOSED), true);
	assert.equal(b.hasAttribute(CLOSED), true);
	undo();
	assert.equal(a.hasAttribute(CLOSED), false);
	assert.equal(b.hasAttribute(CLOSED), false);
});

test('white space between the children is no content where it collapses', () => {
	const { ctx, dropdown } = stage();
	const details = dropdown({ text: '\n\t ' });
	markClosed(ctx);
	assert.equal(details.hasAttribute(CLOSED), true);
});

test('left as it is: open, opened by a print rule, content that is laid out, text of its own, white space that is kept', () => {
	const { ctx, styles, dropdown } = stage();
	const open = dropdown({ open: true });
	const byRule = dropdown();
	styles.set(byRule, { part: 'visible' });
	const laidOut = dropdown({ shut: false });
	const withText = dropdown({ text: 'loose words' });
	const kept = dropdown({ text: '\n  ' });
	styles.set(kept, { whiteSpace: 'pre' });
	const second = dropdown();
	// (A second summary is content: only the first is the dropdown's own.)
	second.appendChild(h(ctx.doc, 'summary', {}, 'Another'));
	markClosed(ctx);
	for (const [name, details] of Object.entries({ open, byRule, laidOut, withText, kept, second })) {
		assert.equal(details.hasAttribute(CLOSED), false, name);
	}
});

test('a summary that is not the first child is still the dropdown\'s own, and a dropdown with nothing but a summary is marked', () => {
	const { ctx, doc, dropdown } = stage();
	const late = dropdown({ summaryFirst: false });
	const bare = h(doc, 'details', {}, h(doc, 'summary', {}, 'Only this'));
	doc.body.appendChild(bare);
	markClosed(ctx);
	assert.equal(late.hasAttribute(CLOSED), true);
	assert.equal(bare.hasAttribute(CLOSED), true);
});

test('a read that throws part-way leaves no mark behind, and the error is the caller\'s', () => {
	const { ctx, dropdown } = stage();
	const first = dropdown();
	const second = dropdown();
	const read = ctx.win.getComputedStyle;
	let parts = 0;
	ctx.win.getComputedStyle = (element, pseudo) => {
		if (pseudo === '::details-content') {
			parts += 1;
			if (parts === 2) throw new Error('no style here');
		}
		return read(element, pseudo);
	};
	assert.throws(() => markClosed(ctx), /no style here/);
	assert.equal(first.hasAttribute(CLOSED), false);
	assert.equal(second.hasAttribute(CLOSED), false);
});

test('an engine without the dropdown\'s content box marks nothing, and one whose CSS.supports throws does not stop the measure', () => {
	const { ctx, dropdown } = stage({ parts: false });
	const details = dropdown();
	const undo = markClosed(ctx);
	assert.equal(details.hasAttribute(CLOSED), false);
	assert.doesNotThrow(undo);
	const broken = stage();
	broken.ctx.win.CSS = {
		supports() {
			throw new Error('no CSS here');
		},
	};
	const other = broken.dropdown();
	assert.doesNotThrow(() => markClosed(broken.ctx));
	assert.equal(other.hasAttribute(CLOSED), false);
});

/** A window (a new one, or the one given) that answers the head probe's rects: rows go 20 down each, six to a column of 120. */
function probeWindow({ repeats, layers = true, fails = false, win = fakeWindow() }) {
	const doc = win.document;
	if (layers) win.CSSLayerBlockRule = function CSSLayerBlockRule() {};
	let boxes = 0;
	const realCreate = doc.createElement.bind(doc);
	doc.createElement = (tag) => {
		const element = realCreate(tag);
		if (tag !== 'div') return element;
		boxes += 1;
		// (The fake tree parses no markup: the probe's table is set down here, with the rects an engine would give.)
		Object.defineProperty(element, 'innerHTML', {
			set() {
				const rect = (left, top, height = 20) => ({ left, top, width: 100, height, bottom: top + height });
				const cell = (tag2, rects) => {
					const one = realCreate(tag2);
					one.getClientRects = () => rects;
					return one;
				};
				const th = cell('th', [rect(-9999, 0)]);
				const thead = h(doc, 'thead', {}, h(doc, 'tr', {}, th));
				// Column 1 holds the head and five rows; the second column starts 20 down where the head is repeated.
				const rows = Array.from({ length: 8 }, (unused, i) => (i < 5 ? cell('tr', [rect(-9999, 20 + i * 20)]) : cell('tr', [rect(-9999 + 240, (repeats ? 20 : 0) + (i - 5) * 20)])));
				const tbody = h(doc, 'tbody', {}, ...rows);
				element.appendChild(h(doc, 'table', {}, thead, tbody));
			},
		});
		element.getBoundingClientRect = () => {
			if (fails) throw new Error('no layout');
			return { left: -9999, top: 0, width: 440, height: 120 };
		};
		return element;
	};
	return { ctx: { win, doc }, doc, asked: () => boxes };
}

test('the engine is asked once a window whether it repeats a head in columns, and the probe leaves nothing behind', () => {
	const yes = probeWindow({ repeats: true });
	const before = yes.doc.body.childNodes.length;
	assert.equal(headsRepeat(yes.ctx), true);
	assert.equal(headsRepeat(yes.ctx), true);
	assert.equal(yes.asked(), 1, 'asked once');
	assert.equal(yes.doc.body.childNodes.length, before, 'the probe is gone');
	const no = probeWindow({ repeats: false });
	assert.equal(headsRepeat(no.ctx), false);
	assert.equal(no.doc.body.childNodes.length, before);
});

test('no cascade layers, or a probe that cannot be read: the rows put in by script stay', () => {
	const old = probeWindow({ repeats: true, layers: false });
	assert.equal(headsRepeat(old.ctx), false);
	assert.equal(old.asked(), 0, 'not even asked');
	const broken = probeWindow({ repeats: true, fails: true });
	const before = broken.doc.body.childNodes.length;
	assert.equal(headsRepeat(broken.ctx), false);
	assert.equal(broken.doc.body.childNodes.length, before, 'the probe is gone all the same');
});

test('a box under content-visibility: auto, laid out for the count, keeps the containment it has on paper', () => {
	assert.equal(withContainment('none'), 'layout style paint');
	assert.equal(withContainment(''), 'layout style paint');
	assert.equal(withContainment('content'), 'layout style paint');
	assert.equal(withContainment('paint'), 'layout style paint');
	assert.equal(withContainment('strict'), 'layout style paint size');
	assert.equal(withContainment('size layout'), 'layout style paint size');
	assert.equal(withContainment('inline-size'), 'layout style paint inline-size');
});

/** The made-up style sheet every page of layoutStage() has: three media lists, on screen the last two hold. */
const ON_SCREEN = Object.freeze(['print', 'screen', '(min-width: 997px)']);
const ON_PAPER = Object.freeze(['all', 'not all', 'not all']);

/**
 * The docs page of fakeDom.mjs as standing() meets it in a browser that repeats table heads itself, with
 * nothing laid out: every rect is made up, three columns stand once there are any. On it are a dropdown that
 * is closed, `box`, which scrolls and has a style of its own, and `bare`, which scrolls and has none; in its
 * head a style of the edition that must not count (`quiet`). `media()` are the media lists of its style sheet
 * (add(list) puts one more in). `seen` is what the browser was asked, in order:
 *   'style: ...'   a computed style, with which of the measure's own style elements were in the head then
 *   'laid out'     the page's layout, made at once (offsetHeight)
 *   'scroll x y'   the window scrolled
 */
function layoutStage() {
	const view = fakeView({
		make(win) {
			const parts = docsPage(win);
			probeWindow({ repeats: true, win });
			return parts;
		},
	});
	const { win, doc, text } = view;
	const ctx = view.contextFor({ paper: 'letter' });
	// (Asked once a window: here, before anything is noted; the fake's own elements again after it.)
	assert.equal(headsRepeat(ctx), true);
	delete doc.createElement;
	const quiet = doc.head.appendChild(h(doc, 'style', { 'data-pe-measure-off': '' }));
	quiet.disabled = false;
	const box = text.appendChild(h(doc, 'div', { style: 'color: red;' }, 'A box that scrolls'));
	const bare = text.appendChild(h(doc, 'div', {}, 'Another'));

	const own = (style) => {
		if (!style.hasAttribute(MADE)) return null;
		if (style.hasAttribute('data-pe-measure')) return 'columns';
		// (the frame's two: the browser's print rule, and the rule that keeps the formulas' hidden copies out)
		if (style.textContent.startsWith('.katex-mathml')) return 'unseen';
		return style.textContent.startsWith('@layer') ? 'print rule' : 'probe';
	};
	const up = () => doc.head.querySelectorAll('style').map(own).filter(Boolean).join(', ');
	const seen = [];
	win.CSS = { supports: (what) => what === 'selector(::details-content)' };
	win.getComputedStyle = (element, part) => {
		seen.push(`style: ${up()}`);
		if (part) return { contentVisibility: 'hidden' };
		const scrolls = element === box || element === bare;
		const folded = element.parentElement && element.parentElement.localName === 'details' && element.localName !== 'summary';
		return {
			display: folded ? 'none' : 'block', whiteSpace: 'normal', overflowX: scrolls ? 'auto' : 'visible', overflowY: scrolls ? 'auto' : 'visible', minWidth: 'auto', minHeight: 'auto',
			breakBefore: 'auto', breakAfter: 'auto', breakInside: 'auto', contentVisibility: 'visible', contain: 'none', getPropertyValue: () => '',
		};
	};
	const texts = doc.createTreeWalker.bind(doc);
	doc.createTreeWalker = (root, show, filter) => {
		if (show !== 1) return texts(root, show, filter);
		const found = [];
		const walk = (node) => {
			for (const child of node.children) {
				if (filter.acceptNode(child) !== 1) continue;
				found.push(child);
				walk(child);
			}
		};
		walk(root);
		return { nextNode: () => found.shift() || null };
	};
	// (A column box is as wide as its three columns of 663 px and the two gaps of 96.)
	Object.defineProperty(doc.body, 'scrollWidth', { get: () => (up().includes('columns') ? 3 * 663 + 2 * 96 : 663) });
	Object.defineProperty(doc.body, 'offsetHeight', {
		get() {
			seen.push('laid out');
			return 0;
		},
	});
	doc.body.getBoundingClientRect = () => ({ left: 0, top: 0, right: 663, bottom: 879, width: 663, height: 879 });
	win.scrollTo = (x, y) => {
		seen.push(`scroll ${x} ${y}`);
		Object.assign(win, { scrollX: x, scrollY: y });
	};
	win.matchMedia = (list) => ({ matches: list === 'all' || list === 'screen' || list === '(min-width: 997px)' });

	// The page's one style sheet, and one for each style element, as long as it is in the page.
	const rule = (mediaText) => ({ type: 4, media: { mediaText }, cssRules: [] });
	const linked = { media: { mediaText: '' }, cssRules: ON_SCREEN.map(rule), disabled: false };
	const written = new WeakMap();
	const sheetOf = (style) => {
		if (!written.has(style)) written.set(style, { ownerNode: style, media: { mediaText: '' }, cssRules: [], get disabled() { return Boolean(style.disabled); } });
		return written.get(style);
	};
	Object.defineProperty(doc, 'styleSheets', { get: () => [linked, ...doc.head.querySelectorAll('style').map(sheetOf)] });
	return {
		ctx, win, doc, box, bare, quiet, seen, up,
		media: () => linked.cssRules.map((one) => one.media.mediaText),
		add: (list) => linked.cssRules.push(rule(list)),
		/** The page's body as text: what the layout changes on the page's own boxes shows in it. */
		body: () => pageText(doc).slice(pageText(doc).indexOf('<body')),
	};
}

/** Reads a layout as one of the settle's readers does: how many sheets it has. */
const readSheets = (layout) => layout.measure({ read: (api) => api.sheets }).answer;

test('a layout at rest has its columns off the page and its frame on it, with nothing laid out; up() makes the same columns again, and the end puts the page back to the letter', () => {
	const { ctx, win, doc, box, quiet, seen, up, media, body } = layoutStage();
	const page = pageText(doc);
	const boxes = body();
	win.scrollY = 40;
	const layout = standing(ctx);
	assert.equal(readSheets(layout), 3);
	assert.equal(up(), 'print rule, unseen, columns');
	assert.match(box.getAttribute('style'), /^color: red; overflow: clip !important;/, 'a scroll box is clipped in the columns');
	assert.equal(doc.querySelectorAll('[data-pe-closed]').length, 1, 'the closed dropdown is marked');
	assert.deepEqual([media(), quiet.disabled], [[...ON_PAPER], true], 'the print rules are in force');
	const laid = pageText(doc);
	const frame = doc.head.firstElementChild;

	// At rest twice over: the page's own boxes are as the page has them, for the change that is coming.
	seen.length = 0;
	layout.rest();
	layout.rest();
	assert.equal(layout.resting(), true);
	assert.equal(body(), boxes);
	assert.equal(up(), 'print rule, unseen');
	assert.deepEqual([media(), quiet.disabled], [[...ON_PAPER], true], 'the print rules stay in force');
	assert.deepEqual(seen, [], 'no question that lays the page out, no scroll');

	layout.up();
	assert.equal(layout.resting(), false);
	assert.equal(pageText(doc), laid, 'the very same layout');
	assertSame(doc.head.firstElementChild, frame, 'in the frame that stood');
	assert.equal(readSheets(layout), 3);
	assert.equal(seen.filter((what) => what.startsWith('scroll')).length, 0);

	// (Ended at rest, as when the settle's last step changed the page.)
	layout.rest();
	layout.end();
	layout.end();
	assert.equal(pageText(doc), page);
	assert.deepEqual([media(), quiet.disabled], [[...ON_SCREEN], false]);
	assert.throws(() => layout.up(), /ended/);
	assert.equal(pageText(doc), page, 'nothing goes up after the end');
});

test('the layout asks its first question about a style only with the probe and the browser\'s print rule in, the first time and again', () => {
	const { ctx, seen } = layoutStage();
	const layout = standing(ctx);
	// (The very first are the margins', asked with the page as on screen.)
	const questions = seen.filter((what) => what.startsWith('style'));
	assert.deepEqual([questions[0], questions[1]], ['style: ', 'style: print rule, unseen, probe']);
	assert.equal(questions.filter((what) => what === 'style: ').length, 1);
	layout.rest();
	seen.length = 0;
	layout.up();
	assert.equal(seen[0], 'style: print rule, unseen, probe', 'the margins are not read again, under the print rules');
	layout.end();
});

test('a style sheet that changed while the columns were down: the frame is put up whole again, for the page as it now is', () => {
	const { ctx, win, doc, quiet, seen, up, media, add } = layoutStage();
	const page = pageText(doc);
	win.scrollY = 40;
	const layout = standing(ctx);
	const frame = doc.head.firstElementChild;
	layout.rest();
	// (A component's rules come in while the settle works; the browser moved the scroll of a page grown short.)
	add('screen');
	win.scrollY = 0;
	seen.length = 0;
	layout.up();
	assert.deepEqual(media(), [...ON_PAPER, 'not all'], 'the new list too has its answer on paper');
	assert.deepEqual([up(), quiet.disabled, doc.head.firstElementChild === frame], ['print rule, unseen, columns', true, false]);
	assert.deepEqual(seen.slice(0, 3), ['laid out', 'scroll 0 40', 'style: print rule, unseen, probe'], 'the page laid out for the screen in between, its scroll put back');
	assert.equal(readSheets(layout), 3);
	layout.end();
	assert.equal(pageText(doc), page);
	assert.deepEqual([media(), quiet.disabled], [[...ON_SCREEN, 'screen'], false], 'every list is given back as it was');
});

test('a layout kept for the preview: a change made with it is the page\'s own, under the layout\'s marks, and stays when the layout goes', () => {
	const { ctx, doc, box, bare, up, media, body } = layoutStage();
	const page = pageText(doc);
	const layout = standing(ctx);
	const marked = box.getAttribute('style');
	const atWrite = [];
	const more = layout.keep([box, bare, doc.getElementById('first')], () => {
		atWrite.push(box.getAttribute('style'), bare.getAttribute('style'));
		for (const one of [box, bare]) ctx.ledger.style(one, '--pe-rule-cut', 'a picture');
	});
	assert.deepEqual(atWrite, ['color: red;', null], 'written on the boxes as the page has them, so the ledger notes the page\'s style, not the layout\'s');
	assert.equal(box.getAttribute('style'), marked.replace('color: red;', 'color: red; --pe-rule-cut: a picture;'), 'the layout\'s marks are back over it');
	assert.match(bare.getAttribute('style'), /^--pe-rule-cut: a picture; overflow: clip !important;/);
	assert.deepEqual([more.W, more.H, more.pitch, more.originX, more.repeats], [663, 879, 759, 0, []]);
	assert.deepEqual(['sheetOf', 'lastSheetOf', 'textSheetOf', 'colOfX'].filter((name) => typeof more[name] !== 'function'), [], 'what `show` adds');

	// The preview's from here on: the settle's end takes nothing of it down.
	layout.end();
	layout.rest();
	assert.equal(up(), 'print rule, unseen, columns');
	assert.throws(() => layout.keep(), /no layout stands/);
	unshow(ctx);
	assert.deepEqual([up(), media()], ['', [...ON_SCREEN]]);
	assert.deepEqual([box.getAttribute('style'), bare.getAttribute('style')], ['color: red; --pe-rule-cut: a picture;', '--pe-rule-cut: a picture;'], 'the change stays');
	const changed = body();
	unshow(ctx);
	assert.equal(body(), changed, 'taken away once');
	ctx.ledger.restore();
	assert.equal(pageText(doc), page, 'and is the ledger\'s to take back');
});

test('a change that fails while a layout is being kept: the layout\'s marks are back, it still stands and is not the preview\'s; its end gives every box the style it then has', () => {
	const { ctx, doc, box, bare, up } = layoutStage();
	const page = pageText(doc);
	const layout = standing(ctx);
	const marked = box.getAttribute('style');
	assert.throws(() => layout.keep([box, bare], () => {
		ctx.ledger.style(bare, '--pe-rule-cut', 'a picture');
		throw new Error('the next would not take it');
	}), /would not take it/);
	assert.deepEqual([box.getAttribute('style'), up(), ctx.cache.has('measure:shown')], [marked, 'print rule, unseen, columns', false]);
	assert.match(bare.getAttribute('style'), /^--pe-rule-cut: a picture; overflow: clip !important;/);
	layout.end();
	assert.deepEqual([box.getAttribute('style'), bare.getAttribute('style'), up()], ['color: red;', '--pe-rule-cut: a picture;', '']);
	ctx.ledger.restore();
	assert.equal(pageText(doc), page);
});

test('a layout that cannot be made, or not made again, leaves nothing of itself behind: the page is back to the letter when its caller hears of it', () => {
	const { ctx, win, doc, quiet, media } = layoutStage();
	const page = pageText(doc);
	const rect = doc.body.getBoundingClientRect;
	const broken = () => {
		throw new Error('no box to be had');
	};
	const asFound = () => [pageText(doc) === page, media(), quiet.disabled];
	// (The body is asked for its box once the columns are in: everything the layout changes is changed by then.)
	doc.body.getBoundingClientRect = broken;
	assert.throws(() => standing(ctx), /no box to be had/);
	assert.deepEqual(asFound(), [true, [...ON_SCREEN], false]);

	doc.body.getBoundingClientRect = rect;
	win.scrollY = 40;
	const layout = standing(ctx);
	layout.rest();
	win.scrollY = 0;
	doc.body.getBoundingClientRect = broken;
	assert.throws(() => layout.up(), /no box to be had/);
	assert.deepEqual([...asFound(), win.scrollY], [true, [...ON_SCREEN], false, 40]);
	assert.throws(() => readSheets(layout), /ended/);
});

test('unshowWhole(): a kept layout nobody shows goes as a measure\'s own does, the page laid out again and its scroll put back; unshow() only takes it away', () => {
	const { ctx, win, doc, seen } = layoutStage();
	const page = pageText(doc);
	const kept = () => {
		win.scrollY = 40;
		const layout = standing(ctx);
		layout.keep();
		// (While the columns stand the page is one sheet tall: the browser moves the scroll to the top.)
		win.scrollY = 0;
		seen.length = 0;
	};
	kept();
	unshowWhole(ctx);
	assert.equal(pageText(doc), page);
	assert.deepEqual(seen, ['laid out', 'scroll 0 40']);
	unshowWhole(ctx);
	assert.equal(seen.length, 2, 'there is none any more');
	kept();
	unshow(ctx);
	assert.deepEqual([pageText(doc) === page, seen], [true, []], 'the preview scrolls nothing: the options step holds the window at its top');
	// One that cannot be taken away whole: the scroll is put back all the same, and the failure is the caller's to hear.
	ctx.cache.set('measure:shown', {
		undo() {
			throw new Error('a part would not go');
		},
		scroll: [0, 40],
	});
	assert.throws(() => unshowWhole(ctx), /a part would not go/);
	assert.deepEqual([win.scrollY, ctx.cache.has('measure:shown')], [40, false]);
});
