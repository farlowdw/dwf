/**
 * last9-again.test.mjs: the closing lines' own space and the last sheet, asked of the page as it stands (../measure/settle.js, the end
 * of settleSteps; ../measure/lastsheet.js > A PICTURE FIRST; ../measure/breaks.js > tightenEnd, spareTight, isTight), in whole settles
 * of pages that are really laid out (t3-paper.mjs). Four things are held here:
 *   - what a settle says of the closing lines is what the page shows, however often their space was taken and given back;
 *   - the space is asked for once more at the settle's end, also where a round gave it back;
 *   - where it is taken there and a hole is left, the holes are asked for once more, and the sheets numbered again where that closes one (closedLast);
 *   - the holes are looked for again until a look closes none, and what every look closed is told;
 *   - a picture that saves the last sheet gives what the closing lines' space does not, and the closing lines then stand close.
 * (The closing lines stand CLOSE where the space above them was taken: MARKS.tight. That space is 26.67 px, and 12 where they are close.)
 * lb2-last-sheet.test.mjs has the page these were found on; lastsheet.test.mjs and lastsheet-settle.test.mjs the last sheet's rules.
 * Run with `node --test shared/lib/print/__tests__/last9-again.test.mjs`.
 *
 * HOW IT WORKS
 *   drawn(seed, last, options) is a page drawn by lot, the same at every run; pageOf(blocks) one that is written out. ended(p) settles a
 *   page and says how it ends, its `story` with a letter for each thing that happened, in order:
 *     H the holes were asked for, T the closing lines' space was taken, G a round gave it back,
 *     P a picture saved the last sheet, S the page's spaces did, N nothing did,
 *     K a hole was left and smaller spaces left fewer (or as many on fewer sheets, where the page ended on a few lines): the page is kept so, V they did not, and the page is as it was before them.
 *   The letters of the settles that were made for a P, an S or an N stand before it, those of the settles in vain too: a page whose last sheet the look at the
 *   least factor does not save is settled afresh from smaller spaces all the same, twice (lastsheet.js > SETTLED AFRESH ALL THE SAME), but where a hole is left: no H stands before that N.
 *   (And three times where the first of them saves the sheet and leaves a hole: half way from its factor to 1 comes between. lastsheet.js > A HOLE AT THE FIRST FACTOR.)
 *   An H follows a T at the settle's end where a hole was left before the space was taken: what it brings back may have filled that hole (settle.js, the end of settleSteps).
 *   A settle takes two H, and one more for each look after the numbers that closed a hole: they are looked for again until a look closes none (settle.js > HOLE_LOOKS).
 *   A page that ends with a hole left is settled afresh from smaller spaces (lastsheet.js > fewerHoles), once or twice: the letters
 *   between what came before and the K or V are of those settles, each of which takes the closing lines' space, or not, by itself. So is
 *   one without a hole where a picture above a block gave for it, which smaller spaces may do without: K then says that they do, for a sheet
 *   less or with pictures that lose less. A try that is known has no letters: the page was settled at that factor for its last sheet and is no better so, and it is not made again (lastsheet.js > NOTHING SETTLED TWICE).
 *   What comes after a K is of the last sheet of the page that is kept, where that holds little: P a picture saved it (after an H, as the
 *   holes are asked for once more with the picture drawn), N nothing did. The spaces are not asked for it again: no S comes there.
 *   After a V nothing comes: what waits for those tries is the spaces with the list of addresses in columns alone (lastsheet.js > WHERE HOLES ARE LEFT), and no page here has such a list.
 *   STORIES are pages of every story that 60640 pages by lot told (the seeds 1 to 7520 and 8001 to 15640, with a picture at the end and without, and each so
 *   in short), one or two small ones of each, and of a few more. (Since a picture above a block gives for it, holes.js > giveRoom, the pages 902, 1463, 732,
 *   1278, 1504, 1949 and 79 tell another one than they did: they stand under what they tell now; 1463, 732 and 1949 are among those whose tries ask whether
 *   smaller spaces do without that picture. And since a page is settled afresh all the same where the least factor saves nothing, 728, 374, 13, 1161, 366 and
 *   5357 do. THGHN none of the 60640 told then: that nothing is settled for the last sheet, with no hole left, is so only where it wants more than the sheets
 *   before could give, as that of 1150 does. And since no settle is made for it in the dark while a hole is left, 13, 1161, 13990, 8122, 11169 and 2517 tell a story that ends with the V, and of 14072, 14752, 9614, 2396, 366 and 15585 the tries keep the
 *   page that saves the sheet: a K where such a settle had come after the V. And since a page without a hole that ends on a few lines has the second factor tried as well, a story ends on HHKN or HHKHP after a single try only where the second is known.
 *   And since a hole at the first factor has the page settled half way to 1 as well, and nothing is settled twice, 2278, 2145, 2217, 6110, 175, 528, 709, 4479, 4663 and 9422 tell longer stories before the N, or shorter ones after it.) What a page gave BEFORE (the settle asked again only where it had never taken the space, and
 *   the picture was asked for the closing lines' space as well) was measured once, by a script on the engine of that time: the numbers stand here to compare
 *   with, no test runs that engine.
 *
 * HOW TO CHANGE IT
 *   A page of STORIES or of the tables that tells another story after a limit was changed on purpose: draw others with drawn() and take
 *   one that tells it. TAKEN_AGAIN: the blocks' heights are reckoned in the comment above them, and ended(p).story says whether a changed
 *   page still goes that way. A number in a table is what ended(p) says. The test of a box over the last edge holds a fault older
 *   than what the rest of the file holds: tightenEnd leaves out of what has to come back what a box draws a second time (holes.js >
 *   footBefore tells it as `again`, as lastsheet.js leaves it out).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKS, readTight, TIGHT_GIVE_PT, writeTight } from '../measure/breaks.js';
import { closeHoles } from '../measure/holes.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';

/** What the closing lines' space gives, px: 11pt of its 20. (The 12 px under a block are no more than the 9pt that are left: nothing else has to go.) */
const GIVES = (TIGHT_GIVE_PT * 96) / 72;

/** What goes where the last block has 48 px of its own below it: those stand above the closing lines, and 12 where they are close. */
const WIDE = 48;
const WIDE_GIVES = WIDE - 12;

/** The share of a sheet that has to be free besides the space for the closing lines to have it back (breaks.js > SPARE_ROOM, which is not exported). */
const SPARE = 0.1;

/**
 * A page of blocks drawn by lot, the same at every run; `last`: the height of a picture that ends it, or null; `below`: a space of its own
 * under the last block, px; `bare`: the places, among its pictures, of those in whose stead a block without a picture stands, as high, which can give
 * nothing for a block under it. (lb2-last-sheet.test.mjs draws the same pages.)
 */
