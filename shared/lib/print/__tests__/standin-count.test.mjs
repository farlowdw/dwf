/**
 * standin-count.test.mjs: a count made while a face of the page's type (a font file) was on its way
 * (../lifecycle.js: A COUNT IN A STAND-IN), and the wait that has no end before a file has come (faces({ patient:
 * true }) there, `limit: null` with `arrival` in ../faces.js, and the handle of ../index.js that hands it on).
 *
 * WHAT IS PROVEN
 *   - when count() gives the count that stands and when it makes it anew: exactly once a face has COME (its own
 *     promise says so) that was on its way as the pieces had run or as the settle had ended. Not while it is on
 *     its way, not because the browser's list no longer shows it there, not for one whose file failed, that came
 *     before the count or was called for after it, not where there was none, and not in another stay;
 *   - what that costs: the settle once more, and the pieces only where they had measured in the stand-in;
 *   - that every way to paper takes it: print(), which waits for the faces on their way first and counts once, and
 *     the browser's own print command with the edition on;
 *   - that the patient wait is ended by the faces alone, whatever the clock says, and after what the choices
 *     asked for; that it ends a limit after the first file; and that the plain one still ends at its limit;
 *   - what the report says after the pieces ran twice: the codes of one run, and every step that led to it.
 *
 * HOW IT IS MADE UP
 *   lateFaces.mjs makes the page: pageWith() lays nothing out, its pieces and its settle say which faces they need, a
 *   face that is needed is on its way until the test has it arrive or fail, and every face that is not there makes the
 *   page a sheet longer than SHEETS. `runs` and `settles` hold, for each run of the pieces and each settle, the faces
 *   that were missing. The clock and the timers are the fake window's: nothing here waits. A face has come once its
 *   promise has told everyone who listens, which is a moment after the test had it arrive: comes() waits for that.
 *
 * HOW TO CHANGE IT
 *   A new reason to make a count anew, or to let it stand, is one more test beside the first ones, with what it
 *   costs in `runs` and `settles`. The dialog's side of it is components/PrintEdition/__tests__/studioLateFaces.test.mjs,
 *   the settle's (no notes of such a settle) standin-notes.test.mjs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { CODE_PLACE } from '../forms/frame.js';
import { createHandle } from '../index.js';
import { codeTo } from '../qr/address.js';
import mark from '../qr/mark.js';
import { pageText } from './fakeDom.mjs';
import { LISTENED, SHEETS, askingForm, faceOf, pageWith, quiet, timed, watched } from './lateFaces.mjs';

/** The issues a page's log holds, as their codes. */
const issuesOf = (edition) => edition.log.read().issues.map((issue) => issue.code);

/** The steps of the log's present run, by name. */
const stepsOf = (edition) => {
	const log = edition.log.read();
	return log.steps.filter((step) => step.run === log.run);
};

/** The timers of a window that still run, as how many ms each was set for. */
const running = (win) => win.timers.filter((timer) => timer.run).map((timer) => timer.ms);

/** The face's file comes, and everyone who listens for it has heard. */
const comes = async (face) => {
	face.arrive();
	await quiet();
};

// ---------------------------------------------------------------- when the count that stands is made anew

test('where no face was on its way the count stands, however often it is asked for, and the browser is not asked about its faces for it', () => {
	const { edition, runs, settles, listed } = pageWith();
	edition.enter();
	const counted = edition.count();
	listed();
	for (let again = 0; again < 5; again += 1) assert.equal(edition.count(), counted);
	assert.deepEqual([runs, settles], [[''], ['']]);
	assert.equal(listed(), 0, 'a count that stands costs nothing');
	assert.equal(counted.sheets, SHEETS);
});

test('a face that only the count needed: while it is on its way the count stands; once it has come the next call makes it anew, asked for afresh or not, without the pieces; and that one stands', async () => {
	const { edition, runs, settles, face } = pageWith({ settle: ['Mono 600'] });
	edition.enter();
	const standIn = edition.count();
	assert.equal(standIn.sheets, SHEETS + 1);
	for (let again = 0; again < 3; again += 1) assert.equal(edition.count(), standIn, 'there is nothing better to go by yet');
	await comes(face('Mono 600'));
	const inFace = edition.count();
	assert.equal(inFace.sheets, SHEETS);
	for (let again = 0; again < 3; again += 1) assert.equal(edition.count(), inFace);
	assert.deepEqual(settles, ['Mono 600', ''], 'one settle more');
	assert.deepEqual(runs, [''], 'no piece had gone by the stand-in: none is run again');
	assert.equal(edition.facts.count, inFace, 'the step and the report read the count that stands');
	assert.equal(edition.measured.sheets, SHEETS);
});

