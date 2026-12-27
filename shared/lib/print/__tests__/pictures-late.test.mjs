/**
 * pictures-late.test.mjs: which pictures of a page are on their way, which of them have come, and the wait for them
 * (../pictures.js). What a count makes of that is picture-count.test.mjs's, how a picture stands on paper
 * pictures.test.mjs's.
 *
 * WHAT IS PROVEN
 *   - what ON ITS WAY says, part by part: a picture of the article, not there, being fetched, not the edition's own,
 *     shown; and that whether it is shown is asked last, so a page whose pictures are all there costs no layout;
 *   - what has come of a note: a shape, a file, a file that failed, an element the page took away;
 *   - the wait: null where there is nothing to wait for; its limit, the end a limit after the first arrival, no limit at
 *     all; the look at the page after every arrival; a file that fails among the arrivals; what it answers;
 *   - that it takes every listener it set off again, whichever way it ends, and leaves no timer.
 *
 * HOW IT IS MADE UP
 *   The pictures are lateFaces.mjs's (pictureOf): a test says when a file comes, and each counts how often its boxes were
 *   asked for. The clock is the fake window's, its timers go by it (timed()): nothing here waits.
 *
 * HOW TO CHANGE IT
 *   A new reason for a picture to be waited for, or not, is a line in the first test, with the header's sentence. The
 *   test marked todo holds a sentence of the header that the code does not keep today; the mark says what happens instead.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FACES_LIMIT_MS } from '../faces.js';
import { MADE } from '../page.js';
import { picturesAway, picturesCame, whenPictures } from '../pictures.js';
import { assertSame, docsPage, fakeWindow, h } from './fakeDom.mjs';
import { pictureOf, quiet, resizing, timed, watched } from './lateFaces.mjs';

/** A docs page with pictures at the end of its text, all on their way: { win, doc, roots, pass, pictures, add }. */
function pageOf(...names) {
	const win = fakeWindow();
	const pass = timed(win);
	const { doc, article, text } = docsPage(win);
	const add = (name, how) => text.appendChild(pictureOf(doc, name, how));
	return { win, doc, article, text, roots: { article, text }, pass, add, pictures: names.map((name) => add(name)) };
}

/** The listeners all these pictures hold. */
const listening = (pictures) => pictures.reduce((all, picture) => all + picture.listening(), 0);

/** What a wait ended with, the pictures it left told by their files: never an element in a deepEqual (fakeDom.mjs). */
const told = ({ left, ...rest }) => ({ ...rest, left: left.map((picture) => picture.getAttribute('src')) });

// ---------------------------------------------------------------- which pictures are on their way

test('a picture is on its way when the article shows it, the browser is fetching it, and nothing is known of its shape: each of these alone takes it out', () => {
	const { doc, article, text, roots, add } = pageOf();
	const away = add('away');
	assertSame(picturesAway(roots), [away]);
	const not = {
		'whose file is not there': (picture) => picture.there(),
		'whose shape is not known: the file\'s first bytes tell it': (picture) => picture.starts(),
		'(a file that failed is no file to wait for)': (picture) => picture.breaks(),
		'that the browser is fetching: one still marked to load only near the window may never be asked for': (picture) => picture.setAttribute('loading', 'lazy'),
		'not one the edition made': (picture) => picture.setAttribute(MADE, ''),
		'nor one in something the edition made': (picture) => text.appendChild(h(doc, 'div', { class: 'pe-cover' })).appendChild(picture),
		'and that the page shows': (picture) => { picture.shown = false; },
		'of the article: not a picture beside it': (picture) => article.parentNode.appendChild(picture),
	};
	for (const [why, change] of Object.entries(not)) {
		const picture = add('one');
		assertSame(picturesAway(roots), [away, picture], `before: ${why}`);
		change(picture);
		assertSame(picturesAway(roots), [away], why);
		picture.remove();
	}
	// (switched to eager, as fit/pictures.js does with the pictures it prints, a lazy one is fetched)
	const lazy = add('lazy', { lazy: true });
	assertSame(picturesAway(roots), [away]);
	lazy.setAttribute('loading', 'eager');
	assertSame(picturesAway(roots), [away, lazy], 'in the order of the page');
	// (and the article's are those over its text as well: a post's header holds the pictures of its authors)
	const author = article.insertBefore(pictureOf(doc, 'author'), article.firstChild);
	assertSame(picturesAway(roots), [author, away, lazy]);
});

