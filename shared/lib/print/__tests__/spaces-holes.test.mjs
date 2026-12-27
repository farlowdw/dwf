/**
 * spaces-holes.test.mjs: a page that ends with holes nothing closed, settled afresh from smaller spaces
 * (../measure/lastsheet.js > fewerHoles, called by ../measure/settle.js right after the last sheet), in whole settles of
 * pages that are really laid out: the paper of t3-paper.mjs breaks them into sheets as the browser does, with the spaces
 * and the type of the stylesheet's own tokens. The step on its own, layout by made-up layout, is lastsheet.test.mjs; the
 * last sheet, which is asked about before it, lastsheet-settle.test.mjs. The page that is kept is asked about its own last
 * sheet once more, after the step, and then its list of addresses or a picture alone may give for it: that is held here too. So is a page without a hole
 * for which a picture above the block gave (holes.js): it is asked whether smaller spaces do without that picture. And so is what the last sheet has to do with the holes besides:
 * what waits for the step and is asked after it where it keeps nothing, the spaces with the list in columns (lastsheet.js: WHERE HOLES ARE LEFT), the page with as many holes that is kept for the sheet of a few lines it has not (WITH AS MANY HOLES), and the list of addresses that an asking set in columns, which stands so in
 * the tries, is tried in one column after them, and may be back in one at the end (THE LIST IN THE TRIES AGAINST HOLES, AND BACK IN ONE COLUMN).
 *
 * HOW IT WORKS
 *   PAGES are pages small enough to reckon by hand, one or two of every ending, and LENT those for which a picture above the
 *   block gave; the first tests say what comes of each and why, the later ones hold what must be so of all of them (counted
 *   again, what an ending costs, a layout that fails, ...). settled(page) settles a page and gives the result, what the steps 'last-sheet' (`last`: before the holes were
 *   asked about, `ended`: of the page that is kept, `late`: what had waited, `back`: the list in one column again) and 'spaces' said, why each measure was asked and how the page then
 *   lies. without(page) settles it with a ledger that cannot make a logbook again: that settle asks neither about its last
 *   sheet nor about its holes, and is what a page is compared with. leftBy(page) is the settle that asks about the last sheet
 *   alone. spacedAt(make, factor) is without() for a page whose spaces were that small from the start: the page a try's steps
 *   leave; with a third word, false, the steps that may not ask a picture above a block. keptAt(make, factor) is that page as it ends where the step keeps it: where it ends on a sheet that holds little and
 *   a page of such spaces has that sheet saved by its list or by a picture, with no hole more, so has this one. It is made without the step. endsAs(make, last, rule) is the same with the list of addresses as
 *   it then stands, in columns or back in one; rule: triedByRule() (lastPages.mjs), which factors are tried, how, and which is kept.
 *   BY_LIST are pages that end with the edition's list of addresses, whose last sheet the list saved in two columns before their holes were asked about: it
 *   stands so in the tries, every factor of them, and then in one column at those whose page was no better. asListed(make, last) is such a page with its list in columns from the start, what a try or the page that
 *   is kept is compared with.
 *   WAITING are pages with a hole left that end on a few lines no look vouches for: the tries keep a page with fewer holes (kept), or one with as many that is the better page (asMany, and listed, whose list had saved a sheet before), or they keep none, and
 *   then only the spaces with the list in columns are asked for once more (both), or nothing is (vain).
 *   THE PX. A Letter sheet holds 879. A line is 20, the space between two blocks 12; the closing lines are 40 high and stand
 *   under 26.67, 12 where they are close. From the spaces at 0.92 a line is 19.365 (the type and its leading at 0.984 each)
 *   and the space 11.04, from those at 0.85 18.818 (0.97 each) and 10.2. The closing lines and their space, and pictures,
 *   stay as they are. A list of ten addresses stands under 26.67 (24.53, 22.67) and its label, 38.67; in one column it is 204.83 high (198.84, 193.6), and its last two
 *   stay together; in two 85.97 (84.73, 83.64).
 *   WHEN A PICTURE CANNOT CLOSE A HOLE. A hole is a foot with a quarter of the sheet or more left empty. The picture after it
 *   needs the room under the space above it, with 3 px at the foot and, where it is the last block, 67 for the closing
 *   lines. It may be drawn at 0.72 of its size at the least, and as the hole is larger than 0.3 of the sheet at less, down to
 *   0.6 where half of it or more is empty (holes.js > leastOf).
 *   (What a page gave before there was this step was held against the engine of that time by a script, on 16000 pages drawn
 *   by lot: where no page with fewer holes is kept the page, the result and the ledger are to the letter what it gave.)
 *
 * HOW TO CHANGE IT
 *   A page: a line of PAGES, and what comes of it a test of its own or a line of the tables. Where numbers change because a
 *   limit or a token was changed on purpose, print settled(page).spaces and the paper's lay(), and reckon them anew.
 *   The pages by lot: tall(seed), and listed(seed) with a list of addresses at their end; PE_PAGES=2000 runs that many. A page too heavy for every factor: heavyPage(count, elements, ends).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeHoles } from '../measure/holes.js';
import { handOf, piecesOf } from '../measure/landscape.js';
import { HOLE_FACTORS, LEADING, SPACES, TYPE, typeFactor } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { madeOf, triedByRule } from './lastPages.mjs';
import { backInOne, neverSpaced, paper, standsSo, wholePage, withoutGivers } from './t3-paper.mjs';

/**
 * A page by its blocks: ['words', lines], ['picture', height], ['piece', height], ['heading', its words and id], ['table', width in em], ['formula', height], ['addresses', how many,
 * { may: how many columns their list may stand in }], and the closing lines, 40 px high or as ['closing', height] says.
 */
function pageOf(blocks, options) {
	const p = paper(options);
	let closing;
	for (const [kind, size, own] of blocks) {
		if (kind === 'closing') closing = size;
		else if (kind === 'picture') p.picture(size, { width: 300 });
		else if (kind === 'heading') p.heading(size, size);
		else if (kind === 'table') addTable(p, size);
		else if (kind === 'formula') addFormula(p, size);
		else p[kind](size, own);
	}
	p.colophon(closing);
	return p;
}

/** Adds a fitted table `em` em wide, one row of 60 px, to a page. */
function addTable(p, em) {
	const table = p.make('table', { 'data-pe-fit': '' }, p.make('tbody', {}, p.make('tr', {}, p.make('td', {}, 'one'))));
	table.style.setProperty('--pe-table-em', String(em));
	p.block(table, { below: '--pe-table-gap', rows: () => [{ height: 60, node: table.childNodes[0].childNodes[0].childNodes[0].childNodes[0] }] });
}

/**
 * Adds a displayed formula broken into lines, `height` px high, that the option `wide` turns to a landscape sheet from smaller spaces only. Its one line is
 * 85.6 em, so on a landscape sheet, 900.33 px wide, it is drawn at 10.52 px: 0.704 of its own 14.93, but 0.716 of the 14.69 it has at 0.92 and 0.726 of the
 * 14.49 it has at 0.85. 0.71 is asked (landscape.js > FORMULA_LINE_LEAST). Broken, its lines fit the page as it stands.
 */
function addFormula(p, height) {
	const formula = p.make('span', { class: 'katex-display', 'data-pe-wide': '', 'data-pe-wrap': '', style: '--pe-math-em: 85.6; --pe-math-piece-em: 40' }, 'x');
	p.block(formula, { above: '--pe-math-above', below: '--pe-math-below', rows: () => [{ height, node: formula.childNodes[0] }] });
}

/** `count` texts of `lines` lines each. */
const texts = (count, lines) => Array.from({ length: count }, () => ['words', lines]);

/** The pages, by what comes of their holes (each is reckoned at its test). */
const PAGES = {
	// 0.92 is kept: the picture meets the sheet at its own size, or has the room for a size it may have
	outright: () => pageOf([...texts(11, 10), ['picture', 380], ['words', 12]]),
	smaller: () => pageOf([['words', 24], ['picture', 520]]),
	// only 0.85 closes the hole
	second: () => pageOf([['words', 18], ['picture', 760]]),
	// 0.92 closes one of two, and 0.85 no more than that one
	back: () => pageOf([['words', 22], ['picture', 720], ['picture', 400], ['picture', 780]]),
	// nothing closes it
	vain: () => pageOf([['picture', 360], ['picture', 780]]),
	// a picture saved the last sheet first: then 0.92, 0.85, or neither
	pictureFirst: () => pageOf([['words', 20], ['picture', 790], ['words', 6], ['picture', 680], ['words', 9]]),
	pictureSecond: () => pageOf([['words', 23], ['picture', 710], ['picture', 120]]),
	pictureVain: () => pageOf([['picture', 320], ['picture', 830]]),
	// the spaces did: then 0.85, or not
	spacesSecond: () => pageOf([['words', 26], ['picture', 590], ['picture', 770], ['words', 18], ['words', 27]]),
	spacesVain: () => pageOf([['words', 27], ['picture', 830], ['words', 23], ['words', 19]]),
	// the page that is kept ends on a sheet that holds little: a picture brings it back, or none can
	endsByPicture: () => pageOf([['words', 15], ['picture', 240], ['picture', 500], ['picture', 540], ['words', 16]]),
	endsThin: () => pageOf([['words', 24], ['picture', 620], ['words', 44]]),
	// or the next factor does
	endsTighter: () => pageOf([['words', 24], ['picture', 620], ['words', 43]]),
	// or its list of addresses does, in columns
	endsByList: () => pageOf([['words', 32], ['picture', 370], ['picture', 320], ['addresses', 31, { may: 2 }]]),
	// a picture brings it back where the one hole left on it is larger than the two of the page that stood
	endsEmptier: () => pageOf([['words', 16], ['words', 16], ['heading', 'one'], ['picture', 230], ['picture', 355], ['picture', 878], ['words', 3], ['picture', 740], ['words', 10]]),
};

/** Pages with no hole left, or none but for the spaces at 0.92, because a picture above the block gave for it: by what the spaces asked to do without it come to. */
const LENT = {
	// those at 0.92 do; only those at 0.85 do; and those have a sheet less
	milder: () => pageOf([...texts(6, 2), ['picture', 300], ['piece', 280], ['words', 40]]),
	stronger: () => pageOf([...texts(6, 2), ['picture', 300], ['piece', 295], ['words', 40]]),
	sheet: () => pageOf([...texts(6, 2), ['picture', 300], ['piece', 295], ...texts(5, 40), ['words', 26]]),
	// neither does
	alone: () => pageOf([['words', 1], ['picture', 600], ['piece', 402], ['words', 40]]),
	// a hole stands, and the spaces at 0.92 close it by a picture above: those at 0.85 without, or not
	then: () => pageOf([...texts(6, 2), ['picture', 150], ['piece', 447], ['words', 40]]),
	thenBack: () => pageOf([...texts(6, 2), ['picture', 150], ['piece', 448], ['words', 40]]),
};

/**
 * Pages whose last sheet, two of their ten addresses and the closing lines, the list saves in two columns before their holes are asked about, by what comes of those (each is reckoned at its
 * test). `may`: how many columns the list says it may stand in (0: nothing).
 */
const BY_LIST = {
	// 0.92 closes both holes, and is tried alone; or one of two, and 0.85 no more; or only 0.85 closes the one there is; or nothing does
	first: (may = 2) => pageOf([['words', 24], ['picture', 620], ['words', 1], ['picture', 830], ['words', 31], ['addresses', 10, { may }]]),
	back: (may = 2) => pageOf([['words', 24], ['picture', 620], ['words', 1], ['piece', 860], ['words', 31], ['addresses', 10, { may }]]),
	second: (may = 2) => pageOf([['words', 18], ['picture', 870], ['words', 31], ['addresses', 10, { may }]]),
	vain: (may = 2) => pageOf([['words', 27], ['picture', 780], ['words', 33], ['addresses', 10, { may }]]),
	// (nine addresses in three columns, and high closing lines.) the columns make a hole of their own at both factors, and one column at 0.92 closes it; or they do so at 0.92 alone
	single: () => pageOf([['words', 23], ['picture', 690], ['words', 34], ['addresses', 9, { may: 3 }], ['closing', 150]]),
	stronger: () => pageOf([['words', 23], ['picture', 690], ['words', 34], ['addresses', 9, { may: 3 }], ['closing', 100]]),
	// the page that is kept has the room for the list in one column; and would end on a sheet that holds little with it in three
	undone: () => pageOf([['words', 30], ['picture', 400], ['addresses', 25, { may: 3 }]]),
	undoneThin: () => pageOf([['words', 28], ['picture', 470], ['addresses', 16, { may: 3 }]]),
};

/**
 * Pages that end on a few lines with a hole left, which no look vouches for: they are settled at smaller spaces by the tries against the hole and by nothing else, and only the spaces with the list in columns wait for those (lastsheet.js,
 * WHERE HOLES ARE LEFT). By what comes of it; each is reckoned at its test.
 */
const WAITING = {
	// the tries keep a page with the hole closed, and it has the sheet back as well
	kept: () => pageOf([['words', 14], ['picture', 240], ['picture', 510], ['picture', 110], ['words', 18]]),
	// or one with the hole as it was, for the sheet it has not; and so of a page whose list had saved a sheet before
	asMany: () => pageOf([['picture', 360], ['piece', 780], ['picture', 730], ['picture', 150], ['words', 38]]),
	listed: () => pageOf([['piece', 360], ['piece', 870], ['picture', 730], ['picture', 150], ['words', 24], ['addresses', 48, { may: 3 }]]),
	// they keep none, and what waited saves the sheet: the spaces with the list in columns
	both: () => pageOf([['picture', 390], ['picture', 850], ['words', 36], ['addresses', 5, { may: 2 }]]),
	// they keep none, and nothing waits
	vain: () => pageOf([['words', 28], ['picture', 630], ['words', 18]]),
};

/** Pages under a name that says their kind as well, each called with nothing (what a loop over names hands on is no `may`). */
const named = (kind, pages) => Object.fromEntries(Object.entries(pages).map(([name, make]) => [`${kind}, ${name}`, () => make()]));

/** Every one of them, for what must be so of all. */
const EVERY = { ...PAGES, ...named('lent', LENT), ...named('by its list', BY_LIST), ...named('waiting', WAITING) };

/** What make() gives, with its list of addresses in as many columns from the start as `last`, what was said of its last sheet, says that it saved that sheet in; the page itself where no list did. */
const asListed = (make, last) => () => {
	const p = make();
	if (columnsBy(last) > 1) p.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', String(last.list));
	return p;
};

/** In how many columns the list of addresses stands by what was said of a last sheet; 1 where no list saved it. */
const columnsBy = (last) => (last && last.saved && last.list) || 1;

/** What a step says that finds no way back in the ledger: nothing is tried. */
const NO_WAY_BACK = 'no logbook of the settle that stands';

/** What the step says of a kept page's last sheet that no picture saves. */
const GIVEN = Object.freeze({ saved: false, why: 'the spaces have given already' });

/**
 * Settles a page: { result, last, second, spaces, ended, late, back, whys, issues, laid }, what the steps said, each null where it said nothing: `spaces` the step 'spaces', `last`
 * the step 'last-sheet' before it, of the page as the settle's steps left it, `second` the next one, of a page that the list or a picture saved and that ends on a few lines once
 * more, `ended` the one after 'spaces', of the page that is kept (or of one that could not be made again as it stood, which no page is but with a ledger that says so), `late` the
 * one after it of a page none was kept for, asked for its spaces with the list in columns, which had waited for the tries (lastsheet.js, WHERE HOLES ARE LEFT), and `back` the one that says that the list of addresses is
 * back in one column (listBack). `lasts`: all of those in order, but for 'spaces'.
 */
function settled(p, deps = {}) {
	const before = p.log.read().steps.length;
	const result = settle(p.ctx, { measure: p.measure, ...deps });
	const { steps, issues } = p.log.read();
	const own = steps.slice(before);
	const said = (list, name) => {
		const found = list.filter((step) => step.name === name);
		assert.ok(found.length <= 1, `${name}: one step`);
		return found.length ? found[0].data : null;
	};
	const spaces = said(own, 'spaces');
	const at = spaces ? own.findIndex((step) => step.name === 'spaces') : own.length;
	const [once, more] = [own.slice(0, at), own.slice(at)];
	const [last = null, second = null, ...others] = once.filter((step) => step.name === 'last-sheet' && step.data.why !== NO_WAY_BACK).map((step) => step.data);
	assert.ok(!others.length && (!second || (last.saved && !last.factor)), 'asked twice only where the list or a picture saved the sheet, every space as it was');
	const back = said(more.filter(({ data }) => data && data.back), 'last-sheet');
	const after = said(more.filter(({ data }) => !(data && data.back)), 'last-sheet');
	const stands = !spaces || !(spaces.kept || spaces.why === 'the settle that stood could not be made again');
	const waits = Boolean((second || last) && (second || last).waits);
	// (askedOnce(): what comes after the tries has no way back either, and says so)
	const never = Boolean(after) && after.why === NO_WAY_BACK;
	// (nothing is asked after a measure that failed, and an asking whose first look failed says nothing)
	if (!issues.length) assert.deepEqual([stands && Boolean(after), stands && Boolean(after) && !never ? after.late : true], [stands && waits, true], 'a page no try is kept for is asked about its last sheet once more where something had waited for the tries, and only there');
	const [ended, late] = stands ? [null, never ? null : after] : [after, null];
	const lasts = own.filter((step) => step.name === 'last-sheet').map((step) => step.data);
	return { result, last, second, spaces, ended, late, back, lasts, whys: own.filter((step) => step.name.startsWith('measure#')).map((step) => step.data.why), issues, laid: p.lay() };
}

