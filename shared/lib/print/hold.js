/**
 * hold.js: holds back the page's own window-size listeners while the browser prints. To print, Chrome
 * lays the page out again at the sheet's width after it has counted the sheets. A component that listens
 * to a width query (MUI's useMediaQuery, a responsive hook) then draws itself for that narrow "window",
 * and the printed layout is no longer the counted one: the text that grew falls off the last sheet. From
 * the browser's beforeprint until the frames after its afterprint, a change event of a query about the
 * window's size (width, height, aspect ratio, orientation) does not reach the page's listeners; a query
 * that names print is never held. When the print is over, each listener that had an event held gets one
 * fresh event, when the query's answer is no longer the one that listener last saw.
 *
 * WHO CALLS IT  The print plugin's client module shared/plugins/print/holdClient.js, when the page's main
 * bundle runs, before React draws anything: every listener a component adds goes through the hold. The
 * plugin's option holdWidthListeners (default true) leaves that module out. Nothing of the engine imports
 * this file, so it is not part of the engine's chunk.
 *
 * WHAT STAYS AS IT WAS  A listener is still the browser's: removeEventListener and removeListener remove
 * it, a function added twice is one listener, `once` and `signal` keep their meaning (a held event does
 * not use up a once listener), an object's handleEvent is called, and order and errors are the browser's
 * own dispatch. Only the browser's own print events (isTrusted) start and end the hold: forms/editor.js
 * makes a beforeprint and an afterprint for the code editors, which are no print. Not held: a handler set
 * with onchange, and a listener added before this file ran (as the fresh event is the browser's own
 * dispatch on the list, such a listener hears it too).
 *
 * HOW TO CHANGE IT  Which queries are held: SIZE_QUERY and PRINT_QUERY. How long after afterprint the
 * hold lasts: RELEASE_FRAMES and RELEASE_LIMIT_MS (Chrome sends the change back to the screen's answer in
 * a frame after afterprint, which must still be held). Tests: __tests__/hold.test.mjs, with a fake window.
 */

/** A query about the window's size, which a sheet of paper changes. */
export const SIZE_QUERY = /width|height|aspect-ratio|orientation/i;

/** A query that names print is the page's own business while it prints: never held. */
export const PRINT_QUERY = /print/i;

/** The hold ends this many frames after the browser's afterprint... */
const RELEASE_FRAMES = 2;

/** ...or this long after it, when no frame comes (a tab in the background draws none). */
const RELEASE_LIMIT_MS = 1000;

/** Marks a MediaQueryList prototype that already holds: a second run of the client module leaves it. */
const HELD = Symbol.for('print-edition.hold');

/** Whether a change of this query is held while the browser prints. */
export function isHeldQuery(media) {
	return SIZE_QUERY.test(media) && !PRINT_QUERY.test(media);
}

/** The capture flag of addEventListener's third argument, as the browser reads it. */
const captureOf = (options) => (typeof options === 'boolean' ? options : Boolean(options && options.capture));

/** A listener the browser takes: a function or an object (whose handleEvent it calls). */
const isListener = (listener) => typeof listener === 'function' || (typeof listener === 'object' && listener !== null);

/**
 * Installs the hold on `win`'s MediaQueryList. Returns true, or false where there is nothing to hold (no
 * MediaQueryList or MediaQueryListEvent: the server, an old browser) or the hold is already there.
 */