test('whether a picture is shown is asked last, and only of one that passed everything else: a page whose pictures are all there costs no layout', () => {
	// ("Whether a picture is shown is asked of its boxes, which has the browser lay the page out; it is asked only of
	//  pictures that passed everything else")
	const { roots, add, pictures } = pageOf('there', 'starting', 'failed', 'lazy', 'ours', 'away');
	const [there, starting, failed, lazy, ours, away] = pictures;
	there.there();
	starting.starts();
	failed.breaks();
	lazy.setAttribute('loading', 'lazy');
	ours.setAttribute(MADE, '');
	assertSame(picturesAway(roots), [away]);
	assert.deepEqual(pictures.map((picture) => picture.asked()), [0, 0, 0, 0, 0, 1]);
	away.there();
	const hidden = add('hidden', { shown: false });
	assert.deepEqual([picturesAway(roots).length, hidden.asked()], [0, 1]);
	hidden.there();
	assertSame(picturesAway(roots), []);
	assert.deepEqual([...pictures, hidden].map((picture) => picture.asked()), [0, 0, 0, 0, 0, 0, 0], 'nobody is asked for a box');
});

test('a page that has no article, or cannot be asked, has no picture on its way; a picture that breaks takes none of those before it out', () => {
	// ("none where there is no article"; "Never throws")
	for (const roots of [null, undefined, {}, { article: null }, { article: {} }]) assertSame(picturesAway(roots), []);
	const { doc, roots, add } = pageOf();
	const bare = add('bare');
	bare.getClientRects = undefined;
	assertSame(picturesAway(roots), [], 'a document that cannot say shows nothing');
	const pictures = [add('away')];
	assertSame(picturesAway(roots), pictures, 'and a picture that has no boxes to ask for hides no other');
	const broken = add('broken');
	broken.getClientRects = () => { throw new Error('no layout'); };
	add('after');
	assertSame(picturesAway(roots), pictures);
	assertSame(picturesAway({ article: { querySelectorAll() { throw new Error('no page'); } } }), []);
	assert.equal(doc.querySelectorAll('img').length, 4, 'and nothing on the page is changed');
});

test('of a note\'s pictures those have come whose shape is known, whose file has come or failed, or that the page has taken away; not one that is on its way, shown or not', () => {
	const { pictures } = pageOf('comes', 'starts', 'fails', 'goes', 'waits', 'hides');
	const [comes, starts, fails, goes, , hides] = pictures;
	const note = pictures.slice();
	assert.equal(picturesCame(note), 0);
	const steps = [
		[() => comes.there(), 1, 'its file is in'],
		[() => starts.starts(), 2, 'its shape is known'],
		[() => fails.breaks(), 3, 'its file has failed'],
		[() => goes.remove(), 4, 'the page has taken the element away'],
		[() => { hides.shown = false; }, 4, 'one that is not shown any more has not come for that'],
	];
	for (const [change, came, why] of steps) {
		change();
		assert.equal(picturesCame(note), came, why);
	}
	assert.equal(picturesCame(note), 4, 'and asked again it says the same');
	assert.deepEqual([picturesCame([]), picturesCame(null), picturesCame(undefined)], [0, 0, 0]);
	// ("a picture that cannot be asked has not come")
	const mute = { get isConnected() { throw new Error('gone'); } };
	assert.equal(picturesCame([mute, comes]), 1);
	assert.equal(pictures.reduce((all, picture) => all + picture.asked(), 0), 0, 'none of it asks for a layout');
});

// ---------------------------------------------------------------- the wait

