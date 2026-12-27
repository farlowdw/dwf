/**
 * page-changed.test.mjs: a part of the page that the site draws late, come while the edition is on (../lifecycle.js: THE
 * PAGE CHANGED UNDER THE EDITION). While the sheets of a count are shown nothing but the page itself changes the height of
 * its text: edition.changed() gives whoever shows the count a promise for that, and the count that follows is of the page
 * as it is.
 *
 * WHAT IS PROVEN
 *   - null where nothing can be told: no ResizeObserver, the edition off;
 *   - one watch for a stay: asked again while it stands, the same promise; a watch asked for under the same count once
 *     that one is over goes by the height that count's sheets had, so a change nobody has counted is told again;
 *   - the height is the text's own, as it is laid out: the same text drawn at another scale, as the preview draws it, tells
 *     nothing;
 *   - kept true once the text is CHANGED_LEAST_PX taller or shorter than when it was asked and has stood still for
 *     CHANGED_STILL_MS, or CHANGED_LIMIT_MS after the first change where it never does; a height that goes back to where it
 *     was, and one that differs by less, tell nothing;
 *   - a change that a face or a picture explains, come since the count, is left to whoever waits for the files for
 *     CHANGED_LIMIT_MS and told only then, and it is none of the stay's CHANGED_MOST words;
 *   - after those only a page at rest is told of: still for CHANGED_REST_MS, twice as long after each further word,
 *     CHANGED_REST_MOST_MS at the most; of one that never rests nothing is told, one timer runs and no limit, and the next
 *     count, a print's too, takes in what the watch saw;
 *   - a count that is made ends the watch with false, and takes a change it had seen into that very count; one that gives
 *     the standing count back leaves the watch as it is, but for a print's, which nobody is shown, and after a print the
 *     page is watched on for whoever asks;
 *   - the count after a word runs the pieces again, once, and the log's `enter` says why;
 *   - the end of the stay (left, or entered again with other choices, or another page) ends the watch with false;
 *   - and in every one of these ends the observer looks at nothing any more and no timer is left.
 *   What the options step makes of it is components/PrintEdition/__tests__/'s.
 *
 * HOW IT IS MADE UP
 *   lateFaces.mjs's page and clock: its text has a box whose height the test changes (tallOf()), and a ResizeObserver hears of
 *   that as a browser's does, as it begins to look too (resizing()). `runs` holds one entry for each run of the pieces.
 *
 * HOW TO CHANGE IT
 *   The numbers are read from lifecycle.js: the first test says within what they have to stay, the others how they are
 *   kept. Another end of a stay goes into ENDS, another state a watch can be in into STATES, and every test of what is left
 *   behind is of it too; another kind of file that explains a change goes into FILES, another way a count is asked for into
 *   COUNTS.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGED_LEAST_PX, CHANGED_LIMIT_MS, CHANGED_MOST, CHANGED_REST_MOST_MS, CHANGED_REST_MS, CHANGED_STILL_MS } from '../lifecycle.js';
import { SHEETS, pageWith, pictureOf, quiet, resizing, tallOf, timed, watched } from './lateFaces.mjs';

const OTHER = Object.freeze({ kind: 'doc', permalink: '/docs/other', title: 'Other', pluginId: 'default', unlisted: false });

/**
 * A page whose text is 1000 px high, with the options step's edition on and counted, and a browser that tells of boxes.
 * `settles(page)`: what happens in the middle of that first count's settle; the rest is pageWith()'s.
 */
function pageTall({ settles = () => {}, ...options } = {}) {
	const page = pageWith({ ...options, during: (run) => { if (run === 1) settles(page); } });
	const boxes = resizing(page.win);
	const box = tallOf(page.text, 1000);
	const pass = timed(page.win);
	page.engine.installPrintListeners();
	page.edition.enter({}, { studio: true });
	page.edition.count();
	return { ...page, box, pass, /** What is left of a watch: how much is looked at, and the timers that run. */ left: () => [boxes.watching(), pass.ticking()] };
}

