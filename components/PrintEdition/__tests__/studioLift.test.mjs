/**
 * studioLift.test.mjs: the options step's dialog taken out of its modal state for the length of a print
 * (../Studio/dom.js > printLift, whose comment says why), and what the step makes of it (../Studio/Studio.jsx).
 *
 * WHAT IS PROVEN
 *   - the browser's own beforeprint has the dialog shown as a popover and its afterprint has it modal again, each within
 *     that one event and call by call in the order a browser takes, at every print;
 *   - neither move changes what has the focus, a control of the dialog, the dialog itself or nothing, although the dialog
 *     takes it to its first stop each time it is shown, and neither scrolls the panel for it; a control that cannot take
 *     the focus back just then leaves it on nothing; moving() tells the step which changes of focus are the move's own;
 *   - in a view that the reader has pinched larger, and in no other, each move has a stop of no size in the dialog for the
 *     browser to focus, where the reader looks, and leaves nothing of it, also where the move fails;
 *   - the print events that the engine sends by itself move nothing; nor does a print where the browser has no popovers,
 *     or where the dialog is closed or not modal; where the browser refuses the move, the dialog is modal as it was and
 *     the focus where it was, and a state that the browser does not know by its name is no error; where the dialog
 *     cannot be made modal again, as the print ends or as it begins, the step is told, once, at that print's end; a
 *     dialog that stands is not lost, whatever became of the focus as it was moved;
 *   - a print that is already on its way as the step opens has the dialog out of its modal state from the start;
 *   - where no end of a print is told, the reader's next press or key is taken for it, one that the step keeps to itself
 *     as any other, no sooner than the wait after the last print began, and nothing else that comes to the page;
 *   - release() ends all of that, and shows nothing again;
 *   - the step notes what has the focus before the dialog moves, takes a dialog that is out of its modal state for shown,
 *     has it off the screen on every way out, tells the lift of a print that began before it was drawn and closes
 *     where the lift says the dialog is lost;
 *   - what a browser's own stylesheet gives a dialog, and a popover otherwise, the step's stylesheet sets for itself.
 *
 * HOW IT IS RUN
 *   With the engine's fake DOM, and a dialog on it that keeps a browser's rules for being shown as a dialog and as a
 *   popover (fakeDialog.mjs). The step is read in its source, without the comments, and four of its functions are run as
 *   they stand there; the step as a whole, printed under, is studioStep.test.mjs's, and the preview's number field, which a
 *   move takes the focus from, previewField.test.mjs's. That a PDF has its tags and bookmarks this way, that a pinched view
 *   stays where it is, and that the dialog looks the same meanwhile, needs a browser.
 *
 * HOW TO CHANGE IT
 *   One more call in a move goes into OUT or BACK, in its place. Something else that a browser does with such a dialog
 *   goes into fakeDialog.mjs, as the browser does it, with what it refuses. Another sign that a print is over goes into
 *   HEARD, and into the tests of the press and the key. Run with `node --test` on this file in a site.
 */

import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSame } from '../../../lib/print/__tests__/fakeDom.mjs';
import { blocksOf, given, plain, selectorsOf } from '../../../lib/print/__tests__/styleBlocks.mjs';
import { PRINT_WAIT_MS } from '../../../lib/print/faces.js';
import { focusMark, printLift } from '../Studio/dom.js';
import { fakeDialog } from './fakeDialog.mjs';
import { functionOf } from './studioSource.mjs';

/** What is done to the dialog as a print begins, and once it is over, in the order a browser takes it. */
const OUT = ['close()', 'popover="manual"', 'showPopover()'];
const BACK = ['hidePopover()', 'popover off', 'showModal()'];

/** What printLift listens for on the window. */
const HEARD = ['beforeprint', 'afterprint', 'pointerdown', 'keydown'];

/** The browser says that a print begins or is over, that the reader presses or types: an event of its own, trusted. */
const says = (win, type) => win.dispatchEvent({ type, isTrusted: true });

/** The same made by a script, as the engine makes a print's two for a code editor (forms/editor.js): not trusted. */
const sends = (win, type) => win.dispatchEvent(new win.Event(type));

/**
 * A page with the options dialog open on it as the step opens it, modal (fakeDialog.mjs, which says what rules of a browser's
 * it keeps), and printLift over the two. `calls` is what was done to the dialog since it was opened, as OUT and BACK have
 * it; `stands()` is how it is shown now: 'modal', 'plain' (open, and not modal), 'popover' or 'closed'.
 *   fromIcon   the icon had the focus as the dialog was opened and can take it back, so that closing the dialog moves the
 *              focus. Left out, it does not, which is how the step has it: the edition hides the icon before the move
 *   popovers   false: a browser that has none
 *   refuses    a browser that has them, and will not show this dialog as one
 *   seen       the part of the window that is in view (the browser's visualViewport), where the browser tells it
 *   waitMs, printing, lost   printLift's, where they are given
 */
function dialogOpen({ fromIcon = false, popovers, refuses, seen, ...how } = {}) {
	const page = fakeDialog({ popovers, refuses });
	const { win, icon, box, calls } = page;
	if (seen) win.visualViewport = seen;
	if (fromIcon) icon.focus();
	box.showModal();
	calls.length = 0;
	return { ...page, lift: printLift(win, box, how) };
}

