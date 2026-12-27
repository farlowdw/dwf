/**
 * previewField.test.mjs: the number field of the preview (../Studio/Preview.jsx), driven by what a browser sends it: the
 * focus that comes and goes, the reader's typing and the reader's keys.
 *
 * WHAT IS PROVEN
 *   - the reader's own coming to the field selects its number, and the reader's leaving it enters the number typed: the
 *     preview goes to that sheet, once, and the field gives the sheet's number again;
 *   - a blur of the window's own, as the browser's print dialog or another window takes the keyboard, is none of the
 *     reader's: the field is the document's active element still. The number stays as typed and nothing is entered; and
 *     the focus that comes back with the window selects nothing, so that the caret stays. The time after that is the
 *     reader's again;
 *   - nor is the blur and the focus that a move of the options step's dialog makes as a print begins and ends (`moving`);
 *   - and after either of the two the number is still there to be entered.
 *
 * HOW IT IS RUN
 *   The component itself, on the stage of stepStage.mjs, over a pager that says that nine sheets are up. A browser takes
 *   the focus off an element before it sends the element's blur; where the window loses the keyboard it does not (by test
 *   in Chrome). blur() here does the one or the other. That the caret stays where it was needs a browser.
 *
 * HOW TO CHANGE IT
 *   Another reason for the field to lose the focus that is not the reader's: a test as the two of them here, with what the
 *   browser says at that time. Run with `node --test` on this file in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow, h } from '../../../lib/print/__tests__/fakeDom.mjs';

register('../../../__tests__/renderHooks.mjs', import.meta.url);
register('./stepStage.mjs', import.meta.url);

const { elementOf, mount, pagers } = await import('./stepStage.mjs');
const { default: Preview } = await import('../Studio/Preview.jsx');

/** The words, each its key; a sentence with a slot gives what goes into the slot. */
const t = Object.assign((key) => key, { parts: (key, { n }) => [n] });

/**
 * The preview with its nine sheets up, the first one shown, and the reader's hand on its field:
 *   focus(), blur()      the field gets the focus, and loses it to another place of the page
 *   windowBlur()         the window loses the keyboard: the field is the document's active element still
 *   type(text), key(name)     the reader types into the field, and presses a key in it
 *   shows()              the number the field gives now
 *   went                 the sheets the preview was sent to, in order
 *   selected             how often the field's number was selected
 *   moved()              the options step moves its dialog: the field loses the focus and has it back within the move
 * `over` is the test it is for; `told`: false where nobody says that the dialog moves.
 */
function fieldUp(over, { told = true } = {}) {
	const { document: doc } = fakeWindow();
	const input = doc.body.appendChild(h(doc, 'input', {}));
	globalThis.document = doc;
	const it = { selected: 0 };
	input.select = () => {
		it.selected += 1;
	};
	let moving = false;
	pagers.length = 0;
	const props = { edition: Object.freeze({ ctx: null, entered: true, measured: {} }), t, changeKey: 0, onPager() {}, ...(told ? { moving: () => moving } : {}) };
	const step = mount(Preview, props, ({ type }) => (type === 'input' ? input : h(doc, type)));
	over.after(() => {
		step.unmount();
		delete globalThis.document;
	});
	const field = () => elementOf(step.now(), '.pe-preview-field').props;
	const event = (more) => ({ target: input, preventDefault() {}, stopPropagation() {}, ...more });
	return Object.assign(it, {
		went: pagers[0].went,
		focus() {
			doc.activeElement = input;
			field().onFocus(event());
		},
		blur() {
			doc.activeElement = doc.body;
			field().onBlur(event());
		},
		windowBlur: () => field().onBlur(event()),
		type(text) {
			input.value = text;
			field().onChange(event());
		},
		key: (key) => field().onKeyDown(event({ key })),
		shows: () => field().value,
		moved() {
			moving = true;
			it.blur();
			it.focus();
			moving = false;
		},
	});
}

test('the reader comes to the field and its number is selected; the reader types another, leaves, and the preview goes to that sheet', (over) => {
	const field = fieldUp(over);
	assert.equal(field.shows(), '1');
	field.focus();
	assert.equal(field.selected, 1);
	field.type('5');
	assert.deepEqual([field.shows(), field.went], ['5', []], 'typed, and not entered');
	field.blur();
	assert.deepEqual([field.shows(), field.went], ['5', [5]], 'the sheet\'s own number now');
	field.focus();
	field.blur();
	assert.deepEqual([field.selected, field.went], [2, [5]], 'nothing was typed this time: nothing is entered');
});

test('a blur of the window\'s own, the field the document\'s active element still, enters nothing: the number stays as it was typed, and the focus that comes back does not select it', (over) => {
	// (taken for the reader's, a number typed before Ctrl/Cmd+P was gone once the print dialog had closed, by test)
	const field = fieldUp(over);
	field.focus();
	field.type('5');
	field.windowBlur();
	assert.deepEqual([field.shows(), field.went], ['5', []], 'while another window has the keyboard');
	field.focus();
	assert.deepEqual([field.shows(), field.went, field.selected], ['5', [], 1], 'and when it is back');
	field.key('Enter');
	assert.deepEqual(field.went, [5], 'it can be entered still');
	const still = fieldUp(over);
	still.focus();
	still.windowBlur();
	still.focus();
	assert.deepEqual([still.shows(), still.went, still.selected], ['1', [], 1], 'nor is it selected where nothing was typed: the caret stays');
});

test('after such a blur the next one of the reader\'s enters the number, and the reader\'s next coming to the field selects it', (over) => {
	const field = fieldUp(over);
	field.focus();
	field.type('7');
	field.windowBlur();
	field.focus();
	field.blur();
	assert.deepEqual([field.went, field.selected], [[7], 1], 'the reader leaves it');
	field.focus();
	assert.equal(field.selected, 2, 'and comes to it again');
});

test('the blur and the focus that a move of the dialog makes, as a print begins and as it ends, enter nothing and select nothing', (over) => {
	// (the browser takes the focus off the field as the dialog closes, and the move gives it back: ../Studio/dom.js > printLift)
	const field = fieldUp(over);
	field.focus();
	field.type('5');
	for (const time of ['as it begins', 'as it ends']) {
		field.moved();
		assert.deepEqual([field.shows(), field.went, field.selected], ['5', [], 1], time);
	}
	field.blur();
	assert.deepEqual(field.went, [5], 'the reader\'s own leaving it after that does');
});

test('a print from the keyboard whole: the dialog moves, the window loses the keyboard to the print dialog and has it back, the dialog moves again', (over) => {
	const field = fieldUp(over);
	field.focus();
	field.type('5');
	field.moved();
	field.windowBlur();
	field.focus();
	field.moved();
	assert.deepEqual([field.shows(), field.went, field.selected], ['5', [], 1]);
	field.key('Enter');
	assert.deepEqual(field.went, [5]);
});

test('with nobody to say that the dialog moves, every coming and leaving is the reader\'s', (over) => {
	const field = fieldUp(over, { told: false });
	field.focus();
	field.type('3');
	field.blur();
	assert.deepEqual([field.selected, field.went], [1, [3]]);
});
