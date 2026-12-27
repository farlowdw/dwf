/**
 * unwatched.test.mjs: a part of the page that comes in a moment in which nobody watches the page, over the real lifecycle
 * and the options step's own functions (../lifecycle.js: WHAT CAME WHILE NOBODY WATCHED, WHAT CAME BESIDE THE TEXT, ONE
 * LIMIT FOR AN OPENING; components/PrintEdition/Studio/Studio.jsx: countNow, watchOn).
 *
 * WHAT IS PROVEN
 *   - a part that comes between the dressing and the first count is dressed by that count: seen by the height the pieces
 *     left the text with; a text that is as they left it is dressed once;
 *   - the same after every count that left no sheets up, a print's made while the step still waited for its first: the
 *     next count, whoever asks, dresses and counts what came; and where the preview puts the sheets up by a layout of
 *     its own first (puttingUp()), the watch under them tells at once;
 *   - a second print before the sheets of the print before it are up again is counted anew, the pieces run again
 *     (nobody has a height for that time); a print after they were up again is not;
 *   - a part that comes in the very task a print begins in, under the sheets, is in that print: the height under them
 *     is read once before they go down, and not at all where none are up;
 *   - a watch that begins after a part came goes by the height the text had under the sheets the reader was last shown:
 *     the part is told like any other change, also one that came while a print was on;
 *   - a print that began before the options step put its edition on is told to the preview by the first count that finds
 *     it, a standing one too, so no sheets are laid out under that print; one that is over, or older than a browser
 *     waits, is not told;
 *   - a page dressed while a print is on its way is counted in the same go (by the step as its wait ends, by a choice, by
 *     the engine's own dressing again), so the browser never lays out a page that is dressed and not counted; with no
 *     print on its way, a dressing counts nothing;
 *   - a page counted by someone else while a count of the step was due is watched like any other;
 *   - a stay that has told CHANGED_MOST times tells on of a page that comes to rest, so the sheets shown at rest are the
 *     page's;
 *   - what ready() has made is told also where another wait ended with nothing in the moment the others were given;
 *   - the wait of an opening that was called off is nothing to the next opening, and an opening whose choices ask for
 *     something by name has one limit like any other;
 *   - a box the site puts beside the text later is marked as no part of the edition by the next count, below <body> only,
 *     and the mark goes with the edition.
 *
 * HOW IT IS MADE UP
 *   lateFaces.mjs's page, clock and boxes (pageWith, timed, resizing, tallOf), and the step's functions as Studio.jsx has
 *   them (studioSource.mjs > stepOver). previewOf() is a preview that only notes what it is asked.
 *
 * HOW TO CHANGE IT
 *   Another moment in which nobody watches is another test here, written as the reader meets it: what is on the page,
 *   what comes, who asks next. The numbers are read from lifecycle.js, registry.js and faces.js; none is written here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS, PRINT_WAIT_MS } from '../faces.js';
import { MARK } from '../frame.js';
import { EARLY_LIMIT_MS, READY_LIMIT_MS } from '../registry.js';
import { CHANGED_LEAST_PX, CHANGED_LIMIT_MS, CHANGED_MOST, CHANGED_STILL_MS, FILES_LEAST_MS } from '../lifecycle.js';
import { h } from './fakeDom.mjs';
import { SHEETS, askingForm, pageWith, quiet, resizing, tallOf, timed, watched } from './lateFaces.mjs';
import { stepOver } from '../../../components/PrintEdition/__tests__/studioSource.mjs';

/** A piece whose ready() ends when the test says so. */
function piece(id) {
	const state = { made: false, end: null };
	return { state, piece: { id, order: 2, ready: () => new Promise((resolve) => { state.end = () => { state.made = true; resolve(); }; }), apply(ctx) { ctx.ledger.attr(ctx.text, `data-${id}`, state.made ? 'mark' : 'plain'); } } };
}

/** A preview that notes what the edition asks of it, and lays nothing out once it has heard of a print. */
function previewOf(edition) {
	const asked = [];
	let printing = false;
	edition.taking({ wants: () => { asked.push('wants'); return !printing; }, take: () => { asked.push('take'); return false; }, down() {}, before: () => { asked.push('before'); printing = true; } });
	return asked;
}

/** What the preview says once its sheets are up. */
const UP = Object.freeze({ open: true, state: { open: true } });