/** The same settle with neither step: the ledger cannot make a logbook again. */
function without(p, deps = {}) {
	p.ctx.ledger = Object.create(p.ctx.ledger, { redo: { value: undefined } });
	return settled(p, deps);
}

/** The same settle where the tries against holes keep nothing, whatever they would find: the ledger has no way back for them alone (neverSpaced(), t3-paper.mjs), and what waited for them is asked all the same. */
function inVain(p, deps = {}) {
	p.ctx.ledger = neverSpaced(p.ctx.ledger);
	return settled(p, deps);
}

/** The same settle with the last sheet's step alone, whose sheet is saved: the ledger has no way back for the tries against holes. */
function leftBy(p, deps = {}) {
	const one = askedOnce(p, deps);
	assert.ok(one.last && one.last.saved, 'its last sheet is saved');
	assert.equal(one.spaces.why, NO_WAY_BACK);
	return one;
}

/**
 * leftBy() whatever comes of the last sheet: the page as it stands where the tries against holes begin. (What had waited for them has no way back either: neverSpaced(), t3-paper.mjs.) `second`: false for the page as the
 * first asking left it, where a second one would come before the tries.
 */
function askedOnce(p, deps = {}, { second = true } = {}) {
	p.ctx.ledger = neverSpaced(p.ctx.ledger, { late: false, second });
	return settled(p, deps);
}

/** The page `make()` gives with its spaces at `factor` from the start. */
function spacedPage(make, factor) {
	const p = make();
	const style = p.win.getComputedStyle(p.html);
	const own = new Map([...SPACES, ...TYPE, ...LEADING].map((name) => [name, style.getPropertyValue(name)]));
	for (const [name, value] of own) p.html.style.setProperty(name, `calc(${value} * ${SPACES.includes(name) ? factor : Math.round(typeFactor(factor) * 1000) / 1000})`);
	return p;
}

/** The page `make()` gives with its spaces at `factor` from the start, settled with neither step; `givers`: false where no picture above a block is asked. */
function spacedAt(make, factor, givers = true) {
	const p = spacedPage(make, factor);
	return { p, ...(givers ? without(p) : withoutGivers(() => without(p))) };
}

/** A sheet that holds a quarter of its height or less holds little (lastsheet.js > LAST_FILL). A Letter sheet's height, px. */
const LITTLE = 0.25;
const LETTER = 879;

/** Whether a page ends on a sheet that holds little: a quarter of it or less, and no first sheet. */
const endsOnLittle = ({ laid }) => laid.used.length > 1 && laid.used.at(-1) <= LITTLE * LETTER;

/**
 * What the contract says stands where the page of the spaces at `factor` is kept (lastsheet.js, THE CONTRACT, `spaces: false`), made without the step: that page
 * (spacedAt), and where its last sheet holds little the page its list of addresses in columns or a picture makes of it, if a page with those spaces from the start has its last
 * sheet saved by one of them and then no hole more. `ended` is what the step 'last-sheet' has to say of it; `by`: what saved the sheet, 'picture' or 'list', or false.
 */
function keptAt(make, factor, givers = true) {
	const own = spacedAt(make, factor, givers);
	if (!endsOnLittle(own)) return { ...own, ended: null, by: false };
	const p = spacedPage(make, factor);
	// (asked once: where it ends on a few lines all the same that page is asked for its spaces next, which a page that is kept has given)
	const first = () => askedOnce(p, {}, { second: false });
	const asked = givers ? first() : withoutGivers(first);
	const { sheets, held, room, above, scale, picture, list, factor: given, saved, tried } = asked.last;
	const way = saved && !given && (picture ? 'picture' : list ? 'list' : false);
	const by = way && asked.result.holes.left.length <= own.result.holes.left.length && way;
	if (by) return { p, ...asked, ended: asked.last, by };
	// (a list or a picture that was tried and did not do, by the sheets or by the holes, is told beside the why)
	const vain = way === 'picture' ? { ...tried, picture, scale } : way === 'list' ? { list } : tried;
	return { ...own, ended: { sheets, held, room, ...(above ? { above } : {}), ...(vain ? { tried: vain } : {}), ...GIVEN }, by };
}

/**
 * The page the contract names where the tries keep one, as the settle leaves it (`last`: what was said of its last sheet before; `rule`: triedByRule()): keptAt(), the list of addresses as it stands in that try. Where
 * that is in the columns an asking had set it in before, the list is back in one column wherever the page then has no more sheets, ends on no few lines it did not end on, and has no more holes, by their number as by
 * what they leave empty (lastsheet.js > listBack); `back`: what is said of that, null where the list stays as it is.
 */
function endsAs(make, last, { kept, givers, columns }) {
	const now = keptAt(columns > 1 ? asListed(make, last) : make, kept, givers);
	if (columns === 1) return { ...now, back: null };
	assert.equal(now.by, false, 'none of these pages has its last sheet saved with the list in columns');
	const one = spacedAt(make, kept, givers);
	if (!backInOne(standsSo(now.p, now.result), standsSo(one.p, one.result))) return { ...now, back: null };
	return { ...now, ...one, ended: now.ended, back: { sheets: now.result.sheets, list: 1, back: true, to: one.result.sheets } };
}

/** A result without what counts work and time, and without the node its headings are kept by. */
const facts = ({ ms, measures, layouts, rounds, again, ...rest }) => ({ ...rest, headings: rest.headings.size });

const two = (value) => Math.round(value * 100) / 100;

/** How far down each sheet of a page is used, px; its holes: [the sheet, its empty share]; the height of each picture as it is drawn. */
const used = ({ laid }) => laid.used.map(two);
const left = ({ result }) => result.holes.left.map(({ sheet, empty }) => [sheet, empty]);
const heights = (p) => Array.from(p.doc.querySelectorAll('img')).map((picture) => p.sizeOf(picture).height);

/** What the step 'spaces' says of each try, in short: [the factor, sheets, holes], and where an asking had set the list of addresses in columns how many of them it stood in then. */
const tries = ({ spaces }) => spaces.tried.map(({ factor, sheets, holes, list }) => [factor, sheets, holes, ...(list === undefined ? [] : [list])]);

/** A page's root keeps its spaces at `factor`, each token its own value once times it; 1: nothing is written on it. */
function assertSpacesAt(p, factor) {
	const { style } = p.html;
	if (factor === 1) assert.equal(style.cssText, '');
	else assert.deepEqual([style.getPropertyValue('--pe-gap'), style.getPropertyValue('--pe-base')], [`calc(9pt * ${factor})`, `calc(10pt * ${Math.round(typeFactor(factor) * 1000) / 1000})`]);
}

// ---------------------------------------------------------------- fewer holes from smaller spaces

test('a tall picture that misses its sheet, and may not be drawn small enough for it, meets the sheet from the spaces at 0.92: at its own size, no hole left, on as many sheets', () => {
	// Eleven texts of ten lines, a picture of 380 px, a text of twelve lines. A sheet holds four texts and their three spaces, 836 px:
	// under them is room for one line, and a text leaves two at a sheet's foot at the least. The third has three texts, 624 px. 255 px
	// are free, 0.29 of the sheet; the picture has 243 of them, less 3: 0.63 of its size, and may have 0.72. It opens the fourth sheet:
	// 380 + 12 + 240 + 66.67 = 698.67.
	const plain = PAGES.outright();
	const before = without(plain);
	assert.deepEqual([used(before), left(before), before.result.holes.left[0].why], [[836, 836, 624, 698.67], [[3, 0.29]], 'too-small']);
	// At 0.92 a text is 193.65 high. The first sheet holds four and their spaces, 818.76, and three lines of the fifth; the second the other
	// seven (135.56), three texts, four spaces, 760.67, and six lines of the ninth; the third its other four (77.46), two texts and three
	// spaces, 497.88, and the picture, down to 877.88. The twelve lines and the closing lines are on the fourth: 232.38 + 66.67.
	const p = PAGES.outright();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now)], [0.92, 4, [876.86, 876.86, 877.88, 299.05]]);
	assert.deepEqual([now.result.holes, heights(p)], [{ before: 0, closed: [], left: [] }, [380]], 'nothing had to be closed there, and no picture is smaller');
	assert.deepEqual(now.spaces, { holes: 1, sheets: 4, tried: [{ factor: 0.92, sheets: 4, holes: 0 }], kept: 0.92 });
	assert.deepEqual([now.result.exact, now.result.converged, now.result.tightened, now.last, now.ended, now.issues], [true, true, false, null, null, []], '299 px are more than a quarter of the last sheet: nothing is said of it');
	assertSpacesAt(p, 0.92);
	assert.ok(Math.abs(p.line() - 20 * 0.984 ** 2) < 1e-9);
});

test('or it has the room there for a size it may have, and is drawn at that: a sheet less', () => {
	// 24 lines and a picture of 520 px, the last block. 480 px of text leave 399: 320.33 under the space above the picture and over the
	// closing lines, less 3 that is 0.61 of its size; with 0.45 of the sheet empty it may be drawn at 0.72 - 0.12 * 0.15 / 0.2 = 0.63. At 0.92
	// the text is 464.76 px high: 336 px and 0.64 of the picture's size, of which it may have 0.618 now that 0.47 of the sheet are empty.
	// Drawn with 12 px under it, at 0.62: 464.76 + 11.04 + 323 + 66.67 = 865.47 px, one sheet.
	const before = without(PAGES.smaller());
	assert.deepEqual([used(before), left(before)], [[480, 586.67], [[1, 0.45]]]);
	const p = PAGES.smaller();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.92, 1, [865.47], [], [323]]);
	assert.deepEqual(now.result.holes.closed.map(({ sheet, scale }) => [sheet, scale]), [[1, 0.62]]);
	assert.deepEqual(tries(now), [[0.92, 1, 0]]);
	assertSpacesAt(p, 0.92);
});

test('a hole that the spaces at 0.92 leave open and those at 0.85 close: the stronger is kept, and nothing of the milder is there', () => {
	// 18 lines and a picture of 760 px, the last block. Over half of the sheet is empty, so the picture may be drawn at 0.6. It has room for
	// (879 - 360 - 12 - 67 - 3) / 760 = 0.575 of its size, at 0.92 for (879 - 348.57 - 11.04 - 70) / 760 = 0.591, at 0.85 for
	// (879 - 338.72 - 10.2 - 70) / 760 = 0.605. Drawn at 0.6, 456 px: 338.72 + 10.2 + 456 + 66.67 = 871.59.
	const before = without(PAGES.second());
	assert.deepEqual([used(before), left(before)], [[360, 826.67], [[1, 0.59]]]);
	const p = PAGES.second();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.85, 1, [871.59], [], [456]]);
	assert.deepEqual(tries(now), [[0.92, 2, 1], [0.85, 1, 0]]);
	assertSpacesAt(p, 0.85);
	assert.equal(wholePage(p.doc), wholePage(spacedAt(PAGES.second, 0.85).p.doc));
});

test('of two holes the spaces at 0.92 close one, and those at 0.85 the same one: the milder page stands, made again as it was', () => {
	// 22 lines, then pictures of 720, 400 and 780 px. Under the lines half of the sheet is empty, and the picture of 720 has room for
	// (879 - 440 - 12 - 3) / 720 = 0.589 of its size, at 0.92 for (879 - 426.03 - 11.04 - 3) / 720 = 0.61: drawn at 0.6 it stands there, 432 px,
	// down to 869.07. The picture of 780 has 479 px under the one of 400, 397 without its space and the closing lines: 0.509 of its size,
	// and with the 1.8 px that the spaces at 0.85 give 0.511. That hole stays whatever the spaces are.
	const before = without(PAGES.back());
	assert.deepEqual([used(before), left(before)], [[440, 720, 400, 846.67], [[1, 0.5], [3, 0.54]]]);
	const p = PAGES.back();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.92, 3, [869.07, 400, 846.67], [[2, 0.54]], [432, 400, 780]]);
	assert.deepEqual(tries(now), [[0.92, 3, 1], [0.85, 3, 1]]);
	assertSpacesAt(p, 0.92);
	const small = spacedAt(PAGES.back, 0.92);
	assert.equal(wholePage(p.doc), wholePage(small.p.doc), 'to the letter the page those spaces give');
	assert.deepEqual(facts(now.result), { ...facts(small.result), spaces: 0.92 }, 'and what the result says is that page\'s, not the last one\'s tried');
});

test('a hole that no smaller spaces close: the page, the result and the ledger are those of a settle that never asked, to the letter', () => {
	// two pictures: 519 px are free under the one of 360, and the one of 780 has room for (879 - 360 - 12 - 67 - 3) / 780 = 0.56 of its size;
	// at 0.85 the space between them gives 1.8 px, and it is 0.563
	const pages = {
		vain: [PAGES.vain, [[1, 0.59]], [[0.92, 2, 1], [0.85, 2, 1]]],
		// (28 lines, a picture of 630, 18 lines: 319 px are free under the lines, 0.36 of the sheet; the picture may be drawn at 0.684 of its
		// size and has room for 304 / 630 = 0.48, at 0.85, where the lines are 526.9 high, for 0.54. Seven of the 18 lines and the closing lines
		// are on a third sheet, and nothing saves it: at 0.85 the picture and the 18 lines are 630 + 10.2 + 338.72 = 978.92. So both tries have three sheets and
		// the hole, and a page with as many holes is kept for a sheet fewer only)
		'a last sheet that nothing saved': [WAITING.vain, [[1, 0.36]], [[0.92, 3, 1], [0.85, 3, 1]]],
	};
	for (const [name, [make, holes, tried]] of Object.entries(pages)) {
		const plain = make();
		const before = without(plain);
		const p = make();
		const now = settled(p);
		assert.deepEqual([left(now), tries(now), now.spaces.kept, now.spaces.why], [holes, tried, false, 'no page with fewer holes'], name);
		assert.equal('spaces' in now.result, false, name);
		assertSpacesAt(p, 1);
		assert.equal(wholePage(p.doc), wholePage(plain.doc), name);
		assert.deepEqual([facts(now.result), now.laid.used, p.ctx.ledger.size], [facts(before.result), before.laid.used, plain.ctx.ledger.size], name);
	}
});

// ---------------------------------------------------------------- what waits for the tries (lastsheet.js: WHERE HOLES ARE LEFT)

test('a page with a hole left that ends on a few lines: no settle is made in the dark for those, the tries against the hole settle the page at the very same factors, and where they keep a page nothing more is asked', () => {
	// lastsheet.js, WHERE HOLES ARE LEFT: "What a look vouches for is done at once ... What takes the spaces down on no more than a guess is left to the tries against the holes (fewerHoles) ...: no settle is made in the dark while a hole is left".
	// 14 lines, pictures of 240, 510 and 110 px, 18
	// lines. Under the picture of 240 px 347 are free, 0.39 of the sheet: the one of 510 has room for 332 / 510 = 0.651 of its size and may be drawn at 0.72 - 0.12 * 0.095 / 0.2 = 0.663. The second sheet is that
	// picture, the one of 110 and eleven lines, 864 px; seven lines and the closing lines are left, 206.67. With the spaces at 0.85 the second sheet has room for one line more, and the third still holds
	// 6 * 18.82 + 12 + 40 = 164.91: that look saves nothing, and nothing is said to wait: there is no list to set in columns.
	const before = without(WAITING.kept());
	assert.deepEqual([used(before), left(before)], [[532, 864, 206.67], [[1, 0.39]]]);
	const p = WAITING.kept();
	const now = settled(p);
	assert.deepEqual(now.last, { sheets: 3, held: 207, room: 15, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 165 });
	// At 0.92 the picture has room for (879 - 522.15 - 11.04 - 3) / 510 = 0.672 and is drawn at 0.655, 334 px; the second sheet holds what is left, 110 + 11.04 + 348.57 + 66.67.
	assert.deepEqual([now.spaces, used(now), left(now), heights(p)], [{ holes: 1, sheets: 3, tried: [{ factor: 0.92, sheets: 2, holes: 0 }], kept: 0.92 }, [867.19, 536.28], [], [240, 334, 110]]);
	assert.deepEqual([now.late, now.ended, now.whys.slice(now.whys.lastIndexOf('spaces'))], [null, null, ['spaces', 'last', 'final']], 'one look at the last sheet of the page that is kept, and no more');
	assert.equal(wholePage(p.doc), wholePage(spacedAt(WAITING.kept, 0.92).p.doc));
	// with no hole left the settle in the dark is made at once: the last three blocks of the next page alone
	const [free, held] = [[['picture', 730], ['picture', 150], ['words', 38]], [['picture', 360], ['piece', 780]]].map((blocks) => settled(pageOf(blocks)));
	assert.deepEqual([free.last.saved, free.last.afresh, 'waits' in free.last, free.spaces], [true, true, false, null]);
	assert.deepEqual([held.last, held.spaces.kept, held.late], [null, false, null], 'nor where the last sheet is full enough: a hole alone has nothing asked after the tries');
});

