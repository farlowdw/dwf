/**
 * given-up.test.mjs: a file that ran a wait to its limit is not waited for a second time (../lifecycle.js: NOT WAITED FOR
 * TWICE), a face by its name and a picture by its element.
 *
 * WHAT IS PROVEN
 *   - what a wait with a limit gave up on, faces() without `patient` and print() alike, no such wait waits for again: not
 *     after a choice, not after the edition was left and entered again, for as long as the page view lasts;
 *   - only that: not a file that came in time, not one a wait was never ended by, not one that only a patient wait has
 *     left behind; a new page view waits afresh;
 *   - a patient wait still hears such a file, and once it has come the count is made anew.
 *   The dialog's side of it is components/PrintEdition/__tests__/studioLateFaces.test.mjs's.
 *
 * HOW IT IS MADE UP
 *   The page and its files are lateFaces.mjs's; the clock is the fake window's and its timers go by it (timed()): how many
 *   timers run says whether anybody waits for the clock.
 *
 * HOW TO CHANGE IT
 *   Another kind of file that a count waits for goes into KINDS, and every test below is of it too.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { LISTENED, SHEETS, faceOf, pageWith, pictureOf, quiet, timed, watched } from './lateFaces.mjs';

/** The kinds of file: a page that goes by one (`page`), what makes it come (`comes`), and what is missing without it. */
const KINDS = Object.freeze([
	{ kind: 'a face', page: { pieces: ['Mono 600'], settle: ['Mono 600'] }, comes: ({ face }) => face('Mono 600').arrive(), missing: 'Mono 600' },
	{ kind: 'a picture', page: { pictures: ['chart'] }, comes: ({ picture }) => picture('chart').comes(), missing: 'chart' },
]);

/** The page of a kind with its edition on, its clock to be moved with pass(). */
function pageOf({ page }) {
	const made = pageWith(page);
	const pass = timed(made.win);
	made.edition.enter({}, { studio: true });
	return { ...made, pass };
}

test('what a wait with a limit gave up on is waited for by no such wait again: not for the next count, not after a choice, not after the edition was left and entered again', async () => {
	// ("what a wait with a limit gave up on is remembered for the page view […], and no such wait waits for it again")
	for (const kind of KINDS) {
		const { edition, pass } = pageOf(kind);
		const wait = edition.faces();
		await pass(FACES_LIMIT_MS);
		assert.equal((await wait).late, true, kind.kind);
		for (const [when, happens] of [
			['asked again', () => {}],
			['after a count', () => edition.count()],
			['after a choice', () => edition.apply({ size: 'l' })],
			['left and entered again', () => { edition.exit(); edition.enter(); }],
		]) {
			happens();
			for (const how of [undefined, {}, { patient: false }]) assert.equal(edition.faces(how), null, `${kind.kind}, ${when}: a count goes on in the same go`);
			assert.deepEqual(pass.ticking().filter((ms) => ms > 100), [], `${kind.kind}, ${when}`);
		}
	}
});

test('a print whose wait ran out gives up in the same way; and one after such a wait runs into no limit again: it listens, as every print does whose count ended with a file on its way, and is out', async () => {
	// ("A file that never answers ran every wait to its limit: each choice in the options step, and each Print"; and a print
	//  that had nothing to wait for "listens as well": a fifth of a second, not the limit)
	for (const kind of KINDS) {
		const { edition, pass, printed, settles } = pageOf(kind);
		const print = watched(edition.print());
		assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS], kind.kind);
		await pass(FACES_LIMIT_MS + LISTENED);
		assert.deepEqual([await print(), printed, edition.faces()], [true, [String(SHEETS + 1)], null], kind.kind);
		const second = watched(edition.print());
		assert.deepEqual(pass.ticking().filter((ms) => ms > LISTENED), [], `${kind.kind}: no limit runs for the second one`);
		await pass(LISTENED - 1);
		assert.deepEqual([await second(), printed.length], [false, 1], kind.kind);
		await pass(1);
		assert.deepEqual([await second(), printed.length, settles.length, pass.ticking()], [true, 2, 1, []], `${kind.kind}: out at the last ask, with the count that stands`);
	}
});

test('a patient wait still waits for it, and once it has come after all the count is made anew', async () => {
	// ("A patient wait still does: when the file comes after all, the count is made anew.")
	for (const kind of KINDS) {
		const page = pageOf(kind);
		const { edition, pass, runs, settles } = page;
		edition.faces();
		await pass(FACES_LIMIT_MS);
		const without = edition.count();
		const kept = watched(edition.faces({ patient: true }));
		await pass(60_000);
		assert.equal(await kept(), false, kind.kind);
		kind.comes(page);
		assert.equal(await kept(), true, kind.kind);
		const withIt = edition.count();
		assert.deepEqual([without.sheets, withIt.sheets], [SHEETS + 1, SHEETS], kind.kind);
		assert.deepEqual([runs, settles], [[kind.missing, ''], [kind.missing, '']], kind.kind);
	}
});