/** The data of the log's `enter` steps after the first of its present run: why the pieces ran again. */
const again = (edition) => {
	const log = edition.log.read();
	return log.steps.filter((step) => step.run === log.run && step.name === 'enter').slice(1).map(({ data }) => ({ faces: data.again, pictures: data.pictures, made: data.made, changed: data.changed }));
};

/** Every way a count is asked for: the step's, afresh and not, one nobody is shown, the step's Print, and the browser's own print command. */
const COUNTS = Object.freeze({
	'as ever': ({ edition }) => { edition.count(); },
	afresh: ({ edition }) => { edition.count({ fresh: true }); },
	'shown to nobody': ({ edition }) => { edition.count({ show: false }); },
	'by a print': ({ edition }) => { assert.equal(edition.print(), undefined, 'out in the same go'); },
	'by the browser\'s own print': ({ win }) => { win.dispatchEvent(new win.Event('beforeprint')); },
});

/** The page's own doing, told and counted: what the options step does at each word. */
async function toldAndCounted({ edition, box, pass }, how = { fresh: true }) {
	const moved = edition.changed();
	await quiet();
	box.to(box.px + 100);
	await pass(CHANGED_STILL_MS);
	assert.equal(await watched(moved)(), true, 'told');
	assert.equal(await moved, true);
	edition.count(how);
}

test('the numbers: a few words for a stay, each within two seconds of the change, and none for what is a box\'s rounding', () => {
	// ("a page whose height never rests (a widget that grows by a clock) is not counted without end": each word is a whole count)
	assert.ok(CHANGED_MOST >= 1 && CHANGED_MOST <= 8);
	assert.ok(CHANGED_STILL_MS < CHANGED_LIMIT_MS && CHANGED_LIMIT_MS <= 2000);
	// (past those words a page has to rest for longer than any change is waited out, and is shown right within a minute of resting)
	assert.ok(CHANGED_REST_MS > CHANGED_LIMIT_MS && CHANGED_REST_MOST_MS >= CHANGED_REST_MS && CHANGED_REST_MOST_MS <= 60_000);
	// (a height as laid out is told in whole px: 1 px is a rounding, and 4 are less than the smallest line of a page)
	assert.ok(CHANGED_LEAST_PX >= 2 && CHANGED_LEAST_PX <= 4);
});

test('null where nothing can be told: in a browser without ResizeObserver, and while the edition is off; and nothing is looked at', () => {
	const bare = pageWith();
	bare.edition.enter({}, { studio: true });
	bare.edition.count();
	for (const none of [undefined, null, {}]) {
		bare.win.ResizeObserver = none;
		assert.equal(bare.edition.changed(), null);
	}
	const page = pageTall();
	page.edition.exit();
	assert.equal(page.edition.changed(), null, 'after a stay');
	assert.equal(page.left()[0], 0);
	const fresh = pageWith();
	const boxes = resizing(fresh.win);
	assert.deepEqual([fresh.edition.changed(), boxes.watching()], [null, 0], 'before one');
});

test('nothing is told of a text that stands still: not as the watch begins, which a browser tells of too, not where a box is told of that has the height it had, however long', async () => {
	const { edition, box, pass, left } = pageTall();
	const told = watched(edition.changed());
	await quiet();
	assert.deepEqual([await told(), left()], [false, [1, []]], 'looked at, and no timer');
	box.tells();
	await pass(3_600_000);
	assert.deepEqual([await told(), left()], [false, [1, []]]);
});

test('a change is told once the text has stood still for CHANGED_STILL_MS, not before; taller or shorter, from CHANGED_LEAST_PX on', async () => {
	const least = CHANGED_LEAST_PX;
	for (const [px, change] of [[1400, true], [600, true], [1000 + least, true], [1000 - least, true], [1000 + least - 1, false], [1000 - least + 1, false]]) {
		const { edition, box, pass, left } = pageTall();
		const moved = edition.changed();
		const told = watched(moved);
		await pass(5000);
		box.to(px);
		await pass(CHANGED_STILL_MS - 1);
		assert.equal(await told(), false, `${px}: not yet`);
		await pass(1);
		assert.equal(await told(), change, String(px));
		if (change) assert.equal(await moved, true);
		assert.deepEqual(left(), change ? [0, []] : [1, []], `${px}: ${change ? 'and the watch is over' : 'no change, no timer, and the watch goes on'}`);
	}
});