function drawn(seed, last, { most = 22, least = 5, contents = true, below = null, bare = [] } = {}) {
	let at = seed * 7919 + 13;
	const next = (limit) => {
		at = (at * 16807) % 2147483647;
		return at % limit;
	};
	const p = paper();
	const blocks = Array.from({ length: least + next(most) }, () => ({ kind: next(20), lines: 1 + next(9), height: 100 + next(520), width: 200 + next(460) }));
	const isHead = (block) => Boolean(block) && block.kind >= 12 && block.kind < 15;
	const headed = blocks.map((block, i) => isHead(block) && i < blocks.length - 1 && !isHead(blocks[i + 1]));
	const ids = headed.flatMap((yes, i) => (yes ? [`part-${i}`] : []));
	if (contents && ids.length) p.contents(...ids);
	let pictures = 0;
	blocks.forEach(({ kind, lines, height, width }, i) => {
		if (headed[i]) p.heading(`Part ${i}`, `part-${i}`);
		else if (kind === 10 || kind === 11) p.quote(lines);
		else if (kind > 14) {
			pictures += 1;
			if (bare.includes(pictures)) p.piece(height);
			else p.picture(height, { width });
		} else p.words(lines);
	});
	if (last) p.picture(last, { width: 300 });
	p.colophon();
	if (below) lastBlock(p).style.setProperty('margin-bottom', `${below}px`);
	return p;
}

/** The block the closing lines stand under. */
const lastBlock = (p) => p.doc.querySelector('.pe-colophon').previousElementSibling;

/** Shorter pages, without a contents list: the second way the pages were drawn. */
const SHORT = Object.freeze({ most: 16, least: 3, contents: false });

/** A page by its blocks: ['words' | 'quote', lines], ['picture', height]. */
function pageOf(blocks) {
	const p = paper();
	for (const [kind, size] of blocks) {
		if (kind === 'picture') p.picture(size, { width: 300 });
		else p[kind](size);
	}
	p.colophon();
	return p;
}

/** What happened to a page while it was settled, a letter for each thing (see the header); `lent`: smaller spaces were asked for a picture that gave, and no hole was left. */
function storyOf(p) {
	const tight = (data, mark) => data.marks.some((one) => one.mark === mark);
	const { steps } = p.log.read();
	const lent = steps.some(({ name, data }) => name === 'spaces' && data.holes === 0);
	return steps.map(({ name, data }) => {
		if (name === 'holes') return 'H';
		if (name === 'break-marks') return tight(data, MARKS.tight) ? 'T' : '';
		if (name.startsWith('round#')) return tight(data, `-${MARKS.tight}`) ? 'G' : '';
		if (name === 'last-sheet') return data.saved ? (data.picture ? 'P' : 'S') : 'N';
		if (name === 'spaces') return data.kept ? 'K' : 'V';
		return '';
	}).join('') + (lent ? ' lent' : '');
}

/**
 * The times a settle set the closing lines close at its END (settle.js, the end of settleSteps; where they were at its start the holes come next, here the numbers), each as the log
 * tells what came before and after it: { left, asked, tails, numbered }. `left`: the holes that the asking before it had left; `asked`: what the asking that comes at once after the numbers
 * says, or null where none comes; `tails`, `numbered`: whether the listings' last lines are asked about after that (tails.js: on a page that has a place to open), and the sheets numbered once more.
 */
function closedLast(p) {
	const { steps } = p.log.read();
	const isMeasure = ({ name }) => name.startsWith('measure#');
	/** What the next measure from a place of the log on was made for. */
	const nextFor = (i) => (steps.slice(i).find(isMeasure) || { data: {} }).data.why;
	return steps.flatMap(({ name, data }, i) => {
		if (name !== 'break-marks' || !(data.marks || []).some((one) => one.mark === MARKS.tight) || nextFor(i) !== 'number') return [];
		const { left } = steps.slice(0, i).findLast((step) => step.name === 'holes').data;
		const past = steps.findIndex((step, k) => k > i && !step.name.startsWith('round#') && !(isMeasure(step) && step.data.why === 'number'));
		if (nextFor(past) !== 'holes') return [{ left, asked: null, tails: false, numbered: false }];
		const end = steps.findIndex((step, k) => k > past && step.name === 'holes');
		const [next, after] = steps.slice(end).filter(isMeasure).map((step) => step.data.why);
		return [{ left, asked: steps[end].data, tails: next === 'tails', numbered: (next === 'tails' ? after : next) === 'number' }];
	});
}

/** The scale each picture of the page is drawn at, of its own height. */
const scalesOf = (p) => Array.from(p.doc.querySelectorAll('img')).map((picture) => p.sizeOf(picture).height / picture.naturalHeight);

/**
 * Settles a page and says how it ends: { sheets, tight, told, story, last, spaces, scales, free, saves }. `tight`: the closing lines carry the
 * mark; `told`: what the result says of them; `last`: what the last sheet's step said first, of the page that is kept for its fewer holes where it is
 * asked, or null; `spaces`: the factor the page's spaces are drawn at; `free`: the px left under the closing lines with their space above them, whether it stands there or was taken; `saves`: the
 * sheets the page would take less with the closing lines close (0 where they are). `gives`: what goes with the space, px; `measure`: the
 * page's measure, where it is not the paper's own. `holes`: what the result says of them.
 */
function ended(p, gives = GIVES, measure = p.measure) {
	const { sheets, tightened, converged, spaces = 1, holes } = settle(p.ctx, { measure });
	assert.equal(converged, true);
	const end = p.doc.querySelector('.pe-colophon');
	const tight = end.hasAttribute(MARKS.tight);
	const { steps } = p.log.read();
	const own = steps.slice(steps.findIndex(({ name, data }) => name === 'spaces' && data.kept) + 1);
	const [last = null] = own.filter(({ name }) => name === 'last-sheet').map(({ data }) => data);
	let could = null;
	let under = 0;
	measure(p.ctx, { read: (api) => {
		could = readTight(p.ctx, api);
		under = api.H - (end.getClientRects()[0].bottom - p.doc.body.getBoundingClientRect().top);
	} });
	let saves = 0;
	if (could) {
		assert.ok(Math.abs(could.gives - gives) < 1e-9, `${could.gives} px go`);
		const mark = p.ctx.ledger.mark();
		writeTight(p.ctx, could);
		saves = sheets - measure(p.ctx, {}).sheets;
		p.ctx.ledger.rollback(mark);
	}
	return { sheets, tight, told: tightened, story: storyOf(p), last, spaces, scales: scalesOf(p), free: under - (tight ? gives : 0), saves, holes };
}