test('where no picture is on its way there is nothing to wait for: null, with no timer and no listener; and so it is where nobody waits for those there are', async () => {
	const { win, roots, pass, pictures } = pageOf('there', 'other');
	pictures[0].there();
	pictures[1].there();
	assert.equal(whenPictures(win, roots), null);
	assert.equal(whenPictures(win, null), null);
	const other = pageOf('one', 'two');
	const asked = [];
	const skip = (picture) => {
		asked.push(picture);
		return true;
	};
	assert.equal(whenPictures(other.win, other.roots, { skip }), null, '`skip(picture)`: true for a picture nobody waits for any more');
	assertSame(asked, other.pictures, 'asked of each picture, as an element');
	assert.deepEqual([pass.ticking(), other.pass.ticking(), listening(pictures), listening(other.pictures)], [[], [], 0, 0]);
});

test('the wait is over as soon as every picture has come or failed, and says how many it waited for, how many came and how long it was; its limit is called off', async () => {
	// ("always kept: once none is on its way any more"; "A file that fails is an arrival")
	const { win, roots, pass, pictures } = pageOf('chart', 'plan', 'map');
	const [chart, plan, map] = pictures;
	const wait = whenPictures(win, roots);
	const kept = watched(wait);
	assert.deepEqual(pass.ticking(), [FACES_LIMIT_MS], 'the faces\' limit');
	assert.equal(listening(pictures), 6, 'each is listened to for its file and for its failure');
	await pass(100);
	chart.comes();
	assert.equal(await kept(), false);
	await pass(100);
	plan.fails();
	assert.equal(await kept(), false);
	await pass(99.6);
	map.comes();
	assert.equal(await kept(), true);
	// (in whole ms, though a browser's clock tells parts of them)
	assert.deepEqual(told(await wait), { pictures: 3, came: 3, left: [], waited: 300, late: false });
	assert.deepEqual([pass.ticking(), listening(pictures)], [[], 0]);
});

test('at its limit the wait ends with what is there, late, and names the pictures that are on their way still; what comes later is none of its business', async () => {
	// ("or `limit` ms later (late: true; the caller counts with what is there)"; "`left`: those still on their way, as elements")
	for (const [limit, length] of [[undefined, FACES_LIMIT_MS], [400, 400]]) {
		const { win, roots, pass, pictures } = pageOf('chart', 'plan', 'map');
		const [chart, plan, map] = pictures;
		const wait = whenPictures(win, roots, { limit });
		const kept = watched(wait);
		await pass(length - 1);
		plan.comes();
		assert.equal(await kept(), false);
		await pass(1);
		assert.equal(await kept(), true);
		const { left, ...rest } = await wait;
		assert.deepEqual(rest, { pictures: 3, came: 1, waited: length, late: true });
		assertSame(left, [chart, map]);
		assert.deepEqual([pass.ticking(), listening(pictures)], [[], 0], 'every listener is off, those of the pictures that never answered too');
		chart.comes();
		map.fails();
		await quiet();
		assert.deepEqual([(await wait).came, pass.ticking()], [1, []]);
	}
});

test('without a limit it waits however long they take, and sets no timer', async () => {
	// ("`limit: null` waits however long they take")
	const { win, roots, pass, pictures } = pageOf('chart', 'plan');
	const wait = whenPictures(win, roots, { limit: null });
	const kept = watched(wait);
	assert.deepEqual(pass.ticking(), []);
	await pass(3_600_000);
	pictures[0].comes();
	assert.deepEqual([await kept(), pass.ticking()], [false, []], 'an hour later, and the first arrival ends nothing either');
	await pass(3_600_000);
	pictures[1].comes();
	assert.equal(await kept(), true);
	assert.deepEqual(told(await wait), { pictures: 2, came: 2, left: [], waited: 7_200_000, late: false });
	assert.equal(listening(pictures), 0);
});