test('the height is the text\'s own, as it is laid out: the same text drawn at another scale tells nothing, and one that grew is told of though it is drawn as tall as it was', async () => {
	// ("The preview shows the page through a transform on <body>, and the box as drawn (getBoundingClientRect) is scaled by it:
	//  where the preview's pane got a scroll bar of its own the scale changed between the asking and the browser's first word,
	//  and every opening was counted twice for nothing")
	const { edition, box, pass, left, runs } = pageTall();
	box.drawnAt(0.756);
	const told = watched(edition.changed());
	box.drawnAt(0.748);
	await quiet();
	assert.deepEqual([await told(), left()], [false, [1, []]], 'another scale by the browser\'s first word');
	for (const scale of [0.5, 1, 1.4]) {
		box.drawnAt(scale);
		box.tells();
		await pass(CHANGED_LIMIT_MS);
		assert.deepEqual([await told(), left()], [false, [1, []]], `drawn at ${scale}`);
	}
	assert.equal(edition.count(), edition.facts.count);
	assert.equal(runs.length, 1, 'and the count stands');
	box.drawnAt(0.5);
	box.to(2 * 1.4 * 1000);
	await pass(CHANGED_STILL_MS);
	assert.equal(await told(), true, 'drawn as tall as a moment ago, and taller');
});

test('a text whose document does not say how tall it is laid out goes by the box as it is drawn', async () => {
	const { edition, text, box, pass } = pageTall();
	Object.defineProperty(text, 'offsetHeight', { value: undefined });
	const told = watched(edition.changed());
	await quiet();
	box.tells();
	await pass(CHANGED_LIMIT_MS);
	assert.equal(await told(), false);
	box.to(1200);
	await pass(CHANGED_STILL_MS);
	assert.equal(await told(), true);
});

test('changes that come one after the other are one: each begins the time again that the text has to stand still', async () => {
	const { edition, box, pass, left } = pageTall();
	const told = watched(edition.changed());
	await quiet();
	for (const px of [1100, 1200, 1300]) {
		box.to(px);
		await pass(CHANGED_STILL_MS - 10);
		assert.deepEqual([await told(), left()[1].length], [false, 2], `${px}: the time to stand still and the limit, one of each`);
	}
	await pass(10);
	assert.deepEqual([await told(), left()], [true, [0, []]]);
});

test('a text that never stands still is told of CHANGED_LIMIT_MS after the first change, and no later', async () => {
	const { edition, box, pass, left } = pageTall();
	const told = watched(edition.changed());
	await pass(700);
	const step = CHANGED_STILL_MS / 5;
	for (let ms = 0; ms < CHANGED_LIMIT_MS; ms += step) {
		assert.equal(await told(), false, `${ms} ms after the first change`);
		box.to(1100 + ms);
		await pass(step);
	}
	assert.deepEqual([await told(), left()], [true, [0, []]]);
});

test('a height that goes back to where it was tells nothing: no timer goes on for it, and a change after that has the whole of its time again', async () => {
	const { edition, box, pass, left, runs } = pageTall();
	const told = watched(edition.changed());
	await quiet();
	box.to(1300);
	await pass(CHANGED_STILL_MS - 1);
	box.to(1000);
	await quiet();
	assert.deepEqual([await told(), left()], [false, [1, []]], 'the same height: neither of the two timers runs');
	await pass(10 * CHANGED_LIMIT_MS);
	assert.equal(await told(), false);
	assert.equal(edition.count(), edition.facts.count, 'and a count stands');
	assert.equal(runs.length, 1);
	// (the same watch, which a count that stands leaves alone: back once more, and then a page that does not rest)
	const next = watched(edition.changed());
	await quiet();
	box.to(1300);
	await pass(CHANGED_STILL_MS - 1);
	box.to(1000);
	await pass(CHANGED_LIMIT_MS - CHANGED_STILL_MS);
	const step = CHANGED_STILL_MS / 5;
	for (let ms = 0; ms < CHANGED_LIMIT_MS; ms += step) {
		assert.equal(await next(), false, `${ms} ms after the change that stayed: the limit is reckoned from it, not from the one that was taken back`);
		box.to(1100 + ms);
		await pass(step);
	}
	assert.deepEqual([await next(), left()], [true, [0, []]]);
});

