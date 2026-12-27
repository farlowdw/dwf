/**
 * lastsheet-lots.test.mjs: what must hold of the thin last sheet (../measure/lastsheet.js) in a whole settle (../measure/settle.js) whatever a page holds. Pages of
 * blocks drawn by lot are laid out on the paper of t3-paper.mjs, settled, and held to the page that the contract names for what their steps said, made without those steps.
 * The pages that are written out for one thing each are in lastsheet-settle.test.mjs; the same for the tries against holes by themselves is in spaces-holes.test.mjs.
 *
 * HOW IT WORKS
 *   drawnPage(seed) and listedPage(seed), which ends with the edition's list of addresses, are the same at every run (lastPages.mjs). SEEDS, LISTED and IN_PARTS are the
 *   pages that are held, each beside what it shows. whateverItHolds(seeds, make) settles each as it comes, again from its notes and once more afresh, and answers the endings
 *   it saw as five sets: of the last sheet, of the holes left after it, of the last sheet of a page kept from smaller spaces, of what had waited for those, and of a list that
 *   an asking had set in columns. A test names those sets to the last ending, so a page that comes to end in another way is seen even where all that must hold of it does.
 *   isBetter(page, than), isSpared(page, than) and went(step, was, now) read off two pages as they lie whether the one is better, whether it is one that is kept in reserve, and which sheet went between them (lastsheet.js: WHICH PAGE IS BETTER, IN RESERVE), by a count of their own (costOf(),
 *   t3-paper.mjs; endsBy(), lastPages.mjs).
 *
 * HOW TO CHANGE IT
 *   A page that ends in another way after a limit or a token was changed on purpose: its seed goes beside those that show what it shows now, and where nothing shows any more
 *   what it did, a script that settles drawnPage(seed) for seeds of its own finds a small page that does. The comments say how many pages were looked through.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeHoles } from '../measure/holes.js';
import { HOLE_FACTORS } from '../measure/lastsheet.js';
import { AFRESH, ANOTHER, ASKED, GATE, HOLE, LEAST, POORER, cameOf, columnsOf, dark, drawnPage, empty, endsBy, facts, firstAsked, isBared, isTight, keptAt, listedPage, littleOf, madeOf, numbersOf, pageOnly, savedBy, settled, sheetsOf, spacedAt, triedByRule, withList, without } from './lastPages.mjs';
import { backInOne, costOf, isCheaper, standsSo, wholePage } from './t3-paper.mjs';

/**
 * Pages drawn by lot among which every ending there is occurs, more than once where so many of them have it, with what can be told wrong of
 * them: numbers that move, holes that stay, rules cut at a sheet's edge or standing at one. (A picture tried in vain is
 * not among them: none of the pages 1 to 12000 has one. TAKEN_FIRST(pictureInABox) in lastsheet-settle.test.mjs is.)
 * And every ending of the holes that are left, after each of the last sheet's that can come before it: the page is settled
 * afresh from smaller spaces, and kept so where that leaves fewer; the last sheet of that page is then full enough, or saved
 * by a picture, or stays as it is; and where none leaves fewer, one with as many holes is kept where it is the better page (lastsheet.js: WITH AS MANY HOLES). And of the pages without a
 * hole for which a picture above a block gave, which smaller spaces may do without (lastsheet.js > borrowed): kept for a sheet less, or for pictures that lose less.
 */
const SEEDS = [
	2, 4, 5, 12, 26, 701, 1055, 71, 1015, // not tried, or more than could go: 71, 1015
	// the least factor saves nothing as the page stands. Settled afresh all the same it has a sheet fewer, at 0.85 (6) or 0.92 (3257); or none fewer (76), or one fewer and a hole more (11203, 732)
	6, 3257, 76, 11203, 732,
	// and where a hole is left no settle is made in the dark, the tries against it are: with the hole as it was they have a sheet fewer at 0.92 (1831, 2314), at 0.85 (4963, 841), none fewer (44, 621). (162: 0.85 closes the hole)
	1831, 2314, 4963, 841, 44, 621, 162,
	40, 152, 312, 245, // settled afresh and given up, with a hole more, half way to 1 and at the least factor as well: 245
	2088, // a hole more at the first factor, and none half way from there to 1: saved at 0.935 (lastsheet.js: A HOLE AT THE FIRST FACTOR)
	1, 69, 91, 493, 514, 1646, 2075, // saved by the spaces
	16061, // a sheet shorter by them, and its last sheet, the one end on it that holds little, does so still: the only such page of 32358 (lastsheet.js, WHICH PAGE IS BETTER: a page to keep)
	3, 11, 56, 77, 227, 254, 334, 760, 861, 897, 993, 3706, // saved by a picture
	// holes left (and 2, 44, 621, 56, 227, 254, 760: no smaller space leaves fewer; 12, 162: 0.85 does)
	109, 159, 25, 303, // no last sheet asked about: fewer at 0.92, at 0.85 alone (25), at 0.92 and as many at 0.85 (303)
	1512, 2674, // a last sheet that nothing saved: 0.92 and 0.85 close the hole, and save it
	4107, // one that a picture saved: then 0.92 (and 1813: 0.85)
	1086, 4498, 7706, 4571, // one that the spaces saved: at 0.87, 0.85 in vain; at 0.925 and at 0.91, 0.85 closes the hole; at 0.85, nothing is left to try
	// the page that is kept ends on a sheet of little: a picture saves it (143, 214 where none had been asked about before, 3752, 1813 where a picture
	// had saved the last one; at 0.92, 0.85 of each), or nothing does (201, and 4498, 9032, 6513 at 0.85: the spaces had saved the last one, or a picture). Past 0.92 without a hole 0.85 was tried for that end (143, 3752, 201)
	143, 214, 3752, 1813, 201, 9032, 6513,
	// no hole left, but a picture above a block gave for one: smaller spaces do no better without it (and 861)
	220, 611, // no last sheet asked about
	241, 1243, 616, // one that nothing saved, one that a picture did, one that the spaces did, at 0.89
	// or they do: at 0.92, where nothing had saved the last sheet, or a picture had, or it is asked about once more in vain; at 0.85, the last sheet not asked about, or saved by a picture
	2931, 470, 1615, 1607, 2276,
	// a hole left that 0.92 closes with a picture above that gives there: 0.85 does no better without it; and the last sheet of that page is saved by a picture (275)
	1656, 275, 2496,
];

