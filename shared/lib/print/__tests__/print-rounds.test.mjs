/**
 * print-rounds.test.mjs: what comes while a print's count holds the thread (../lifecycle.js: WHAT CAME UNDER A PRINT'S
 * COUNT): print() listens for it before it asks for the print, and counts the page again where something came.
 *
 * WHAT IS PROVEN
 *   - where the count ended with nothing on its way, window.print() is called in the same go, as ever;
 *   - where it ended with a face or a picture on its way the print listens, whether it had something to wait for first or
 *     not: it asks whether any of it has come as soon as the thread is let go, then every HEAR_EVERY_MS, HEAR_ASKS times in
 *     all and not once more; the first ask that hears of something has the page counted again, and so on, three counts at
 *     most; where nothing came the page is printed as it was counted, at the last ask;
 *   - one window.print() a press whatever the rounds, none for a reader who left meanwhile (whose print is over at the next
 *     ask), and one all the same where a count breaks.
 *
 * HOW IT IS MADE UP
 *   The page, its files and its clock are lateFaces.mjs's. counted() brings a print to where its first count has just been
 *   made: its own wait has run to its limit, so what is missing is on its way still. A count holds the thread, so a file
 *   that comes "under" one is a task that waits its turn: `under` is told each count's number from inside the settle and
 *   has a file come so many ms later (inMs()). pass(ms) moves the clock, and what falls due on the way runs in its order.
 *
 * HOW TO CHANGE IT
 *   Another number of rounds is ROUNDS below, as lifecycle.js > PRINT_ROUNDS has it. How often a print asks, and how far
 *   apart, is read from there (HEAR_ASKS, HEAR_EVERY_MS): the tests go by ASKS, whatever the two are.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { HEAR_ASKS, HEAR_EVERY_MS } from '../lifecycle.js';
import { pageText } from './fakeDom.mjs';
import { LISTENED, SHEETS, pageWith, pictureOf, quiet, timed, turn, turnsOver, watched } from './lateFaces.mjs';

/** "PRINT_ROUNDS counts at most". */
const ROUNDS = 3;

/** When a print that listens asks whether something has come, in ms after its count: as the thread is let go, then every HEAR_EVERY_MS. */
const ASKS = Array.from({ length: HEAR_ASKS }, (_, nth) => nth * HEAR_EVERY_MS);

/** `run` as a task of its own, so many ms from now: with none, one that waits only for the thread. */
const inMs = (win, ms, run) => win.setTimeout(run, ms);

/** A page with the options step's edition on, and the clock of its window. `under(page, count)` is called inside every settle. */
function pageUnder({ under = () => {}, options = {}, ...of } = {}) {
	let page = null;
	page = pageWith({ ...of, during: (count) => under(page, count) });
	page.pass = timed(page.win);
	page.edition.enter(options, { studio: true });
	return page;
}

/** The same, with a print pressed and its first count just made, everything that is missing on its way still. */
async function counted(options) {
	const page = pageUnder(options);
	const print = page.edition.print();
	await page.pass(FACES_LIMIT_MS - 1);
	assert.deepEqual([page.settles, page.printed], [[], []], 'the wait has a limit, and it is not over');
	page.win.clock += 1;
	await turn(page.win);
	assert.deepEqual([page.settles.length, page.printed], [1, []], 'counted, and the browser not asked yet');
	return { ...page, print };
}

/** What can come under a count, each on a page that goes without it: how it comes, and what the next count misses. */
const COMES = Object.freeze({
	'a face': { page: { pieces: ['Mono 600'], settle: ['Mono 600'] }, comes: ({ face }) => face('Mono 600').arrive(), before: 'Mono 600', after: '' },
	'a picture': { page: { pictures: ['chart'] }, comes: ({ picture }) => picture('chart').comes(), before: 'chart', after: '' },
	'the shape of a picture': { page: { pictures: ['chart'] }, comes: ({ picture }) => picture('chart').starts(), before: 'chart', after: '' },
	'a picture whose file fails': { page: { pictures: ['chart'] }, comes: ({ picture }) => picture('chart').fails(), before: 'chart', after: 'chart failed' },
});

// ---------------------------------------------------------------- nothing on its way