test('one watch for a stay at a time: asked again while it stands, the same promise, also with a change on its way', async () => {
	const { edition, box, pass, left } = pageTall();
	const moved = edition.changed();
	await quiet();
	assert.equal(edition.changed(), moved);
	box.to(1200);
	await quiet();
	assert.equal(edition.changed(), moved);
	assert.deepEqual(left(), [1, [CHANGED_STILL_MS, CHANGED_LIMIT_MS]], 'and one of each timer');
	await pass(CHANGED_STILL_MS);
	assert.equal(await moved, true);
	const next = edition.changed();
	assert.notEqual(next, moved, 'once that one is over, a watch of its own');
	// (nobody has counted since: it goes by the height the standing count's sheets had, and the change is told again)
	await quiet();
	assert.deepEqual(left(), [1, [CHANGED_STILL_MS, CHANGED_LIMIT_MS]]);
	await pass(CHANGED_STILL_MS);
	assert.equal(await next, true, 'told again until someone counts');
	edition.count({ fresh: true });
	const after = edition.changed();
	await quiet();
	assert.equal(await watched(after)(), false, 'after the count: by the height the text has under that count\'s sheets');
	assert.deepEqual(left(), [1, []]);
});

test('the count after the word runs the pieces again and is of the page as it is, whoever asks for it and fresh or not; the log says why, and it is done once', async () => {
	// ("The count that follows runs the pieces again, as for a face that came (piecesAgain […]), and is of the page as it is.")
	for (const [how, asks] of Object.entries(COUNTS)) {
		const page = pageTall();
		const { edition, box, pass, runs, settles, printed } = page;
		const before = edition.facts.count;
		const moved = edition.changed();
		await quiet();
		box.to(1200);
		await pass(CHANGED_STILL_MS);
		assert.equal(await moved, true);
		assert.deepEqual([runs.length, settles.length], [1, 1], 'the word itself does nothing to the page');
		asks(page);
		assert.notEqual(edition.facts.count, before, how);
		assert.deepEqual([runs.length, settles.length, printed.length], [2, 2, how === 'by a print' ? 1 : 0], how);
		assert.deepEqual(again(edition), [{ faces: [], pictures: undefined, made: undefined, changed: true }], how);
		const counted = edition.facts.count;
		assert.equal(edition.count(), counted, `${how}: and that count stands`);
		assert.equal(runs.length, 2);
	}
});

test('a count that is made ends the watch with false, for the sheets come down for it; the pieces run for it only where the page had changed', async () => {
	// ("The watch stands while the sheets of a count are shown, and ends (false) with them: where a count is made")
	const { edition, left, runs, settles } = pageTall();
	const kept = edition.changed();
	await quiet();
	const standing = edition.facts.count;
	assert.notEqual(edition.count({ fresh: true }), standing);
	assert.deepEqual([await kept, left(), runs.length, settles.length], [false, [0, []], 1, 2]);
});

test('a change the watch had seen and not told of makes the next count a new one, whoever asks for it, and is that count\'s to take in; it is no word of the stay\'s', async () => {
	// ("A change it had seen and not told of makes the next count due and is that count's to take in.")
	for (const [how, asks] of Object.entries(COUNTS)) {
		const page = pageTall();
		const { edition, box, pass, runs, settles, left } = page;
		const moved = edition.changed();
		await quiet();
		box.to(1200);
		await pass(CHANGED_STILL_MS - 1);
		const first = edition.facts.count;
		asks(page);
		assert.notEqual(edition.facts.count, first, `${how}: a new count`);
		assert.deepEqual([await moved, left()], [false, [0, []]], `${how}: the count was first`);
		assert.deepEqual([runs.length, settles.length, again(edition).map(({ changed }) => changed)], [2, 2, [true]], how);
		// (what was not told does not count as told: the stay has all its words still)
		for (let times = 0; times < CHANGED_MOST; times += 1) await toldAndCounted(page);
		assert.equal(runs.length, 2 + CHANGED_MOST, how);
	}
});