// ---------------------------------------------------------------- the two moves

test('as a print begins the dialog leaves its modal state within that very event: closed, marked as a popover that only this code closes, and shown again as one', () => {
	const { win, calls, stands, lift } = dialogOpen();
	assert.deepEqual([calls, stands(), lift.lifted()], [[], 'modal', false], 'untouched until then');
	says(win, 'beforeprint');
	assert.deepEqual(calls, OUT);
	assert.deepEqual([stands(), lift.lifted()], ['popover', true]);
});

test('once the print is over the dialog is modal again within that very event: taken down as a popover, its mark off, and shown as it was', () => {
	const { win, box, calls, stands, lift } = dialogOpen();
	says(win, 'beforeprint');
	calls.length = 0;
	says(win, 'afterprint');
	assert.deepEqual(calls, BACK);
	assert.deepEqual([stands(), box.hasAttribute('popover'), lift.lifted()], ['modal', false, false]);
});

test('every print has the two moves, the next one as the first', () => {
	const { win, calls } = dialogOpen();
	for (const type of ['beforeprint', 'afterprint', 'beforeprint', 'afterprint']) says(win, type);
	assert.deepEqual(calls, [...OUT, ...BACK, ...OUT, ...BACK]);
});

test('each move leaves the focus on the control of the dialog that had it, though the dialog takes it to its first stop as it is shown', () => {
	for (const fromIcon of [false, true]) {
		const { win, doc, box, print } = dialogOpen({ fromIcon });
		const went = [];
		box.addEventListener('focusin', ({ target }) => went.push(target.id));
		print.focus();
		for (const type of ['beforeprint', 'afterprint']) {
			went.length = 0;
			says(win, type);
			assertSame(doc.activeElement, print, type);
			assert.deepEqual(went, ['first', 'print'], `${type}: the dialog's own focusing took it away in between`);
		}
	}
});

test('the focus is given back without a scroll: a panel that the reader has moved away from the control that has it stays where it is', () => {
	// (given back with one, a panel that stood at its foot was at its top once the print was over, by test)
	const { win, print } = dialogOpen();
	print.focus();
	const still = [];
	const { focus } = print;
	print.focus = (how) => {
		still.push(Boolean(how && how.preventScroll));
		focus();
	};
	for (const type of ['beforeprint', 'afterprint']) says(win, type);
	assert.deepEqual(still, [true, true]);
});

test('a focus that was on nothing is left on nothing by each move: the stop the dialog chose for itself loses it again', () => {
	// (left there it would pass for the reader's, and focusAfterPrint gives the focus back only where nothing has it)
	for (const fromIcon of [false, true]) {
		const { win, doc, box } = dialogOpen({ fromIcon });
		const went = [];
		box.addEventListener('focusin', ({ target }) => went.push(target.id));
		doc.activeElement = doc.body;
		for (const type of ['beforeprint', 'afterprint']) {
			went.length = 0;
			says(win, type);
			assertSame(doc.activeElement, doc.body, type);
			assert.deepEqual(went, ['first'], `${type}: the dialog's own focusing`);
		}
	}
});

test('the dialog itself keeps the focus through each move, where a press on empty room of it had put it there', () => {
	// (taken for nothing, the focus was on the control the reader had used last, or on Print, once the print was over)
	const { win, doc, box } = dialogOpen();
	const went = [];
	box.addEventListener('focusin', ({ target }) => went.push(target === box ? 'dialog' : target.id));
	box.focus();
	for (const type of ['beforeprint', 'afterprint']) {
		went.length = 0;
		says(win, type);
		assertSame(doc.activeElement, box, type);
		assert.deepEqual(went, ['first', 'dialog'], type);
	}
});

test('a control that cannot take the focus back just then leaves it on nothing, never on the stop the dialog chose for itself', () => {
	// (a turn button of the preview is hidden while its sheets are down for the print. Left on the dialog's first stop,
	//  the focus stayed there for good: focusAfterPrint gives it back only where nothing has it, by test in the built step)
	for (const fromIcon of [false, true]) {
		const { win, doc, print } = dialogOpen({ fromIcon });
		print.focus();
		const asked = [];
		print.focus = (how) => asked.push(Boolean(how && how.preventScroll));
		says(win, 'beforeprint');
		assertSame(doc.activeElement, doc.body, 'as the print begins');
		assert.deepEqual(asked, [true], 'it was asked, and could not');
		says(win, 'afterprint');
		assertSame(doc.activeElement, doc.body, 'and once it is over: nothing had the focus by then');
	}
});

test('moving() is true for every change of focus that a move makes, and at no other time', () => {
	const { win, box, first, print, lift } = dialogOpen();
	const said = [];
	box.addEventListener('focusin', () => said.push(lift.moving()));
	print.focus();
	assert.deepEqual([said, lift.moving()], [[false], false], 'the reader goes to a control');
	for (const type of ['beforeprint', 'afterprint']) {
		said.length = 0;
		says(win, type);
		assert.deepEqual([said, lift.moving()], [[true, true], false], `${type}: to the dialog's first stop and back, and then it is over`);
		said.length = 0;
		first.focus();
		print.focus();
		assert.deepEqual(said, [false, false], 'the reader again');
	}
});