test('where nothing is on its way as the count ends, print() counts and asks for the browser\'s print in the same go', async () => {
	// ("with none, and no page to let become quiet, the print goes out in this very go")
	const { edition, settles, printed, picture, pass } = pageUnder({ pictures: ['chart'] });
	picture('chart').there();
	assert.equal(edition.print(), undefined);
	assert.deepEqual([printed, settles, pass.ticking()], [[String(SHEETS)], [''], []]);
	assert.equal(edition.print(), undefined);
	assert.deepEqual([printed.length, settles.length], [2, 1], 'the count that stands is printed as it is');
	edition.exit();
	assert.equal(edition.print(), undefined);
	assert.deepEqual([printed.length, settles.length], [3, 1], 'with the edition off the browser prints the page as it is');
});

test('where everything that print() waited for came in time, the browser is asked as soon as the page is counted, with no turn between', async () => {
	for (const [what, { page, comes }] of Object.entries(COMES).filter(([name]) => name === 'a face' || name === 'a picture')) {
		const made = pageUnder(page);
		made.edition.print();
		await made.pass(300);
		assert.deepEqual([made.settles, made.printed], [[], []], what);
		comes(made);
		await quiet();
		assert.deepEqual([made.settles, made.printed, made.pass.ticking()], [[''], [String(SHEETS)], []], what);
	}
});

// ---------------------------------------------------------------- something on its way

test('what comes under a print\'s count, a face or a picture, is heard by the first ask after it has come, the last ask as well as the first, and the page is counted again with it before the one window.print()', async () => {
	// ("So where the settle ended with something on its way, print() lets the thread go and asks whether any of it has come
	//  […]; as soon as something has, the page is counted again")
	for (const [what, { page, comes, before, after }] of Object.entries(COMES)) for (const ms of [0, 1, HEAR_EVERY_MS, 90, LISTENED]) {
		const name = `${what}, ${ms} ms after the count`;
		const heardAt = ASKS.find((at) => at >= ms);
		const { print, settles, printed, edition, pass } = await counted({ ...page, under: (made, count) => { if (count === 1) inMs(made.win, ms, () => comes(made)); } });
		const over = watched(print);
		if (heardAt > 0) await pass(heardAt - 1);
		assert.deepEqual([settles.length, printed, await over()], [1, [], false], `${name}: not before the ask that hears of it`);
		await pass(heardAt > 0 ? 1 : 0);
		assert.equal(await over(), true, `${name}: and in that very go`);
		assert.deepEqual(settles, [before, after], name);
		assert.deepEqual(printed, [String(SHEETS + (after ? 1 : 0))], `${name}: printed once, with the count made after it came`);
		assert.deepEqual(pass.ticking(), [], name);
		assert.equal(edition.print(), undefined);
		assert.deepEqual([settles.length, printed.length], [2, 2], `${name}: and that count stands`);
	}
});

test('a face that only the count called for is heard as well, where the print had waited for another that came', async () => {
	// ("a count made while a face is on its way": which it is once a layout of the count's own needs it)
	const page = pageUnder({ pieces: ['Sans 700'], settle: ['Mono 600'], under: (made, count) => { if (count === 1) inMs(made.win, 90, () => made.face('Mono 600').arrive()); } });
	const over = watched(page.edition.print());
	page.face('Sans 700').arrive();
	await quiet();
	assert.deepEqual([page.runs, page.settles, page.printed], [['Sans 700', ''], ['Mono 600'], []]);
	const heardAt = ASKS.find((at) => at >= 90);
	await page.pass(heardAt - 1);
	assert.deepEqual([await over(), page.settles.length], [false, 1]);
	await page.pass(1);
	assert.deepEqual([await over(), page.settles, page.printed], [true, ['Mono 600', ''], [String(SHEETS)]]);
});

test('where nothing came while the print listened the page is printed as it was counted, once, at the last ask and no later than that', async () => {
	const never = Object.entries(COMES).map(([what, { page }]) => [what, page, () => {}]);
	// (nor is a face whose file fails one that came: its stand-in is what prints)
	for (const [what, page, under] of [...never, ['a face whose file fails', COMES['a face'].page, (made) => inMs(made.win, 1, () => made.face('Mono 600').fail())]]) {
		const { print, settles, printed, pass } = await counted({ ...page, under });
		const over = watched(print);
		await pass(LISTENED - 1);
		assert.deepEqual([await over(), printed], [false, []], what);
		await pass(1);
		assert.deepEqual([await over(), printed, settles.length], [true, [String(SHEETS + 1)], 1], what);
		assert.deepEqual(pass.ticking(), [], what);
	}
});

