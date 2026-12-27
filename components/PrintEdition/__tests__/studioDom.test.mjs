/**
 * studioDom.test.mjs: the parts of the options step's browser helpers (../Studio/dom.js) that need no layout,
 * driven with the engine's fake DOM (shared/lib/print/__tests__/fakeDom.mjs):
 *   - the section list reads the page's second-level headings as a reader sees them: no anchor link, nothing
 *     the edition added, a formula as its TeX source; a heading without an id is not offered;
 *   - the reader's own colour mode is the edition's record of it while on, else the page's;
 *   - the count waits for the reader to stop choosing, then for an idle moment, and a newer choice drops the
 *     older wait (the prototype's countSoon); where Tab must wrap to stay inside the dialog;
 *   - the focus after a print: given back to the control that had it, without a scroll, and looked after for long enough
 *     that a control which the preview brings back late still gets it;
 *   - how the step uses that timing, read in its source (../Studio/Studio.jsx): it opens busy, its first count
 *     waits only for the dialog to be drawn, leaving calls that off, and a choice made before it is worked in
 *     all the same; a print that waits has a mark of its own on the dialog, for which the bar runs and nothing else;
 *     and how its waits stand: one at a time, the page's watch asked for where the sheets are up, all of them ended by
 *     leaving.
 * What needs a layout (the rows that stack, the fades, the stops Tab takes) is proven in a browser, and so is
 * the step as it runs.
 * To change it: a new helper of dom.js that needs no layout gets a test here. Run with `node --test` on this
 * file in a site.
 */

import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSame, docsPage, fakeWindow, h } from '../../../lib/print/__tests__/fakeDom.mjs';
import { sel } from '../../../lib/print/selectors.js';
import { BESIDE_FROM, COUNT_DELAY_MS, IDLE_FALLBACK_MS, IDLE_TIMEOUT_MS, NARROW_UP_TO, SHORT_UP_TO, TOOL_OPEN_FROM, BAR_MS, afterPaint, countTimer, FOCUS_FRAMES, findMark, focusAfterPrint, focusMark, headingText, layoutOf, readerMode, sectionsOf, toolFolded, wrapTarget, runBar } from '../Studio/dom.js';

test('the section list: one entry per second-level heading with an id, named as a reader sees it', () => {
	const win = fakeWindow();
	const { doc, text } = docsPage(win);
	const third = h(doc, 'h2', { id: 'third' }, h(doc, 'span', { class: 'pe-hnum', 'data-pe-gen': '' }, '3'), 'Sum of ',
		h(doc, 'span', { class: 'katex' }, h(doc, 'span', { class: 'katex-mathml' }, h(doc, 'annotation', {}, 'x^2')), h(doc, 'span', { class: 'katex-html', 'aria-hidden': 'true' }, 'x2')),
		' terms');
	text.appendChild(third);
	text.appendChild(h(doc, 'h2', {}, 'No id'));
	text.appendChild(h(doc, 'div', {}, h(doc, 'h2', { id: 'nested' }, 'Not a section of the text')));
	const sections = sectionsOf({ text, sel });
	assert.deepEqual(sections, [
		{ id: 'first', n: 1, label: 'First section' },
		{ id: 'second', n: 2, label: 'Area given by' },
		{ id: 'third', n: 3, label: 'Sum of x^2 terms' },
	]);
	assert.equal(headingText(third, sel), 'Sum of x^2 terms', 'the edition\'s number is left out, the formula read as written');
	assert.deepEqual(sectionsOf(null), [], 'no edition, no list');
});

test('the reader\'s own colour mode: the edition\'s record while on, else the page\'s', () => {
	const win = fakeWindow();
	const { doc, html } = docsPage(win);
	assert.equal(readerMode(doc), 'dark', 'the page\'s data-theme');
	html.setAttribute('data-pe-ui', 'light');
	html.setAttribute('data-theme', 'dark');
	assert.equal(readerMode(doc), 'light', 'while on, data-theme is the edition\'s tone, not the reader\'s mode');
	html.removeAttribute('data-pe-ui');
	html.removeAttribute('data-theme');
	assert.equal(readerMode(doc), 'light');
});