// ---------------------------------------------------------------- a view pinched larger

/** What a window says of the part of it that is in view (visualViewport): pinched to twice its size, and as it is. */
const PINCHED = Object.freeze({ scale: 2, offsetLeft: 100, offsetTop: 350, width: 640, height: 450 });
const WHOLE = Object.freeze({ scale: 1, offsetLeft: 0, offsetTop: 0, width: 1280, height: 900 });

test('in a view pinched larger each move gives the browser a stop of no size to focus, in what is in view, and takes it away again: the focus never comes to the dialog\'s first stop, and ends where it was', () => {
	// (the browser brings what it focuses into view: a pinched view jumped to the dialog's first stop at every print, and the
	//  focus given back without a scroll does not bring it back)
	for (const [where, seen] of [['print', PINCHED], ['box', PINCHED], ['body', PINCHED], ['print', { ...PINCHED, scale: 1.1 }]]) {
		const { win, doc, box, print } = dialogOpen({ seen });
		const had = { print, box, body: doc.body }[where];
		if (where === 'body') doc.activeElement = doc.body;
		else had.focus();
		const went = [];
		box.addEventListener('focusin', ({ target }) => went.push(target));
		for (const type of ['beforeprint', 'afterprint']) {
			went.length = 0;
			says(win, type);
			const [stand, ...then] = went;
			assertSame(then, where === 'body' ? [] : [had], `${type}, the focus on the ${where}`);
			assertSame(doc.activeElement, had, type);
			assert.deepEqual([stand.isConnected, box.children.length], [false, 3], `${type}: nothing of it is left`);
			assert.equal(stand.tabIndex, -1, 'it can have the focus, and Tab never stops at it');
			const style = (property) => stand.style.getPropertyValue(property);
			const [left, top, width, height] = ['left', 'top', 'width', 'height'].map((property) => Number.parseFloat(style(property)));
			assert.equal(style('position'), 'fixed');
			assert.doesNotMatch(stand.getAttribute('style'), /\b(?:display|visibility)\b/, 'a browser focuses nothing that is hidden');
			assert.ok(width <= 1 && height <= 1, 'of no size');
			assert.ok(left > PINCHED.offsetLeft && left < PINCHED.offsetLeft + PINCHED.width, `in view, across: ${left}`);
			assert.ok(top > PINCHED.offsetTop && top < PINCHED.offsetTop + PINCHED.height, `and down: ${top}`);
		}
	}
});

test('that stop is gone where the move fails too, as the print begins and as it ends', () => {
	for (const how of [{ refuses: true }, {}]) {
		const { win, box, stands } = dialogOpen({ ...how, seen: PINCHED });
		const at = box.children.length;
		if (!how.refuses) says(win, 'beforeprint');
		let asked = null;
		box.showModal = () => {
			asked = box.children.length;
			throw new Error('InvalidStateError');
		};
		says(win, how.refuses ? 'beforeprint' : 'afterprint');
		assert.equal(asked, at + 1, 'it was there as the browser was asked');
		assert.deepEqual([stands(), box.children.length], ['closed', at]);
	}
});

test('a view that is not pinched, and a browser that says nothing of it, get no such stop: the dialog holds what it held, and the move is as ever', () => {
	for (const seen of [WHOLE, undefined]) {
		const { win, doc, box, print } = dialogOpen({ seen });
		print.focus();
		const went = [];
		box.addEventListener('focusin', ({ target }) => went.push([target.id, box.children.length]));
		for (const type of ['beforeprint', 'afterprint']) {
			went.length = 0;
			says(win, type);
			assert.deepEqual(went, [['first', 3], ['print', 3]], type);
			assertSame(doc.activeElement, print);
		}
	}
});

// ---------------------------------------------------------------- where nothing moves, or the move cannot be made

test('the print events that the engine sends by itself, for a code editor to write its print copy, begin no print and end none', () => {
	const { win, calls, lift } = dialogOpen();
	for (const type of ['beforeprint', 'afterprint']) sends(win, type);
	assert.deepEqual([calls, lift.lifted()], [[], false], 'no print is on');
	says(win, 'beforeprint');
	calls.length = 0;
	win.clock += PRINT_WAIT_MS - 1;
	for (const type of ['beforeprint', 'afterprint']) sends(win, type);
	assert.deepEqual([calls, lift.lifted()], [[], true], 'the browser\'s print goes on');
	win.clock += 1;
	says(win, 'keydown');
	assert.deepEqual(calls, BACK, 'and is waited for from its own beginning still');
});

test('where the browser has no popovers the dialog stays modal through a print', () => {
	const { win, calls, stands, lift } = dialogOpen({ popovers: false });
	says(win, 'beforeprint');
	assert.deepEqual([calls, stands(), lift.lifted()], [[], 'modal', false]);
	says(win, 'afterprint');
	assert.deepEqual([calls, stands()], [[], 'modal']);
});

