/**
 * picture-count.test.mjs: a count made while a picture of the article was on its way (../lifecycle.js: A COUNT WITHOUT A
 * PICTURE), and the wait for the faces and the pictures together (faces() there).
 *
 * WHAT IS PROVEN
 *   - when count() gives the count that stands and when it makes it anew: once a picture has come, has failed or has gone
 *     from the page that was on its way as the pieces had run or as the settle had ended; not while it is on its way, not
 *     for one the count never went without, and not in another stay; with the pieces once more, which had fitted a
 *     picture they had not seen, and the log says for how many;
 *   - faces(): null where neither a face nor a picture is on its way; both waited for together, under one limit; what it
 *     answers and what the log says of the faces alone, of the pictures alone, and of the two;
 *   - the patient wait: over with whichever of the two has something first, however long that takes; and where that one
 *     has nothing of its own to tell, its answer names what the stay's notes say has come.
 *   Which pictures are on their way, and the wait for them by itself, is pictures-late.test.mjs's; the same of a face
 *   standin-count.test.mjs's; what a limit gave up on given-up.test.mjs's.
 *
 * HOW IT IS MADE UP
 *   lateFaces.mjs makes the page: its text ends with the pictures asked for, each on its way until the test has its file
 *   come or fail, and every one that has no shape makes the page a sheet longer than SHEETS. `runs` and `settles` hold,
 *   for each run of the pieces and each settle, what was missing. The clock is the fake window's.
 *
 * HOW TO CHANGE IT
 *   A new reason to make a count anew is one more line in the first tests. What a patient answer says that had nothing of
 *   its own is at the end of the file.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { pageText } from './fakeDom.mjs';
import { SHEETS, askingForm, pageWith, pictureOf, quiet, timed, watched } from './lateFaces.mjs';

/** The data of the steps of this name in the log's present run, in order. */
const told = (edition, name) => {
	const log = edition.log.read();
	return log.steps.filter((step) => step.run === log.run && step.name === name).map((step) => step.data);
};

/** What the second and every later "enter" of a run says beside what every one says. */
const again = (edition) => told(edition, 'enter').slice(1).map(({ again: faces, pictures }) => ({ faces, pictures }));

// ---------------------------------------------------------------- when the count that stands is made anew

test('where every picture is there the count stands, however often it is asked for, and no layout is asked for because of it', () => {
	const { edition, runs, settles, picture } = pageWith({ pictures: ['chart', 'plan'] });
	picture('chart').there();
	picture('plan').there();
	edition.enter();
	const counted = edition.count();
	for (let more = 0; more < 5; more += 1) assert.equal(edition.count(), counted);
	assert.deepEqual([counted.sheets, runs, settles], [SHEETS, [''], ['']]);
	assert.deepEqual([picture('chart').asked(), picture('plan').asked()], [0, 0]);
	assert.deepEqual([edition.faces(), edition.faces({ patient: true })], [null, null], 'and nothing is waited for');
});

test('a picture that the pieces and the count were made without: while it is on its way the count stands; once its file has come, its shape is known, its file has failed or it is gone from the page, the next call makes it anew, with the pieces once more', () => {
	// ("Once one of them has come, or its file has failed, the next call of count() runs the pieces once more and counts anew.")
	const comes = {
		'its file has come': [(picture) => picture.there(), '', SHEETS],
		'its shape is known': [(picture) => picture.starts(), '', SHEETS],
		'its file has failed: something else stands in its place then': [(picture) => picture.breaks(), 'chart failed', SHEETS + 1],
		'the page has taken the element away': [(picture) => picture.remove(), '', SHEETS],
	};
	for (const [why, [change, missing, sheets]] of Object.entries(comes)) {
		const { edition, runs, settles, picture } = pageWith({ pictures: ['chart'] });
		edition.enter();
		const without = edition.count();
		assert.equal(without.sheets, SHEETS + 1);
		for (let more = 0; more < 3; more += 1) assert.equal(edition.count(), without, 'there is nothing better to go by yet');
		change(picture('chart'));
		const withIt = edition.count();
		assert.notEqual(withIt, without, why);
		assert.equal(withIt.sheets, sheets, why);
		assert.equal(edition.facts.count, withIt, 'the step and the report read the count that stands');
		for (let more = 0; more < 3; more += 1) assert.equal(edition.count(), withIt, why);
		assert.deepEqual([runs, settles], [['chart', missing], ['chart', missing]], `${why}: once, and the pieces before it`);
		assert.deepEqual(again(edition), [{ faces: [], pictures: 1 }], `${why}: and the log says why they ran`);
	}
});