test('the layout comes from the real window: narrow up to a width, short only when narrow, touch when narrow or the pointer is coarse', () => {
	const windowOf = (innerWidth, innerHeight, coarse) => ({ innerWidth, innerHeight, matchMedia: (query) => ({ matches: query === '(pointer: coarse)' && coarse }) });
	assert.deepEqual(layoutOf(windowOf(1280, 900, false)), { narrow: false, short: false, touch: false });
	assert.deepEqual(layoutOf(windowOf(1024, 700, false)), { narrow: false, short: false, touch: false });
	assert.deepEqual(layoutOf(windowOf(1280, 400, false)), { narrow: false, short: false, touch: false }, 'a wide window is never short');
	assert.deepEqual(layoutOf(windowOf(1280, 900, true)), { narrow: false, short: false, touch: true }, 'a tablet: wide, with a finger');
	assert.deepEqual(layoutOf(windowOf(390, 844, true)), { narrow: true, short: false, touch: true });
	assert.deepEqual(layoutOf(windowOf(NARROW_UP_TO, 844, false)), { narrow: true, short: false, touch: true }, 'narrow up to and with the limit');
	assert.deepEqual(layoutOf(windowOf(NARROW_UP_TO + 1, 844, false)), { narrow: false, short: false, touch: false });
	assert.deepEqual(layoutOf(windowOf(BESIDE_FROM - 1, SHORT_UP_TO, false)), { narrow: true, short: true, touch: true }, 'narrow and low: the panel alone');
	assert.deepEqual(layoutOf(windowOf(640, SHORT_UP_TO + 1, false)), { narrow: true, short: false, touch: true });
	assert.deepEqual(layoutOf(windowOf(BESIDE_FROM, SHORT_UP_TO, false)), { narrow: false, short: false, touch: false }, 'low, with room beside the panel: the sheet stays');
	assert.deepEqual(layoutOf(windowOf(844, 390, true)), { narrow: false, short: false, touch: true }, 'a phone held sideways: the sheet beside the panel, targets for a finger');
	assert.deepEqual(layoutOf(windowOf(800, 500, false)), { narrow: false, short: false, touch: false }, 'a laptop at 200 % zoom');
	assert.deepEqual(layoutOf({ innerWidth: 1280, innerHeight: 900 }), { narrow: false, short: false, touch: false }, 'a window that cannot be asked about its pointer');
});

test('the report tool starts open where the choices keep their room: a wide window that is not low', () => {
	assert.equal(toolFolded({ innerWidth: 1280, innerHeight: 900 }), false);
	assert.equal(toolFolded({ innerWidth: 1280, innerHeight: TOOL_OPEN_FROM }), false, 'open from the limit up');
	assert.equal(toolFolded({ innerWidth: 1280, innerHeight: TOOL_OPEN_FROM - 1 }), true, 'a low window');
	assert.equal(toolFolded({ innerWidth: 1024, innerHeight: 700 }), true);
	assert.equal(toolFolded({ innerWidth: NARROW_UP_TO, innerHeight: 1200 }), true, 'a narrow window, however tall');
	assert.equal(toolFolded({ innerWidth: 390, innerHeight: 844 }), true);
});

test('the count waits for the reader to stop choosing, then for an idle moment; a newer choice drops the older wait', () => {
	const win = fakeWindow();
	let runs = 0;
	const timer = countTimer(win);
	timer.soon(() => (runs += 1));
	assert.deepEqual(win.timers.map((each) => each.ms), [COUNT_DELAY_MS]);
	timer.soon(() => (runs += 10));
	win.runTimers();
	assert.equal(runs, 0, 'after the delay comes the idle wait');
	assert.deepEqual(win.timers.map((each) => each.ms), [IDLE_FALLBACK_MS], 'a window with no idle callback waits a little instead');
	win.runTimers();
	assert.equal(runs, 10, 'only the newer choice is counted');
	timer.soon(() => (runs += 100));
	timer.cancel();
	win.runTimers();
	win.runTimers();
	assert.equal(runs, 10, 'a cancelled count never runs');
});

test('afterPaint: the work runs after the next frame, in a task of its own, once; called off, it never runs', () => {
	const frames = [];
	const timers = new Map();
	let ids = 0;
	const win = {
		requestAnimationFrame: (run) => { frames.push(run); return frames.length; },
		cancelAnimationFrame: (id) => { frames[id - 1] = null; },
		setTimeout: (run) => { ids += 1; timers.set(ids, run); return ids; },
		clearTimeout: (id) => { timers.delete(id); },
	};
	const flushFrames = () => { for (const run of frames.splice(0)) if (run) run(); };
	const flushTimers = () => { for (const [id, run] of Array.from(timers)) { timers.delete(id); run(); } };
	let ran = 0;
	afterPaint(win, () => { ran += 1; });
	assert.equal(ran, 0, 'nothing in the task that asked');
	flushTimers();
	assert.equal(ran, 0, 'nothing before the frame');
	flushFrames();
	assert.equal(ran, 0, 'the frame only starts the task');
	flushTimers();
	assert.equal(ran, 1, 'the work ran after the frame');
	flushFrames();
	flushTimers();
	assert.equal(ran, 1, 'once');

	const off = afterPaint(win, () => { ran += 1; });
	off();
	flushFrames();
	flushTimers();
	assert.equal(ran, 1, 'called off before the frame');
	const late = afterPaint(win, () => { ran += 1; });
	flushFrames();
	late();
	flushTimers();
	assert.equal(ran, 1, 'called off between the frame and the task');

	// a window without frames: a timer of no length
	const plain = { setTimeout: win.setTimeout, clearTimeout: win.clearTimeout };
	afterPaint(plain, () => { ran += 1; });
	flushTimers();
	assert.equal(ran, 2);
});