test('a dialog that is closed, and one that is open without being modal, are left as they are by a print', () => {
	for (const how of ['closed', 'plain']) {
		const { win, box, calls, stands, lift } = dialogOpen();
		box.close();
		if (how === 'plain') box.show();
		calls.length = 0;
		says(win, 'beforeprint');
		assert.deepEqual([calls, stands(), lift.lifted()], [[], how, false]);
		says(win, 'afterprint');
		assert.deepEqual([calls, stands()], [[], how]);
	}
});

test('where the browser does not know a state of the dialog by its name nobody hears of an error, and the dialog is modal once the print is over', () => {
	// (asked for such a state, matches() throws. A dialog that is not known to be modal is left as it is; a popover that is
	//  not known to be shown goes with its mark)
	for (const [unknown, meanwhile] of [[':modal', 'modal'], [':popover-open', 'popover']]) {
		const { win, box, stands } = dialogOpen();
		const { matches } = box;
		box.matches = (state) => {
			if (state === unknown) throw new SyntaxError(state);
			return matches(state);
		};
		for (const [type, then] of [['beforeprint', meanwhile], ['afterprint', 'modal']]) {
			assert.doesNotThrow(() => says(win, type), `${unknown}, ${type}`);
			assert.equal(stands(), then, `${unknown}, ${type}`);
		}
	}
});

test('where the browser refuses to show the dialog as a popover it is modal again at once, with no mark left on it, and nobody hears of an error', () => {
	const { win, box, calls, stands, lift } = dialogOpen({ refuses: true });
	assert.doesNotThrow(() => says(win, 'beforeprint'));
	assert.deepEqual(calls.slice(0, OUT.length), OUT, 'it was tried');
	assert.equal(calls.at(-1), 'showModal()');
	assert.deepEqual([stands(), box.hasAttribute('popover')], ['modal', false]);
	assert.deepEqual([lift.lifted(), lift.moving()], [false, false]);
	calls.length = 0;
	says(win, 'afterprint');
	assert.deepEqual([calls, stands()], [[], 'modal'], 'the end of that print has nothing to take back');
});

test('where the browser refuses the move, the focus too is where it was: on the control of the dialog that had it', () => {
	// ("Where a browser has no popovers, or will not show the dialog as one, the dialog is modal as it was and the focus
	//  where it was." The try has closed the dialog, and the browser has given the focus to the icon with that: the way
	//  back is part of the same move.)
	const { win, doc, print } = dialogOpen({ refuses: true, fromIcon: true });
	print.focus();
	says(win, 'beforeprint');
	assertSame(doc.activeElement, print);
});

test('where the dialog cannot be shown again as the print ends it is not said to be out of its modal state any more, and nobody hears of an error', () => {
	// (said to be out of it still, the step would take a dialog that is nowhere on the screen for shown: shown(), below)
	const { win, box, stands, lift } = dialogOpen();
	says(win, 'beforeprint');
	box.showModal = () => {
		throw new Error('InvalidStateError');
	};
	assert.doesNotThrow(() => says(win, 'afterprint'));
	assert.deepEqual([stands(), lift.lifted(), lift.moving()], ['closed', false, false]);
});

test('where the dialog cannot be shown again as the print ends the step is told, once, at that very event: no event of the dialog\'s would say so', () => {
	// (untold, the reader was left with the edition on the page, no dialog and no icon: by test in the built step)
	const told = [];
	const { win, box, stands } = dialogOpen({ lost: () => told.push(stands()) });
	for (const type of ['beforeprint', 'afterprint']) says(win, type);
	assert.deepEqual(told, [], 'not after a print that ended as it should');
	says(win, 'beforeprint');
	box.showModal = () => {
		throw new Error('InvalidStateError');
	};
	says(win, 'afterprint');
	assert.deepEqual(told, ['closed']);
	for (const type of ['afterprint', 'keydown', 'pointerdown', 'beforeprint', 'afterprint']) {
		win.clock += 10 * PRINT_WAIT_MS;
		says(win, type);
	}
	assert.deepEqual(told, ['closed'], 'once');
});

test('the step is told the same where no end of the print was told and the reader\'s press finds the dialog lost', () => {
	const told = [];
	const { win, box } = dialogOpen({ lost: () => told.push('lost') });
	says(win, 'beforeprint');
	box.showModal = () => {
		throw new Error('InvalidStateError');
	};
	win.clock += PRINT_WAIT_MS;
	win.press();
	assert.deepEqual(told, ['lost']);
});

test('the step is not told where the browser refuses the move out, nor where it has no popovers: the dialog is modal then, as it was', () => {
	for (const how of [{ refuses: true }, { popovers: false }]) {
		const told = [];
		const { win, stands } = dialogOpen({ ...how, lost: () => told.push('lost') });
		for (const type of ['beforeprint', 'afterprint']) says(win, type);
		assert.deepEqual([told, stands()], [[], 'modal']);
	}
});