test('a face the pieces had measured without: the count is made anew once it has come, with the pieces once more before the settle', async () => {
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'] });
	edition.enter();
	const standIn = edition.count();
	assert.equal(edition.count(), standIn);
	await comes(face('Mono 600'));
	const inFace = edition.count();
	assert.deepEqual([standIn.sheets, inFace.sheets], [SHEETS + 1, SHEETS]);
	assert.equal(edition.count(), inFace);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['', '']]);
});

test('each of the two notes is enough: where the browser cannot list its faces as the pieces end, or as the settle ends, a face that the other one named has the count made anew', async () => {
	// ("the ones on their way when the pieces had run (`standIns`: the pieces measured them) and when the settle had ended
	//  (`countedIn`: the settle did). Once one of them has come, the count that stands is no count of the page as it prints")
	for (const [deaf, again] of [['as the settle ends', ['Mono 600', '']], ['as the pieces end', ['Mono 600']]]) {
		let settling = false;
		const { doc, edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], during: () => { settling = true; } });
		const { forEach } = doc.fonts;
		doc.fonts.forEach = (visit) => {
			if (settling === (deaf === 'as the settle ends')) throw new Error('no faces to list');
			forEach(visit);
		};
		edition.enter();
		const standIn = edition.count();
		assert.equal(edition.count(), standIn, deaf);
		doc.fonts.forEach = forEach;
		await comes(face('Mono 600'));
		const inFace = edition.count();
		assert.notEqual(inFace, standIn, deaf);
		assert.equal(edition.count(), inFace, deaf);
		assert.deepEqual([runs, settles.length], [again, 2], `${deaf}: the pieces run again only where it was they who are known to have gone without it`);
	}
});

test('a face that the browser\'s list no longer shows on its way has not come for that: made anew by a change of the rules, or let go because no layout calls for it, it leaves the count and the pieces alone', async () => {
	// ("COME, not merely no longer on its way (cameOf): the face's own promise has said so since it was noted")
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter();
	const standIn = edition.count();
	for (const status of ['unloaded', 'error', 'loading', 'unloaded']) {
		face('Mono 600').status = status;
		await quiet();
		assert.equal(edition.count(), standIn, `the list says '${status}'`);
	}
	assert.deepEqual([runs, settles], [['Mono 600'], ['Mono 600']], 'a print of a long page would have waited for each of those counts');
	await comes(face('Mono 600'));
	assert.notEqual(edition.count(), standIn, 'its file came all the same, and that is heard');
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['Mono 600', '']]);
});

test('a face that has come is known to have come while the browser makes every face of its list anew: the sheets go down first, and the pieces run once more all the same', async () => {
	// ("a count that began by taking the preview's layout away found none, took the faces that had come for not come,
	//  left the pieces as the stand-ins had them", faces.js)
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	const mono = face('Mono 600');
	const said = [];
	edition.enter({}, { studio: true });
	edition.taking({
		wants: () => false,
		take: () => false,
		down() {
			said.push(mono.status);
			mono.status = 'unloaded';
		},
	});
	const standIn = edition.count();
	await comes(mono);
	// (a layout that calls for a face whose file has come gives it its state back)
	mono.need = () => {
		mono.status = 'loaded';
		return true;
	};
	const inFace = edition.count();
	assert.deepEqual(said, ['loaded'], 'the list was made anew as the count began');
	assert.deepEqual([standIn.sheets, inFace.sheets], [SHEETS + 1, SHEETS]);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['Mono 600', '']]);
	assert.equal(edition.count(), inFace);
});

test('a face that comes in the middle of the count: the settle has it at its end, the pieces measured without it, so that count does not stand either', async () => {
	// (it is the pieces' own note, `standIns`, that says so: the settle had the face)
	const page = pageWith({ pieces: ['Mono 600'], during: (run) => { if (run === 1) page.face('Mono 600').arrive(); } });
	const { edition, runs, settles } = page;
	edition.enter();
	const first = edition.count();
	await quiet();
	const second = edition.count();
	assert.notEqual(second, first);
	assert.equal(edition.count(), second);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['', '']]);
});