test('a print that listens asks HEAR_ASKS times at the most, the first as the thread is let go and the others HEAR_EVERY_MS apart, and not once more; the ask that hears of something is the last', async () => {
	// ("HEAR_ASKS times, HEAR_EVERY_MS apart (a fifth of a second: two turns of the event loop were too few for font files
	//  in 6 of 66 prints on a busy machine, which took up to 11 turns and 204 ms to be told)")
	const asksWith = async (comesAt) => {
		const { win, print, pass, picture } = await counted({ pictures: ['chart'] });
		const chart = picture('chart');
		const from = win.clock;
		const asked = new Set();
		let complete = false;
		Object.defineProperty(chart, 'complete', { get: () => { asked.add(win.clock - from); return complete; }, set: (value) => { complete = value; } });
		if (comesAt !== null) inMs(win, comesAt, () => chart.comes());
		await pass(10 * LISTENED);
		assert.equal(await watched(print)(), true);
		return [...asked];
	};
	assert.deepEqual(await asksWith(null), ASKS);
	assert.equal(ASKS.length, HEAR_ASKS);
	assert.ok(LISTENED >= 150 && LISTENED <= 250, 'a fifth of a second: longer than a file was seen to take, and no wait that a reader notices');
	assert.deepEqual(await asksWith(20), ASKS.filter((at) => at < 20 + HEAR_EVERY_MS));
});

test('files that keep coming have the page counted three times at most, however many are on their way after that', async () => {
	// ("the page is counted again, and asked again, PRINT_ROUNDS counts at most")
	const names = ['one', 'two', 'three', 'four', 'five'];
	/** The print's own end, in ms after its first count. */
	const outAt = async ({ win, print, pass }) => {
		const over = watched(print);
		const from = win.clock;
		while (!(await over()) && win.clock - from < 5 * LISTENED) await pass(1);
		return win.clock - from;
	};
	const keep = await counted({ pictures: names, under: (made, count) => inMs(made.win, 1, () => made.picture(names[count - 1]).comes()) });
	assert.equal(await outAt(keep), (ROUNDS - 1) * HEAR_EVERY_MS, 'the last count is printed in the same go: nobody listens after it');
	assert.deepEqual(keep.settles, ['one, two, three, four, five', 'two, three, four, five', 'three, four, five']);
	assert.equal(keep.settles.length, ROUNDS);
	assert.deepEqual(keep.printed, [String(SHEETS + 3)]);
	// (and with a file under the first count only, the second round is the last: nothing came in it)
	const once = await counted({ pictures: names, under: (made, count) => { if (count === 1) inMs(made.win, 1, () => made.picture('two').comes()); } });
	assert.equal(await outAt(once), HEAR_EVERY_MS + LISTENED);
	assert.deepEqual([once.settles.length, once.printed], [2, [String(SHEETS + 4)]]);
	// (and once nothing is on its way any more nobody listens at all)
	const last = await counted({ pictures: ['one'], under: (made, count) => { if (count === 1) inMs(made.win, 1, () => made.picture('one').comes()); } });
	assert.equal(await outAt(last), HEAR_EVERY_MS);
	assert.deepEqual([last.settles, last.printed], [['one', ''], [String(SHEETS)]]);
});

test('a second press while a print listens is the same print; once it is out, a press is a print of its own', async () => {
	const { edition, print, settles, printed, picture, pass } = await counted({ pictures: ['chart'] });
	for (const at of [0, HEAR_EVERY_MS, 90]) {
		await pass(at);
		assert.equal(edition.print(), print);
	}
	picture('chart').comes();
	await pass(HEAR_EVERY_MS);
	assert.equal(await watched(print)(), true);
	assert.deepEqual([settles.length, printed.length], [2, 1], 'four presses, one print');
	assert.equal(edition.print(), undefined);
	assert.deepEqual([settles.length, printed.length], [2, 2]);
});