/** Every way a count is asked for after the first. */
const ASKS = Object.freeze({
	'the step': ({ edition }) => { edition.count(); },
	'a count nobody is shown': ({ edition }) => { edition.count({ show: false }); },
	'a print': ({ edition }) => { edition.print(); },
	'the browser\'s own print': ({ win }) => { win.dispatchEvent(new win.Event('beforeprint')); },
});

test('a part that comes between the dressing and the first count is dressed by that count: by the height the pieces left the text with', async () => {
	const page = pageWith({ pictures: ['slow'] });
	const pass = timed(page.win);
	resizing(page.win);
	const box = tallOf(page.text, 1000);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition);
	step.choose();
	step.countNow(); // (waits up to the limit for the picture)
	const dressings = page.runs.length;
	await pass(500);
	box.to(3000); // the site draws a part of its own
	await pass(FACES_LIMIT_MS);
	step.heard(UP);
	await pass(5000);
	assert.deepEqual([step.shown.length > 0, page.runs.length > dressings], [true, true], 'the sheets are shown, and the forms have found what came');
});

test('a text that is as the pieces left it is dressed once; one that has another height at its first count is dressed again first, and the log says why; and so at every count after one that left no sheets up', () => {
	for (const [grows, runs] of [[0, 1], [1, 1], [300, 2], [-300, 2]]) {
		const page = pageWith();
		resizing(page.win);
		const box = tallOf(page.text, 1000);
		page.edition.enter({}, { studio: true });
		box.to(1000 + grows);
		const first = page.edition.count();
		assert.equal(page.runs.length, runs, `${grows} px between the dressing and the first count`);
		const log = page.edition.log.read();
		const again = log.steps.filter((step) => step.run === log.run && step.name === 'enter').slice(1).map(({ data }) => data.changed);
		assert.deepEqual(again, runs === 2 ? [true] : [], 'and the log says why the pieces ran again');
		// (no preview took that count's layout: the page stands without sheets, and nobody watches it)
		assert.deepEqual([page.edition.count() === first, page.runs.length], [true, runs], 'as that count left it: the count stands');
		box.to(2000 + grows);
		assert.deepEqual([page.edition.count() === first, page.runs.length], [false, runs + 1], 'another height since: dressed again, and counted anew');
	}
});

test('a part that comes after a count that nobody was shown, a print\'s made while the step still waits for its first, is dressed and counted by the next count, whoever asks', () => {
	// (Before: the step's first count took the print's count as it stood, and its sheets were those of the page without
	//  the part, with nothing to tell it otherwise.)
	for (const [how, ask] of Object.entries(ASKS)) {
		const page = pageWith();
		resizing(page.win);
		page.engine.installPrintListeners();
		const box = tallOf(page.text, 1000);
		page.edition.enter({}, { studio: true });
		page.win.dispatchEvent(new page.win.Event('beforeprint')); // the browser's own print: the step's first count is still due
		page.win.dispatchEvent(new page.win.Event('afterprint'));
		const [standing, runs] = [page.edition.facts.count, page.runs.length];
		ask(page);
		assert.deepEqual([page.edition.facts.count === standing, page.runs.length], [true, runs], `${how}: nothing came: the count stands`);
		box.to(3000); // the site draws a part of its own
		ask(page);
		assert.deepEqual([page.edition.facts.count === standing, page.runs.length], [false, runs + 1], `${how}: the part is dressed and counted`);
		ask(page);
		assert.equal(page.runs.length, runs + 1, `${how}: once`);
	}
});

test('puttingUp(): the preview puts the sheets up by a layout of its own; what came since a count that left none up is told at once by the watch under them, and the next count runs the pieces again', async () => {
	for (const grows of [0, 300]) {
		const page = pageWith();
		const pass = timed(page.win);
		resizing(page.win);
		const box = tallOf(page.text, 1000);
		page.edition.enter({}, { studio: true });
		page.edition.count({ show: false }); // a print's count: no sheets are up after it
		const runs = page.runs.length;
		box.to(1000 + grows); // (the browser's dialog stands open; the site draws a part of its own)
		page.edition.puttingUp(); // the print is over: the preview lays the sheets out again, for the count that stands
		const wait = page.edition.changed();
		const told = watched(wait);
		await pass(CHANGED_STILL_MS);
		assert.equal(await told(), grows > 0, `${grows} px since the count: ${grows > 0 ? 'told once the page is still' : 'nothing to tell'}`);
		if (grows > 0) assert.equal(await wait, true);
		await pass(60_000);
		assert.equal(await told(), grows > 0, 'and nothing more by itself');
		const standing = page.edition.facts.count;
		page.edition.count();
		assert.deepEqual([page.edition.facts.count === standing, page.runs.length], grows > 0 ? [false, runs + 1] : [true, runs]);
	}
	// (asked for no reason: nothing changes, and it never throws; nor with the edition off)
	const page = pageWith();
	page.edition.puttingUp();
	page.edition.enter({}, { studio: true });
	page.edition.puttingUp();
	const first = page.edition.count();
	assert.deepEqual([page.edition.count() === first, page.runs.length], [true, 1]);
});