test('where the browser refuses both, to show the dialog as a popover and then to make it modal again, the step is told as that print ends: once, and at the browser\'s own word', () => {
	// (the dialog's close event would say so, but a page that is paused for a print does not hear it: the reader was left with
	//  no dialog and no icon, by test)
	const refused = () => {
		throw new Error('InvalidStateError');
	};
	const cases = {
		'a print under the step': (told) => {
			const it = dialogOpen({ refuses: true, lost: () => told.push(it.stands()) });
			it.box.showModal = refused;
			assert.doesNotThrow(() => says(it.win, 'beforeprint'));
			return it;
		},
		'a print on its way as the step opened': (told) => {
			const page = fakeDialog({ refuses: true });
			page.box.showModal();
			page.box.showModal = refused;
			return { ...page, lift: printLift(page.win, page.box, { printing: true, lost: () => told.push(page.stands()) }) };
		},
	};
	for (const [how, begun] of Object.entries(cases)) {
		const told = [];
		const { win, stands, lift } = begun(told);
		assert.deepEqual([told, stands(), lift.lifted(), lift.moving()], [[], 'closed', false, false], `${how}: not while the browser prints`);
		sends(win, 'afterprint');
		assert.deepEqual(told, [], `${how}: a script's own event ends no print`);
		says(win, 'afterprint');
		assert.deepEqual(told, ['closed'], how);
		for (const type of ['afterprint', 'keydown', 'pointerdown', 'beforeprint', 'afterprint']) {
			win.clock += 10 * PRINT_WAIT_MS;
			says(win, type);
		}
		assert.deepEqual(told, ['closed'], `${how}: once`);
	}
});

test('a dialog that stands is not taken for lost where the control in it throws as it is to have the focus back: shown as a popover it is modal again as after any print, and only of one that is down is the step told, once', () => {
	// (taken for down, a dialog that stood as a popover had the step close as that print ended)
	const refused = () => {
		throw new Error('InvalidStateError');
	};
	const cases = {
		'shown as a popover': { under: 'popover', after: 'modal', lost: [] },
		'not shown as one, and modal again': { refuses: true, under: 'modal', after: 'modal', lost: [] },
		'not shown at all any more': { refuses: true, down: true, under: 'closed', after: 'closed', lost: ['closed'] },
	};
	for (const [how, { refuses, down, under, after, lost }] of Object.entries(cases)) {
		const told = [];
		const { win, box, print, stands, lift } = dialogOpen({ refuses, lost: () => told.push(stands()) });
		print.focus();
		const { focus } = print;
		print.focus = refused;
		if (down) box.showModal = refused;
		assert.doesNotThrow(() => says(win, 'beforeprint'), how);
		assert.deepEqual([stands(), lift.lifted(), lift.moving(), told], [under, under === 'popover', false, []], `${how}: while the browser prints`);
		print.focus = focus;
		says(win, 'afterprint');
		assert.deepEqual([told, stands(), lift.lifted(), box.hasAttribute('popover')], [lost, after, false, false], how);
		for (const type of ['beforeprint', 'afterprint']) says(win, type);
		assert.deepEqual([told, stands()], [lost, after], `${how}: the next print`);
	}
});

// ---------------------------------------------------------------- a print already on its way as the step opens

test('a print already on its way as the step opens has the dialog out of its modal state from the start, by the same calls, and modal again when that print is over', () => {
	// (the browser had sent beforeprint and was waiting for a face as the dialog was drawn: opened modal and left so,
	//  that PDF had no tags and no bookmarks, by test in the built step)
	const { win, box, calls, stands, lift } = dialogOpen({ printing: true });
	assert.deepEqual(calls, OUT);
	assert.deepEqual([stands(), lift.lifted()], ['popover', true]);
	calls.length = 0;
	says(win, 'afterprint');
	assert.deepEqual(calls, BACK);
	assert.deepEqual([stands(), box.hasAttribute('popover'), lift.lifted()], ['modal', false, false]);
	calls.length = 0;
	for (const type of ['beforeprint', 'afterprint']) says(win, type);
	assert.deepEqual(calls, [...OUT, ...BACK], 'the next print as any other');
});

test('such a print leaves the focus where the step had put it, and where no end of it is told it is waited for from the step\'s opening', () => {
	const { win, doc, first, calls, stands } = dialogOpen({ printing: true });
	assertSame(doc.activeElement, first);
	calls.length = 0;
	win.clock += PRINT_WAIT_MS - 1;
	win.press();
	assert.deepEqual([calls, stands()], [[], 'popover']);
	win.clock += 1;
	win.press();
	assert.deepEqual([calls, stands()], [BACK, 'modal']);
	assertSame(doc.activeElement, first);
});

test('with no print on its way the dialog is left modal as the step opened it; and under one too, where the browser has no popovers', () => {
	for (const how of [{}, { printing: false }, { printing: true, popovers: false }, { printing: true, refuses: true }]) {
		const { stands, lift } = dialogOpen(how);
		assert.deepEqual([stands(), lift.lifted()], ['modal', false], JSON.stringify(how));
	}
});

// ---------------------------------------------------------------- a browser that never says that the print is over

