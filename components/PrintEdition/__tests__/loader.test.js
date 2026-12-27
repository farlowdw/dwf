/**
 * loader.test.js — when the print shell fetches the engine and what it tells it (../loader.js), driven with a
 * fake engine and a fake idle wait: nothing is fetched while no printable page is shown, an idle fetch is
 * dropped when the reader leaves first, the icon fetches at once, the engine hears each page view once
 * (null for a page that does not print, nothing for a hash change), and a failed fetch can be tried again.
 * The print plugin's fetchEngine: 'idle' (or none) keeps the idle fetch; 'icon' leaves it out.
 * And the prints of the browser's that nobody else hears of until the engine has started: one that is on its way then
 * is handed to the engine as the time it began; one that is over is not, nor what a script of the page sends; from the
 * engine's start on the loader listens no more, and where there is no window (a server render) it never does. The next
 * step of that hand-over, start() of ../engine.js to the engine's own listeners, is run here as it stands in its source:
 * the module itself imports what the print plugin writes at build time.
 *
 * HOW TO CHANGE IT  A new rule in loader.js gets its case here; fakeWorld() holds the fakes, over the window it is
 * given (the engine's fake one) or none. Run with `npm run test:shared`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeWindow } from '../../../lib/print/__tests__/fakeDom.mjs';
import { FETCH_ENGINE, createLoader } from '../loader.js';

const DOC_A = Object.freeze({ kind: 'doc', permalink: '/docs/a' });
const DOC_B = Object.freeze({ kind: 'doc', permalink: '/docs/b' });

/**
 * A loader over a fake engine (its calls in `calls`, what it was started with in `started`), a fake idle wait (run with
 * runIdle) and the window it is given, if any.
 */
function fakeWorld({ failFirst = false, win } = {}) {
	const world = { imports: 0, calls: [], started: [], waits: [], cancelled: 0 };
	const engine = {
		setPage: (page) => world.calls.push(['setPage', page?.permalink ?? null]),
		getEdition: () => ({ ready: () => world.calls.push(['ready']) }),
	};
	world.loader = createLoader({
		importEngine: async () => {
			world.imports += 1;
			if (failFirst && world.imports === 1) throw new Error('chunk failed');
			return {
				start: (...given) => {
					world.started.push(given);
					return engine;
				},
			};
		},
		win,
		idle: (fn) => {
			const wait = { fn, live: true };
			world.waits.push(wait);
			return () => {
				wait.live = false;
				world.cancelled += 1;
			};
		},
	});
	world.runIdle = async () => {
		const due = world.waits.filter((wait) => wait.live);
		world.waits = [];
		due.forEach((wait) => wait.fn());
		await settle();
	};
	return world;
}

/** Let the fake import's promises finish. */
async function settle() {
	for (let round = 0; round < 5; round += 1) await Promise.resolve();
}

test('a page that does not print fetches nothing, not even from the icon\'s load()', async () => {
	const world = fakeWorld();
	world.loader.routeChanged();
	assert.equal(await world.loader.load(), null);
	await world.runIdle();
	assert.equal(world.imports, 0);
	assert.equal(world.waits.length, 0, 'no idle wait was asked for');
});

test('a printable page fetches the engine when the browser is idle, and the engine hears the page once', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A);
	world.loader.routeChanged();
	assert.equal(world.imports, 0, 'nothing before idle');
	await world.runIdle();
	assert.equal(world.imports, 1);
	assert.deepEqual(world.calls, [['setPage', '/docs/a'], ['ready']]);
	world.loader.routeChanged();
	assert.deepEqual(world.calls, [['setPage', '/docs/a'], ['ready']], 'a hash change is not a new page view');
});

test('leaving the printable page before idle drops the wait and fetches nothing', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A);
	world.loader.routeChanged();
	world.loader.hidePage(DOC_A);
	world.loader.routeChanged();
	assert.equal(world.cancelled, 1);
	await world.runIdle();
	assert.equal(world.imports, 0);
});

test('an idle wait that fires after the page went, before the route update, fetches nothing', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A);
	const [wait] = world.waits;
	world.loader.hidePage(DOC_A);
	wait.fn();
	await settle();
	assert.equal(world.imports, 0);
});

test('the icon fetches at once, and the idle wait after it fetches nothing more', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A);
	world.loader.routeChanged();
	const engine = await world.loader.load();
	assert.equal(typeof engine.setPage, 'function');
	assert.equal(world.imports, 1);
	await world.runIdle();
	assert.equal(world.imports, 1);
	assert.deepEqual(world.calls, [['setPage', '/docs/a'], ['ready']]);
});