test('a second print before the sheets of the print before it are up again is counted anew, the pieces run again: nobody has a height for that time; a print after they were up again is not', () => {
	const page = pageWith();
	resizing(page.win);
	page.engine.installPrintListeners();
	tallOf(page.text, 1000);
	const print = (name) => page.win.dispatchEvent(new page.win.Event(name));
	const { edition, runs } = page;
	edition.enter({}, { studio: true });
	edition.count();
	edition.puttingUp(); // the sheets are up
	let standing = edition.facts.count;
	const stands = () => {
		const same = edition.facts.count === standing;
		standing = edition.facts.count;
		return [same, runs.length];
	};
	print('beforeprint'); // the preview takes its sheets down for the print: the count that stands is the print's
	assert.deepEqual(stands(), [true, 1], 'a print with the sheets up: the count stands');
	print('afterprint');
	print('beforeprint'); // and again, before the preview had its turn to put them back
	assert.deepEqual(stands(), [false, 2], 'the page stood without sheets and unwatched since: counted anew, the pieces run again');
	print('afterprint');
	print('beforeprint'); // (that count left the page without sheets and noted how tall: the height says that nothing came)
	assert.deepEqual(stands(), [true, 2], 'a third in a row goes by the height the second left');
	print('afterprint');
	edition.puttingUp(); // the reader is back at the page: the sheets are up again
	print('beforeprint');
	assert.deepEqual(stands(), [true, 2], 'a print after the sheets were up again: the count stands');
	print('afterprint');
	edition.puttingUp();
	print('beforeprint');
	assert.deepEqual(stands(), [true, 2], 'and the one after that');
	// (a count the step asks for in that time is made anew as well)
	print('afterprint');
	edition.count();
	assert.deepEqual(stands(), [false, 3], 'the step\'s count before the sheets are back: made anew');
});

test('a part that comes in the very task a print begins in, under the sheets, is in that print: the height under them is read once before they go down, and not where none are up', () => {
	// (Before: no observer had had its turn, the count stood, and the browser printed the part undressed under the old
	//  number: 3 sheets told, 6 printed, by test in the browser.)
	for (const [grows, up] of [[0, true], [CHANGED_LEAST_PX - 1, true], [CHANGED_LEAST_PX, true], [300, true], [-300, true], [300, false]]) {
		const page = pageWith();
		resizing(page.win);
		page.engine.installPrintListeners();
		const box = tallOf(page.text, 1000);
		const { edition, runs } = page;
		edition.enter({}, { studio: true });
		// (a preview that says whether its sheets are up, and takes them down as it hears of a print)
		const preview = { state: { open: false }, wants: () => false, take: () => false, down() {}, before() { preview.state = { open: false }; } };
		edition.taking(preview);
		edition.count();
		edition.puttingUp(); // the preview lays the sheets out for that count
		edition.changed(); // and the page is watched under them, by the height it has there
		preview.state = { open: up };
		const standing = edition.facts.count;
		box.to(1000 + grows); // the site draws a part of its own, and before any observer has its turn:
		box.asked();
		page.win.dispatchEvent(new page.win.Event('beforeprint'));
		const told = up && Math.abs(grows) >= CHANGED_LEAST_PX;
		assert.deepEqual([edition.facts.count === standing, runs.length], told ? [false, 2] : [true, 1], `${grows} px in the task the print began in, the sheets ${up ? 'up' : 'down'}`);
		if (!told) assert.equal(box.asked(), up ? 1 : 0, `${grows} px, the sheets ${up ? 'up' : 'down'}: what a print pays for the question, in readings of the height`);
	}
});

