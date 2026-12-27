/**
 * studioStep.test.mjs: the options step as a whole (../Studio/Studio.jsx), opened, printed under and closed: what it hears
 * of the window, of the keys and of the router, where the focus is after a print, and what is left of it once it has gone.
 *
 * WHAT IS PROVEN
 *   - the dialog says that it is modal, and is named by its heading; a browser that will not show it at all has the step
 *     closed at once, with no error, no listener left and the page never dressed;
 *   - every way out that is not one of the step's own buttons: an Escape (the browser's cancel event, which it is told not
 *     to act on by itself) and a new page view give the page back and close the step, once; a change of the address within
 *     the page does not; and where a print leaves nothing of the dialog on the screen, the step closes as that print ends;
 *   - after a print the focus is where it was: on the dialog itself where a press on empty room had put it there, on the
 *     control that was used last where nothing had it as the print began, and on Print where the control that had it is
 *     gone for good;
 *   - while the dialog is out of its modal state, and only then, a Tab that finds the focus outside it goes to its first
 *     stop, with Shift to its last;
 *   - the preview is told when the dialog is being moved;
 *   - a step that has closed, in the middle of a print too, leaves no listener on the window.
 *
 * HOW IT IS RUN
 *   The component itself, on the stage of stepStage.mjs, over the dialog of fakeDialog.mjs and an edition made up here that
 *   notes when it is put on and taken off. What stands inside the dialog is not drawn: the heading, a first control and Print
 *   are the fake's. How the parts of the step stand in its source, and in what order, is studioDom.test.mjs's and
 *   studioLift.test.mjs's; how it looks, and what a screen reader says of it, needs a browser.
 *
 * HOW TO CHANGE IT
 *   Something else that the step listens for goes into HEARD. A new way out of it gets a case beside those here: the page
 *   given back, the dialog down, the icon told once. Run with `node --test` on this file in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSame, h } from '../../../lib/print/__tests__/fakeDom.mjs';
import { timed } from '../../../lib/print/__tests__/lateFaces.mjs';
import { fakeDialog } from './fakeDialog.mjs';

register('../../../__tests__/renderHooks.mjs', import.meta.url);
register('./studioHooks.mjs', import.meta.url);
register('./stepStage.mjs', import.meta.url);

const { elementOf, goTo, mount } = await import('./stepStage.mjs');
const { default: Studio, Head } = await import('../Studio/Studio.jsx');
const { default: Preview } = await import('../Studio/Preview.jsx');

/** All that the step and what it uses listen for on the window. */
const HEARD = ['beforeprint', 'afterprint', 'keydown', 'pointerdown', 'resize'];

/** Longer than the opening takes, and than the focus is looked after once a print is over. */
const A_WHILE = 2000;

/** What a browser throws that will not do what it is asked. */
const refused = () => {
	throw new Error('InvalidStateError');
};

/**
 * The step on a page, as a press on the icon draws it: its dialog is up, and pass(A_WHILE) has the edition on and the first
 * count made. The page's parts are fakeDialog()'s, and
 *   drawn(kind)   an element of what the step draws now
 *   does(run)     something happens; where it closes the step, the icon takes the step off the page, as PrintButton.jsx does
 *   says(type, more)      an event of the browser's own reaches the window
 *   done          what became of the page and of the step, in order: 'dressed', 'given back', 'closed'
 *   engine        what the step asks for the page's edition: `engine.edition`
 * `over` is the test it is for; `before(page)` changes the page before the step comes, and `says` is what the edition says of
 * itself by then ({ printing: true }, say); the rest is fakeDialog()'s.
 */