export function holdWidthListeners(win) {
	const List = win && win.MediaQueryList;
	const proto = List && List.prototype;
	if (!proto || typeof proto.addEventListener !== 'function' || !win.MediaQueryListEvent || proto[HELD]) return false;
	const native = { add: proto.addEventListener, remove: proto.removeEventListener, dispatch: proto.dispatchEvent };
	/** Per list: its held-kind listeners as the page added them, listener -> [without capture, with capture]. */
	const lists = new WeakMap();
	/** Listener records that had an event held -> the answer the listener last saw. */
	const held = new Map();
	let holding = false;
	/** Bumped by every start and end of a hold, so a release scheduled before it does nothing. */
	let round = 0;
	/** While a fresh event is dispatched: the records it is for. */
	let fresh = null;

	const find = (mql, listener, capture) => {
		const pair = lists.has(mql) && lists.get(mql).get(listener);
		return pair ? pair[capture ? 1 : 0] : undefined;
	};

	function drop(record) {
		const byListener = lists.get(record.mql);
		const pair = byListener.get(record.listener);
		pair[record.capture ? 1 : 0] = undefined;
		if (!pair[0] && !pair[1]) byListener.delete(record.listener);
		held.delete(record);
		if (record.signal) record.signal.removeEventListener('abort', record.abort);
		native.remove.call(record.mql, 'change', record.run, { capture: record.capture });
	}

	function call(record, event) {
		if (record.once) drop(record);
		const { listener } = record;
		if (typeof listener === 'function') return listener.call(record.mql, event);
		return listener.handleEvent(event);
	}

	function add(mql, listener, options) {
		const capture = captureOf(options);
		const given = typeof options === 'object' && options !== null ? options : {};
		if (find(mql, listener, capture) || (given.signal && given.signal.aborted)) return;
		const record = { mql, listener, capture, once: Boolean(given.once), signal: given.signal };
		record.run = (event) => {
			if (fresh) {
				if (fresh.has(record)) call(record, event);
			} else if (holding) {
				if (!held.has(record)) held.set(record, !event.matches);
			} else {
				call(record, event);
			}
		};
		if (!lists.has(mql)) lists.set(mql, new Map());
		const byListener = lists.get(mql);
		if (!byListener.has(listener)) byListener.set(listener, [undefined, undefined]);
		byListener.get(listener)[capture ? 1 : 0] = record;
		if (record.signal) {
			record.abort = () => drop(record);
			record.signal.addEventListener('abort', record.abort, { once: true });
		}
		native.add.call(mql, 'change', record.run, { capture });
	}

	function release(mine) {
		if (mine !== round || !holding) return;
		round += 1;
		holding = false;
		const now = new Map();
		const due = new Map();
		for (const [record, saw] of held) {
			if (!now.has(record.mql)) now.set(record.mql, record.mql.matches);
			if (now.get(record.mql) === saw) continue;
			if (!due.has(record.mql)) due.set(record.mql, new Set());
			due.get(record.mql).add(record);
		}
		held.clear();
		for (const [mql, records] of due) {
			fresh = records;
			try {
				native.dispatch.call(mql, new win.MediaQueryListEvent('change', { media: mql.media, matches: now.get(mql) }));
			} finally {
				fresh = null;
			}
		}
	}

	proto.addEventListener = function addEventListener(type, listener, options) {
		if (type !== 'change' || !isListener(listener) || !isHeldQuery(this.media)) return native.add.call(this, type, listener, options);
		return add(this, listener, options);
	};
	proto.removeEventListener = function removeEventListener(type, listener, options) {
		const record = type === 'change' && isListener(listener) ? find(this, listener, captureOf(options)) : undefined;
		if (!record) return native.remove.call(this, type, listener, options);
		return drop(record);
	};
	// The older pair is the same as the newer with type 'change' and no capture, so both meet the same records.
	proto.addListener = function addListener(listener) {
		return proto.addEventListener.call(this, 'change', listener, false);
	};
	proto.removeListener = function removeListener(listener) {
		return proto.removeEventListener.call(this, 'change', listener, false);
	};
	Object.defineProperty(proto, HELD, { value: true });

	win.addEventListener('beforeprint', (event) => {
		if (!event.isTrusted) return;
		round += 1;
		holding = true;
	}, true);
	win.addEventListener('afterprint', (event) => {
		if (!event.isTrusted || !holding) return;
		round += 1;
		const mine = round;
		let frames = RELEASE_FRAMES;
		const frame = () => {
			frames -= 1;
			if (frames > 0) win.requestAnimationFrame(frame);
			else release(mine);
		};
		win.requestAnimationFrame(frame);
		win.setTimeout(() => release(mine), RELEASE_LIMIT_MS);
	}, true);
	return true;
}