test('a picture that comes in the middle of the count is there as the settle ends, and the pieces measured without it: that count does not stand either', () => {
	// ("the ones on their way when the pieces had run (`away`)": that note alone says so here)
	const page = pageWith({ pictures: ['chart'], during: (run) => { if (run === 1) page.picture('chart').there(); } });
	const { edition, runs, settles } = page;
	edition.enter();
	const first = edition.count();
	const second = edition.count();
	assert.notEqual(second, first);
	assert.equal(edition.count(), second);
	assert.deepEqual([runs, settles], [['chart', ''], ['chart', '']]);
});

test('a picture that came before the count is in no count\'s way: the pieces run once more, the page is settled once, and the count stands', () => {
	const { edition, runs, settles, picture } = pageWith({ pictures: ['chart'] });
	edition.enter();
	picture('chart').there();
	const counted = edition.count();
	assert.equal(counted.sheets, SHEETS);
	for (let more = 0; more < 3; more += 1) assert.equal(edition.count(), counted);
	assert.deepEqual([runs, settles], [['chart', ''], ['']]);
});

test('a picture that the pieces themselves set on its way, a lazy one that prints, is one they were made without: they run once more when it has come', () => {
	// ("the ones on their way when the pieces had run (`away`)", not as they began: "fit/pictures.js switches the pictures it
	//  prints to eager", and until then nobody waits for a lazy one)
	const prints = { id: 'prints', order: 1, find: (ctx) => [...ctx.text.querySelectorAll('img')], apply(picture, ctx) { ctx.ledger.attr(picture, 'loading', 'eager'); } };
	const { edition, runs, settles, picture } = pageWith({ pictures: ['chart'], forms: [prints] });
	picture('chart').setAttribute('loading', 'lazy');
	edition.enter();
	const without = edition.count();
	assert.equal(edition.count(), without);
	assert.notEqual(edition.faces(), null, 'and it is waited for');
	picture('chart').there();
	assert.equal(edition.count().sheets, SHEETS);
	assert.deepEqual([runs, settles], [['chart', ''], ['chart', '']]);
	edition.exit();
	assert.equal(picture('chart').loading, 'lazy');
});

test('a picture that set out after the pieces had run is one the count was made without all the same: that count does not stand once it has come', () => {
	// ("and when the settle had ended (`countedAway`)". A page's own script puts one in while the step is open.)
	const { doc, text, edition, settles } = pageWith();
	edition.enter();
	const late = text.appendChild(pictureOf(doc, 'late'));
	const without = edition.count();
	assert.equal(edition.count(), without);
	late.there();
	const withIt = edition.count();
	assert.notEqual(withIt, without);
	assert.equal(edition.count(), withIt);
	assert.equal(settles.length, 2);
});

test('and the pieces run once more before that count, for they have not fitted that picture', () => {
	// ("Which pictures those were is kept with the stay as the faces are: the ones on their way when the pieces had run
	//  (`away`) and when the settle had ended (`countedAway`). Once one of them has come, or its file has failed, the next
	//  call of count() runs the pieces once more and counts anew: for a picture of either note, since one that set out only
	//  after the pieces had run was fitted by none of them.")
	const { doc, text, edition, runs, picture } = pageWith({ pictures: ['chart'] });
	picture('chart').there();
	edition.enter();
	const late = [pictureOf(doc, 'late'), pictureOf(doc, 'later')].map((one) => text.appendChild(one));
	edition.count();
	late[0].there();
	edition.count();
	assert.equal(runs.length, 2, 'one of the note has come: that is enough');
	assert.deepEqual(again(edition), [{ faces: [], pictures: 1 }], 'the log says why they ran');
	late[1].breaks();
	edition.count();
	assert.deepEqual([runs.length, again(edition).length], [3, 2], 'and once more for a file that failed: something else stands in its place then');
	edition.count();
	assert.equal(runs.length, 3, 'and that count stands');
});

