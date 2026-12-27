/**
 * ledger.js: the only way the print engine changes the page. Every change is made through one
 * of the calls below, which remembers how to take it back; leaving the edition undoes them all,
 * newest first, so the page is given back to the letter: an attribute that was absent is absent
 * again, a style attribute the engine created is gone, a class attribute reads as it did.
 * No module of the engine calls setAttribute, style.x =, appendChild, remove or the like on the
 * page itself. __tests__/ledger.test.mjs drives it with a small fake tree.
 *
 * THE CALLS
 *   attr(el, name, value)         sets an attribute; null removes it
 *   style(el, prop, value, prio)  sets one inline property; null removes it
 *   cls(el, add, remove)          adds and removes class names (arrays)
 *   prop(obj, key, value)         sets a property: details.open, scrollTop, an image's loading
 *   text(node, value)             sets the text of a text node
 *   insert(node, parent, before)  puts a new node into the page (marked as the engine's own)
 *   remove(node)                  takes a node out; it goes back in its place
 *   move(node, parent, before)    moves a node; it goes back where it was
 *   undo(fn)                      records the undo of a change made some other way
 *   mark() / rollback(mark)       undoes back to a point (a failed piece, a settle round)
 *   restore()                     undoes everything; never throws; says what it could not undo
 *   logbook(on) / since(mark)     while on, every change is also noted in a form that can be made again;
 *                                 since(mark) gives the notes of the changes made since a mark that still stand
 *                                 (null when one of them cannot be made again), and redo(notes) makes them
 *                                 again, in this ledger or in a later stay's (THE LOGBOOK below)
 *   shape                         a number that grows with every change that can alter which element is
 *                                 where, or whose it is: a node put in, taken out or moved, an id, a class
 *                                 attribute or the engine's own mark set or removed, a change registered with
 *                                 undo(), anything undone. A style, a property or another attribute leaves it.
 *                                 (page.js keeps the names of elements while it stands.)
 *
 * TO THE LETTER
 *   Taking an inline property or a class off again leaves the attribute's text in the browser's
 *   own spelling ('color:red' comes back as 'color: red;', and a class attribute that did not
 *   exist comes back empty). So style() and cls() also remember the attribute's text and put
 *   it back when what it says is the same again. If something else changed that element in
 *   the meantime, its change is kept and the text is left alone.
 *   One thing no undo can give back: the place of an attribute among the others. An attribute
 *   that is taken off and put back (attr with null, or a property that removes one, such as
 *   details.open = false) returns as the last attribute of its element: the same page, but
 *   not the same markup text. A piece that can set another value instead of removing should.
 *
 * THE LOGBOOK
 *   The settle is the costly part of a count, and asked again for the same page it writes the same
 *   changes. So it can ask for a logbook of what it writes (logbook(true)), keep the notes (since(mark)),
 *   and another time make the changes again from them (redo(notes)) instead of finding them out
 *   (measure/settle.js says when, and how it checks the result). A note names the nodes it changed. A
 *   node of the page is the same node in a later stay. A node the edition made is made anew by every
 *   stay, so a note on one also says where it stands: the way down to it from the nearest element
 *   outside everything the edition made, taken when the change was made (the page is in the same state
 *   at the same step when the notes are made again in their order). A node the noted changes put
 *   in themselves is put in again as the node it is.
 *   A change registered with undo(), and a property set on something that is no node, cannot be made
 *   again: since() answers null for a stretch that holds one.
 *
 * HOW TO CHANGE IT
 *   A new kind of change is a new method that makes the change and calls record() with its
 *   undo and its note; give it a test. Keep each undo independent of the others: they run in reverse order
 *   and one that fails must not stop the rest.
 */

import { messageOf } from './log.js';
import { MADE } from './page.js';

/** The attributes that say whose an element is or where a name starts: setting one changes the page's shape. */
const SHAPING = new Set(['id', 'class', MADE]);

/** The same, set as properties. */
const SHAPING_PROPERTIES = new Set(['id', 'className']);

/**
 * An attribute's text put back exactly: absent when it was absent. The attribute is read first,
 * and that read matters: a browser writes a style attribute out only when it is asked for, and
 * removing one it has not written out yet removes nothing, so style="" would turn up later.
 */