/**
 * Pages whose space is taken, given back, and taken again at the settle's end. No page of 64000 drawn by lot does it: the holes have to
 * close one more at their second asking, AFTER the round that gave the space back, and the page's end has to miss a sheet by less than
 * the 14.67 px again. So these are reckoned (Letter: 879 px a sheet, 12 px between two blocks, a line of 20, the closing lines 40 under
 * their space of 26.67).
 *
 * The first: sheet 1 holds 739 px, and the picture of 134 misses it by 6. Sheet 2 holds 134 + 12 + 685 = 831, and the three lines miss it.
 * Sheet 3 holds 60 + 12 + 111 + 12 + 355 = 550, and the picture of 741 stands alone on sheet 4: the one of 130 misses that by 4. Sheet 5
 * would hold 130 + 12 + 684 (33 lines and two spaces) + 26.67 + 40 = 892.67: 13.67 too much, and the space is TAKEN.
 *   The holes: the pictures of 134, 111 and 130 are drawn at nine tenths and close their three short feet. The end comes up by 142 px, its
 * sheet has the room, and a round GIVES the space BACK. The picture of 741 had its two turns while sheet 3 had no room for it; now that
 * the three lines and the 111 px have gone from there, the second asking draws it at 0.675 and closes that hole. The one of 130 has its
 * own size again, and sheet 4 holds what sheet 5 did at first: 892.67 px. A third asking, made because the second closed one, finds nothing to do.
 * The space is TAKEN AGAIN, and nothing is drawn smaller for it.
 */
const START = [['picture', 739], ['picture', 134], ['picture', 685], ['words', 3], ['picture', 111], ['picture', 355]];
const TAKEN_AGAIN = [
	{
		blocks: [...START, ['picture', 741], ['picture', 130], ['words', 11], ['words', 11], ['words', 11]],
		sheets: 4,
		scales: [1, 0.896, 1, 0.892, 1, 0.675, 1],
		before: 'the picture of 130 px drawn at 0.864 saved the sheet',
	},
	{
		// (678 + 12 + 190 = 880: it misses sheet 4 by one px and is drawn at 0.93 there, too near its own size to be given it again. So no
		// picture is left on the sheet before the last that could give: 177 + 12 + 624 + 66.67 = 879.67 px, two thirds of a px too much.)
		blocks: [...START, ['picture', 678], ['picture', 190], ['words', 10], ['words', 10], ['words', 10]],
		sheets: 4,
		scales: [1, 0.896, 1, 0.892, 1, 0.736, 0.932],
		before: 'every space of the page drawn at 0.99 saved it',
	},
	{
		// (found by lot from such a start, then cut down: its spaces at 0.85 save the sheet and leave a hole, so they are not taken.
		// It ends with two holes: 607 px of sheet 4 are taken before the picture of 424, which was drawn at 0.941 of its size, 399 px, to stand under the
		// 11 lines before it and has them no more above it, and 628 of sheet 5 before that of 503. So it is settled afresh from smaller spaces, twice, two looks
		// each, in vain: with those at 0.85 the two would have 0.648 and 0.454 of the size they are drawn at. Nor can the picture of 455 above the first hole give
		// for it: that misses its sheet by 607 + 12 + 399 - 879 = 139 px, by 129 from the least spaces, and 0.28 of the 455 are 127.4. One of 468 px, as the page
		// was found, does from the spaces at 0.85, at 0.72 of its size, and no hole is left then.)
		blocks: [
			...START.slice(0, -1), ['picture', 323], ['picture', 704], ['words', 7], ['picture', 455], ['picture', 424], ['picture', 217],
			['picture', 503], ['words', 19], ['words', 9], ['words', 8], ['words', 9], ['quote', 6], ['words', 4],
		],
		// (its holes are asked for once more after the space was taken again, as two are left)
		story: 'THGHHTHHHHHV',
		sheets: 7,
		scales: [1, 0.896, 1, 0.892, 1, 0.756, 1, 0.941, 1, 1],
		before: 'nothing saved it: 8 sheets',
	},
];