test('a picture of both notes is one picture: the pieces run once for it, and the log counts it once', () => {
	// (on its way when the pieces had run and when the settle had ended, as every picture is that comes after a count)
	const { edition, runs, picture } = pageWith({ pictures: ['chart', 'plan'] });
	edition.enter();
	edition.count();
	picture('chart').there();
	picture('plan').there();
	edition.count();
	assert.deepEqual([runs, again(edition)], [['chart, plan', ''], [{ faces: [], pictures: 2 }]]);
});

test('a picture that set out after the count, and one the page does not show, are none of the count\'s: it stands while they are on their way and when they have come', () => {
	const { doc, text, edition, runs, settles } = pageWith();
	const hidden = text.appendChild(pictureOf(doc, 'hidden', { shown: false }));
	const lazy = text.appendChild(pictureOf(doc, 'lazy', { lazy: true }));
	edition.enter();
	const counted = edition.count();
	const later = text.appendChild(pictureOf(doc, 'later'));
	assert.equal(edition.count(), counted);
	for (const picture of [hidden, lazy, later]) {
		picture.there();
		assert.equal(edition.count(), counted, picture.src);
	}
	assert.deepEqual([runs.length, settles.length], [1, 1]);
});

test('pictures that come one after the other: each makes the count anew, and each of those stands until the next', () => {
	const { edition, runs, settles, picture } = pageWith({ pictures: ['chart', 'plan', 'map'] });
	edition.enter();
	assert.equal(edition.count().sheets, SHEETS + 3);
	picture('plan').there();
	const first = edition.count();
	assert.deepEqual([first.sheets, edition.count() === first], [SHEETS + 2, true], 'one of the three has come: that is enough');
	picture('chart').there();
	picture('map').breaks();
	const last = edition.count();
	assert.deepEqual([last.sheets, edition.count() === last], [SHEETS + 1, true]);
	assert.deepEqual(settles, ['chart, plan, map', 'chart, map', 'map failed']);
	assert.deepEqual(runs, settles);
	assert.deepEqual(again(edition), [{ faces: [], pictures: 1 }, { faces: [], pictures: 2 }], 'every run of the pieces is told, with how many it was for');
});

test('a face and a picture that have come since: the pieces run once more, once for both, and the log names the face and counts the picture; for a face alone it says nothing of pictures', async () => {
	const { edition, runs, settles, face, picture } = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600'], pictures: ['chart'] });
	edition.enter();
	edition.count();
	face('Mono 600').arrive();
	await quiet();
	picture('chart').there();
	assert.equal(edition.count().sheets, SHEETS);
	assert.deepEqual([runs, settles], [['Mono 600, chart', ''], ['Mono 600, chart', '']]);
	assert.deepEqual(again(edition), [{ faces: ['Mono 600 normal'], pictures: 1 }]);
	const alone = pageWith({ pieces: ['Mono 600'], pictures: ['chart'] });
	alone.edition.enter();
	alone.edition.count();
	alone.face('Mono 600').arrive();
	await quiet();
	alone.edition.count();
	assert.deepEqual(Object.keys(told(alone.edition, 'enter')[1]), ['studio', 'changes', 'again']);
});

test('what one stay was counted without says nothing of the next: left, or entered again with other choices, the page has a count of its own that stands', () => {
	const { edition, doc, runs, settles, picture } = pageWith({ pictures: ['chart'] });
	const before = pageText(doc);
	edition.enter();
	edition.count();
	edition.exit();
	assert.equal(pageText(doc), before);
	picture('chart').there();
	assert.equal(edition.count().error, 'not-entered', 'a picture that comes while the edition is off starts no count');
	edition.enter();
	const withIt = edition.count();
	assert.equal(edition.count(), withIt);
	edition.apply({ size: 'l' });
	const larger = edition.count();
	assert.equal(edition.count(), larger);
	assert.deepEqual([runs, settles], [['chart', '', ''], ['chart', '', '']], 'one run and one settle for each stay');
	edition.exit();
	assert.equal(pageText(doc), before);
});

test('the browser\'s own print command with the edition on prints a page counted with the picture that has come', () => {
	const { edition, engine, win, settles, printed, picture } = pageWith({ pictures: ['chart'] });
	engine.installPrintListeners();
	edition.enter({}, { studio: true });
	edition.count();
	picture('chart').there();
	win.dispatchEvent(new win.Event('beforeprint'));
	win.print();
	win.dispatchEvent(new win.Event('afterprint'));
	assert.deepEqual([printed, settles], [[String(SHEETS)], ['chart', '']]);
});