function putBackAttribute(element, name, text) {
	const now = element.getAttribute(name);
	if (now === text) return;
	if (text === null) element.removeAttribute(name);
	else element.setAttribute(name, text);
}

/** The declarations of an inline style as a sorted list, so two orders of the same set compare equal. */
function declarations(cssText) {
	return cssText.split(';').map((part) => part.trim()).filter(Boolean).sort().join(';');
}

/** A list of declarations() without the declaration of one property. */
function withoutProperty(list, property) {
	return list.split(';').filter((one) => !one.startsWith(`${property}:`)).join(';');
}

/** Sets one inline property, or removes it (`value` null). */
function setStyle(element, { property, value, priority }) {
	if (value === null) element.style.removeProperty(property);
	else element.style.setProperty(property, value, priority);
}

/** The class names of an element, sorted. */
function classNames(element) {
	return Array.from(element.classList).sort().join(' ');
}

/** True for an element or a text node. */
function isNode(thing) {
	return Boolean(thing) && (thing.nodeType === 1 || thing.nodeType === 3);
}

/** True when a node is, or stands inside, something the edition made. */
function inMade(node) {
	const element = node.nodeType === 1 ? node : node.parentNode;
	return Boolean(element && element.nodeType === 1 && typeof element.closest === 'function' && element.closest(`[${MADE}]`));
}

/**
 * A node as a logbook's note names it: the node, and for one inside what the edition made the way down to
 * it ({ from, path, name }: from the nearest element outside everything made, by its place among each
 * parent's nodes), so that a later stay finds the node it made in the same place.
 */
function refOf(node) {
	if (!isNode(node) || !node.parentNode || !inMade(node)) return { node, at: null };
	const path = [];
	let here = node;
	while (here.parentNode && here.parentNode.nodeType === 1) {
		const parent = here.parentNode;
		path.push(Array.prototype.indexOf.call(parent.childNodes, here));
		here = parent;
		if (!inMade(here)) return { node, at: { from: here, path: path.reverse(), name: node.nodeName } };
	}
	return { node, at: null };
}

/** The node a note names, in the page as it is now; null when it cannot be found. */
function nodeOf(ref) {
	if (!ref || !ref.node) return null;
	if (ref.node.isConnected) return ref.node;
	if (!ref.at || !ref.at.from.isConnected) return null;
	let here = ref.at.from;
	for (const index of ref.at.path) {
		here = here.childNodes[index];
		if (!here) return null;
	}
	return here.nodeName === ref.at.name ? here : null;
}