test('a print that began before the options step put its edition on is told to the preview at the first count it is asked about, once: no sheets are laid out under that print', async () => {
	const begun = () => {
		const page = pageWith();
		page.engine.installPrintListeners();
		return { page, pass: timed(page.win), print: (name) => page.win.dispatchEvent(new page.win.Event(name)) };
	};
	// (the step is open and waits for the page's files; the browser's own print begins, and the engine puts the edition on for it)
	{
		const { page, pass, print } = begun();
		print('beforeprint');
		assert.equal(page.edition.entered, true, 'the edition is on for the print');
		await pass(400);
		page.edition.enter({}, { studio: true }); // the step's wait is over: the stay is its own from here
		const asked = previewOf(page.edition);
		page.edition.count();
		// (the page the step dressed was counted in that very go, DRESSED UNDER A PRINT ON ITS WAY: this count is that one, given back)
		assert.deepEqual(asked, ['before'], 'told of the print by the first count that finds the preview, a standing one too');
		page.edition.count({ fresh: true });
		assert.deepEqual(asked, ['before', 'wants'], 'once for a print, and before it is asked whether it wants the sheets');
		print('afterprint');
		assert.equal(page.edition.entered, true, 'and the end of that print leaves the step its stay');
		print('beforeprint');
		assert.equal(asked.filter((one) => one === 'before').length, 2, 'the next print is another, told as it begins');
		page.edition.count({ fresh: true });
		assert.equal(asked.filter((one) => one === 'before').length, 2, 'and not again by the count that follows');
	}
	// (a preview that stands before the step dresses the page hears of the print from the count made in that go, before it is asked)
	{
		const { page, pass, print } = begun();
		print('beforeprint');
		await pass(400);
		const asked = previewOf(page.edition);
		page.edition.enter({}, { studio: true });
		assert.deepEqual(asked, ['before', 'wants']);
		page.edition.count();
		assert.deepEqual(asked, ['before', 'wants'], 'and the step\'s own count is that one, given back');
	}
	// (a print that is over is none)
	{
		const { page, print } = begun();
		print('beforeprint');
		print('afterprint');
		page.edition.enter({}, { studio: true });
		const asked = previewOf(page.edition);
		page.edition.count();
		assert.deepEqual(asked.includes('before'), false, 'over: the sheets are shown');
	}
	// (nor one whose end no browser told and that is older than a browser waits before it lays the page out)
	{
		const { page, pass, print } = begun();
		print('beforeprint');
		await pass(PRINT_WAIT_MS);
		page.edition.enter({}, { studio: true });
		const asked = previewOf(page.edition);
		page.edition.count();
		assert.deepEqual(asked.includes('before'), false, 'older than PRINT_WAIT_MS: the sheets are shown');
	}
	// (a print's own events sent by a piece while the edition works are no print: nothing is noted)
	{
		const { page } = begun();
		page.edition.enter({}, { studio: true });
		const asked = previewOf(page.edition);
		page.edition.count();
		assert.deepEqual([asked.includes('before'), page.engine.printSince], [false, null]);
	}
});