/**
 * Pages by lot with a list (listedPage), 4 to 11 addresses each, among which every ending of a last sheet occurs that the pages 1 to 9400 show, and of a list tried in vain and the spaces after it those that the
 * pages up to 29600 do, more than once where so many have it: the list saves the last sheet, or is tried in vain before a picture, the spaces, the spaces with the list or nothing saves it; the same of the
 * page that is kept from smaller spaces, and of the spaces with the list where they had waited for those (lastsheet.js: WHERE HOLES ARE LEFT).
 */
const LISTED = [
	4, 10, 23, 26, // saved by the list
	// and a hole is left, or a picture above a block gave for one (862): no smaller space leaves fewer; 0.92 does, with the list then back in one column (131, 143, 988) or in two still (8258)
	30, 33, 862, 131, 143, 988, 8258,
	1567, 3446, 2097, 5193, 5257, 754, 5414, // and the page that is kept so ends on little too: a picture saves it (2097, 5193, 5257), or nothing (754, 5414)
	68, 1342, 2656, 1874, 6713, // a picture, the list not tried by itself; a hole that 0.92 or 0.85 closes: the last sheet is full enough then, or saved by a picture once more (1874), or by nothing (6713)
	4721, 3261, // a picture, and the page ends on few lines once more: asked about a second time, in vain
	496, 776, 1978, 2643, 5948, 6365, // the list in vain, then a picture; a hole left: 1978, 2643; or closed by smaller spaces: 5948, 6365
	13402, 13896, 13321, // and the page that is kept so is saved by its list, or by nothing (13321)
	24, 5057, 6941, 4228, 5633, // the spaces, the list not tried by itself; a hole left: 4228, 5633
	1153, 2256, 934, 18015, 6287, // the list in vain, then the spaces; a hole left: 934, 18015; or closed by smaller ones yet: 6287
	11697, 19655, // a sheet shorter by them, and the last one holds little still: once a look had vouched for it, and once by a try against a hole, which stays (one each of 27237 pages)
	// settled afresh all the same, where the least factor saves nothing: a sheet fewer at 0.92 (3534, 9204: the list in vain before) and at 0.85 (2918); and by the tries, the hole as it was, where one is left (1991, 7456)
	3534, 9204, 2918, 1991, 7456,
	5176, // the list in vain, and a hole more by the spaces at the first factor: saved half way from there to 1, with the hole that was left, which no smaller spaces close
	// The list in vain and the spaces by themselves too; then the spaces with the list in columns save the sheet. By themselves the spaces: saved nothing at their least and settled
	// afresh (365, 679); or, seen to save it, settled afresh saved nothing, or left a hole for the sheet (7488, 11908; 6496); were more than the one sheet could give (12751)
	365, 679, 7488, 11908, 6496, 12751,
	// and with a hole left they wait for the tries against it, which keep nothing (6535, 7421, 5224; 1389: with a hole more at the first factor, and saved half way from there to 1), or a page with fewer holes: saved by its list then (2215), or full
	// enough (1119, 10545)
	6535, 7421, 5224, 1389, 2215, 1119, 10545,
	// (a hole left, and what is said is said of the last settle, half way to 1: it saves no sheet (5224, and 3808, 5936, 22234 below), or leaves a hole as those before it did, the one such page up to 22234: 17449)
	17449,
	90, 159, 645, 5521, 7774, 10785, // no last sheet asked about; the page that is kept is saved by its list, by nothing after it (645, 5521), or by a picture (7774, 10785)
	// a list too low to be tried by itself: the spaces with it save the sheet (1, 7589, 9779; a hole left: 146); or a picture does, and the page that is kept then is saved by its list (11916)
	1, 7589, 146, 9779, 11916,
	3, 13, 34, 480, 4481, 31, 7688, // no last sheet asked about, and the page that is kept is full enough (34), saved by a picture (480, 4481), or by nothing (31, 7688)
	// The spaces with the list in columns in vain. Why, and what the spaces alone had come to:
	15, 55, 25, 56, 6209, // the least factor saves no sheet with it, nor a settle afresh without; a hole left: 25 (0.85 closes it), 56, 6209
	313, 706, 3808, 22234, 1208, 1688, 5083, 8698, // settled afresh it saves none (1208 to 8698: the least factor alone had not); a hole left: 3808, 22234, 5083, 8698
	// it saves one and leaves a hole, at every factor it is settled at (58 to 1302: the least factor alone had saved none; 28405: settled afresh it had not); a hole left: 5936, 9865, 1302
	3833, 5443, 5936, 9865, 58, 1546, 1302, 28405,
	2989, // the least factor saves no sheet with it; alone it had saved none either, and settled afresh all the same one, with a hole for it
	337, 464, 541, 129, // more than the sheets before could give, with the list as well; or by the spaces alone (541, 129), and with the list the least factor saves none
	// and after the list was tried by itself: the least factor saves none (17885, 28935), or a hole is left for the sheet (24757, 12463, and here a hole that stays; 12109: settled afresh the spaces
	// alone had saved none; 25013: they had left a hole as well)
	17885, 28935, 24757, 12463, 12109, 25013,
];

