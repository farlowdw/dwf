/**
 * lateFaces.mjs: a page whose files are still on their way, its type (the faces) and its pictures, for the tests of what
 * a late file does to a count (standin-count.test.mjs, picture-count.test.mjs, given-up.test.mjs, print-rounds.test.mjs,
 * and components/PrintEdition/__tests__/studioLateFaces.test.mjs for the dialog's side). The fake page of fakeDom.mjs
 * lays nothing out, lists no faces and loads no pictures: here its pieces and its settle say which faces they need, its
 * text holds the pictures asked for, and a test says when a file comes.
 *
 * WHAT IT GIVES
 *   faceOf(name)       a face as a browser lists it ("Mono 600"), on its way from the first layout that needs it
 *   pictureOf(doc, name, how)   a picture as a browser has it, on its way: no shape and not complete until its file comes
 *   pageWith(options)  a page and its edition, on the real lifecycle: every face and every picture that is not there when
 *                      the page is settled makes it a sheet longer than SHEETS, and `runs` and `settles` hold, for each run
 *                      of the pieces and each settle, what was missing, `shows` whether a settle was to leave its last
 *                      layout up for the preview
 *   askingForm()       a form that has something made for one choice, as an embedded document's has
 *   watched(promise)   whether a promise has been kept by now
 *   quiet()            lets every promise that is ready run
 *   turn(win)          one turn of the window's event loop: what was set for no time at all runs, and nothing that waits
 *                      for the clock
 *   turnsOver(win, promise)   turns, one after the other, until the promise is kept: how many that took
 *   timed(win)         gives the window timers that go by its clock, and returns what moves that: pass(ms)
 *   LISTENED           how long a print listens at the most for what came under its count, in ms (lifecycle.js: the first
 *                      ask as the thread is let go, then HEAR_ASKS - 1 more, HEAR_EVERY_MS apart)
 *   resizing(win)      gives the window a ResizeObserver, which is told as a picture's box changes, or a tallOf() one's
 *   tallOf(element, px)   gives an element of the page (its text) a box whose height a test changes, as it is laid out and,
 *                      at a scale, as it is drawn
 *
 * The clock and the timers are the fake window's (win.clock, win.runTimers(), which runs every timer whatever it was set
 * for; or timed()'s, each in its own time): nothing here waits.
 *
 * HOW TO CHANGE IT
 *   What a new test wants to know of a stay goes in beside `runs` and `settles`; what a browser says of a face beyond
 *   its name, its status and its promise (unicodeRange, say) into faceOf(), what it says of a picture into pictureOf().
 */

import { HEAR_ASKS, HEAR_EVERY_MS, createEngine } from '../lifecycle.js';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';

const PAGE = Object.freeze({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false });

/** How many sheets the page has with every face there. */
export const SHEETS = 3;

/** How long a print listens at the most for what came under its count, in ms: from the count to its last ask. */
export const LISTENED = (HEAR_ASKS - 1) * HEAR_EVERY_MS;

/** Lets every promise that is ready run. */
export const quiet = async () => {
	for (let turn = 0; turn < 24; turn += 1) await Promise.resolve();
};

/**
 * One turn of the window's event loop: every timer that was set for no time at all runs, once, and whoever was told goes
 * on. The timers that wait for the clock (a limit) stay as they are: win.runTimers() runs those too.
 */
export async function turn(win) {
	if (win.turn) {
		await win.turn();
		return;
	}
	for (const timer of win.timers.filter(({ run, ms }) => run && !(ms > 0))) {
		const { run } = timer;
		timer.run = null;
		run();
	}
	await quiet();
}

/** Turns, one after the other, until the promise is kept: how many that took; `most` and no more, which is no answer (null). */
export async function turnsOver(win, promise, most = 40) {
	const kept = watched(promise);
	for (let turns = 0; turns <= most; turns += 1) {
		if (await kept()) return turns;
		await turn(win);
	}
	return null;
}

/**
 * The clock of a window with its timers, in place of the fake window's own: pass(ms) moves it, running what falls due in
 * its order, `after` each (whoever was told goes on; so they do before the clock moves at all). `ticking()`: how many ms
 * each timer that runs still has to go. turn() above knows these timers too.
 */
export function timed(win, after = quiet) {
	const due = new Map();
	let last = 0;
	win.setTimeout = (run, ms = 0) => {
		last += 1;
		due.set(last, { id: last, run, at: win.clock + Math.max(0, ms || 0) });
		return last;
	};
	win.clearTimeout = (id) => {
		due.delete(id);
	};
	win.cancelAnimationFrame = win.clearTimeout;
	/** One turn: what is due by now runs, once; what that sets is the next turn's. */
	win.turn = async () => {
		await quiet();
		for (const next of [...due.values()].filter(({ at }) => at <= win.clock)) {
			if (due.delete(next.id)) next.run();
			await after();
		}
	};
	const pass = async (ms) => {
		await quiet();
		const end = win.clock + ms;
		for (let turns = 0; turns < 100; turns += 1) {
			const [next] = [...due.values()].filter(({ at }) => at <= end).sort((a, b) => a.at - b.at || a.id - b.id);
			if (!next) break;
			due.delete(next.id);
			win.clock = Math.max(win.clock, next.at);
			next.run();
			await after();
		}
		win.clock = end;
	};
	return Object.assign(pass, { ticking: () => [...due.values()].map(({ at }) => at - win.clock) });
}

