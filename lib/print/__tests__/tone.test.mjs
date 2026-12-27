/**
 * tone.test.mjs: the engine's half of the tone (../tone.js), with the fake page of fakeDom.mjs:
 *   - without a shell the colour mode is written on <html> through the ledger, and goes back;
 *   - with one, its restoreTone is the undo, recorded before the switch, and a switch that fails throws;
 *   - the quiet watch: done after QUIET_MS without a change, waits again after a change, ends at
 *     QUIET_LIMIT_MS at the latest or when stopped, and at once where there is no MutationObserver;
 *   - settleTone asks the shell where it offers it.
 * The life cycle around it (enter, print, the print events) is lifecycle.test.mjs's.
 *
 * HOW TO CHANGE IT
 *   A new way to set the tone, or a new thing to watch before a print, gets a case here.
 *   Run with `npm run test:shared`, or `node --test shared/lib/print/__tests__/tone.test.mjs` in a site.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createLedger } from '../ledger.js';
import { sel } from '../selectors.js';
import { QUIET_LIMIT_MS, QUIET_MS, setTone, settleTone, toneOf, watchQuiet } from '../tone.js';
import { docsPage, fakeWindow } from './fakeDom.mjs';

/** A ctx as context.js makes one, with what setTone reads; `issues` collects what safe() logs. */
function contextFor(bridge, tone = 'light') {
	const win = fakeWindow();
	const { doc, article } = docsPage(win);
	const ledger = createLedger();
	const issues = [];
	const ctx = { win, doc, root: article, ledger, options: { tone }, bridge, sel, issues };
	ctx.safe = (name, fn, fallback) => {
		try {
			return fn();
		} catch (error) {
			issues.push(`failed:${name}`);
			return fallback;
		}
	};
	return ctx;
}

/** Lets the fake observer's callbacks run (fakeDom delivers them in a microtask); the timers stay for the test to run. */
async function settleMicrotasks() {
	await new Promise((resolve) => setImmediate(resolve));
}

test('the tone of the options: dark, or light for anything else', () => {
	assert.equal(toneOf({ tone: 'dark' }), 'dark');
	assert.equal(toneOf({ tone: 'light' }), 'light');
	assert.equal(toneOf({}), 'light');
});

test('without a shell the colour mode is written on <html> through the ledger, and the undo takes it back', () => {
	const ctx = contextFor({}, 'light');
	const html = ctx.doc.documentElement;
	assert.equal(html.getAttribute('data-theme'), 'dark');
	assert.deepEqual(setTone(ctx), { tone: 'fallback', quiet: null });
	assert.equal(html.getAttribute('data-theme'), 'light');
	ctx.ledger.restore();
	assert.equal(html.getAttribute('data-theme'), 'dark');
});

test('with a shell the mode is never written here: restoreTone is the undo, recorded before the switch', () => {
	const calls = [];
	const ctx = contextFor({ setTone: (tone) => calls.push(`set ${tone}`) > 0, restoreTone: () => calls.push('restore') }, 'light');
	const html = ctx.doc.documentElement;
	const set = setTone(ctx);
	assert.equal(set.tone, 'bridge');
	assert.equal(set.quiet.done, false);
	assert.equal(html.getAttribute('data-theme'), 'dark', 'the shell, not the engine, switches the mode');
	assert.deepEqual(calls, ['set light']);
	ctx.ledger.restore();
	assert.deepEqual(calls, ['set light', 'restore']);
	assert.equal(set.quiet.done, true, 'leaving stops the watch');
});

test('a shell that answers anything but true, or throws, makes setTone throw after logging failed:tone', () => {
	for (const answer of [() => false, () => undefined, () => 1, () => { throw new Error('no provider'); }]) {
		const calls = [];
		const ctx = contextFor({ setTone: () => answer(), restoreTone: () => calls.push('restore') });
		assert.throws(() => setTone(ctx), /keeps the reader's own colour mode/);
		assert.deepEqual(ctx.issues, ['failed:tone']);
		ctx.ledger.restore();
		assert.deepEqual(calls, ['restore'], 'the undo was recorded before the switch was asked for');
	}
});

test('the quiet watch: done after QUIET_MS with no change, and a change makes it wait again', async () => {
	const win = fakeWindow();
	const { doc, article } = docsPage(win);
	const watch = watchQuiet(win, article, doc.documentElement);
	let done = false;
	watch.promise.then(() => {
		done = true;
	});
	assert.deepEqual(win.timers.map((timer) => timer.ms), [QUIET_MS, QUIET_LIMIT_MS]);
	doc.documentElement.setAttribute('data-theme', 'light');
	await settleMicrotasks();
	assert.equal(win.timers[0].run, null, 'the change cancelled the first quiet timer');
	assert.equal(win.timers.at(-1).ms, QUIET_MS, 'and started another');
	assert.equal(watch.done, false);
	win.timers.at(-1).run();
	await settleMicrotasks();
	assert.equal(watch.done, true);
	assert.equal(done, true);
	assert.equal(win.timers[1].run, null, 'the limit is cancelled once quiet');
});

test('the quiet watch ends at QUIET_LIMIT_MS at the latest, or when stopped, and at once without a MutationObserver', async () => {
	const win = fakeWindow();
	const { doc, article } = docsPage(win);
	const watch = watchQuiet(win, article, doc.documentElement);
	win.timers[1].run();
	assert.equal(watch.done, true, 'the limit');
	const stopped = watchQuiet(win, article, doc.documentElement);
	stopped.stop();
	stopped.stop();
	assert.equal(stopped.done, true);
	await stopped.promise;
	const bare = fakeWindow();
	delete bare.MutationObserver;
	const parts = docsPage(bare);
	const at = watchQuiet(bare, parts.article, parts.doc.documentElement);
	assert.equal(at.done, true);
	assert.equal(bare.timers.length, 0);
});

test('settleTone asks the shell where it offers it, and does nothing where it does not', () => {
	const calls = [];
	settleTone({ settleTone: () => calls.push('settle') });
	settleTone({});
	settleTone(null);
	assert.deepEqual(calls, ['settle']);
});