test('`arrival: true` ends the wait a limit after the first of them has come or failed, whatever is still on its way: not before, and no later for a second one', async () => {
	// ("ends the wait FACES_LIMIT_MS after the first of them has come or failed, whatever is still on its way (late: true)")
	for (const first of ['comes', 'fails']) {
		const { win, roots, pass, pictures } = pageOf('chart', 'plan', 'map');
		const [chart, plan, map] = pictures;
		const wait = whenPictures(win, roots, { limit: null, arrival: true });
		const kept = watched(wait);
		await pass(60_000);
		assert.deepEqual([await kept(), pass.ticking()], [false, []], 'no end before anything has come');
		chart[first]();
		assert.deepEqual([await kept(), pass.ticking()], [false, [FACES_LIMIT_MS]]);
		await pass(1000);
		plan.comes();
		assert.deepEqual([await kept(), pass.ticking()], [false, [FACES_LIMIT_MS - 1000]], 'the first one\'s end stands');
		await pass(FACES_LIMIT_MS - 1001);
		assert.equal(await kept(), false);
		await pass(1);
		assert.equal(await kept(), true);
		const { left, ...rest } = await wait;
		assert.deepEqual(rest, { pictures: 3, came: 2, waited: 60_000 + FACES_LIMIT_MS, late: true });
		assertSame(left, [map]);
		assert.deepEqual([pass.ticking(), listening(pictures)], [[], 0]);
	}
	// (all there before that end: the wait is over at once, and that timer is called off)
	const { win, roots, pass, pictures } = pageOf('chart', 'plan');
	const wait = whenPictures(win, roots, { limit: null, arrival: true });
	pictures[0].comes();
	await pass(200);
	pictures[1].comes();
	assert.deepEqual(told(await wait), { pictures: 2, came: 2, left: [], waited: 200, late: false });
	assert.deepEqual([pass.ticking(), listening(pictures)], [[], 0]);
	// (left out, an arrival sets no end: the limit alone does)
	const plain = pageOf('chart', 'plan');
	whenPictures(plain.win, plain.roots);
	plain.pictures[0].comes();
	assert.deepEqual(plain.pass.ticking(), [FACES_LIMIT_MS]);
});

test('after every arrival the page is looked at again: a shape that came without a word is there, a picture the page took away is waited for by nobody, one that set out meanwhile is waited for too', async () => {
	// ("Looks at the page again, after every arrival: a picture whose shape came without a word (the file's first bytes) is
	//  there, a picture the page has taken away is waited for by nobody, and one that came on its way meanwhile is waited
	//  for too. None on its way any more: the wait is over.")
	const { win, roots, pass, add, pictures } = pageOf('chart', 'plan', 'map');
	const [chart, plan, map] = pictures;
	const lazy = add('lazy', { lazy: true });
	const wait = whenPictures(win, roots);
	const kept = watched(wait);
	assert.equal(lazy.listening(), 0);
	plan.starts();
	map.remove();
	lazy.setAttribute('loading', 'eager');
	assert.deepEqual([await kept(), lazy.listening()], [false, 0], 'nobody looks before something comes');
	chart.comes();
	assert.deepEqual([await kept(), lazy.listening()], [false, 2], 'the one that set out meanwhile');
	const late = add('late');
	lazy.fails();
	assert.deepEqual([await kept(), late.listening()], [false, 2], 'and so after that arrival');
	await pass(70);
	late.comes();
	assert.equal(await kept(), true);
	// (five were waited for; the one that was taken away is no arrival)
	assert.deepEqual(told(await wait), { pictures: 5, came: 4, left: [], waited: 70, late: false });
	assert.equal(listening([...pictures, lazy, late]), 0, 'the ones that were there, and gone, without a word are let go of too');
});

test('a wait whose last pictures are there, or gone, without a word is over at the next arrival', async () => {
	const { win, roots, pictures } = pageOf('chart', 'plan', 'map');
	const [chart, plan, map] = pictures;
	const wait = whenPictures(win, roots, { limit: null });
	plan.starts();
	map.remove();
	chart.comes();
	assert.deepEqual(told(await wait), { pictures: 3, came: 2, left: [], waited: 0, late: false });
	assert.equal(listening(pictures), 0);
});

