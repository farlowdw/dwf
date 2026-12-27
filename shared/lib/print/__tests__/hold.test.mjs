/**
 * hold.test.mjs: the hold of the page's window-size listeners while the browser prints (../hold.js), on a fake
 * window whose MediaQueryList is Node's own EventTarget, so adding, removing, `once`, `signal`, handleEvent
 * objects and the order of a dispatch are a real event target's. The tests play the browser by hand: a print's
 * beforeprint and afterprint, the frames after it and the time limit, and a query's new answer with its change
 * event. Covered: what is held and what is not, the fresh event at the end (only for a listener whose answer
 * changed), every way a listener is added and removed, the code editors' made-up print events, a second print
 * before the end, a second install, and a server with no window.
 * HOW TO CHANGE IT  A new rule of hold.js gets its case here. Run with `node --test` on this folder.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { holdWidthListeners, isHeldQuery } from '../hold.js';

const WIDTH = '(max-width:1000px)';

/** A fake window. Its MediaQueryList is an EventTarget; flip() is the browser's new answer and change event. */
function fakeWindow() {
	const listeners = {};
	const frames = [];
	const timers = [];
	class MediaQueryListEvent extends Event {
		constructor(type, init) {
			super(type);
			this.media = init.media;
			this.matches = init.matches;
		}
	}
	class MediaQueryList extends EventTarget {
		constructor(media, matches = false) {
			super();
			this.media = media;
			this.answer = matches;
		}

		get matches() {
			return this.answer;
		}

		addListener(listener) {
			this.addEventListener('change', listener);
		}

		removeListener(listener) {
			this.removeEventListener('change', listener);
		}

		flip(matches = !this.answer) {
			this.answer = matches;
			this.dispatchEvent(new MediaQueryListEvent('change', { media: this.media, matches }));
		}
	}
	return {
		MediaQueryList,
		MediaQueryListEvent,
		addEventListener(type, run) {
			(listeners[type] ||= []).push(run);
		},
		requestAnimationFrame(run) {
			frames.push(run);
		},
		setTimeout(run) {
			timers.push(run);
		},
		/** The browser's own print event, or one a script made (trusted false). */
		send(type, isTrusted = true) {
			for (const run of listeners[type] || []) run({ type, isTrusted });
		},
		frame() {
			frames.splice(0).forEach((run) => run());
		},
		timeLimit() {
			timers.splice(0).forEach((run) => run());
		},
		/** A whole print: beforeprint, what happens on paper, afterprint, what happens before the frames, two frames. */
		print(onPaper = () => {}, afterwards = () => {}) {
			this.send('beforeprint');
			onPaper();
			this.send('afterprint');
			afterwards();
			this.frame();
			this.frame();
		},
		listening: (type) => (listeners[type] || []).length,
	};
}

/** A window with the hold, a list for `media`, and a listener that writes down what it hears. */
function setUp(media = WIDTH, matches = false) {
	const win = fakeWindow();
	assert.equal(holdWidthListeners(win), true);
	const mql = new win.MediaQueryList(media, matches);
	const heard = [];
	const listener = function (event) {
		heard.push({ matches: event.matches, self: this === mql, target: event.target === mql });
	};
	return { win, mql, heard, listener };
}

test('a query about the window\'s size is held; one that names print, or is about something else, is not', () => {
	for (const media of [WIDTH, '(min-width: 997px)', 'screen and (max-width: 600px)', '(orientation: portrait)', '(min-aspect-ratio: 16/9)', '(max-height: 500px)', '(max-device-width: 480px)']) {
		assert.equal(isHeldQuery(media), true, media);
	}
	for (const media of ['print', 'print and (max-width: 600px)', 'not print and (min-width: 600px)', '(prefers-color-scheme: dark)', '(hover: hover)', '(prefers-reduced-motion: reduce)']) {
		assert.equal(isHeldQuery(media), false, media);
	}
});