test('a patient wait gives up on nothing: what it leaves on its way at its end, a limit after the first file, the next wait with a limit waits for once', async () => {
	const { edition, win, face, picture } = pageWith({ pieces: ['Mono 600', 'Sans 700'], pictures: ['chart', 'plan'] });
	const pass = timed(win);
	edition.enter();
	// (both ends of it: the faces' and the pictures', each ended by its own first arrival)
	for (const comes of [() => face('Sans 700').arrive(), () => picture('plan').comes()]) {
		const wait = edition.faces({ patient: true });
		comes();
		await pass(FACES_LIMIT_MS);
		assert.equal((await wait).late, true);
	}
	const plain = edition.faces();
	assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS, FACES_LIMIT_MS], 'the face and the picture that are on their way still');
	await pass(FACES_LIMIT_MS);
	assert.deepEqual(await plain, { faces: ['Mono 600 normal'], waited: FACES_LIMIT_MS, late: true, came: [], pictures: { awaited: 1, came: 0 } });
	assert.equal(edition.faces(), null);
});

test('of several files only those that had not come at the limit are given up on; one that sets out later has a wait of its own', async () => {
	const { doc, text, edition, win, face, picture } = pageWith({ pieces: ['Mono 600', 'Sans 700'], pictures: ['chart', 'plan'] });
	const pass = timed(win);
	edition.enter();
	const wait = edition.faces();
	face('Sans 700').arrive();
	picture('plan').comes();
	await pass(FACES_LIMIT_MS);
	assert.deepEqual(await wait, { faces: ['Mono 600 normal', 'Sans 700 normal'], waited: FACES_LIMIT_MS, late: true, came: ['Sans 700 normal'], pictures: { awaited: 2, came: 1 } });
	assert.equal(edition.faces(), null);
	// (the browser makes the faces of a document anew: the one that came is asked for again and is on its way for a moment)
	const { forEach } = doc.fonts;
	const [came, gone, other] = ['Sans 700', 'Mono 600', 'Serif 400'].map(faceOf);
	const listed = [gone];
	doc.fonts = { forEach(visit) { forEach(visit); listed.forEach(visit); } };
	gone.need();
	assert.equal(edition.faces(), null, 'the one given up on is known by its name, whatever object stands for it');
	listed.push(came);
	came.need();
	const again = watched(edition.faces());
	assert.equal(await again(), false, 'the one that came in time was not given up on');
	came.arrive();
	assert.equal(await again(), true, 'and is all that is waited for');
	// (another face, and another picture with the same file)
	listed.push(other);
	other.need();
	const third = watched(edition.faces());
	assert.equal(await third(), false);
	other.arrive();
	assert.equal(await third(), true);
	const twin = text.appendChild(pictureOf(doc, 'chart'));
	const fourth = watched(edition.faces());
	assert.equal(await fourth(), false, 'a picture is known by its element');
	twin.comes();
	assert.equal(await fourth(), true);
});

test('a wait that was over before its limit gives up on nothing, though a file of it failed', async () => {
	const { edition, win, face, picture } = pageWith({ pieces: ['Mono 600'], pictures: ['chart'] });
	const pass = timed(win);
	edition.enter();
	const wait = edition.faces();
	face('Mono 600').fail();
	picture('chart').fails();
	assert.equal((await wait).late, false);
	// (asked for once more, by a page that takes another address for them: on their way again, and waited for)
	face('Mono 600').status = 'loading';
	Object.assign(picture('chart'), { complete: false });
	const next = edition.faces();
	assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS, FACES_LIMIT_MS]);
	await pass(FACES_LIMIT_MS);
	assert.deepEqual((await next).late, true);
});

test('it is forgotten with the page view: the same page, shown again after another, waits for its files afresh', async () => {
	// ("remembered for the page view (`givenUp` […])")
	for (const kind of KINDS) {
		const { engine, edition, pass, printed } = pageOf(kind);
		edition.faces();
		await pass(FACES_LIMIT_MS);
		assert.equal(edition.faces(), null, kind.kind);
		const page = { kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false };
		assert.equal(engine.setPage({ ...page }) === edition, true, 'the same page view');
		assert.equal(edition.faces(), null, kind.kind);
		engine.setPage({ ...page, permalink: '/docs/other' });
		const next = engine.setPage(page);
		assert.equal(next === edition, false, 'another page view');
		await pass(100);
		next.enter();
		const print = next.print();
		assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS], `${kind.kind}: waited for, once`);
		await pass(FACES_LIMIT_MS - 1);
		assert.equal(await watched(print)(), false, kind.kind);
		await pass(1 + LISTENED);
		assert.equal(await watched(print)(), true, kind.kind);
		assert.deepEqual([printed.length, next.faces()], [1, null], kind.kind);
	}
});

test('a file that never answers is told in the log once, by the wait that gave up on it', async () => {
	for (const kind of KINDS) {
		const { edition, pass } = pageOf(kind);
		edition.faces();
		await pass(FACES_LIMIT_MS);
		edition.count();
		edition.faces();
		edition.count({ fresh: true });
		await quiet();
		assert.equal(edition.log.read().steps.filter((step) => step.name === 'faces').length, 1, kind.kind);
	}
});