/** For every story small pages by lot that tell it: [seed, last picture's height, how it is drawn]. */
const STORIES = {
	HH: [[1, null], [20, null, SHORT], [50, null, SHORT]],
	// the last sheet holds little, and nothing saves it: more than the sheets before could give
	HHN: [[1150, null, SHORT]],
	// or no sheet less at the least factor, and none once it is settled afresh all the same, twice; or it was to save one, and does not once it is settled so, once or twice; or it saves one and leaves a hole
	HHHHN: [[2224, 148]],
	HHHHHHN: [[1835, null, SHORT], [728, 96, SHORT]],
	// or it leaves a hole at the first factor, and does so half way from there to 1 and at the least one (2278), or saves nothing there
	HHHHHHHHN: [[2278, null]],
	// the space was taken in such a settle, given back there or not, and went with it (at its end, over a hole that was left: the holes are asked for once more)
	HHHHTHHHHHN: [[2145, 125]],
	HHHHTHHHHHTHN: [[2217, null]],
	HHTHHHHHHN: [[6110, 130]],
	HHHHTHGHN: [[9799, null, SHORT]],
	HHTHGHHHN: [[10173, null], [6783, null, SHORT]],
	HHTHGHTHGHN: [[13186, 142, SHORT]],
	THH: [[186, null, SHORT], [9, null], [65, 245]],
	// only at the settle's end, after the holes and the numbers
	HHT: [[686, 142, SHORT], [3986, null, SHORT], [82, null]],
	THGH: [[1897, 149, SHORT], [301, 331, SHORT], [2937, 129, SHORT], [169, null]],
	THGHHHHHN: [[374, 98], [10392, null, SHORT], [10736, null]],
	THGHTHGHHHN: [[4979, 83, SHORT]],
	THGHTHGHTHGHN: [[11524, 148]],
	HHHP: [[352, null, SHORT], [525, null, SHORT], [16, 152]],
	// a picture saved the sheet with the closing lines close, and that sheet then had the room for their space
	HHHGP: [[3282, null, SHORT], [1384, 68, SHORT], [2392, 64]],
	// taken, given back, and written once more with the picture
	THGHHP: [[7191, null, SHORT], [173, 61, SHORT]],
	HHHHS: [[1389, 153, SHORT], [1398, null, SHORT]],
	HHHHHHS: [[1494, null, SHORT]],
	THGHHHS: [[5790, 90, SHORT]],
	// settled afresh from smaller spaces, and the space taken there: at the start, given back, at the end
	HHTHHS: [[1099, null, SHORT], [202, null]],
	HHHHTHHS: [[7737, null, SHORT]],
	HHTHGHS: [[592, null, SHORT], [193, null]],
	HHTHGHHHS: [[9096, null, SHORT]],
	HHHHTS: [[1580, null, SHORT], [818, null]],
	HHHHHHTS: [[10205, null]],
	// a hole is left: from smaller spaces, two looks each, it is left again
	HHHHHHV: [[2, 134], [13, null, SHORT], [902, null]],
	THHHHHHV: [[1438, null, SHORT]],
	THGHHHHHV: [[301, 97]],
	// the space was taken in one of those settles or in both, given back there or not, and went with them
	HHHHTHHV: [[2590, 190, SHORT]],
	HHHHTHGHV: [[678, 246, SHORT]],
	HHTHHHHV: [[2156, 332, SHORT]],
	HHTHGHHHV: [[55, 295]],
	HHTHHTHHV: [[1919, 263, SHORT]],
	HHTHGHTHGHV: [[10078, null, SHORT]],
	HHHHHHTHV: [[4177, 109]],
	THHTHHHHV: [[280, 220, SHORT]],
	THHTHHTHHV: [[709, 193, SHORT], [1278, 66, SHORT]],
	THHTHGHHHV: [[13733, null, SHORT]],
	THGHTHGHHHV: [[8163, null]],
	THGHTHGHTHHV: [[4084, 268]],
	THGHTHGHTHGHV: [[1522, 274]],
	// after a last sheet that nothing saved, that a picture saved, that the spaces did (at 0.94 or more both are tried after it, under it 0.85 alone)
	// (one try alone: at 0.85 the page had been settled for its last sheet, and is no better so. 528: after a hole at the first factor and the settle half way to 1)
	HHHHNHHV: [[175, null]],
	HHHHHHHHNHHV: [[528, 96]],
	HHHPHHHHV: [[958, null, SHORT]],
	THGHHPHHHHV: [[1324, null, SHORT]],
	HHHGPHHHHV: [[5972, null], [3863, null]],
	HHHPTHHHHV: [[86, null, SHORT]],
	HHHPHHTHHV: [[578, null]],
	HHHPHHTHGHV: [[12711, null, SHORT]],
	HHHPTHHTHHV: [[300, null, SHORT]],
	HHHGPTHHTHHV: [[11801, null, SHORT]],
	HHHPHHHHTHV: [[3223, null]],
	HHHPHHTHHHTHV: [[10590, null, SHORT]],
	HHHHSHHV: [[2278, null, SHORT]],
	HHTHHSHHV: [[2442, null, SHORT]],
	HHHHTHSHHV: [[12178, null]],
	HHHHSHHHHV: [[11215, 115, SHORT]],
	HHTHHSHHHHV: [[408, null, SHORT]],
	HHHHTHSHHHHV: [[3342, null]],
	// after a last sheet that no look vouches for, on a page with a hole left: no settle is made for it in the dark, the tries settle the page at those factors, and neither saves it
	HHNHHHHV: [[13, 141], [1161, null, SHORT], [13990, null, SHORT]],
	THGHNHHHHV: [[8122, null]],
	// and the space taken at the start of the settle from 0.92
	HHNTHGHHHV: [[11169, null]],
	THGHNTHGHHHV: [[2517, null]],
	// no hole is left, but a picture above a block gave for one: smaller spaces are asked whether they do without it, and at neither factor they do better (the
	// words of a story are the same as where a hole is left: these stand by themselves, `lent`)
	'HHHHHHV lent': [[7960, null, SHORT], [119, 369, SHORT]],
	'THGHHHHHV lent': [[4130, 170, SHORT]],
	'HHNHHHHV lent': [[3700, null, SHORT]],
	'HHHHHHNHHHHV lent': [[3909, 93], [9302, 134]],
	'HHHPHHHHV lent': [[1949, null, SHORT], [3909, 93, SHORT]],
	// (the picture's sheet had the room for the closing lines' space again)
	'HHHGPHHHHV lent': [[8505, 145]],
	'HHHGPHHTHGHV lent': [[732, null, SHORT]],
	'HHHHSHHHHV lent': [[4377, 109, SHORT]],
	'HHHHSHHV lent': [[144, null], [2189, null]],
	// (and the space taken in one of the settles before, or in more)
	'HHTHHHHV lent': [[13124, 248, SHORT]],
	'HHTHGHHHV lent': [[12952, 184]],
	'HHTHHTHHV lent': [[13377, 309]],
	'HHTHGHTHGHV lent': [[14194, 238, SHORT]],
	'HHHHTHHV lent': [[3623, null, SHORT]],
	'HHHHTHGHV lent': [[4377, 309, SHORT]],
	'THHTHGHHHV lent': [[5494, 302, SHORT]],
	'THHTHHTHHV lent': [[2235, 255]],
	'THHTHGHTHHV lent': [[10564, null]],
	'THGHTHHTHHV lent': [[11236, 292, SHORT]],
	// (a try without the picture that gave is another page than the one that was settled for the last sheet with it: both are made)
	'HHHHTHHHHHNHHHHV lent': [[709, null]],
	'HHHPHHHHTV lent': [[3909, null, SHORT]],
	'HHHPHHTHGHV lent': [[9619, null]],
	'HHHGPHHHHTHV lent': [[6592, null]],
	'HHHGPHHTHHV lent': [[306, null]],
	'HHHHTSHHV lent': [[2754, null, SHORT]],
	'HHHHTSHHHHV lent': [[11962, null]],
	// (a picture saved the last sheet, and the page ended on little once more: asked about a second time, in vain. lastsheet.js > A SHEET SAVED IS THE ANSWER)
	'HHHGPHHHHNHHHHV lent': [[349, 73]],
	// or one does: at 0.92, at 0.85, where a picture had saved the last sheet too, where the closing lines had been close, and on a last sheet of little
	'HHHHK lent': [[4479, 329, SHORT], [902, 286, SHORT]],
	'HHHHHHK lent': [[8386, 298, SHORT]],
	'HHHGPHHK lent': [[7279, null, SHORT], [8953, null, SHORT]],
	'HHHGPHHHHK lent': [[1463, null, SHORT], [968, null]],
	'HHTHHK lent': [[4553, 221, SHORT]],
	'HHTHGHHHK lent': [[11141, 77]],
	'HHHHTHHK lent': [[9273, null, SHORT], [10788, 216]],
	'THHHHHHK lent': [[7942, 286, SHORT]],
	// (5357, 69: its first smaller spaces won exactly three hundredths of a picture's size, which is not more than three: the next are tried, and kept. 4479, 4663 and 9422 are kept from the first
	// ones, and end on a few lines: the next are asked for those, and are known. The page that is kept has no picture that gave, so the one that was settled at 0.85 for the last sheet, with such pictures, stands for the try)
	'HHHHHHNHHHHKN lent': [[5357, 69, SHORT], [939, null]],
	'HHHHHHNHHKN lent': [[4479, null, SHORT]],
	'HHHHHHNHHHHKHP lent': [[5357, null, SHORT]],
	'HHHHHHNHHKHP lent': [[4663, 91, SHORT]],
	'HHHGPHHHHNHHKN lent': [[9422, 74]],
	'HHHGPTHGHHHNTHGHKHP lent': [[9422, null]],
	// smaller spaces leave fewer: at 0.92, or only at 0.85
	HHHHK: [[1475, null, SHORT], [154, null]],
	HHHHHHK: [[2040, null, SHORT], [919, null, SHORT]],
	HHNHHK: [[423, 111, SHORT]],
	// or as many, on a sheet less than the page that ended on a few lines (lastsheet.js > WITH AS MANY HOLES): at 0.92, where 0.85 does no better than that, and at 0.85 alone; and the space taken in the one that is kept
	HHNHHHHK: [[732, 144, SHORT], [14072, null, SHORT], [14752, null], [9614, null], [2396, null, SHORT]],
	THGHNHHHHK: [[11528, null], [366, 102, SHORT]],
	HHNTHHTHHK: [[15585, 105]],
	// the closing lines are those of the page that is kept: loose, where a picture had them tight or the first settle had
	HHHPHHK: [[33, null, SHORT]],
	HHHPHHHHK: [[353, 121, SHORT]],
	HHHGPHHK: [[5351, null]],
	THHHHK: [[1578, 246]],
	THHHHHHK: [[938, null, SHORT]],
	THGHHHK: [[10276, 172, SHORT], [5307, null]],
	// the space taken in the settle that is kept, at its start or at its end, or in the one before it
	HHTHHK: [[6, 282]],
	HHHHTK: [[1578, null]],
	HHHHHHTK: [[9755, 95]],
	HHHHTHHK: [[1563, null, SHORT]],
	HHTHHHHK: [[10681, 157]],
	HHTHGHHHK: [[4084, 268, SHORT]],
	HHTHGHTHHK: [[14481, 357, SHORT]],
	HHHPTHHK: [[9101, null]],
	HHHPTHHHHK: [[9224, null, SHORT]],
	THHTHHHHK: [[5477, 209, SHORT]],
	THHTHHTHHK: [[14682, 294]],
	THGHTHHK: [[5040, 240]],
	THGHTHGHTHHK: [[12513, 141, SHORT]],
	HHHHTHSHHK: [[10083, null]],
	HHHHTHSHHHHK: [[8676, null]],
	// and given back there
	HHTHGHK: [[1229, 233]],
	HHHHTHGHK: [[2416, 172]],
	THHTHGHK: [[357, null]],
	THGHTHGHK: [[2280, null]],
	HHTHHTHGHK: [[1551, null]],
	THHTHHTHGHK: [[1423, 211, SHORT]],
	HHHPTHGHK: [[10420, null, SHORT], [10512, null, SHORT]],
	HHHPHHTHGHK: [[1604, 108, SHORT]],
	HHHPTHHTHGHK: [[1525, 85]],
	// (taken before them, given back, and taken in both of them; with its first picture that page has the hole under it closed by the picture, and none is kept)
	THGHTHHTHHK: [[1278, 66, { ...SHORT, bare: [1] }]],
	// the page that is kept ends on a sheet of little. Nothing gives for it (1915, 591, 1477 and 8433 are kept at 0.92 without a hole, and 0.85 was tried for that end)
	HHHHHHKN: [[1045, 85], [333, 141, SHORT], [1504, null], [1915, null, SHORT], [591, null, SHORT]],
	HHNHHHHKN: [[4345, 125], [1477, null]],
	THHHHHHKN: [[2391, null, SHORT], [8433, 81, SHORT]],
	HHTHGHHHKN: [[966, null, SHORT]],
	HHHHTHGHKN: [[5072, null]],
	HHHPHHHHKN: [[13613, null, SHORT]],
	HHHPTHGHHHKN: [[8394, 138, SHORT]],
	HHHPHHTHGHKN: [[14891, null]],
	HHHPTHHTHGHKN: [[8418, null]],
	// or a picture does, also where one had for the last sheet of the page that stood: that one has its own size again, and gives anew
	HHHHHHKHP: [[1428, null], [2391, null], [64, 128, SHORT], [1056, null, SHORT]],
	HHNHHHHKHP: [[14076, 72, SHORT], [10678, null]],
	THGHHHHHKHP: [[11347, null, SHORT]],
	HHHPHHHHKHP: [[2373, 61, SHORT], [1967, null, SHORT]],
	HHHPHHTHTHGHKHP: [[6437, null]],
	HHHGPHHHHKHP: [[79, null], [9135, null, SHORT]],
};

