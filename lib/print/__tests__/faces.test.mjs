/**
 * faces.test.mjs: the faces of the print type, waited for before the sheets are counted (../faces.js).
 *
 * WHAT IS PROVEN
 *   - which faces count as on their way, and that a browser that cannot list them is answered with null;
 *   - createArrivals(): a face has COME when its own promise is kept, never because of what the list makes of
 *     it; it is listened to once; a file that failed is no arrival and its face is awaited no longer; what a
 *     note names, and which of them have come since; two faces of one name; faces that cannot be asked;
 *   - whenFaces(): null where nothing is on its way (the caller goes on in the same go); the layout it asks
 *     for first, which is what calls for a face; the promise kept when the last face is there, a file that
 *     fails being an arrival too, which `came` does not name; a face called for by an arrival waited for as
 *     well; the limit, after which the caller goes on with what is there; the promise kept once, whatever
 *     comes later; the wait with no limit (`limit: null`), which sets no timer and which only the faces end;
 *     `arrival: true`, which ends the wait a limit after the first file has come or failed; and `skip`, a face
 *     nobody waits for any more, asked at the start and at every look;
 *   - askAhead(): the faces whose files came inside the stylesheets are asked for, each by its own style,
 *     weight and family, and no other face is; a sheet that shows no rules and a face that cannot be decoded
 *     are no trouble.
 *
 * HOW IT IS MADE UP
 *   A set of faces as a browser's document.fonts lists them (forEach), each with a status and the promise
 *   `loaded`, which a test settles by hand and apart from the status where the two are told apart; a window
 *   with a clock and timers moved by hand. Nothing is laid out: the root's offsetHeight
 *   is a getter that says it was asked. Stylesheets as the CSSOM shows them (ruleOf, faceRule), their sources as
 *   Chrome writes them out.
 *
 * HOW TO CHANGE IT
 *   The limit is FACES_LIMIT_MS (../faces.js): the tests read it from there.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FACES_LIMIT_MS, askAhead, createArrivals, faceName, facesLoading, whenFaces } from '../faces.js';

/** A face as the browser gives it: arrive() and fail() end its loading, keep() and drop() settle its promise alone. */
function face(family, weight = '400', style = 'normal', status = 'unloaded') {
	let keep = null;
	let drop = null;
	const made = {
		family, weight, style, status,
		loaded: new Promise((resolve, reject) => {
			keep = resolve;
			drop = reject;
		}),
		start() {
			made.status = 'loading';
			return made;
		},
		keep: () => keep(made),
		drop: () => drop(new Error('no such file')),
		arrive() {
			made.status = 'loaded';
			made.keep();
		},
		fail() {
			made.status = 'error';
			made.drop();
		},
	};
	// (a face that fails and that nobody waits for must not end the test run)
	made.loaded.catch(() => {});
	return made;
}

/** A page with these faces, and a window whose clock and timers are moved by hand. `onLayout`: what a layout calls for. */
function stage(faces, onLayout = () => {}) {
	const said = { layouts: 0 };
	const timers = new Map();
	let next = 1;
	const win = {
		clock: 0,
		performance: { now: () => win.clock },
		setTimeout(run, ms) {
			timers.set(next, { run, at: win.clock + ms });
			next += 1;
			return next - 1;
		},
		clearTimeout(id) {
			timers.delete(id);
		},
	};
	const doc = {
		fonts: { forEach: (visit) => faces.forEach((one) => visit(one)) },
		documentElement: {
			get offsetHeight() {
				said.layouts += 1;
				onLayout(said.layouts);
				return 1000;
			},
		},
	};
	/** Moves the clock on and runs the timers that are due. */
	const tick = (ms) => {
		win.clock += ms;
		for (const [id, timer] of [...timers]) {
			if (timer.at <= win.clock) {
				timers.delete(id);
				timer.run();
			}
		}
	};
	return { win, doc, said, timers, tick };
}

/** Lets every promise that is ready run. */
const settle = async () => {
	for (let turn = 0; turn < 8; turn += 1) await Promise.resolve();
};

test('a face is named by its family, weight and style, without the quotes of its rule', () => {
	assert.equal(faceName(face('"IBM Plex Mono"', '600', 'normal')), 'IBM Plex Mono 600 normal');
	assert.equal(faceName(face("'Plex'", '400', 'italic')), 'Plex 400 italic');
});

test('the faces on their way: those the browser says are loading, and null where it cannot list them', () => {
	const mono = face('Mono', '600').start();
	const sans = face('Sans');
	const there = face('Sans', '500', 'normal', 'loaded');
	const broken = face('Serif', '400', 'normal', 'error');
	assert.deepEqual(facesLoading(stage([sans, mono, there, broken]).doc), [mono], 'not one that nobody asked for, that is there, or that failed');
	assert.deepEqual(facesLoading(stage([]).doc), []);
	assert.equal(facesLoading({}), null, 'a document with no set of faces');
	assert.equal(facesLoading({ fonts: {} }), null, 'a set that cannot be walked');
	assert.equal(facesLoading(null), null);
});

