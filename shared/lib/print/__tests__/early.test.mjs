/**
 * early.test.mjs: the options step opened, or a print begun, before what ready() makes is there (../registry.js: PUT
 * ON EARLY), over the real lifecycle (../lifecycle.js: prepared(), count(), faces({ patient }), print(); WHAT CAME
 * AFTER THE PIECES there).
 *
 * WHAT IS PROVEN
 *   - prepared() is asked BEFORE the edition is put on: it begins what was not begun and gives a wait for it,
 *     EARLY_LIMIT_MS at the most; the page is then dressed ONCE, with what came, and the log says how long it took;
 *   - where everything was ready, as on every opening but one in the first instant of a visit, nothing is waited
 *     for, no timer is set, and the page is dressed once; while the edition is on prepared() is null;
 *   - what that limit ran out on is not waited for again by prepared() in the page view; the log tells of a wait with
 *     the dressing that followed it, and with no later one;
 *   - before React has the page, while the edition is on and on a page without an article, prepared() begins nothing and is
 *     null, and it is null too where a piece cannot even be asked: it never throws;
 *   - once it has come after all, the next count runs the pieces again and counts anew (the same facts object,
 *     the frame untouched), whoever asks for it: the options step, told by a patient wait (`pieces: 1`), or a print,
 *     which then goes out with what came; nothing on the page changes by the wait itself;
 *   - a patient wait is told once ONE such thing has come and the others have had the early limit's time to come
 *     with it (told only when all had come, a mark that was there stayed off the codes for as long as another host
 *     did not answer; told at each one, the 32 animations of a page were 24 counts in a row); a print from the step
 *     has what is there at once, since it counts first;
 *   - a face that never comes does not keep that word back (the wait is whichever has something first);
 *   - what came between the dressing and the first count is on the page from that count;
 *   - what fails ends a patient wait with `pieces: 0` and leaves the page as it is, and nobody waits for it any more; what
 *     is out of its own time ends one so too, but is on its way still: the next patient wait is told once its work ends,
 *     however long that takes, and the count that follows has it on the page;
 *   - an edition taken off meanwhile is left alone, and one put on afresh is dressed with what has come;
 *   - what a choice asks for by name keeps the wait of its own (faces(), the edition put on again);
 *   - ONE LIMIT FOR AN OPENING (../lifecycle.js): what the wait before the dressing took is taken off the first wait for
 *     files with a limit in that stay, FILES_LEAST_MS being the least of it; every other wait has the whole limit, and a
 *     patient one none.
 *
 * HOW IT IS RUN
 *   lateFaces.mjs's page with one more furniture piece, `brand`: its ready() ends when the test says so, and what it
 *   writes on the page says whether its work was there when the pieces ran ("mark") or not ("plain"). The clock and
 *   the timers are the fake window's, or, where a test is about time, go by a clock it moves (timed()): nothing here
 *   waits.
 *
 * HOW TO CHANGE IT
 *   The registry's own side (which records are waited for, the limit's timer) is registry.test.mjs; the options
 *   step's (its opening, a count made afresh for `pieces`) components/PrintEdition/__tests__/studioLatePieces.test.mjs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { FILES_LEAST_MS } from '../lifecycle.js';
import { EARLY_LIMIT_MS, READY_LIMIT_MS } from '../registry.js';
import { LISTENED, askingForm, pageWith, quiet, timed, watched } from './lateFaces.mjs';

/** A piece whose ready() ends when the test says so; on the page it tells whether that was before the pieces ran. */
function brandPiece(id = 'brand') {
	const state = { made: false, started: 0, end: null, fail: null };
	const piece = {
		id,
		order: 2,
		ready() {
			state.started += 1;
			return new Promise((resolve, reject) => {
				state.end = () => { state.made = true; resolve(); };
				state.fail = () => reject(new Error('no such file'));
			});
		},
		apply(ctx) {
			ctx.ledger.attr(ctx.text, `data-${id}`, state.made ? 'mark' : 'plain');
		},
	};
	return { piece, state };
}