/** A ledger for one stay in the edition. */
export function createLedger() {
	/** What was done, oldest first: { what, undo }. */
	const entries = [];

	/** For each entry, its note while the logbook is on (see THE LOGBOOK): undefined while it is off, null for a change that cannot be made again. */
	const notes = [];
	let noting = false;

	/** Who is told right before the page changes through this ledger (watch() below). */
	const watchers = new Set();

	/** Grows with every change that can alter the page's shape (the header says which). */
	let shape = 0;

	/**
	 * Tells every watcher: the page is about to change, and which nodes (`nodes`: the nodes about to be
	 * changed, put in, taken out or moved, and for one put in or moved the node it goes before; null where
	 * the ledger cannot say, as for a change registered with undo()). A watcher that throws has failed at
	 * its own work: the change it was told of is made all the same, and a roll-back still never throws.
	 */
	function tell(nodes = null) {
		for (const watcher of Array.from(watchers)) {
			try {
				watcher(nodes);
			} catch {
				// the watcher's own failure (it says so itself: measure/settle.js)
			}
		}
	}

	/**
	 * Remembers one change and how to take it back; `note` makes the logbook's note of it (not asked while
	 * the logbook is off); `nodes` are the nodes it changed, for the watchers when it is taken back.
	 */
	function record(what, undo, note, nodes = null) {
		entries.push({ what, undo, nodes });
		notes.push(noting ? (note ? note() : null) : undefined);
	}

	/**
	 * The inline styles this ledger changed and has not given back, by element: the style attribute's text
	 * before the first change, and the changes that stand, oldest first (style() and its undo).
	 */
	const styled = new WeakMap();

	/** Undoes the newest entries until `length` are left: { undone, failed: [{ what, message }] }. */
	function unwind(length) {
		const failed = [];
		let undone = 0;
		if (entries.length > length) {
			// (the watchers hear which nodes go back, where every entry knows its own; one list, filled in
			// place: joined entry by entry it was copied whole each time, 1.6 s for 40 000 changes)
			let nodes = [];
			for (let at = length; at < entries.length; at += 1) {
				const own = entries[at].nodes;
				if (!own) {
					nodes = null;
					break;
				}
				for (const node of own) nodes.push(node);
			}
			tell(nodes);
			shape += 1;
		}
		while (entries.length > length) {
			const entry = entries.pop();
			notes.pop();
			try {
				entry.undo();
				undone += 1;
			} catch (error) {
				failed.push({ what: entry.what, message: messageOf(error) });
			}
		}
		return { undone, failed };
	}

	return {
		/** How many changes are recorded. */
		get size() {
			return entries.length;
		},

		/** See the header: it stands still while no change could have altered which element is where. */
		get shape() {
			return shape;
		},

		attr(element, name, value) {
			const read = () => (element.hasAttribute(name) ? element.getAttribute(name) : null);
			const next = value === null || value === undefined ? null : String(value);
			if (read() === next) return;
			tell([element]);
			// (Read again: a watcher's work may have held this very attribute, as a layout that ends puts
			// the page's own value back. What is put back later is what the page held.)
			const had = read();
			if (had === next) return;
			if (SHAPING.has(name)) shape += 1;
			if (next === null) element.removeAttribute(name);
			else element.setAttribute(name, next);
			record(`attr ${name}`, () => putBackAttribute(element, name, had), () => ({ op: 'attr', el: refOf(element), name, value: next }), [element]);
		},

		style(element, property, value, priority) {
			tell([element]);
			const text = element.getAttribute('style');
			const before = declarations(element.style.cssText);
			const had = element.style.getPropertyValue(property);
			const hadPriority = element.style.getPropertyPriority(property);
			let own = styled.get(element);
			if (!own) {
				own = { text, ops: [] };
				styled.set(element, own);
			}
			const op = { property, value: value === null || value === undefined ? null : String(value), priority: priority || '' };
			setStyle(element, op);
			own.ops.push(op);
			const set = element.style.getPropertyValue(property);
			const setPriority = element.style.getPropertyPriority(property);
			// (A property that read as not set may still have been given by the text: one side of a shorthand
			// that holds a var(), or a shorthand over the one side that was written. Setting it then changes
			// the other declarations too, and taking it away again gives back less than was there. `after`
			// is the style as this change leaves it, kept for that case only.)
			const now = had === '' && text ? declarations(element.style.cssText) : null;
			const after = now !== null && withoutProperty(now, property) !== before ? now : null;
			record(`style ${property}`, () => {
				const at = own.ops.lastIndexOf(op);
				if (at >= 0) own.ops.splice(at, 1);
				if (!own.ops.length) styled.delete(element);
				if (after !== null && declarations(element.style.cssText) === after) {
					// (nothing has touched the style since: the text of before this ledger's first change, and
					// the changes that stood before this one made again, are the style as it was)
					putBackAttribute(element, 'style', own.text);
					for (const earlier of own.ops) setStyle(element, earlier);
					return;
				}
				// (a value someone else gave the property since is theirs: it stays)
				if (element.style.getPropertyValue(property) !== set || element.style.getPropertyPriority(property) !== setPriority) return;
				if (had === '') element.style.removeProperty(property);
				else element.style.setProperty(property, had, hadPriority);
				if (declarations(element.style.cssText) === before) putBackAttribute(element, 'style', text);
			}, () => ({ op: 'style', el: refOf(element), property, value: value === undefined ? null : value, priority: priority || '' }), [element]);
		},

		cls(element, add = [], remove = []) {
			const added = add.filter((name) => !element.classList.contains(name));
			const removed = remove.filter((name) => element.classList.contains(name));
			if (added.length === 0 && removed.length === 0) return;
			tell([element]);
			// (Worked out again, as attr() reads again: a watcher's work may have held one of these very names.)
			added.splice(0, added.length, ...add.filter((name) => !element.classList.contains(name)));
			removed.splice(0, removed.length, ...remove.filter((name) => element.classList.contains(name)));
			if (added.length === 0 && removed.length === 0) return;
			shape += 1;
			const text = element.getAttribute('class');
			const before = classNames(element);
			element.classList.add(...added);
			element.classList.remove(...removed);
			record('class', () => {
				element.classList.remove(...added);
				element.classList.add(...removed);
				if (classNames(element) === before) putBackAttribute(element, 'class', text);
			}, () => ({ op: 'cls', el: refOf(element), add: added, remove: removed }), [element]);
		},

		prop(object, key, value) {
			if (object[key] === value) return;
			const nodes = isNode(object) ? [object] : null;
			tell(nodes);
			// (Read again, as in attr(): what is put back later is what the page held once the watchers were done.)
			const had = object[key];
			if (had === value) return;
			if (SHAPING_PROPERTIES.has(key)) shape += 1;
			// (A property that writes an attribute, such as an id or a class name, writes an empty one when it is
			// set back to '': the attributes the element has now are remembered, and one that was not among
			// them and stands empty after the undo goes again.)
			const names = object.nodeType === 1 && typeof object.getAttributeNames === 'function' ? object.getAttributeNames() : null;
			object[key] = value;
			record(`prop ${String(key)}`, () => {
				object[key] = had;
				if (!names) return;
				for (const name of object.getAttributeNames()) if (!names.includes(name) && object.getAttribute(name) === '') object.removeAttribute(name);
			}, () => (isNode(object) ? { op: 'prop', el: refOf(object), key, value } : null), nodes);
		},

		text(node, value) {
			if (node.nodeValue === null) throw new TypeError('ledger.text takes a text node');
			const next = String(value);
			if (node.nodeValue === next) return;
			tell([node]);
			// (Read again, as in attr(): what is put back later is what the page held once the watchers were done.)
			const had = node.nodeValue;
			if (had === next) return;
			// (the note is taken first: the node's place does not change, but it is read while the page stands as it was)
			const where = noting ? refOf(node) : null;
			node.nodeValue = next;
			record('text', () => {
				node.nodeValue = had;
			}, () => ({ op: 'text', el: where, value: next }), [node]);
		},

		insert(node, parent, before = null) {
			if (node.nodeType !== 1 && node.nodeType !== 3) throw new TypeError('ledger.insert takes one element or text node');
			const nodes = before ? [node, before] : [node];
			tell(nodes);
			shape += 1;
			if (node.nodeType === 1 && !node.hasAttribute(MADE)) node.setAttribute(MADE, '');
			// (where it goes is noted as the page stands before it is in)
			const where = noting ? { parent: refOf(parent), before: before ? refOf(before) : null } : null;
			parent.insertBefore(node, before);
			record('insert', () => {
				if (node.parentNode) node.parentNode.removeChild(node);
			}, () => ({ op: 'insert', node, ...where }), nodes);
			return node;
		},

		remove(node) {
			const parent = node.parentNode;
			if (!parent) return;
			const beside = node.nextSibling;
			const nodes = beside ? [node, beside] : [node];
			tell(nodes);
			// (read again: what stood after it may have been a watcher's own, gone with its work)
			if (node.parentNode !== parent) return;
			const next = node.nextSibling;
			shape += 1;
			const where = noting ? refOf(node) : null;
			parent.removeChild(node);
			record('remove', () => {
				parent.insertBefore(node, next && next.parentNode === parent ? next : null);
			}, () => ({ op: 'remove', el: where }), nodes);
		},

		move(node, parent, before = null) {
			const nodes = [node, before, node.nextSibling].filter(Boolean);
			tell(nodes);
			// (read once the watchers are done: what stood after it may have been a watcher's own, gone with its work)
			const from = node.parentNode;
			const next = node.nextSibling;
			shape += 1;
			const where = noting ? { el: refOf(node), parent: refOf(parent), before: before ? refOf(before) : null } : null;
			parent.insertBefore(node, before);
			record('move', () => {
				if (from) from.insertBefore(node, next && next.parentNode === from ? next : null);
				else if (node.parentNode) node.parentNode.removeChild(node);
			}, () => ({ op: 'move', ...where }), nodes);
		},

		undo(fn) {
			tell();
			shape += 1;
			record('undo', fn);
		},

		/**
		 * `fn(nodes)` is called right before every change of the page made through this ledger, a roll-back
		 * included, with the nodes about to change (tell() says which; null where the ledger cannot say).
		 * Returns the way to stop. The settle keeps one layout for several measures and must take it away
		 * before the page changes under it (measure/settle.js).
		 *   attr, cls, prop, text and remove tell only when they change something (a call that finds the
		 *   page as it wants it tells nobody); style, insert and move tell every time.
		 *   undo(fn) registers a change its maker made before the ledger heard of it: the watch is told
		 *   then, after the fact, so nothing that runs inside a settle may change the page that way.
		 *   A watcher that throws stops nothing: the change is made, and the other watchers are told.
		 */
		watch(fn) {
			watchers.add(fn);
			return () => {
				watchers.delete(fn);
			};
		},

		/** A point to roll back to. */
		mark() {
			return entries.length;
		},

		/** Turns the logbook on or off (see THE LOGBOOK): while on, every change is noted so that it can be made again. */
		logbook(on) {
			noting = Boolean(on);
		},

		/** The notes of the changes made since a mark, oldest first; null when one of them was made with the logbook off or cannot be made again. */
		since(mark) {
			const from = Number.isInteger(mark) ? Math.min(entries.length, Math.max(0, mark)) : 0;
			const found = notes.slice(from);
			return found.every(Boolean) ? found : null;
		},

		/** What the first change since a mark that has no note was (an entry's `what`), or null: why since() answered null. */
		unnoted(mark) {
			const from = Number.isInteger(mark) ? Math.min(entries.length, Math.max(0, mark)) : 0;
			for (let at = from; at < entries.length; at += 1) if (!notes[at]) return entries[at].what;
			return null;
		},

		/**
		 * Makes the changes of `found` (since()'s answer, from this ledger or an earlier stay's) again, in their
		 * order, through this ledger: true when every one was made. False at the first note whose node is not
		 * found where the note says: the changes made so far stand, and the caller rolls back to its mark.
		 */
		redo(found) {
			// (Asked with no watcher's work in the page, as the notes were taken: a layout that stands and keeps
			// rows of its own in a list would shift the places the notes name. Both callers have taken the
			// layout away: measure/settle.js > settleAgain, measure/lastsheet.js.)
			try {
				return this.redoAll(found);
			} catch {
				// (a note whose places no longer fit together: the node it goes before stands elsewhere now)
				return false;
			}
		},

		/** redo()'s work: true, false at the first note whose node is not found; may throw where a place no longer fits. */
		redoAll(found) {
			for (const note of found) {
				if (note.op === 'insert') {
					const parent = nodeOf(note.parent);
					const before = note.before ? nodeOf(note.before) : null;
					if (!parent || (note.before && !before) || note.node.parentNode) return false;
					this.insert(note.node, parent, before);
					continue;
				}
				const el = nodeOf(note.el);
				if (!el) return false;
				if (note.op === 'attr') this.attr(el, note.name, note.value);
				else if (note.op === 'style') this.style(el, note.property, note.value, note.priority);
				else if (note.op === 'cls') this.cls(el, note.add, note.remove);
				else if (note.op === 'prop') this.prop(el, note.key, note.value);
				else if (note.op === 'text') this.text(el, note.value);
				else if (note.op === 'remove') this.remove(el);
				else if (note.op === 'move') {
					const parent = nodeOf(note.parent);
					const before = note.before ? nodeOf(note.before) : null;
					if (!parent || (note.before && !before)) return false;
					this.move(el, parent, before);
				} else return false;
			}
			return true;
		},

		/** Undoes everything done since a mark: { undone, failed }. Never throws. */
		rollback(mark) {
			const length = Number.isInteger(mark) ? Math.min(entries.length, Math.max(0, mark)) : entries.length;
			return unwind(length);
		},

		/** Undoes everything, newest first: { undone, failed }. Never throws. */
		restore() {
			return unwind(0);
		},
	};
}