test('nothing on its way: null, in the same go, and no timer is left', () => {
	const s = stage([face('Sans', '400', 'normal', 'loaded'), face('Mono')]);
	assert.equal(whenFaces(s.win, s.doc), null);
	assert.equal(s.timers.size, 0);
	assert.equal(s.said.layouts, 1, 'the page was laid out once to find that out');
	const none = stage([]);
	assert.equal(whenFaces(none.win, none.doc), null);
	assert.equal(whenFaces(none.win, {}), null, 'a browser that cannot list its faces has nothing to wait for');
});

test('a face is called for by a layout: one is asked for first, and flush: false leaves that out', async () => {
	const mono = face('Mono', '600');
	// (the first layout after the edition went on is what asks for the file)
	const s = stage([mono], () => {
		if (mono.status === 'unloaded') mono.start();
	});
	assert.equal(whenFaces(s.win, s.doc, { flush: false }), null, 'no layout yet, so nothing is on its way');
	assert.equal(s.said.layouts, 0);
	const wait = whenFaces(s.win, s.doc);
	assert.ok(wait && typeof wait.then === 'function', 'with the layout the face is on its way');
	assert.equal(s.said.layouts, 1);
	mono.arrive();
	assert.deepEqual(await wait, { faces: ['Mono 600 normal'], waited: 0, late: false, came: ['Mono 600 normal'] });
});

test('the promise is kept when the last face is there, with every name and how long it took; the timer is called off', async () => {
	const mono = face('Mono', '600').start();
	const sans = face('Sans', '600').start();
	const s = stage([mono, sans]);
	let answer = null;
	whenFaces(s.win, s.doc).then((result) => {
		answer = result;
	});
	assert.equal(s.timers.size, 1, 'the limit runs');
	s.tick(9);
	mono.arrive();
	await settle();
	assert.equal(answer, null, 'one of two is there: not yet');
	s.tick(8);
	sans.arrive();
	await settle();
	assert.deepEqual(answer, { faces: ['Mono 600 normal', 'Sans 600 normal'], waited: 17, late: false, came: ['Mono 600 normal', 'Sans 600 normal'] });
	assert.equal(s.timers.size, 0);
});

test('a file that fails is an arrival too: the stand-in stays, and the count goes on, told that nothing came', async () => {
	// ("`came`: the names of those whose files came meanwhile (a file that failed is not among them)")
	const mono = face('Mono', '600').start();
	const s = stage([mono]);
	const wait = whenFaces(s.win, s.doc);
	s.tick(30);
	mono.fail();
	assert.deepEqual(await wait, { faces: ['Mono 600 normal'], waited: 30, late: false, came: [] });
});

test('a face called for by an arrival is waited for as well, and named', async () => {
	const first = face('Plex', '600').start();
	const next = face('Fallback', '600');
	// (the layout made after the first file failed calls for the next family of the stack)
	const s = stage([first, next], () => {
		if (first.status === 'error' && next.status === 'unloaded') next.start();
	});
	let answer = null;
	whenFaces(s.win, s.doc).then((result) => {
		answer = result;
	});
	s.tick(5);
	first.fail();
	await settle();
	assert.equal(answer, null, 'the page was looked at again, and another face is on its way');
	s.tick(5);
	next.arrive();
	await settle();
	assert.deepEqual(answer, { faces: ['Plex 600 normal', 'Fallback 600 normal'], waited: 10, late: false, came: ['Fallback 600 normal'] });
});

test('the limit: the caller goes on with what is there, told so; what arrives later changes nothing', async () => {
	const slow = face('Mono', '600').start();
	const s = stage([slow]);
	const answers = [];
	whenFaces(s.win, s.doc).then((result) => answers.push(result));
	s.tick(FACES_LIMIT_MS - 1);
	await settle();
	assert.equal(answers.length, 0, 'a millisecond before the limit');
	s.tick(1);
	await settle();
	const answer = { faces: ['Mono 600 normal'], waited: FACES_LIMIT_MS, late: true, came: [] };
	assert.deepEqual(answers, [answer]);
	slow.arrive();
	await settle();
	assert.deepEqual(answers, [answer], 'kept once, and what it said stays as it was');
	assert.equal(s.timers.size, 0);
	assert.equal(s.said.layouts, 1, 'and the page is asked for nothing more');
});