/** The timers of a window that are still due, by their time. */
const due = (win) => win.timers.filter((timer) => timer.run).map((timer) => timer.ms);

/** Runs the timers that were set for `ms` and are still due, and no others. */
function runTimersOf(win, ms) {
	for (const timer of win.timers) {
		if (timer.ms !== ms || !timer.run) continue;
		const run = timer.run;
		timer.run = null;
		run();
	}
}

/** The steps of the log's present run that are named `name`. */
const stepsOf = (edition, name) => {
	const log = edition.log.read();
	return log.steps.filter((step) => step.run === log.run && step.name === name);
};

/** A page with the brand piece, nothing asked of it yet. */
function page(options = {}) {
	const { piece, state } = brandPiece();
	const made = pageWith({ ...options, furniture: [piece, ...(options.furniture || [])] });
	return { ...made, state, brand: () => made.text.getAttribute('data-brand') };
}

/** The same with the options step's wait run out on the brand piece, and the edition on: the pieces ran with the plain fallback. */
async function late(options = {}) {
	const made = page(options);
	const wait = made.edition.prepared();
	runTimersOf(made.win, EARLY_LIMIT_MS);
	await wait;
	made.edition.enter({}, { studio: true });
	assert.equal(made.brand(), 'plain');
	return made;
}

/**
 * The page opened as the options step opens it, by a clock that a test moves (pass): a wait of `ms` before the dressing,
 * ended by the brand piece, or by its limit where that comes first; then the edition on.
 */
async function openedAfter(ms, options = {}) {
	const made = page(options);
	const pass = timed(made.win);
	const wait = made.edition.prepared();
	await pass(ms);
	if (ms < EARLY_LIMIT_MS) made.state.end();
	await wait;
	made.edition.enter({}, { studio: true });
	return { ...made, pass };
}

/** The limits of a wait for files that run now, each as how many ms it still has (a ready()'s own limit is longer than any). */
const limitsOf = (pass) => pass.ticking().filter((ms) => ms <= FACES_LIMIT_MS);

test('prepared() before the edition is on: it begins what was not begun and waits; the page is then dressed once, with what came', async () => {
	const { edition, win, runs, state, brand } = page();
	const wait = edition.prepared();
	assert.equal(typeof wait.then, 'function', 'whoever can wait is given a wait');
	assert.equal(state.started, 1, 'begun here, as ready() would have at idle');
	assert.ok(due(win).includes(EARLY_LIMIT_MS), 'with a limit of its own');
	assert.equal(edition.entered, false, 'and nothing is put on the page meanwhile');
	const kept = watched(wait);
	assert.equal(await kept(), false);
	win.clock += 300;
	state.end();
	assert.equal(await wait, undefined);
	assert.ok(!due(win).includes(EARLY_LIMIT_MS), 'the limit is put away');
	edition.enter({}, { studio: true });
	assert.equal(brand(), 'mark', 'the first dressing has it');
	assert.equal(runs.length, 1, 'and it is the only one');
	const [told] = stepsOf(edition, 'early');
	assert.deepEqual(told.data, { awaited: 1, left: 0 }, 'the log says what was waited for');
	assert.equal(told.ms, 300, 'and for how long');
	assert.equal(edition.faces(), null, 'nothing is waited for once it is on');
	assert.equal(edition.faces({ patient: true }), null);
	edition.count();
	assert.equal(runs.length, 1, 'and a count runs no piece again');
	assert.equal(edition.prepared(), null, 'while the edition is on, prepared() has nothing to say');
	assert.equal(state.started, 1);
	// (told with the dressing it was before: a choice, or another opening, is dressed after no wait)
	edition.apply({ size: 'l' });
	assert.deepEqual(stepsOf(edition, 'early'), [], 'a choice');
	edition.exit();
	edition.enter({}, { studio: true });
	assert.deepEqual(stepsOf(edition, 'early'), [], 'opened again');
});