test('a wait is over once the shape of every picture is known, though no file is in yet; and a shape that comes is an arrival for whoever waits patiently', {
	todo: 'pictures.js > whenPictures looks at the page again only when a picture has sent something, and a browser sends nothing with a file\'s first bytes: a large picture on a slow line, whose place has long been known, holds the wait up to its limit all the same, and the sheets made without it stay until its file is in. (On a public page of 73 sheets with 11 pictures at 400 KB a second the first sheets came 1.2 to 1.4 s later for it)',
}, async () => {
	// ("always kept: once none is on its way any more"; and ON ITS WAY: "whose shape is not known (a browser knows the shape
	//  from a file's first bytes, before the file is whole: such a picture already stands as it will)". No event tells of
	//  them; the box that changes with them does, to a ResizeObserver, and a look now and then would find it too)
	const { win, roots, pass, pictures: [chart] } = pageOf('chart');
	const boxes = resizing(win);
	const wait = whenPictures(win, roots);
	const kept = watched(wait);
	await pass(100);
	assert.equal(await kept(), false);
	chart.starts();
	assertSame(picturesAway(roots), [], 'none is on its way any more');
	await pass(FACES_LIMIT_MS - 200);
	assert.equal(await kept(), true);
	const { came, left, late } = await wait;
	assert.deepEqual([came, left.length, late], [1, 0, false]);
	assert.deepEqual([chart.listening(), boxes.watching(), pass.ticking()], [0, 0, []], 'and nothing of the wait is left');
	// (`came`: "their shape is known", as picturesCame() says it)
	const more = pageOf('chart', 'plan');
	resizing(more.win);
	const patient = whenPictures(more.win, more.roots, { limit: null, arrival: true });
	const over = watched(patient);
	await more.pass(60_000);
	more.pictures[0].starts();
	await more.pass(2 * FACES_LIMIT_MS);
	assert.equal(await over(), true);
	assertSame((await patient).left, [more.pictures[1]]);
	assert.equal((await patient).came, 1);
});

test('a picture nobody waits for any more is neither waited for nor counted: not at the start, and not at a later look', async () => {
	// ("`skip(picture)`: true for a picture nobody waits for any more")
	const { win, roots, add, pictures } = pageOf('chart', 'given up', 'plan');
	const [chart, given, plan] = pictures;
	const nobody = new Set([given]);
	const wait = whenPictures(win, roots, { skip: (picture) => nobody.has(picture) });
	const kept = watched(wait);
	assert.deepEqual([given.listening(), listening([chart, plan])], [0, 4]);
	const other = add('other');
	nobody.add(other);
	chart.comes();
	assert.deepEqual([await kept(), given.listening(), other.listening()], [false, 0, 0]);
	plan.comes();
	assert.equal(await kept(), true, 'over, though two are on their way');
	const { pictures: waitedFor, came, left, late } = await wait;
	assert.deepEqual([waitedFor, came, left.length, late], [2, 2, 0, false]);
});

test('a picture is listened to once, however often the page is looked at, and counted once, whatever it sends', async () => {
	const { win, roots, pictures } = pageOf('chart', 'plan', 'map');
	const [chart, plan, map] = pictures;
	const wait = whenPictures(win, roots);
	const kept = watched(wait);
	chart.comes();
	await quiet();
	assert.deepEqual([plan.listening(), map.listening()], [2, 2], 'two looks: one listener for each of the two events');
	chart.tell();
	chart.fails();
	plan.comes();
	plan.tell();
	assert.equal(await kept(), false, 'the third is on its way');
	map.comes();
	map.comes();
	assert.deepEqual(told(await wait), { pictures: 3, came: 3, left: [], waited: 0, late: false });
	assert.equal(listening(pictures), 0);
});

test('two waits for the same pictures do not end one another, and each takes its own listeners off', async () => {
	// (the options step's patient wait, and a print's with its limit)
	const { win, roots, pass, pictures } = pageOf('chart', 'plan');
	const [chart, plan] = pictures;
	const patient = watched(whenPictures(win, roots, { limit: null, arrival: true }));
	const plain = watched(whenPictures(win, roots));
	assert.equal(listening(pictures), 8);
	await pass(FACES_LIMIT_MS);
	assert.deepEqual([await patient(), await plain(), listening(pictures)], [false, true, 4]);
	chart.comes();
	plan.comes();
	assert.deepEqual([await patient(), listening(pictures)], [true, 0]);
});

test('a window that has no clock: the wait is kept all the same, and says no time', async () => {
	for (const performance of [undefined, {}]) {
		const { win, roots, pictures } = pageOf('chart');
		win.performance = performance;
		const wait = whenPictures(win, roots);
		pictures[0].comes();
		assert.deepEqual(told(await wait), { pictures: 1, came: 1, left: [], waited: 0, late: false });
	}
});