test('with as many holes: a try that leaves the hole as it was is kept where the page that stood ends on a few lines and it is the better page, and the sheet of those lines goes', () => {
	// lastsheet.js, WITH AS MANY HOLES: "A page that has holes left and ends on a few lines as well is settled at these factors whatever comes of the holes, so a try that leaves as many of them is kept where it is the better page (...: fewer sheets,
	// cheaper by WORTH or more, and no more left empty by its holes). The sheet of a few lines goes with it". A picture of 360 px and a piece of 780, which goes
	// on no sheet with it at any factor: a hole of 0.59. Then pictures of 730 and 150 px and 38 lines. Under the one of 730 px 149 are free, 0.17 of the sheet, which is no hole: the one of 150 has room for 134, 0.893
	// of its size, and may give a tenth. It opens the next sheet, with 35 lines, and three lines and the closing lines are left, 126.67. With the spaces at 0.85 the page as it stands has two of them left,
	// 37.64 + 12 + 40. Settled at 0.92 the picture has room for 134.96 px, 0.9, and stands under the one of 730; the lines and the closing lines are one sheet, 735.87 + 66.67.
	//   The page that stands is held to cost 5 + 2 * ((0.3 - 0.1441) / 0.25)², 5.78, and that one its four sheets: its last one is full. At 0.85 the page is as long and has the hole as well, and now the page it is held against ends on no
	// few lines: as many holes are not enough, and the milder one is made again as it was.
	const p = WAITING.asMany();
	const now = settled(p);
	assert.deepEqual(now.last, { sheets: 5, held: 127, room: 17, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 90 });
	assert.deepEqual(now.spaces, { holes: 1, sheets: 5, tried: [{ factor: 0.92, sheets: 4, holes: 1 }, { factor: 0.85, sheets: 4, holes: 1 }], kept: 0.92 });
	assert.deepEqual([now.late, now.ended], [null, null], 'nothing had waited, and the page that is kept ends on a full sheet');
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.92, 4, [360, 780, 876.04, 802.54], [[1, 0.59]], [360, 730, 135]]);
	assertSpacesAt(p, 0.92);
	const same = spacedAt(WAITING.asMany, 0.92);
	assert.equal(wholePage(p.doc), wholePage(same.p.doc), 'to the letter the page those spaces give');
	assert.deepEqual(facts(now.result), { ...facts(same.result), spaces: 0.92 });
	// where the page that stood does not end on a few lines the sheet fewer is no reason: with 43 lines its last sheet holds eight of them and the closing lines, 226.67 px, over a quarter. At 0.85 that page has four sheets and the
	// hole as it was, held to cost 4 where 5 + 2 * ((0.3 - 0.2579) / 0.25)², 5.06, stand; and it stays on five
	const longer = pageOf([['picture', 360], ['piece', 780], ['picture', 730], ['picture', 150], ['words', 43]]);
	const stays = settled(longer);
	assert.deepEqual([stays.last, used(stays).at(-1), tries(stays), stays.spaces.kept, stays.spaces.why, stays.result.sheets], [null, 226.67, [[0.92, 5, 1], [0.85, 4, 1]], false, 'no page with fewer holes', 5]);
	assertSpacesAt(longer, 1);
});

test('the spaces with the list of addresses in columns wait for the tries, and where those keep nothing they are asked then, and save the sheet', () => {
	// lastsheet.js, WHERE HOLES ARE LEFT: "And the spaces with the list in columns, which end at the least factor more often than not, wait for those tries"; "where the tries then keep nothing and the spaces stand as they were, it asks once more with `late`, and
	// only that way is asked then".
	//   Pictures of 390 and 850 px, which cannot stand on one sheet, 36 lines and five addresses: 720 + 26.67 + 38.67 + 58.18 with three of them, 35.49 free; two of them and the closing lines are left. In two columns the
	// list is 51.58 px high, and all of it 720 + 26.67 + 38.67 + 51.58 + 12 + 40 = 888.92. So the list saves nothing by itself, and the spaces do not either; with it they have ten px to give: at 0.95 it is
	// 36 * 19.602 + 25.33 + 38.67 + 51.11 + 52 = 872.79.
	const p = WAITING.both();
	const now = settled(p);
	const about = { sheets: 4, held: 104, room: 35, above: 5 };
	assert.deepEqual(now.last, { ...about, tried: { list: 2 }, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 88, waits: true });
	assert.equal('both' in now.last, false, 'the list and the spaces together are not asked yet');
	assert.deepEqual([tries(now), now.spaces.kept], [[[0.92, 4, 1], [0.85, 4, 1]], false]);
	assert.deepEqual(now.late, { ...about, saved: true, factor: 0.95, type: 0.99, list: 2, to: 3, tokens: now.late.tokens, late: true }, 'and the list by itself is not tried twice');
	assert.deepEqual([used(now), left(now), now.back], [[390, 850, 872.79], [[1, 0.56]], null], 'one asking found the list and the factor together: it is not asked back in one column');
	const same = spacedAt(asListed(WAITING.both, now.late), 0.95);
	assert.equal(wholePage(p.doc), wholePage(same.p.doc));
	assert.deepEqual(facts(now.result), { ...facts(same.result), spaces: 0.95 });
	// asked with no hole left, both ways are asked at once: the same page behind a piece that fills its first sheet
	const free = settled(pageOf([['piece', 860], ['picture', 850], ['words', 36], ['addresses', 5, { may: 2 }]]));
	assert.deepEqual([free.last.saved, free.last.factor, free.last.list, 'waits' in free.last, free.spaces], [true, 0.95, 2, false, null]);
});

test('so it is with a page whose list had saved a sheet before: the list stands in its columns through the tries, the page with as many holes is kept with it so, and it is asked back in one column once', () => {
	// The page with as many holes, a piece of 360 px and one of 870 before it, with 24 lines and 48 addresses at its end: 642 + 26.67 + 38.67 px and eight addresses on the fourth sheet, 38 on the fifth, 87.6 px free, two and the closing
	// lines on a sixth. In three columns the list is sixteen rows of 17.19: nine on the fourth sheet, 862.05, and seven with the closing lines on the fifth, 187: it saves a sheet, and the page ends on a few lines once more. That is asked
	// about again: at 0.85 four rows are left, no look vouches for a settle, and the list stands in columns already, so nothing is said to wait. The settle at 0.92 has the hole and brings the picture of 150 px back as above, 464.76 + 24.53
	// + 38.67 + 271.12 + 66.67 = 865.75: four sheets for five, one of which held a fifth, 5 + 2 * ((0.3 - 0.2127) / 0.25)² = 5.24. In one column the list would be 970.7 px high at 0.92: a sheet more, and it stays. (And at 0.85 alike.)
	const now = withColumns(WAITING.listed());
	assert.deepEqual([now.last.sheets, now.last.list, now.last.to], [6, 3, 5]);
	assert.deepEqual(now.second, { sheets: 5, held: 187, room: 17, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 119 });
	assert.deepEqual([tries(now), now.spaces.kept, now.spaces.list, now.late], [[[0.92, 4, 1, 3], [0.85, 4, 1, 3], [0.85, 5, 1, 1]], 0.92, 3, null]);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), now.list.getAttribute('data-pe-end-cols'), now.back], [0.92, 4, [360, 870, 876.04, 865.75], [[1, 0.59]], '3', null]);
	assert.deepEqual(inColumns(now).slice(-3), [['3', 'last last'], [null, 'holes number last'], ['3', 'final']], 'asked back once the spaces were made smaller after it');
	const same = spacedAt(asListed(WAITING.listed, now.last), 0.92);
	assert.equal(wholePage(now.p.doc), wholePage(same.p.doc));
	assert.deepEqual(facts(now.result), { ...facts(same.result), spaces: 0.92 });
});

// ---------------------------------------------------------------- after the last sheet

test('a last sheet that a picture saved, and a hole still open: from smaller spaces the hole closes, the picture that gave has its own size again, and gives anew for the last sheet they leave', () => {
	// 20 lines, a picture of 790 px, six lines, one of 680, nine lines. The picture of 790 needs 0.6 of its size and has room for
	// (879 - 400 - 12 - 3) / 790 = 0.587. The second sheet is the picture and three lines, the third three lines, the picture of 680 and
	// five lines, 864: four of the nine and the closing lines are left, 146.67. Less the 15 px that are free on the third and the 14.67 that
	// the closing lines give where they stand close, and 4 more, the picture of 680 gives 121: 0.822 of its size, 558 px, and
	// 60 + 12 + 558 + 12 + 180 + 12 + 40 = 874 on the third sheet, the last.
	const p = PAGES.pictureFirst();
	assert.deepEqual(used(without(PAGES.pictureFirst())), [400, 862, 864, 146.67]);
	const saved = leftBy(PAGES.pictureFirst());
	assert.deepEqual([used(saved), left(saved), saved.last.scale, saved.result.tightened], [[400, 862, 874], [[1, 0.54]], 0.822, true]);
	// At 0.92 the 20 lines are 387.3 high, (879 - 387.3 - 11.04 - 3) / 790 = 0.605: the picture is drawn at 0.6, 474 px, and the first sheet
	// holds 872.34. The six lines, the picture of 680 at its own size and three lines are 116.19 + 11.04 + 680 + 11.04 + 58.1 = 876.37, and
	// six lines and the closing lines the third, 116.19 + 66.67.
	const own = spacedAt(PAGES.pictureFirst, 0.92);
	assert.deepEqual([used(own), left(own), heights(own.p), own.result.tightened], [[872.34, 876.37, 182.86], [], [474, 680], false]);
	// That sheet holds little, and is asked about as every page's is, but of the pictures alone. The 2.63 px free before it are not wanted, the text
	// that goes on over the edge has no space to come back to, the closing lines give their 14.67, and 4 more are asked for: 169.56 of 680 px,
	// 0.75, 510 px. Then the second sheet, the last, holds 116.19 + 11.04 + 510 + 11.04 + 174.29 + 12 + 40 = 874.56.
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.92, 2, [872.34, 874.56], [], [474, 510]]);
	assert.deepEqual([now.last, now.result.tightened], [saved.last, true], 'the last sheet of the page that stood was saved first');
	// (lastsheet.js: "past a page without a hole that still ends on a few lines, the factors under that page's are tried as well". At 0.85 it has three sheets too)
	assert.deepEqual(now.spaces, { holes: 1, sheets: 3, tried: [{ factor: 0.92, sheets: 3, holes: 0 }, { factor: 0.85, sheets: 3, holes: 0 }], kept: 0.92 }, 'held against the three sheets of the page that was saved, not the four before, as its steps left it');
	assert.deepEqual(now.ended, { sheets: 3, held: 183, room: 3, saved: true, picture: saved.last.picture, scale: 0.75, to: 2 });
	assertSpacesAt(p, 0.92);
	const same = keptAt(PAGES.pictureFirst, 0.92);
	assert.deepEqual([same.by, wholePage(p.doc) === wholePage(same.p.doc)], ['picture', true]);
});

test('where only the spaces at 0.85 close it: 0.92 has the sheet again that the picture saved, and is not better', () => {
	// 23 lines, a picture of 710 px, one of 120. Under the lines 0.48 of the sheet are empty: the picture may be drawn at
	// 0.72 - 0.12 * 0.18 / 0.2 = 0.612 of its size and has room for (879 - 460 - 12 - 3) / 710 = 0.569, at 0.92, where it may at 0.606, for
	// (879 - 445.4 - 11.04 - 3) / 710 = 0.591, at 0.85, where it may at 0.6, for (879 - 432.81 - 10.2 - 3) / 710 = 0.61. The two pictures on one
	// sheet are 842, and the closing lines go to a third with the small one: the large one gives (0.973, 690 px), and 690 + 12 + 120 + 12 + 40 = 874.
	// At 0.92 the hole is still open and three sheets it is; at 0.85 the picture stands on the first at 0.6, 426 px: 432.81 + 10.2 + 426 = 869.01.
	const saved = leftBy(PAGES.pictureSecond());
	assert.deepEqual([used(saved), left(saved), saved.last.scale], [[460, 874], [[1, 0.48]], 0.973]);
	const p = PAGES.pictureSecond();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.85, 2, [869.01, 186.67], [], [426, 120]]);
	assert.deepEqual(tries(now), [[0.92, 3, 1], [0.85, 2, 0]]);
	assertSpacesAt(p, 0.85);
	// (the small picture and the closing lines are little for a sheet, 186.67 px. The picture before them has given for the hole all it may: nothing more is drawn smaller)
	assert.deepEqual(now.ended, { sheets: 2, held: 187, room: 10, above: 10, ...GIVEN });
	assert.equal(wholePage(p.doc), wholePage(spacedAt(PAGES.pictureSecond, 0.85).p.doc));
});

test('a last sheet that the spaces saved, and holes still open: those at 0.85 close them on a sheet less, and each token is its own value once times 0.85', () => {
	// 26 lines, pictures of 590 and 770 px, 18 and 27 lines. The first sheet has 0.41 empty and the second, under the picture of 590, 0.33: the
	// one has room for (879 - 520 - 12 - 3) / 590 = 0.583 of the picture, which may be drawn at 0.654, the other for a third of the one of
	// 770. Five sheets, two lines and the closing lines on the fifth: the spaces at 0.965 save it. At 0.92 the picture of 590 has room for
	// (879 - 503.49 - 11.04 - 3) / 590 = 0.613 and may be drawn at 0.642; at 0.85 for (879 - 489.27 - 10.2 - 3) / 590 = 0.638, and may at 0.636,
	// 375 px. Then the picture of 770 opens the second sheet with five lines under it, and 13 and 27 lines are the third.
	assert.equal(without(PAGES.spacesSecond()).result.sheets, 5);
	const saved = leftBy(PAGES.spacesSecond());
	assert.deepEqual([saved.result.spaces, saved.result.sheets, left(saved)], [0.965, 4, [[1, 0.42], [2, 0.33]]]);
	const p = PAGES.spacesSecond();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.85, 3, [874.47, 874.29, 829.59], [], [375, 770]]);
	assert.deepEqual([now.spaces.holes, now.spaces.sheets, tries(now), now.last.factor, now.ended], [2, 4, [[0.92, 4, 2], [0.85, 3, 0]], 0.965, null]);
	assertSpacesAt(p, 0.85);
	assert.equal(wholePage(p.doc), wholePage(spacedAt(PAGES.spacesSecond, 0.85).p.doc));
});

test('and where no smaller spaces close it the page stands as its last sheet was saved: by the picture, or by the spaces, and those once', () => {
	const pages = {
		// two pictures, 320 and 830 px high: the second has room for (879 - 320 - 12 - 67 - 3) / 830 = 0.575 of its size, at 0.85 for 0.577. It gave 8 px for
		// the closing lines, which it had left a sheet of their own: 822 + 12 + 40 = 874. From smaller spaces they are on a third again
		pictureVain: [1, [320, 874], [[1, 0.64]], [[0.92, 3, 1], [0.85, 3, 1]]],
		// 27 lines, a picture of 830, 23 and 19 lines: the picture has room for (879 - 540 - 12 - 3) / 830 = 0.39 of its size, at 0.85 for 0.431. The
		// spaces at 0.915 saved the fourth sheet, and 0.92 is not tried after them
		spacesVain: [0.915, [521.8, 830, 874.66], [[1, 0.41]], [[0.85, 3, 1]]],
	};
	for (const [name, [factor, down, holes, tried]] of Object.entries(pages)) {
		const plain = PAGES[name]();
		const saved = leftBy(plain);
		const p = PAGES[name]();
		const now = settled(p);
		assert.deepEqual([used(now), left(now), tries(now), now.spaces.kept], [down, holes, tried, false], name);
		assertSpacesAt(p, factor);
		assert.equal(wholePage(p.doc), wholePage(plain.doc), name);
		assert.deepEqual([facts(now.result), now.last, p.ctx.ledger.size], [facts(saved.result), saved.last, plain.ctx.ledger.size], name);
	}
});

