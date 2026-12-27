/**
 * printIcon.test.mjs: the print icon (../PrintButton.jsx) as the reader presses it: the step it opens, what a press gives
 * where that cannot be fetched, and where the focus is once the step has closed.
 *
 * WHAT IS PROVEN
 *   - the pointer or the focus coming to the icon fetches the engine ahead of a press, and opens nothing;
 *   - a press opens the step under the id that the icon then points to, with the report tool where Option or Alt was held;
 *     no engine (the page does not print) opens nothing;
 *   - as the step closes the icon has the focus back, without a scroll, and says again that nothing is open;
 *   - where the engine or the step cannot be fetched the press gives the browser's plain print, once, and that waits for the
 *     faces that are on their way (plainPrint: printButton.test.mjs has its rules); the next press tries again;
 *   - that print is the last press's alone: several presses give one, a press that opens the step takes back the print of
 *     the one before it, and once the icon has left the page there is none.
 *
 * HOW IT IS RUN
 *   The component itself, on the stage of stepStage.mjs, which also stands in for the two chunks it fetches. How it is drawn
 *   on the server is printButton.test.mjs's, when the engine is fetched with nobody at the icon loader.test.js's.
 *
 * HOW TO CHANGE IT
 *   Another key or way to open the step: a case beside the presses here. Run with `node --test` on this file in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow, h } from '../../../lib/print/__tests__/fakeDom.mjs';

register('../../../__tests__/renderHooks.mjs', import.meta.url);
register('./stepStage.mjs', import.meta.url);

const { elementOf, engineChunk, mount, stepChunk } = await import('./stepStage.mjs');
const { default: PrintButton } = await import('../PrintButton.jsx');

/** What the step's chunk holds here: a step with nothing in it (stepStage.mjs > CHUNKS). */
const isStep = ({ type }) => typeof type === 'function' && type.name === 'Step';

const moment = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Waits until there() has something to show: the step's chunk is a module here, which comes in its own time. */
async function until(there) {
	const end = performance.now() + 30_000;
	while (!there()) {
		assert.ok(performance.now() < end, 'it never came');
		await moment(1);
	}
}

/** Time enough for whatever else a press might have on its way. */
const A_MOMENT = 50;

/**
 * The icon on a page: { win, icon (its element), button() (what it draws of the button now), step() (the step's element, or
 * null), press(held): a press on it, with Alt held or not, leave(): the reader goes to a page without it }. `load`: how the
 * fetch of the engine ends. `over`: the test it is for.
 */
function iconOn(over, load) {
	const win = fakeWindow();
	const icon = win.document.body.appendChild(h(win.document, 'button', {}));
	globalThis.window = win;
	engineChunk.load = load;
	const drawn = mount(PrintButton, { label: 'Lab label' }, () => icon);
	over.after(() => {
		drawn.unmount();
		stepChunk.fails = false;
		delete globalThis.window;
	});
	const button = () => elementOf(drawn.now(), '.pe-print-btn').props;
	return {
		win, icon, button,
		step: () => drawn.now().props.children.flat().find((one) => one && isStep(one)) ?? null,
		press: (altKey = false) => button().onClick({ altKey }),
		leave: () => drawn.unmount(),
	};
}

const ENGINE = Object.freeze({ name: 'the engine' });
const there = () => Promise.resolve(ENGINE);
const failed = () => Promise.reject(new Error('chunk failed'));

/** A fetch that is still on its way: { load, fail() }, which ends it, for every press that waits for it. */
function fetchOnItsWay() {
	let fail = null;
	const fetched = new Promise((resolve, reject) => { fail = reject; });
	return { load: () => fetched, fail: () => fail(new Error('chunk failed')) };
}

/** Faces on their way on the page: come() has them there, and the limit of the wait for them runs out after it as well. */
function facesOnTheirWay(win) {
	let there = null;
	win.document.fonts = { status: 'loading', ready: new Promise((resolve) => { there = resolve; }) };
	return async function come() {
		there();
		await moment(A_MOMENT);
		win.runTimers();
		await moment(A_MOMENT);
	};
}

test('a press opens the step under the id that the icon then points to, with the report tool where Alt was held, by the pointer or with Enter', async (over) => {
	const kept = [];
	const ways = {
		'a click': [false, ({ press }) => press()],
		'a click with Alt': [true, ({ press }) => press(true)],
		'Enter with Alt': [true, ({ button }) => button().onKeyDown({ key: 'Enter', altKey: true, preventDefault: () => kept.push('Enter') })],
	};
	for (const [how, [asked, presses]] of Object.entries(ways)) {
		const it = iconOn(over, there);
		assert.deepEqual([it.step(), it.button()['aria-expanded'], it.button()['aria-controls']], [null, 'false', undefined]);
		presses(it);
		await until(it.step);
		const { id, engine, diagnostics } = it.step().props;
		assert.deepEqual([engine, diagnostics], [ENGINE, asked], how);
		assert.ok(id);
		assert.deepEqual([it.button()['aria-expanded'], it.button()['aria-controls']], ['true', id]);
	}
	assert.deepEqual(kept, ['Enter'], 'that key makes no click of its own as well');
});

test('any other key on the icon, and Enter without Alt, is left to the browser, which makes a click of the ones that press a button', async (over) => {
	const { button, step } = iconOn(over, there);
	for (const event of [{ key: 'Enter', altKey: false }, { key: ' ', altKey: true }, { key: 'Tab', altKey: false }]) {
		button().onKeyDown({ ...event, preventDefault: () => assert.fail(`kept back: ${event.key}`) });
	}
	await moment(A_MOMENT);
	assert.equal(step(), null);
});