/**
 * Pages by lot whose sections each begin a new sheet (drawnPage, `parts`), with a list at their end and without one, among which every ending of a last sheet occurs that more than one part brings to the pages 1 to 8900 (a page of which no part ends
 * on little ends as one of SEEDS or LISTED does): an earlier part's end is asked about in the last sheet's place, or once more after the list or a picture had saved that; the page's own ends a part; and where the page that stands
 * has a sheet fewer and still the one that was asked about, another that held little went, or none of those (`gone`, lastsheet.js: WHICH PAGE IS BETTER).
 */
const IN_PARTS = {
	listed: [
		// the list saves the last sheet, then the spaces bring a part's end back; the list stays in columns, or is back in one (814); a hole left: 3186; no look had vouched for it: 1001; or they bring another end back (16124)
		814, 914, 3186, 1001, 16124,
		// and then they do not: the least factor saves no sheet, more than the sheets before could give (466, 523, 1976), settled afresh in vain (16222), a hole left for it (2813); a hole left: 312, 1976, or closed by smaller spaces: 8278
		143, 182, 312, 466, 523, 1976, 16222, 2813, 8278,
		147, 574, 881, 54, 6608, 1912, // a picture saves it, and then they do not: more than could be given, settled afresh in vain, the least factor; a hole closed by smaller spaces after that (54, 6608), or left (1912)
		7160, // or they do
		185, 97, 2120, 6476, // the same as 147 to 1912, the list tried in vain first; a hole left: 6476
		18, 140, 1591, 3232, 3973, 316, 20, 744, 11, 520, 308, // a part's end alone: the spaces save the sheet (a hole left: 140, closed by smaller ones yet: 1591, 3232, 3973; half way to 1, after a hole at the first factor: 316), or do not
		3009, 4141, // settled afresh all the same they do, or by the tries against a hole, which stays
		3760, // and those in vain
		39, 373, 42, 294, 2097, 199, // the page's own last sheet, saved by its list, or by the spaces with it, no part ending on little
		1, 392, 561, 2845, 2672, 1419, 1459, 1368, // the spaces and the spaces with the list in vain, for each reason
		349, 30, // no last sheet asked about, and the page that is kept from smaller spaces ends on little
		6449, 760, 11228, 6531, 14345, 8119, // the page's own last sheet asked about, and another one went (a hole left: 760), or none of those that held little; no look had vouched for it: 11228, 8119
		// and another one went where a hole was left: the least factor, which has the one asked about back, is not settled for it then; with the list in columns two sheets go there, the one asked about does not, and no hole is left to try for
		43247,
		5302, 7011, 2356, // a part's end asked about, and another one went (a hole left: 7011), or none of them
		1966, // settled afresh it has a sheet fewer, and is held to cost no less: no page to keep
		4203, // and a sheet fewer by a try against a hole, which stays
	],
	drawn: [
		1270, 2464, 7802, 3160, // a picture saves it, then the spaces bring a part's end back and the picture is as large as it was; a hole left: 7802; no look had vouched for it: 3160
		667, 760, 864, 165, 5076, 2300, 1757, 907, 8830, // and then they do not
		4141, // or the tries against a hole do
		28, 1005, 953, 112, // a break the page asks for opens the last sheet; a hole left: 1005 (0.85 closes it), 953 (0.92), 112
		2738, // settled afresh it has a sheet fewer, still its own last one that holds little, and a new one: held to cost less all the same, so it is kept
		6449, 3998, 7636, 4548, 3232, 3973, 3009, 3300, 678, 3760, 7497, 452, 7030, // a part's end alone, asked about in its place
		7593, 17652, // and as 2738; and by a try against a hole, which stays
		21802, // a look had vouched for a better page, and the settle leaves ends that hold less: no page to keep
		8341, 3096, 7816, 903, // the page's own last sheet asked about, and another one went; a hole left: 3096, 7816; a picture gave for one: 903
		5153, 7011, 2356, 3787, 2681, // a part's end asked about, and another one went, or none of those that held little; no look had vouched for it: 3787; and by a try against a hole, which stays: 2681
	],
};

const listInVain = (ends) => ends.map((end) => `the list in vain, ${end}`);
/** A set of endings in order, and what ends stand in it behind `first` ('list: none left' as 'none left' behind 'list'). */
const sorted = (all) => [...all].sort();
const behindOf = (all, first) => sorted(all).filter((end) => end.startsWith(`${first}: `)).map((end) => end.slice(first.length + 2));

/**
 * Which sheet went between two pages as they lie, `was` and `now` (littleOf), for a step that says what it asked about (lastsheet.js: WHICH PAGE IS BETTER): undefined where "the sheet that was asked about is back"; where it "still holds little" 'another' if an
 * "end that held little is back", and else 'none'.
 */
function went(step, was, now) {
	const asked = [...was].find(([, sheet]) => sheet === (step.part || step.sheets))[0];
	if (!now.has(asked)) return undefined;
	return [...was.keys()].some((end) => !now.has(end)) ? 'another' : 'none';
}

/** Whether `page` is held to cost less than `than`, each as it came of a settle ({ p, result }), by the price and with no new bare end: "a page that has more ends of SHORT_FULL or less than the page it is held against has ends of BARE_NEAR or less is never the better one for a sheet". */
const isCheap = (page, than) => isCheaper(costOf(page.p), costOf(than.p)) && !isBared(endsBy(page.p), endsBy(than.p));
/** Whether a page has a sheet fewer than another, at no price in holes. */
const isShorter = (page, than) => page.result.sheets < than.result.sheets && empty(page.result) <= empty(than.result) + 0.05 + 1e-9;
/** Whether `page` is better than the one that stood: "it has fewer sheets and is held to cost less by WORTH of a sheet or more, at no price in holes ... and with no new bare end". */
const isBetter = (page, than) => isShorter(page, than) && isCheap(page, than);
/** Whether `page` is one that is kept in reserve beside the one that stood: "refused for its new bare end ALONE, that would else be the better one by the price, and that has at least RESERVE_ENDS ends fewer that hold LAST_FILL or less". */
const isSpared = (page, than) => isShorter(page, than) && isCheaper(costOf(page.p), costOf(than.p)) && isBared(endsBy(page.p), endsBy(than.p)) && endsBy(page.p).few <= endsBy(than.p).few - 2;
/** Whether what a step says is of the settle that is made "half way from its factor to 1", after a first one that left a hole. */
const isHalfWay = (step) => step.afresh === true && !HOLE_FACTORS.includes(step.factor);