test('the limit names what came before it and leaves out what did not', async () => {
	const quick = face('Mono', '600').start();
	const slow = face('Sans', '600').start();
	const broken = face('Serif').start();
	const s = stage([slow, broken, quick]);
	const wait = whenFaces(s.win, s.doc);
	s.tick(100);
	quick.arrive();
	broken.fail();
	await settle();
	s.tick(FACES_LIMIT_MS);
	assert.deepEqual(await wait, { faces: ['Sans 600 normal', 'Serif 400 normal', 'Mono 600 normal'], waited: FACES_LIMIT_MS + 100, late: true, came: ['Mono 600 normal'] });
});

test('a limit of its own, and a wait without a clock', async () => {
	const slow = face('Mono').start();
	const s = stage([slow]);
	let answer = null;
	whenFaces(s.win, s.doc, { limit: 40 }).then((result) => {
		answer = result;
	});
	s.tick(40);
	await settle();
	assert.equal(answer.late, true);
	// (a window without performance.now: the wait is not timed, and still ends)
	const other = face('Mono').start();
	const plain = stage([other]);
	delete plain.win.performance;
	const wait = whenFaces(plain.win, plain.doc);
	other.arrive();
	assert.deepEqual(await wait, { faces: ['Mono 400 normal'], waited: 0, late: false, came: ['Mono 400 normal'] });
});

test('without a limit no timer is set, and nothing but the faces ends the wait, however long they take: the last one there, or its file failed', async () => {
	// ("for a caller that has counted already and counts once more when they are there")
	const first = face('Mono', '600').start();
	const next = face('Fallback', '600');
	// (the layout made after the first file failed calls for the next family of the stack)
	const s = stage([first, next], () => {
		if (first.status === 'error' && next.status === 'unloaded') next.start();
	});
	const answers = [];
	whenFaces(s.win, s.doc, { limit: null }).then((result) => answers.push(result));
	assert.equal(s.timers.size, 0);
	for (let hour = 1; hour <= 3; hour += 1) {
		s.tick(3600000);
		await settle();
		assert.deepEqual(answers, [], `${hour} hours on`);
	}
	first.fail();
	await settle();
	assert.deepEqual(answers, [], 'the page was looked at again, and another face is on its way');
	s.tick(3600000);
	assert.equal(s.timers.size, 0, 'nor is a timer set for that one');
	next.arrive();
	await settle();
	assert.deepEqual(answers, [{ faces: ['Mono 600 normal', 'Fallback 600 normal'], waited: 4 * 3600000, late: false, came: ['Fallback 600 normal'] }]);
	assert.equal(whenFaces(s.win, s.doc, { limit: null }), null, 'nothing on its way: null, as with a limit');
});

test('a limit of 0 ms is a limit, and one not named is the usual one', async () => {
	const slow = face('Mono', '600').start();
	const s = stage([slow]);
	const wait = whenFaces(s.win, s.doc, { limit: 0 });
	assert.equal(s.timers.size, 1);
	s.tick(0);
	assert.deepEqual(await wait, { faces: ['Mono 600 normal'], waited: 0, late: true, came: [] });
	whenFaces(s.win, s.doc, { limit: undefined });
	whenFaces(s.win, s.doc, {});
	assert.deepEqual([...s.timers.values()].map((timer) => timer.at), [FACES_LIMIT_MS, FACES_LIMIT_MS]);
	slow.arrive();
	await settle();
	assert.equal(s.timers.size, 0);
});

test('the page is laid out again after the faces of a wait are there, and with flush: false never', async () => {
	// ("A layout is asked for first (flush: false leaves that out)"; "so the page is looked at again")
	const asked = async (how) => {
		const mono = face('Mono', '600').start();
		const s = stage([mono]);
		const wait = whenFaces(s.win, s.doc, how);
		const before = s.said.layouts;
		mono.arrive();
		await wait;
		return [before, s.said.layouts];
	};
	assert.deepEqual(await asked({}), [1, 2]);
	assert.deepEqual(await asked({ flush: true }), [1, 2]);
	assert.deepEqual(await asked({ flush: false }), [0, 0], 'a caller that has just laid the page out is not made to do it again');
});

// ---------------------------------------------------------------- `arrival`: what has come is shown soon

/** A wait without a limit that the first arrival is to end, and what it answered: { s, answers }. */
function patiently(faces, how = {}, onLayout) {
	const s = stage(faces, onLayout);
	const answers = [];
	whenFaces(s.win, s.doc, { limit: null, arrival: true, ...how }).then((result) => answers.push(result));
	return { s, answers };
}