/** Every page of STORIES and TAKEN_AGAIN, and the first ten seeds as they come, each settled once: [{ name, wants, p, ...ended() }]. */
const pages = (() => {
	let seen = null;
	return () => {
		if (seen) return seen;
		const one = (wants, name, p) => ({ wants, name, p, ...ended(p) });
		const byLot = ([seed, last, options]) => [`page ${seed}, ${last}${options ? ', short' : ''}`, drawn(seed, last, options)];
		seen = [
			...Object.entries(STORIES).flatMap(([story, list]) => list.map((page) => one(story, ...byLot(page)))),
			...TAKEN_AGAIN.map(({ blocks, story = 'THGHHT' }, i) => one(story, `page ${i + 1} of TAKEN_AGAIN`, pageOf(blocks))),
			...Array.from({ length: 10 }, (_, k) => k + 1).flatMap((seed) => [null, 60 + seed * 37].map((last) => one(null, ...byLot([seed, last])))),
		];
		return seen;
	};
})();

test('(the pages tell every story there is)', () => {
	assert.deepEqual(pages().filter(({ wants }) => wants).map(({ name, story }) => [name, story]), pages().filter(({ wants }) => wants).map(({ name, wants }) => [name, wants]));
});

test('what the result says of the closing lines is what the page shows, however often their space was taken and given back', () => {
	// (Before, the result said what had been taken first: of every page whose space was given back, that it was tight.)
	for (const { name, story, told, tight } of pages()) assert.equal(told, tight, `${name} (${story})`);
	const shows = (story) => new Set(pages().filter((page) => page.wants === story).map(({ tight }) => tight));
	assert.deepEqual([...shows('THGH')], [false]);
	assert.deepEqual([...shows('THGHHT')], [true]);
	assert.deepEqual([...shows('HHHHTHHHHHTHN')], [false], 'what a settle that was given up took is not told');
	// (the same of the settles from smaller spaces, for a hole that was left)
	for (const story of ['HHHHTHHV', 'HHTHHHHV', 'HHTHHTHHV']) assert.deepEqual([...shows(story)], [false], `${story}: nor what they took in vain`);
	for (const story of ['THHHHHHV', 'HHHPHHHHV', 'HHHPHHHHTHV', 'THGHHTHHHHHV']) assert.deepEqual([...shows(story)], [true], `${story}: the page put back is tight as it was`);
	for (const story of ['HHTHHK', 'HHHHTK', 'HHHHHHTK', 'HHHHTHHK', 'HHHPTHHK', 'HHNTHHTHHK']) assert.deepEqual([...shows(story)], [true], `${story}: what the one that is kept took is told`);
	for (const story of ['THHHHK', 'HHHPHHK', 'THHTHGHK']) assert.deepEqual([...shows(story)], [false], `${story}: and not what the page before it had`);
	// (a picture that saves the last sheet of the page that is kept has them close, as on any page; where nothing gives they stand loose)
	for (const story of ['HHHHHHKHP', 'HHNHHHHKHP', 'HHHPHHHHKHP', 'HHHGPHHHHKHP']) assert.deepEqual([...shows(story)], [true], `${story}: close, with the picture`);
	for (const story of ['HHNHHHHKN', 'HHHHHHKN', 'THHHHHHKN', 'HHTHGHHHKN']) assert.deepEqual([...shows(story)], [false], `${story}: nothing gave, and nothing is close`);
	// (and where the space was taken in a try after a last sheet that nothing had saved)
	for (const story of ['HHNTHGHHHV', 'THGHNTHGHHHV']) assert.deepEqual([...shows(story)], [false], `${story}: what they took in vain is not told`);
});