// ---------------------------------------------------------------- the wait for both

test('faces() waits for the pictures of the article as for the faces, under the same limit, and is null where neither is on its way or no edition is on', async () => {
	// ("with the faces, the pictures of the article that are on their way […]. The same wait and the same limit; the answer
	//  says how many were waited for and how many came (`pictures`: { awaited, came }, where any were).")
	const { edition, win, picture } = pageWith({ pictures: ['chart', 'plan'] });
	const pass = timed(win);
	assert.deepEqual([edition.faces(), edition.faces({ patient: true })], [null, null], 'the edition is off');
	edition.enter();
	const wait = edition.faces();
	const kept = watched(wait);
	assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS]);
	await pass(250);
	picture('chart').comes();
	assert.equal(await kept(), false);
	await pass(250);
	picture('plan').fails();
	assert.equal(await kept(), true);
	assert.deepEqual(await wait, { faces: [], waited: 500, late: false, came: [], pictures: { awaited: 2, came: 2 } });
	assert.deepEqual(told(edition, 'faces'), [{ faces: [], late: false, pictures: 2, picturesCame: 2 }]);
	assert.equal(edition.faces(), null);
	edition.exit();
	assert.equal(edition.faces(), null);
	// (at the limit, one of them there)
	const slow = pageWith({ pictures: ['chart', 'plan'] });
	const later = timed(slow.win);
	slow.edition.enter();
	const late = slow.edition.faces();
	slow.picture('plan').comes();
	await later(FACES_LIMIT_MS);
	assert.deepEqual(await late, { faces: [], waited: FACES_LIMIT_MS, late: true, came: [], pictures: { awaited: 2, came: 1 } });
	assert.deepEqual(told(slow.edition, 'faces'), [{ faces: [], late: true, pictures: 2, picturesCame: 1 }]);
});

test('with no picture on its way the answer is the faces\' own, and says nothing of pictures; nor does the log', async () => {
	// ("(the faces' own answer as it is: `pictures` is on it only where pictures were waited for)")
	const { edition, win, face, picture } = pageWith({ pieces: ['Mono 600'], pictures: ['chart'] });
	const pass = timed(win);
	picture('chart').there();
	edition.enter();
	const wait = edition.faces();
	await pass(40);
	face('Mono 600').arrive();
	assert.deepEqual(await wait, { faces: ['Mono 600 normal'], waited: 40, late: false, came: ['Mono 600 normal'] });
	assert.deepEqual(told(edition, 'faces'), [{ faces: ['Mono 600 normal'], late: false }]);
});

test('a face and a picture on their way together: over once both are there; the wait is as long as the longer of the two, and late where either was', async () => {
	// (`waited`, `late` of the two worked out by hand: the face at `ofFace` ms, the picture at `ofPicture`; null: never)
	const limit = FACES_LIMIT_MS;
	for (const [ofFace, ofPicture, waited, late] of [[100, 300, 300, false], [300, 100, 300, false], [100, null, limit, true], [null, 100, limit, true], [null, null, limit, true]]) {
		const { edition, win, face, picture } = pageWith({ pieces: ['Mono 600'], pictures: ['chart'] });
		const pass = timed(win);
		const name = `the face at ${ofFace}, the picture at ${ofPicture}`;
		edition.enter();
		const wait = edition.faces();
		const kept = watched(wait);
		assert.deepEqual(pass.ticking(), [limit, limit], name);
		for (const [at, comes] of [[ofFace, () => face('Mono 600').arrive()], [ofPicture, () => picture('chart').comes()]].filter(([one]) => one !== null).sort(([a], [b]) => a - b)) {
			await pass(at - (win.clock - 1000));
			assert.equal(await kept(), false, name);
			comes();
		}
		if (late) {
			await pass(limit - 1 - (win.clock - 1000));
			assert.equal(await kept(), false, name);
			await pass(1);
		}
		assert.equal(await kept(), true, name);
		const pictures = { awaited: 1, came: ofPicture === null ? 0 : 1 };
		assert.deepEqual(await wait, { faces: ['Mono 600 normal'], waited, late, came: ofFace === null ? [] : ['Mono 600 normal'], pictures }, name);
		assert.deepEqual(told(edition, 'faces'), [{ faces: ['Mono 600 normal'], late, pictures: 1, picturesCame: pictures.came }], `${name}: one step for the one wait`);
		assert.deepEqual([pass.ticking(), picture('chart').listening()], [[], 0], name);
	}
});