test('with `arrival` the wait ends a limit after the first file has come, whatever is still on its way, and a later arrival does not put that off', async () => {
	// ("`arrival: true` ends the wait FACES_LIMIT_MS after the first file has come or failed, whatever is still on
	//  its way then (late: true): what has come is shown soon, and the caller asks again for the rest.")
	const faces = [face('Never', '400').start(), face('First', '600').start(), face('Second', '600').start()];
	const { s, answers } = patiently(faces);
	assert.equal(s.timers.size, 0, 'nothing has come: no timer');
	s.tick(3600000);
	await settle();
	assert.deepEqual([answers, s.timers.size], [[], 0], 'an hour on neither');
	faces[1].arrive();
	await settle();
	assert.deepEqual([...s.timers.values()].map((timer) => timer.at), [s.win.clock + FACES_LIMIT_MS], 'the first arrival starts the clock');
	s.tick(FACES_LIMIT_MS - 1);
	faces[2].arrive();
	await settle();
	assert.deepEqual([answers, s.timers.size], [[], 1], 'a millisecond before: not yet, and one clock, not two');
	s.tick(1);
	await settle();
	assert.deepEqual(answers, [{
		faces: ['Never 400 normal', 'First 600 normal', 'Second 600 normal'], waited: 3600000 + FACES_LIMIT_MS, late: true, came: ['First 600 normal', 'Second 600 normal'],
	}]);
	assert.equal(s.timers.size, 0);
	faces[0].arrive();
	await settle();
	assert.deepEqual([answers.length, s.timers.size], [1, 0], 'what comes after that is the next wait\'s: no clock is started for it');
});

test('with `arrival` too the wait is over at once where nothing is on its way any more, and its clock is called off', async () => {
	const faces = [face('First', '600').start(), face('Second', '600').start()];
	const { s, answers } = patiently(faces);
	faces[0].arrive();
	await settle();
	assert.deepEqual([answers, s.timers.size], [[], 1]);
	s.tick(20);
	faces[1].arrive();
	await settle();
	assert.deepEqual(answers, [{ faces: ['First 600 normal', 'Second 600 normal'], waited: 20, late: false, came: ['First 600 normal', 'Second 600 normal'] }]);
	assert.equal(s.timers.size, 0);
	// (one face alone: there at once, the caller need not wait a limit out for nothing)
	const mono = face('Mono', '600').start();
	const one = patiently([mono]);
	mono.arrive();
	await settle();
	assert.deepEqual([one.answers.map(({ late }) => late), one.s.timers.size], [[false], 0]);
});

test('with `arrival` a first file that failed starts the clock as well, and is not told as one that came', async () => {
	const faces = [face('Never').start(), face('Broken').start()];
	const { s, answers } = patiently(faces);
	faces[1].fail();
	await settle();
	assert.equal(s.timers.size, 1);
	s.tick(FACES_LIMIT_MS);
	await settle();
	assert.deepEqual(answers, [{ faces: ['Never 400 normal', 'Broken 400 normal'], waited: FACES_LIMIT_MS, late: true, came: [] }]);
});

test('without `arrival` no arrival starts a clock: the limit alone, or the last face, ends the wait', async () => {
	for (const how of [{ arrival: false }, { arrival: undefined }]) {
		const faces = [face('Never').start(), face('First').start()];
		const { s, answers } = patiently(faces, how);
		faces[1].arrive();
		await settle();
		s.tick(3600000);
		await settle();
		assert.deepEqual([answers, s.timers.size], [[], 0]);
	}
	const faces = [face('Never').start(), face('First').start()];
	const s = stage(faces);
	whenFaces(s.win, s.doc);
	faces[1].arrive();
	await settle();
	assert.equal(s.timers.size, 1, 'the limit\'s, and no other');
});

test('a limit and `arrival` together: whichever comes first ends the wait, and calls the other off', async () => {
	const early = [face('Never').start(), face('First').start()];
	const one = patiently(early, { limit: 5000 });
	one.s.tick(100);
	early[1].arrive();
	await settle();
	assert.equal(one.s.timers.size, 2);
	one.s.tick(FACES_LIMIT_MS);
	await settle();
	assert.deepEqual([one.answers.map(({ waited, late }) => [waited, late]), one.s.timers.size], [[[100 + FACES_LIMIT_MS, true]], 0]);
	const late = [face('Never').start(), face('First').start()];
	const two = patiently(late, { limit: FACES_LIMIT_MS });
	two.s.tick(FACES_LIMIT_MS - 10);
	late[1].arrive();
	await settle();
	two.s.tick(10);
	await settle();
	assert.deepEqual([two.answers.map(({ waited, came }) => [waited, came]), two.s.timers.size], [[[FACES_LIMIT_MS, ['First 400 normal']]], 0]);
	// (nor does an arrival after the end start one)
	const after = [face('Mono').start()];
	const three = patiently(after, { limit: 0 });
	three.s.tick(0);
	await settle();
	after[0].arrive();
	await settle();
	assert.deepEqual([three.answers.length, three.s.timers.size], [1, 0]);
});