test('with the engine loaded, each page view is told once: the next printable page, then null for one that does not print', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A);
	await world.runIdle();
	world.calls.length = 0;
	// A to B: React takes A's report back, gives B's, then Docusaurus calls onRouteDidUpdate.
	world.loader.hidePage(DOC_A);
	world.loader.showPage(DOC_B);
	world.loader.routeChanged();
	assert.deepEqual(world.calls, [['setPage', '/docs/b'], ['ready']]);
	world.loader.hidePage(DOC_B);
	world.loader.routeChanged();
	assert.deepEqual(world.calls, [['setPage', '/docs/b'], ['ready'], ['setPage', null]]);
	world.loader.routeChanged();
	assert.equal(world.calls.length, 3, 'nothing new for a second update of the same page');
});

test('a page view while the engine is on its way is the one it hears when it arrives', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A);
	const arriving = world.loader.load();
	world.loader.hidePage(DOC_A);
	world.loader.showPage(DOC_B);
	world.loader.routeChanged();
	await arriving;
	assert.deepEqual(world.calls, [['setPage', '/docs/b'], ['ready']]);
});

test('a failed idle fetch leaves no unhandled rejection, and the icon\'s load() tries again', async () => {
	const world = fakeWorld({ failFirst: true });
	const unhandled = [];
	const record = (reason) => unhandled.push(reason);
	process.on('unhandledRejection', record);
	try {
		world.loader.showPage(DOC_A);
		await world.runIdle();
		await new Promise((resolve) => setImmediate(resolve));
	} finally {
		process.off('unhandledRejection', record);
	}
	assert.deepEqual(unhandled, []);
	assert.equal(world.imports, 1);
	await world.loader.load();
	assert.equal(world.imports, 2);
	assert.deepEqual(world.calls, [['setPage', '/docs/a'], ['ready']]);
});

test('a failed fetch rejects, and the next load() tries again', async () => {
	const world = fakeWorld({ failFirst: true });
	world.loader.showPage(DOC_A);
	await assert.rejects(world.loader.load(), /chunk failed/);
	const engine = await world.loader.load();
	assert.equal(world.imports, 2);
	assert.equal(typeof engine.setPage, 'function');
	assert.deepEqual(world.calls, [['setPage', '/docs/a'], ['ready']]);
});

test('fetchEngine \'idle\' is the default: given or not, a printable page fetches the engine at idle', async () => {
	assert.deepEqual({ ...FETCH_ENGINE }, { idle: 'idle', icon: 'icon' }, 'the values the print plugin\'s option takes');
	for (const fetchEngine of [FETCH_ENGINE.idle, undefined]) {
		const world = fakeWorld();
		world.loader.showPage(DOC_A, fetchEngine);
		world.loader.routeChanged();
		assert.equal(world.waits.length, 1, `an idle wait with ${fetchEngine}`);
		await world.runIdle();
		assert.equal(world.imports, 1);
		assert.deepEqual(world.calls, [['setPage', '/docs/a'], ['ready']]);
	}
});

test('fetchEngine \'icon\': no idle fetch, on this page or the next; the icon fetches at once and the engine hears the page', async () => {
	const world = fakeWorld();
	world.loader.showPage(DOC_A, FETCH_ENGINE.icon);
	world.loader.routeChanged();
	assert.equal(world.waits.length, 0, 'no idle wait was asked for');
	await world.runIdle();
	assert.equal(world.imports, 0, 'nothing is fetched before the icon is reached');
	world.loader.hidePage(DOC_A);
	world.loader.showPage(DOC_B, FETCH_ENGINE.icon);
	world.loader.routeChanged();
	await world.runIdle();
	assert.equal(world.imports, 0, 'nor on the next printable page');
	const engine = await world.loader.load();
	assert.equal(typeof engine.setPage, 'function');
	assert.equal(world.imports, 1);
	assert.deepEqual(world.calls, [['setPage', '/docs/b'], ['ready']]);
	world.loader.hidePage(DOC_B);
	world.loader.showPage(DOC_A, FETCH_ENGINE.icon);
	world.loader.routeChanged();
	assert.deepEqual(world.calls, [['setPage', '/docs/b'], ['ready'], ['setPage', '/docs/a'], ['ready']], 'once loaded, each page view is told as before');
});

// ---------------------------------------------------------------- a print before the engine is there

/** What the loader listens for on the window. */
const PRINTS = ['beforeprint', 'afterprint'];

/** The browser says that a print begins or is over (its own event, trusted), and the same as a script of the page sends it. */
const says = (win, type) => win.dispatchEvent({ type, isTrusted: true });
const sends = (win, type) => win.dispatchEvent(new win.Event(type));