test('a face that the count itself calls for, and that was not on its way as the settle began, is one it was made without', async () => {
	// (Asked about before the settle, such a face would be missed: it is the settle's own layout that puts it on its way.)
	const { edition, settles, face } = pageWith({ settle: ['Mono 600'] });
	edition.enter();
	assert.equal(face('Mono 600').status, 'unloaded', 'nothing has asked for it as the count begins');
	const standIn = edition.count();
	assert.equal(face('Mono 600').status, 'loading');
	await comes(face('Mono 600'));
	assert.notEqual(edition.count(), standIn);
	assert.equal(settles.length, 2);
});

test('a face that came before the count is in no count\'s way: the pieces run once more, the page is settled once, and the count stands', async () => {
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter();
	await comes(face('Mono 600'));
	const counted = edition.count();
	assert.equal(counted.sheets, SHEETS);
	for (let again = 0; again < 3; again += 1) assert.equal(edition.count(), counted);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['']]);
});

test('a face called for after the count, by a part of the page or by another script, is none of the count\'s: the count stands while it is on its way and when it has come', async () => {
	const { edition, doc, settles, listed } = pageWith({ settle: ['Mono 600'] });
	edition.enter();
	const standIn = edition.count();
	const other = faceOf('Serif 400');
	const { forEach } = doc.fonts;
	doc.fonts = { forEach(visit) { forEach(visit); visit(other); } };
	other.need();
	listed();
	assert.equal(edition.count(), standIn, 'on its way since the count: not one the count was made without');
	await comes(other);
	assert.equal(edition.count(), standIn, 'come, and still none of the count\'s');
	assert.equal(settles.length, 1);
	assert.equal(listed(), 0, 'nor is the browser asked for its list: what the count was made without was noted with it');
});

test('a face whose file fails never comes: the stand-in is the page\'s type, the count made in it stands, and no piece runs again', async () => {
	// ("A face whose file failed never comes: its stand-in is what prints, and what was measured in it stands.")
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter();
	const standIn = edition.count();
	face('Mono 600').fail();
	await quiet();
	for (let again = 0; again < 3; again += 1) assert.equal(edition.count(), standIn);
	assert.deepEqual([runs, settles], [['Mono 600'], ['Mono 600']], 'nothing was made anew for nothing');
	assert.deepEqual(issuesOf(edition), []);
	// (nor does a failure before the count have the pieces run twice)
	const early = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	early.edition.enter();
	early.face('Mono 600').fail();
	await quiet();
	early.edition.count();
	assert.deepEqual([early.runs, early.settles], [['Mono 600'], ['Mono 600']]);
});

test('two faces that come one after the other: the first makes the count anew, that one stands while the second is on its way, and the second makes it anew once more', async () => {
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Sans 700', 'Mono 600'] });
	edition.enter();
	assert.equal(edition.count().sheets, SHEETS + 2);
	await comes(face('Sans 700'));
	const between = edition.count();
	assert.equal(between.sheets, SHEETS + 1, 'one of the two has come: that is enough');
	for (let again = 0; again < 3; again += 1) assert.equal(edition.count(), between);
	assert.deepEqual(runs, ['Mono 600'], 'the one that came was no piece\'s');
	await comes(face('Mono 600'));
	const last = edition.count();
	assert.equal(last.sheets, SHEETS);
	assert.equal(edition.count(), last);
	assert.deepEqual(settles, ['Sans 700, Mono 600', 'Mono 600', '']);
	assert.deepEqual(runs, ['Mono 600', ''], 'and this one was');
});

test('a face that came is seen though another has set out since: as many are on their way as before, and not the same', async () => {
	const { edition, doc, settles, face } = pageWith({ settle: ['Mono 600'] });
	edition.enter();
	const standIn = edition.count();
	const other = faceOf('Serif 400');
	const { forEach } = doc.fonts;
	doc.fonts = { forEach(visit) { forEach(visit); visit(other); } };
	other.need();
	await comes(face('Mono 600'));
	const anew = edition.count();
	assert.notEqual(anew, standIn);
	assert.equal(anew.sheets, SHEETS);
	assert.equal(edition.count(), anew);
	await comes(other);
	assert.notEqual(edition.count(), anew, 'on its way as the second count ended: that one was made without it');
	assert.equal(settles.length, 3);
});