test('faces({ patient: true }) ends with whichever of the two has something first, however long that takes, and says what that one had; asked again it waits for the rest', async () => {
	// ("A patient wait ends with whichever of the two has something first."; "(a face that never answers must not keep a
	//  picture's count back, nor the other way round): the caller asks again for the rest")
	const { edition, win, face, picture } = pageWith({ pieces: ['Mono 600'], pictures: ['chart'] });
	const pass = timed(win);
	edition.enter();
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	await pass(3_600_000);
	assert.deepEqual([await kept(), pass.ticking()], [false, []], 'an hour, and no timer that could end it');
	picture('chart').comes();
	assert.equal(await kept(), true);
	assert.deepEqual(await wait, { faces: [], waited: 3_600_000, late: false, came: [], pictures: { awaited: 1, came: 1 } });
	const rest = edition.faces({ patient: true });
	const over = watched(rest);
	await pass(5000);
	assert.equal(await over(), false);
	face('Mono 600').arrive();
	assert.equal(await over(), true);
	assert.deepEqual(await rest, { faces: ['Mono 600 normal'], waited: 5000, late: false, came: ['Mono 600 normal'] });
	assert.deepEqual(told(edition, 'faces'), [{ faces: [], late: false, came: 0, pictures: 1, picturesCame: 1 }, { faces: ['Mono 600 normal'], late: false, came: 1 }]);
	// (the other way round: the picture never answers)
	const other = pageWith({ pieces: ['Mono 600'], pictures: ['chart'] });
	other.edition.enter();
	const first = other.edition.faces({ patient: true });
	other.face('Mono 600').arrive();
	assert.deepEqual((await first).came, ['Mono 600 normal']);
	assert.equal('pictures' in (await first), false, 'the faces\' answer: nothing is said of the picture that did not come');
	assert.notEqual(other.edition.faces({ patient: true }), null, 'which is waited for still');
});

test('faces({ patient: true }) ends a limit after the first picture that comes, whatever is still on its way', async () => {
	const { edition, win, picture } = pageWith({ pictures: ['chart', 'plan', 'map'] });
	const pass = timed(win);
	edition.enter();
	const wait = edition.faces({ patient: true });
	const kept = watched(wait);
	await pass(7000);
	picture('map').comes();
	await pass(FACES_LIMIT_MS - 1);
	picture('chart').fails();
	assert.equal(await kept(), false);
	await pass(1);
	assert.equal(await kept(), true);
	assert.deepEqual(await wait, { faces: [], waited: 7000 + FACES_LIMIT_MS, late: true, came: [], pictures: { awaited: 3, came: 2 } });
	const rest = watched(edition.faces({ patient: true }));
	assert.equal(await rest(), false);
	picture('plan').comes();
	assert.equal(await rest(), true);
});

test('and a picture that came is told, though a face of the page fails before that wait is over: its count is due', async () => {
	// ("A patient wait ends with whichever of the two has something first."; "it is the answer of whichever of the two had
	//  something first […]: the caller asks again for the rest")
	const { edition, win, face, picture } = pageWith({ pieces: ['Mono 600'], pictures: ['chart', 'plan'] });
	const pass = timed(win);
	edition.enter();
	edition.count();
	const told = [];
	/** What the options step does: it asks again after each answer, whatever that says. */
	const listen = () => {
		const wait = edition.faces({ patient: true });
		if (wait) wait.then((answer) => { told.push(answer.came.length + (answer.pictures ? answer.pictures.came : 0)); listen(); });
	};
	listen();
	picture('chart').comes();
	await pass(100);
	face('Mono 600').fail();
	await pass(60_000);
	assert.equal(Math.max(...told), 1, 'the picture that came, by one answer or another');
});