test('a count that gives the standing count back leaves the watch as it stands, the same promise with its timers; a print\'s, which nobody is shown, ends it, and asked again the page is watched on', async () => {
	// ("A count that gives the standing number back leaves the watch alone. Whoever shows the count asks again once the
	//  sheets are shown again: after a print the page is watched on, and a part that comes then is counted before the next
	//  print")
	const page = pageTall();
	const { edition, box, pass, runs, left } = page;
	const standing = edition.facts.count;
	const moved = edition.changed();
	await quiet();
	for (const how of [undefined, {}, { fresh: false }, { show: true }]) {
		assert.equal(edition.count(how), standing);
		assert.equal(edition.changed(), moved, 'the same watch');
		assert.deepEqual([await watched(moved)(), left()], [false, [1, []]], JSON.stringify(how));
	}
	assert.equal(edition.print(), undefined);
	assert.equal(edition.changed(), moved, 'the step\'s own Print counts for the step: the browser\'s word for the print is what ends the watch');
	let watch = moved;
	for (const print of ['shown to nobody', 'by the browser\'s own print']) {
		COUNTS[print](page);
		assert.equal(edition.facts.count, standing, `${print}: the count stands for it`);
		assert.deepEqual([await watch, left(), runs.length], [false, [0, []], 1], print);
		const next = edition.changed();
		assert.notEqual(next, watch, `${print}: the sheets shown again, a watch of its own`);
		await quiet();
		assert.deepEqual([await watched(next)(), left()], [false, [1, []]], print);
		watch = next;
	}
	box.to(1200);
	await pass(CHANGED_STILL_MS);
	assert.equal(await watch, true, 'and what comes after the print is told');
});

test('several parts of a page that come late, each in a moment of its own, are each told of and counted: a stay has words enough for them', async () => {
	// (four parts, three seconds from one to the next. Where the words were out before the parts were, the sheets shown were
	//  those of the page without the rest, until the reader chose something or printed.)
	const page = pageTall();
	for (let part = 1; part <= 4; part += 1) {
		const standing = page.edition.facts.count;
		await page.pass(3000);
		await toldAndCounted(page, {});
		assert.notEqual(page.edition.facts.count, standing, `part ${part}`);
		assert.equal(page.runs.length, 1 + part, `part ${part}: the pieces have run for it`);
	}
});

test('past CHANGED_MOST a stay tells only of a page at rest: of one that never rests nothing is told, with one timer and no limit, and the next count, a print\'s too, takes in what the watch saw', async () => {
	// ("After that it tells only of a page that has come to rest […]. So a page whose height never rests (a widget that grows
	//  by a clock) is not counted without end"; "What the watch sees and has not told makes the next count due all the same,
	//  so a print is of the page as it is, and counted as it prints.")
	for (const [how, asks] of Object.entries(COUNTS)) {
		const page = pageTall();
		const { edition, box, pass, runs, left } = page;
		for (let times = 0; times < CHANGED_MOST; times += 1) await toldAndCounted(page);
		assert.deepEqual([runs.length, left()], [1 + CHANGED_MOST, [0, []]], how);

		const restless = edition.changed();
		assert.equal(typeof restless.then, 'function', `${how}: watched on`);
		assert.equal(edition.changed(), restless, 'one watch still');
		await quiet();
		// (it moves again just before the rest asked for is over, for ten times the longest rest there is)
		for (let moved = 0; moved < 10 * CHANGED_REST_MOST_MS; moved += CHANGED_REST_MS - 1) {
			box.to(box.px + 50);
			await pass(CHANGED_REST_MS - 1);
			assert.deepEqual([await watched(restless)(), left()], [false, [1, [1]]], `${how}: not told while it moves; one timer, and no limit beside it`);
		}
		assert.equal(runs.length, 1 + CHANGED_MOST, `${how}: and nobody counts for it by itself`);
		const standing = edition.facts.count;
		asks(page);
		assert.notEqual(edition.facts.count, standing, `${how}: the next count is of the page as it is`);
		assert.deepEqual([await restless, left(), runs.length], [false, [0, []], 2 + CHANGED_MOST], how);
		assert.deepEqual(again(edition).at(-1), { faces: [], pictures: undefined, made: undefined, changed: true }, how);

		// (watched on after that count too, by the height the text has as that watch begins: one that is back where it
		// was as the next count is asked for is no change, whoever was shown the count. What came between a count
		// nobody was shown and the next time the sheets are up is found by another height: unwatched.test.mjs.)
		const still = edition.changed();
		await quiet();
		box.to(box.px + 50);
		await quiet();
		box.to(box.px - 50);
		await quiet();
		const counted = edition.facts.count;
		assert.equal(edition.count(), counted, `${how}: back where it was: the count stands`);
		assert.deepEqual([await watched(still)(), runs.length], [false, 2 + CHANGED_MOST], how);
	}
});