test('no page ends on a sheet that the closing lines\' space would save', () => {
	// (tightenEnd does not ask where the last sheet is more than 0.55 full, TIGHT_FILL: with the holes left as they are 9 pages of 2000 end
	// on a sheet of that kind, all with a tall picture on it. With the holes closed, as here, none of 64000 did; and since a page is settled
	// afresh all the same where the least factor saves nothing, none of the 30080 of the seeds 1 to 7520, each drawn the four ways of STORIES.)
	for (const { name, story, sheets, saves } of pages()) assert.equal(sheets > 1 ? saves : 0, 0, `${name} (${story})`);
});

/**
 * A page of a text of `count` lines and a box of `lines` that may run over the sheet's edge, as a long admonition does: 7pt of padding
 * above its lines and 3pt below them, on each side of the edge (box-decoration-break: clone, css/print/_admonitions.scss). The paper has
 * no such box: its lines are laid as rows here, the one that opens a sheet with the padding above it once more, the one before it with the
 * padding below. So a measure lays the page out until that line stays the same one. Returns { p, measure }.
 */
function withBox(count, lines, options) {
	const p = paper(options);
	const [head, foot] = [(7 * 96) / 72, (3 * 96) / 72];
	let cut = null; // the line of the box that opens a sheet
	p.words(count);
	const words = p.make('p', {}, `A box of ${lines} lines.`);
	const box = p.block(p.make('div', { class: 'theme-admonition' }, words), {
		below: '--pe-gap',
		style: { boxDecorationBreak: 'clone', paddingTop: `${head}px`, paddingBottom: `${foot}px` },
		rows: () => Array.from({ length: lines }, (_, k) => {
			const above = k === 0 || k === cut ? head : 0;
			const under = k === lines - 1 || k + 1 === cut ? foot : 0;
			const text = (row) => ({ ...row, top: row.top + above, bottom: row.top + above + p.line(), height: p.line() });
			return { height: above + p.line() + under, keep: k < 2 || lines - k < 2, inside: (row) => [[words, text(row)], [words.childNodes[0], text(row)]] };
		}),
	});
	p.colophon();
	const cutNow = () => {
		const [, over] = box.getClientRects();
		return over ? lines - Math.round((over.height - foot - (cut === null ? 0 : head)) / p.line()) : null;
	};
	const measure = (of, given) => {
		cut = null;
		for (let k = 0; k < 3; k += 1) cut = p.measure(of, { read: cutNow }).answer;
		assert.equal(p.measure(of, { read: cutNow }).answer, cut, 'the box is cut at one line');
		return p.measure(of, given);
	};
	return { p, measure };
}

test('the closing lines\' space is taken as well where a box over the last edge draws its padding there a second time: that padding is gone once the box is in one piece', () => {
	// 26 lines, 12 px and a box of 14: 520 + 12 + 9.33 + 280 + 4 = 825.33, and 66.67 for the closing lines: 892, 13 px too many. So their space
	// saves the sheet: 877.33 px. Without it the box's last two lines go over with them, and the last sheet holds 120 px: 9.33 of padding (the
	// box's own, drawn there again), 40, 4 and 66.67. The room under the box's twelfth line on the sheet before is 879 - 781.33 = 97.67. What
	// has to come back is 120 - 9.33 - 14.67 = 96, and that fits. tightenEnd asks for 120 of 97.67 + 14.67 + 4 (ROOM_SLACK) = 116.33.
	for (const holes of ['fit', 'off']) {
		const { p, measure } = withBox(26, 14, { holes });
		const { sheets, tight, told, spaces, saves } = ended(p, GIVES, measure);
		assert.deepEqual({ holes, sheets, tight, told, spaces, saves }, { holes, sheets: 1, tight: true, told: true, spaces: 1, saves: 0 });
	}
});

test('no page keeps its closing lines close over a last sheet that has the room for their space', () => {
	// The bound is spareTight's: a round gives the space back where the px free under the close closing lines, less what the space takes,
	// are a tenth of the sheet or more. The last round of every settle asks it, and nothing moves after that round. So where the closing
	// lines end close, less than a tenth of the sheet (87.9 px of 879) is free with the space in it: `free`.
	const close = pages().filter(({ tight }) => tight);
	const { H } = paper();
	for (const { name, story, free } of close) assert.ok(free < H * SPARE, `${name} (${story}): ${free} px are free with the space in it`);
	assert.ok(close.length > 20, `${close.length} of them end close`);
});

/**
 * One page over that bound, px by px. Sheet 1: 37 lines in five texts, 740 px and four spaces: 788. A picture of 80 misses it by one px.
 * Sheet 2: the picture, 27 lines in three texts (564 px), a picture of `height`, and the closing lines: 80 + 12 + 564 + 12 + height +
 * 66.67 = 734.67 + height. From 145 px on that is more than 879, and up to 159 by no more than the 14.67 px of the space: it is taken. The
 * picture of 80, drawn at nine tenths, then goes back to sheet 1, and 236.33 - height px are free on sheet 2 with the space in it.
 */
const overBound = (height) => pageOf([['words', 8], ['words', 8], ['words', 7], ['words', 7], ['words', 7], ['picture', 80], ['words', 9], ['words', 9], ['words', 9], ['picture', height]]);

test('the closing lines have their space back to the px: 88.33 px free besides it are a tenth of the sheet, 87.33 are not', () => {
	const seen = [144, 145, 148, 149, 159, 160].map((height) => {
		const { sheets, story, tight, told, free } = ended(overBound(height));
		return [height, sheets, story, tight, told, Math.round(free * 100) / 100];
	});
	assert.deepEqual(seen, [
		[144, 2, 'HH', false, false, 92.33], // it fits without
		[145, 2, 'THGH', false, false, 91.33], // (before: told as tight, here and at 148)
		[148, 2, 'THGH', false, false, 88.33],
		[149, 2, 'THH', true, true, 87.33],
		[159, 2, 'THH', true, true, 77.33],
		[160, 2, 'HH', false, false, 76.33], // the space would not save the sheet: the hole that is closed does
	]);
});

test('the space is taken again at the settle\'s end where a hole closed after it was given back, and nothing is drawn smaller for it', () => {
	// (settle.js > settleSteps: "where that look closed one, the sheets are numbered again, which moves what follows once more: asked again, until a look closes nothing": the second H closes a hole, the third none)
	for (const { blocks, story = 'THGHHT', sheets, scales, before } of TAKEN_AGAIN) {
		const p = pageOf(blocks);
		const end = ended(p);
		const name = `${sheets} sheets (before: ${before})`;
		assert.deepEqual([end.story, end.sheets, end.tight, end.told, end.spaces, end.last], [story, sheets, true, true, 1, null], name);
		// (the pictures that are smaller are so for a hole)
		assert.deepEqual(end.scales.map((scale) => Math.round(scale * 1000) / 1000), scales, name);
	}
});