test('a page kept from smaller spaces that ends on a sheet of little: a picture gives for it, and the page has a sheet less and no hole', () => {
	// 15 lines, pictures of 240, 500 and 540 px, 16 lines. 327 px are free under the first picture, 0.37 of the sheet: the one of 500 may be drawn at
	// 0.72 - 0.12 * 0.07 / 0.2 = 0.678 of its size and has room for (879 - 552 - 12 - 3) / 500 = 0.624. It opens the second sheet, the one of 540 is drawn
	// smaller under it, and the 16 lines and the closing lines are the third, 386.67.
	const before = without(PAGES.endsByPicture());
	assert.deepEqual([before.result.sheets, left(before), used(before)[0], used(before)[2]], [3, [[1, 0.37]], 552, 386.67]);
	// At 0.92 it has room for (879 - 541.52 - 11.04 - 3) / 500 = 0.647 and may be drawn at 0.67; at 0.85 for (879 - 532.47 - 10.2 - 3) / 500 = 0.6667, and may
	// at 0.6635: 332 px, down to 874.67. The picture of 540 then has its own size and 14 lines under it, 813.65 px, and two lines and the
	// closing lines are left for the third sheet, 37.64 + 66.67 = 104.3.
	const own = spacedAt(PAGES.endsByPicture, 0.85);
	assert.deepEqual([used(own), left(own), heights(own.p)], [[874.67, 813.65, 104.3], [], [240, 332, 540]]);
	// Of those 65.35 are free before it and 14.67 the closing lines give; with 4 more, 28.28 px of 540, 0.947, 511 px: 511 + 10.2 + 301.09 + 12 + 40 = 874.29.
	const p = PAGES.endsByPicture();
	const now = settled(p);
	assert.deepEqual([now.result.sheets, used(now), left(now), heights(p)], [2, [874.67, 874.29], [], [240, 332, 511]]);
	assert.deepEqual([now.last, now.spaces], [null, { holes: 1, sheets: 3, tried: [{ factor: 0.92, sheets: 3, holes: 1 }, { factor: 0.85, sheets: 3, holes: 0 }], kept: 0.85 }]);
	assert.deepEqual(now.ended, { sheets: 3, held: 104, room: 65, saved: true, picture: now.ended.picture, scale: 0.947, to: 2 });
	assert.equal(p.log.el(p.doc.querySelectorAll('img')[2]), now.ended.picture, 'the third picture');
	assertSpacesAt(p, 0.85);
	// (the result tells the spaces' factor and that the closing lines stand close, as of any page; that a picture gave is told by the step alone)
	assert.deepEqual([now.result.spaces, now.result.tightened, now.result.converged, 'picture' in now.result, now.issues], [0.85, true, true, false, []]);
	const same = keptAt(PAGES.endsByPicture, 0.85);
	assert.deepEqual([same.by, wholePage(p.doc) === wholePage(same.p.doc)], ['picture', true], 'it is the page those spaces give, and its last sheet saved by its picture');
	assert.deepEqual(facts(now.result), { ...facts(same.result), spaces: 0.85 });
});

test('past a page without a hole that ends on a few lines the factor under it is tried for those lines, and kept where it brings them back', () => {
	// lastsheet.js, WITH AS MANY HOLES: "And past a page without a hole that still ends on a few lines, the factors under that page's are tried as well, with the list as that page has it".
	//   24 lines, a picture of 620 px, 43 lines. 399 px are free under the lines, 0.45 of the sheet: the picture has room for (879 - 480 - 12 - 3) / 620 = 0.619 of
	// its size and may be drawn at 0.72 - 0.12 * 0.15 / 0.2 = 0.628; at 0.92 it has room for (879 - 464.76 - 11.04 - 3) / 620 = 0.645 and may at 0.617: 391 px, down to
	// 866.8. The 43 lines are 832.7 px, and with them there is no room for the closing lines: those take two lines with them to a third sheet,
	// 38.73 + 66.67 = 105.4, and leave 41 on the second, 793.97. No picture stands on it.
	const before = without(PAGES.endsTighter());
	assert.deepEqual([used(before), left(before)], [[480, 872, 686.67], [[1, 0.45]]]);
	const milder = spacedAt(PAGES.endsTighter, 0.92);
	assert.deepEqual([used(milder), left(milder), endsOnLittle(milder)], [[866.8, 793.97, 105.4], [], true]);
	// At 0.85 the picture is 404 px high, 451.63 + 10.2 + 404 = 865.83, and the 43 lines have the room for the closing lines: 809.17 + 66.67. Two sheets, where the page at 0.92 is held to cost 3 + 2 * ((0.3 - 0.1199) / 0.25)², 4.04
	const p = PAGES.endsTighter();
	const now = settled(p);
	assert.deepEqual([now.last, now.spaces], [null, { holes: 1, sheets: 3, tried: [{ factor: 0.92, sheets: 3, holes: 0 }, { factor: 0.85, sheets: 2, holes: 0 }], kept: 0.85 }]);
	assert.deepEqual([now.result.spaces, used(now), left(now), heights(p), now.ended], [0.85, [865.83, 875.84], [], [404], null]);
	assertSpacesAt(p, 0.85);
	const small = spacedAt(PAGES.endsTighter, 0.85);
	assert.equal(wholePage(p.doc), wholePage(small.p.doc), 'to the letter the page those spaces give');
	assert.deepEqual(facts(now.result), { ...facts(small.result), spaces: 0.85 });
	// (and not where the page without a hole ends on more: at 0.92 `outright` ends on 299 px, over a third of a sheet, and is tried no further)
	assert.deepEqual(tries(settled(PAGES.outright())), [[0.92, 4, 0]]);
});

test('and where it does not, and no picture can give for them, it stays the page that is kept, though smaller spaces still would bring its last sheet back: they have given', () => {
	// The same with 44 lines. At 0.92 they are 852.07 px high: 42 stay on the second sheet, 813.34, and two go over with the closing lines, 105.4. At 0.85 they are 827.99, and with the closing lines close under them 879.99, a
	// px more than a sheet holds: as many sheets, which is no better page. No picture stands on the second sheet
	const before = without(PAGES.endsThin());
	assert.deepEqual([used(before), left(before)], [[480, 872, 706.67], [[1, 0.45]]]);
	const p = PAGES.endsThin();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), heights(p)], [0.92, 3, [866.8, 813.34, 105.4], [], [391]]);
	assert.deepEqual([now.last, tries(now), now.result.tightened, now.result.converged], [null, [[0.92, 3, 0], [0.85, 3, 0]], false, true]);
	assert.deepEqual(now.ended, { sheets: 3, held: 105, room: 66, ...GIVEN });
	const small = spacedAt(PAGES.endsThin, 0.92);
	assert.equal(wholePage(p.doc), wholePage(small.p.doc), 'to the letter the page those spaces give, made again after the one that was tried last');
	assert.deepEqual(facts(now.result), { ...facts(small.result), spaces: 0.92 });
	// (39.74 px are wanted, 25.07 more than the closing lines give: a page that has such spaces by itself gives them)
	const asked = askedOnce(spacedPage(PAGES.endsThin, 0.92));
	assert.deepEqual([asked.last.saved, asked.last.picture, asked.result.sheets], [true, undefined, 2]);
});

test('a picture that gives for the last sheet of the page that is kept is held against that page, not against the one that stood: a hole as large as it was is no hole more, though the two there were left less empty', () => {
	// Two texts of 16 lines, a heading, pictures of 230, 355 and 878 px, 3 lines, a picture of 740, 10 lines. The heading is 40.8 px high, 26.67 under the
	// texts and 10.67 over the picture of 230, which it stays with: at 0.72 of its size, 165 px, that picture would end at 652 + 78.13 + 165 = 895.13, and with
	// the sheet's spaces at three quarters, 12.33 px less, at 882.8. So the first sheet ends at 652, and the second at 51.47 + 230 + 12 + 355 = 648.47: the
	// picture of 878 px has a sheet of its own. Two holes, each 0.26 of a sheet. The fifth sheet has 8 lines and the closing lines, 226.67: over a quarter.
	const before = without(PAGES.endsEmptier());
	assert.deepEqual([before.result.sheets, used(before), left(before)], [5, [652, 648.47, 878, 864, 226.67], [[1, 0.26], [2, 0.26]]]);
	// At 0.92 the heading and its picture come back: 630.72 + 73.47 + 165 = 869.19. The picture of 355 px then stands alone, and the one after it, which may be
	// drawn at 0.6 of its size, has room for (879 - 355 - 11.04 - 3) / 878 = 0.581, at 0.85 for 0.582: one hole of 0.6. Under the picture of 740 px there is room
	// for a third line, 878.27, and 7 lines and the closing lines are left for the fifth sheet, 135.55 + 66.67 = 202.22.
	const own = spacedAt(PAGES.endsEmptier, 0.92);
	assert.deepEqual([used(own), left(own), heights(own.p)], [[869.19, 355, 878, 878.27, 202.22], [[2, 0.6]], [165, 355, 878, 740]]);
	// Of those 0.73 are free before it and 14.67 the closing lines give; with 4 more, 190.82 px of 740, 0.742, 549 px: 58.1 + 11.04 + 549 + 11.04 + 193.65 + 12 + 40
	// = 874.83. The hole is what it was.
	const p = PAGES.endsEmptier();
	const now = settled(p);
	assert.deepEqual([now.result.sheets, used(now), left(now), heights(p)], [4, [869.19, 355, 878, 874.83], [[2, 0.6]], [165, 355, 878, 549]]);
	assert.deepEqual([now.last, tries(now), now.spaces.kept], [null, [[0.92, 5, 1], [0.85, 5, 1]], 0.92]);
	assert.deepEqual(now.ended, { sheets: 5, held: 202, room: 1, saved: true, picture: p.log.el(p.doc.querySelectorAll('img')[3]), scale: 0.742, to: 4 });
	assertSpacesAt(p, 0.92);
	const same = keptAt(PAGES.endsEmptier, 0.92);
	assert.deepEqual([same.by, wholePage(p.doc) === wholePage(same.p.doc)], ['picture', true]);
	assert.deepEqual(facts(now.result), { ...facts(same.result), spaces: 0.92 });
});

test('a hole that closes once the last sheet is saved is none that is left: nothing is asked, and the spaces stay as they are', () => {
	// 15 lines and a picture of 840 px, the last block. At 0.6 of its size, the least, the picture is 504 px high, and between the lines and the
	// closing lines there are 879 - 300 - 12 - 66.67 = 500.33. So it stands on the second sheet, and leaves the closing lines a third. It gives
	// for them, 0.979 of its size, and they stand close: 822 + 12 + 40 = 874. Close they take 52 px, and the look that follows finds 515 for the
	// picture on the first sheet: at 0.6 of its size, reckoned from the 822 px it has by then (0.6 / 0.979 of them, 503.8), it is 503 px high, and
	// 300 + 12 + 503 + 52 = 867.
	const make = () => pageOf([['words', 15], ['picture', 840]]);
	const before = without(make());
	assert.deepEqual([used(before), left(before)], [[300, 840, 40], [[1, 0.66]]]);
	const p = make();
	const now = settled(p);
	assert.deepEqual([now.last.saved, now.last.scale, used(now), left(now), heights(p)], [true, 0.979, [867], [], [503]]);
	assert.deepEqual([now.spaces, now.whys.includes('spaces')], [null, false]);
	assertSpacesAt(p, 1);
});

// ---------------------------------------------------------------- the list of addresses that an asking set in columns

/** A page settled by `measure`: what settled() gives, and in how many columns each of its measures finds the list, as it is written on it (null: in one, as it was made); `ledger(own)`: the ledger it settles with. */
function withColumns(p, ledger = (own) => own) {
	const list = p.doc.querySelector('.pe-end ol');
	const seen = [];
	p.ctx.ledger = ledger(p.ctx.ledger);
	const now = settled(p, { measure: (ctx, how) => {
		seen.push(list.getAttribute('data-pe-end-cols'));
		return p.measure(ctx, how);
	} });
	assert.equal(seen.length, now.whys.length);
	return { p, list, seen, ...now };
}

/**
 * How the list stands from the look at the page the tries are held against on: [the columns as they are written on it (null: in one, as it was made), why each measure that found it so was asked], one after the other. The
 * tries, the page that is kept or made again, and what is asked of it.
 */
function inColumns({ whys, seen }) {
	const runs = [];
	for (let i = whys.indexOf('spaces'); i < whys.length; i += 1) {
		if (runs.length && runs.at(-1)[0] === seen[i]) runs.at(-1)[1] += ` ${whys[i]}`;
		else runs.push([seen[i], whys[i]]);
	}
	return runs;
}

test('a list that saved the last sheet in two columns stands so in the tries, every factor first, and in the page that is kept: that is the page its spaces give with the list so from the start, on no more sheets than the page had', () => {
	// lastsheet.js > THE LIST IN THE TRIES: "The list of addresses that the last sheet's asking set in columns stands so in a try: the page a try is held against has it so, and with the list back in one column a try was a
	// sheet longer for that alone and was turned down for it, its hole closed or not. ... So the factors whose page with the list in columns is no better are settled once more with the list in one column". And once a page is
	// kept (AND BACK IN ONE COLUMN): "The list is then taken back to one column once, the holes and the numbers are asked again ..., and it stays so where the page has no more sheets for it". Here it has one more each time.
	const asked = [[null, 'holes number last'], ['2', 'final']];
	const cases = {
		// 24 lines, a picture of 620 px, a line, a picture of 830, 31 lines and the list: 480 px, 652, 830, 620 + 26.67 + 38.67 and eight addresses (162.93), and two of them with the closing lines (103.9). Under the
		// lines 0.45 of the sheet are empty, under the one line 0.26. In two columns the list ends at 771.3, the closing lines at 823.3. At 0.92 the picture of 620 stands under the 24 lines, 391 px high, down to
		// 866.8 (as in endsThin), the one of 830 under the line, 19.36 + 11.04 + 830, and the last sheet holds 600.32 + 24.53 + 38.67 + 84.73 + 66.67. No hole is left: nothing else is tried
		first: { left: [[1, 0.45], [2, 0.26]], by: 0.92, tries: [[0.92, 3, 0, 2]], used: [866.8, 860.41, 814.91], after: [], alone: 4, stood: [['2', `spaces ${CLOSED} spaces last last`], ...asked] },
		// A piece of 860 px in the place of the second picture has no room under the line at any factor, 889.02 px at 0.85, and that sheet is left with the line alone: one hole of two, as many sheets. With the
		// list in one column it would be a sheet more: 600.32 + 24.53 + 38.67 + 198.84 are 862.36, and the closing lines go over with two addresses. So it is at 0.85, whose page with the columns was no better than that
		// of 0.92 and is tried once more; that of 0.92 was, and is not
		back: { left: [[1, 0.45], [2, 0.26]], by: 0.92, tries: [[0.92, 4, 1, 2], [0.85, 4, 1, 2], [0.85, 5, 1, 1]], used: [866.8, 19.37, 860, 814.91], after: [[2, 0.98]], alone: 5, stood: [['2', `spaces ${CLOSED} spaces ${CLOSED} spaces`], [null, `${CLOSED} spaces`], ['2', 'last last'], ...asked] },
		// 18 lines and a picture of 870 px, which may be drawn at 0.6, 522 px: it has 504 under the lines and their space, 516.4 at 0.92, 527.1 at 0.85
		second: { left: [[1, 0.59]], by: 0.85, tries: [[0.92, 3, 1, 2], [0.85, 2, 0, 2]], used: [870.92, 794.99], after: [], alone: 3, stood: [['2', `spaces ${STEPS} spaces ${CLOSED} spaces last last`], ...asked] },
	};
	for (const [name, { left: holes, by, tries: tried, used: down, after, alone, stood }] of Object.entries(cases)) {
		const saved = leftBy(BY_LIST[name]());
		assert.deepEqual([saved.last.list, saved.last.to, used(saved).at(-1), left(saved)], [2, saved.last.sheets - 1, 823.31, holes], name);
		const now = withColumns(BY_LIST[name]());
		assert.deepEqual([now.last, tries(now), now.spaces.kept, now.spaces.list, now.ended, now.back], [saved.last, tried, by, 2, null, null], name);
		assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), now.list.getAttribute('data-pe-end-cols')], [by, down.length, down, after, '2'], name);
		assert.deepEqual(inColumns(now), stood, name);
		assertSpacesAt(now.p, by);
		const small = spacedAt(asListed(BY_LIST[name], now.last), by);
		assert.equal(wholePage(now.p.doc), wholePage(small.p.doc), `${name}: to the letter the page those spaces give, its list in columns from the start`);
		assert.deepEqual(facts(now.result), { ...facts(small.result), spaces: by }, name);
		assert.equal(spacedAt(() => BY_LIST[name](0), by).result.sheets, alone, `${name}: with its list in one column`);
	}
});