test('a reader who leaves the edition while a print listens has called it off: nothing is counted and nothing printed, not for a stay begun meanwhile either, and it is over at its next ask', async () => {
	// ("leaving the edition calls the print off"; "no longer than that; it ends at once where […] the stay ended")
	for (const [what, leaves] of Object.entries({
		'the step is closed': ({ edition }) => { edition.exit(); },
		'closed and opened again': ({ edition }) => { edition.exit(); edition.enter({}, { studio: true }); },
		'another page is shown': ({ engine }) => { engine.setPage({ kind: 'doc', permalink: '/docs/other', title: 'Other', pluginId: 'default', unlisted: false }); },
	})) for (const comes of [true, false]) for (const at of [0, 11 * HEAR_EVERY_MS, LISTENED - 1]) {
		const name = `${what}, ${at} ms after the count${comes ? ', and the file comes' : ''}`;
		const page = pageUnder({ pictures: ['chart'] });
		page.edition.exit();
		const before = pageText(page.doc);
		page.edition.enter({}, { studio: true });
		const over = watched(page.edition.print());
		await page.pass(FACES_LIMIT_MS - 1);
		page.win.clock += 1;
		await turn(page.win);
		await page.pass(at);
		assert.deepEqual([page.settles.length, await over()], [1, false], name);
		leaves(page);
		if (comes) page.picture('chart').comes();
		await page.pass(HEAR_EVERY_MS);
		assert.equal(await over(), true, `${name}: over at the next ask`);
		await page.pass(2 * LISTENED);
		assert.deepEqual([page.printed, page.settles.length, page.pass.ticking()], [[], 1, []], name);
		page.edition.exit();
		if (what !== 'another page is shown') assert.equal(pageText(page.doc), before, name);
	}
	// (and the next stay prints as ever)
	const { edition, printed, picture, pass } = await counted({ pictures: ['chart'] });
	edition.exit();
	edition.enter({}, { studio: true });
	picture('chart').comes();
	assert.equal(edition.print(), undefined, 'the older one is not in its way');
	assert.deepEqual(printed, [String(SHEETS)]);
	await pass(2 * LISTENED);
	assert.equal(printed.length, 1);
});

test('a choice made while a print listens is what is printed, counted once, by the count that the browser\'s own word of the print asks for', async () => {
	const { engine, win, edition, print, settles, printed, picture, pass } = await counted({ pictures: ['chart'] });
	engine.installPrintListeners();
	const ask = win.print;
	win.print = () => {
		win.dispatchEvent(new win.Event('beforeprint'));
		ask();
		win.dispatchEvent(new win.Event('afterprint'));
	};
	await pass(HEAR_EVERY_MS);
	picture('chart').there();
	edition.apply({ size: 'l' });
	await pass(LISTENED);
	assert.equal(await watched(print)(), true);
	assert.deepEqual([settles, printed, edition.options.size], [['chart', ''], [String(SHEETS)], 'l']);
});

test('a count that breaks under a print is no reason to print nothing: the first of its rounds or a later one', async () => {
	// ("(A wait that breaks here is no reason to print nothing either.)")
	for (const at of [1, 2]) {
		const { win, edition, print, printed, picture } = await counted({
			pictures: ['chart'],
			under: (made, count) => {
				if (count === 1) inMs(made.win, 0, () => made.picture('chart').comes());
				if (count === at) throw new Error('no layout');
			},
		});
		assert.notEqual(await turnsOver(win, print), null);
		assert.equal(printed.length, 1, `the count ${at}`);
		assert.equal(edition.facts.count.error, at === 2 ? 'failed:settle' : undefined);
		picture('chart').there();
		edition.print();
		await quiet();
		assert.equal(printed.length, 2, 'and the next press prints');
	}
	// (a handle whose count itself throws, which count() promises never to do)
	const { win, edition, print, printed, picture } = await counted({ pictures: ['chart'] });
	const { count } = edition;
	edition.count = () => { throw new Error('taken away'); };
	picture('chart').comes();
	assert.notEqual(await turnsOver(win, print), null);
	assert.equal(printed.length, 1);
	edition.count = count;
	assert.equal(edition.print(), undefined, 'the broken one is over');
	assert.equal(printed.length, 2);
});

test('the print events that a piece sends the page while it works are its own and no print, in the count of a round as in every other', async () => {
	// ("Print events that arrive while enter, apply, count or exit is running are ignored: they are a piece's own (the code
	//  editor's form sends them to make an editor refresh its print copy).")
	const sends = {
		id: 'sends', order: 1, find: (ctx) => [ctx.text],
		apply(element, { win }) { for (const type of ['beforeprint', 'afterprint']) win.dispatchEvent(new win.Event(type)); },
	};
	const { engine, win, edition, print, runs, settles, printed } = await counted({ pictures: ['chart'], forms: [sends], under: (made, count) => { if (count === 1) inMs(made.win, 0, () => made.picture('chart').comes()); } });
	engine.installPrintListeners();
	assert.notEqual(await turnsOver(win, print), null);
	assert.deepEqual([runs, settles, printed, edition.entered], [['chart', ''], ['chart', ''], [String(SHEETS)], true]);
});