test('the promise is always kept, for a face that cannot say when it is there as well: at the limit', async () => {
	// ("Else a promise of { faces, waited, late, came } that is always kept: once no face is on its way any more, or
	//  `limit` ms later")
	for (const answers of ['throws', 'is no promise']) {
		let asked = 0;
		const strange = {
			family: 'Strange', weight: '400', style: 'normal', status: 'loading',
			get loaded() {
				asked += 1;
				// (the cap: asked without an end, it would hold this file up for good)
				if (asked >= 50) strange.status = 'error';
				if (answers === 'throws') throw new Error('not to be asked');
				return undefined;
			},
		};
		const s = stage([strange]);
		const wait = whenFaces(s.win, s.doc);
		if (wait === null) continue; // (a face that nobody waits for is an answer too, as createArrivals has it)
		let answer = null;
		wait.then((result) => { answer = result; }, () => { answer = 'broken'; });
		for (let turn = 0; turn < 50; turn += 1) await settle();
		assert.ok(asked < 50, `${answers}: the page is asked once, and then the limit is waited for`);
		s.tick(FACES_LIMIT_MS);
		await settle();
		assert.deepEqual(answer, { faces: ['Strange 400 normal'], waited: FACES_LIMIT_MS, late: true, came: [] }, answers);
	}
});

test('a face that an arrival calls for is waited for and named though another file is on its way still', async () => {
	// ("A face that arrives can call for another (the next family of a stack, where a file fails), so the page is looked
	//  at again after every arrival.")
	const [never, broken, next] = [face('Never').start(), face('Broken').start(), face('Next')];
	const { s, answers } = patiently([never, broken, next], {}, () => {
		if (broken.status === 'error' && next.status === 'unloaded') next.start();
	});
	broken.fail();
	await settle();
	// (the browser's own next frame calls for the next family of the stack, whoever else looks)
	if (next.status === 'unloaded') next.start();
	s.tick(100);
	next.arrive();
	await settle();
	s.tick(FACES_LIMIT_MS);
	await settle();
	assert.deepEqual(answers.map(({ came, late }) => [came, late]), [[['Next 400 normal'], true]]);
	assert.deepEqual(answers[0].faces, ['Never 400 normal', 'Broken 400 normal', 'Next 400 normal']);
});

test('a face that is there by its own status as the wait ends, its promise not heard yet, is among those that came', async () => {
	// ("A face that is there by its own status and whose promise has not answered yet has come (a browser says 'loaded'
	//  a moment before it tells whoever listens): it is among `came`.", whenFaces > look)
	const [first, second, third] = [face('First').start(), face('Second').start(), face('Third').start()];
	const s = stage([first, second, third]);
	const answers = [];
	whenFaces(s.win, s.doc).then((result) => answers.push(result));
	// (the browser has the second file and has not said so to those who listen; the third fails in the same moment)
	second.status = 'loaded';
	third.status = 'error';
	first.arrive();
	await settle();
	assert.deepEqual(answers.map(({ came, late, faces }) => [came, late, faces]), [[['First 400 normal', 'Second 400 normal'], false, ['First 400 normal', 'Second 400 normal', 'Third 400 normal']]], 'no face is on its way any more: the wait is over, with the file that is there and without the one that failed');
	// (what the two tell afterwards changes nothing, and starts nothing)
	second.keep();
	third.drop();
	await settle();
	assert.deepEqual([answers.length, s.timers.size], [1, 0]);
});

test('`skip`: a face nobody waits for any more is not among those on their way: with no other there is nothing to wait for, and the page was laid out before that was asked', () => {
	// ("`skip(name)`: true for a face nobody waits for any more (lifecycle.js: one whose limit has run out before); such a
	//  face is not among those on their way here.")
	const faces = [face('"Mono"', '600').start(), face('Sans', '700')];
	// (the layout calls for the second: asked about before it, only the first would be known of)
	const s = stage(faces, () => { if (faces[1].status === 'unloaded') faces[1].start(); });
	const asked = [];
	const skip = (name) => {
		asked.push(name);
		return true;
	};
	assert.equal(whenFaces(s.win, s.doc, { skip }), null);
	assert.deepEqual([asked, s.said.layouts, s.timers.size], [['Mono 600 normal', 'Sans 700 normal'], 1, 0], 'asked by the name a report gives it');
	assert.notEqual(whenFaces(s.win, s.doc, { skip: (name) => name === 'Mono 600 normal' }), null, 'the other one is waited for');
	assert.notEqual(whenFaces(s.win, s.doc, { skip: () => false }), null);
	// (a browser that cannot list its faces is asked about none)
	assert.equal(whenFaces(s.win, { documentElement: s.doc.documentElement }, { skip: () => assert.fail('no face to ask about') }), null);
});