test('and where no smaller spaces do better, in columns or in one, it stands so in the page made again as it was, to the letter', () => {
	// 27 lines and a picture of 780 px, which has 324 under them and may be drawn at 0.668, 521 px, at 0.85 has 358 and may at 0.64; 780 + 12 and four of 33 lines are the second sheet, the other 29 and the list the
	// third, 580 + 26.67 + 38.67 + 85.97 + 12 + 40. In one column the third sheet holds 561.59 + 24.53 + 38.67 + 198.84 + 66.67 = 890.3 at 0.92, 14.67 less with the closing lines close, and 867.28 at 0.85: as many sheets,
	// and the hole as it was
	const plain = BY_LIST.vain();
	const saved = leftBy(plain);
	const now = withColumns(BY_LIST.vain());
	assert.deepEqual([used(now), left(now), tries(now), now.spaces.kept, now.spaces.why], [[540, 872, 783.31], [[1, 0.39]], [[0.92, 3, 1, 2], [0.85, 3, 1, 2], [0.92, 3, 1, 1], [0.85, 3, 1, 1]], false, 'no page with fewer holes']);
	assert.deepEqual(inColumns(now), IN_VAIN);
	assert.equal(wholePage(now.p.doc), wholePage(plain.doc));
	assert.deepEqual([facts(now.result), now.last, now.p.ctx.ledger.size, now.result.tightened], [facts(saved.result), saved.last, plain.ctx.ledger.size, true]);
	assertSpacesAt(now.p, 1);
});

/** inColumns() of that page: both factors with the columns, both with the list in one (at 0.92 the closing lines are close from the first round on), the page made again. */
const IN_VAIN = [['2', 'spaces tighten holes number holes tighten spaces tighten holes number holes tighten spaces'], [null, 'tighten tighten holes number holes spaces tighten holes number holes tighten spaces'], ['2', 'final']];

test('where the page that stood cannot be made again its list goes with it, and is asked for the last sheet once more: the page is settled as it was first, and its list then saves it as before', () => {
	// (never seen: the notes name nodes that stand.) lastsheet.js > fewerHoles: "the page is then settled once more, as it was first"; settle.js: "What had saved its last sheet went with the settle that stood: it is
	// asked for once more, as of any page"
	const good = withColumns(BY_LIST.vain());
	const now = withColumns(BY_LIST.vain(), (own) => Object.create(own, { redo: { value: () => false } }));
	assert.deepEqual([now.spaces.kept, now.spaces.why, tries(now), now.ended], [false, 'the settle that stood could not be made again', tries(good), now.last]);
	const [columns, one] = IN_VAIN;
	assert.deepEqual(inColumns(now), [columns, [null, `${one[1]} ${STEPS} last`], ['2', 'holes number last final']], 'in columns and in one as in every such page\'s tries, in one as the page is settled as it was first and in the look at its last sheet, and in columns again where the list is tried, and stands');
	assert.equal(wholePage(now.p.doc), wholePage(good.p.doc));
	assert.deepEqual(facts(now.result), facts(good.result));
});

test('a list that its own maker set in columns is no asking\'s: it is never written, whatever is tried, and stands in the page that is kept as it was made', () => {
	// lastsheet.js > listSet: "Such a list carries LIST_MAY and LIST_COLUMNS; the list's own maker writes one of the two, never both". (24 lines, a picture of 620 px, 43 lines, as endsTighter, and ten addresses in two columns: with them
	// the page has three sheets at 0.92, the last a fifth full, 190.06, and three at 0.85, which is tried for that)
	const make = () => {
		const p = pageOf([['words', 24], ['picture', 620], ['words', 43], ['addresses', 10, { may: 0 }]]);
		p.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		return p;
	};
	const wrote = [];
	const now = withColumns(make(), (own) => Object.create(own, { attr: { value: (el, name, value) => {
		if (name === 'data-pe-end-cols') wrote.push(value);
		return own.attr(el, name, value);
	} } }));
	assert.deepEqual([now.spaces, wrote, [...new Set(now.seen)], now.back, now.list.getAttribute('data-pe-end-cols')], [{ holes: 1, sheets: now.spaces.sheets, tried: [{ factor: 0.92, sheets: 3, holes: 0 }, { factor: 0.85, sheets: 3, holes: 0 }], kept: 0.92 }, [], ['2'], null, '2'], 'and nothing is said of it');
	assert.equal(wholePage(now.p.doc), wholePage(spacedAt(make, 0.92).p.doc));
});

test('the columns can be what makes the hole: once every factor was tried with them, those whose page was no better are tried with the list in one column, and the page that is kept has it so', () => {
	// lastsheet.js > THE LIST IN THE TRIES: "a list in columns has no place to break before the lines the closing lines are kept with, so it goes to the next sheet whole and leaves the foot before it empty, where in one
	// column its first addresses fill that foot". 23 lines, a picture of 690 px, 34 lines, nine addresses, closing lines of 150 px. Under the 23 lines 0.48 of the sheet are empty: the picture has room for 404 / 690 =
	// 0.586 of its size and may be drawn at 0.614. The second sheet has eight lines under it; the third 26 lines, 520 + 26.67 + 38.67 and seven addresses, 141.98; two of them and the closing lines, 213.9, are on a
	// fourth. In three columns the list has three rows, 51.58, and saves that sheet: 636.92 + 12 + 150.
	const saved = leftBy(BY_LIST.single());
	assert.deepEqual([saved.last.list, saved.last.sheets, saved.last.to, used(saved), left(saved)], [3, 4, 3, [460, 862, 798.92], [[1, 0.48]]]);
	// At 0.92 the picture stands under the 23 lines, 418 px high, and the second sheet has the 34 lines, 658.41 px. The list in columns is one piece with the closing lines, 24.53 + 38.67 + 50.84 + 12 + 150 = 276 where
	// 220.6 are free: 0.25 of that sheet are empty, and at 0.85 0.27. In one column seven addresses stand there at 0.92, 658.41 + 24.53 + 38.67 + 137.92 = 859.53, on as many sheets.
	const now = withColumns(BY_LIST.single());
	for (const [factor, bare] of [[0.92, 0.25], [0.85, 0.27]]) assert.deepEqual(left(spacedAt(asListed(BY_LIST.single, now.last), factor)), [[2, bare]], `in columns at ${factor}`);
	// (That page ends on 213 px, 0.242 of a sheet: the factor under it is tried for those as well, with the list as it stands there, in one column, and has three sheets too)
	assert.deepEqual(now.spaces, { holes: 1, sheets: 3, tried: [{ factor: 0.92, list: 3, sheets: 3, holes: 1 }, { factor: 0.85, list: 3, sheets: 3, holes: 1 }, { factor: 0.92, list: 1, sheets: 3, holes: 0 }, { factor: 0.85, list: 1, sheets: 3, holes: 0 }], kept: 0.92, list: 1 });
	assert.deepEqual([now.result.spaces, used(now), left(now), now.list.getAttribute('data-pe-end-cols')], [0.92, [874.44, 859.53, 213], [], null]);
	assert.deepEqual(inColumns(now), [['3', `spaces ${CLOSED} spaces ${CLOSED} spaces`], [null, `${CLOSED} spaces tighten ${CLOSED} spaces last final`]], 'and what stands in one column is not asked back into it');
	// (the page that is kept ends on a sheet that holds little: its list could stand in columns, but they would not make the room, 213 less 19 px)
	assert.deepEqual([now.ended, now.back], [{ sheets: 3, held: 213, room: 19, above: 4, ...GIVEN }, null]);
	const own = spacedAt(BY_LIST.single, 0.92);
	assert.equal(wholePage(now.p.doc), wholePage(own.p.doc), 'to the letter the page those spaces give with the list as it was made');
	assert.deepEqual(facts(now.result), { ...facts(own.result), spaces: 0.92 });
});

test('every factor is tried with the columns before any with one: a page on a sheet fewer at 0.85, its list in columns, is not passed over for the one that 0.92 leaves with the list in one', () => {
	// lastsheet.js: "One column tried right after the columns, factor by factor: a page ... that 85% leaves without a hole on four sheets, its list in columns, was kept at 92% with the list in one column, on five". The page
	// above with closing lines of 100 px: at 0.92 the list and they want 226 px of the 220.6, at 0.85 639.81 + 22.67 + 38.67 + 50.18 + 26.67 + 100 = 878, and there are two sheets.
	const one = spacedAt(BY_LIST.stronger, 0.92);
	assert.deepEqual([used(one), left(one)], [[874.44, 859.53, 163], []], 'the page of 0.92 with one column has no hole either, on as many sheets as the page that stood');
	const now = withColumns(BY_LIST.stronger());
	assert.deepEqual([now.last.to, tries(now), now.spaces.kept, now.spaces.list], [3, [[0.92, 3, 1, 3], [0.85, 2, 0, 3]], 0.85, 3]);
	assert.deepEqual([used(now), left(now), now.list.getAttribute('data-pe-end-cols'), now.back], [[866.01, 877.99], [], '3', null]);
});

test('once the spaces were made smaller after it the list is back in one column where the page loses nothing by it: no sheet, no hole, and no end on a few lines', () => {
	// lastsheet.js > AND BACK IN ONE COLUMN: "wherever the spaces were made smaller after an asking had set the list in columns ..., they may have made its room by themselves"
	const cases = {
		// 30 lines and a picture of 400 px, which has room for 264 px under them and may be drawn at 0.71, 284; 25 addresses, of which 19 stand under the picture, and six with the closing lines on a third sheet. In
		// three columns they save it: 400 + 26.67 + 38.67 + 9 * 17.19 + 66.67. At 0.92 the picture is on the first sheet, 278 px high, and the list alone on the second: in columns 38.67 + 152.51 + 66.67 =
		// 257.84 px, in one 38.67 + 503.59 + 66.67
		undone: { stood: [600, 686.75], by: 0.92, columns: [869.99, 257.84], used: [869.99, 608.93], ended: null },
		// 28 lines, a picture of 470 px, 16 addresses, alike. In columns the second sheet would hold 38.67 + 101.67 + 66.67 = 207 px, under a quarter: neither a picture nor anything else gives for that. In one it is 426
		undoneThin: { stood: [560, 705.17], by: 0.92, columns: [868.26, 207], used: [868.26, 426.09], ended: { sheets: 2, held: 207, room: 11, above: 25, ...GIVEN } },
	};
	for (const [name, { stood, by, columns, used: down, ended }] of Object.entries(cases)) {
		const saved = leftBy(BY_LIST[name]());
		assert.deepEqual([saved.last.list, used(saved)], [3, stood], name);
		// (the page that ends on 207 px in columns is tried at 0.85 for those as well, in its columns, and has two sheets there too)
		const further = ended ? [[0.85, 2, 0, 3]] : [];
		const now = withColumns(BY_LIST[name]());
		assert.deepEqual([tries(now), now.spaces.kept, now.spaces.list, now.ended], [[[by, 2, 0, 3], ...further], by, 3, ended], name);
		assert.deepEqual(used(spacedAt(asListed(BY_LIST[name], now.last), by)), columns, `${name}: with the columns`);
		assert.deepEqual([now.back, used(now), now.list.getAttribute('data-pe-end-cols')], [{ sheets: 2, list: 1, back: true, to: 2 }, down, null], name);
		assert.deepEqual(inColumns(now), [['3', `spaces ${CLOSED} spaces ${ended ? `${CLOSED} spaces ` : ''}last last`], [null, 'holes number last final']], name);
		const own = spacedAt(BY_LIST[name], by);
		assert.equal(wholePage(now.p.doc), wholePage(own.p.doc), `${name}: to the letter the page those spaces give with the list as it was made`);
		assert.deepEqual(facts(now.result), { ...facts(own.result), spaces: by }, name);
	}
});

test('so it is with a list that an asking set only once a picture had saved a sheet and the page ended on a few lines again: it stands in its columns in the tries, and is asked back where smaller spaces are kept after it', () => {
	// lastsheet.js > AND BACK IN ONE COLUMN: "wherever the spaces were made smaller after an asking had set the list in columns ..., they may have made its room by themselves". 31 lines, a picture of 350 px, nine lines, one
	// of 500, two lines, one of 480, eleven lines, six addresses. Under the lines 0.29 of the sheet are empty, 0.38 and 0.37 of the next two: no picture has the room there for the least of its size it may have (244 px of
	// 350, 322 of 500, 312 of 480). Four addresses stand on the fourth sheet, 480 + 12 + 220 + 26.67 + 38.67 + 79.12, and two with the closing lines on a fifth, 37.23 + 26.67 + 40 = 103.9.
	//   The list in columns brings the end up by 121.03 - 51.58 = 69 px where 71 are wanted besides the closing lines' space, and is tried in vain. The last picture at 0.842, 404 px, saves that sheet: the one above it then
	// gives for it, 410 + 12 + 40 + 12 + 404, and the first one for that one, so that 263 + 12 + 180 + 12 + 410 are the second sheet and 40 + 12 + 404 + 12 + 220 + 26.67 + 38.67 + 79.12 the third. The same 103.9 px are left on a
	// fourth, 47 are wanted for them now, and the list gives them: 688 + 26.67 + 38.67 + 51.58 + 12 + 40.
	const make = () => pageOf([['words', 31], ['picture', 350], ['words', 9], ['picture', 500], ['words', 2], ['picture', 480], ['words', 11], ['addresses', 6, { may: 2 }]]);
	const saved = leftBy(make());
	assert.deepEqual(saved.last, { sheets: 5, held: 104, room: 23, above: 5, tried: { list: 2 }, saved: true, picture: '/img[3]', scale: 0.842, to: 4 });
	assert.deepEqual(saved.second, { sheets: 4, held: 104, room: 47, above: 5, saved: true, list: 2, to: 3 });
	assert.deepEqual([used(saved), left(saved)], [[620, 877, 856.92], [[1, 0.29]]]);
	// At 0.92 the first picture stands under the lines, 600.32 + 11.04 + 255, and the other two are as large as they were made: 174.29 + 11.04 + 500 + 11.04 + 38.73, and 480 + 11.04 + 213.02 + 24.53 + 38.67 + 50.84 + 12 + 40
	const now = withColumns(make());
	assert.deepEqual([now.last, now.second, tries(now), now.spaces.kept, now.spaces.list, now.ended], [saved.last, saved.second, [[0.92, 3, 0, 2]], 0.92, 2, null]);
	assert.deepEqual([used(now), left(now), now.back, now.list.getAttribute('data-pe-end-cols')], [[866.36, 735.1, 870.09], [], null, '2']);
	// (asked back in vain: in one column two addresses and the closing lines go over once more)
	assert.deepEqual(inColumns(now).slice(1), [[null, 'holes number last'], ['2', 'final']]);
	assert.deepEqual(used(spacedAt(make, 0.92)), [866.36, 735.1, 844.22, 103]);
	const same = spacedAt(asListed(make, now.second), 0.92);
	assert.equal(wholePage(now.p.doc), wholePage(same.p.doc));
	assert.deepEqual(facts(now.result), { ...facts(same.result), spaces: 0.92 });
});

test('back in one column the page is held against the holes of the page that is kept, not against those there were before the tries, and what the result says of them is said of the page that then stands', () => {
	// lastsheet.js > listBack: "and has no more holes left than the run that stood (`first`), by their number as by what they leave empty". 32 lines, a picture of 325 px, 15 lines, a piece of 850, 28 lines and ten addresses. Two
	// holes: the picture has room for 224 px under the 32 lines, 0.69 of its size, and the piece never stands under anything. The list in two columns saves the last sheet. At 0.92 the picture is 236 px high under the lines, and the 15
	// lines are alone before the piece, 290.48 px: one hole for two, of 0.67 of a sheet where the two were 0.55 together. In one column the 28 lines and the list have room now, 542.22 + 24.53 + 38.67 + 198.84 + 66.67
	const larger = () => pageOf([['words', 32], ['picture', 325], ['words', 15], ['piece', 850], ['words', 28], ['addresses', 10, { may: 2 }]]);
	const saved = leftBy(larger());
	assert.deepEqual([saved.last.list, used(saved), left(saved)], [2, [640, 637, 850, 777.97], [[1, 0.27], [2, 0.28]]]);
	const one = withColumns(larger());
	assert.deepEqual([tries(one).slice(0, 2), one.spaces.kept, one.spaces.list], [[[0.92, 4, 1, 2], [0.85, 4, 1, 2]], 0.92, 2]);
	assert.deepEqual([one.back, used(one), left(one)], [{ sheets: 4, list: 1, back: true, to: 4 }, [866.72, 290.48, 850, 870.95], [[2, 0.67]]]);
	assert.equal(wholePage(one.p.doc), wholePage(spacedAt(larger, 0.92).p.doc));
	// And a hole that the columns made goes with them. Behind 17 sheets, for which the time buys one try alone: 32 lines and that picture, 8 lines, a piece of 520 px, 43 lines, nine addresses in up to three columns, closing lines of 100
	// px. The piece has 370 px under the 8 lines at first, and at 0.92 the room it needs, with nine of the 43 lines: 154.92 + 11.04 + 520 + 11.04 + 174.29. The other 34, 658.41, leave 220.59, a quarter of the sheet. The list in columns
	// stands whole, 24.53 + 38.67 + 50.84 + 12 + 100, and goes to the next sheet; in one column seven of its addresses stand there
	const make = () => heavyPage(17, 40000, [['words', 32], ['picture', 325], ['words', 8], ['piece', 520], ['words', 43], ['addresses', 9, { may: 3 }], ['closing', 100]]);
	const now = withColumns(make());
	assert.deepEqual(now.spaces, { holes: 2, sheets: 21, untried: [0.85], cost: 1302, tried: [{ factor: 0.92, list: 3, sheets: 21, holes: 1 }], kept: 0.92, list: 3 });
	const columns = spacedAt(asListed(make, now.last), 0.92);
	assert.deepEqual([used(columns).slice(17), left(columns)], [[866.72, 871.29, 658.41, 216.17], [[20, 0.25]]]);
	assert.deepEqual([now.back, used(now).slice(17), left(now)], [{ sheets: 21, list: 1, back: true, to: 21 }, [866.72, 871.29, 859.53, 163], []]);
	const own = spacedAt(make, 0.92);
	assert.equal(wholePage(now.p.doc) === wholePage(own.p.doc), true);
	assert.deepEqual(facts(now.result), { ...facts(own.result), spaces: 0.92 });
});