function stepOn(over, { before = () => {}, says: said = {}, ...how } = {}) {
	const page = fakeDialog(how);
	const { win, doc, icon, box } = page;
	const pass = timed(win);
	Object.assign(win, { innerWidth: 1280, innerHeight: 900 });
	Object.assign(globalThis, { window: win, document: doc });
	const done = [];
	const edition = {
		entered: false,
		options: Object.freeze({ tone: 'light', paper: 'a4' }),
		ctx: { caps: { exactCount: true } },
		facts: null,
		enter() {
			done.push('dressed');
			edition.entered = true;
			edition.facts = { entered: true, options: edition.options, count: null };
			return edition.facts;
		},
		count() {
			edition.facts.count = { sheets: 3 };
			return edition.facts.count;
		},
		exit() {
			done.push('given back');
			edition.entered = false;
		},
	};
	Object.assign(edition, said);
	const engine = { edition, getEdition: () => engine.edition, t: (key) => key, config: {} };
	icon.focus();
	before(page);
	const props = { id: 'step', engine, diagnostics: false, onClose: () => done.push('closed') };
	let step = null;
	const settle = () => {
		if (!step) return;
		if (done.includes('closed')) step.unmount();
		else step.now();
	};
	const does = (run) => {
		run();
		settle();
	};
	over.after(() => {
		step?.unmount();
		delete globalThis.window;
		delete globalThis.document;
	});
	does(() => {
		step = mount(Studio, props, ({ type }) => (type === 'dialog' ? box : h(doc, type)));
	});
	return {
		...page, edition, engine, done, does, step,
		drawn: (kind) => elementOf(step.now(), kind),
		says: (type, more = {}) => does(() => win.dispatchEvent({ type, isTrusted: true, ...more })),
		async pass(ms) {
			await pass(ms);
			settle();
		},
		listening: () => HEARD.filter((type) => win.listening(type) > 0),
	};
}

/** The same with the edition on and its first count made. */
async function stepUp(over, how) {
	const it = stepOn(over, how);
	await it.pass(A_WHILE);
	assert.deepEqual([it.done, it.stands()], [['dressed'], 'modal']);
	return it;
}

// ---------------------------------------------------------------- the opening

test('the dialog says that it is modal, to whoever cannot see that the page behind it is out of reach, and is named by its heading', (over) => {
	const { drawn } = stepOn(over);
	const { props } = drawn('dialog');
	assert.equal(String(props['aria-modal']), 'true');
	assert.equal(props['aria-labelledby'], `${drawn(Head).props.base}-title`);
});

test('where the browser will not show the dialog the step closes as it opens, and nobody hears of an error: the page is as it was, and nothing of the step comes to it later', async (over) => {
	// (thrown on, it took the whole page with it: the site's own page for a crash stood in its place, by test)
	let it = null;
	assert.doesNotThrow(() => {
		it = stepOn(over, { before: ({ box }) => { box.showModal = refused; } });
	});
	assert.deepEqual(it.done, ['closed']);
	await it.pass(A_WHILE);
	assert.deepEqual([it.done, it.stands(), it.listening()], [['closed'], 'closed', []], 'never dressed, and nothing listens');
});

test('opened while a print is on its way, whether its edition is on or only the engine knows of it, the step has its dialog out of the modal state from the start, and modal once that print is over, with the focus where it was', async (over) => {
	// (opened modal under it, that paper was one sheet with a picture of the step, by test)
	for (const says of [{ entered: true }, { printing: true }, {}]) {
		const it = stepOn(over, { says });
		const [how] = Object.keys(says);
		assert.equal(it.stands(), how ? 'popover' : 'modal', how || 'with no print on its way');
		it.doc.activeElement = it.doc.body;
		it.says('afterprint');
		await it.pass(A_WHILE);
		assert.equal(it.stands(), 'modal');
		if (how) assertSame(it.doc.activeElement, it.heading);
		it.step.unmount();
	}
});

// ---------------------------------------------------------------- the ways out

test('an Escape, which the browser tells as the dialog\'s cancel event, gives the page back and closes the step; the browser is told not to close the dialog by itself', async (over) => {
	const it = await stepUp(over);
	const kept = [];
	it.does(() => it.drawn('dialog').props.onCancel({ preventDefault: () => kept.push(it.stands()) }));
	assert.deepEqual(kept, ['modal'], 'told, with the dialog up still');
	assert.deepEqual([it.done, it.stands()], [['dressed', 'given back', 'closed'], 'closed']);
});