/**
 * Holds the pages make(seed) to what must be so whatever a page holds (the tests below), and each to the page that the contract names for what its steps say, made without them. Answers the endings that were seen: `endings` of
 * the last sheet (cameOf(); where the asking that follows a sheet saved by the list or a picture found something: ', then '), `ofHoles` of the holes that are left after it, `ofKept` of the last sheet of a page that is kept from
 * smaller spaces, `ofLate` of what had waited for those, and `ofList` of a list of addresses that an asking had set in columns before the spaces were made smaller. A page that the tries keep is told with why the other factor was tried after it, and
 * 'with as many' where its holes are as many as they were. `ofReserve` has the pages that stand from the reserve (isSpared()), `ofBared` whether a try was refused for a new bare end that had a hole fewer, or none.
 */
function whateverItHolds(seeds, make) {
	const [endings, ofHoles, ofKept, ofLate, ofList, ofReserve, ofBared] = Array.from({ length: 7 }, () => new Set());
	for (const seed of seeds) {
		const p = make(seed);
		const original = wholePage(p.doc);
		const plain = make(seed);
		const old = without(plain);
		// (every second page with a layout that stands, as the browser's does, and is never read stale)
		const deps = seed % 2 ? { standing: p.standing, measure: undefined } : {};
		const { result, step, part, spaces, ended, late, back, lasts, laid, issues } = settled(p, deps);
		const about = `page ${seed}: ${JSON.stringify(lasts)}, ${JSON.stringify(spaces)}`;
		const ending = !step ? 'not tried' : `${cameOf(step)}${part ? `, then ${cameOf(part)}` : ''}`;
		endings.add(ending);
		const saved = Boolean(step && step.saved);
		// what stands of it: the first answer, or that of the asking after it, whose spaces brought back what the list or a picture had, and an earlier part's end or the page's own as well
		const stands = part && part.saved ? part : step;
		const kept = Boolean(spaces && spaces.kept);
		const bySpaces = (saved && stands.factor) || 1;
		// the page as it is made, and with its list in the columns that an asking had set it in where the tries against holes begin (lastsheet.js: "The list of addresses that an asking set in columns stands so in the tries")
		const own = () => make(seed);
		const asListed = (columns) => () => {
			const one = make(seed);
			one.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', String(columns));
			return one;
		};
		const set = [part, step].find((one) => one && one.saved && one.list) || null;
		const named = set ? asListed(set.list) : own;
		// the page that stands there: as its steps left it, as those spaces make it from the start, or as the first asking left it, by the list or a picture
		const before = !saved ? { p: plain, ...old } : stands.factor ? spacedAt(named, stands.factor) : firstAsked(own);
		const came = madeOf(before.p, before.result);
		const pages = new Map(); // what each try comes to
		const rule = triedByRule({ factor: bySpaces, list: set ? set.list : 0, ...came }, (factor, givers, columns) => {
			const one = spacedAt(columns > 1 ? named : own, factor, givers);
			pages.set(`${factor}, ${columns}`, madeOf(one.p, one.result));
			return pages.get(`${factor}, ${columns}`);
		});
		const taken = kept ? pages.get(`${rule.kept}, ${rule.columns}`) : null;
		const after = taken && spaces.tried.at(-1).factor < spaces.kept ? (taken.holes ? ', not 0.85' : taken.borrowed ? ', though a picture gives there' : ', though it ends on a few lines') : '';
		const made = !kept ? 'in vain' : `${spaces.kept}${taken.holes && taken.holes === came.holes ? ' with as many' : ''}${after}`;
		ofHoles.add(`${saved ? ending : 'not saved'}: ${!spaces ? (result.holes.left.length ? 'not asked' : 'none left') : `${came.holes ? '' : 'a picture gave, '}${made}`}`);

		assert.deepEqual(issues, [], about);
		// whatever was done, it is on no more sheets, and no more of them is left empty
		assert.ok(result.sheets <= old.result.sheets, about);
		assert.ok(empty(result) <= empty(old.result) + 0.05 + 1e-9, `${about}: ${empty(result)} of a sheet empty, ${empty(old.result)} before`);
		if (saved) assert.ok(step.to < old.result.sheets && old.result.sheets === step.sheets && stands.to <= step.to, about);
		// (settle.js: "an earlier part's end that holds little is asked about as on any such page". Where the spaces do not bring that back, the page is the one the first asking left)
		if (part) assert.ok(part.saved ? part.factor && part.to < step.to : result.sheets <= step.to, about);
		// (lastsheet.js: WHICH PAGE IS BETTER, read off the page that was asked about and the one that stands as they lie: every page that the spaces brought is a better one, or stands from the reserve "where nothing else is better"; `gone` tells of one that has the sheet that was asked about still. The
		// least factor was settled then as well, "where that settle is not the answer, once more", and is none either: not better, or with that sheet still; and it is not held to cost less than the one that stands by a quarter of a sheet.
		// But not where a hole was left: "past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark", and "no settle is made in the dark while a hole is left", but by the asking after the tries, `late`)
		const told = (one, was, now, listed) => {
			const had = littleOf(was.p);
			const spared = isSpared(now, was);
			if (spared) ofReserve.add(seed);
			assert.ok(isBetter(now, was) || spared, `${about}: ${JSON.stringify([costOf(was.p), costOf(now.p), endsBy(was.p), endsBy(now.p)])}`);
			assert.equal(one.gone, went(one, had, littleOf(now.p)), `${about}: which sheet went`);
			// (settled in the dark at the least factor: the milder one was no answer)
			const inTheDark = one.late || !was.result.holes.left.length;
			const [least, mild] = [0.85, 0.92].map((factor) => ((one.gone && inTheDark) || (one.afresh && one.factor === 0.85 && factor === 0.92) ? spacedAt(listed, factor) : null));
			const isAnswer = (page) => isBetter(page, was) && went(one, had, littleOf(page.p)) === undefined;
			if (least) assert.ok(!isAnswer(least) && !(isBetter(least, was) && (spared || isCheap(least, now))), `${about}: at the least factor ${JSON.stringify([costOf(least.p), isAnswer(least)])}`);
			if (one.afresh && one.factor === 0.85) assert.ok(!isAnswer(mild) && !(spared && isBetter(mild, was)), `${about}: at 0.92 ${JSON.stringify(costOf(mild.p))}`);
			// (A HOLE AT THE FIRST FACTOR: "Where the first settle of a way saves the sheet for a better page and leaves a hole that the page had not, one settle is made half way from its factor to 1". So at one of the two factors that this one is
			// half way from, down to half a percent, the page is a better one but for the price in holes)
			if (isHalfWay(one)) {
				const first = [2 * one.factor - 1, 2 * one.factor - 0.995].map((at) => spacedAt(listed, Math.round(at * 200) / 200));
				assert.ok(first.some((page) => page.result.sheets < was.result.sheets && isCheap(page, was) && empty(page.result) > empty(was.result) + 0.05 + 1e-9), `${about}: ${one.factor} is half way to 1 from a factor that leaves a hole`);
				// ("On a page that has holes left, asked before the tries against them (`wait`), it is the LAST settle of its way ... made only where no settle that a look vouches for gave a page that would do": at the least factor there is none)
				if (was.result.holes.left.length && !one.late) assert.ok(!isBetter(spacedAt(listed, 0.85), was), `${about}: ${one.factor} is settled at after 0.85`);
			}
		};
		const asked = part ? firstAsked(own) : { p: plain, ...old };
		if (saved && stands.factor) told(stands, asked, before, named);
		// (and settled in the dark in vain: neither factor has a better page)
		const inVain = (one, was, listed) => {
			for (const factor of (one && !one.saved && one.afresh && one.afresh.at) || []) {
				const page = spacedAt(listed, factor);
				assert.ok(!isBetter(page, was) && !isSpared(page, was), `${about}: settled in vain at ${factor}`);
			}
		};
		inVain(part || step, asked, named);
		// the holes are asked about on the page as it stands then: the one whose last sheet was saved, or the one the steps left
		if (spaces) assert.equal(spaces.sheets, saved ? stands.to : old.result.sheets, about);
		if (spaces && !saved) assert.equal(spaces.holes, old.result.holes.left.length, about);
		const tries = ({ factor, list, sheets, holes }) => [factor, sheets, holes, ...(list ? [list] : [])];
		// (a try that is known was not made: the asking before had settled the page at that factor, and what is told of it is what the page is, as of any other. lastsheet.js: NOTHING SETTLED TWICE. A step names one settle
		// and no other, the one whose page stands or, in vain, the last one: with a hole left that is the one half way to 1, where it was made, after the least factor's. lastsheet.js: A HOLE AT THE FIRST FACTOR)
		const settledAt = [step, part].flatMap((one) => (one ? [one, one.both || {}].flatMap(({ factor, afresh }) => [factor, ...((afresh && afresh.at) || [])]) : [])).concat([step, part].some((one) => one && one.factor && !HOLE_FACTORS.includes(one.factor) && (!one.saved || isHalfWay(one))) ? 0.85 : []);
		for (const { factor, known } of spaces ? spaces.tried : []) if (known) assert.ok(settledAt.includes(factor), `${about}: known at ${factor}`);
		assert.deepEqual(spaces ? [spaces.sheets, spaces.holes, spaces.tried.map(tries), spaces.kept, spaces.list] : [before.result.sheets, came.holes, [], false, undefined], [came.sheets, came.holes, rule.tried, rule.kept, rule.kept && set ? rule.columns : undefined], about);
		// (NO NEW BARE END: "the try tells how many it has (`bare`) and is no better page". One that is known tells what the page came to and no more)
		if (spaces) assert.deepEqual(spaces.tried.map(({ bare, known }) => (known ? 'known' : bare)), spaces.tried.map(({ known }, nth) => (known ? 'known' : rule.bared.get(nth))), `${about}: the bare ends of each try`);
		if (rule.bared.size) ofBared.add(`${rule.tried.some(([, , holes], nth) => rule.bared.has(nth) && holes < came.holes) ? 'a hole fewer' : 'no hole fewer'}`);

		// THE PAGE THAT STANDS AT THE END, made without the steps
		let end = before;
		if (kept) {
			// the page settled afresh: fewer holes than that one had, on no more sheets, from one of the two factors, under the one that stood. Where that one had no
			// hole left, but a picture above a block had given for one: no hole either, and a sheet less, or as many with its pictures drawn smaller by less
			const now = madeOf(p, result);
			// (as many holes: only where the page that stood ended on a few lines, on fewer sheets. Which of the pages it is triedByRule() has said)
			const asMany = came.little && now.holes === came.holes && now.sheets < came.sheets;
			assert.ok(came.holes ? now.holes < came.holes || asMany : now.holes === 0 && (now.sheets < came.sheets || now.lost < came.lost - 0.03), `${about}: ${JSON.stringify([came, now])}`);
			assert.ok(result.sheets <= spaces.sheets, about);
			assert.equal(result.spaces, spaces.kept, about);
			assert.ok(HOLE_FACTORS.includes(result.spaces) && result.spaces < bySpaces, about);
			// the page its spaces give when they are that small from the start, its last sheet saved where its list or a picture saves it
			end = keptAt(rule.columns > 1 ? named : own, spaces.kept, rule.givers);
			// what was told of it is the page as its steps left it; and of its last sheet what came of asking
			assert.equal(ended ? ended.sheets : end.result.sheets, spaces.tried.find((one) => one.factor === spaces.kept && one.list === spaces.list).sheets, about);
			assert.equal(!ended ? null : ended.saved ? savedBy(ended) : 'nothing', end.by, about);
			if (ended) assert.deepEqual([ended.saved, ended.to || ended.why, 'factor' in ended], [end.by !== 'nothing', end.by !== 'nothing' ? end.result.sheets : 'the spaces have given already', false], about);
			ofKept.add(`${saved ? ending : 'not saved'}: ${ended && ended.tried && ended.tried.list ? 'the list in vain, ' : ''}${end.by || 'full enough'}`);
		} else {
			assert.equal(ended, null, `${about}: only a page that is kept is asked about its last sheet as one whose spaces have given`);
			if (late) ofLate.add(`${saved ? ending : 'not saved'}: ${cameOf(late)}`);
			// (what had waited: the page its spaces make from the start, with the list in the columns it stood in, or was set in beside them)
			if (late && late.saved) {
				end = spacedAt(asListed(late.list), late.factor);
				told(late, before, end, asListed(late.list));
			}
		}
		// the list of addresses back in one column, where an asking had set it in columns, the spaces were made smaller after that, and the page loses nothing by it (lastsheet.js > listBack)
		const factor = kept ? spaces.kept : late && late.saved ? late.factor : bySpaces;
		const [standing, setAt] = [kept ? rule.columns > 1 : Boolean(set), (set && set.factor) || 1];
		let setBack = null;
		if (standing && factor < setAt) {
			const was = standsSo(end.p, end.result);
			// (a picture that gave for the last sheet of the page that is kept stands as it was drawn: the same page, its list set in one column by hand)
			const byHand = () => {
				const list = end.p.doc.querySelector('.pe-end ol');
				list.removeAttribute('data-pe-end-cols');
				const { sheets } = end.p.lay();
				const now = { p: end.p, result: { ...end.result, sheets } };
				if (!backInOne(was, standsSo(now.p, now.result))) list.setAttribute('data-pe-end-cols', String(set.list));
				return now;
			};
			const one = kept && end.by === 'picture' ? byHand() : spacedAt(own, factor, kept ? rule.givers : true);
			const loses = !backInOne(was, standsSo(one.p, one.result));
			ofList.add(`${kept ? 'kept' : late && late.saved ? 'late' : 'then a part'}: ${loses ? 'in columns' : 'in one'}`);
			if (!loses) [setBack, end] = [{ sheets: was.sheets, list: 1, back: true, to: one.result.sheets }, one];
		}
		assert.deepEqual(back, setBack, about);
		assert.equal(wholePage(p.doc) === wholePage(end.p.doc), true, `${about}: nothing is left over from the page before, nor of what was tried`);
		assert.deepEqual(pageOnly(result), pageOnly(end.result), about);
		assert.equal(result.spaces, factor < 1 ? factor : undefined, about);
		if (factor === 1 && !kept) {
			// (the list is set in columns, or a picture drawn smaller, on the page as it was settled: what was closed before is still told)
			assert.deepEqual(result.holes.closed.slice(0, old.result.holes.closed.length), old.result.holes.closed, about);
			if (!saved) assert.deepEqual([p.ctx.ledger.size, facts(result)], [plain.ctx.ledger.size, facts(old.result)], about);
		}
		// a list stands in columns where it saved a last sheet in this settle, by itself or with the spaces, and is not back in one: that of the page that first stood (it then stands so through whatever smaller
		// spaces are tried, for an earlier part's end as for the holes), that of the page that was kept, or that of the page whose last sheet had waited; and in one wherever else
		const gave = (one) => Boolean(one && one.saved && one.list);
		if (p.doc.querySelector('.pe-end')) assert.equal(columnsOf(p), (standing && !setBack) || gave(late) || gave(ended) ? '2' : null, about);
		// the sheets, the numbers and the holes the result tells of are those of the page as it lies
		assert.equal(laid.sheets, result.sheets, about);
		assert.deepEqual(numbersOf(p), sheetsOf(p, laid), about);
		assert.equal(result.tightened, isTight(p), `${about}: what the result says of the closing lines is what the page shows`);
		assert.equal(p.strays, 0, `${about}: a box was read outside a layout`);
		const once = wholePage(p.doc);
		// (a page that was kept as it does without a picture above a block is asked without one here too)
		const holes = closeHoles(p.ctx, (why, read) => p.measure(p.ctx, { read }), new Map(), { tries: 0, ...(kept && !rule.givers ? { givers: false } : {}) });
		assert.equal(wholePage(p.doc), once, `${about}: a hole was still to close`);
		assert.deepEqual(holes.left.map((hole) => hole.el), result.holes.left.map((hole) => hole.el), about);

		// settled again from its notes, and afresh: the same page, its spaces not made smaller a second time
		const again = settled(p, deps);
		assert.equal(again.result.again, true, about);
		assert.equal(wholePage(p.doc), once, `${about}: again`);
		assert.deepEqual(facts(again.result), facts(result), about);
		const afresh = settled(p, { ...deps, again: false });
		assert.equal(wholePage(p.doc), once, `${about}: afresh`);
		assert.deepEqual([afresh.lasts, afresh.spaces, facts(afresh.result)], [lasts, spaces, facts(result)], about);

		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc), original, `${about}: given back`);
	}
	return { endings, ofHoles, ofKept, ofLate, ofList, ofReserve, ofBared };
}

