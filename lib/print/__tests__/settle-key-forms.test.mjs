/**
 * settle-key-forms.test.mjs: what a settle is kept by (../measure/settle.js, pageKey and FORMS_ONLY) where a choice
 * says what form a kind of thing takes on paper (a dropdown, a set of tabs, an animation, a video, an embedded
 * document) and the page holds none of that kind: the choice has nothing to act on, so the page is made again from
 * the settle that stands, under the same paint and under another. Where the page holds one, where its facts were
 * never counted, and for a choice the settle itself reads, the page is found out afresh as before.
 * Run with `node --test shared/lib/print/__tests__/settle-key-forms.test.mjs`.
 *
 * HOW IT WORKS: a page of t2-paper.mjs is settled, left, and settled in a later stay under other options, with
 * the counts of the page (ctx.facts.has, which lifecycle.js fills from page.js > describePage) given by hand.
 *
 * HOW TO CHANGE IT
 *   A new choice of form gets its line in FORMS and nothing else. A choice that the settle comes to read must
 *   leave FORMS_ONLY in settle.js, and its line here moves to the test of what stays in the key. Every option of
 *   options.js that is in neither list is held to staying in the key by the last test, a new one too: one that is
 *   no choice among values needs a value to be tried with there (OTHER).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OPTIONS, PRESETS } from '../options.js';
import { settle } from '../measure/settle.js';
import { comparable, factsOf, paperView, stepsOf } from './t2-paper.mjs';

/** A page of seven sheets on which a settle writes sheet numbers, a cut rule and a heading's mark (settle-again.test.mjs). */
const PAGE = [
	{ p: 6 }, { h2: 'one' }, { p: 9 }, { pic: 150 }, { p: 12 }, { h2: 'two' }, { p: 8 }, { box: 8 }, { p: 10 },
	{ h2: 'three' }, { p: 14 }, { quote: [{ p: 5 }, { pic: 160 }] }, { p: 10 }, { end: true },
];

/** Each choice of form: the other value it can take, and the count of the page it acts on. */
const FORMS = [
	{ key: 'details', value: 'open', fact: 'details' },
	{ key: 'tabs', value: 'all', fact: 'tabs' },
	{ key: 'anim', value: 'frames', fact: 'animations' },
	{ key: 'video', value: 'card', fact: 'videos' },
	{ key: 'docs', value: 'pages', fact: 'documents' },
];

/** The counts of a page that holds none of any kind, with `more` over them. */
const none = (more = {}) => ({ details: 0, tabs: 0, tabLabels: [], animations: 0, videos: 0, documents: 0, code: 3, sections: 3, ...more });

/**
 * PAGE settled under `first`, left, and settled in a later stay under `then`: whether the second was made again,
 * what the log said of it, its result and the page it left. `has` gives the page's counts at each of the two
 * (undefined: never counted).
 */
function twice(first, then, has, hasThen = has) {
	const view = paperView(PAGE);
	const count = (options, counts) => {
		const ctx = view.enter(options);
		if (counts !== undefined) ctx.facts.has = counts;
		const result = settle(ctx, { standing: view.standing });
		const page = comparable(view.doc);
		ctx.ledger.restore();
		return { result, page };
	};
	const one = count(first, has);
	assert.equal(one.result.converged && one.result.exact, true, 'the first settle ended firm');
	assert.equal('again' in one.result, false);
	const two = count(then, hasThen);
	return { again: two.result.again === true, said: stepsOf(view, 'again'), result: two.result, page: two.page, first: one };
}

/** PAGE settled once under these options, by a view that has kept nothing: what a settle afresh leaves. */
function afresh(options, has) {
	const view = paperView(PAGE);
	const ctx = view.enter(options);
	if (has !== undefined) ctx.facts.has = has;
	const result = settle(ctx, { standing: view.standing });
	return { result, page: comparable(view.doc) };
}

test('the list of the choices of form is the one options.js knows: each is an option with a rule of its own for when it applies', () => {
	for (const { key, value } of FORMS) {
		const entry = OPTIONS.find((one) => one.key === key);
		assert.ok(entry, key);
		assert.ok(entry.values.includes(value) && entry.default !== value, `${key}: ${value} is its other value`);
		assert.equal(entry.when({ has: none() }, {}), false, `${key}: nothing to act on`);
	}
	for (const { key, fact } of FORMS) assert.equal(OPTIONS.find((one) => one.key === key).when({ has: none({ [fact]: 1 }) }, {}), true, `${key}: one ${fact}`);
});

test('the settle leaves these choices out and no other: its own list is this one, key for key', () => {
	// (A choice more in it would do nothing as long as its row in options.js says that it always applies, as the codes'
	// does: every page has one. The day the row said otherwise, a page would be made again under a choice it was not
	// settled with. So the list is read as it is written.)
	const source = readFileSync(new URL('../measure/settle.js', import.meta.url), 'utf8');
	const list = /\nconst FORMS_ONLY = Object\.freeze\(\[([^\]]*)\]\);/.exec(source);
	assert.ok(list, 'the list is where it was');
	assert.deepEqual(Array.from(list[1].matchAll(/'([\w-]+)'/g), ([, key]) => key), FORMS.map(({ key }) => key));
});