test('prepared() begins nothing and is null while the edition is on, and before React has the page: what it would begin is asked of the page as it rests', async () => {
	// ("Null where nothing is waited for, and while the edition is on"; "the forms' elements […] are not found on a dressed
	//  page where their cards stand in for them")
	const { edition, html, win, state } = page();
	html.setAttribute('data-has-hydrated', 'false');
	assert.equal(edition.prepared(), null);
	html.setAttribute('data-has-hydrated', 'true');
	edition.enter({}, { studio: true });
	assert.equal(edition.prepared(), null);
	assert.deepEqual([state.started, due(win)], [0, []], 'neither begun nor waited for');
	edition.exit();
	const wait = edition.prepared();
	assert.equal(typeof wait.then, 'function', 'the page at rest: begun, and waited for');
	assert.equal(state.started, 1);
});

test('prepared() on a page that has no article, and where a piece cannot even be asked for what it prepares, is null and throws nothing: the step is opened as ever', () => {
	// ("Null where nothing is waited for […]; else a promise that is kept, never broken")
	const bare = page();
	const { article, doc } = bare;
	const back = article.parentNode;
	back.removeChild(article);
	assert.equal(doc.querySelector('article'), null, 'the ground: no page to print is shown');
	assert.equal(bare.edition.prepared(), null);
	assert.equal(bare.state.started, 0, 'and nothing is begun for one');
	back.appendChild(article);
	assert.equal(typeof bare.edition.prepared().then, 'function');
	let asked = 0;
	const broken = page({ furniture: [{ id: 'broken', order: 1, get ready() { asked += 1; if (asked === 1) throw new Error('not even to be asked'); return undefined; }, apply() {} }] });
	assert.equal(broken.edition.prepared(), null);
	assert.equal(asked, 1, 'the ground: it was asked');
	assert.equal(broken.edition.enter({}, { studio: true }).entered, true);
	assert.equal(broken.edition.count().sheets > 0, true);
});

test('prepared() while ready() is on its way from idle: the same wait, and nothing is begun twice', async () => {
	const { edition, runs, state, brand } = page();
	edition.ready();
	await quiet();
	assert.equal(state.started, 1);
	const wait = edition.prepared();
	assert.equal(typeof wait.then, 'function');
	state.end();
	await wait;
	edition.enter({}, { studio: true });
	assert.equal(state.started, 1);
	assert.equal(brand(), 'mark');
	assert.equal(runs.length, 1);
});

test('where everything was ready nothing is waited for, no timer is set and the page is dressed once', async () => {
	const { edition, win, runs, state, brand } = page();
	const ready = edition.ready();
	await quiet();
	state.end();
	await ready;
	const before = win.timers.length;
	assert.equal(edition.prepared(), null);
	edition.enter({}, { studio: true });
	assert.equal(brand(), 'mark');
	assert.equal(edition.faces(), null);
	assert.equal(edition.faces({ patient: true }), null);
	edition.count();
	assert.equal(win.timers.length, before, 'no timer for nothing');
	assert.equal(runs.length, 1);
	assert.deepEqual(stepsOf(edition, 'early'), []);
	assert.deepEqual(stepsOf(edition, 'asked'), []);
});

test('the limit runs out: the page is dressed with the plain fallback, and prepared() does not wait for it a second time', async () => {
	const { edition, win, runs, state, brand } = page();
	const wait = edition.prepared();
	runTimersOf(win, EARLY_LIMIT_MS);
	assert.equal(await wait, undefined);
	edition.enter({}, { studio: true });
	assert.equal(brand(), 'plain');
	assert.deepEqual(stepsOf(edition, 'early')[0].data, { awaited: 1, left: 1 }, 'the log says that one was left behind');
	assert.equal(edition.faces(), null, 'a wait with a limit has nothing to wait for');
	// (a choice: the edition is put on with the new options, and that asks for nothing either)
	edition.apply({ paper: 'letter' });
	assert.equal(edition.faces(), null);
	assert.equal(runs.length, 2, 'dressed at the opening and for the choice, and no more');
	// (a print: out at once, with what is there)
	assert.equal(edition.print(), undefined);
	assert.equal(win.printed, 1);
	// (closed and opened again: no second wait, no second limit)
	edition.exit();
	assert.equal(edition.prepared(), null);
	assert.ok(!due(win).includes(EARLY_LIMIT_MS));
	assert.equal(state.started, 1);
});

