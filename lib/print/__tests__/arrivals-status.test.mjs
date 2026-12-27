/**
 * arrivals-status.test.mjs: a face that is there for a layout and whose promise has not been heard yet
 * (../faces.js > createArrivals > LOADED, AND NOT YET HEARD).
 *
 * WHAT IS PROVEN
 *   - a held face whose own status reads 'loaded' has come for a note and for an answer, before its promise is
 *     heard, and is counted once when the promise is heard afterwards;
 *   - a note taken after such a face came does not name it as awaited, and is not answered with it;
 *   - a face still on its way, one whose file failed and one the browser let go have not come by their status;
 *   - a face whose status cannot be read is left to its promise.
 *
 * HOW IT IS MADE UP
 *   Faces as a browser gives them (a status, the promise `loaded`), ended by hand: `there()` sets the status
 *   as the browser does for its layouts, `heard()` settles the promise, which a listener hears a turn later.
 *
 * HOW TO CHANGE IT
 *   A new state of a face that should count as come gets a case in the first test; one that should not, in the third.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createArrivals } from '../faces.js';

function face(family, weight = '400', style = 'normal') {
	let keep = null;
	let drop = null;
	const made = {
		family, weight, style, status: 'loading',
		loaded: new Promise((resolve, reject) => {
			keep = resolve;
			drop = reject;
		}),
		there() {
			made.status = 'loaded';
		},
		heard() {
			made.status = 'loaded';
			keep(made);
		},
		failed() {
			made.status = 'error';
			drop(new Error('no file'));
		},
	};
	made.loaded.catch(() => {});
	return made;
}

/** A document whose list shows these faces. */
const docOf = (...faces) => ({ fonts: { forEach: (fn) => faces.forEach(fn) } });

/** Every promise that is settled has been heard. */
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));

test('a held face whose own status reads loaded has come, before its promise is heard, and once', async () => {
	const arrivals = createArrivals();
	const a = face('Mono', '400');
	const b = face('Mono', '600');
	const note = arrivals.note(docOf(a, b));
	assert.deepEqual(note.names.sort(), ['Mono 400 normal', 'Mono 600 normal']);
	assert.deepEqual(arrivals.since(note), []);
	// (the browser has the file: its layouts are set in the face from now on; no listener has heard of it yet)
	b.there();
	assert.deepEqual(arrivals.since(note), ['Mono 600 normal'], 'told by its status');
	// (a note taken now does not await it, and what it names has not come since)
	const later = arrivals.note(docOf(a, b));
	assert.deepEqual(later.names, ['Mono 400 normal']);
	assert.deepEqual(arrivals.since(later), []);
	// (heard afterwards, the arrival is the one already counted: the later note still has nothing new)
	b.heard();
	await turn();
	assert.deepEqual(arrivals.since(later), []);
	assert.deepEqual(arrivals.since(note), ['Mono 600 normal']);
	a.heard();
	await turn();
	assert.deepEqual(arrivals.since(later), ['Mono 400 normal']);
	assert.deepEqual(arrivals.since(note).sort(), ['Mono 400 normal', 'Mono 600 normal']);
});

test('a note looks at the held faces first: one that came unheard before it is not among what it awaits', () => {
	const arrivals = createArrivals();
	const a = face('Sans', '400');
	const first = arrivals.note(docOf(a));
	a.there();
	// (the list shows the face as there, not on its way: only the held one says that it came)
	const next = arrivals.note(docOf(a));
	assert.deepEqual(next.names, []);
	assert.equal(next.at, first.at + 1);
	assert.deepEqual(arrivals.since(first), ['Sans 400 normal']);
});

test('a face still on its way, one whose file failed and one the browser let go have not come', async () => {
	const arrivals = createArrivals();
	const on = face('Sans', '400');
	const bad = face('Sans', '700');
	const gone = face('Code', '400');
	const note = arrivals.note(docOf(on, bad, gone));
	bad.status = 'error';
	gone.status = 'unloaded';
	assert.deepEqual(arrivals.since(note), []);
	bad.failed();
	await turn();
	assert.deepEqual(arrivals.since(note), []);
	// (the one that was let go is still awaited: its file may come all the same)
	assert.deepEqual(arrivals.note(docOf()).names.sort(), ['Code 400 normal', 'Sans 400 normal']);
});

test('a face whose status cannot be read is left to its promise', async () => {
	const arrivals = createArrivals();
	const odd = face('Sans', '400');
	const note = arrivals.note(docOf(odd));
	let reads = 0;
	Object.defineProperty(odd, 'status', { get() { reads += 1; throw new Error('gone'); }, set() {} });
	assert.deepEqual(arrivals.since(note), []);
	assert.ok(reads > 0);
	odd.heard();
	await turn();
	assert.deepEqual(arrivals.since(note), ['Sans 400 normal']);
});