test('the list of a page that is kept may give for its last sheet as a picture may, and is not asked back then', () => {
	// lastsheet.js > THE CONTRACT, `spaces: false`: "the page's own last sheet is asked about and the list or a picture alone may give for it". 32 lines, pictures of 370 and 320 px, 31 addresses. The first picture has 224 px
	// under the lines, 0.605 of its size, and may be drawn at 0.72; 26 addresses and the closing lines are the third sheet, over half of it. At 0.85 the first picture stands under the lines, 264 px high in a sheet whose
	// space gives a quarter: 602.18 + 7.65 + 264. The second sheet holds the other picture and 25 addresses, 871.39, and six with the closing lines are left, 181.27. In two columns the list is 267.63 px high: 320 +
	// 22.67 + 38.67 + 267.63 + 66.67.
	const now = withColumns(PAGES.endsByList());
	assert.deepEqual([now.last, tries(now), now.spaces.kept, 'list' in now.spaces], [null, [[0.92, 3, 1], [0.85, 3, 0]], 0.85, false], 'no asking had set the list before: the tries say nothing of it');
	assert.deepEqual(now.ended, { sheets: 3, held: 181, room: 8, above: 4, saved: true, list: 2, to: 2 });
	assert.deepEqual([now.result.sheets, used(now), left(now), now.back, now.list.getAttribute('data-pe-end-cols')], [2, [873.83, 715.63], [], null, '2']);
	assert.deepEqual(inColumns(now).at(-1), ['2', 'holes number last final'], 'set in columns at the factor the page stands at: nothing was made smaller after it');
	const same = spacedAt(asListed(PAGES.endsByList, now.ended), 0.85);
	assert.equal(wholePage(now.p.doc), wholePage(same.p.doc));
});

test('a try is held against the holes of the page it leaves: one that the last tightening of the closing lines fills is none that is left', () => {
	// The page of the hole that the columns make with closing lines of 110 px. At 0.85 with the list in columns they want 22.67 + 38.67 + 50.18 + 26.67 + 110 = 248 px of the 239.2 that are free under the 34 lines, and go over with the
	// list: a hole of 0.27, which nothing closes. Then the closing lines are set close, and all of it is back, 639.81 + 111.52 + 12 + 110 = 873.33: two sheets and no hole. settle.js > settleSteps: "Where one was left the
	// holes are asked once more, so that the run tells the page that stands". (Told as one with that hole still, { sheet: 2, empty: 0.27 } of the sheet that is the last one now, the try was refused and the page stood on three sheets at 0.92.)
	const make = () => pageOf([['words', 23], ['picture', 690], ['words', 34], ['addresses', 9, { may: 3 }], ['closing', 110]]);
	const tight = spacedAt(asListed(make, { saved: true, list: 3 }), 0.85);
	assert.deepEqual([tight.result.sheets, used(tight), tight.result.tightened], [2, [866.01, 873.33], true]);
	assert.deepEqual(left(tight), [], 'no foot of that page is empty');
	const now = settled(make());
	assert.deepEqual([tries(now), now.spaces.kept, now.result.sheets], [[[0.92, 3, 1, 3], [0.85, 2, 0, 3]], 0.85, 2]);
});

// ---------------------------------------------------------------- no hole left, and a picture above a block gave for one

/** The spaces a hole of the page was closed by, and the share a picture above gave for one. */
const closedBy = ({ result }) => result.holes.closed.map(({ sheet, squeeze, gave }) => [sheet, ...(gave === undefined ? ['spaces', squeeze] : ['gave', gave])]);

test('a hole that a picture above the block closed is closed from the spaces at 0.92 without it: the picture has its own size, on as many sheets', () => {
	// Six texts of two lines and their five spaces are 300 px, a picture of 300 under 12 ends at 612, and a block of 280 misses its sheet by 25: the picture gives 26,
	// 274 / 300 = 0.91333, 273 px, and the block ends at 877. The 40 lines and the closing lines are the second sheet, 866.67.
	const before = without(LENT.milder());
	assert.deepEqual([used(before), left(before), closedBy(before)], [[877, 866.67], [], [[1, 'gave', 0.91]]]);
	// At 0.92 the texts are 6 * 38.73 + 5 * 11.04 = 287.58 px, and all of the sheet 287.58 + 11.04 + 300 + 11.04 + 280 = 889.66: 10.66 too many, which the seven spaces have, 77.28
	// px: at 0.81 of their size they give 14.7.
	const p = LENT.milder();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, now.result.sheets, used(now), left(now), closedBy(now), heights(p)], [0.92, 2, [874.96, 841.27], [], [[1, 'spaces', 0.81]], [300]]);
	assert.deepEqual([now.spaces, now.last, now.ended, now.issues], [{ holes: 0, sheets: 2, tried: [{ factor: 0.92, sheets: 2, holes: 0 }], kept: 0.92 }, null, null, []]);
	assertSpacesAt(p, 0.92);
	const own = spacedAt(LENT.milder, 0.92, false);
	assert.equal(wholePage(p.doc) === wholePage(own.p.doc), true, 'to the letter the page those spaces give without it');
	assert.deepEqual(facts(now.result), { ...facts(own.result), spaces: 0.92 });
});

test('where only the spaces at 0.85 do without the picture those are kept, with a sheet less where what follows comes to one', () => {
	// The same with a block of 295 px: it misses by 40, and 259 / 300 = 0.86333 is 258 px. At 0.92 the sheet would hold 904.66 px, 25.66 too many, and a quarter of its spaces is 19.32: a
	// hole, 0.32 of the sheet. At 0.85 it is 225.82 + 51 + 10.2 + 300 + 10.2 + 295 = 892.22, 13.22 too many, and a quarter is 17.85.
	const p = LENT.stronger();
	const before = without(LENT.stronger());
	assert.deepEqual([used(before), closedBy(before)], [[877, 866.67], [[1, 'gave', 0.86]]]);
	const now = settled(p);
	assert.deepEqual([now.result.spaces, used(now), left(now), closedBy(now), heights(p)], [0.85, [874.37, 819.39], [], [[1, 'spaces', 0.75]], [300]]);
	assert.deepEqual([tries(now), now.spaces.holes, now.spaces.kept], [[[0.92, 3, 1], [0.85, 2, 0]], 0, 0.85]);
	assertSpacesAt(p, 0.85);
	// Under it five texts of 40 lines and one of 26. A sheet holds one text and three lines of the next, 800 + 12 + 60 = 872, and the seventh sheet 286.67. At 0.85 it holds one and six
	// lines, 752.72 + 10.2 + 112.91 = 875.83, and with the last sheet's 867.22 px there are six.
	const long = settled(LENT.sheet());
	assert.deepEqual([long.spaces.sheets, tries(long), long.result.sheets, used(long).at(-1), closedBy(long)], [7, [[0.92, 7, 1], [0.85, 6, 0]], 6, 867.22, [[1, 'spaces', 0.75]]]);
});

test('and where neither does, the page stands as the picture made it, to the letter', () => {
	// A line, a picture of 600 px, a block of 402 that misses its sheet by 167: 432 px, 0.72. With the two spaces of the sheet at a quarter less it is not back at 0.85 either.
	const plain = LENT.alone();
	const before = without(plain);
	const p = LENT.alone();
	const now = settled(p);
	assert.deepEqual([used(now), closedBy(now), heights(p)], [[878, 866.67], [[1, 'gave', 0.72]], [432]]);
	assert.deepEqual([now.spaces.holes, tries(now), now.spaces.kept], [0, [[0.92, 3, 1], [0.85, 3, 1]], false]);
	assert.deepEqual([wholePage(p.doc) === wholePage(plain.doc), facts(now.result), p.ctx.ledger.size], [true, facts(before.result), plain.ctx.ledger.size]);
	assertSpacesAt(p, 1);
});

test('a hole that the spaces at 0.92 close by a picture above the block is tried from those at 0.85 without it: they are kept where they close it, and else the page at 0.92, made again as it was', () => {
	// The six texts, a picture of 150 px and a block of 447 that misses its sheet by 42: with one px more the picture would stand at 0.713. At 0.92 the sheet would hold 906.66 px, 27.66 too
	// many: 0.806, 120 px. At 0.85 without it 894.22, 15.22 too many, and the spaces have 17.85.
	const before = without(LENT.then());
	assert.deepEqual([used(before), left(before)], [[462, 879, 446.67], [[1, 0.47]]]);
	const milder = spacedAt(LENT.then, 0.92);
	assert.deepEqual([used(milder), closedBy(milder), heights(milder.p)], [[876.66, 841.27], [[1, 'gave', 0.81]], [120]]);
	const p = LENT.then();
	const now = settled(p);
	assert.deepEqual([now.result.spaces, used(now), left(now), closedBy(now), heights(p)], [0.85, [876.37, 819.39], [], [[1, 'spaces', 0.75]], [150]]);
	assert.deepEqual(now.spaces, { holes: 1, sheets: 3, tried: [{ factor: 0.92, sheets: 2, holes: 0 }, { factor: 0.85, sheets: 2, holes: 0 }], kept: 0.85 });
	// One px more, 448: 17 px in whole ones and one to spare are more than the spaces have at 0.85. (With the picture that page would close its hole as well, at 0.88. It is not asked: 0.92 has done that.)
	const q = LENT.thenBack();
	const back = settled(q);
	assert.deepEqual([back.result.spaces, tries(back), closedBy(back), heights(q)], [0.92, [[0.92, 2, 0], [0.85, 3, 1]], [[1, 'gave', 0.8]], [120]]);
	assert.deepEqual(closedBy(spacedAt(LENT.thenBack, 0.85)), [[1, 'gave', 0.88]]);
	const own = spacedAt(LENT.thenBack, 0.92);
	assert.deepEqual([wholePage(q.doc) === wholePage(own.p.doc), facts(back.result)], [true, { ...facts(own.result), spaces: 0.92 }]);
});

// ---------------------------------------------------------------- the page that stands

test('counted again a page is the one it was: from its notes in this stay and in the next, with nothing tried once more, and settled afresh', () => {
	for (const [name, make] of Object.entries(EVERY)) {
		const p = make();
		const original = wholePage(p.doc);
		const one = settled(p);
		const once = wholePage(p.doc);
		for (const stay of ['this stay', 'the next stay']) {
			if (stay === 'the next stay') {
				p.ctx.ledger.restore();
				assert.equal(wholePage(p.doc), original, `${name}: given back`);
				p.ctx = p.view.contextFor({ paper: 'letter' });
			}
			const next = settled(p);
			assert.deepEqual([next.result.again, next.whys, next.result.measures, next.lasts, next.spaces], [true, ['again', 'final'], 2, [], null], `${name}: ${stay}`);
			assert.equal(wholePage(p.doc), once, `${name}: ${stay}`);
			assert.deepEqual(facts(next.result), facts(one.result), `${name}: ${stay}`);
		}
		const afresh = settled(p, { again: false });
		assert.equal(wholePage(p.doc), once, `${name}: afresh`);
		assert.deepEqual([facts(afresh.result), afresh.lasts, afresh.spaces], [facts(one.result), one.lasts, one.spaces], `${name}: afresh`);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc), original, `${name}: given back`);
	}
});

/** Why the measures of a settle's steps are asked where nothing has to be numbered twice: a page with its holes left, and one with a hole closed. */
const STEPS = 'tighten holes number holes tighten';
const CLOSED = 'tighten holes fit holes number holes tighten';

test('what each ending costs: the look at the page that stands is read off the layout there is, a try is one layout and a hole closed in it one more, a page made again one; the look at the last sheet of the page that is kept none, and a picture that gives for it one', () => {
	const cases = [
		// [the page, why each measure was asked, layouts: that of the page as it stands, those of each try, one more where the last one tried is not kept, and one for a picture]
		['kept at 0.92', PAGES.smaller, `${STEPS} | last | spaces | ${CLOSED} | spaces | last | final`, 1 + 2],
		['kept at 0.85', PAGES.second, `${STEPS} | last | spaces | ${STEPS} | spaces | ${CLOSED} | spaces | last | final`, 1 + 1 + 2],
		['kept at 0.92, after 0.85', PAGES.back, `${STEPS} | last | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | last | final`, 1 + 2 + 2 + 1],
		['in vain', PAGES.vain, `${STEPS} | last | spaces | ${STEPS} | spaces | ${STEPS} | spaces | final`, 1 + 1 + 1 + 1],
		// (a page without a hole that ends on a few lines: 0.85 is tried for those as well. In vain: a layout, the hole closed in it, the closing lines set close and loose again; and the page of 0.92 is made again)
		['kept at 0.92, with a last sheet nothing gives for', PAGES.endsThin, `${STEPS} | last | spaces | ${CLOSED} | spaces | ${CLOSED} tighten | spaces | last | final`, 1 + 2 + 4 + 1],
		['kept at 0.85 for the few lines that 0.92 ends on', PAGES.endsTighter, `${STEPS} | last | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | last | final`, 1 + 2 + 2],
		// (one hole of the page that stood is closed, and one at each factor. The picture is drawn, the holes and the numbers are asked once more, and one look)
		// (the page that stands has its hole closed by a picture above the block)
		['the spaces at 0.92 do without a picture above', LENT.milder, `${CLOSED} | last | spaces | ${CLOSED} | spaces | last | final`, 2 + 2],
		['only those at 0.85 do', LENT.stronger, `${CLOSED} | last | spaces | ${STEPS} | spaces | ${CLOSED} | spaces | last | final`, 2 + 1 + 2],
		['neither does', LENT.alone, `${CLOSED} | last | spaces | ${STEPS} | spaces | ${STEPS} | spaces | final`, 2 + 1 + 1 + 1],
		['those at 0.92 by a picture above, and at 0.85 without', LENT.then, `${STEPS} | last | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | last | final`, 1 + 2 + 2],
		['those at 0.92 by a picture above, and at 0.85 not without', LENT.thenBack, `${STEPS} | last | spaces | ${CLOSED} | spaces | ${STEPS} | spaces | last | final`, 1 + 2 + 1 + 1],
		['kept at 0.85, its last sheet saved by a picture', PAGES.endsByPicture, `${CLOSED} | last | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | last | holes number last | final`, 2 + 2 + 2 + 1],
		// (its list saved the last sheet before, for one layout: in columns through the tries it costs none. The page that is kept is asked once whether the list may be back in one column: a layout, and one more for
		// the page with the columns, where it may not)
		['kept at 0.92 after its list saved the last sheet', BY_LIST.first, `${STEPS} | last | holes number last | spaces | ${CLOSED} | spaces | last | last | holes number last | final`, 1 + 1 + 2 + 1 + 1],
		// (here the closing lines, close for the list's asking, have the room to stand loose again: one layout)
		['and its list back in one column', BY_LIST.undone, `${STEPS} | last | holes number last | spaces | ${CLOSED} | spaces | last | last | holes number last | final`, 1 + 1 + 1 + 2 + 1],
		// (and tried at 0.85 so, for the 213 px it ends on: its closing lines loose, close, the hole closed, and they stand loose again; and the page of 0.92 is made again)
		['kept with its list in one column', BY_LIST.single, `${STEPS} | last | holes number last | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | tighten ${CLOSED} | spaces | last | final`, 1 + 1 + 2 + 2 + 2 + 4 + 1],
		// (in one column at 0.92 the closing lines have to stand close: a layout loose, and one close)
		['in vain after its list did, in columns and in one', BY_LIST.vain, `${STEPS} | last | holes number last | spaces | ${STEPS} | spaces | ${STEPS} | spaces | tighten tighten holes number holes | spaces | ${STEPS} | spaces | final`, 1 + 1 + 1 + 1 + 2 + 1 + 1],
		// (a page with a hole left that ends on a few lines: the look at the least factor is one layout, and the page as it stands one more. No settle is made for those lines but the tries)
		['kept, the look at its last sheet in vain', WAITING.kept, `${STEPS} | last | last | spaces | ${CLOSED} | spaces | last | final`, 1 + 1 + 1 + 2],
		['kept with as many holes', WAITING.asMany, `${STEPS} | last | last | spaces | ${CLOSED} | spaces | ${CLOSED} | spaces | last | final`, 1 + 1 + 1 + 2 + 2 + 1],
		['in vain, and nothing had waited', WAITING.vain, `${STEPS} | last | last | spaces | ${STEPS} | spaces | ${STEPS} | spaces | final`, 1 + 1 + 1 + 1 + 1 + 1],
	];
	for (const [name, make, whys, layouts] of cases) {
		const p = make();
		const deps = { standing: p.standing, measure: undefined };
		const first = settled(p, deps);
		assert.equal(first.whys.join(' '), whys.replaceAll(' |', ''), name);
		assert.deepEqual([first.result.measures, first.result.layouts], [first.whys.length, layouts], name);
		const again = settled(p, deps);
		assert.deepEqual([again.result.again, again.whys, again.result.measures, again.result.layouts], [true, ['again', 'final'], 2, 1], name);
	}
});