test('a count that broke while a face was on its way is made anew as well once the face has come', async () => {
	const page = pageWith({ settle: ['Mono 600'], during: (run) => { if (run === 1) throw new Error('no layout'); } });
	const { edition, settles, face } = page;
	edition.enter();
	const broken = edition.count();
	assert.equal(broken.error, 'failed:settle');
	assert.equal(edition.count(), broken);
	await comes(face('Mono 600'));
	assert.equal(edition.count().sheets, SHEETS);
	assert.equal(settles.length, 2);
	assert.deepEqual(issuesOf(edition), ['failed:settle'], 'the first one alone: no word of another number of sheets, there was none');
});

test('what one stay was counted without says nothing of the next: left and entered again, or entered again with other choices, the page has a count of its own that stands', async () => {
	const { edition, doc, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	const before = pageText(doc);
	edition.enter();
	const standIn = edition.count();
	edition.exit();
	assert.equal(pageText(doc), before);
	assert.equal(edition.count().error, 'not-entered');
	await comes(face('Mono 600'));
	assert.equal(edition.count().error, 'not-entered', 'a face that comes while the edition is off starts no count');
	edition.enter();
	const inFace = edition.count();
	assert.notEqual(inFace, standIn);
	assert.equal(edition.count(), inFace);
	edition.apply({ size: 'l' });
	const larger = edition.count();
	assert.equal(edition.count(), larger);
	assert.deepEqual([runs, settles], [['Mono 600', '', ''], ['Mono 600', '', '']], 'one run and one settle for each stay');
	edition.exit();
	assert.equal(pageText(doc), before);
});

test('count({ fresh: true }) in a stand-in is one more count in the stand-in, and what came is still seen after it', async () => {
	const { edition, runs, settles, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter();
	edition.count();
	const afresh = edition.count({ fresh: true });
	assert.equal(afresh.sheets, SHEETS + 1);
	assert.equal(edition.count(), afresh, 'that one stands');
	await comes(face('Mono 600'));
	assert.equal(edition.count().sheets, SHEETS);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['Mono 600', 'Mono 600', '']]);
});

test('two faces of one name, as a family whose letters come in two files has them: once one has come the count is made anew, and once more when the other has', async () => {
	const { edition, doc, settles } = pageWith();
	const [latin, greek] = [faceOf('Mono 600'), faceOf('Mono 600')];
	doc.fonts = { forEach: (visit) => [latin, greek].forEach(visit) };
	latin.need();
	greek.need();
	edition.enter();
	const standIn = edition.count();
	await comes(latin);
	const between = edition.count();
	assert.notEqual(between, standIn, 'a face has come that the count was made without');
	assert.equal(settles.length, 2);
	assert.equal(edition.count(), between, 'the other of that name is on its way still: that one stands');
	await comes(greek);
	const last = edition.count();
	assert.notEqual(last, between);
	assert.equal(edition.count(), last);
	assert.equal(settles.length, 3);
});

// ---------------------------------------------------------------- every way to paper takes it

test('print() after a count in a stand-in waits for the face and prints a page counted anew, once; and a second print of the same page waits for nothing and counts nothing more', async () => {
	// ("then the faces that are on their way (with their limit: a print asked for while a file was on its way was
	//  counted in the stand-in and, the file there a moment later, laid out by the browser in the face)")
	const { edition, win, runs, settles, printed, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter();
	edition.count();
	const print = edition.print();
	const done = watched(print);
	assert.equal(await done(), false);
	assert.equal(edition.print(), print, 'a second press while it waits is the same print');
	assert.deepEqual([printed, settles.length], [[], 1], 'nothing is printed, and nothing counted, while the file is on its way');
	win.clock += 40;
	face('Mono 600').arrive();
	await print;
	assert.deepEqual(printed, [String(SHEETS)], 'the entry names the sheet of the page as it prints');
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['Mono 600', '']], 'one count, with the pieces that had measured the stand-in');
	assert.equal(edition.print(), undefined, 'at once: nothing is waited for');
	assert.equal(win.printed, 2);
	assert.equal(settles.length, 2);
	assert.deepEqual(stepsOf(edition).filter((step) => step.name === 'faces').map((step) => step.data), [{ faces: ['Mono 600 normal'], late: false }]);
});