test('a new page view under the open step closes it: the edition it holds is off, or is another page\'s', async (over) => {
	// (the browser's Back, say. The engine ends the edition as the page goes, and the dialog would stand over the next page)
	const ends = {
		'its edition is off': (it) => { it.edition.entered = false; },
		'the engine has another one': (it) => { it.engine.edition = { entered: false }; },
	};
	for (const [how, end] of Object.entries(ends)) {
		const it = await stepUp(over, {});
		end(it);
		goTo({ pathname: `/${how.length}/` });
		it.does(() => it.step.again());
		assert.deepEqual([it.done.at(-1), it.stands()], ['closed', 'closed'], how);
	}
});

test('a change of the address within the page, a part of it named, leaves the step open', async (over) => {
	const it = await stepUp(over);
	goTo({ hash: '#part' });
	it.does(() => it.step.again());
	assert.deepEqual([it.done, it.stands()], [['dressed'], 'modal']);
});

test('where the browser refuses both to show the dialog as a popover and to make it modal again, the step closes as that print ends, once', async (over) => {
	// (the page is paused for a print that a script began, the step's own Print among them, and does not hear the dialog's
	//  close event: nothing was left on the screen but the page laid out for paper, with no icon, by test)
	const it = await stepUp(over, { refuses: true });
	it.box.showModal = refused;
	it.says('beforeprint');
	assert.deepEqual([it.done, it.stands()], [['dressed'], 'closed'], 'the browser prints');
	it.says('afterprint');
	assert.deepEqual(it.done, ['dressed', 'given back', 'closed']);
});

test('where the page does hear of the close event, the step closes by that, and the end of the print adds nothing', async (over) => {
	const it = await stepUp(over, { refuses: true });
	it.box.showModal = refused;
	it.says('beforeprint');
	it.does(() => it.drawn('dialog').props.onClose());
	const all = ['dressed', 'given back', 'closed'];
	assert.deepEqual(it.done, all);
	it.says('afterprint');
	assert.deepEqual(it.done, all);
});

// ---------------------------------------------------------------- the focus after a print

test('a print that finds the focus on nothing gives it, once it is over, to the control that the reader used last', async (over) => {
	// (a control of the preview is hidden as its sheets come down, before the browser says that it prints)
	const { doc, first, heading, says, pass } = await stepUp(over);
	// (the heading too: it is neither the stop that the dialog chooses for itself nor Print)
	for (const last of [first, heading]) {
		last.focus();
		doc.activeElement = doc.body;
		for (const type of ['beforeprint', 'afterprint']) says(type);
		await pass(A_WHILE);
		assertSame(doc.activeElement, last);
	}
});

test('where the control that had the focus is gone for good once the print is over, Print has it: never the page behind the dialog', async (over) => {
	const { doc, box, print, says, pass } = await stepUp(over);
	const turn = box.appendChild(h(doc, 'button', { class: 'pe-preview-turn' }, 'Table 1'));
	turn.focus();
	says('beforeprint');
	box.removeChild(turn);
	doc.activeElement = doc.body;
	says('afterprint');
	await pass(A_WHILE);
	assertSame(doc.activeElement, print);
});

test('where the control that had the focus is drawn afresh once the print is over, the one drawn in its place has it, not Print', async (over) => {
	// (a turn button of the preview goes with its sheets as they come down for the print, and comes with them again)
	const { doc, box, says, pass } = await stepUp(over);
	const turnButton = () => box.appendChild(h(doc, 'button', { class: 'pe-preview-turn' }, 'Table 1'));
	const before = turnButton();
	before.focus();
	says('beforeprint');
	box.removeChild(before);
	doc.activeElement = doc.body;
	says('afterprint');
	const again = turnButton();
	await pass(A_WHILE);
	assertSame(doc.activeElement, again);
});

test('the dialog itself has the focus back after a print where a press on empty room of it had put it there, though the browser does not leave it there through the move', async (over) => {
	// (Firefox: asked to take the focus right after it is shown as a modal dialog, the dialog has not got it. The control
	//  used last had it then, by test)
	const { win, doc, box, first, says, pass } = await stepUp(over);
	first.focus();
	box.focus();
	const { focus, showModal } = box;
	box.showModal = () => {
		showModal();
		box.focus = () => {};
		win.setTimeout(() => { box.focus = focus; }, 0);
	};
	for (const type of ['beforeprint', 'afterprint']) says(type);
	assertSame(doc.activeElement, doc.body, 'not yet');
	await pass(A_WHILE);
	assertSame(doc.activeElement, box);
});