test('the layout handed to the preview is that of the page that is kept, or put back', () => {
	for (const [name, make] of Object.entries(EVERY)) {
		const plain = make();
		const one = settled(plain, { standing: plain.standing, measure: undefined });
		const p = make();
		const kept = [];
		const standing = () => {
			const layout = p.standing();
			// (a layout is read only while the page is as it was laid out: t3-paper.mjs)
			return { ...layout, keep: (boxes, write) => { kept.push(layout.measure({ read: (api) => api.sheets }).answer); write(); return { W: 663 }; } };
		};
		const { result } = settled(p, { standing, measure: undefined, show: true });
		assert.deepEqual([kept, result.sheets, result.shown], [[one.result.sheets], one.result.sheets, { W: 663 }], name);
		assert.equal(wholePage(p.doc), wholePage(plain.doc), name);
	}
});

test('a settle that has to be made once more (its walk of the boxes did not stand) looks at the holes afresh: no space is made smaller twice', () => {
	for (const [name, make] of Object.entries(EVERY)) {
		const once = make();
		const one = settled(once, { standing: once.standing, measure: undefined });
		const p = make();
		const result = settle(p.ctx, { standing: (ctx, { whole }) => ({ ...p.standing(), audit: () => whole }) });
		const { steps, issues } = p.log.read();
		assert.deepEqual(issues.map((issue) => issue.code), ['walk-not-whole'], name);
		assert.deepEqual(steps.filter((step) => step.name === 'spaces').map((step) => step.data), [one.spaces, one.spaces], name);
		assert.deepEqual(steps.filter((step) => step.name === 'last-sheet').map((step) => step.data), [...one.lasts, ...one.lasts], name);
		assert.equal(wholePage(p.doc), wholePage(once.doc), name);
		assert.deepEqual(facts(result), facts(one.result), name);
	}
});

/** A page with a contents list: a heading, 16 lines and a picture of 660 px. */
function LISTED() {
	const p = paper();
	p.contents('part');
	p.heading('Part', 'part');
	p.words(16);
	p.picture(660, { width: 300 });
	p.colophon();
	return p;
}

/** LISTED settled with numbers that change at every round, and so never stand, while the page's spaces are at one of `factors` (1: as they are). */
function restless(factors) {
	const p = LISTED();
	let n = 0;
	const at = () => factors.some((factor) => p.html.style.getPropertyValue('--pe-gap') === (factor === 1 ? '' : `calc(9pt * ${factor})`));
	return { p, ...settled(p, { measure: (ctx, { read } = {}) => p.measure(ctx, { read: read && ((api) => read(at() ? { ...api, textSheetOf: () => (n += 1) } : api)) }) }) };
}

test('it is asked only for an exact count, where holes are closed, where the numbering stands, and where nothing stands on a landscape sheet', () => {
	const cases = {
		'holes let be': (p) => (p.ctx.options = { ...p.ctx.options, holes: 'off' }),
		'an estimate': (p) => (p.ctx.caps = { ...p.ctx.caps, exactCount: false }),
	};
	for (const [name, change] of Object.entries(cases)) {
		const p = PAGES.second();
		change(p);
		const { whys, spaces, result } = settled(p);
		assert.deepEqual([whys.includes('spaces'), spaces, result.sheets], [false, null, 2], name);
	}
	// numbers that change at every round: the numbering never stands
	assert.ok(restless([]).spaces, 'the same page with numbers that stand is asked');
	const { result, whys, spaces } = restless([1]);
	assert.deepEqual([result.holes.left.length, whys.includes('spaces'), spaces, result.converged], [1, false, null, false]);
	// a table too wide for the page, on a sheet of its own or drawn smaller where it stands
	const wide = (how) => settled(pageOf([['table', 80], ['words', 18], ['picture', 760]], { wide: how }));
	const turned = wide('landscape');
	assert.deepEqual([turned.result.turned.length, turned.result.holes.left.length, turned.whys.includes('spaces'), turned.spaces], [1, 1, false, null]);
	assert.ok(wide('fit').spaces, 'the same page with the table drawn smaller is asked');
});

test('a try that puts a formula on a landscape sheet, which its smaller type alone gave it, is not kept whatever else it closes: the page stays as it stood', () => {
	// 24 lines, a picture of 620 px, a formula of 430, 5 lines, a picture of 320, 26 lines. The first picture misses the first sheet as that of endsThin does, and the
	// formula the second, by 620 + 12 + 430 - 879 = 183 px, more than the picture above it may give (0.28 of its 620 px are 173.6): two holes. At 0.92 the picture
	// would be back (866.8), but there the formula has a landscape sheet, which the page's own type does not give it, and at 0.85 likewise. A try is taken whole or
	// not at all, and one that turns a piece the page had not turned is no better page: it would be kept so, 866.8, 430 on its side, 864.94 and a last sheet of
	// 144.13 px.
	const make = () => pageOf([['words', 24], ['picture', 620], ['formula', 430], ['words', 5], ['picture', 320], ['words', 26]], { wide: 'landscape' });
	const before = without(make());
	assert.deepEqual([before.result.sheets, before.result.turned, used(before), left(before)], [4, [], [480, 620, 876.67, 586.67], [[1, 0.45], [2, 0.29]]]);
	const at = spacedAt(make, 0.92);
	assert.deepEqual([at.result.sheets, at.result.turned.length, used(at), left(at)], [4, 1, [866.8, 430, 864.94, 144.13], []]);
	const p = make();
	const now = settled(p);
	assert.deepEqual([now.result.sheets, now.result.turned, used(now), left(now), heights(p)], [4, [], [480, 620, 876.67, 586.67], [[1, 0.45], [2, 0.29]], [620, 320]]);
	// (each try is told with what it turned; no step 'last-sheet' follows, and nothing is said of spaces that were not kept)
	assert.deepEqual(now.spaces.tried, [{ factor: 0.92, sheets: 4, holes: 0, turned: 1 }, { factor: 0.85, sheets: 4, holes: 0, turned: 1 }]);
	assert.deepEqual([now.spaces.kept, now.spaces.why, now.ended, now.result.spaces, now.whys.slice(now.whys.lastIndexOf('spaces'))], [false, 'no page with fewer holes', null, undefined, ['spaces', 'final']]);
});

test('a try closes no hole by turning a formula to a landscape sheet: the foot before that sheet is as empty as it was, and the page stays as it stood', () => {
	// 24 lines, a formula of 420 px, 30 lines: 0.45 of the first sheet is left empty under the lines, and nothing can close that. At 0.92 the formula lies on a
	// landscape sheet, and 0.47 of the first sheet is left empty still.
	const make = () => pageOf([['words', 24], ['formula', 420], ['words', 30]], { wide: 'landscape' });
	const before = without(make());
	assert.deepEqual([before.result.turned, used(before), left(before)], [[], [480, 874.67, 226.67], [[1, 0.45]]]);
	const p = make();
	const now = settled(p);
	assert.deepEqual([now.result.turned, used(now), left(now), now.spaces.kept], [[], [480, 874.67, 226.67], [[1, 0.45]], false]);
});

test('every text size and density has its own spaces, and gives of those', () => {
	const asked = [[{ size: 's' }, '8pt'], [{ size: 'm' }, '9pt'], [{ size: 'l' }, '10.5pt'], [{ density: 'compact' }, '6.5pt'], [{ size: 'l', density: 'compact' }, '7.5pt']];
	for (const [options, gap] of asked) {
		// (the first page of each that is kept: so many lines and a picture of 760 px, which has room for 0.6 of its size from smaller spaces only)
		let found = null;
		for (let count = 10; !found && count < 40; count += 1) {
			const p = pageOf([['words', count], ['picture', 760]], options);
			const { result } = settled(p);
			if (result.spaces) found = { p, result };
		}
		assert.ok(HOLE_FACTORS.includes(found.result.spaces), JSON.stringify(options));
		assert.deepEqual([found.result.holes.left.length, found.p.html.style.getPropertyValue('--pe-gap')], [0, `calc(${gap} * ${found.result.spaces})`], JSON.stringify(options));
	}
});

// ---------------------------------------------------------------- what a settle tells beside the page

/** What a settle leaves for the preview's buttons and the options step (landscape.js > turnedOf), without the nodes. */
const toldOfPieces = (p) => ({ facts: p.ctx.facts.landscape, hand: handOf(p.ctx), pieces: piecesOf(p.ctx).map(({ name, kind, n, turned, by, byOption, scale, unwrap }) => ({ name, kind, n, turned, by, byOption, scale, unwrap })) });

test('what the preview and the options step are told of wide pieces is the page\'s that is kept, whichever was tried last', () => {
	// a table 80 em wide, 18 lines, pictures. It is drawn at 0.727 of its size, from the spaces at 0.92 at 0.727 / 0.984 = 0.739, from those at
	// 0.85 at 0.75 (0.7273 / 0.97), and every settle tells its own.
	const pages = {
		// (436 px: the picture of 730 has room for (879 - 436 - 12 - 3) / 730 = 0.586 of its size, at 0.92 for (879 - 423.29 - 14.04) / 730 = 0.605; the one of
		// 780 under the one of 400 for 0.51 at the most)
		'kept at 0.92, after 0.85': [[['picture', 730], ['picture', 400], ['picture', 780]], 0.92, 2, 0.739],
		// (with 14 lines after it the page at 0.92 ends on 271.11 + 66.67 px, over a quarter of its sheet; with four on 144.13, and 0.85 is tried for those as well, on as many sheets)
		'kept at 0.92': [[['picture', 730], ['words', 14]], 0.92, 1, 0.739],
		'kept at 0.92, after 0.85 for its last lines': [[['picture', 730], ['words', 4]], 0.92, 2, 0.739],
		// (of 750 px, for (879 - 423.29 - 14.04) / 750 = 0.589 at 0.92 and (879 - 412.32 - 13.2) / 750 = 0.605 at 0.85)
		'kept at 0.85': [[['picture', 750], ['words', 4]], 0.85, 2, 0.75],
		// (of 800, for 0.567 at 0.85)
		'in vain': [[['picture', 800], ['words', 4]], 1, 2, 0.727],
	};
	// (the second time by a reader who keeps the table upright against the option: the list goes with the page as well)
	for (const [options, hand] of [[{}, []], [{ wide: 'landscape', turned: ['!/table[1]'] }, ['!/table[1]']]]) {
		for (const [name, [rest, factor, tried, scale]] of Object.entries(pages)) {
			const make = () => pageOf([['table', 80], ['words', 18], ...rest], options);
			const p = make();
			const { result, spaces } = settled(p);
			assert.deepEqual([result.spaces || 1, spaces.tried.length, handOf(p.ctx), piecesOf(p.ctx)[0].scale.portrait], [factor, tried, hand, scale], name);
			const same = factor === 1 ? make() : spacedAt(make, factor).p;
			if (factor === 1) leftBy(same);
			assert.deepEqual(toldOfPieces(p), toldOfPieces(same), name);
			assert.ok(piecesOf(p.ctx).every((piece) => p.doc.querySelectorAll('table, img').includes(piece.el)), `${name}: they are the page's own`);
			// made again in the next stay, it is told the same
			const told = toldOfPieces(p);
			p.ctx.ledger.restore();
			p.ctx = p.view.contextFor({ paper: 'letter', ...options });
			assert.equal(settled(p).result.again, true, name);
			assert.deepEqual(toldOfPieces(p), told, name);
		}
	}
});

// ---------------------------------------------------------------- what goes wrong

test('a layout that fails while the last sheet or smaller spaces are tried never leaves the page half tried: it is the page that stood or the better one found, and the next count is the count', () => {
	for (const [name, make] of Object.entries(EVERY)) {
		const good = make();
		const one = settled(good);
		const end = { p: good, factor: one.result.spaces, sheets: one.result.sheets };
		// the pages that may stand where an asking is cut short: the first settle's while the last sheet is asked about, then the page as that asking left it, where 0.92 is better
		// its page, and once the tries are over the page that is kept, as its steps left it: a picture that was to give for its last sheet has not, nor is its list back in one
		// column; or the page that stood, until what had waited saves its sheet
		const bare = make();
		const first = without(bare);
		const plain = make();
		const before = one.last && one.last.saved ? leftBy(plain) : without(plain);
		assert.ok(!one.second || !one.second.saved, `${name}: a second asking that saves a sheet is none of these pages'`);
		const stood = { ...madeOf(plain, before.result), factor: before.result.spaces, list: columnsBy(one.last) > 1 ? columnsBy(one.last) : 0 };
		const at = (factor, givers, columns) => spacedAt(columns > 1 ? asListed(make, one.last) : make, factor, givers);
		const came = (made) => madeOf(made.p, made.result);
		// (which page is the best so far is asked of the contract, try by try)
		const tried = triedByRule(stood, (...how) => came(at(...how))).tried.length;
		const bests = Array.from({ length: tried + 1 }, (_, n) => {
			let made = 0;
			const rule = triedByRule(stood, (...how) => ((made += 1) > n ? { sheets: Infinity, holes: Infinity } : came(at(...how))));
			return rule.kept ? { ...at(rule.kept, rule.givers, rule.columns), factor: rule.kept } : null;
		});
		assert.equal((bests.at(-1) || { factor: false }).factor, one.spaces.kept, name);
		const looks = one.whys.flatMap((why, i) => (why === 'spaces' ? [i + 1] : []));
		assert.equal(looks.length, 1 + tried, name);
		// (which steps were told before each measure)
		const toldBefore = [];
		const told = { lasts: 0, spaces: 0 };
		for (const step of good.log.read().steps) {
			if (step.name.startsWith('measure#')) toldBefore.push({ ...told });
			else if (step.name === 'last-sheet') told.lasts += 1;
			else if (step.name === 'spaces') told.spaces += 1;
		}
		// (of the pages with a list or with something waiting, whose settles are many: every look, and of each settle between two looks the first measure and the last, which stand for those between them)
		const isLook = (i) => ['last', 'spaces', 'final', undefined].includes(one.whys[i]);
		const some = name.startsWith('by its list') || name.startsWith('waiting');
		for (let k = one.whys.indexOf('last') + 1; k <= one.whys.length; k += 1) {
			if (some && ![k - 2, k - 1, k].some(isLook)) continue;
			const p = make();
			const original = wholePage(p.doc);
			let n = 0;
			const failing = (ctx, how) => {
				n += 1;
				if (n === k) throw new Error('no layout');
				return p.measure(ctx, how);
			};
			const now = settled(p, { measure: failing });
			const { result, spaces, issues } = now;
			const about = `${name}: the ${k}. measure of ${one.whys.length} (${one.whys[k - 1]})`;
			const { lasts, spaces: over } = toldBefore[k - 1];
			const early = [one.last, one.second].filter(Boolean).length;
			// (what stands: `after`: something said of the last sheet once the tries were over)
			const after = over && lasts > early;
			const left = { p: plain, factor: before.result.spaces, sheets: before.result.sheets };
			const found = k === one.whys.length ? end
				: over ? (after && one.lasts[early].saved ? end : bests.at(-1) || left)
					: k >= looks[0] ? bests[Math.max(0, looks.filter((look) => look < k).length - 1)] || left
						: lasts ? left : { p: bare, factor: first.result.spaces, sheets: first.result.sheets };
			assert.deepEqual(issues.map((issue) => issue.code), ['failed:measure'], about);
			assert.equal(n, k, `${about}: nothing is measured after it`);
			assert.equal(wholePage(p.doc) === wholePage(found.p.doc), true, about);
			assert.deepEqual([result.exact, result.converged, result.spaces], [false, false, found.factor], about);
			if (k < looks[0]) assert.equal(spaces, null, `${about}: with no layout to be had the holes are not asked about`);
			else assert.deepEqual([spaces.kept, spaces.why], over ? [one.spaces.kept, one.spaces.why] : found === left ? [false, 'a layout failed'] : [found.factor, undefined], about);
			// (what is said of the last sheet: as ever of an asking that was over; nothing where the first look of one failed; else not saved, and by what)
			const said = now.lasts.slice(lasts);
			assert.deepEqual(now.lasts.slice(0, lasts), one.lasts.slice(0, lasts), about);
			assert.ok(said.length <= 1 && said.every(({ saved, back }) => !saved && !back), `${about}: ${JSON.stringify(said)}`);
			if (said.length) assert.match(`${said[0].why}; ${said[0].afresh ? said[0].afresh.why : ''}; ${said[0].both ? said[0].both.why : ''}`, /a layout failed|the spaces have given already/, about);
			assert.ok(result.sheets >= 1, about);
			const next = settled(p);
			assert.equal(wholePage(p.doc) === wholePage(good.doc), true, `${about}: counted again`);
			assert.deepEqual([next.result.sheets, next.result.exact, next.result.spaces], [end.sheets, true, end.factor], about);
			p.ctx.ledger.restore();
			assert.equal(wholePage(p.doc) === original, true, `${about}: given back`);
		}
	}
});