test('a page that comes to rest is told of: still for CHANGED_REST_MS, twice as long after each further word, CHANGED_REST_MOST_MS at the most; the next stay has its words as they come again', async () => {
	// ("still for CHANGED_REST_MS, twice as long after each further telling, CHANGED_REST_MOST_MS at the most […] one that does
	//  rest, after however many late parts, shows the number it prints")
	const resting = pageTall();
	for (let times = 0; times < CHANGED_MOST; times += 1) await toldAndCounted(resting);
	const rests = [];
	for (let more = 0; more < 8; more += 1) {
		const rest = Math.min(CHANGED_REST_MOST_MS, CHANGED_REST_MS * 2 ** more);
		rests.push(rest);
		const moved = resting.edition.changed();
		await quiet();
		resting.box.to(resting.box.px + 100);
		await resting.pass(rest - 1);
		assert.deepEqual([await watched(moved)(), resting.left()], [false, [1, [1]]], `word ${CHANGED_MOST + more + 1}: not before ${rest} ms of rest, and no limit beside that`);
		await resting.pass(1);
		assert.equal(await moved, true, `word ${CHANGED_MOST + more + 1}: told at rest`);
		resting.edition.count({ fresh: true });
	}
	assert.equal(rests.at(-1), CHANGED_REST_MOST_MS, 'the longest rest is reached within these words');
	assert.equal(resting.runs.length, 1 + CHANGED_MOST + rests.length, 'each word is one count with the pieces run again');

	const { edition, runs, ...rest } = pageTall();
	const page = { edition, ...rest };
	for (const next of [() => {}, () => edition.apply({ size: 'l' }), () => { edition.exit(); edition.enter({}, { studio: true }); }]) {
		next();
		edition.count();
		for (let times = 0; times < CHANGED_MOST; times += 1) await toldAndCounted(page);
		const over = edition.changed();
		await quiet();
		page.box.to(page.box.px + 100);
		await page.pass(CHANGED_LIMIT_MS);
		assert.equal(await watched(over)(), false, 'as many as the stay before as they come, and then only at rest');
	}
	assert.equal(runs.length, 3 * (1 + CHANGED_MOST));
});

/** The files that explain a change: a page that goes by one, and what makes it come. */
const FILES = Object.freeze({
	'a picture': { options: { pictures: ['chart'] }, comes: ({ picture }) => picture('chart').comes() },
	'a face the pieces had measured without': { options: { pieces: ['Mono 600'] }, comes: ({ face }) => face('Mono 600').arrive() },
	'a face only the settle had gone without': { options: { settle: ['Mono 600'] }, comes: ({ face }) => face('Mono 600').arrive() },
});

/** The same of files that one alone of the stay's two notes names: on their way as the pieces ran, or as the settle ended. */
const NOTED_ONCE = Object.freeze({
	'a face that the browser could not list as the settle ended': {
		options: { pieces: ['Mono 600'], settles: ({ doc }) => { doc.fonts.forEach = () => { throw new Error('no faces to list'); }; } },
		comes: ({ face }) => face('Mono 600').arrive(),
	},
	'a picture whose file was in as the settle ended, and the pieces had gone without it': {
		options: { pictures: ['chart'], settles: ({ picture }) => picture('chart').there() },
		comes: () => {},
	},
	'a picture that came on the page as it was settled': {
		options: { settles: ({ doc, text }) => { text.appendChild(pictureOf(doc, 'late')).setAttribute('id', 'late'); } },
		comes: ({ doc }) => doc.getElementById('late').comes(),
	},
});

