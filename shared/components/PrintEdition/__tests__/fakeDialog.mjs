/**
 * fakeDialog.mjs: a page with the options step's dialog on it, not opened yet, for the tests that move that dialog
 * (studioLift.test.mjs) and for the ones that run the whole step over it (studioStep.test.mjs). No test itself. The page
 * and its elements are the engine's fake ones (lib/print/__tests__/fakeDom.mjs), which lay nothing out; the dialog keeps a
 * browser's rules for being shown (the HTML standard's; the first three by test in Chrome):
 *   - while it is modal it is not shown as a popover, nor as a modal dialog while it is a popover: asked for that it
 *     throws, as a popover's methods do without the attribute; and taking the attribute off takes the popover down;
 *   - each time it is shown, either way, the focus goes to a stop in it that asks for that by `autofocus`, else to its
 *     first stop, `first`;
 *   - closed when it was modal, it gives the focus back to what had it before it opened, where that is something outside
 *     it; taken down as a popover, it leaves the focus where it is;
 *   - an element of it that is taken off the page while it has the focus leaves the focus on nothing (the body).
 *
 * HOW TO CHANGE IT
 *   Something else that a browser does with such a dialog goes in here, as the browser does it, with what it refuses. A
 *   control that the step looks for in its dialog goes into the list of its elements, with the class the step gives it.
 */

import { fakeWindow, h } from '../../../lib/print/__tests__/fakeDom.mjs';

/**
 * The page: { win, doc, icon, box, heading, first, print, calls, hearing, stands }. `calls` is what was done to the
 * dialog, call by call; `hearing` who listens to it; `stands()` how it is shown now: 'modal', 'plain' (open, and not
 * modal), 'popover' or 'closed'.
 *   popovers   false: a browser that has none
 *   refuses    a browser that has them, and will not show this dialog as one
 */
export function fakeDialog({ popovers = true, refuses = false } = {}) {
	const win = fakeWindow();
	const doc = win.document;
	// (no layout here: everything that is on the page shows)
	win.getComputedStyle = () => ({ visibility: 'visible' });
	const icon = h(doc, 'button', { id: 'icon' });
	const heading = h(doc, 'h2', { id: 'heading', tabindex: '-1' }, 'Print');
	const first = h(doc, 'button', { id: 'first' }, 'First');
	const print = h(doc, 'button', { id: 'print', class: 'pe-s-print' }, 'Print');
	const box = h(doc, 'dialog', {}, heading, first, print);
	doc.body.appendChild(icon);
	doc.body.appendChild(box);
	const calls = [];
	const hearing = [];
	/** How the dialog is shown (null: not at all), and what had the focus before it opened. */
	let way = null;
	let before = null;
	/** The focus goes to an element. The dialog's listeners hear of it where that is one of its own, or itself. */
	const goesTo = (element) => {
		doc.activeElement = element;
		if (box.contains(element)) for (const hear of [...hearing]) hear({ type: 'focusin', target: element });
	};
	// (a dialog takes the focus itself, by a press on empty room of it or by script: Chrome, by test)
	for (const element of [icon, heading, first, print, box]) {
		element.tabIndex = element === heading || element === box ? -1 : 0;
		element.getClientRects = () => [{}];
		element.focus = () => goesTo(element);
		element.blur = () => {
			if (doc.activeElement === element) doc.activeElement = doc.body;
		};
	}
	/** What a browser refuses throws. */
	const must = (holds) => {
		if (!holds) throw new Error('InvalidStateError');
	};
	/** What the browser itself focuses as it shows the dialog. */
	const takesFocus = () => {
		const asked = box.querySelector('[autofocus]');
		if (asked) goesTo(asked);
		else first.focus();
	};
	const opens = (as) => {
		must(way === null);
		before = doc.activeElement;
		way = as;
		takesFocus();
	};
	const { matches, setAttribute, removeAttribute } = box;
	Object.defineProperty(box, 'open', { get: () => way === 'modal' || way === 'plain' });
	Object.assign(box, {
		// (its listeners hear of the focus alone: nothing else is listened for here)
		addEventListener: (type, hear) => hearing.push(hear),
		removeEventListener(type, hear) {
			if (hearing.includes(hear)) hearing.splice(hearing.indexOf(hear), 1);
		},
		append(...elements) {
			for (const element of elements) box.appendChild(element);
		},
		matches(selector) {
			if (selector === ':modal') return way === 'modal';
			if (selector === ':popover-open' && popovers) return way === 'popover';
			return matches.call(box, selector);
		},
		setAttribute(name, value) {
			if (name === 'popover') calls.push(`popover="${value}"`);
			setAttribute.call(box, name, value);
		},
		removeAttribute(name) {
			if (name === 'popover') {
				calls.push('popover off');
				if (way === 'popover') way = null;
			}
			removeAttribute.call(box, name);
		},
		show: () => opens('plain'),
		showModal() {
			calls.push('showModal()');
			opens('modal');
		},
		close() {
			calls.push('close()');
			if (!box.open) return;
			way = null;
			if (before !== doc.body && !box.contains(before)) before.focus();
		},
	});
	if (popovers) {
		box.showPopover = () => {
			calls.push('showPopover()');
			must(box.hasAttribute('popover') && !box.open && !refuses);
			way = 'popover';
			takesFocus();
		};
		box.hidePopover = () => {
			calls.push('hidePopover()');
			must(box.hasAttribute('popover'));
			if (way === 'popover') way = null;
		};
	}
	// (an element that a script makes from now on takes its style as a text, which the engine's fake only gives)
	const { createElement } = doc;
	doc.createElement = (tag) => {
		const element = createElement.call(doc, tag);
		const { remove } = element;
		// (the property stands for the attribute, as in a browser)
		Object.defineProperty(element, 'autofocus', { get: () => element.hasAttribute('autofocus'), set: (on) => (on ? element.setAttribute('autofocus', '') : element.removeAttribute('autofocus')) });
		Object.defineProperty(element.style, 'cssText', { get: () => element.getAttribute('style') || '', set: (text) => element.setAttribute('style', text) });
		element.remove = () => {
			if (doc.activeElement === element) doc.activeElement = doc.body;
			remove.call(element);
		};
		return element;
	};
	return { win, doc, icon, box, heading, first, print, calls, hearing, stands: () => way || 'closed' };
}