test('`skip`: the wait is over once every face that somebody waits for is there, though one that nobody does is on its way still; that one is not named, nor told as one that came', async () => {
	const [given, mono] = [face('Given').start(), face('Mono').start()];
	const s = stage([given, mono]);
	const answers = [];
	whenFaces(s.win, s.doc, { skip: (name) => name === 'Given 400 normal' }).then((result) => answers.push(result));
	s.tick(30);
	given.arrive();
	await settle();
	assert.deepEqual([answers, s.said.layouts], [[], 1], 'its arrival is nobody\'s: the page is not even looked at again');
	given.status = 'loading';
	s.tick(30);
	mono.arrive();
	await settle();
	assert.deepEqual(answers, [{ faces: ['Mono 400 normal'], waited: 60, late: false, came: ['Mono 400 normal'] }]);
	assert.equal(s.timers.size, 0);
});

test('`skip` is asked again at every look: a face that an arrival calls for, or that somebody else gave up on meanwhile, holds the wait up no longer', async () => {
	// (two waits at once, a choice's count and a print: what the limit of the one ran out on, the other has not to wait for)
	const [first, given, called, last] = [face('First').start(), face('Given').start(), face('Called'), face('Last').start()];
	const s = stage([first, given, called, last], () => { if (first.status === 'loaded' && called.status === 'unloaded') called.start(); });
	const nobody = new Set(['Called 400 normal']);
	const answers = [];
	whenFaces(s.win, s.doc, { skip: (name) => nobody.has(name) }).then((result) => answers.push(result));
	first.arrive();
	await settle();
	assert.deepEqual([called.status, answers], ['loading', []]);
	nobody.add('Given 400 normal');
	s.tick(10);
	last.arrive();
	await settle();
	assert.deepEqual(answers, [{ faces: ['First 400 normal', 'Given 400 normal', 'Last 400 normal'], waited: 10, late: false, came: ['First 400 normal', 'Last 400 normal'] }], 'the one given up on was waited for, and has not come; the one called for never was');
	assert.equal(s.timers.size, 0);
});

// ---------------------------------------------------------------- createArrivals(): a face that has come

test('a face has come when its own promise is kept, whatever the list makes of it before and after', async () => {
	// ("That is heard from the face's own promise (FontFace.loaded), from the moment the face is first seen on its way,
	//  and never read off the document's list of faces afterwards.")
	const mono = face('Mono', '600').start();
	const listed = [mono];
	const s = stage(listed);
	const arrivals = createArrivals();
	const note = arrivals.note(s.doc);
	assert.deepEqual(note.names, ['Mono 600 normal']);
	// (made anew by a change of the rules, let go because no layout calls for it. One that reads 'loaded' itself while its
	//  promise is open is no case of this test: a browser says so only once the file is there, a moment before it tells
	//  whoever listens.)
	for (const status of ['unloaded', 'error', 'loading', 'unloaded']) {
		mono.status = status;
		await settle();
		assert.deepEqual(arrivals.since(note), [], `the list says '${status}': nothing has come`);
		assert.deepEqual(arrivals.note(s.doc).names, ['Mono 600 normal'], `the list says '${status}': the face is awaited still`);
	}
	// (the browser made every face anew: another one of that name stands in the list, and is there; then none at all)
	for (const instead of [[face('Mono', '600', 'normal', 'loaded')], []]) {
		listed.splice(0, listed.length, ...instead);
		await settle();
		assert.deepEqual(arrivals.since(note), [], 'the one that was listened to has not come');
		assert.deepEqual(arrivals.note(s.doc).names, ['Mono 600 normal']);
	}
	mono.keep();
	assert.deepEqual(arrivals.since(note), [], 'not before the promise has told anyone');
	await settle();
	assert.deepEqual(arrivals.since(note), ['Mono 600 normal'], 'its file has come, though the list says it has no file');
	assert.deepEqual(arrivals.since(note), ['Mono 600 normal'], 'and the note says so however often it is asked');
	assert.deepEqual(arrivals.note(s.doc).names, [], 'nobody waits for it any more');
});

test('a face is listened to once, however often it is heeded and noted', async () => {
	// ("heed(faces) listens for these faces, FontFace objects that are on their way, each once.")
	const heard = [];
	const mono = { family: 'Mono', weight: '600', style: 'normal', status: 'loading', loaded: { then: (keep) => heard.push(keep) } };
	const { doc } = stage([mono]);
	const arrivals = createArrivals();
	arrivals.heed([mono, mono]);
	arrivals.heed([mono]);
	const first = arrivals.note(doc);
	const second = arrivals.note(doc);
	assert.equal(heard.length, 1);
	assert.deepEqual([first.names, second.names], [['Mono 600 normal'], ['Mono 600 normal']]);
	heard[0]();
	assert.deepEqual([arrivals.since(first), arrivals.since(second)], [['Mono 600 normal'], ['Mono 600 normal']]);
});