test('an answer with nothing come of its own names what the stay\'s notes say has come, faces and pictures each once, and asks for one count; one that has something is left as it is', async () => {
	// ("So an answer with nothing come is completed with what has come since the stay's notes were taken.")
	const sample = async (happens, { off = false } = {}) => {
		const page = pageWith({ pieces: ['Mono 600'], settle: ['Mono 600', 'Sans 700', 'Serif 400'], pictures: ['chart', 'plan', 'map'] });
		const pass = timed(page.win);
		page.edition.enter();
		page.edition.count();
		const wait = page.edition.faces({ patient: true });
		if (off) page.edition.exit();
		happens(page);
		await pass(40);
		page.face('Serif 400').fail();
		await pass(FACES_LIMIT_MS);
		return { ...page, pass, answer: await wait };
	};
	// (nothing has come: the face that failed is all there is to tell of, and no count is due)
	const nothing = await sample(() => {});
	// (its wait goes on, since the others are on their way: it ends a limit after the failure)
	assert.deepEqual([nothing.answer.came, 'pictures' in nothing.answer, nothing.answer.late], [[], false, true]);
	assert.equal(nothing.edition.count(), nothing.edition.facts.count, 'the count stands');
	// (a picture that came without a word of its own: its shape, for which no event is sent)
	const shape = await sample(({ picture }) => picture('chart').starts());
	assert.deepEqual([shape.answer.came, shape.answer.pictures], [[], { awaited: 1, came: 1 }]);
	assert.deepEqual(told(shape.edition, 'faces').at(-1), { faces: ['Mono 600 normal', 'Sans 700 normal', 'Serif 400 normal'], late: true, came: 0, pictures: 1, picturesCame: 1 }, 'and the log says the same');
	assert.equal(shape.edition.count().sheets, SHEETS + 5, 'the count that is due has it: three faces and two pictures are missing still');
	// (with something of its own the answer is what it was: what else has come, the caller hears of by asking again)
	const own = await sample(({ face, picture }) => { picture('chart').starts(); face('Mono 600').arrive(); });
	assert.deepEqual([own.answer.came, 'pictures' in own.answer], [['Mono 600 normal'], false]);
	// (the edition taken off meanwhile: there is no stay, no note and nothing to complete)
	const gone = await sample(({ picture }) => picture('chart').starts(), { off: true });
	assert.deepEqual([gone.answer.came, 'pictures' in gone.answer], [[], false]);
});

test('a face that came is named by an answer that had nothing of its own, whichever of the stay\'s two notes it stands in, and once where it stands in both', async () => {
	// ("A patient wait is the wait of the faces and the wait of the pictures, and its answer is that of whichever ends first.
	//  One that ends with nothing come […] says so while the other may have had an arrival and still waits out its time for
	//  the rest". Here it is what ready() makes that ends with nothing: its file fails, the faces' wait running still)
	const mono = ({ face }) => face('Mono 600').arrive();
	const cases = {
		'the pieces alone went without it: it came in the middle of the count': { needs: { pieces: ['Mono 600'], settle: ['Sans 700'] }, under: mono, after: () => {} },
		'the count alone did': { needs: { settle: ['Mono 600', 'Sans 700'] }, under: () => {}, after: mono },
		'both did': { needs: { pieces: ['Mono 600'], settle: ['Mono 600', 'Sans 700'] }, under: () => {}, after: mono },
	};
	for (const [who, { needs, under, after }] of Object.entries(cases)) {
		let fail = null;
		const brand = { id: 'brand', order: 2, ready: () => new Promise((resolve, reject) => { fail = () => reject(new Error('no such file')); }), apply() {} };
		const page = pageWith({ ...needs, furniture: [brand], during: () => under(page) });
		const { edition, win } = page;
		const pass = timed(win);
		edition.ready();
		await quiet();
		edition.enter();
		const without = edition.count();
		const wait = edition.faces({ patient: true });
		after(page);
		await pass(40);
		fail();
		const { came, pieces, pictures } = await wait;
		assert.deepEqual([came, pieces, pictures], [['Mono 600 normal'], 0, undefined], who);
		assert.notEqual(edition.count(), without, `${who}: and a count is due`);
	}
});

test('what the choices ask for is waited for first, then the pictures of the page dressed with it', async () => {
	const { form, make } = askingForm();
	const { edition, runs, picture } = pageWith({ pictures: ['chart'], forms: [form] });
	edition.enter({ docs: 'first' }, { studio: true });
	const kept = watched(edition.faces());
	assert.deepEqual([await kept(), picture('chart').listening()], [false, 0]);
	make();
	assert.deepEqual([await kept(), picture('chart').listening(), runs.length], [false, 2, 2], 'dressed again, and its picture on its way still');
	picture('chart').comes();
	assert.equal(await kept(), true);
});