test('a page dressed while a print is on its way is counted in the same go: by the step as its wait ends, by a choice, by the engine\'s own dressing again; and by none of them where no print is on its way', async () => {
	// lifecycle.js > PRINT EVENTS: "And the page the step then dresses is counted in the same go, as is every page dressed while a
	// print is on its way (underPrint: enter, apply, and the engine's own dressing again)"
	const begun = (options = {}) => {
		const page = pageWith(options);
		page.engine.installPrintListeners();
		return { page, pass: timed(page.win), print: (name) => page.win.dispatchEvent(new page.win.Event(name)), done: () => [page.runs.length, page.settles.length] };
	};
	// (the step is open and waits for the page's files; the browser's own print begins; the step's wait ends before the browser has
	// laid the page out for it)
	{
		const { page, pass, print, done } = begun();
		print('beforeprint');
		assert.deepEqual(done(), [1, 1], 'the engine puts the edition on for the print and counts');
		await pass(400);
		page.edition.enter({}, { studio: true });
		assert.deepEqual(done(), [2, 2], 'dressed by the step, and counted before the task ends');
		assert.equal(page.edition.facts.count.sheets, SHEETS);
		page.edition.count();
		assert.deepEqual(done(), [2, 2], 'the step\'s own count is that one');
		// (a choice made under that print)
		page.edition.apply({ toc: 'off' });
		assert.deepEqual(done(), [3, 3], 'a choice: dressed and counted in one go');
		print('afterprint');
		page.edition.apply({ toc: 'on' });
		assert.deepEqual(done(), [4, 3], 'the print over, a choice is counted when the step asks for it');
		page.edition.count();
		assert.deepEqual(done(), [4, 4]);
	}
	// (the engine's own dressing again, what a choice asked for being there, under a print the browser began meanwhile)
	{
		const asker = askingForm();
		const { page, print, done } = begun({ forms: [asker.form] });
		page.edition.enter({ docs: 'first' }, { studio: true });
		page.edition.faces();
		page.edition.count();
		const before = done();
		print('beforeprint');
		assert.deepEqual(done(), before, 'the print finds the page counted');
		asker.make();
		await quiet();
		assert.deepEqual(done(), [before[0] + 1, before[1] + 1], 'dressed again under the print: counted in that go');
		print('afterprint');
	}
	// (the same without a print: the dressing counts nothing)
	{
		const asker = askingForm();
		const { page, done } = begun({ forms: [asker.form] });
		page.edition.enter({ docs: 'first' }, { studio: true });
		assert.deepEqual(done(), [1, 0], 'the step\'s edition, no print on its way');
		page.edition.faces();
		page.edition.count();
		const before = done();
		asker.make();
		await quiet();
		assert.deepEqual(done(), [before[0] + 1, before[1]], 'dressed again: the count is the step\'s to ask for');
	}
	// (a print whose end no browser told, older than a browser waits before it lays the page out)
	{
		const { page, pass, print, done } = begun();
		print('beforeprint');
		await pass(PRINT_WAIT_MS);
		page.edition.enter({}, { studio: true });
		assert.deepEqual(done(), [2, 1], 'nothing is counted by the dressing');
	}
	// (a piece's own print events, sent while the edition works, are no print)
	{
		const { page, done } = begun();
		page.engine.busy += 1;
		page.win.dispatchEvent(new page.win.Event('beforeprint'));
		page.engine.busy -= 1;
		page.edition.enter({}, { studio: true });
		assert.deepEqual(done(), [1, 0]);
	}
});

test('a page that is counted by a print while a count of the step is due is watched like any other', async () => {
	const page = pageWith({ settle: ['Mono 600'] });
	const pass = timed(page.win);
	resizing(page.win);
	const box = tallOf(page.text, 1000);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition);
	step.choose();
	page.edition.count(); // (what edition.print() does first: the preview shows the sheets of that count, while the step's own is due)
	step.heard(UP);
	step.countNow(true); // the step's count: the standing one, so the sheets are not put up again and heard() is not called
	await quiet();
	box.to(3000);
	await pass(CHANGED_LIMIT_MS + CHANGED_STILL_MS);
	assert.ok(step.shown.length > 1, 'the late part has the sheets counted once more');
});

test('"a part that comes then is counted before the next print": also one that came while the print was on (the browser\'s dialog stands open)', async () => {
	const page = pageWith();
	const pass = timed(page.win);
	resizing(page.win);
	page.engine.installPrintListeners();
	const box = tallOf(page.text, 1000);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition);
	step.choose();
	step.countNow();
	step.heard(UP);
	page.win.dispatchEvent(new page.win.Event('beforeprint')); // the browser's own print command
	await pass(1000);
	box.to(3000); // the reader looks at the browser's dialog; the site draws a part of its own
	await pass(2000);
	page.win.dispatchEvent(new page.win.Event('afterprint'));
	await pass(100);
	step.heard(UP); // the sheets are up again
	await pass(60_000);
	assert.equal(step.turns, 2, 'the sheets shown are counted once more');
});

test('a page that has told CHANGED_MOST times and then comes to rest is shown as it stands', async () => {
	const page = pageWith();
	const pass = timed(page.win);
	resizing(page.win);
	const box = tallOf(page.text, 1000);
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition);
	step.choose();
	step.countNow();
	step.heard(UP);
	for (let part = 1; part <= CHANGED_MOST + 2; part += 1) {
		box.to(1000 + part * 500);
		await pass(2000);
		step.heard(UP);
	}
	await pass(60_000); // (at rest for a minute)
	step.heard(UP);
	// (one count for each part that had come to rest by itself, and the last parts in one at the latest)
	assert.ok(step.turns > 1 + CHANGED_MOST && step.turns <= 1 + CHANGED_MOST + 2, `the last parts are in the sheets shown (${step.turns} counts)`);
	const standing = page.edition.facts.count;
	assert.equal(page.edition.count(), standing, 'and nothing of the page is left untold: a count asked for now is the one that stands');
});