test('runBar: the stage\'s ::before is moved from side to side by transform alone, and stopped; where nothing can move it, nothing is touched', () => {
	const calls = [];
	let cancelled = 0;
	const stageOf = (effect) => ({
		animate: (frames, how) => {
			calls.push({ frames, how });
			return { effect, cancel: () => { cancelled += 1; } };
		},
	});
	const quiet = { matchMedia: () => ({ matches: false }) };
	const stop = runBar(quiet, stageOf({ pseudoElement: '::before' }));
	assert.equal(typeof stop, 'function');
	assert.equal(calls.length, 1);
	assert.deepEqual(calls[0].how, { duration: BAR_MS, iterations: Infinity, easing: 'linear', pseudoElement: '::before' });
	assert.deepEqual(calls[0].frames.map((frame) => Object.keys(frame).sort().join(' ')), ['opacity transform', 'opacity transform'], 'transform and opacity only: what a browser animates off the page\'s thread');
	assert.deepEqual(calls[0].frames.map((frame) => frame.transform), ['translateX(-100%)', 'translateX(100%)']);
	assert.equal(cancelled, 0);
	stop();
	assert.equal(cancelled, 1, 'stopped when the step is busy no more');

	// a reader who asks for no motion: the line stands still
	assert.equal(runBar({ matchMedia: (query) => ({ matches: query === '(prefers-reduced-motion: reduce)' }) }, stageOf({ pseudoElement: '::before' })), null);
	assert.equal(calls.length, 1, 'nothing was asked of the stage');
	// a browser that does not know `pseudoElement` would move the stage itself: called off at once
	assert.equal(runBar(quiet, stageOf({})), null);
	assert.equal(calls.length, 2);
	assert.equal(cancelled, 2);
	assert.equal(runBar(quiet, stageOf(null)), null);
	assert.equal(cancelled, 3);
	// no stage, a stage that cannot animate, one that throws, a window that cannot say what the reader asks
	assert.equal(runBar(quiet, null), null);
	assert.equal(runBar(quiet, {}), null);
	assert.equal(runBar(quiet, { animate: () => { throw new Error('no'); } }), null);
	assert.equal(typeof runBar({}, stageOf({ pseudoElement: '::before' })), 'function');
});

test('where the browser has an idle callback, the count asks for it with a time limit', () => {
	const win = fakeWindow();
	const asked = [];
	win.requestIdleCallback = (run, how) => {
		asked.push(how);
		return win.setTimeout(run, 0);
	};
	win.cancelIdleCallback = (id) => win.clearTimeout(id);
	let runs = 0;
	const timer = countTimer(win);
	timer.soon(() => (runs += 1));
	win.runTimers();
	assert.deepEqual(asked, [{ timeout: IDLE_TIMEOUT_MS }]);
	timer.cancel();
	win.runTimers();
	assert.equal(runs, 0, 'cancelled while waiting for idle');
	timer.soon(() => (runs += 1));
	win.runTimers();
	win.runTimers();
	assert.equal(runs, 1);
});

test('Tab wraps from the last stop to the first, and Shift+Tab from the first to the last; elsewhere the browser moves', () => {
	// Stand-ins in document order: compareDocumentPosition says FOLLOWING (4) for a later one.
	const stops = [0, 1, 2].map((at) => ({ at, compareDocumentPosition: (other) => (other.at > at ? 4 : 2) }));
	const heading = { at: -1, compareDocumentPosition: (other) => (other.at > -1 ? 4 : 2) };
	assertSame(wrapTarget(stops, stops[2], false), stops[0]);
	assertSame(wrapTarget(stops, stops[0], true), stops[2]);
	assertSame(wrapTarget(stops, heading, true), stops[2], 'Shift+Tab from the heading, which Tab never stops at');
	assert.equal(wrapTarget(stops, heading, false), null, 'Tab from the heading reaches the first stop by itself');
	assert.equal(wrapTarget(stops, stops[1], false), null);
	assert.equal(wrapTarget(stops, stops[1], true), null);
	assert.equal(wrapTarget([], stops[0], false), null);
});

/** Runs every frame a focusAfterPrint() may still ask for. */
function allFrames(win) {
	for (let n = 0; n <= FOCUS_FRAMES; n++) win.runTimers();
}

test('focusAfterPrint: when the browser\'s print dialog closes the focus goes back to the control that started the print', () => {
	const win = fakeWindow();
	const doc = win.document;
	win.cancelAnimationFrame = (id) => win.clearTimeout(id);
	const print = doc.body.appendChild(h(doc, 'button', { class: 'pe-s-print' }));
	const other = doc.body.appendChild(h(doc, 'button', {}));
	print.focus();
	focusAfterPrint(win, print);
	doc.activeElement = doc.body; // the page laid out for paper: the browser moved the focus to the body
	win.dispatchEvent({ type: 'afterprint' });
	assert.equal(doc.activeElement, print, 'on afterprint');
	doc.activeElement = doc.body; // and again when it falls to the body in the frames after it
	win.runTimers();
	assert.equal(doc.activeElement, print, 'a frame later');
	other.focus(); // the reader is somewhere else by then: left there
	allFrames(win);
	assert.equal(doc.activeElement, other);
	doc.activeElement = doc.body;
	win.dispatchEvent({ type: 'afterprint' });
	allFrames(win);
	assert.equal(doc.activeElement, doc.body, 'once: a later print of the page is not this one');
	// Cancelled (the step closed, or a second print asked for): nothing moves.
	const cancel = focusAfterPrint(win, print);
	cancel();
	win.dispatchEvent({ type: 'afterprint' });
	allFrames(win);
	assert.equal(doc.activeElement, doc.body);
	const late = focusAfterPrint(win, print);
	win.dispatchEvent({ type: 'afterprint' });
	assert.equal(doc.activeElement, print);
	doc.activeElement = doc.body;
	late();
	allFrames(win);
	assert.equal(doc.activeElement, doc.body, 'cancelled between two frames');
	// A control no longer on the page, or none, and no fallback: nothing to give the focus to.
	focusAfterPrint(win, print);
	doc.body.removeChild(print);
	win.dispatchEvent({ type: 'afterprint' });
	allFrames(win);
	assert.equal(doc.activeElement, doc.body);
	assert.equal(typeof focusAfterPrint(win, doc.body), 'function');
	assert.equal(typeof focusAfterPrint(win, null), 'function');
});