test('where the closing lines are set close at a settle\'s end the holes are asked once more, exactly where one was left; and the sheets are numbered once more only where that asking changed the page', () => {
	// settle.js, the end of settleSteps: "The closing lines set close bring back what had gone over the edge with them, and the foot that stood empty before them is full: a hole that was told as left is none any more. Where one was
	// left the holes are asked once more, so that the run tells the page that stands." (On none of these pages does that asking change anything: whatever can be done about a hole was done before, look after look, until one closed none.)
	const seen = { asked: 0, none: 0 };
	for (const { name, story, p } of pages()) {
		for (const { left, asked, numbered } of closedLast(p)) {
			assert.equal(Boolean(asked), left.length > 0, `${name} (${story}): ${left.length} holes were left`);
			const changed = Boolean(asked) && asked.closed.length + (asked.grown || []).length > 0;
			assert.equal(numbered, changed, `${name} (${story}): numbered once more`);
			seen[asked ? 'asked' : 'none'] += 1;
		}
	}
	assert.ok(seen.asked >= 12 && seen.none >= 10, JSON.stringify(seen));
	// (and what the run tells is the page that stands: asked once more by hand it has the same holes, and nothing is left to do about them)
	const stand = pages().filter(({ p, tight }) => tight && closedLast(p).some(({ asked }) => asked));
	for (const { name, p, holes } of stand) {
		const once = wholePage(p.doc);
		const now = closeHoles(p.ctx, (why, read) => p.measure(p.ctx, { read }), new Map(), { tries: 0 });
		assert.equal(wholePage(p.doc), once, name);
		assert.deepEqual(now.left.map(({ el, sheet, empty }) => [el, sheet, empty]), holes.left.map(({ el, sheet, empty }) => [el, sheet, empty]), name);
	}
	assert.ok(stand.length > 0, 'on some of them the closing lines stand close at the end');
});

test('the holes are looked for again until a look closes none, and the sheets are numbered once more after each that closed one: what every look closed is told together, and nothing is left that had only not had its turn', () => {
	// settle.js, HOW TO CHANGE IT: "the holes are looked for again as long as a look closes one, HOLE_LOOKS times at most"; and > settleSteps: "where that look closed one, the sheets are numbered again, which moves what follows once more: asked again, until a look
	// closes nothing ... The holes the run tells are then the holes of the page that stands ... With one look after the numbering, what its second numbering opened nobody looked at."
	// An asking of the holes takes 40 turns (holes.js > HOLE_ROUNDS). 80 blocks of 600 px, each with a picture of 300 after it: 600 + 12 + 300 = 912 px, 33 too many, and 279 of 879 px, 0.317 of a sheet, stand empty before every picture. At 255 px
	// (0.85: 879 - 612 - 12) it stands under its block: 40 turns of the first look, before the numbers, and 40 of the one after them. Then a block of 500 and one of 100, a picture of 310 and 25 lines.
	//   With the last of the 80 pictures at the head of a sheet that sheet holds 300 + 12 + 500 = 812 px, and the next one 100 + 12 + 310 + 12 + 22 lines = 874; three lines and the closing lines are the last sheet, 126.67.
	//   Once the picture is back under its block, at the second look's last turn, a sheet holds 500 + 12 + 100 = 612 px: 612 + 12 + 310 = 934, a hole of 267 px, 0.3 of a sheet. The one after it holds the picture and the lines, 310 + 12 + 500 = 822, and the closing
	// lines miss it by 822 + 66.67 - 879 = 9.67 px. The third look closes that hole: 879 - 624 - 12 = 243 px, 0.78 of its size. The last sheet is then 500 + 66.67 = 566.67 px, and the closing lines keep their space; the fourth look closes none.
	//   (With two looks alone the hole was told as left until the closing lines were set close for those 9.67 px, and the asking that comes after that closed it. That asking has a hole of its own to close no more but behind HOLE_LOOKS looks of 40 turns
	// each, on a page of 200 holes: none is laid out here.)
	const p = pageOf([...Array.from({ length: 80 }, () => [['piece', 600], ['picture', 300]]).flat(), ['piece', 500], ['piece', 100], ['picture', 310], ['words', 25]]);
	const { sheets, tight, told, story, holes, scales } = ended(p);
	const { steps } = p.log.read();
	const looks = steps.filter(({ name }) => name === 'holes').map(({ data }) => [data.closed.length, data.left.map(({ sheet, empty, why }) => [sheet, empty, why])]);
	assert.deepEqual(looks.map(([closed]) => closed), [40, 40, 1, 0]);
	assert.deepEqual([looks[1][1], looks[2][1], looks[3][1]], [[[81, 0.3, 'not-tried']], [], []], 'what the second look leaves had only not had its turn');
	// (the measures between the looks: the numbers are asked after the first, and after each of the two that closed one)
	const at = steps.flatMap(({ name }, i) => (name === 'holes' ? [i] : []));
	const numbered = at.map((from, k) => steps.slice(from, at[k + 1]).some(({ name, data }) => name.startsWith('measure#') && data.why === 'number'));
	assert.deepEqual(numbered, [true, true, true, false]);
	assert.deepEqual([sheets, tight, told, story, closedLast(p)], [82, false, false, 'HHHH', []]);
	assert.deepEqual([holes.closed.length, holes.left], [81, []]);
	assert.deepEqual([...new Set(scales.map((scale) => Math.round(scale * 1000) / 1000))], [0.85, 0.784]);
});

/** The picture of a page that is drawn at `scale`, which has to be the only one. */
function theOneAt(p, end, scale, name) {
	const [picture, ...others] = Array.from(p.doc.querySelectorAll('img')).filter((one, i) => Math.abs(end.scales[i] - scale) < 0.01);
	assert.equal(others.length, 0, name);
	return picture;
}

/** Nothing gave for nothing: with the picture at its own size again, the closing lines as close, the page takes the sheet back. */
function assertNeeded(p, picture, sheets, name) {
	for (const property of ['width', 'height', 'max-width', 'max-height']) picture.style.removeProperty(property);
	assert.deepEqual([p.sizeOf(picture).height, p.measure(p.ctx, {}).sheets], [picture.naturalHeight, sheets + 1], name);
}

/**
 * Pages whose last sheet a picture saves: [page, sheets, the scale it is drawn at, what the page gave BEFORE]. Before: { sheets, scale } where the
 * picture saved the sheet then too, drawn that much; { sheets, spaces } where every space of the page did, at that factor; { sheets } where
 * nothing did. (Of 64000 pages by lot a picture saves the last sheet of 2935: of 2501 as before, 88 were saved by their spaces, and 346
 * took a sheet more. The picture is asked for 14.67 px less, so one that would have had to go under 0.72 of its size gives enough.)
 */