test('come after all: a patient wait says so to everyone who waits, changes nothing itself, and the next count runs the pieces again', async () => {
	const { edition, win, runs, state, brand } = await late();
	const counted = edition.count();
	const facts = edition.facts;
	const one = edition.faces({ patient: true });
	const two = edition.faces({ patient: true });
	assert.equal(typeof one.then, 'function', 'a patient wait still waits for it');
	const kept = watched(one);
	win.clock += 20 * EARLY_LIMIT_MS;
	assert.equal(await kept(), false, 'however long it takes');
	state.end();
	const [a, b] = await Promise.all([one, two]);
	assert.equal(a.pieces, 1);
	assert.equal(b.pieces, 1, 'whoever waited is told that more is there than the pieces had');
	assert.deepEqual([a.came, a.faces, a.late], [[], [], false], 'no face came: the answer is of the pieces alone');
	assert.deepEqual(stepsOf(edition, 'faces').at(-1).data, { faces: [], late: false, came: 0, pieces: 1 }, 'and the log says so');
	assert.equal(runs.length, 1, 'the wait itself runs nothing');
	assert.equal(brand(), 'plain', 'and changes nothing on the page');
	assert.equal(edition.facts.count, counted, 'the count stands until somebody counts');
	const again = edition.count();
	assert.notEqual(again, counted, 'the next count, fresh or not, is made anew');
	assert.equal(brand(), 'mark', 'with the pieces run once more');
	assert.equal(runs.length, 2, 'once');
	assert.equal(edition.facts, facts, 'the facts are the same object: whoever holds them reads what the count found');
	assert.equal(stepsOf(edition, 'enter').filter((step) => step.data.made === true).length, 1, 'the log says why the pieces ran again');
	assert.equal(stepsOf(edition, 'early').length, 1, 'and still tells of the wait before the dressing');
	assert.equal(edition.count(), again, 'the count that stands is given as it is');
	assert.equal(runs.length, 2);
	assert.equal(edition.faces({ patient: true }), null, 'and nothing is waited for any more');
});

test('a patient wait is told once ONE thing has come and the others have had the limit\'s time to come with it; what comes close together is one answer', async () => {
	const other = brandPiece('poster');
	const { edition, win, text, runs, state, brand } = await late({ furniture: [other.piece] });
	edition.count();
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	state.end();
	assert.equal(await kept(), false, 'the mark is there, and the poster has its chance to come with it');
	assert.ok(due(win).includes(EARLY_LIMIT_MS), 'no longer than the early limit');
	runTimersOf(win, EARLY_LIMIT_MS);
	assert.equal((await wait).pieces, 1, 'told of the mark, the poster still on its way');
	edition.count();
	assert.equal(brand(), 'mark');
	assert.equal(text.getAttribute('data-poster'), 'plain', 'without what is not there');
	assert.equal(runs.length, 2);
	const next = edition.faces({ patient: true });
	assert.equal(typeof next.then, 'function', 'the rest is waited for in turn');
	const still = watched(next);
	assert.equal(await still(), false, 'however long it takes');
	other.state.end();
	assert.equal((await next).pieces, 1, 'the last one on its way: told at once');
	assert.ok(!due(win).includes(EARLY_LIMIT_MS), 'and no limit is left behind');
	edition.count();
	assert.equal(text.getAttribute('data-poster'), 'mark');
	assert.equal(edition.faces({ patient: true }), null);

	// both within the limit: one answer, one run of the pieces
	const two = brandPiece('poster');
	const both = await late({ furniture: [two.piece] });
	both.edition.count();
	const one = both.edition.faces({ patient: true });
	both.state.end();
	await quiet();
	two.state.end();
	assert.equal((await one).pieces, 1);
	assert.ok(!due(both.win).includes(EARLY_LIMIT_MS), 'kept when the last of them came, the limit put away');
	both.edition.count();
	assert.deepEqual([both.brand(), both.text.getAttribute('data-poster'), both.runs.length], ['mark', 'mark', 2]);
	assert.equal(both.edition.faces({ patient: true }), null);
});