/** What the engine was started with, after a load during which `then(win)` came to the window. */
async function startedAfter(then) {
	const win = fakeWindow();
	const world = fakeWorld({ win });
	world.loader.showPage(DOC_A);
	const arriving = world.loader.load();
	then(win);
	await arriving;
	return world.started;
}

test('a print that the browser has on its way as the engine starts is handed to it, as the time by the window\'s clock at which it began', async () => {
	// (the icon pressed and the page printed in the first moments of a visit: the options step asks the engine for such a
	//  print as it opens. Unknown, its dialog stood modal under the print, and the paper was one sheet with a picture of it)
	assert.deepEqual(await startedAfter((win) => {
		win.clock = 4200;
		says(win, 'beforeprint');
		win.clock += 700;
	}), [[4200]]);
	assert.deepEqual(await startedAfter((win) => {
		for (const at of [100, 900]) {
			win.clock = at;
			for (const type of at === 100 ? PRINTS : ['beforeprint']) says(win, type);
		}
	}), [[900]], 'the one that is on, not the one before it');
	assert.deepEqual(await startedAfter((win) => {
		for (const at of [100, 5000]) {
			win.clock = at;
			says(win, 'beforeprint');
		}
	}), [[5000]], 'nor where the end of the one before it was never told');
});

test('a print that is over by then is none, nor is one that only a script of the page tells of; and a script ends none', async () => {
	assert.deepEqual(await startedAfter(() => {}), [[null]], 'no print');
	assert.deepEqual(await startedAfter((win) => PRINTS.forEach((type) => says(win, type))), [[null]], 'over');
	assert.deepEqual(await startedAfter((win) => sends(win, 'beforeprint')), [[null]], 'a script\'s');
	assert.deepEqual(await startedAfter((win) => {
		win.clock = 4200;
		says(win, 'beforeprint');
		sends(win, 'afterprint');
	}), [[4200]], 'the browser\'s goes on');
});

test('once the engine has started it hears the prints itself: the loader\'s two listeners are off the window, and until then they are on, after a fetch that failed too', async () => {
	const win = fakeWindow();
	const world = fakeWorld({ win, failFirst: true });
	const listening = () => PRINTS.map((type) => win.listening(type));
	assert.deepEqual(listening(), [1, 1], 'before anything is fetched');
	world.loader.showPage(DOC_A);
	await assert.rejects(world.loader.load(), /chunk failed/);
	assert.deepEqual(listening(), [1, 1], 'the engine is not there');
	win.clock = 6000;
	says(win, 'beforeprint');
	await world.loader.load();
	assert.deepEqual([world.started, listening()], [[[6000]], [0, 0]]);
	await world.loader.load();
	assert.equal(world.started.length, 1, 'started once');
});

test('with no window (a server render), or one that has no listeners, nothing is listened for and nothing throws: the engine starts with no print', async () => {
	for (const win of [undefined, null, {}]) {
		const world = fakeWorld({ win });
		world.loader.showPage(DOC_A);
		await world.loader.load();
		assert.deepEqual(world.started, [[null]], String(win));
	}
});

test('the site\'s own loader, made as its file is loaded, listens on the window of the page it is on: not only a loader that a test makes', async () => {
	// (given no window it hears no print in a browser, and every other test here is as green as before)
	const win = fakeWindow();
	globalThis.window = win;
	try {
		await import(new URL('../loader.js?on-a-page', import.meta.url));
	} finally {
		delete globalThis.window;
	}
	assert.deepEqual(PRINTS.map((type) => win.listening(type)), [1, 1]);
});

/** start() as engine.js has it, over an engine that notes its calls in `calls`. */
function startOfEngine(calls) {
	const source = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
	const [text] = /^export function start\([\s\S]*?^\}$/m.exec(source) ?? [];
	assert.ok(text, 'engine.js has start()');
	const given = {
		data: { site: {}, words: {}, config: {} },
		document: { documentElement: { lang: 'en' }, querySelector: () => null },
		boot: () => calls.push(['boot']),
		installPrintListeners: (...since) => calls.push(['listens', ...since]),
		makeT: () => (key) => key,
		toneBridge: {}, BUILD_ID_META_NAME: 'build-id', load() {}, setPage() {}, getEdition() {},
	};
	return new Function(...Object.keys(given), `let started = null;\n${text.replace('export ', '')}\nreturn start;`)(...Object.values(given));
}

test('the engine\'s start() hands that time on to the engine\'s own print listeners, once the engine is made; none where there was none', () => {
	for (const [since, wanted] of [[[4200], 4200], [[null], null], [[], null]]) {
		const calls = [];
		const start = startOfEngine(calls);
		const started = start(...since);
		assert.deepEqual(calls, [['boot'], ['listens', wanted]]);
		assert.equal(start(9000), started, 'once per tab');
		assert.equal(calls.length, 2);
	}
});