test('print() waits for a face no longer than the limit, and listens for a file that came under its count no longer than a fifth of a second: the page is printed as it was counted, and not counted again', async () => {
	// ("where the settle ended with something on its way, print() lets the thread go and asks whether any of it has come,
	//  HEAR_ASKS times, HEAR_EVERY_MS apart"; what comes then is print-rounds.test.mjs's)
	const { edition, win, runs, settles, printed, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	const pass = timed(win);
	edition.enter();
	edition.count();
	const over = watched(edition.print());
	assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS]);
	await pass(FACES_LIMIT_MS + LISTENED - 1);
	assert.deepEqual([await over(), printed], [false, []]);
	await pass(1);
	assert.equal(await over(), true);
	assert.deepEqual(printed, [String(SHEETS + 1)], 'nothing has come that it was made without: the count stands, and the stand-in is what prints');
	assert.deepEqual([runs, settles, pass.ticking()], [['Mono 600'], ['Mono 600'], []]);
	// (the file comes after all: the next print is of the page in its face, at once)
	await comes(face('Mono 600'));
	assert.equal(edition.print(), undefined);
	assert.deepEqual(printed, [String(SHEETS + 1), String(SHEETS)]);
	assert.equal(settles.length, 2);
	// (a file that fails while the print waits ends the wait, and has nothing counted anew)
	const other = pageWith({ settle: ['Mono 600'] });
	const later = timed(other.win);
	other.edition.enter();
	other.edition.count();
	const waits = watched(other.edition.print());
	await later(100);
	other.face('Mono 600').fail();
	await later(LISTENED);
	assert.equal(await waits(), true, 'the print goes out, the limit not waited for');
	assert.deepEqual([other.printed, other.settles.length, later.ticking()], [[String(SHEETS + 1)], 1, []]);
});