test('a print from the step meanwhile counts first, so it goes out with what has come; the wait then has nothing new to tell', async () => {
	const other = brandPiece('poster');
	const { edition, win, text, runs, state, brand } = await late({ furniture: [other.piece] });
	edition.count();
	const wait = edition.faces({ patient: true });
	state.end();
	await quiet();
	assert.equal(edition.print(), undefined, 'out in the same go');
	assert.equal(win.printed, 1);
	assert.equal(brand(), 'mark', 'with the mark on the page');
	assert.equal(text.getAttribute('data-poster'), 'plain', 'and without what is not there');
	assert.equal(runs.length, 2);
	runTimersOf(win, EARLY_LIMIT_MS);
	assert.equal((await wait).pieces, 0, 'the print\'s count had it: no count is due for it');
});

test('a face that never comes keeps no word of the pieces back: a patient wait is told by whichever has something first, and says how long it waited', async () => {
	const { edition, win, state, brand, face } = await late({ settle: ['Mono 600'] });
	edition.count();
	assert.equal(face('Mono 600').status, 'loading', 'the count called for a face that is on its way');
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	assert.equal(await kept(), false);
	win.clock += 700;
	state.end();
	const answer = await wait;
	assert.equal(answer.pieces, 1, 'told of the pieces though the face is still on its way');
	assert.equal(answer.waited, 700);
	assert.deepEqual(answer.came, []);
	edition.count();
	assert.equal(brand(), 'mark');
	assert.equal(typeof edition.faces({ patient: true }).then, 'function', 'the face is waited for in turn');
});

test('what came between the dressing and the first count is on the page from that count; a print that the browser began has it too', async () => {
	// put on with nothing asked first (a print the browser began in the first instant: it cannot wait)
	const { edition, win, runs, state, brand } = page();
	edition.ready();
	await quiet();
	edition.enter({}, { studio: true });
	assert.equal(brand(), 'plain');
	state.end();
	await quiet();
	assert.equal(edition.faces(), null, 'nothing is on its way any more: no wait');
	assert.equal(edition.faces({ patient: true }), null);
	edition.count();
	assert.equal(brand(), 'mark', 'the first count runs the pieces again');
	assert.equal(runs.length, 2);

	const second = page();
	second.edition.ready();
	await quiet();
	second.edition.enter({}, { studio: true });
	second.state.end();
	await quiet();
	assert.equal(second.edition.print(), undefined);
	assert.equal(second.win.printed, 1);
	assert.equal(second.brand(), 'mark', 'what goes to the printer has it');
});

test('what fails ends a patient wait with nothing to show for it: the page is left as it is, and nobody waits for it any more', async () => {
	const { edition, runs, state, brand } = await late();
	const counted = edition.count();
	const wait = edition.faces({ patient: true });
	state.fail();
	assert.equal((await wait).pieces, 0);
	assert.equal(edition.count(), counted, 'the count stands');
	assert.deepEqual([runs.length, brand()], [1, 'plain']);
	assert.equal(edition.faces({ patient: true }), null);
});