test('whatever a page holds: never a sheet more, never a hole more, the page as it was where nothing is saved and no better page is kept from smaller spaces, and settled again it is the same page', () => {
	const { endings, ofHoles, ofKept, ofLate, ofList } = whateverItHolds(SEEDS, (seed) => drawnPage(seed));
	// (LEAST by itself: with a hole left no settle is made in the dark, and nothing waits on a page without a list)
	assert.deepEqual(sorted(endings), ['not tried', GATE, LEAST, dark(AFRESH), dark(HOLE), AFRESH, HOLE, 'spaces', 'spaces, none went', 'spaces in the dark', 'spaces half way to 1', 'picture'].sort(), 'every ending was seen');
	// (what these pages show. After a sheet that was saved, 0.92 with as many at 0.85 is not among them)
	const gave = ['0.92', '0.85', 'in vain'].map((made) => `a picture gave, ${made}`);
	const [thin, asMany] = ['0.92, though it ends on a few lines', ['0.92 with as many, not 0.85', '0.85 with as many']];
	const holes = {
		'not saved': ['none left', '0.92', '0.92, not 0.85', '0.92, though a picture gives there', thin, '0.85', ...asMany, 'in vain', ...gave, `a picture gave, ${thin}`],
		picture: ['none left', '0.92', thin, '0.85', 'in vain', ...gave],
		spaces: ['none left', 'not asked', '0.85', 'in vain', gave[2]],
		'spaces, none went': ['none left'],
		'spaces in the dark': ['none left'],
		'spaces half way to 1': ['none left'],
	};
	assert.deepEqual(sorted(ofHoles), Object.entries(holes).flatMap(([after, ends]) => ends.map((end) => `${after}: ${end}`)).sort(), 'and every ending of the holes');
	// (after a last sheet that the spaces saved: of 11229 pages drawn so none is kept that a picture saves then)
	const lasts = { 'not saved': ['full enough', 'picture', 'nothing'], picture: ['full enough', 'picture', 'nothing'], spaces: ['full enough', 'nothing'] };
	assert.deepEqual(sorted(ofKept), Object.entries(lasts).flatMap(([after, ends]) => ends.map((end) => `${after}: ${end}`)).sort(), 'and of the last sheet of a page that is kept');
	assert.deepEqual([sorted(ofLate), sorted(ofList)], [[], []], 'without a list nothing waits for the tries against holes');
});