test('focusMark and findMark: a control of the dialog found again after the preview drew it afresh; Print only when it never came back', () => {
	const win = fakeWindow();
	const doc = win.document;
	win.cancelAnimationFrame = (id) => win.clearTimeout(id);
	const box = doc.body.appendChild(h(doc, 'dialog', {}));
	const turns = box.appendChild(h(doc, 'div', {}));
	const first = turns.appendChild(h(doc, 'button', { class: 'pe-preview-turn' }, 'Table 1'));
	turns.appendChild(h(doc, 'button', { class: 'pe-preview-turn' }, 'Table 2'));
	const print = box.appendChild(h(doc, 'button', { class: 'pe-s-print' }, 'Print'));
	assert.equal(focusMark(doc.body, box), null, 'outside the dialog');
	assert.equal(focusMark(box, box), null, 'the dialog itself');
	const mark = focusMark(first, box);
	assert.equal(findMark(mark, box), first, 'itself while it is on the page');
	assert.equal(findMark(null, box), null);
	// The sheets come down for the print: the switches are gone at afterprint and drawn afresh three frames on.
	first.focus();
	turns.removeChild(first);
	doc.activeElement = doc.body;
	focusAfterPrint(win, () => findMark(mark, box), () => print);
	win.dispatchEvent({ type: 'afterprint' });
	assert.equal(doc.activeElement, doc.body, 'not Print while the switch may still come back');
	win.runTimers();
	win.runTimers();
	const again = turns.appendChild(h(doc, 'button', { class: 'pe-preview-turn' }, 'Table 1'));
	assert.equal(findMark(mark, box), again, 'the one drawn in its place');
	win.runTimers();
	assert.equal(doc.activeElement, again, 'the focus goes back to the switch drawn afresh');
	allFrames(win);
	assert.equal(doc.activeElement, again);
	// Gone for good: Print, at the last frame.
	turns.removeChild(again);
	doc.activeElement = doc.body;
	focusAfterPrint(win, () => findMark(mark, box), () => print);
	win.dispatchEvent({ type: 'afterprint' });
	for (let n = 0; n < FOCUS_FRAMES - 1; n++) win.runTimers();
	assert.equal(doc.activeElement, doc.body, 'not before the last frame');
	win.runTimers();
	assert.equal(doc.activeElement, print);
});

test('the focus is given back without a scroll, to the control that had it and to Print in its place: a panel that the reader has moved on stays where it is', () => {
	// (printLift's moves give it back so: studioLift.test.mjs. This is the care for it after the print)
	for (const gone of [false, true]) {
		const win = fakeWindow();
		const doc = win.document;
		const [control, print] = ['pe-s-tone', 'pe-s-print'].map((name) => doc.body.appendChild(h(doc, 'button', { class: name })));
		const still = [];
		for (const button of [control, print]) {
			button.focus = (how) => {
				still.push([button.className, Boolean(how && how.preventScroll)]);
				doc.activeElement = button;
			};
		}
		focusAfterPrint(win, control, () => print);
		if (gone) doc.body.removeChild(control);
		win.dispatchEvent({ type: 'afterprint' });
		allFrames(win);
		assert.deepEqual(still, [[gone ? 'pe-s-print' : 'pe-s-tone', true]]);
	}
});

test('the focus is looked after for long enough that a control which the preview brings back at its second try after a print still gets it, on a screen of 120 frames a second too', () => {
	// (the preview puts its sheets back in a task after the print, and where that fails tries again a moment later:
	//  lib/print/preview/pager.js > RESTORE. Print takes the focus at the last frame, and keeps it)
	const pager = readFileSync(new URL('../../../lib/print/preview/pager.js', import.meta.url), 'utf8');
	const [, everyMs] = /^const RESTORE = [^;]*\beveryMs: (\d+)/m.exec(pager) ?? [];
	assert.ok(Number(everyMs) > 0, 'the pager names the time between two tries');
	for (const rate of [60, 120]) {
		const win = fakeWindow();
		const doc = win.document;
		const box = doc.body.appendChild(h(doc, 'dialog', {}));
		const print = box.appendChild(h(doc, 'button', { class: 'pe-s-print' }, 'Print'));
		const turnButton = () => box.appendChild(h(doc, 'button', { class: 'pe-preview-turn' }, 'Table 1'));
		const before = turnButton();
		const mark = focusMark(before, box);
		focusAfterPrint(win, () => findMark(mark, box), () => print);
		box.removeChild(before);
		win.dispatchEvent({ type: 'afterprint' });
		for (let ms = 0; ms < Number(everyMs); ms += 1000 / rate) win.runTimers();
		const again = turnButton();
		win.runTimers();
		assertSame(doc.activeElement, again, `${rate} frames a second`);
	}
});