test('where no end of the print is told, the reader\'s next press or key has the dialog modal again, once the wait since the print began is over and no sooner', () => {
	for (const type of ['pointerdown', 'keydown']) {
		const { win, calls, stands, lift } = dialogOpen();
		win.clock += 10 * PRINT_WAIT_MS;
		says(win, type);
		assert.deepEqual([calls, stands()], [[], 'modal'], `${type}: no print is on`);
		says(win, 'beforeprint');
		calls.length = 0;
		says(win, type);
		win.clock += PRINT_WAIT_MS - 1;
		says(win, type);
		assert.deepEqual([calls, stands(), lift.lifted()], [[], 'popover', true], `${type}: the browser may not have laid the page out yet`);
		win.clock += 1;
		says(win, type);
		assert.deepEqual([calls, stands(), lift.lifted()], [BACK, 'modal', false], type);
	}
});

test('that wait is the caller\'s, where the caller gives one', () => {
	const { win, calls } = dialogOpen({ waitMs: 500 });
	says(win, 'beforeprint');
	calls.length = 0;
	win.clock += 499;
	win.press();
	assert.deepEqual(calls, []);
	win.clock += 1;
	win.press();
	assert.deepEqual(calls, BACK);
});

test('a press or a key that the step keeps to itself is heard as any other: the window has it first, on its way down', () => {
	// (the number field of the preview keeps an Escape, while a number is being typed: ../Studio/Preview.jsx)
	for (const type of ['pointerdown', 'keydown']) {
		const { win, print, calls } = dialogOpen();
		says(win, 'beforeprint');
		calls.length = 0;
		win.clock += PRINT_WAIT_MS;
		win.addEventListener(type, (event) => event.stopPropagation(), true);
		win.dispatchEvent({ type, target: print, isTrusted: true });
		assert.deepEqual(calls, BACK, type);
	}
});

test('a press or a key that a script makes is no sign of the reader\'s, however late it comes', () => {
	const { win, calls, lift } = dialogOpen();
	says(win, 'beforeprint');
	calls.length = 0;
	win.clock += 10 * PRINT_WAIT_MS;
	for (const type of ['pointerdown', 'keydown']) sends(win, type);
	assert.deepEqual([calls, lift.lifted()], [[], true]);
});

test('nothing else that comes to the page is taken for the end of a print: the pointer that passes over it, a wheel, a scroll, a key let go, the window\'s own focus', () => {
	// ("modal again at the reader's next press or key": the others come with no wish of the reader's in them, and while the
	//  browser's print dialog stands beside the page too)
	const { win, calls, lift } = dialogOpen();
	says(win, 'beforeprint');
	calls.length = 0;
	win.clock += 10 * PRINT_WAIT_MS;
	for (const type of ['pointermove', 'pointerover', 'pointerup', 'mousemove', 'wheel', 'scroll', 'touchmove', 'keyup', 'focus', 'blur', 'resize']) {
		says(win, type);
		assert.deepEqual([calls, lift.lifted()], [[], true], type);
	}
});

test('a print that begins before the end of the last one was told moves nothing again, and the wait is counted from its own beginning', () => {
	const { win, calls, lift } = dialogOpen();
	says(win, 'beforeprint');
	calls.length = 0;
	win.clock += 3 * PRINT_WAIT_MS;
	says(win, 'beforeprint');
	assert.deepEqual([calls, lift.lifted()], [[], true]);
	win.clock += PRINT_WAIT_MS - 1;
	win.press();
	assert.deepEqual([calls, lift.lifted()], [[], true], 'long after the first, too soon after the second');
	win.clock += 1;
	win.press();
	assert.deepEqual([calls, lift.lifted()], [BACK, false]);
});

// ---------------------------------------------------------------- the end of it

/** All that printLift listens for, each long after the one before. */
function everything(win) {
	for (const type of HEARD) {
		says(win, type);
		win.clock += 10 * PRINT_WAIT_MS;
	}
}

test('release() takes the four listeners off the window and leaves a modal dialog alone: nothing moves it any more', () => {
	const { win, calls, stands, lift } = dialogOpen();
	const listening = () => HEARD.map((type) => win.listening(type));
	assert.deepEqual(listening(), [1, 1, 1, 1]);
	lift.release();
	assert.deepEqual(listening(), [0, 0, 0, 0]);
	everything(win);
	assert.deepEqual([calls, stands(), lift.lifted()], [[], 'modal', false]);
});

test('release() during a print takes the dialog down, its mark off, and does not show it again, then or later', () => {
	const { win, box, calls, stands, lift } = dialogOpen();
	says(win, 'beforeprint');
	calls.length = 0;
	lift.release();
	assert.deepEqual([stands(), box.hasAttribute('popover'), lift.lifted()], ['closed', false, false]);
	everything(win);
	assert.deepEqual([calls, stands()], [['hidePopover()', 'popover off'], 'closed'], 'no showModal() among them');
});

// ---------------------------------------------------------------- what the step makes of it