test('a page settled afresh whose numbers never come to rest is not kept: the next factor is tried, and what the settle says of itself is said of the page that stands', () => {
	// The picture may be drawn at 0.6 of its size, 396 px, over the closing lines. The list, the heading and the lines are 20 + 26.67 + 40.8 + 10.67
	// + 320 = 418.13 px high: they leave it 879 - 418.13 - 12 - 66.67 = 382.2, and with the three spaces squeezed by a quarter, as a hole may ask,
	// 12.33 more, 394.53. At 0.92 it is 397.98, too near to the foot, and 409.32 squeezed; at 0.85, where the picture stands 400.68 down, 411.65.
	// Either closes the hole, where its numbers stand
	const closes = { sheets: 1, holes: 0 };
	const cases = [
		[[], 0.92, [{ factor: 0.92, ...closes }]],
		[[0.92], 0.85, [{ factor: 0.92, firm: false }, { factor: 0.85, ...closes }]],
		[[0.92, 0.85], false, [{ factor: 0.92, firm: false }, { factor: 0.85, firm: false }]],
	];
	for (const [factors, kept, tried] of cases) {
		const { p, result, spaces, issues } = restless(factors);
		assert.deepEqual(spaces, { holes: 1, sheets: 2, tried, kept, ...(kept ? {} : { why: 'no page with fewer holes' }) }, factors.join());
		assert.deepEqual([result.converged, result.exact, issues], [true, true, []], factors.join());
		const plain = LISTED();
		if (!kept) without(plain);
		assert.equal(wholePage(p.doc), wholePage((kept ? spacedAt(LISTED, kept).p : plain).doc), factors.join());
	}
});

test('what throws between two layouts: no exception, the page as it was before the settle, the count an estimate', () => {
	// (the root cannot be read once the page that stands was looked at: it is asked then, after the way back,
	// whether it is as it was when the tokens were read under the layout; and where it is not, for the tokens)
	const first = settled(PAGES.second()).whys.indexOf('spaces') + 1;
	const p = PAGES.second();
	const original = wholePage(p.doc);
	const { getComputedStyle } = p.win;
	let n = 0;
	let broken = false;
	const fails = () => {
		if (!broken) return;
		broken = false;
		throw new Error('no styles');
	};
	p.win.getComputedStyle = (node) => {
		if (node === p.html) fails();
		return getComputedStyle(node);
	};
	const names = p.html.getAttributeNames.bind(p.html);
	p.html.getAttributeNames = () => {
		fails();
		return names();
	};
	const measure = (ctx, how) => {
		const m = p.measure(ctx, how);
		n += 1;
		if (n === first) broken = true;
		return m;
	};
	const { result, issues } = settled(p, { measure });
	assert.deepEqual(issues.map((issue) => [issue.code, issue.data.message]), [['failed:settle', 'no styles']]);
	assert.deepEqual([result.exact, result.converged, result.spaces], [false, false, undefined]);
	assert.equal(wholePage(p.doc), original);
	assert.equal(p.ctx.ledger.size, 0);
});

// ---------------------------------------------------------------- how many factors: the page's weight, and no clock

/** A page whose text is said to have `elements` elements. `count` times 22 lines and a picture of 480 px, then 18 lines and one of 760 px. */
function heavyPage(count, elements, ends = [['words', 18], ['picture', 760]]) {
	const p = pageOf([...Array.from({ length: count }, () => [['words', 22], ['picture', 480]]).flat(), ...ends]);
	const { querySelectorAll } = p.text;
	p.text.querySelectorAll = (selector) => (selector === '*' ? { length: elements } : querySelectorAll.call(p.text, selector));
	return p;
}

test('a page so heavy that a settle of it is reckoned to cost over half of what the tries may take is tried at 0.92 alone, and what is said of it says so', () => {
	// Every 22 lines and their picture are a sheet: the picture of 480 px has room for (879 - 440 - 12 - 3) / 480 = 0.883 of its size, and is drawn at that, which
	// costs the first steps a try and a look each. The last two blocks are the page `second` again: a hole that only the spaces at 0.85 close. With 17 such
	// sheets the first steps are 5 + 2 * 17 = 39 measures, on 19 sheets, and at 40000 elements each is reckoned at 3 + 1.9 + 26.67 = 31.57 ms: 1231. Two
	// tries would be over 2400.
	const heavy = heavyPage(17, 40000);
	const now = settled(heavy);
	assert.equal(now.whys.indexOf('last'), 39, 'the measures of the first steps, the look at the last sheet not among them');
	assert.deepEqual(now.spaces, { holes: 1, sheets: 19, untried: [0.85], cost: 1231, tried: [{ factor: 0.92, sheets: 19, holes: 1 }], kept: false, why: 'no page with fewer holes' });
	const plain = heavyPage(17, 40000);
	const before = without(plain);
	assert.equal(wholePage(heavy.doc) === wholePage(plain.doc), true, 'the page as it stood');
	assert.deepEqual(facts(now.result), facts(before.result));
	// with 1500 elements it is 5.9 ms a measure, and both are tried; and with a sheet fewer, 37 measures of 31.47 ms are 1164
	for (const [count, elements] of [[17, 1500], [16, 40000]]) {
		const light = settled(heavyPage(count, elements));
		assert.deepEqual(light.spaces, { holes: 1, sheets: count + 2, tried: [{ factor: 0.92, sheets: count + 2, holes: 1 }, { factor: 0.85, sheets: count + 1, holes: 0 }], kept: 0.85 }, `${count} sheets, ${elements} elements`);
	}
	// counted again it is that page, and settled afresh as well
	for (const [deps, again] of [[{}, true], [{ again: false }, undefined]]) {
		const next = settled(heavy, deps);
		assert.deepEqual([next.result.again, facts(next.result)], [again, facts(now.result)]);
		assert.equal(wholePage(heavy.doc) === wholePage(plain.doc), true);
	}
});

test('no clock decides: with the clocks hours on at every reading the page, the result and all that is said are the same but for the ms', () => {
	// lastsheet.js, HOLES THAT NOTHING CLOSED: "the same page must be the same page on a quick machine and a slow one, and in one stay as in the next"
	const HOUR = 3600000;
	const { now: own } = Date;
	const outcome = (make, step) => {
		const p = make();
		let [at, read] = [1e12, 0];
		const clock = () => {
			read += 1;
			return (at += step);
		};
		if (step !== null) [p.win.performance.now, Date.now] = [clock, clock];
		try {
			// (a try takes hours by then: each of its measures reads the clock)
			const first = settled(p, { measure: (ctx, how) => { clock(); return p.measure(ctx, how); } });
			const page = wholePage(p.doc);
			const again = settled(p);
			const said = p.log.read().steps.map(({ name, data }) => ({ name, data }));
			return { read, page, said, facts: [first, again].map(({ result }) => ({ ...facts(result), measures: result.measures, rounds: result.rounds, again: result.again })) };
		} finally {
			Date.now = own;
		}
	};
	for (const [name, make] of [...Object.entries(EVERY), ['heavy', () => heavyPage(17, 40000)]]) {
		const still = outcome(make, null);
		for (const step of [HOUR, -HOUR]) {
			const jumps = outcome(make, step);
			assert.ok(jumps.read > 40, `${name}: the clock was read`);
			assert.equal(jumps.page === still.page, true, name);
			assert.deepEqual([jumps.facts, jumps.said], [still.facts, still.said], name);
		}
	}
});

// ---------------------------------------------------------------- pages drawn by lot

/** A small page drawn by lot: once, twice or three times a text of 14 to 29 lines and a picture of 400 to 840 px, and at times a text of up to 20 lines after them. */
function tall(seed) {
	let at = seed * 7919 + 101;
	const next = (most) => {
		at = (at * 16807) % 2147483647;
		return at % most;
	};
	const pairs = Array.from({ length: 1 + next(3) }, () => [['words', 14 + next(16)], ['picture', 400 + 10 * next(45)]]).flat();
	return next(2) ? [...pairs, ['words', 1 + next(20)]] : pairs;
}

/**
 * A page drawn by lot that ends with the edition's list of addresses: 18 to 27 lines and a picture that just misses the sheet under them (it is to be drawn at 0.62 of its size there, or a little less), so many lines
 * that the last addresses and the closing lines stand about a sheet's edge, and a list that may stand in two columns or three: so many that it is a piece with the closing lines then, or up to 31; closing lines of 40 to
 * 160 px. Before one in five a hole that nothing closes: a piece of 360 px, and one of 870.
 */
function listed(seed) {
	let at = seed * 7919 + 101;
	const next = (most) => {
		at = (at * 16807) % 2147483647;
		return at % most;
	};
	const lines = 18 + next(10);
	const high = Math.min(870, 10 * (Math.round((864 - 20 * lines) / 6.2) + next(6)));
	const [may, closing] = [2 + next(2), 40 + 30 * next(5)];
	const count = next(2) ? 3 * may - next(may) : 8 + next(24);
	const over = (879 - high - 12 + 879 - 66 - 21 * count + next(60)) / 20;
	return [...(next(5) ? [] : [['piece', 360], ['piece', 870]]), ['words', lines], ['picture', high], ['words', 1 + (Math.max(1, Math.floor(over)) % 44)], ['addresses', count, { may }], ['closing', closing]];
}

test('whatever a page holds: the pages the contract names are tried, the one it names is kept, and never a sheet more or a hole more', () => {
	const seen = {};
	const lasts = {};
	const lists = {}; // what the pages with a list show of it
	const lot = [...Array.from({ length: Number(process.env.PE_PAGES || 160) }, (_, k) => k + 1), 261].map((seed) => [`page ${seed}`, tall(seed)]);
	// (the last three are asked for what comes on one page of a few hundred: the list of the page that is kept saves its last sheet, and what had waited saves it by the spaces with the list in columns, twice)
	const others = [...Array.from({ length: Number(process.env.PE_PAGES || 160) }, (_, k) => k + 1), 435, 771, 1122].map((seed) => [`listed page ${seed}`, listed(seed)]);
	const note = (what) => (lists[what] = (lists[what] || 0) + 1);
	for (const [name, make, blocks] of [...Object.entries(EVERY), ...[...lot, ...others].map(([one, drawn]) => [one, () => pageOf(drawn), drawn])]) {
		const p = make();
		const original = wholePage(p.doc);
		const now = settled(p);
		const { result, last, second, spaces, late } = now;
		const about = blocks ? `${name} ${JSON.stringify(blocks)}` : name;
		assert.deepEqual(now.issues, [], about);
		if (!spaces) {
			// (none left, or the last sheet saved at a factor that leaves none under it)
			assert.ok(result.holes.left.length === 0 || result.spaces < 0.87, about);
			continue;
		}
		const saved = Boolean(last && last.saved);
		const plain = make();
		const before = saved ? leftBy(plain) : without(plain);
		const columns = columnsBy(second) > 1 ? columnsBy(second) : columnsBy(last);
		const by = columnsBy(second) > 1 ? second : last; // (what set the list of addresses in columns, where anything did)
		const stood = { ...madeOf(plain, before.result), factor: before.result.spaces, list: columns > 1 ? columns : 0 };
		assert.deepEqual([spaces.sheets, spaces.holes], [stood.sheets, stood.holes], about);
		const rule = triedByRule(stood, (factor, givers, list) => {
			const made = spacedAt(list > 1 ? asListed(make, by) : make, factor, givers);
			return madeOf(made.p, made.result);
		});
		assert.deepEqual([tries(now), spaces.kept, spaces.list], [rule.tried, rule.kept, rule.kept && columns > 1 ? rule.columns : undefined], about);
		assert.ok(result.sheets <= stood.sheets && result.holes.left.length <= stood.holes, about);
		const once = wholePage(p.doc);
		let gave = false;
		if (spaces.kept) {
			const kept = endsAs(make, by, rule);
			gave = kept.by;
			assert.equal(result.spaces, spaces.kept, about);
			assert.equal(once === wholePage(kept.p.doc), true, `${about}: the page the contract names`);
			assert.deepEqual([facts(result), now.ended, now.back], [{ ...facts(kept.result), spaces: spaces.kept }, kept.ended, kept.back], about);
			const as = spaces.tried.find((one) => one.factor === spaces.kept && one.list === spaces.list);
			const [sheets, holes] = [as.sheets - result.sheets, as.holes - result.holes.left.length];
			assert.ok(gave ? sheets > 0 && holes >= 0 : now.back ? sheets >= 0 && holes >= 0 : sheets === 0 && holes === 0, `${about}: ${sheets} sheets and ${holes} holes fewer than its steps left; fewer only where a picture or the list gave for the last sheet`);
			if (columns > 1) note(rule.columns === 1 ? 'kept in one column' : now.back ? 'back in one column' : 'kept in columns');
			if (gave === 'list') note('its list saves the last sheet of the page that is kept');
			if ((second || last || {}).waits) note('kept, with something waiting');
			if (as.holes === stood.holes && stood.holes) note('kept with as many holes');
			if (spaces.tried.some((one, i) => i < spaces.tried.length - 1 && one.holes === 0 && one !== as) || (as.holes === 0 && as !== spaces.tried.at(-1))) note('tried past a page without a hole');
		} else {
			// (what had waited, the spaces with the list in columns, is asked of the page as it stands, as if there were no tries: where nothing had, or it saves nothing, that is the page that stood)
			const waited = Boolean((second || last || {}).waits);
			const other = waited ? make() : plain;
			const end = waited ? inVain(other) : before;
			assert.equal(once === wholePage((late && late.saved ? other : plain).doc), true, about);
			assert.deepEqual([now.ended, late, now.back], [null, waited ? end.late : null, waited ? end.back : null], about);
			assert.deepEqual([facts(result), p.ctx.ledger.size], [facts(end.result), other.ctx.ledger.size], about);
			// (lastsheet.js, WHERE HOLES ARE LEFT: "only that way is asked then": no list by itself, no picture, and no settle in the dark, which the tries have made)
			if (late) assert.deepEqual(['afresh' in late, late.untried, late.picture, late.saved ? late.list > 1 && late.factor < 1 : late.saved], [false, undefined, undefined, late.saved], about);
			if (late) note(late.saved ? 'late, saved with the list' : 'late, in vain');
		}
		assert.equal(result.tightened, p.doc.querySelector('.pe-colophon').hasAttribute('data-pe-tight'), about);
		// (what the settle calls left is left: nothing more closes on the page as it stands)
		closeHoles(p.ctx, (why, read) => p.measure(p.ctx, { read }), new Map(), { tries: 0, ...(rule.givers ? {} : { givers: false }) });
		assert.equal(wholePage(p.doc) === once, true, `${about}: a hole was still to close`);
		const again = settled(p);
		assert.deepEqual([again.result.again, again.result.measures, facts(again.result)], [true, 2, facts(result)], about);
		assert.equal(wholePage(p.doc) === once, true, `${about}: again`);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc) === original, true, `${about}: given back`);
		const ending = `${saved ? (last.picture ? 'picture' : 'spaces') : 'not saved'}: ${spaces.kept || 'in vain'}${spaces.kept === 0.92 && spaces.tried.length > 1 ? ', after 0.85' : ''}`;
		if (!name.startsWith('page ')) continue;
		seen[ending] = (seen[ending] || 0) + 1;
		if (now.ended) lasts[gave ? 'a picture' : now.ended.tried ? 'a picture in vain' : 'no picture'] = true;
	}
	// (what the pages by lot show. A last sheet saved by the spaces is not among them: the pages above have two)
	const endings = ['0.92', '0.92, after 0.85', '0.85', 'in vain'];
	assert.deepEqual(Object.keys(seen).sort(), ['not saved', 'picture'].flatMap((after) => endings.map((end) => `${after}: ${end}`)).sort());
	assert.ok(lasts['a picture'] && lasts['no picture'], `last sheets of pages that were kept, saved by a picture and not: ${Object.keys(lasts)}`);
	const listing = ['kept in one column', 'back in one column', 'kept in columns', 'its list saves the last sheet of the page that is kept', 'kept, with something waiting', 'late, saved with the list', 'late, in vain', 'kept with as many holes', 'tried past a page without a hole'];
	assert.deepEqual(Object.keys(lists).sort(), listing.sort(), JSON.stringify(lists));
});