test('a change that a face or a picture explains is left to the wait for the files for CHANGED_LIMIT_MS, and told only then; it is no word of the stay\'s', async () => {
	// ("A picture or a face that arrives moves the text too, and whoever waits for the files counts for it […]: told here as
	//  well, every late picture was counted twice and used up what a stay tells. So […] the change is left to that wait for
	//  CHANGED_LIMIT_MS; only if nobody has counted by then […] is it told after all, and it is not one of the stay's
	//  CHANGED_MOST.")
	for (const [what, { options, comes }] of Object.entries({ ...FILES, ...NOTED_ONCE })) {
		const page = pageTall(options);
		const { edition, box, pass, left } = page;
		const told = watched(edition.changed());
		await quiet();
		comes(page);
		await quiet();
		box.to(1200);
		await pass(CHANGED_STILL_MS);
		assert.deepEqual([await told(), left()], [false, [1, [CHANGED_LIMIT_MS]]], `${what}: not told, and one timer, the time that the other wait has`);
		// (what moves meanwhile neither tells sooner nor later)
		await pass(CHANGED_LIMIT_MS / 2);
		box.to(1300);
		await quiet();
		assert.deepEqual([await told(), left()], [false, [1, [CHANGED_LIMIT_MS / 2]]], what);
		await pass(CHANGED_LIMIT_MS / 2 - 1);
		assert.equal(await told(), false, what);
		await pass(1);
		assert.deepEqual([await told(), left()], [true, [0, []]], `${what}: nobody counted for it: told after all`);
		edition.count({ fresh: true });
		for (let times = 0; times < CHANGED_MOST; times += 1) await toldAndCounted(page);
		const over = edition.changed();
		await quiet();
		box.to(box.px + 100);
		await pass(CHANGED_LIMIT_MS);
		assert.equal(await watched(over)(), false, `${what}: all the words of the stay were there still, and no more than those`);
	}
});

test('a change left to the files is taken in by the count that is made for them, with one run of the pieces; and one that is taken back meanwhile is told of by nobody', async () => {
	for (const [what, { options, comes }] of Object.entries(FILES)) {
		const page = pageTall(options);
		const { edition, box, pass, left, runs } = page;
		const moved = edition.changed();
		await quiet();
		comes(page);
		box.to(1200);
		await pass(CHANGED_STILL_MS + 10);
		const [ran, standing] = [runs.length, edition.facts.count];
		assert.notEqual(edition.count(), standing, what);
		assert.deepEqual([await moved, left(), runs.length], [false, [0, []], ran + 1], `${what}: one count for the file and the change`);
		assert.equal(again(edition).at(-1).changed, true, what);

		const other = pageTall(options);
		const told = watched(other.edition.changed());
		await quiet();
		comes(other);
		other.box.to(1200);
		await other.pass(CHANGED_STILL_MS + 10);
		other.box.to(1000);
		await other.pass(CHANGED_LIMIT_MS);
		assert.deepEqual([await told(), other.left()], [false, [1, []]], `${what}: back where it was as that time is over: no word, no timer, and the watch hears on`);
		// (hears on from the beginning: the file is uncounted still, and has that time again, also where the text does not
		//  rest any more: the limit of such a one is reckoned from its first change, as ever)
		const step = CHANGED_STILL_MS / 5;
		for (let ms = 0; ms < 2 * CHANGED_LIMIT_MS; ms += step) {
			assert.equal(await told(), false, `${what}: ${ms} ms after the change that came back`);
			other.box.to(1100 + ms);
			await other.pass(step);
		}
		assert.deepEqual([await told(), other.left()], [true, [0, []]], what);
	}
});