/** The options step's source, without its comments. */
const CODE = readFileSync(new URL('../Studio/Studio.jsx', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

/** A part of it, from the text it starts with (there once) to the one that ends it: a function's last line, or `end`. */
function stepPart(start, end = '\n\t}') {
	const from = CODE.indexOf(start);
	assert.ok(from > 0 && CODE.indexOf(start, from + 1) < 0, `the step has one ${start.trim()}`);
	return CODE.slice(from, CODE.indexOf(end, from) + end.length);
}

/** Where a text stands in a part of the step: it must be there once. */
function placeOf(text, part) {
	const at = part.indexOf(text);
	assert.ok(at >= 0 && part.indexOf(text, at + 1) < 0, `once: ${text}`);
	return at;
}

const OPENING_EFFECT = '\n\tuseLayoutEffect(() => {\n\t\tclosing.current = false;';

/** How the opening effect makes the dialog's one lift. */
const LIFT_MADE = 'lift.current = printLift(window, box, { printing, lost: close });';

/** A function of the step as it stands in the source (`text`), over the refs and the helpers it names. */
const made = (name, given, text = functionOf(name)) => new Function(...Object.keys(given), `${text}\nreturn ${name};`)(...Object.values(given));

test('the step notes what has the focus before the dialog moves: its own listener for a print is on the window before the lift\'s', () => {
	// (a browser calls the listeners of a window in the order they were added)
	const opening = stepPart(OPENING_EFFECT);
	const open = placeOf('box.showModal();', opening);
	const notes = placeOf("window.addEventListener('beforeprint', givePrintFocusBack, true);", opening);
	const lifts = placeOf(LIFT_MADE, opening);
	assert.ok(open < notes && notes < lifts, 'open, then the one, then the other');
	assert.equal((CODE.match(/\bprintLift\(/g) || []).length, 1, 'and the dialog has one lift');
});

test('a print that began before the step was drawn is known from the edition, has its focus looked after as one that begins now, and is told to the lift', () => {
	const opening = stepPart(OPENING_EFFECT);
	const drawn = placeOf('box.showModal();', opening);
	// (an edition on before the step has put its own on is a print's; one begun under a step that has closed since is known by its age)
	const asked = placeOf('const printing = edition.entered === true || edition.printing === true;', opening);
	const cared = placeOf('if (printing) givePrintFocusBack();', opening);
	assert.ok(drawn < asked && asked < cared && cared < placeOf(LIFT_MADE, opening), 'drawn, asked, the focus, the lift');
	// (the step's own edition is not on by then: it waits for the dialog to be drawn first)
	assert.match(opening, /opening\.current = afterPaint\(window, \(\) => \{[\s\S]*?putOn\(edition, focusBefore\)/);
});

test('where the lift finds the dialog lost the step closes by its one way out', () => {
	placeOf(LIFT_MADE, stepPart(OPENING_EFFECT));
	const close = stepPart('\n\tfunction close() {');
	assert.ok(placeOf('if (closing.current) return;', close) < placeOf('leave();', close), 'once, whoever asks');
	assert.match(close, /done\.current\(\);/);
});

test('a change of focus that a move makes is not noted as the reader\'s: the control to give the focus back to is still the one the reader was on last', () => {
	const { win, doc, box, first, print, lift } = dialogOpen();
	const lastFocus = { current: null };
	const liftMoving = made('liftMoving', { lift: { current: lift } });
	const noteFocus = made('noteFocus', { liftMoving, lastFocus, focusMark, box }, stepPart('\n\t\tconst noteFocus = (event) => {', '\n\t\t};'));
	assert.match(stepPart(OPENING_EFFECT), /box\.addEventListener\('focusin', noteFocus\);/);
	box.addEventListener('focusin', noteFocus);
	print.focus();
	assertSame(lastFocus.current.element, print, 'the reader is on it');
	// (a control of the preview goes as its sheets come down for the print, and then nothing has the focus)
	doc.activeElement = doc.body;
	for (const type of ['beforeprint', 'afterprint']) {
		says(win, type);
		assertSame(lastFocus.current.element, print, type);
	}
	first.focus();
	assertSame(lastFocus.current.element, first, 'the reader again');
});

test('liftMoving() says what the lift says, and no before there is one', () => {
	const { win, box, print, lift } = dialogOpen();
	const liftMoving = made('liftMoving', { lift: { current: lift } });
	const said = [];
	box.addEventListener('focusin', () => said.push(liftMoving()));
	print.focus();
	for (const type of ['beforeprint', 'afterprint']) says(win, type);
	assert.deepEqual([said, liftMoving()], [[false, true, true, true, true], false]);
	assert.equal(made('liftMoving', { lift: { current: null } })(), false);
});

test('shown() is true for a dialog that is open and for one that a print has out of its modal state, whose `open` is false, and for no other', () => {
	const { win, box, lift } = dialogOpen();
	const shown = (over = lift) => made('shown', { dialog: { current: box }, lift: { current: over } })();
	assert.deepEqual([box.open, shown()], [true, true]);
	assert.equal(shown(null), true, 'open, with no lift over it yet');
	says(win, 'beforeprint');
	assert.deepEqual([box.open, shown()], [false, true], 'while the browser prints');
	says(win, 'afterprint');
	assert.deepEqual([box.open, shown()], [true, true]);
	box.close();
	assert.deepEqual([shown(), shown(null)], [false, false], 'closed');
	assert.equal(made('shown', { dialog: { current: null }, lift: { current: null } })(), false, 'none is drawn');
});

test('boxDown() lets the lift go before it closes the dialog', () => {
	const done = [];
	const dialog = { current: { open: true, close: () => done.push('closed') } };
	const lift = { current: { release: () => done.push('let go') } };
	made('boxDown', { dialog, lift })();
	assert.deepEqual([done, lift.current], [['let go', 'closed'], null]);
});

test('boxDown() takes the dialog off the screen from either state, modal or out of it for a print, and nothing brings it back', () => {
	for (const [state, down] of [['modal', ['close()']], ['popover', ['hidePopover()', 'popover off']]]) {
		const { win, box, calls, stands, lift } = dialogOpen();
		if (state === 'popover') says(win, 'beforeprint');
		assert.equal(stands(), state);
		calls.length = 0;
		const refs = { dialog: { current: box }, lift: { current: lift } };
		// (twice: close() comes to it, and the end of the opening effect after that)
		for (let time = 0; time < 2; time += 1) made('boxDown', refs)();
		everything(win);
		assert.deepEqual([calls, stands(), made('shown', refs)()], [down, 'closed', false], state);
	}
});

test('every way out of the step takes the dialog down with boxDown(), once the page is given back: close(), and the end of the opening effect', () => {
	const opening = stepPart(OPENING_EFFECT);
	for (const part of [stepPart('\n\tfunction close() {'), opening.slice(placeOf('return () => {', opening))]) {
		assert.ok(placeOf('leave();', part) < placeOf('boxDown();', part));
	}
	assert.equal((CODE.match(/\bdialog\.current\.close\(\)/g) || []).length, 1, 'nothing else in the step closes it');
});

test('the browser\'s close event closes the step only where the dialog is not on screen: the one that a move sends closes nothing', () => {
	assert.match(stepPart('\n\t\t<dialog', '\n\t\t\t<div'), /\bonClose=\{\(\) => \{\s*if \(!shown\(\)\) close\(\);\s*\}\}/);
});

test('what the step sees to after it has drawn itself is done during a print too: it asks shown(), and nothing but shown() and boxDown() goes by the dialog\'s `open`', () => {
	assert.match(stepPart('\n\tuseLayoutEffect(() => {\n\t\tconst box = dialog.current;'), /if \(!view \|\| !box \|\| !shown\(\)\) return;/);
	assert.deepEqual(CODE.match(/\b(?:box|dialog\.current|currentTarget)\.open\b/g), ['box.open', 'dialog.current.open']);
});

// ---------------------------------------------------------------- the look of it, as far as the stylesheet says it

/**
 * What the HTML standard's stylesheet gives a dialog, a modal one and a popover, each its own way (a margin of its own, an
 * edge, room inside, a size by what is in it, a ground): no edge and no limit, or as large as the window. `color`: any.
 */
const NONE = /^(?:0(?:px)?|none|transparent)$/;
const WHOLE_WINDOW = /^100(?:%|d?vw|d?vh)$/;
const OWN = Object.freeze({
	position: /^fixed$/, inset: NONE, margin: NONE, padding: NONE, border: NONE, background: NONE,
	width: WHOLE_WINDOW, height: WHOLE_WINDOW, 'max-width': NONE, 'max-height': NONE, overflow: /^hidden$/, color: /^(?!not given$)/,
});

/** A declaration that gives the dialog a place, an edge, room or a size, whichever part of it. */
const OF_ITS_BOX = /^(?:position|inset|top|right|bottom|left|margin|padding|border|background|(?:min-|max-)?(?:width|height)|overflow)\b/;

/** A selector of the step's stylesheet for the dialog itself, in one of its looks or in all of them. */
const isDialog = (selector) => /^:global\(\.pe-studio(?![\w-])[^\s)]*\)(?:::backdrop)?$/.test(selector);

test('what a browser gives a modal dialog of its own, and a popover otherwise, the step\'s stylesheet sets for itself: the dialog is as large as the window and has no edge, whichever way it is shown', () => {
	// (left to the browser, any one of them has the dialog jump as a print begins and again as it ends)
	const sheet = blocksOf(plain(readFileSync(new URL('../Studio/styles.module.css', import.meta.url), 'utf8')));
	const ruleOf = (selector) => {
		const found = sheet.filter(({ head, above }) => head === selector && above.length === 0);
		assert.equal(found.length, 1, `one rule for ${selector}`);
		return found[0];
	};
	const dialog = ruleOf(':global(.pe-studio)');
	for (const [property, wanted] of Object.entries(OWN)) assert.match(given(dialog, property) ?? 'not given', wanted, property);
	const shade = ruleOf(':global(.pe-studio)::backdrop');
	assert.match(given(shade, 'background') ?? 'not given', NONE, 'nor a shade behind it');
	// (in every look of it: its other rules, for the dark and for paper, leave its box alone)
	const others = sheet.filter((block) => block !== dialog && block !== shade && selectorsOf(block.head).some(isDialog));
	assert.ok(others.length > 0);
	assert.deepEqual(others.flatMap(({ head, own }) => own.filter((one) => OF_ITS_BOX.test(one)).map((one) => `${head} { ${one} }`)), []);
});