const BY_PICTURE = [
	[[22, null, SHORT], 1, 0.86, { sheets: 1, scale: 0.832 }],
	[[391, null, SHORT], 1, 0.975, { sheets: 1, scale: 0.923 }],
	[[486, null], 1, 0.923, { sheets: 1, scale: 0.852 }],
	[[836, null], 1, 0.874, { sheets: 1, scale: 0.758 }],
	// (the space taken, given back, and written again with the picture)
	[[1324, null, SHORT], 3, 0.83, { sheets: 3, scale: 0.804 }],
	[[173, 61, SHORT], 3, 0.78, { sheets: 3, scale: 0.731 }],
	[[1740, 140], 5, 0.749, { sheets: 5, scale: 0.725 }],
	[[2111, null, SHORT], 1, 0.779, { sheets: 1, spaces: 0.85 }],
	[[3376, null, SHORT], 2, 0.737, { sheets: 2, spaces: 0.93 }],
	[[1001, null], 1, 0.724, { sheets: 1, spaces: 0.885 }],
	[[352, null, SHORT], 1, 0.74, { sheets: 2 }],
	[[413, null], 1, 0.723, { sheets: 2 }],
	[[2145, null, SHORT], 2, 0.762, { sheets: 3 }],
	[[3174, null, SHORT], 1, 0.72, { sheets: 2 }],
	// (the two of the 64000 that took a sheet more for the space given back, as the page of lb2-last-sheet.test.mjs)
	[[4023, null], 5, 0.723, { sheets: 6 }],
	[[4614, 78, SHORT], 4, 0.728, { sheets: 5 }],
];

test('a picture that saves the last sheet gives what the closing lines\' space does not: never smaller than before, no sheet more, the closing lines close', () => {
	for (const [[seed, last, options], sheets, scale, before] of BY_PICTURE) {
		const p = drawn(seed, last, options);
		const end = ended(p);
		const name = `page ${seed}, ${last}`;
		assert.deepEqual([end.sheets, end.last.saved, end.last.scale, end.tight, end.told, end.spaces], [sheets, true, scale, true, true, 1], name);
		assert.ok(end.sheets <= before.sheets, name);
		const picture = theOneAt(p, end, scale, name);
		if (before.scale) {
			assert.ok(end.last.scale > before.scale, `${name}: ${end.last.scale}, before ${before.scale}`);
			// (and larger by the space, no more and no less: both scales are rounded down to a thousandth)
			assert.ok(Math.abs((scale - before.scale) * picture.naturalHeight - GIVES) <= picture.naturalHeight / 1000, name);
		}
		assertNeeded(p, picture, sheets, name);
	}
});

test('and so does one that saves the last sheet of a page kept from smaller spaces: beside those, the closing lines close, and no smaller than it has to be', () => {
	for (const [page, spaces, sheets, scale] of [
		[[64, 128, SHORT], 0.92, 3, 0.906],
		[[1056, null, SHORT], 0.92, 3, 0.758],
		[[1428, null], 0.85, 2, 0.886],
		[[352, 124], 0.85, 4, 0.93],
		[[1967, null, SHORT], 0.92, 3, 0.808],
		[[79, null], 0.85, 4, 0.836],
	]) {
		const p = drawn(...page);
		const end = ended(p);
		const name = `page ${page[0]}, ${page[1]}`;
		assert.deepEqual([end.sheets, end.last.saved, end.last.scale, end.tight, end.told, end.spaces], [sheets, true, scale, true, true, spaces], name);
		assertNeeded(p, theOneAt(p, end, scale, name), sheets, name);
	}
});

test('and the least share it may be drawn at is the edge, to the px: 0.72 of its size saves the sheet, a px more to hold does not', () => {
	// Page 793: the picture of 494 px may give 138.32 of them (28%). The last sheet holds a picture of `height` and the closing lines, 66.67; 31
	// px are free on the sheet before, and 12 stand above the picture once it is back. Wanted: height + 66.67 - 31 + 12 - 14.67 for the space
	// + 4 for the rounding = height + 37. At 101 that is 138, at 102 it is 139. (Before, with the closing lines loose: height + 51.67, and the
	// edge stood between 86 and 87.)
	const seen = [86, 87, 101, 102].map((height) => {
		const { sheets, tight, told, spaces, last, scales } = ended(drawn(793, height));
		return [height, sheets, tight, told, spaces, last.saved, last.scale || null, Math.round(scales[1] * 100) / 100];
	});
	assert.deepEqual(seen, [
		[86, 2, true, true, 1, true, 0.75, 0.75],
		[87, 2, true, true, 1, true, 0.748, 0.75],
		[101, 2, true, true, 1, true, 0.72, 0.72],
		[102, 3, false, false, 1, false, null, 1],
	]);
});

test('a space the last block has of its own goes with it: the picture gives what both do not, and it is given back where a tenth of the sheet is free besides both', () => {
	const seen = [
		// a picture of 416 px, before at 0.766, and one of 554, before at 0.88: larger by those 36 px. One of 456 and one of 314: a sheet more before.
		[1327, null], [155, 95], [60, 80], [928, null],
		// the space taken, a hole closed, 88.33 px free besides the 48 and 87.33 (the bound: 87.9)
		[865, 244], [865, 245],
	].map(([seed, last]) => {
		const p = drawn(seed, last, { below: WIDE });
		const { sheets, story, tight, told, free, last: step } = ended(p, WIDE_GIVES);
		assert.equal(told, tight, `page ${seed}, ${last}`);
		assert.equal(lastBlock(p).style.getPropertyValue('margin-bottom'), tight ? '0' : `${WIDE}px`, `page ${seed}, ${last}`);
		return [seed, sheets, story, tight, step ? step.scale : null, step ? null : Math.round(free * 100) / 100];
	});
	assert.deepEqual(seen, [
		[1327, 1, 'HHHP', true, 0.853, null],
		[155, 2, 'HHHP', true, 0.945, null],
		[60, 1, 'HHHP', true, 0.75, null],
		[928, 1, 'HHHP', true, 0.804, null],
		[865, 2, 'THGH', false, null, 88.33],
		[865, 2, 'THH', true, null, 87.33],
	]);
});

test('a page settled a second time says the same of its closing lines, and leaving it gives the page back whole', () => {
	const again = [
		...TAKEN_AGAIN.map(({ blocks }) => () => pageOf(blocks)),
		...[...STORIES.THGH.slice(0, 2), ...STORIES.HHHGP.slice(0, 2), ...STORIES.THGHHP.slice(0, 2), STORIES.HHHP[0], STORIES.HHHHTS[0]].map((page) => () => drawn(...page)),
	];
	again.forEach((make, i) => {
		const p = make();
		const rest = wholePage(p.doc);
		const first = settle(p.ctx, { measure: p.measure });
		const settled = wholePage(p.doc);
		const second = settle(p.ctx, { measure: p.measure });
		const name = `page ${i + 1} of them (${storyOf(p)})`;
		assert.deepEqual([second.again, second.sheets, second.tightened], [true, first.sheets, first.tightened], name);
		assert.equal(second.tightened, p.doc.querySelector('.pe-colophon').hasAttribute(MARKS.tight), name);
		assert.equal(wholePage(p.doc), settled, name);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc), rest, name);
	});
});