test('a file that came before the count explains nothing, nor does one that is on its way still or a face whose file failed: such a change is the page\'s own, told as ever', async () => {
	const cases = {
		'come and counted': (page, comes) => { comes(page); return quiet().then(() => { page.edition.count(); }); },
		'on its way': () => {},
		'a face that failed': (page) => { if (page.face('Mono 600')) page.face('Mono 600').fail(); return quiet(); },
	};
	for (const [what, { options, comes }] of Object.entries(FILES)) for (const [how, before] of Object.entries(cases)) {
		const page = pageTall(options);
		await before(page, comes);
		const told = watched(page.edition.changed());
		await quiet();
		page.box.to(1200);
		await page.pass(CHANGED_STILL_MS);
		assert.equal(await told(), true, `${what}, ${how}`);
	}
});

/** Every way a stay ends, as its watch sees it. */
const ENDS = Object.freeze({
	'the step is closed': ({ edition }) => { edition.exit(); },
	'a choice is made': ({ edition }) => { edition.apply({ size: 'l' }); },
	'closed and opened again': ({ edition }) => { edition.exit(); edition.enter({}, { studio: true }); },
	'another page is shown': ({ engine }) => { engine.setPage({ ...OTHER }); },
});

/** Every state a watch can be in as its stay ends: what brings it there, from a page that is watched. */
const STATES = Object.freeze({
	'nothing has changed': async () => {},
	'a change on its way': async ({ box, pass }) => {
		box.to(1200);
		await pass(CHANGED_STILL_MS - 1);
	},
	'a change left to the files': async ({ box, pass, picture }) => {
		picture('chart').comes();
		box.to(1200);
		await pass(CHANGED_STILL_MS + 10);
	},
	'a stay that has told all its words': async (page) => {
		for (let times = 0; times < CHANGED_MOST; times += 1) await toldAndCounted(page);
		page.edition.changed();
		await quiet();
		page.box.to(page.box.px + 100);
		await page.pass(CHANGED_STILL_MS);
	},
});

test('the end of the stay ends its watch with false, whatever that was at; nothing of it is left, and what it had seen is nothing to the next stay', async () => {
	for (const [what, ends] of Object.entries(ENDS)) for (const [state, brings] of Object.entries(STATES)) {
		const page = pageTall({ pictures: ['chart'] });
		const name = `${what}, ${state}`;
		page.edition.changed();
		await quiet();
		await brings(page);
		const moved = page.edition.changed();
		assert.equal(await watched(moved)(), false, name);
		ends(page);
		assert.equal(await moved, false, name);
		// (leaving sets two frames of its own, which let the window's scrolls through again)
		await page.pass(100);
		assert.deepEqual(page.left(), [0, []], name);
		await page.pass(2 * CHANGED_LIMIT_MS);
		if (!page.edition.entered) continue;
		const runs = page.runs.length;
		const counted = page.edition.count();
		assert.equal(page.edition.count(), counted, name);
		assert.equal(page.runs.length, runs, `${name}: the next stay's pieces ran as it was dressed, and not for this`);
	}
});

test('a watch that ends leaves nothing behind for a watch of a later stay, nor of the same one', async () => {
	const { edition, box, pass, left } = pageTall();
	const first = edition.changed();
	await quiet();
	edition.apply({ size: 'l' });
	const second = edition.changed();
	assert.notEqual(second, first);
	assert.equal(await first, false);
	assert.equal(edition.changed(), second, 'the end of the first one is not the end of the second');
	assert.deepEqual(left(), [1, []]);
	box.to(1300);
	await pass(CHANGED_STILL_MS);
	assert.equal(await second, true);
});

test('a text that cannot be measured tells nothing, and nothing throws', async () => {
	for (const says of [() => { throw new Error('not laid out'); }, () => undefined]) {
		const { edition, text, box, pass } = pageTall();
		Object.defineProperty(text, 'offsetHeight', { get: says });
		text.getBoundingClientRect = () => { throw new Error('not laid out'); };
		const told = watched(edition.changed());
		await quiet();
		box.tells();
		await pass(CHANGED_LIMIT_MS);
		assert.equal(await told(), false);
		assert.equal(edition.count().sheets, SHEETS);
	}
});