test('a page counted afresh because the shell switched its colour mode is asked about in the same way', async () => {
	// ("The site's shell switched the colour mode (tone.js): the page settles, then is counted afresh.")
	const held = [];
	const bridge = { setTone: () => { held.push('light'); return true; }, restoreTone: () => held.length > 0, settleTone() {} };
	const page = pageUnder({ pictures: ['chart'], options: { tone: 'light' }, env: { bridge }, under: (made, count) => { if (count === 2) inMs(made.win, 0, () => made.picture('chart').comes()); } });
	const { edition, win, settles, printed } = page;
	edition.faces();
	await page.pass(FACES_LIMIT_MS);
	edition.count();
	assert.equal(edition.faces(), null, 'nothing is waited for but the page');
	const print = edition.print();
	await quiet();
	assert.deepEqual([settles, printed], [['chart', 'chart'], []], 'the page is quiet by now: a count that stands is made afresh all the same');
	assert.notEqual(await turnsOver(win, print), null);
	assert.deepEqual([settles, printed], [['chart', 'chart', ''], [String(SHEETS)]]);
});

test('what comes under the count of a print that waited for nothing is heard as well: only one whose count ended with everything there goes out in the same go', async () => {
	// ("a print that had nothing to wait for first listens as well (it went out in the same go before, whatever its count
	//  ended with)". Only in an edition put on without the site's shell, as here: with it a print waits for a quiet page)
	const heardAt = ASKS.find((at) => at >= 50);
	/** Pressed on a page where nothing is waited for, and what its count is without comes 50 ms after that count, or never. */
	const pressed = async (page, missing) => {
		assert.equal(page.edition.faces(), null, 'nothing is waited for');
		const over = watched(page.edition.print());
		assert.deepEqual([page.settles, page.printed], [[missing], []], 'counted in the same go as the press, and not out');
		await page.pass(heardAt - 1);
		assert.equal(await over(), false);
		await page.pass(1);
		return over();
	};
	// (given up on: the options step's wait has run out for it; then a choice, and Print before the step has counted)
	const givenUp = async (under) => {
		const page = pageUnder({ pictures: ['chart'], under });
		page.edition.faces();
		await page.pass(FACES_LIMIT_MS);
		page.edition.apply({ size: 'l' });
		return page;
	};
	const given = await givenUp((made, count) => { if (count === 1) inMs(made.win, 50, () => made.picture('chart').comes()); });
	assert.equal(await pressed(given, 'chart'), true);
	assert.deepEqual([given.settles, given.printed], [['chart', ''], [String(SHEETS)]]);
	// (called for by the count alone)
	const own = pageUnder({ settle: ['Mono 600'], under: (made, count) => { if (count === 1) inMs(made.win, 50, () => made.face('Mono 600').arrive()); } });
	assert.equal(await pressed(own, 'Mono 600'), true);
	assert.deepEqual([own.settles, own.printed], [['Mono 600', ''], [String(SHEETS)]]);
	// (and where nothing comes it goes out at the last ask, with the count that was made at the press)
	const none = await givenUp(() => {});
	assert.equal(await pressed(none, 'chart'), false);
	await none.pass(LISTENED - heardAt);
	assert.deepEqual([none.settles, none.printed, none.pass.ticking()], [['chart'], [String(SHEETS + 1)], []]);
});

test('a picture put on the page after the wait began is one the count can end without: it is heard like the others, and the pieces run for it', async () => {
	const { print, runs, settles, printed, pass } = await counted({
		pieces: ['Mono 600'],
		under: (made, count) => {
			if (count !== 1) return;
			const late = made.text.appendChild(pictureOf(made.doc, 'late'));
			inMs(made.win, 1, () => late.comes());
		},
	});
	await pass(HEAR_EVERY_MS);
	assert.deepEqual([runs.length, settles.length, printed.length], [2, 2, 0], 'heard, and counted with it; the face is on its way still, so that count is listened after too');
	await pass(LISTENED);
	assert.equal(await watched(print)(), true);
	assert.deepEqual([runs.length, settles.length, printed.length], [2, 2, 1]);
});