test('and so it is of a page that ends with a list of addresses: the list stands in two columns where it saved a last sheet, by itself or with the spaces, and in one wherever else', () => {
	const { endings, ofHoles, ofKept, ofLate, ofList } = whateverItHolds(LISTED, (seed) => listedPage(seed));
	// (Why the spaces by themselves saved nothing, and why they did not with the list in columns. After a list that was tried by itself no page 1 to 29600 shows more: none has them settled
	// afresh with the list and no sheet saved then, and none wants more than its sheets could give with both. lastsheet.test.mjs has each way out of that asking.)
	assert.deepEqual(sorted(endings), [
		'not tried', 'list', 'picture', 'spaces', 'both', 'spaces in the dark', ...listInVain(['picture', 'spaces', 'both', 'spaces, none went', 'spaces in the dark', 'spaces half way to 1']),
		...[[dark(AFRESH), LEAST], [dark(AFRESH), AFRESH], [dark(AFRESH), HOLE], [dark(HOLE), LEAST], [AFRESH, AFRESH], [AFRESH, HOLE], [HOLE, HOLE], [GATE, dark(AFRESH)]].map(withList), GATE,
		...listInVain([[dark(AFRESH), LEAST], [dark(AFRESH), HOLE], [AFRESH, HOLE], [HOLE, HOLE]].map(withList)),
		// (with a hole left the spaces with the list wait)
		...[LEAST, AFRESH, HOLE].map((why) => `${why}, waits`), ...listInVain([LEAST, AFRESH].map((why) => `${why}, waits`)),
		...[LEAST, AFRESH].map((both) => `picture, then ${withList([dark(AFRESH), both])}`),
	].sort(), 'every ending was seen');
	assert.deepEqual(behindOf(ofHoles, 'list'), ['0.85', '0.92', '0.92, not 0.85', '0.92, though a picture gives there', '0.92, though it ends on a few lines', 'a picture gave, in vain', 'in vain', 'none left'], 'of the holes after a sheet that the list saved');
	// (a list that saved the first last sheet stands in columns in the page that is kept as well, or is back in one: it has given, and a picture alone is left to ask)
	assert.deepEqual(behindOf(ofKept, 'list'), ['full enough', 'nothing', 'picture'], 'of the last sheet of the page that is kept then');
	assert.deepEqual(sorted(ofList), ['kept: in columns', 'kept: in one'], 'and of the list on it');
	// (lastsheet.js, WHERE HOLES ARE LEFT: a page with a hole is not saved so before the tries against it, and the asking after them comes last)
	assert.deepEqual(sorted(ofHoles).filter((end) => /both: /.test(end)), ['both: a picture gave, in vain', 'both: none left', 'the list in vain, both: none left'], 'of the holes after a sheet that the spaces saved with the list');
	// (and "no settle is made in the dark while a hole is left": where one had saved the sheet, none was)
	assert.deepEqual(['spaces', 'spaces in the dark'].flatMap((end) => [end, ...listInVain([end])]).map((end) => behindOf(ofHoles, end)), [
		['in vain', 'none left', 'not asked'], ['0.85', 'in vain', 'none left'], ['none left'], ['none left'],
	], 'and by themselves');
	// (but half way to 1 one is made whatever is left: a look had vouched for the first factor)
	assert.deepEqual(behindOf(ofHoles, listInVain(['spaces half way to 1'])[0]), ['in vain']);
	assert.deepEqual(behindOf(ofHoles, 'not saved').filter((end) => /as many/.test(end)), ['0.85 with as many', '0.92 with as many, not 0.85'], 'and with the hole as it was, where nothing had saved it');
	assert.deepEqual(sorted(ofKept).filter((end) => !end.startsWith('list: ') && /list$|the list in vain, \w+$/.test(end)), [
		'not saved: list', 'not saved: the list in vain, nothing', 'not saved: the list in vain, picture', 'picture: list', 'the list in vain, picture: list',
	], 'and where the list had not saved the first');
	// (the spaces with the list alone had waited: "by themselves they were asked before", or could not give what is wanted)
	assert.deepEqual(sorted(ofLate), ['both', 'both half way to 1', ...[[ASKED, dark(AFRESH)], [ASKED, AFRESH], [ASKED, HOLE]].map(withList)].map((end) => `not saved: ${end}`).sort(), 'and of what had waited for the tries against holes');
});