/**
 * Gives the window a ResizeObserver over the pictures of pictureOf() and the elements of tallOf(). It is told once as it
 * begins to look at one, and whenever that one's box changes: a picture's with its shape, which the first bytes of a file
 * tell and for which a browser sends no event. `watching()`: how many of them are looked at.
 */
export function resizing(win) {
	const all = new Set();
	win.ResizeObserver = class {
		constructor(run) {
			this.targets = new Set();
			this.tell = (picture) => Promise.resolve().then(() => { if (this.targets.has(picture)) run([{ target: picture }], this); });
			all.add(this);
		}

		observe(picture) {
			this.targets.add(picture);
			picture.boxHeard.add(this.tell);
			this.tell(picture);
		}

		unobserve(picture) {
			this.targets.delete(picture);
			picture.boxHeard.delete(this.tell);
		}

		disconnect() {
			for (const picture of [...this.targets]) this.unobserve(picture);
		}
	};
	return { watching: () => [...all].reduce((sum, { targets }) => sum + targets.size, 0) };
}

/**
 * Gives an element a box `px` high, whose height a test changes: to(px) tells every ResizeObserver that looks at it
 * (resizing()); tells() tells them though nothing changed; `px` is what it is now, asked() how often it was measured since
 * the last call. As in a browser the box as laid out (offsetHeight) is in whole px and knows of no transform; the box as
 * drawn (getBoundingClientRect) is `scale` times as tall, which is 1 until a test says otherwise: drawnAt(scale) changes
 * it and tells nobody, as a transform does.
 */
export function tallOf(element, px) {
	let asked = 0;
	const box = {
		px,
		scale: 1,
		to(next) {
			box.px = next;
			box.tells();
		},
		tells() {
			for (const heard of [...element.boxHeard]) heard(element);
		},
		drawnAt(scale) {
			box.scale = scale;
		},
		asked() {
			const all = asked;
			asked = 0;
			return all;
		},
	};
	element.boxHeard = new Set();
	Object.defineProperty(element, 'offsetHeight', {
		configurable: true,
		get() {
			asked += 1;
			return Math.round(box.px);
		},
	});
	element.getBoundingClientRect = () => {
		asked += 1;
		const height = box.px * box.scale;
		return { left: 0, top: 0, width: 641 * box.scale, height, right: 641 * box.scale, bottom: height };
	};
	return box;
}

/** A face as a browser lists it ("Mono 600"): on its way once something laid out needs it, until arrive() or fail(). */
export function faceOf(name) {
	const [family, weight] = name.split(' ');
	let come = null;
	let drop = null;
	const loaded = new Promise((resolve, reject) => {
		come = resolve;
		drop = reject;
	});
	// (a face that fails and that nobody waits for must not end the test run)
	loaded.catch(() => {});
	const face = {
		family: `"${family}"`, weight, style: 'normal', status: 'unloaded', loaded,
		/** Something is laid out in it: whether it is there. */
		need() {
			if (face.status === 'unloaded') face.status = 'loading';
			return face.status === 'loaded';
		},
		arrive() {
			face.status = 'loaded';
			come(face);
		},
		fail() {
			face.status = 'error';
			drop(new Error('no such file'));
		},
	};
	return face;
}

/**
 * A picture as a browser has it, its file on its way. `lazy`: marked to load only near the window; `shown`: whether the
 * page displays it. Beside what a browser says of one (complete, naturalWidth, loading, getClientRects, its listeners):
 *   there()        its file is in, and nobody who listens has been told yet; tell() tells them (a "load")
 *   comes()        both
 *   starts()       the file's first bytes: its shape is known, the file is not in, and nobody who listens is told (its box
 *                  changes with the shape, which a ResizeObserver hears of: resizing())
 *   breaks()       its file failed (a browser says "complete" of such a picture, and no shape); fails(): and they are told
 *   listening()    how many listeners it holds
 *   asked()        how often its boxes were asked for since the last call (each has the browser lay the page out)
 */