test('what a ready() has made is told, also where the wait for a face ends with nothing in the moment the others are given', async () => {
	const mark = piece('mark');
	const poster = piece('poster');
	const page = pageWith({ settle: ['Mono 600'], furniture: [mark.piece, poster.piece] });
	const pass = timed(page.win);
	const early = page.edition.prepared();
	await pass(EARLY_LIMIT_MS);
	await early;
	page.edition.enter({}, { studio: true });
	const step = stepOver(page.edition);
	step.choose();
	step.countNow();
	await pass(FACES_LIMIT_MS); // (the first count, without the mark, the poster and the face)
	await pass(READY_LIMIT_MS + 3000); // (both are out of their own time, and waited for still)
	mark.state.end(); // the mark is there; the poster's host never answers: the others are given EARLY_LIMIT_MS
	await pass(300);
	page.face('Mono 600').fail(); // and in that moment the face's file fails
	await pass(60_000);
	assert.equal(page.text.getAttribute('data-mark'), 'mark', 'the sheets shown have the mark that came');
});

test('the wait of an opening that was called off is not taken off the next opening, which waited for nothing', async () => {
	const { piece: brand, state } = piece('brand');
	const page = pageWith({ pieces: ['Mono 600'], furniture: [brand] });
	const pass = timed(page.win);
	const first = page.edition.prepared(); // (the icon pressed in the first instant; the reader closes the step during the wait)
	await pass(EARLY_LIMIT_MS);
	await first;
	state.end();
	await pass(60_000);
	assert.equal(page.edition.prepared(), null, 'a minute later everything is there: this opening waits for nothing before its dressing');
	page.edition.enter({}, { studio: true });
	const log = page.edition.log.read();
	const early = log.steps.filter((step) => step.run === log.run && step.name === 'early');
	const wait = watched(page.edition.faces());
	await pass(FACES_LIMIT_MS - 1);
	assert.deepEqual([early.length, await wait()], [0, false], 'no early wait is told of this opening, and its first wait for the face has the whole limit');
});

test('an opening whose choices ask for a document\'s pages has one limit too', async () => {
	const { piece: brand } = piece('brand');
	const asker = askingForm();
	const page = pageWith({ pieces: ['Mono 600'], furniture: [brand], forms: [asker.form] });
	const pass = timed(page.win);
	const early = page.edition.prepared();
	await pass(EARLY_LIMIT_MS);
	await early;
	page.edition.enter({ docs: 'first' }, { studio: true });
	const wait = watched(page.edition.faces());
	await quiet();
	asker.make(); // the pages are there at once: the edition is put on again with them, and the faces are waited for
	await quiet();
	await pass(FILES_LEAST_MS + 1);
	assert.equal(await wait(), true, 'the first wait for files with a limit has what the early wait left');
});

test('a box the site puts beside the text later is no part of the edition from the next count on, whoever asks; not what comes into <body> itself; and the mark goes with the edition', () => {
	for (const [how, ask] of Object.entries(ASKS)) {
		const page = pageWith();
		const { doc, article, text } = page;
		page.engine.installPrintListeners();
		page.edition.enter({}, { studio: true });
		page.edition.count();
		// (a row of links under the article, loaded on demand; a note inside the article, beside its text; a script's own
		// work place and its stylesheet at the end of <body>)
		const under = article.parentElement.appendChild(h(doc, 'nav', { class: 'more' }, 'Related'));
		const inside = article.appendChild(h(doc, 'aside', {}, 'Seen by 12 readers'));
		const place = doc.body.appendChild(h(doc, 'div', { id: 'work-place' }));
		const sheet = article.parentElement.appendChild(h(doc, 'style', {}));
		const standing = page.edition.facts.count;
		ask(page);
		assert.deepEqual([under, inside, place, sheet].map((box) => box.hasAttribute(MARK.off)), [true, true, false, false], how);
		assert.equal(text.hasAttribute(MARK.off), false, 'the text is the edition');
		assert.equal(page.edition.facts.count, standing, `${how}: nothing of the text changed: the count stands`);
		const log = page.edition.log.read();
		assert.deepEqual(log.steps.filter((step) => step.run === log.run && step.name === 'beside').map(({ data }) => data), [{ off: 2 }], `${how}: told once`);
		ask(page);
		assert.equal(page.edition.log.read().steps.filter((step) => step.name === 'beside').length, 1, 'and marked once');
		page.edition.exit();
		assert.deepEqual([under, inside].map((box) => box.hasAttribute(MARK.off)), [false, false], 'the page as it was');
	}
});