test('what runs out of its own time ends a patient wait with nothing to show for it yet, and is on its way still: the next one is told once its work ends, however long that takes, and the count that follows has it on the page', async () => {
	// ("One that ran out of its own time is on its way still: whoever is told 0 and asks again waits for its work."; and in the
	//  registry: "So somebody has to be told, or the sheets shown are not the ones a print counts.")
	for (const how of ['comes', 'fails']) {
		const { edition, win, pass, runs, state, brand } = await openedAfter(EARLY_LIMIT_MS);
		const counted = edition.count();
		const first = edition.faces({ patient: true });
		const over = watched(first);
		await pass(READY_LIMIT_MS - EARLY_LIMIT_MS);
		assert.equal(await over(), false, `${how}: its own time is up, and it has the early limit's time to come after all`);
		await pass(EARLY_LIMIT_MS);
		assert.equal(await over(), true, how);
		assert.equal((await first).pieces, 0);
		assert.equal(edition.count(), counted, `${how}: the count stands`);
		assert.deepEqual([runs.length, brand()], [1, 'plain'], `${how}: the page is left as it is`);

		const next = edition.faces({ patient: true });
		assert.equal(typeof next.then, 'function', `${how}: it is waited for still`);
		const told = watched(next);
		await pass(3_600_000);
		assert.deepEqual([await told(), pass.ticking()], [false, []], `${how}: for as long as it takes, and by no timer`);
		if (how === 'fails') {
			state.fail();
			assert.equal((await next).pieces, 0);
			assert.equal(edition.count(), counted);
			assert.deepEqual([runs.length, brand(), edition.faces({ patient: true })], [1, 'plain', null], 'there is nothing more to wait for');
			continue;
		}
		state.end();
		assert.equal((await next).pieces, 1, 'told as anything else that came');
		const again = edition.count();
		assert.notEqual(again, counted);
		assert.deepEqual([runs.length, brand()], [2, 'mark']);
		assert.equal(edition.faces({ patient: true }), null);
		assert.equal(edition.print(), undefined);
		assert.deepEqual([win.printed, edition.count()], [1, again], 'what is printed is the count that was shown');
	}
});

test('what came after its own time is on a print too, whether anybody was told of it by then or not', async () => {
	const { edition, win, pass, state, brand } = await openedAfter(EARLY_LIMIT_MS);
	edition.count();
	await pass(READY_LIMIT_MS);
	state.end();
	await quiet();
	assert.equal(brand(), 'plain');
	assert.equal(edition.print(), undefined);
	assert.deepEqual([win.printed, brand()], [1, 'mark']);
});

test('an edition taken off before it has come is left alone; one put on afresh is dressed with what has come', async () => {
	const { edition, runs, state, brand } = await late();
	const old = edition.faces({ patient: true });
	edition.exit();
	const fresh = edition.prepared();
	assert.equal(fresh, null, 'opened again: given up on for the page view, so nothing is waited for');
	edition.enter({}, { studio: true });
	assert.equal(brand(), 'plain');
	const now = edition.faces({ patient: true });
	state.end();
	const [was, is] = await Promise.all([old, now]);
	assert.equal(was.pieces, 0, 'the wait of the edition that went says nothing came to it');
	assert.equal(is.pieces, 1);
	edition.count();
	assert.equal(brand(), 'mark');
	assert.equal(runs.length, 3, 'two openings, and the pieces once more');

	// taken off and not put on again: nothing is done to the page, and nothing throws
	const gone = await late();
	const left = gone.edition.faces({ patient: true });
	gone.edition.exit();
	const after = gone.runs.length;
	gone.state.end();
	assert.equal((await left).pieces, 0);
	assert.equal(gone.runs.length, after);
	assert.equal(gone.text.hasAttribute('data-brand'), false, 'the page rests');
	// put on later: the first dressing has it
	gone.edition.enter({}, { studio: true });
	assert.equal(gone.brand(), 'mark');
	assert.equal(gone.edition.faces({ patient: true }), null);
});