test('and so it is of a page whose sections each begin a new sheet: an earlier part\'s end is asked about where the page\'s own last sheet is not, or once the list or a picture saved that, and never on a sheet more than those left it', () => {
	const part = (end) => `a part: ${end}`;
	const then = (first, ends) => ends.map((end) => `${first}, then ${part(end)}`);
	const waits = `${LEAST}, waits`;
	const few = '0.92, though it ends on a few lines';
	const listed = whateverItHolds(IN_PARTS.listed, (seed) => listedPage(seed, { parts: true }));
	assert.deepEqual(sorted(listed.endings), [
		'not tried', 'list', 'both', 'the list in vain, both', ...[[dark(AFRESH), LEAST], [dark(AFRESH), HOLE], [AFRESH, AFRESH], [GATE, dark(AFRESH)]].map(withList), GATE, waits, ...listInVain([waits]),
		// (a part's end is never asked about with the list in columns, "which gives nothing for it": nothing waits for the tries against holes then, and with a hole left the least factor's look is all that is said)
		// (a hole at every factor it is settled at: only IN_PARTS.drawn has such a page, once the settle half way to 1 is made)
		...['spaces', 'spaces in the dark', 'spaces half way to 1', dark(AFRESH), dark(ANOTHER), LEAST, AFRESH, GATE].map(part),
		// (lastsheet.js: WHICH PAGE IS BETTER, a page to keep. The page's own last sheet asked about, and a part's end)
		'both, another went', 'spaces, another went', 'spaces in the dark, another went', 'spaces, none went', 'spaces in the dark, none went', ...['spaces, another went', 'spaces, none went'].map(part),
		...then('list', ['spaces', 'spaces in the dark', 'spaces, another went', dark(AFRESH), LEAST, AFRESH, HOLE, GATE]), ...then('picture', ['spaces', dark(AFRESH), LEAST, AFRESH, GATE]),
		...then('the list in vain, picture', [dark(AFRESH), LEAST, AFRESH, GATE]),
	].sort());
	const drawn = whateverItHolds(IN_PARTS.drawn, (seed) => drawnPage(seed, { parts: true }));
	assert.deepEqual(sorted(drawn.endings), [
		'a break the page asks for opens it', 'spaces, another went', 'spaces in the dark, none went', ANOTHER,
		...['spaces', 'spaces in the dark', 'spaces, another went', 'spaces, none went', 'spaces in the dark, none went', dark(AFRESH), LEAST, AFRESH, HOLE, GATE].map(part),
		...then('picture', ['spaces', 'spaces in the dark', dark(AFRESH), LEAST, AFRESH, HOLE, GATE]),
	].sort());
	assert.deepEqual(then('list', ['spaces', dark(AFRESH), LEAST]).map((end) => behindOf(listed.ofHoles, end)), [['in vain', 'none left'], ['none left'], [few, 'in vain']], 'and of the holes that are left after both askings');
	assert.deepEqual(then('picture', [dark(AFRESH), LEAST]).map((end) => behindOf(listed.ofHoles, end)), [['none left'], ['0.85', few, 'in vain']]);
	// (a part's end is one of those that hold little: with the hole as it was a page is kept that ends there no more, where nothing had been saved, and where a picture had saved the page's own last sheet)
	assert.deepEqual([behindOf(listed.ofHoles, 'not saved'), behindOf(drawn.ofHoles, 'not saved'), behindOf(drawn.ofHoles, then('picture', [LEAST])[0])].map((ends) => ends.filter((end) => /as many/.test(end))), [
		['0.85 with as many', '0.92 with as many, not 0.85'], ['0.85 with as many', '0.92 with as many, not 0.85'], ['0.85 with as many'],
	]);
	assert.deepEqual([part('spaces'), part('spaces, another went'), 'spaces, another went'].map((end) => behindOf(drawn.ofHoles, end)), [
		['0.85', '0.92', 'a picture gave, in vain', 'in vain', 'none left', 'not asked'], ['none left', 'not asked'], ['a picture gave, in vain', 'in vain', 'none left', 'not asked'],
	]);
	// the list of addresses that an asking had set in columns, once the spaces were made smaller after that: for a part's end, or against a hole
	assert.deepEqual([sorted(listed.ofList), sorted(drawn.ofList)], [['kept: in columns', 'kept: in one', 'then a part: in columns', 'then a part: in one'], []]);
	// what had waited for the tries against holes, which kept nothing: of the page's own last sheet the spaces with the list, and nothing of a part's end
	assert.deepEqual([sorted(listed.ofLate), sorted(drawn.ofLate)], [['not saved: both', `not saved: ${withList([ASKED, dark(AFRESH)])}`].sort(), []]);
});