/** The options step's source, without its comments. */
const CODE = readFileSync(new URL('../Studio/Studio.jsx', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

/** One function or effect of the step, from the text it starts with to the line that closes it. */
function stepPart(start) {
	const from = CODE.indexOf(`\n\t${start}`);
	assert.ok(from > 0 && CODE.indexOf(`\n\t${start}`, from + 1) < 0, `the step has one ${start}`);
	return CODE.slice(from, CODE.indexOf('\n\t}', from + 1));
}

/** Where a text stands in a part of the step: it must be there once. */
function placeOf(text, part) {
	const at = part.indexOf(text);
	assert.ok(at >= 0 && part.indexOf(text, at + 1) < 0, `once: ${text}`);
	return at;
}

const OPENING_EFFECT = 'useLayoutEffect(() => {\n\t\tclosing.current = false;';

/** The opening's second beat (the edition on, the panel drawn, the first count on its way) and the wait before it. */
const PUT_ON = 'function putOn(edition, focusBefore) {';
const WHEN_PREPARED = 'function whenPrepared(edition, then) {';

test('the options step opens busy, and only a count that was made ends that: until then the preview lays no sheet out', () => {
	assert.match(CODE, /const \[busy, setBusy\] = useState\(true\);/);
	assert.match(CODE, /<Preview edition=\{edition\} [^>]*settling=\{busy\}/, 'the preview waits (Preview.jsx: settling)');
	assert.match(CODE, /data-busy=\{busy \? '' : undefined\}/, 'and the bar runs');
	assert.equal((CODE.match(/setBusy\(false\)/g) || []).length, 1);
	const count = stepPart('function countNow(now = false) {');
	assert.ok(placeOf('edition.count()', count) < placeOf('setBusy(false)', count), 'the count first: it hands its layout to the preview while that still waits');
});

test('the options step opens the edition with no choices of its own: what it starts with is the engine\'s to say (the page as on screen)', () => {
	// (lib/print/options.js, STARTING AS ON SCREEN: an enter with nothing given takes the session's look and never what
	// of the page was printed the last time; a set of options handed over here would be printed as it is)
	const opening = stepPart(PUT_ON);
	assert.match(opening, /const facts = edition\.enter\(null, \{ studio: tallNow\.current \? 'tall' : true, focus: focusBefore \}\);/);
	assert.equal((CODE.match(/\.enter\(/g) || []).length, 1, 'and the step enters nowhere else');
	assert.equal((CODE.match(/\.apply\(/g) || []).length, 1, 'every change after that is a patch of what the reader chose in the step');
	const work = stepPart('function work() {');
	assert.match(work, /const patch = waiting\.current;/);
	assert.match(work, /edition\.apply\(patch\)/);
});

test('a count waits for the faces the edition calls for, where one is on its way; a print that waits for nothing counts with what is there', () => {
	const faces = stepPart('function facesOf(edition) {');
	assert.match(faces, /return typeof edition\.faces === 'function' \? edition\.faces\(\) : null;/, 'an edition that cannot say has nothing to wait for');
	const count = stepPart('function countNow(now = false) {');
	assert.match(
		count,
		/const options = due\.current;\s*const wait = now \? null : facesOf\(edition\);\s*if \(wait\) \{\s*wait\.then\(\(\) => \{\s*if \(held\.current === edition && edition\.entered && due\.current === options\) countNow\(true\);\s*\}\);\s*return;\s*\}\s*due\.current = null;/,
		'nothing is counted, and the count stays due, until the faces are there: then counted with what is there, if the same count is still due',
	);
	assert.ok(placeOf('const wait = now ? null : facesOf(edition);', count) < placeOf('edition.count()', count), 'asked before the count');
	assert.equal((count.match(/countNow\(true\)/g) || []).length, 1, 'the count after the wait waits no second time: a face that never comes holds nothing up twice');
	const acts = stepPart('const act = {');
	const print = acts.slice(placeOf('\n\t\tprint(event) {', acts));
	// (The edition's print() answers a promise where it waits for what the choices ask for, a document's pages say, or
	// for a face or a picture, and nothing where it prints at once: lifecycle.js. A print that waits has its count wait
	// with it, so the step does not say a settled number of sheets while the sheets that print are not counted yet.)
	assert.match(print, /const waits = edition\.print\(\);\s*countNow\(!waits\);/, 'what prints at once is counted now; where the print waits, the count waits with it');
	assert.equal(/countNow\(true\)/.test(print), false, 'no count is said to be settled before the print says whether it waits');
	assert.equal(/countNow\(\);/.test(print), false);
	// (every other count may wait)
	assert.equal((CODE.match(/\bcountNow\(\);/g) || []).length, 2, 'the first count and the count after a choice');
});

test('a print that waits is said on the dialog by a mark of its own, beside the one of a step that is busy: the bar runs for either, and nothing else is told of it', () => {
	// ("(a print that waits for something that is on its way: act.print)"; "The bar runs until the print has gone out
	//  (data-waits: the bar alone, the sheets stay as they are)"; what comes of it is run in studioLateFaces.test.mjs)
	assert.match(CODE, /const \[waits, setWaits\] = useState\(false\);/, 'a step that opens has no print that waits');
	assert.match(CODE, /data-busy=\{busy \? '' : undefined\}\s*data-waits=\{waits \? '' : undefined\}/, 'each mark by its own state');
	assert.match(CODE, /useLayoutEffect\(\(\) => \{\s*if \(!busy && !waits\) return undefined;\s*return runBar\(window, stage\.current\) \|\| undefined;\s*\}, \[busy, waits\]\);/, 'the bar for the one or the other');
	assert.match(CODE, /settling=\{busy\}/, 'the preview is told of a busy step alone: the sheets stay up while a print waits');
	const acts = stepPart('const act = {');
	const print = acts.slice(placeOf('\n\t\tprint(event) {', acts), placeOf('\n\t\tfoldSections:', acts));
	assert.match(
		print,
		/countNow\(!waits\);\s*if \(waits && typeof waits\.then === 'function'\) \{\s*setWaits\(true\);\s*const gone = \(\) => \{\s*printedAt\.current = performance\.now\(\);\s*setWaits\(false\);\s*\};\s*waits\.then\(gone, gone\);\s*\} else printedAt\.current = performance\.now\(\);\s*\},?\s*$/,
		'set with the promise the print answered, and taken off when that is kept or broken; and the moment a print was over is noted either way (studioAgain.test.mjs)',
	);
	assert.equal(/setBusy|setPending/.test(print), false, 'and it is no step that is busy, nor a count that is due');
	assert.equal((CODE.match(/setWaits\(/g) || []).length, 2, 'nobody else says so');
});

test('a face, a picture or a thing the engine prepares that arrives after a count even so has the sheets counted once more, unless a choice or a newer count came first, and only where one has come: AGAIN_MOST times as they come, after that once nothing has come for AGAIN_QUIET_MS; what is on its way still is waited for in turn, by one wait at a time', () => {
	// (what comes of it is run in studioLateFaces.test.mjs, studioLatePieces.test.mjs, studioAgain.test.mjs and
	//  studioWaits.test.mjs; this is how the functions stand in the step)
	const patient = stepPart('function lateFacesOf(edition) {');
	assert.match(patient, /return typeof edition\.faces === 'function' \? edition\.faces\(\{ patient: true \}\) : null;/, 'with no limit before a file has come (lifecycle.js), and none for an edition that cannot say');
	const count = stepPart('function countNow(now = false) {');
	assert.match(count, /due\.current = null;\s*again\.current = 0;\s*const standing = edition\.facts \? edition\.facts\.count : null;\s*const counted = edition\.count\(\);\s*setCount\(counted\);/, 'the count of the reader\'s choices begins the number anew');
	assert.equal((CODE.match(/again\.current = 0/g) || []).length, 1, 'and no other count does');
	assert.match(count, /setChangeKey\(\(key\) => key \+ 1\);\s*waitOn\(edition, options\);\s*if \(counted === standing && sheetsUp\(\)\) watchOn\(edition, options\);\s*$/, 'and the wait after it begins once it is made and shown; a count given back as it stood is watched from here, where its sheets are up');
	// ("every count the step makes begins a new one […], and what an older one hears is dropped")
	const wait = stepPart('function waitOn(edition, options) {');
	assert.match(wait, /turn\.current \+= 1;\s*const mine = turn\.current;\s*if \(resting\.current !== null\) window\.clearTimeout\(resting\.current\);\s*resting\.current = null;\s*const late = lateFacesOf\(edition\);\s*if \(late\) late\.then\(\(waited\) => countAgain\(edition, options, waited, mine, true\)\);\s*$/, 'a number of its own, the older one\'s timer gone, and the count after it is told what came and which wait heard it');
	const again = stepPart('function countAgain(edition, options, waited, mine, files = false) {');
	assert.match(again, /^\s*function [^{]*\{\s*if \(turn\.current !== mine\) return;/, 'first of all: only the wait that stands');
	assert.match(again, /if \(held\.current !== edition \|\| !edition\.entered \|\| edition\.options !== options\) return;/, 'the same edition with the same choices');
	assert.match(again, /if \(due\.current !== null \|\| waiting\.current !== null \|\| working\.current !== null\) return;/, 'no count due, no choice waiting or being worked in');
	// ("only where one of them has come (`waited.came`, `waited.pictures.came`), or where more of what the engine prepares is
	//  there than the page was dressed with (`waited.pieces` […]). A wait that ended with nothing arrived, a file failed or
	//  the faces let go, changes nothing on the page")
	assert.match(
		again,
		/if \(!waited \|\| !Array\.isArray\(waited\.came\) \|\| waited\.came\.length > 0 \|\| \(waited\.pictures && waited\.pictures\.came > 0\) \|\| waited\.pieces > 0\) \{\s*if \(again\.current < AGAIN_MOST \|\| \(waited && waited\.rested\)\) \{\s*again\.current \+= 1;\s*setCount\(edition\.count\(\{ fresh: true \}\)\);\s*setChangeKey\(\(key\) => key \+ 1\);\s*waitOn\(edition, options\);\s*return;\s*\}/,
		'settled afresh, and shown, where one of the three has come: so many times as they come, or once they have rested; and waited on from there, by a wait of that count\'s own',
	);
	assert.match(
		again,
		/return;\s*\}\s*if \(resting\.current !== null\) window\.clearTimeout\(resting\.current\);\s*resting\.current = window\.setTimeout\(\(\) => \{\s*resting\.current = null;\s*countAgain\(edition, options, \{ came: \[\], pieces: 1, rested: true \}, mine\);\s*\}, AGAIN_QUIET_MS\);\s*\}/,
		'past that number one timer, begun anew with each: what it brings is counted as a thing that came, by the same rules',
	);
	assert.match(CODE, /\nconst AGAIN_MOST = \d+;\n/);
	assert.match(CODE, /\nconst AGAIN_QUIET_MS = \d+;\n/);
	assert.match(
		again,
		/if \(!files\) return;\s*const late = lateFacesOf\(edition\);\s*if \(late\) late\.then\(\(next\) => countAgain\(edition, options, next, mine, true\)\);\s*$/,
		'where nothing was counted and it was the files that told, the same wait goes on for what is on its way still, however long it takes',
	);
	const rest = again.replace('function countAgain(edition, options, waited, mine, files = false) {', '');
	assert.equal(/\bfacesOf|countNow/.test(rest), false, 'no wait with a limit and no count of another kind');
	assert.equal(/setBusy|setPending/.test(again), false, 'the sheets stay up meanwhile');
	assert.equal((CODE.match(/\blateFacesOf\(/g) || []).length, 3, 'the function itself, a count\'s wait, and that wait going on');
	assert.equal((CODE.match(/\bwaitOn\(/g) || []).length, 3, 'the function itself, and once after each kind of count');
	assert.equal((CODE.match(/\bcountAgain\(/g) || []).length, 5, 'and nothing else counts again: the function itself, a count\'s wait, that wait going on, the timer, the page that changed');
	assert.equal((CODE.match(/\bturn\.current \+= 1/g) || []).length, 2, 'a wait gives its place up to the next one, and to the end of the step');
});

test('a page that changes under the edition is counted once more by the same rules: the watch is asked for where the preview says that its sheets are up, and after a count that was given back as it stood under such sheets, nowhere else; and leaving ends every wait', () => {
	// ("Asked each time the preview has put the sheets up (heard), and after a count of the step's that gave a standing number
	//  back while its sheets are up (countNow)"; what comes of it: studioWaits.test.mjs, lib/print/__tests__/unwatched.test.mjs)
	const watch = stepPart('function watchOn(edition, options) {');
	assert.match(
		watch,
		/const moved = typeof edition\.changed === 'function' \? edition\.changed\(\) : null;\s*if \(!moved \|\| watched\.current === moved\) return;\s*watched\.current = moved;\s*moved\.then\(\(changed\) => \{\s*if \(watched\.current === moved\) watched\.current = null;\s*if \(changed\) countAgain\(edition, options, \{ came: \[\], pieces: 1 \}, turn\.current\);\s*\}\);\s*$/,
		'one promise is listened to once, and what it tells is counted for the wait that stands then, as a thing that came',
	);
	const heard = stepPart('function heard(next) {');
	assert.match(heard, /if \(next && facts && due\.current === null && waiting\.current === null && working\.current === null\) watchOn\(edition, edition\.options\);\s*$/, 'the sheets are up, of the choices in force');
	assert.match(heard, /const facts = edition && edition\.entered \? edition\.facts : null;/);
	assert.equal((CODE.match(/\bwatchOn\(/g) || []).length, 3, 'the function itself, there, and after a standing count');
	assert.match(stepPart('function sheetsUp() {'), /const pager = pagerNow\.current;\s*return Boolean\(pager\) && \(!pager\.state \|\| pager\.state\.open === true\);\s*$/, 'up as the pager says; one that cannot say, as it was last heard of');
	assert.equal((CODE.match(/\.changed\(/g) || []).length, 1, 'and nobody else asks the engine');
	const leave = stepPart('function leave() {');
	assert.match(leave, /turn\.current \+= 1;\s*watched\.current = null;\s*if \(resting\.current !== null\) window\.clearTimeout\(resting\.current\);\s*resting\.current = null;/);
	assert.ok(placeOf('turn.current += 1;', leave) < placeOf('edition.exit()', leave), 'before the page is given back');
});

test('the first count waits for the dialog to be drawn and for nothing else, under a ref of its own that leaving calls off', () => {
	assert.match(CODE, /const opening = useRef\(null\);/);
	const open = stepPart(PUT_ON);
	assert.match(
		open,
		/opening\.current = afterPaint\(window, \(\) => \{\s*opening\.current = null;\s*if \(held\.current === edition && edition\.entered && edition\.options === options && due\.current === options\) countNow\(\);\s*\}\);/,
		'counted at once then, if the edition and its choices are still the same and no choice came first',
	);
	// (the count is due before the panel is rendered, and the panel is rendered at once: the frame the count waits
	// for draws the reader's choices; left to React's own time, the count could hold the page before they show)
	const due = placeOf('const options = edition.options;', open);
	const rendered = placeOf('flushSync(() => {', open);
	const counted = open.lastIndexOf('opening.current = afterPaint(');
	assert.ok(due < rendered && rendered < counted, 'due, rendered, then the wait for the frame');
	assert.match(open.slice(rendered, counted), /setView\(\{ facts, [^\n]*\}\);\s*setPending\(true\);\s*\}\);/, 'the panel and the pending count in one render');
	assert.equal(/countSoon|timer\.current/.test(open), false, 'no wait for a reader to stop choosing: nobody chose');
	assert.equal((CODE.match(/\bcountSoon\(\);/g) || []).length, 1, 'that wait is for a choice worked in');
	placeOf('countSoon();', stepPart('function work() {'));
	const leave = stepPart('function leave() {');
	assert.match(leave, /if \(opening\.current\) opening\.current\(\);\s*opening\.current = null;/);
	assert.ok(leave.indexOf('opening.current()') < placeOf('edition.exit()', leave), 'called off before the page is given back');
});

test('the dialog is drawn before the edition goes on: a press on the icon is answered at once, however long the page', () => {
	const open = stepPart(OPENING_EFFECT);
	const on = stepPart(PUT_ON);
	assert.equal((open.match(/afterPaint\(/g) || []).length, 1, 'one wait for a frame before the edition');
	assert.equal((on.match(/afterPaint\(/g) || []).length, 1, 'and one before the first count');
	const shown = placeOf('box.showModal();', open);
	const first = placeOf('opening.current = afterPaint(', open);
	const second = placeOf('opening.current = afterPaint(', on);
	const entered = placeOf('edition.enter(', on);
	// (between the two: what the engine prepares beside the page, where a press in the first instant of a visit found
	// it still on its way. The dialog is up and its bar runs; the page is dressed once, with it)
	assert.match(open.slice(first), /^opening\.current = afterPaint\(window, \(\) => \{\s*opening\.current = null;\s*whenPrepared\(edition, \(\) => putOn\(edition, focusBefore\)\);\s*\}\);/, 'shown, drawn, then the edition once what is prepared is there');
	assert.equal((CODE.match(/\bputOn\(/g) || []).length, 2, 'the edition goes on from there alone');
	assert.equal((CODE.match(/\bwhenPrepared\(/g) || []).length, 2);
	assert.ok(shown < first && entered < second, 'shown, drawn, entered, drawn, counted');
	const prepared = stepPart(WHEN_PREPARED);
	assert.match(prepared, /const early = typeof edition\.prepared === 'function' \? edition\.prepared\(\) : null;\s*if \(!early \|\| typeof early\.then !== 'function'\) \{\s*then\(\);\s*return;\s*\}/, 'nothing on its way, as at every other opening: the edition goes on in the same go');
	assert.match(prepared, /let off = false;\s*opening\.current = \(\) => \{\s*off = true;\s*\};/, 'a close during the wait calls the rest of the opening off, under the ref that leaving calls');
	assert.match(prepared, /const go = \(\) => \{\s*if \(off\) return;\s*opening\.current = null;\s*then\(\);\s*\};\s*early\.then\(go, go\);/, 'and a wait that breaks keeps nobody from the sheets');
	assert.equal(/held\.current = edition/.test(open), false, 'the step holds no edition until it is on');
	// (the focus: the dialog takes it as it opens, so the edition is told which element had it before)
	const noted = placeOf('const focusBefore = document.activeElement;', open);
	assert.ok(noted < shown, 'noted before the dialog takes the focus');
	assert.ok(placeOf("box.querySelector('h2').focus({ preventScroll: true });", open) < first, 'the heading has the focus in the first frame');
	// (the reader's place on the page: the edition notes it as it goes on, the window goes to the top after that)
	assert.ok(entered < placeOf('window.scrollTo(0, 0);', on), 'the window moves only once the edition has noted where it stood');
	assert.match(on.slice(entered, second), /if \(!facts \|\| !facts\.entered\) \{\s*close\(\);\s*return;\s*\}\s*held\.current = edition;/, 'an enter that fails closes the step');
	// (the handle of the phone's taller panel can be pulled in the first frame: the edition goes on as it stands then)
	assert.match(CODE, /const tallNow = useRef\(false\);\s*tallNow\.current = tall;/);
	// (as first drawn the stage holds no preview: it paints the desk, and the tone is the session's)
	assert.match(CODE, /data-tone=\{view \? view\.facts\.options\.tone : toneFirst\}/);
	assert.match(CODE, /<div className="pe-s-preview" ref=\{stage\}>\{view && edition && <Preview /, 'nothing stands in the stage until the edition is on');
});

test('a choice made before the first count drops it, and its own work is scheduled as any other choice\'s', () => {
	const choice = stepPart('function apply(patch) {');
	assert.ok(placeOf('due.current = null;', choice) < placeOf('afterPaint(', choice), 'the first count finds nothing due, and makes none');
	assert.match(choice, /if \(working\.current === null\) working\.current = afterPaint\(window, work\);/);
	assert.match(CODE, /const working = useRef\(null\);/);
	assert.equal(choice.includes('opening'), false, 'whether the first count still waits is not asked: under the same ref, this choice\'s work would never be scheduled');
	assert.equal(stepPart(OPENING_EFFECT).includes('working'), false);
	assert.match(choice, /setBusy\(true\);/, 'the papers wait on for its count');
});

test('a tile\'s press and Reset apply what the schema says, over the choices the reader sees', () => {
	// (schema.js tilePatch: a starting point is taken, or let go where it holds; a change that is still on its way counts)
	assert.match(CODE, /preset\(preset\) \{\s*if \(held\.current\) apply\(tilePatch\(preset, chosenOptions\(\), config\.defaults\)\);\s*\}/);
	assert.match(CODE, /apply\(resetPatch\(chosenOptions\(\), config\.defaults\)\);/);
	assert.equal(/withPreset|withoutPreset/.test(CODE), false, 'the step takes no starting point past the tile\'s rule');
});