test('the pointer or the focus coming to the icon fetches the engine, before any press, and opens nothing; where that fails nobody hears of it', async (over) => {
	for (const comes of ['onPointerEnter', 'onFocus']) {
		for (const ends of [there, failed]) {
			let fetched = 0;
			const { win, button, step } = iconOn(over, () => {
				fetched += 1;
				return ends();
			});
			button()[comes]();
			assert.equal(fetched, 1, comes);
			await moment(A_MOMENT);
			assert.deepEqual([step(), win.printed], [null, 0], comes);
		}
	}
});

test('on a page that does not print there is no engine, and a press opens nothing and prints nothing', async (over) => {
	const { win, step, press } = iconOn(over, () => Promise.resolve(null));
	press();
	await moment(A_MOMENT);
	assert.deepEqual([step(), win.printed], [null, 0]);
});

test('as the step closes the icon has the focus back, without a scroll, and says that nothing is open', async (over) => {
	// (after a print the dialog gives the focus to one of its own controls, not to the icon. And with a scroll, a reader who
	//  had read on since the icon had the focus was back at the top of the page: by test)
	const { icon, button, step, press } = iconOn(over, there);
	const still = [];
	icon.focus = (how) => still.push(Boolean(how && how.preventScroll));
	press();
	await until(step);
	assert.deepEqual(still, []);
	step().props.onClose();
	assert.deepEqual([still, step(), button()['aria-expanded']], [[true], null, 'false']);
});

test('where the engine or the step cannot be fetched a press gives the browser\'s plain print, once, and no step; once both can be, the next press opens it', async (over) => {
	for (const missing of ['the engine', 'the step']) {
		const { win, step, press } = iconOn(over, missing === 'the engine' ? failed : there);
		stepChunk.fails = missing === 'the step';
		press();
		await until(() => win.printed);
		await moment(A_MOMENT);
		assert.deepEqual([win.printed, step()], [1, null], missing);
		engineChunk.load = there;
		stepChunk.fails = false;
		press();
		await until(step);
		assert.equal(win.printed, 1, missing);
	}
});

test('with no face on its way that print comes with the fetch that failed, and waits for nothing more', async (over) => {
	// (until() waits long for a chunk, and would wait as long for a print that comes late)
	let fails = null;
	const { win, press } = iconOn(over, () => new Promise((resolve, reject) => { fails = reject; }));
	press();
	await moment(A_MOMENT);
	assert.equal(win.printed, 0, 'the fetch may come yet');
	fails(new Error('chunk failed'));
	await moment(A_MOMENT);
	assert.equal(win.printed, 1);
});

test('that print waits for the faces that are on their way: called while they load, their words are missing from the paper', async (over) => {
	const { win, press } = iconOn(over, failed);
	let come = null;
	win.document.fonts = { status: 'loading', ready: new Promise((resolve) => { come = resolve; }) };
	press();
	await until(() => win.timers.length || win.printed);
	assert.equal(win.printed, 0);
	come();
	await until(() => win.printed);
	assert.equal(win.printed, 1);
});

test('three presses while the faces are on their way give one print, and the next press after it gives another', async (over) => {
	// (each press brought a print dialog of its own: by test)
	const { win, press } = iconOn(over, failed);
	const come = facesOnTheirWay(win);
	for (let pressed = 0; pressed < 3; pressed += 1) {
		press();
		await moment(A_MOMENT);
	}
	assert.equal(win.printed, 0, 'the faces are waited for');
	await come();
	assert.equal(win.printed, 1);
	press();
	await come();
	assert.equal(win.printed, 2);
});

test('three presses whose fetch fails late, with no face on its way, give one print', async (over) => {
	const { load, fail } = fetchOnItsWay();
	const { win, press } = iconOn(over, load);
	for (let pressed = 0; pressed < 3; pressed += 1) press();
	fail();
	await moment(A_MOMENT);
	assert.equal(win.printed, 1);
});

test('a press whose icon has left the page prints nothing: neither where the reader went while its fetch was on its way, nor while the faces were waited for', async (over) => {
	// (the page gone to was printed: by test)
	const { load, fail } = fetchOnItsWay();
	const early = iconOn(over, load);
	early.press();
	early.leave();
	fail();
	await moment(A_MOMENT);
	assert.equal(early.win.printed, 0, 'gone before the fetch has failed');
	const late = iconOn(over, failed);
	const come = facesOnTheirWay(late.win);
	late.press();
	await moment(A_MOMENT);
	assert.equal(late.win.timers.length, 1, 'the fetch has failed, and the faces are waited for');
	late.leave();
	await come();
	assert.equal(late.win.printed, 0, 'gone before the faces have come');
});

test('a press that opens the step takes back the print of the press before it, whether that waits for its fetch or for the faces', async (over) => {
	// (a print dialog came up over the open step: by test)
	const { load, fail } = fetchOnItsWay();
	const fetching = iconOn(over, load);
	fetching.press();
	engineChunk.load = there;
	fetching.press();
	await until(fetching.step);
	fail();
	await moment(A_MOMENT);
	assert.equal(fetching.win.printed, 0, 'its fetch failed under the open step');
	const waiting = iconOn(over, failed);
	const come = facesOnTheirWay(waiting.win);
	waiting.press();
	await moment(A_MOMENT);
	assert.equal(waiting.win.timers.length, 1, 'its fetch has failed, and the faces are waited for');
	engineChunk.load = there;
	waiting.press();
	await until(waiting.step);
	await come();
	assert.equal(waiting.win.printed, 0, 'the faces came under the open step');
});