test('a file that failed is no arrival, and its face is awaited no longer; asked for again and come, it is one', async () => {
	// ("A promise that is broken (the file failed) is no arrival: the stand-in is what prints then, and what was
	//  measured in it stands.")
	const mono = face('Mono', '600').start();
	const sans = face('Sans', '600').start();
	const s = stage([mono, sans]);
	const arrivals = createArrivals();
	const note = arrivals.note(s.doc);
	mono.fail();
	await settle();
	assert.deepEqual(arrivals.since(note), []);
	assert.deepEqual(arrivals.note(s.doc).names, ['Sans 600 normal'], 'let go: a note taken now does not name it');
	const anew = face('Mono', '600').start();
	arrivals.heed([anew]);
	const later = arrivals.note(s.doc);
	assert.deepEqual(later.names, ['Sans 600 normal', 'Mono 600 normal']);
	anew.arrive();
	await settle();
	assert.deepEqual([arrivals.since(note), arrivals.since(later)], [['Mono 600 normal'], ['Mono 600 normal']], 'the first note waited for a face of that name too');
});

test('a note names every face that is awaited: what the list shows on its way now, and what was heeded before and has not answered', async () => {
	// ("A note names every face that is awaited when it is taken, the ones the list shows on their way and the ones
	//  heeded before that have not answered yet, whatever the list makes of them in that instant.")
	const heeded = face('Mono', '600').start();
	const shown = face('Sans', '600').start();
	const s = stage([face('Idle'), shown, face('There', '400', 'normal', 'loaded'), face('Broken', '400', 'normal', 'error')]);
	const arrivals = createArrivals();
	arrivals.heed([heeded]);
	const note = arrivals.note(s.doc);
	assert.deepEqual(note.names, ['Mono 600 normal', 'Sans 600 normal'], 'not one that nobody asked for, that is there or that failed');
	// (note() listens for what it found: the list need not show it again)
	shown.status = 'unloaded';
	heeded.status = 'unloaded';
	assert.deepEqual(arrivals.note(s.doc).names, ['Mono 600 normal', 'Sans 600 normal']);
	shown.keep();
	await settle();
	assert.deepEqual(arrivals.since(note), ['Sans 600 normal']);
	assert.deepEqual(arrivals.note(s.doc).names, ['Mono 600 normal']);
});

test('since a note: the faces of the note that came after it, none that came before it and none that it does not name', async () => {
	// ("since(note) names those of the note's faces whose file has come since it was taken"; "a note and an arrival are
	//  told apart by their order alone")
	const [first, second, third] = [face('First').start(), face('Second').start(), face('Third')];
	const s = stage([first, second, third]);
	const arrivals = createArrivals();
	const early = arrivals.note(s.doc);
	assert.deepEqual(arrivals.since(early), [], 'nothing has come at all');
	first.arrive();
	await settle();
	third.start();
	const later = arrivals.note(s.doc);
	assert.deepEqual([early.names, later.names], [['First 400 normal', 'Second 400 normal'], ['Second 400 normal', 'Third 400 normal']]);
	assert.deepEqual([arrivals.since(early), arrivals.since(later)], [['First 400 normal'], []]);
	third.arrive();
	await settle();
	assert.deepEqual([arrivals.since(early), arrivals.since(later)], [['First 400 normal'], ['Third 400 normal']], 'the third was not on its way at the first note');
	second.arrive();
	await settle();
	assert.deepEqual([arrivals.since(early), arrivals.since(later)], [['First 400 normal', 'Second 400 normal'], ['Second 400 normal', 'Third 400 normal']]);
	assert.deepEqual(arrivals.since(arrivals.note(s.doc)), [], 'and a note taken after all of it waits for nothing');
});

test('two faces of one name: a note names the name once, and each of their files is an arrival', async () => {
	// (a family whose rules split it by ranges of characters has several files of one name)
	const latin = face('Mono', '600').start();
	const greek = face('Mono', '600').start();
	const s = stage([latin, greek]);
	const arrivals = createArrivals();
	const early = arrivals.note(s.doc);
	assert.deepEqual(early.names, ['Mono 600 normal']);
	latin.arrive();
	await settle();
	const between = arrivals.note(s.doc);
	assert.deepEqual(between.names, ['Mono 600 normal'], 'the other is awaited still');
	assert.deepEqual([arrivals.since(early), arrivals.since(between)], [['Mono 600 normal'], []], 'the file that came before the second note is not one it waits for');
	greek.arrive();
	await settle();
	assert.deepEqual([arrivals.since(early), arrivals.since(between)], [['Mono 600 normal'], ['Mono 600 normal']]);
	// (one of the two fails: the other's file is an arrival all the same)
	const [good, bad] = [face('Sans').start(), face('Sans').start()];
	const two = createArrivals();
	const note = two.note(stage([good, bad]).doc);
	bad.fail();
	await settle();
	assert.deepEqual(two.since(note), []);
	good.arrive();
	await settle();
	assert.deepEqual(two.since(note), ['Sans 400 normal']);
});