test('outside a print every change reaches the listener as the browser sends it', () => {
	const { mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	mql.flip(true);
	mql.flip(false);
	assert.deepEqual(heard, [{ matches: true, self: true, target: true }, { matches: false, self: true, target: true }]);
});

test('a change while printing is held, and the change back after afterprint too: the page hears nothing', () => {
	const { win, mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	win.print(() => mql.flip(true), () => mql.flip(false));
	assert.deepEqual(heard, []);
	mql.flip(true);
	assert.deepEqual(heard, [{ matches: true, self: true, target: true }], 'after the frames the hold is over');
});

test('when the answer did change, each held listener gets one fresh event with the window\'s answer, in order', () => {
	const { win, mql, heard, listener } = setUp();
	const order = [];
	const first = (event) => order.push(['first', event.matches]);
	const second = { handleEvent(event) { order.push(['second', event.matches, this === second]); } };
	mql.addEventListener('change', first);
	mql.addEventListener('change', listener);
	mql.addListener(second);
	win.send('beforeprint');
	mql.flip(true);
	mql.flip(false);
	mql.flip(true);
	win.send('afterprint');
	assert.deepEqual(heard, [], 'nothing before the frames');
	win.frame();
	assert.deepEqual(heard, [], 'nothing after one frame');
	win.frame();
	assert.deepEqual(heard, [{ matches: true, self: true, target: true }]);
	assert.deepEqual(order, [['first', true], ['second', true, true]]);
	win.timeLimit();
	assert.equal(heard.length, 1, 'the time limit after the frames sends nothing more');
});

test('the fresh event goes only to listeners whose own last answer differs from the window\'s', () => {
	const { win, mql } = setUp();
	const heard = [];
	const early = (event) => heard.push(['early', event.matches]);
	const late = (event) => heard.push(['late', event.matches]);
	mql.addEventListener('change', early);
	win.send('beforeprint');
	mql.flip(true);
	// A component drawn while printing reads the paper's answer (true) and listens from then on.
	mql.addEventListener('change', late);
	win.send('afterprint');
	mql.flip(false);
	win.frame();
	win.frame();
	assert.deepEqual(heard, [['late', false]]);
});

test('a query that names print and a query about colour reach their listeners while printing', () => {
	const win = fakeWindow();
	holdWidthListeners(win);
	const paper = new win.MediaQueryList('print and (max-width: 600px)');
	const colour = new win.MediaQueryList('(prefers-color-scheme: dark)');
	const heard = [];
	paper.addEventListener('change', (event) => heard.push(['paper', event.matches]));
	colour.addListener((event) => heard.push(['colour', event.matches]));
	win.print(() => {
		paper.flip(true);
		colour.flip(true);
	});
	assert.deepEqual(heard, [['paper', true], ['colour', true]]);
});

test('print events a script makes (the code editors\' refresh) start no hold', () => {
	const { win, mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	win.send('beforeprint', false);
	mql.flip(true);
	win.send('afterprint', false);
	assert.equal(heard.length, 1);
	// Inside a real print, a made-up afterprint does not end the hold either.
	win.send('beforeprint');
	win.send('beforeprint', false);
	win.send('afterprint', false);
	win.frame();
	win.frame();
	win.timeLimit();
	mql.flip(false);
	assert.equal(heard.length, 1, 'still held');
	win.send('afterprint');
	win.frame();
	win.frame();
	assert.deepEqual(heard.map((one) => one.matches), [true, false], 'the answer changed while printing: one fresh event');
});

test('removeEventListener and removeListener still remove, whichever of the two added it', () => {
	const { mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	mql.removeListener(listener);
	mql.flip(true);
	mql.addListener(listener);
	mql.removeEventListener('change', listener);
	mql.flip(false);
	mql.addEventListener('change', listener, { capture: false });
	mql.removeEventListener('change', listener, false);
	mql.flip(true);
	assert.deepEqual(heard, []);
});

test('the same function added twice is one listener; with and without capture it is two, removed one at a time', () => {
	const { mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	mql.addEventListener('change', listener);
	mql.addListener(listener);
	mql.flip(true);
	assert.equal(heard.length, 1);
	mql.addEventListener('change', listener, true);
	mql.flip(false);
	assert.equal(heard.length, 3);
	mql.removeEventListener('change', listener, { capture: true });
	mql.flip(true);
	assert.equal(heard.length, 4);
	mql.removeEventListener('change', listener);
	mql.flip(false);
	assert.equal(heard.length, 4);
});

test('one function on two queries is two listeners: removing it from one leaves the other', () => {
	const { win, mql, heard, listener } = setUp();
	const other = new win.MediaQueryList('(min-width: 600px)');
	mql.addEventListener('change', listener);
	other.addEventListener('change', listener);
	mql.removeEventListener('change', listener);
	mql.flip(true);
	other.flip(true);
	assert.deepEqual(heard.map((one) => one.self), [false], 'only the other query\'s change, heard with that query as this');
});

test('a held event does not use up a once listener; the next one that is delivered does', () => {
	const { win, mql, heard, listener } = setUp();
	mql.addEventListener('change', listener, { once: true });
	win.print(() => mql.flip(true), () => mql.flip(false));
	assert.deepEqual(heard, []);
	mql.flip(true);
	mql.flip(false);
	assert.deepEqual(heard.map((one) => one.matches), [true]);
	mql.addEventListener('change', listener, { once: true });
	win.print(() => mql.flip(true));
	mql.flip(false);
	assert.deepEqual(heard.map((one) => one.matches), [true, true], 'the fresh event used it up');
});

test('a signal removes the listener when it aborts, and an aborted one adds nothing', () => {
	const { mql, heard, listener } = setUp();
	const controller = new AbortController();
	mql.addEventListener('change', listener, { signal: controller.signal });
	mql.flip(true);
	controller.abort();
	mql.flip(false);
	mql.addEventListener('change', listener, { signal: controller.signal });
	mql.flip(true);
	assert.equal(heard.length, 1);
	mql.addEventListener('change', listener);
	mql.flip(false);
	assert.equal(heard.length, 2, 'a listener the aborted signal never took can be added again');
});

test('a listener removed while its event is held gets nothing at the end', () => {
	const { win, mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	win.print(() => {
		mql.flip(true);
		mql.removeEventListener('change', listener);
	});
	assert.deepEqual(heard, []);
});

test('with no frame after afterprint (a tab in the background), the time limit ends the hold', () => {
	const { win, mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	win.send('beforeprint');
	mql.flip(true);
	win.send('afterprint');
	win.timeLimit();
	assert.deepEqual(heard.map((one) => one.matches), [true]);
	win.frame();
	win.frame();
	assert.equal(heard.length, 1);
});

test('a second print before the end keeps the hold, and the end compares with the answer heard before the first', () => {
	const { win, mql, heard, listener } = setUp();
	mql.addEventListener('change', listener);
	win.send('beforeprint');
	mql.flip(true);
	win.send('afterprint');
	win.send('beforeprint');
	win.frame();
	win.frame();
	win.timeLimit();
	mql.flip(false);
	assert.deepEqual(heard, [], 'the first end was called off by the second print');
	win.send('afterprint');
	win.frame();
	win.frame();
	assert.deepEqual(heard, [], 'the answer is the one heard before the first print');
});

test('a component that reads the answer when told sees the window\'s own answer after a print', () => {
	const { win, mql } = setUp(WIDTH, false);
	const drawn = [];
	mql.addEventListener('change', () => drawn.push(mql.matches));
	win.print(() => mql.flip(true), () => mql.flip(false));
	assert.deepEqual(drawn, []);
	// The reader narrows the window after the print: the component hears it.
	mql.flip(true);
	assert.deepEqual(drawn, [true]);
	// The window was narrowed while the dialog was open: one event at the end, with the narrow answer.
	win.print(() => mql.flip(false), () => mql.flip(true));
	win.print(() => mql.flip(false));
	assert.deepEqual(drawn, [true, false]);
});

test('installed once: a second install changes nothing; a listener added before the hold is the browser\'s', () => {
	const win = fakeWindow();
	const mql = new win.MediaQueryList(WIDTH);
	const heard = [];
	const before = (event) => heard.push(['before', event.matches]);
	mql.addEventListener('change', before);
	assert.equal(holdWidthListeners(win), true);
	assert.equal(holdWidthListeners(win), false);
	assert.equal(win.listening('beforeprint'), 1);
	const after = (event) => heard.push(['after', event.matches]);
	mql.addEventListener('change', after);
	win.print(() => mql.flip(true));
	// The earlier listener is not held. The fresh event is the browser's own dispatch on the list, so it hears
	// that too (hold.js says so); the later listener hears it once.
	assert.deepEqual(heard, [['before', true], ['before', true], ['after', true]]);
});

test('nothing to hold: no window, no MediaQueryList, no MediaQueryListEvent', () => {
	assert.equal(holdWidthListeners(undefined), false);
	assert.equal(holdWidthListeners({}), false);
	const win = fakeWindow();
	delete win.MediaQueryListEvent;
	assert.equal(holdWidthListeners(win), false);
	assert.equal(win.listening('beforeprint'), 0);
});