test('what a choice asks for by name keeps the wait of its own: not waited for before the dressing, and the edition is put on again with it', async () => {
	const { form, make } = askingForm();
	const { piece, state } = brandPiece();
	const { edition, win, text, runs } = pageWith({ forms: [form], furniture: [piece] });
	const before = edition.prepared();
	state.end();
	await before;
	edition.enter({ docs: 'first' }, { studio: true });
	assert.equal(text.getAttribute('data-brand'), 'mark');
	const wait = edition.faces();
	assert.equal(typeof wait.then, 'function', 'the pages asked for by name are waited for');
	const kept = watched(wait);
	runTimersOf(win, EARLY_LIMIT_MS);
	assert.equal(await kept(), false, 'and the early limit is not theirs');
	assert.equal(runs.length, 1);
	make();
	await wait;
	assert.equal(runs.length, 2, 'put on again once, with them');
	assert.equal(text.getAttribute('data-asker'), 'first');
	assert.equal(text.getAttribute('data-brand'), 'mark');
	// (and with them on their way, the options step is not kept from putting the edition on)
	edition.exit();
	assert.equal(edition.prepared(), null);
});

// ---------------------------------------------------------------- ONE LIMIT FOR AN OPENING (../lifecycle.js)

test('the first wait for files of an opening has what the wait before the dressing left of the limit, and FILES_LEAST_MS at the least: a face and a picture alike', async () => {
	// ("the stay keeps what the wait before its dressing took (`spent`), and the first wait with a limit that is asked for in
	//  the stay has that much less, FILES_LEAST_MS at the least"; "3.3 s on a public page […], 1.8 s with the second wait alone")
	assert.ok(FILES_LEAST_MS > 0 && EARLY_LIMIT_MS + FILES_LEAST_MS < 2000, 'the first sheets within two seconds, whatever does not answer');
	const files = { pieces: ['Mono 600'], pictures: ['chart'] };
	for (const [took, left] of [
		[1, FACES_LIMIT_MS - 1],
		[300, FACES_LIMIT_MS - 300],
		[FACES_LIMIT_MS - FILES_LEAST_MS - 1, FILES_LEAST_MS + 1],
		[FACES_LIMIT_MS - FILES_LEAST_MS, FILES_LEAST_MS],
		[FACES_LIMIT_MS - FILES_LEAST_MS + 1, FILES_LEAST_MS],
		[EARLY_LIMIT_MS, FILES_LEAST_MS],
	]) {
		const { edition, pass, picture, runs } = await openedAfter(took, files);
		const wait = edition.faces();
		assert.deepEqual(limitsOf(pass), [left, left], `${took} ms before the dressing: the face's limit and the picture's`);
		const over = watched(wait);
		await pass(left - 1);
		assert.equal(await over(), false, String(took));
		await pass(1);
		assert.equal(await over(), true, String(took));
		const { waited, late: gaveUp } = await wait;
		assert.deepEqual([waited, gaveUp], [left, true]);
		// (counted without, and once more when it comes, as ever)
		const without = edition.count();
		const patient = edition.faces({ patient: true });
		assert.equal(limitsOf(pass).length, 0, 'a patient wait has no limit');
		picture('chart').comes();
		await pass(EARLY_LIMIT_MS);
		assert.equal((await patient).pictures.came, 1);
		assert.notEqual(edition.count(), without);
		assert.equal(runs.at(-1), 'Mono 600', 'with the picture');
	}
});

test('that is the first wait alone, whether it found something to wait for or not; the wait after it has the whole limit', async () => {
	// ("for the first such wait of the stay, whether it finds something to wait for or not (the count of the opening asks
	//  first); the whole limit for every wait after it")
	const found = await openedAfter(1000, { pieces: ['Mono 600'], settle: ['Sans 700'] });
	const wait = found.edition.faces();
	assert.deepEqual(limitsOf(found.pass), [FACES_LIMIT_MS - 1000]);
	await found.pass(FACES_LIMIT_MS - 1000);
	await wait;
	found.edition.count();
	const next = found.edition.faces();
	assert.equal(typeof next.then, 'function', 'the count called for a face of its own');
	assert.deepEqual(limitsOf(found.pass), [FACES_LIMIT_MS]);

	const none = await openedAfter(1000, { settle: ['Sans 700'] });
	assert.equal(none.edition.faces(), null, 'nothing is on its way yet');
	none.edition.count();
	assert.equal(typeof none.edition.faces().then, 'function');
	assert.deepEqual(limitsOf(none.pass), [FACES_LIMIT_MS]);
});