test('a face that cannot be named or asked, or whose `loaded` is no promise, is none that anyone waits for: the ones after it are heeded', async () => {
	// ("a face that cannot be named or asked is none that anyone waits for"; "nor is one that cannot say when it is
	//  there: taken for come at once, it had every count made anew")
	const nameless = { get family() { throw new Error('no name'); }, weight: '400', style: 'normal', status: 'loading', loaded: Promise.resolve() };
	const closed = { family: 'Closed', weight: '400', style: 'normal', status: 'loading', get loaded() { throw new Error('not to be asked'); } };
	const bare = { family: 'Bare', weight: '400', style: 'normal', status: 'loading' };
	const flagged = { family: 'Flagged', weight: '400', style: 'normal', status: 'loading', loaded: true };
	const mono = face('Mono', '600').start();
	const strange = [nameless, closed, bare, flagged];
	const arrivals = createArrivals();
	arrivals.heed([null, undefined, ...strange]);
	const note = arrivals.note(stage([...strange, mono]).doc);
	assert.deepEqual(note.names, ['Mono 600 normal']);
	await settle();
	assert.deepEqual(arrivals.since(note), []);
	mono.arrive();
	await settle();
	assert.deepEqual(arrivals.since(note), ['Mono 600 normal']);
});

test('no faces to heed, a document that cannot list any and no note at all are no trouble', () => {
	const arrivals = createArrivals();
	for (const none of [null, undefined, []]) arrivals.heed(none);
	for (const doc of [null, {}, { fonts: {} }, stage([]).doc]) assert.deepEqual(arrivals.note(doc).names, []);
	for (const note of [null, undefined, {}, { at: 0 }, { at: 0, names: 'Mono 600 normal' }]) assert.deepEqual(arrivals.since(note), [], 'none for no note');
});

/** A rule of a stylesheet: its number, and what its declarations say. */
const ruleOf = (type, said = {}) => ({ type, style: { getPropertyValue: (name) => said[name] || '' } });

/** An @font-face rule. */
const faceRule = (family, src, more = {}) => ruleOf(5, { 'font-family': family, src, ...more });

/** A file inside its rule, and one with an address of its own. */
const INSIDE = 'url("data:font/woff2;base64,d09GMgABAAAAAAA=") format("woff2")';
const FILE = 'url("http://127.0.0.1/assets/fonts/plex-sans.woff2") format("woff2")';

test('the faces whose files came inside the stylesheets are asked for ahead, each by its style, weight and family, and no face with a file of its own', () => {
	const asked = [];
	const doc = {
		fonts: { load: (font) => { asked.push(font); return Promise.resolve([]); } },
		styleSheets: [
			{ cssRules: [ruleOf(1, { color: 'red' }), faceRule('"IBM Plex Mono"', INSIDE, { 'font-weight': '400' }), faceRule('"IBM Plex Sans"', FILE, { 'font-weight': '400' }), ruleOf(4)] },
			{ cssRules: [faceRule('"IBM Plex Mono"', INSIDE, { 'font-weight': '600', 'font-style': 'normal' }), faceRule('Signs', INSIDE), faceRule('Wide', INSIDE, { 'font-weight': '100 900', 'font-style': 'oblique 0deg 10deg' })] },
		],
	};
	assert.equal(askAhead(doc), 4);
	assert.deepEqual(asked, ['normal 400 1em "IBM Plex Mono"', 'normal 600 1em "IBM Plex Mono"', 'normal normal 1em Signs', 'oblique 100 1em Wide']);
	// (a file first and a data: address after it: the browser takes the first it can read, which is a request)
	assert.equal(askAhead({ ...doc, styleSheets: [{ cssRules: [faceRule('Both', `${FILE}, ${INSIDE}`)] }] }), 0);
});

test('a sheet that does not show its rules, a face that cannot be decoded and a browser that lists no faces are no trouble', async () => {
	const asked = [];
	const closed = {
		get cssRules() {
			throw new Error('from another place');
		},
	};
	const doc = {
		fonts: { load: (font) => { asked.push(font); return Promise.reject(new Error('cannot be decoded')); } },
		styleSheets: [closed, { cssRules: [faceRule('One', INSIDE), faceRule('Two', INSIDE)] }],
	};
	assert.equal(askAhead(doc), 2, 'the sheets after it are read, the faces after it asked for');
	assert.deepEqual(asked, ['normal normal 1em One', 'normal normal 1em Two']);
	await settle();
	for (const other of [null, {}, { fonts: {} }, { fonts: { load: () => Promise.resolve([]) } }]) assert.equal(askAhead(other), 0);
});