test('print() of a page that was never counted, asked for while a face is on its way, counts it once, after the wait; left meanwhile it prints nothing', async () => {
	const { edition, runs, settles, printed, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter();
	const print = edition.print();
	await quiet();
	assert.deepEqual([settles, printed], [[], []]);
	face('Mono 600').arrive();
	await print;
	assert.deepEqual([runs, settles, printed], [['Mono 600', ''], [''], [String(SHEETS)]]);
	const left = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	left.edition.enter();
	const calledOff = left.edition.print();
	left.edition.exit();
	left.face('Mono 600').arrive();
	await calledOff;
	assert.deepEqual([left.settles, left.printed], [[], []]);
	assert.equal(left.edition.entered, false);
	// (entered afresh since: that print was called off as well, and the new stay counts nothing for it)
	const anew = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	anew.edition.enter();
	const older = anew.edition.print();
	anew.edition.exit();
	anew.edition.enter();
	anew.face('Mono 600').arrive();
	await older;
	assert.deepEqual([anew.settles, anew.printed], [[], []]);
});

test('the browser\'s own print command with the edition on prints a page counted anew, and leaves no layout up for the preview', async () => {
	const { edition, engine, win, settles, shows, printed, face } = pageWith({ settle: ['Mono 600'] });
	engine.installPrintListeners();
	edition.enter({}, { studio: true });
	edition.taking({ wants: () => true, take: () => false, down() {} });
	edition.count();
	await comes(face('Mono 600'));
	win.dispatchEvent(new win.Event('beforeprint'));
	win.print();
	win.dispatchEvent(new win.Event('afterprint'));
	assert.deepEqual(printed, [String(SHEETS)]);
	assert.equal(settles.length, 2);
	assert.deepEqual(shows, [true, false], 'the step\'s own count left its layout up for the preview, the one for the print none');
	assert.equal(edition.entered, true, 'the options step is still open');
});

test('a face that is there already as the browser says that it prints, its promise not heard yet: the page is counted anew, in the face it is laid out in', async () => {
	// ("A face is there for a layout from the moment its own status reads 'loaded', and its promise is heard a little
	//  later […] So a note and an answer look at the held faces first", faces.js)
	const { edition, engine, win, runs, settles, printed, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	engine.installPrintListeners();
	edition.enter({}, { studio: true });
	edition.count();
	face('Mono 600').arrive();
	// (in the same go: no promise has told anyone yet)
	win.dispatchEvent(new win.Event('beforeprint'));
	win.print();
	win.dispatchEvent(new win.Event('afterprint'));
	assert.deepEqual(printed, [String(SHEETS)]);
	assert.deepEqual([runs, settles], [['Mono 600', ''], ['Mono 600', '']], 'with the pieces that had measured the stand-in');
	await quiet();
	edition.count();
	assert.equal(settles.length, 2, 'and that count stands once the promise is heard');
});

test('a print command that came before the faces leaves a count that the options step does not take for its own once they are there', async () => {
	const { edition, engine, win, settles, face } = pageWith({ settle: ['Mono 600'] });
	engine.installPrintListeners();
	edition.enter({}, { studio: true });
	win.dispatchEvent(new win.Event('beforeprint'));
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.facts.count.sheets, SHEETS + 1, 'the print could not wait');
	await comes(face('Mono 600'));
	assert.equal(edition.count().sheets, SHEETS, 'the step\'s own count, not asked for afresh');
	assert.equal(settles.length, 2);
});

// ---------------------------------------------------------------- the patient wait

test('faces({ patient: true }) is null where nothing is on its way, before a stay, in one and after it, and sets no timer', () => {
	const { edition, win } = pageWith();
	/** Asked for here: the answer, and how many timers it set (exit sets one of its own). */
	const asked = () => {
		const before = win.timers.length;
		return [edition.faces({ patient: true }), win.timers.length - before];
	};
	assert.deepEqual(asked(), [null, 0], 'no edition on the page: nothing asks for a face');
	edition.enter();
	assert.deepEqual(asked(), [null, 0]);
	edition.count();
	assert.deepEqual(asked(), [null, 0], 'after a count: which is where the options step\'s waits end');
	edition.exit();
	assert.deepEqual(asked(), [null, 0]);
});

test('with no edition on the page a face on its way is nobody\'s wait: neither of the two waits begins, the browser is not asked about its faces, and print() hands it the page in the same go', () => {
	// ("what a count should wait for: null where there is nothing": with no edition on there is no count, and a page of the
	//  site has font files on their way as any page has)
	const { edition, win, face, listed, printed } = pageWith({ pieces: ['Mono 600'] });
	const nobodyWaits = (when) => {
		const timers = win.timers.length;
		listed();
		assert.deepEqual([edition.faces(), edition.faces({ patient: true })], [null, null], when);
		const before = printed.length;
		assert.equal(edition.print(), undefined, when);
		assert.deepEqual([printed.slice(before), listed(), win.timers.length - timers], [[null], 0, 0], `${when}: printed once, with nothing of the edition on it`);
	};
	face('Mono 600').need();
	assert.equal(face('Mono 600').status, 'loading');
	nobodyWaits('before a stay');
	edition.enter();
	edition.exit();
	nobodyWaits('after one');
});

test('faces({ patient: true }) is ended by the faces and by nothing else, however long the first takes; once every one has come or failed it is over at once, and the log says how many came', async () => {
	// ("faces({ patient: true }) has none until a file has come")
	const { edition, win, face } = pageWith({ pieces: ['Mono 600', 'Sans 700'] });
	edition.enter();
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	assert.deepEqual(win.timers, [], 'no timer that could end it');
	win.clock += 1000 * FACES_LIMIT_MS;
	win.runTimers();
	assert.equal(await kept(), false, 'a thousand times the limit later');
	face('Mono 600').arrive();
	assert.equal(await kept(), false, 'the other is on its way');
	assert.deepEqual(running(win), [FACES_LIMIT_MS], 'and has a limit now');
	win.clock += 40;
	face('Sans 700').fail();
	assert.equal(await kept(), true, 'a file that fails is an arrival too');
	assert.deepEqual(running(win), [], 'which is called off again');
	const waited = 1000 * FACES_LIMIT_MS + 40;
	assert.deepEqual(await wait, { faces: ['Mono 600 normal', 'Sans 700 normal'], waited, late: false, came: ['Mono 600 normal'] });
	const told = stepsOf(edition).filter((step) => step.name === 'faces');
	assert.deepEqual(told.map(({ ms, data }) => ({ ms, data })), [{ ms: waited, data: { faces: ['Mono 600 normal', 'Sans 700 normal'], late: false, came: 1 } }], 'and the log says how long it was');
});

test('faces({ patient: true }) ends a limit after the first file that comes, whatever is still on its way: what has come is shown soon, and asked again it waits for the rest', async () => {
	// ("and ends FACES_LIMIT_MS after the first that does (faces.js, `arrival`)")
	const { edition, win, face } = pageWith({ pieces: ['Mono 600', 'Sans 700'] });
	edition.enter();
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	win.clock += 5000;
	face('Mono 600').arrive();
	assert.equal(await kept(), false);
	win.clock += FACES_LIMIT_MS;
	win.runTimers();
	assert.equal(await kept(), true);
	assert.deepEqual(await wait, { faces: ['Mono 600 normal', 'Sans 700 normal'], waited: 5000 + FACES_LIMIT_MS, late: true, came: ['Mono 600 normal'] });
	const rest = edition.faces({ patient: true });
	const over = watched(rest);
	assert.deepEqual([await over(), running(win)], [false, []], 'a wait of its own, with no end again until a file comes');
	face('Sans 700').arrive();
	assert.equal(await over(), true);
	assert.deepEqual((await rest).came, ['Sans 700 normal']);
	assert.deepEqual(stepsOf(edition).filter((step) => step.name === 'faces').map((step) => step.data), [
		{ faces: ['Mono 600 normal', 'Sans 700 normal'], late: true, came: 1 },
		{ faces: ['Sans 700 normal'], late: false, came: 1 },
	]);
});

test('faces() without it ends at its limit as ever, the face there or not; and the two waits do not end one another', async () => {
	for (const how of [undefined, {}, { patient: false }]) {
		const { edition, win, face } = pageWith({ pieces: ['Mono 600'] });
		edition.enter();
		const plain = edition.faces(how);
		assert.deepEqual(win.timers.map((timer) => timer.ms), [FACES_LIMIT_MS]);
		const patient = watched(edition.faces({ patient: true }));
		win.clock += FACES_LIMIT_MS;
		win.runTimers();
		assert.deepEqual(await plain, { faces: ['Mono 600 normal'], waited: FACES_LIMIT_MS, late: true, came: [] });
		assert.equal(await patient(), false);
		assert.deepEqual(stepsOf(edition).filter((step) => step.name === 'faces').map((step) => step.data), [{ faces: ['Mono 600 normal'], late: true }]);
		face('Mono 600').arrive();
		assert.equal(await patient(), true);
		assert.equal(edition.faces(how), null);
		assert.equal(edition.faces({ patient: true }), null);
	}
});

test('faces({ patient: true }) waits for what the choices ask for first, then for the faces of the page dressed with it, with no limit there either', async () => {
	const { form, make } = askingForm();
	const { edition, win, runs, face } = pageWith({ pieces: ['Mono 600'], forms: [form] });
	edition.enter({ docs: 'first' }, { studio: true });
	const kept = watched(edition.faces({ patient: true }));
	const plain = watched(edition.faces());
	assert.equal(await kept(), false);
	assert.deepEqual(runs, ['Mono 600'], 'not dressed again before it is there');
	make();
	assert.equal(await kept(), false, 'dressed again, and the face of that page still on its way');
	assert.deepEqual(runs, ['Mono 600', 'Mono 600']);
	win.clock += FACES_LIMIT_MS;
	win.runTimers();
	assert.equal(await plain(), true, 'the plain wait ends at its limit');
	win.clock += 1000 * FACES_LIMIT_MS;
	win.runTimers();
	assert.equal(await kept(), false, 'this one does not');
	face('Mono 600').arrive();
	assert.equal(await kept(), true);
});

test('faces({ patient: true }) is not kept by the faces alone while what the choices ask for is on its way', async () => {
	const { form, make } = askingForm();
	const { edition, face } = pageWith({ pieces: ['Mono 600'], forms: [form] });
	edition.enter({ docs: 'first' }, { studio: true });
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	face('Mono 600').arrive();
	assert.equal(await kept(), false);
	make();
	assert.equal(await kept(), true);
	assert.equal(await wait, null, 'and then there is no face to wait for');
});

test('the handle hands on how to wait: a tool that says patient waits for the face, one that says nothing is answered at the limit, and where there is nothing to wait for both are promises of null', async () => {
	const { edition, engine, win, face } = pageWith({ pieces: ['Mono 600'] });
	const handle = createHandle(engine);
	assert.equal(await handle.faces({ patient: true }), null, 'no edition on');
	edition.enter();
	const plain = handle.faces();
	const patient = handle.faces({ patient: true });
	const kept = watched(patient);
	win.clock += FACES_LIMIT_MS;
	win.runTimers();
	assert.equal((await plain).late, true);
	assert.equal(await kept(), false);
	face('Mono 600').arrive();
	assert.deepEqual(await patient, { faces: ['Mono 600 normal'], waited: FACES_LIMIT_MS, late: false, came: ['Mono 600 normal'] });
	assert.equal(await handle.faces(), null);
	engine.setPage(null);
	assert.equal(await handle.faces({ patient: true }), null, 'on a page that does not print');
});

// ---------------------------------------------------------------- what the report says after the pieces ran twice

test('the report\'s number of codes is that of the page: a second run of the pieces does not add its codes to the first one\'s', async () => {
	const cards = { id: 'cards', order: 1, apply: (ctx) => { for (const at of ['a', 'b']) assert.ok(codeTo(ctx, `https://site.test/docs/${at}`, CODE_PLACE, 'x'), 'a code is drawn'); } };
	const { edition, runs, face } = pageWith({ pieces: ['Mono 600'], furniture: [cards, mark] });
	const drawn = { applied: true, made: false, codes: 2, marked: 0 };
	edition.enter({ qr: 'on' });
	assert.deepEqual(edition.facts.steps.mark, drawn);
	await comes(face('Mono 600'));
	edition.count();
	assert.equal(runs.length, 2);
	assert.deepEqual(edition.facts.steps.mark, drawn);
	assert.deepEqual(edition.facts.codes, { codes: 2, marked: 0 });
	// (a page without a code says no number, after the second run as after the first)
	const none = pageWith({ pieces: ['Mono 600'], furniture: [mark] });
	const said = none.edition.enter({ qr: 'on' }).steps.mark;
	await comes(none.face('Mono 600'));
	none.edition.count();
	assert.deepEqual([said, none.edition.facts.steps.mark, none.runs.length], [{ applied: true, made: false }, { applied: true, made: false }, 2]);
});

test('the log after a second run of the pieces: what was waited for before it stays told, once each and in its order, beside the run that stands', async () => {
	const { form, make } = askingForm();
	const { edition, win, face } = pageWith({ pieces: ['Mono 600'], forms: [form] });
	edition.enter({ docs: 'card' }, { studio: true });
	edition.apply({ docs: 'first' });
	const wait = edition.faces();
	win.clock += 300;
	make();
	await quiet();
	win.clock += 25;
	face('Mono 600').arrive();
	await wait;
	edition.count();
	const steps = stepsOf(edition);
	assert.deepEqual(steps.map((step) => step.name), ['enter', 'asked', 'faces', 'forms', 'fit', 'furniture', 'enter', 'settle']);
	assert.deepEqual(steps.find((step) => step.name === 'asked').data, { entered: true });
	assert.equal(steps.find((step) => step.name === 'asked').ms, 300);
	assert.equal(steps.find((step) => step.name === 'faces').ms, 25);
	assert.deepEqual(steps[6].data.again, ['Mono 600 normal'], 'and the second enter says for which face it was');
	assert.deepEqual(issuesOf(edition), [], 'what an older run said was missing is not said again');
	edition.count();
	assert.equal(stepsOf(edition).length, steps.length, 'a count that stands says nothing');
});

test('the log of a page counted in the stand-in first: the run that stands tells one count, the one made with the face, whose pieces it tells of; the older one is gone from it', async () => {
	const { edition, face } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'] });
	edition.enter({}, { studio: true });
	edition.count();
	const settles = () => stepsOf(edition).filter((step) => step.name === 'settle').map((step) => step.data.sheets);
	assert.deepEqual(settles(), [SHEETS + 1]);
	await comes(face('Mono 600'));
	edition.count();
	assert.deepEqual(settles(), [SHEETS]);
	assert.deepEqual(stepsOf(edition).map((step) => step.name), ['enter', 'forms', 'fit', 'furniture', 'enter', 'settle']);
	// (where only the settle had gone by the stand-in no piece runs again and no new run begins: both counts are told, in order)
	const other = pageWith({ settle: ['Mono 600'] });
	other.edition.enter();
	other.edition.count();
	await comes(other.face('Mono 600'));
	other.edition.count();
	assert.deepEqual(stepsOf(other.edition).filter((step) => step.name === 'settle').map((step) => step.data.sheets), [SHEETS + 1, SHEETS]);
});