export function pictureOf(doc, name, { lazy = false, shown = true } = {}) {
	const picture = h(doc, 'img', { src: `/img/${name}.png`, alt: '', ...(lazy ? { loading: 'lazy' } : {}) });
	let listeners = [];
	let boxes = 0;
	Object.defineProperty(picture, 'loading', { get: () => (picture.getAttribute('loading') === 'lazy' ? 'lazy' : 'eager') });
	const tell = (type) => {
		for (const one of listeners.slice()) if (one.type === type) one.run({ type, target: picture });
	};
	const shape = (known) => {
		const changed = Boolean(picture.naturalWidth) !== known;
		picture.naturalWidth = known ? 640 : 0;
		if (changed) for (const heard of [...picture.boxHeard]) heard(picture);
	};
	return Object.assign(picture, {
		complete: false,
		naturalWidth: 0,
		shown,
		boxHeard: new Set(),
		getClientRects() {
			boxes += 1;
			return picture.shown ? [{ left: 0, top: 0, width: 16, height: 16, right: 16, bottom: 16 }] : [];
		},
		addEventListener(type, run) {
			listeners.push({ type, run });
		},
		removeEventListener(type, run) {
			listeners = listeners.filter((one) => one.type !== type || one.run !== run);
		},
		starts() {
			shape(true);
		},
		there() {
			picture.complete = true;
			shape(true);
		},
		breaks() {
			picture.complete = true;
			shape(false);
		},
		tell: () => tell('load'),
		comes() {
			picture.there();
			tell('load');
		},
		fails() {
			picture.breaks();
			tell('error');
		},
		listening: () => listeners.length,
		asked() {
			const all = boxes;
			boxes = 0;
			return all;
		},
	});
}

/**
 * A page and its edition. `pieces` and `settle`: the names of the faces that the pieces and the settle need. `pictures`:
 * the names of the pictures its text ends with, which both go by. `forms`: more pieces; `during(run)`: called in the
 * middle of every settle, with its number. Besides the page's parts:
 *   face(name)     one of the faces
 *   picture(name)  one of the pictures (pictureOf)
 *   runs, settles  the names of the faces and the pictures that were not there, for each run of the pieces and each settle
 *                  ("chart failed" for a picture that has no file to come any more)
 *   shows          whether each settle was asked to leave its last layout up for the preview
 *   listed()       how often the browser was asked to list its faces since the last call
 *   printed        what stood in the entry for a sheet number, at each print
 */
export function pageWith({ pieces = [], settle = [], pictures = [], forms = [], furniture = [], during = () => {}, env = {} } = {}) {
	const win = fakeWindow();
	const parts = docsPage(win);
	const { doc, tables } = parts;
	const faces = new Map([...pieces, ...settle].map((name) => [name, null]));
	for (const name of faces.keys()) faces.set(name, faceOf(name));
	const shown = new Map(pictures.map((name) => [name, parts.text.appendChild(pictureOf(doc, name))]));
	/** The pictures that are on the page without a shape: on their way still, or failed. */
	const empty = () => pictures.map((name) => [name, shown.get(name)]).filter(([, one]) => one.isConnected && !one.naturalWidth).map(([name, one]) => `${name}${one.complete ? ' failed' : ''}`);
	const missing = (names) => [...names.filter((name) => !faces.get(name).need()), ...empty()].join(', ');
	let lists = 0;
	doc.fonts = {
		forEach(visit) {
			lists += 1;
			faces.forEach((face) => visit(face));
		},
	};
	const runs = [];
	const settles = [];
	const shows = [];
	const printed = [];
	const entry = (ctx) => ctx.ledger.attr(tables[0], 'data-entry', String(SHEETS + new Set([...missing(pieces).split(', '), ...missing(settle).split(', ')].filter(Boolean)).size));
	win.print = () => {
		win.printed += 1;
		printed.push(tables[0].getAttribute('data-entry'));
	};
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {}, ...env }, {
		lists: { forms, fit: [], furniture: [{ id: 'measuring', order: 1, apply: () => runs.push(missing(pieces)) }, ...furniture] },
		settle(ctx, deps) {
			shows.push(Boolean(deps && deps.show));
			settles.push(missing(settle));
			during(settles.length);
			entry(ctx);
			return { exact: true, paper: 'a4', textArea: { w: 641, h: 945 }, sheets: Number(tables[0].getAttribute('data-entry')), blocks: [], headings: new Map(), perSheet: [], ms: 1, rounds: 1, converged: true, holes: { before: 0, closed: [], left: [] } };
		},
		afterEnter() {},
		beforeCount: () => null,
		afterCount() {},
		unshow() {},
	});
	const edition = engine.setPage(PAGE);
	return {
		...parts, win, engine, edition, runs, settles, shows, printed,
		face: (name) => faces.get(name),
		picture: (name) => shown.get(name),
		listed() {
			const asked = lists;
			lists = 0;
			return asked;
		},
	};
}

/** A form that makes something for `docs: 'first'` only, as an embedded document's does; `make()` ends its wait. */
export function askingForm() {
	const due = [];
	return {
		make: () => due.splice(0).forEach((end) => end()),
		form: {
			id: 'asker',
			order: 1,
			find: (ctx) => [ctx.text],
			asked: (ctx) => ctx.options.docs === 'first',
			readyKey: (ctx) => ctx.options.docs,
			ready: () => new Promise((resolve) => { due.push(resolve); }),
			apply(element, ctx) {
				ctx.ledger.attr(element, 'data-asker', ctx.options.docs);
			},
		},
	};
}

/** Whether a promise has been kept, asked once everything that is ready has run. */
export function watched(wait) {
	const seen = { kept: false, with: undefined };
	wait.then((result) => Object.assign(seen, { kept: true, with: result }));
	return async () => {
		await quiet();
		return seen.kept;
	};
}