// ---------------------------------------------------------------- Tab, while the page behind the dialog can be reached

/** The reader presses Tab: [whether the browser is kept from moving the focus itself, what has the focus then]. */
function tab({ win, doc }, shiftKey = false) {
	let kept = false;
	win.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey, isTrusted: true, target: doc.activeElement, preventDefault: () => { kept = true; } });
	return [kept, doc.activeElement.id || doc.activeElement.localName];
}

test('while the browser prints, a Tab that finds the focus on nothing goes to the first stop of the dialog, and with Shift to its last', async (over) => {
	// (the page behind is not inert then, and the dialog's own key handler hears no key while the focus is on nothing:
	//  Shift+Tab went to the page behind, by test)
	const it = await stepUp(over);
	it.says('beforeprint');
	for (const [shift, stop] of [[false, 'first'], [true, 'print']]) {
		it.doc.activeElement = it.doc.body;
		assert.deepEqual(tab(it, shift), [true, stop], shift ? 'Shift+Tab' : 'Tab');
	}
	it.icon.focus();
	assert.deepEqual(tab(it), [true, 'first'], 'and one that finds it on the page behind');
});

test('that Tab is left alone while the focus is in the dialog, whose own keys see to it; and any other key wherever it is', async (over) => {
	const it = await stepUp(over);
	it.says('beforeprint');
	it.first.focus();
	assert.deepEqual([tab(it), tab(it, true)], [[false, 'first'], [false, 'first']]);
	it.doc.activeElement = it.doc.body;
	it.win.dispatchEvent({ type: 'keydown', key: 'a', isTrusted: true, preventDefault: () => assert.fail('kept back') });
	assertSame(it.doc.activeElement, it.doc.body);
});

test('and it is left alone while the dialog is modal, before a print and after one: the browser keeps it inside by itself', async (over) => {
	const it = await stepUp(over);
	for (const time of ['before', 'after']) {
		it.doc.activeElement = it.doc.body;
		assert.deepEqual([tab(it), tab(it, true)], [[false, 'body'], [false, 'body']], time);
		for (const type of ['beforeprint', 'afterprint']) it.says(type);
	}
});

// ---------------------------------------------------------------- what the step tells, and what is left of it

test('the preview is told of every move of the dialog, as a print begins and as it ends, and of nothing else', async (over) => {
	const { box, first, drawn, says } = await stepUp(over);
	const { moving } = drawn(Preview).props;
	const said = [];
	box.addEventListener('focusin', () => said.push(moving()));
	first.focus();
	assert.deepEqual(said.splice(0), [false], 'the reader goes to a control');
	for (const type of ['beforeprint', 'afterprint']) {
		says(type);
		assert.ok(said.length > 0 && said.splice(0).every(Boolean), type);
		assert.equal(moving(), false, `${type}: over`);
	}
});

test('a step that has closed leaves nothing on the window: not after a print, and not in the middle of one', async (over) => {
	for (const how of ['no print', 'a print that is over', 'a print that is on']) {
		const it = await stepUp(over, {});
		if (how !== 'no print') it.says('beforeprint');
		if (how === 'a print that is over') it.says('afterprint');
		assert.ok(it.listening().length > 3, `${how}: it listens while it is open`);
		it.does(() => it.drawn(Head).props.onClose());
		assert.equal(it.done.at(-1), 'closed');
		assert.deepEqual(it.listening(), [], how);
		assert.equal(it.hearing.length, 0, `${how}: nor on the dialog`);
	}
});

test('a step that is taken off the page by whoever drew it closes too, and leaves nothing either', async (over) => {
	const it = await stepUp(over);
	it.says('beforeprint');
	it.step.unmount();
	assert.deepEqual([it.done, it.stands(), it.listening()], [['dressed', 'given back'], 'closed', []]);
});