test('a stay that followed no such wait has the whole limit from the first: entered with nothing asked before, with everything ready, after a choice, and opened again', async () => {
	const files = { pieces: ['Mono 600'] };
	const whole = (what, { edition, pass }) => {
		assert.equal(typeof edition.faces().then, 'function', what);
		assert.deepEqual(limitsOf(pass), [FACES_LIMIT_MS], what);
	};
	const bare = page(files);
	const pass = timed(bare.win);
	bare.edition.enter({}, { studio: true });
	whole('nothing asked before', { ...bare, pass });

	const ready = page(files);
	const passed = timed(ready.win);
	const made = ready.edition.ready();
	await quiet();
	ready.state.end();
	await made;
	assert.equal(ready.edition.prepared(), null);
	ready.edition.enter({}, { studio: true });
	whole('everything was ready', { ...ready, pass: passed });

	const chosen = await openedAfter(1000, files);
	chosen.edition.apply({ size: 'l' });
	whole('a choice made before anybody asked', chosen);

	const again = await openedAfter(1000, files);
	again.edition.exit();
	// (leaving sets two frames of its own, which let the window's scrolls through again)
	await again.pass(100);
	assert.equal(again.edition.prepared(), null);
	again.edition.enter({}, { studio: true });
	whole('opened again', again);
});

test('a wait whose opening was called off is nothing to the stay that comes later: neither off its limit nor in its log', async () => {
	// (`early`: "What the last prepared() waited for, until the enter that follows has logged it"; and "the first wait for
	//  files of an opening has what the wait BEFORE ITS DRESSING left of the limit". The dialog is closed while its bar
	//  runs, the wait ends by itself with nobody there, and a minute later, with everything ready, the page is dressed.)
	const told = {};
	for (const how of ['the step opened again', 'the browser\'s own print']) {
		const { edition, state, win, engine } = page({ pictures: ['chart'] });
		engine.installPrintListeners();
		const pass = timed(win);
		const calledOff = edition.prepared();
		await pass(EARLY_LIMIT_MS);
		await calledOff;
		state.end();
		await pass(60_000);
		if (how === 'the step opened again') {
			assert.equal(edition.prepared(), null, 'everything is there: this opening waits for nothing');
			edition.enter({}, { studio: true });
			edition.faces();
		} else win.dispatchEvent({ type: 'beforeprint' });
		assert.equal(edition.entered, true, how);
		told[how] = { limits: limitsOf(pass), waits: stepsOf(edition, 'early').map(({ ms }) => ms) };
	}
	assert.deepEqual(told, {
		'the step opened again': { limits: [FACES_LIMIT_MS], waits: [] },
		'the browser\'s own print': { limits: [], waits: [] },
	});
});

test('a patient wait has no limit and leaves what is left of one to the first wait that has; a print pressed first of all is such a wait', async () => {
	const { edition, pass } = await openedAfter(1000, { pictures: ['chart'] });
	const patient = watched(edition.faces({ patient: true }));
	assert.deepEqual(pass.ticking(), [], 'no limit');
	assert.equal(typeof edition.faces().then, 'function');
	assert.deepEqual(limitsOf(pass), [FACES_LIMIT_MS - 1000]);
	await pass(FACES_LIMIT_MS);
	assert.equal(await patient(), false);

	const pressed = await openedAfter(1000, { pictures: ['chart'] });
	const print = watched(pressed.edition.print());
	assert.deepEqual(limitsOf(pressed.pass), [FACES_LIMIT_MS - 1000]);
	await pressed.pass(FACES_LIMIT_MS - 1000 + LISTENED);
	assert.deepEqual([await print(), pressed.win.printed], [true, 1]);
});