for (const { key, value, fact } of FORMS) {
	test(`${key}: on a page that holds none of its kind the choice makes no other page, and on a page that holds one it does`, () => {
		const idle = twice({}, { [key]: value }, none());
		assert.equal(idle.again, true, 'made again from the settle that stands');
		assert.equal(idle.said.length, 1);
		assert.equal(idle.said[0].made, true);
		assert.equal('painted' in idle.said[0], false, 'under the same paint');
		const fresh = afresh({ [key]: value }, none());
		assert.deepEqual(factsOf(idle.result), factsOf(fresh.result), 'the result a settle afresh gives');
		assert.equal(idle.page, fresh.page, 'and the page it leaves');

		const acts = twice({}, { [key]: value }, none({ [fact]: 1 }));
		assert.equal(acts.again, false, 'the page holds one: found out afresh');
		assert.deepEqual(acts.said, [], 'and nothing was tried: the key told the two apart');
	});
}

test('back again: the choice taken off a page that holds none of its kind makes the page again too', () => {
	const back = twice({ video: 'card', tabs: 'all' }, {}, none());
	assert.equal(back.again, true);
});

test('the ink saver on a page without a video is the page under another ink: made again across the paint, the cut rule painted anew', () => {
	const { again, said, result, page } = twice({}, { ...PRESETS.ink }, none());
	assert.equal(again, true);
	assert.equal(said.length, 1);
	assert.equal(said[0].made, true);
	assert.equal(typeof said[0].painted, 'string', 'the log says under which paint the settle it was made from stood');
	const fresh = afresh({ ...PRESETS.ink }, none());
	assert.deepEqual(factsOf(result), factsOf(fresh.result));
	assert.equal(page, fresh.page);
});

test('the ink saver on a page with a video is another page: found out afresh', () => {
	const { again, said } = twice({}, { ...PRESETS.ink }, none({ videos: 2 }));
	assert.equal(again, false);
	assert.deepEqual(said, []);
});

test('"Complete" on a page with nothing closed, no tabs and no animation is the page as on screen', () => {
	assert.equal(twice({ ...PRESETS.screen }, { ...PRESETS.screen, ...PRESETS.complete }, none()).again, true);
	assert.equal(twice({ ...PRESETS.screen }, { ...PRESETS.screen, ...PRESETS.complete }, none({ details: 4 })).again, false, 'one kind is there: its choice counts');
	assert.equal(twice({ ...PRESETS.screen }, { ...PRESETS.screen, ...PRESETS.complete }, none({ animations: 1 })).again, false);
});

test('where the page was never counted every choice stays in the key', () => {
	assert.equal(twice({}, { video: 'card' }, undefined).again, false);
	assert.equal(twice({}, { video: 'card' }, null).again, false);
	assert.equal(twice({}, { video: 'card' }, 'none').again, false, 'counts that are no object');
});

test('a count that cannot be read keeps its choice in the key', () => {
	const broken = () => new Proxy(none(), { get: (target, name) => { if (name === 'videos') throw new Error('no count'); return target[name]; } });
	assert.equal(twice({}, { video: 'card' }, broken()).again, false);
	assert.equal(twice({}, { tabs: 'all' }, broken()).again, true, 'the others are judged as ever');
});

test('the counts are those of the settle at hand: a page that has come to hold a video since is another page', () => {
	assert.equal(twice({}, { video: 'card' }, none(), none({ videos: 1 })).again, false);
	assert.equal(twice({}, {}, none(), none({ videos: 1 })).again, false, 'even with the choice as it was: it is in the key now, and was not before');
	assert.equal(twice({}, {}, none({ videos: 1 }), none({ videos: 1 })).again, true, 'and a page that held one all along is made again as ever');
});

test('what the settle itself reads stays in the key whatever the page holds', () => {
	for (const options of [{ holes: 'off' }, { breaks: 'section' }, { toc: 'off' }, { density: 'compact' }, { size: 'l' }, { paper: 'a4' }, { links: 'off' }, { code: 'wrap' }, { wide: 'landscape' }]) {
		const { again, said } = twice({}, options, none({ links: 0, code: 0, sections: 0 }));
		assert.equal(again, false, JSON.stringify(options));
		assert.deepEqual(said, [], JSON.stringify(options));
	}
});

/** A value to try the options with that are no choice among values. */
const OTHER = { tabsOff: ['a'], sections: ['one'], keep: 8, pages: { one: 2 }, turned: ['#one/p[1]'] };

test('every option but these and those that only paint stays in the key, whatever its own row says of a page that holds nothing it acts on', () => {
	const out = new Set([...FORMS.map(({ key }) => key), 'tone', 'ink']);
	const usual = paperView(PAGE).enter({}).options;
	const tried = [];
	for (const { key, values } of OPTIONS) {
		if (out.has(key)) continue;
		const value = values ? values.find((one) => one !== usual[key]) : OTHER[key];
		assert.notEqual(value, undefined, `${key}: a value to try it with`);
		const { again, said } = twice({}, { [key]: value }, none({ sections: 0, code: 0 }));
		assert.deepEqual([again, said], [false, []], `${key}: ${JSON.stringify(value)}`);
		tried.push(key);
	}
	assert.equal(tried.length, OPTIONS.length - out.size);
});
